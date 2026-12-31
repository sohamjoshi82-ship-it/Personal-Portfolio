import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPreset,
  LeetCodeProfile,
  LinkedInProfile,
  PortfolioProject,
  SelectedItem,
  SkillItem,
  ThemeMode,
  WorkstationKind,
} from '../types/portfolio';
import {
  computeCardInteractionTarget,
  computeProjectArcPose,
  computeSkillBurstPosition,
  dampValue,
  stepSpring,
} from './physics';
import { buildHeroSculpture, HeroSculptureHandles } from './heroModel';
import {
  createProjectCardRig,
  createSharedProjectCardGeometries,
  ProjectCardInstance,
} from './projectCards';
import { createSkillNodes, SkillNodeInstance } from './skillNodes';
import {
  buildProfileConsole,
  ProfileConsoleInstance,
  ProfileConsoleKind,
} from './profileConsoles';
import { buildWorkshopProps, WorkshopPropsHandles } from './workshopProps';
import {
  createBrushedMetalBumpMap,
  createContactShadowTexture,
  createStudioFloorTextures,
} from './textures';

export interface PortfolioSceneCallbacks {
  onSelect: (item: SelectedItem) => void;
  onSkillsToggle: (open: boolean) => void;
  onOpenProfileTab?: (tab: ProfileConsoleKind) => void;
  onOpenWorkstation?: (station: WorkstationKind) => void;
  onStartTour?: () => void;
  onDismissOverlays?: () => void;
  onHoverSound: () => void;
  onContextLost: (lost: boolean) => void;
  onStatsChange?: (stats: {
    hoveredLabel: string | null;
    preset: CameraPreset;
  }) => void;
}

const DARK_PALETTE = {
  bg: 0x0a1019,
  floor: 0x111926,
  plinth: 0x161f2e,
  shell: 0x1c2638,
  keyColor: 0xffe4bc,
  keyIntensity: 2.35,
  hemiSky: 0x7ca9df,
  hemiGround: 0x141b26,
  hemiIntensity: 0.78,
  rimColor: 0x6ea8fe,
  rimIntensity: 1.25,
  spotColor: 0xffe0b0,
  spotIntensity: 24.0,
  beamOpacity: 0.14,
  fogDensity: 0.038,
  exposure: 1.12,
  dustColor: 0xe09a48,
  dustOpacity: 0.45,
};

const LIGHT_PALETTE = {
  bg: 0xe9edf2,
  floor: 0xdfe5ec,
  plinth: 0xd0d7e2,
  shell: 0x263142,
  keyColor: 0xfff5e3,
  keyIntensity: 1.8,
  hemiSky: 0xe4effc,
  hemiGround: 0xbac4d1,
  hemiIntensity: 0.94,
  rimColor: 0xffffff,
  rimIntensity: 0.75,
  spotColor: 0xfff1d8,
  spotIntensity: 5.5,
  beamOpacity: 0.04,
  fogDensity: 0.022,
  exposure: 0.98,
  dustColor: 0x64748b,
  dustOpacity: 0.18,
};

// Pre-allocated scratch helpers (zero GC in render loop)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, -1, 0);
const _quat = new THREE.Quaternion();
const _targetColor = new THREE.Color();
const _bgColor = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createVolumetricConeMesh(): {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  geometry: THREE.ConeGeometry;
} {
  // Cone pointing down (-Y) from apex at local origin
  const height = 7.4;
  const radius = 2.05;
  const geometry = new THREE.ConeGeometry(radius, height, 32, 1, true);
  geometry.translate(0, -height / 2, 0);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xffdfb0) },
      uOpacity: { value: 0.14 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        // vUv.y = 1 near apex, 0 at wide bottom
        float verticalFade = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        float edgeFade = pow(abs(dot(vNormal, vViewDir)), 1.65);
        float alpha = verticalFade * edgeFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 10;
  return { mesh, material, geometry };
}

export class PortfolioScene {
  private container: HTMLElement;
  private callbacks: PortfolioSceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private startTimeMs = 0;
  private lastFrameMs = 0;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private spotLight: THREE.SpotLight;
  private spotTarget = new THREE.Object3D();
  private volumetricCone: {
    mesh: THREE.Mesh;
    material: THREE.ShaderMaterial;
    geometry: THREE.ConeGeometry;
  };
  private spotAimCurrent = new THREE.Vector3(0, 1.85, 0);
  private spotAimGoal = new THREE.Vector3(0, 1.85, 0);

  private floorMat: THREE.MeshStandardMaterial;
  private floorOverlayMat: THREE.MeshBasicMaterial;
  private floorTextures: ReturnType<typeof createStudioFloorTextures>;
  private shadowTexture: THREE.CanvasTexture;
  private metalBumpMap: THREE.CanvasTexture;

  private dustPoints: THREE.Points;
  private dustMat: THREE.PointsMaterial;
  private dustGeo: THREE.BufferGeometry;

  private hero: HeroSculptureHandles;
  private cardGroup = new THREE.Group();
  private sharedCardGeos: ReturnType<typeof createSharedProjectCardGeometries>;
  private projectCards: ProjectCardInstance[] = [];

  private skillRig: ReturnType<typeof createSkillNodes>;
  private leetcodeConsole: ProfileConsoleInstance;
  private linkedinConsole: ProfileConsoleInstance;
  private workshopProps: WorkshopPropsHandles;
  private lastProjectsSig = '';
  private lastSkillsSig = '';
  private leetcodeData: LeetCodeProfile | null = null;
  private linkedinData: LinkedInProfile | null = null;
  private interactables: THREE.Object3D[] = [];

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(99, 99);
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverRaycast = 0;

  private theme: ThemeMode;
  private skillsOpen = false;
  private hoveredCardId: string | null = null;
  private hoveredSkillId: string | null = null;
  private hoveredConsole: ProfileConsoleKind | null = null;
  private hoveredStation: WorkstationKind | null = null;
  private hoveredGuideBot = false;
  private hoveredHero = false;
  private hoveredPointerLocal = { x: 0, y: 0 };
  private selectedProjectId: string | null = null;
  private selectedSkillId: string | null = null;

  private cameraTransitionActive = false;
  private cameraGoalPos = new THREE.Vector3(0, 3.15, 12.45);
  private cameraGoalTarget = new THREE.Vector3(0, 2.05, -0.75);
  private currentPreset: CameraPreset = 'overview';

  private frameId = 0;
  private disposed = false;
  private envRT: THREE.WebGLRenderTarget;

  private onResizeBound: () => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  private portraitName = 'Arjun Mehta';
  private portraitUrl = '';

  constructor(params: {
    container: HTMLElement;
    initialTheme: ThemeMode;
    skills: SkillItem[];
    projects: PortfolioProject[];
    initialPortraitUrl: string;
    initialName: string;
    callbacks: PortfolioSceneCallbacks;
  }) {
    this.container = params.container;
    this.callbacks = params.callbacks;
    this.theme = params.initialTheme;
    this.portraitUrl = params.initialPortraitUrl;
    this.portraitName = params.initialName;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const initPalette = this.theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
    this.renderer.toneMappingExposure = initPalette.exposure;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.setAttribute('data-testid', 'portfolio-canvas');
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    // Scene + Fog matched to background
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initPalette.bg);
    this.scene.fog = new THREE.FogExp2(initPalette.bg, initPalette.fogDensity);

    // Zero-dependency RoomEnvironment PMREM for realistic metallic & visor reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmremGenerator.dispose();

    // Camera positioned to frame hero + flanking GitHub project wings + outer workshop props
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    this.camera.position.set(0, 3.15, 12.45);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 2.05, -0.75);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 15.5;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.addEventListener('start', () => {
      // Never fight user orbiting
      this.cameraTransitionActive = false;
    });
    this.controls.update();

    // Studio 3-point warm/cool lighting rig (1 shadow caster with tight frustum)
    this.hemiLight = new THREE.HemisphereLight(
      initPalette.hemiSky,
      initPalette.hemiGround,
      initPalette.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initPalette.keyColor, initPalette.keyIntensity);
    this.keyLight.position.set(5.5, 9.5, 6.2);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 1.5;
      this.keyLight.shadow.camera.far = 26;
      const d = 8.5;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(initPalette.rimColor, initPalette.rimIntensity);
    this.rimLight.position.set(-6.0, 5.2, -5.8);
    this.scene.add(this.rimLight);

    // Dynamic tracking SpotLight + Volumetric light cone
    this.spotLight = new THREE.SpotLight(
      initPalette.spotColor,
      initPalette.spotIntensity,
      20,
      Math.PI * 0.16,
      0.72,
      1.6,
    );
    this.spotLight.position.set(0.4, 7.6, 2.2);
    this.spotTarget.position.copy(this.spotAimCurrent);
    this.scene.add(this.spotTarget);
    this.spotLight.target = this.spotTarget;
    this.scene.add(this.spotLight);

    this.volumetricCone = createVolumetricConeMesh();
    this.volumetricCone.mesh.position.copy(this.spotLight.position);
    this.volumetricCone.material.uniforms.uColor.value.setHex(initPalette.spotColor);
    this.volumetricCone.material.uniforms.uOpacity.value = initPalette.beamOpacity;
    this.scene.add(this.volumetricCone.mesh);

    // Procedural textures
    this.shadowTexture = createContactShadowTexture();
    this.metalBumpMap = createBrushedMetalBumpMap(maxAnisotropy);
    this.floorTextures = createStudioFloorTextures(maxAnisotropy);

    // Studio seamless horizon floor
    const floorGeo = new THREE.CircleGeometry(38, 64);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: initPalette.floor,
      roughness: 0.78,
      metalness: 0.08,
      bumpMap: this.floorTextures.bumpMap,
      bumpScale: 0.008,
      roughnessMap: this.floorTextures.roughnessMap,
    });
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    // Subtle concentric studio floor inlay compass decal (polygonOffset prevents Z-fighting)
    const overlayGeo = new THREE.PlaneGeometry(14.5, 14.5);
    this.floorOverlayMat = new THREE.MeshBasicMaterial({
      map:
        this.theme === 'dark'
          ? this.floorTextures.ringOverlayDark
          : this.floorTextures.ringOverlayLight,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const overlayMesh = new THREE.Mesh(overlayGeo, this.floorOverlayMat);
    overlayMesh.rotation.x = -Math.PI / 2;
    overlayMesh.position.y = 0.02;
    this.scene.add(overlayMesh);

    // Subtle atmospheric drifting dust motes
    const moteCount = 90;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const r = 1.6 + Math.random() * 8.0;
      const a = Math.random() * Math.PI * 2;
      motePositions[i * 3] = Math.cos(a) * r;
      motePositions[i * 3 + 1] = 0.6 + Math.random() * 5.2;
      motePositions[i * 3 + 2] = Math.sin(a) * r - 0.8;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: initPalette.dustColor,
      size: 0.045,
      transparent: true,
      opacity: initPalette.dustOpacity,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.scene.add(this.dustPoints);

    // Build Hero Developer Portrait Monolith centerpiece
    this.hero = buildHeroSculpture({
      isSoftwareGl: this.isSoftwareGl,
      shadowTexture: this.shadowTexture,
      metalBumpMap: this.metalBumpMap,
      initialPortraitUrl: this.portraitUrl,
      initialName: this.portraitName,
      initialTheme: this.theme,
      maxAnisotropy,
    });
    this.hero.materials.plinth.color.setHex(initPalette.plinth);
    this.hero.materials.shell.color.setHex(initPalette.shell);
    this.scene.add(this.hero.root);

    // Build radial pop-out Skill Nodes
    this.skillRig = createSkillNodes({
      skills: params.skills,
      theme: this.theme,
      maxAnisotropy,
    });
    this.scene.add(this.skillRig.group);

    // Build orbiting interactive GitHub Project Cards
    this.sharedCardGeos = createSharedProjectCardGeometries();
    this.scene.add(this.cardGroup);
    this.setProjects(params.projects);

    // Build grounded 3D hardware consoles for LeetCode (left) and LinkedIn (right)
    this.leetcodeConsole = buildProfileConsole({
      kind: 'leetcode',
      theme: this.theme,
      leetcode: this.leetcodeData,
      linkedin: this.linkedinData,
      maxAnisotropy,
      isSoftwareGl: this.isSoftwareGl,
      shadowTexture: this.shadowTexture,
      metalBumpMap: this.metalBumpMap,
    });
    this.scene.add(this.leetcodeConsole.root);

    this.linkedinConsole = buildProfileConsole({
      kind: 'linkedin',
      theme: this.theme,
      leetcode: this.leetcodeData,
      linkedin: this.linkedinData,
      maxAnisotropy,
      isSoftwareGl: this.isSoftwareGl,
      shadowTexture: this.shadowTexture,
      metalBumpMap: this.metalBumpMap,
    });
    this.scene.add(this.linkedinConsole.root);

    // Build perimeter CSE workshop props (patrolling rovers, waving lab bot, live computer desks, server racks)
    this.workshopProps = buildWorkshopProps({
      initialTheme: this.theme,
      isSoftwareGl: this.isSoftwareGl,
      shadowTexture: this.shadowTexture,
      metalBumpMap: this.metalBumpMap,
      maxAnisotropy,
    });
    this.scene.add(this.workshopProps.root);

    this.lastSkillsSig = params.skills
      .map((s) => `${s.id}:${s.shortLabel}:${s.years}:${s.source}`)
      .join('|');

    this.rebuildInteractables();

    // Pre-warm shaders once on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = this.handleResize.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.onContextRestoredBound = () => {
      this.callbacks.onContextLost(false);
    };

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMoveBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    // Start loop (paced with afterDraw on software WebGL)
    this.startLoop();
  }

  private rebuildInteractables(): void {
    const consoleHits: THREE.Object3D[] = [];
    if (this.leetcodeConsole) consoleHits.push(this.leetcodeConsole.hitMesh);
    if (this.linkedinConsole) consoleHits.push(this.linkedinConsole.hitMesh);
    const stationHits: THREE.Object3D[] = this.workshopProps ? this.workshopProps.hitMeshes : [];
    this.interactables = [
      this.hero.hitTarget,
      ...this.projectCards.map((c) => c.hitMesh),
      ...this.skillRig.nodes.map((n) => n.hitMesh),
      ...consoleHits,
      ...stationHits,
    ];
  }

  public setProjects(projects: PortfolioProject[]): void {
    const nextSig = projects
      .map((p) => `${p.id}:${p.stars}:${p.forks}:${p.updatedAt}:${p.displayName}`)
      .join('|');
    if (nextSig === this.lastProjectsSig && this.projectCards.length > 0) {
      return;
    }
    this.lastProjectsSig = nextSig;

    // Clear existing cards cleanly
    this.projectCards.forEach((card) => {
      this.cardGroup.remove(card.group);
      this.cardGroup.remove(card.shadowDisc);
      card.dispose();
    });
    this.projectCards = [];

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    projects.forEach((project, idx) => {
      const basePose = computeProjectArcPose(idx, projects.length);
      const rig = createProjectCardRig({
        project,
        index: idx,
        basePose,
        theme: this.theme,
        maxAnisotropy,
        isSoftwareGl: this.isSoftwareGl,
        shadowTexture: this.shadowTexture,
        metalBumpMap: this.metalBumpMap,
        sharedChassisGeo: this.sharedCardGeos.chassis,
        sharedFaceGeo: this.sharedCardGeos.face,
        sharedPinGeo: this.sharedCardGeos.pin,
        sharedShadowGeo: this.sharedCardGeos.shadow,
      });
      this.projectCards.push(rig);
      this.cardGroup.add(rig.group);
      this.cardGroup.add(rig.shadowDisc);
    });

    if (
      this.selectedProjectId &&
      !projects.some((p) => p.id === this.selectedProjectId)
    ) {
      this.selectedProjectId = null;
    }

    this.rebuildInteractables();
  }

  public setSkills(skills: SkillItem[]): void {
    const nextSig = skills
      .map((s) => `${s.id}:${s.shortLabel}:${s.years}:${s.source}`)
      .join('|');
    if (nextSig === this.lastSkillsSig && this.skillRig.nodes.length > 0) {
      return;
    }
    this.lastSkillsSig = nextSig;

    // Tear down existing skill node rig cleanly
    this.scene.remove(this.skillRig.group);
    this.skillRig.nodes.forEach((n) => n.dispose());
    this.skillRig.disposeShared();

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.skillRig = createSkillNodes({
      skills,
      theme: this.theme,
      maxAnisotropy,
    });
    this.scene.add(this.skillRig.group);

    if (this.selectedSkillId && !skills.some((s) => s.id === this.selectedSkillId)) {
      this.selectedSkillId = null;
    }

    this.rebuildInteractables();
  }

  public setPortrait(url: string, name: string, fallbackUrl?: string): void {
    this.portraitUrl = url;
    this.portraitName = name;
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.hero.setPortraitImage({
      url,
      name,
      theme: this.theme,
      maxAnisotropy,
      fallbackUrl,
    });
  }

  public setTheme(nextTheme: ThemeMode): void {
    if (this.theme === nextTheme) return;
    this.theme = nextTheme;
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.floorOverlayMat.map =
      nextTheme === 'dark'
        ? this.floorTextures.ringOverlayDark
        : this.floorTextures.ringOverlayLight;
    this.floorOverlayMat.needsUpdate = true;

    this.hero.refreshPortraitOverlay(this.portraitName, nextTheme, maxAnisotropy);
    this.projectCards.forEach((c) => c.updateThemeTexture(nextTheme, maxAnisotropy));
    this.skillRig.nodes.forEach((n) => n.updateThemeTexture(nextTheme, maxAnisotropy));
    this.leetcodeConsole.updateData({
      theme: nextTheme,
      leetcode: this.leetcodeData,
      linkedin: this.linkedinData,
      maxAnisotropy,
    });
    this.linkedinConsole.updateData({
      theme: nextTheme,
      leetcode: this.leetcodeData,
      linkedin: this.linkedinData,
      maxAnisotropy,
    });
    this.workshopProps.setTheme(nextTheme);
  }

  public setExternalProfiles(
    leetcode: LeetCodeProfile | null,
    linkedin: LinkedInProfile | null,
  ): void {
    this.leetcodeData = leetcode;
    this.linkedinData = linkedin;
    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.leetcodeConsole.updateData({
      theme: this.theme,
      leetcode,
      linkedin,
      maxAnisotropy,
    });
    this.linkedinConsole.updateData({
      theme: this.theme,
      leetcode,
      linkedin,
      maxAnisotropy,
    });
  }

  public setSkillsOpen(open: boolean, moveCamera = true): void {
    this.skillsOpen = open;
    if (!open && this.selectedSkillId) {
      this.selectedSkillId = null;
    }
    if (moveCamera) {
      if (open) {
        this.applyPreset('skills');
      } else if (this.currentPreset === 'skills' || this.currentPreset === 'focus-skill') {
        this.applyPreset('overview');
      }
    }
  }

  public setSelectedItem(item: SelectedItem): void {
    if (!item) {
      this.selectedProjectId = null;
      this.selectedSkillId = null;
      return;
    }
    if (item.type === 'project') {
      this.selectedProjectId = item.data.id;
      this.selectedSkillId = null;
      const card = this.projectCards.find((c) => c.project.id === item.data.id);
      if (card) {
        this.focusProjectCard(card);
      }
    } else if (item.type === 'skill') {
      this.skillsOpen = true;
      this.selectedSkillId = item.data.id;
      this.selectedProjectId = null;
      this.focusSkillNode(item.data.id);
    }
  }

  public applyPreset(preset: CameraPreset): void {
    this.currentPreset = preset;
    this.cameraTransitionActive = true;

    if (preset === 'overview') {
      this.selectedProjectId = null;
      this.selectedSkillId = null;
      this.cameraGoalPos.set(0, 3.15, 12.45);
      this.cameraGoalTarget.set(0, 2.05, -0.75);
    } else if (preset === 'skills') {
      this.selectedProjectId = null;
      this.skillsOpen = true;
      this.cameraGoalPos.set(0, 2.25, 8.65);
      this.cameraGoalTarget.set(0, 2.15, 0.25);
    } else if (preset === 'projects') {
      this.selectedSkillId = null;
      this.cameraGoalPos.set(0, 3.45, 12.15);
      this.cameraGoalTarget.set(0, 2.35, -3.15);
    }

    this.callbacks.onStatsChange?.({ hoveredLabel: this.getHoveredLabel(), preset });
  }

  private focusProjectCard(card: ProjectCardInstance): void {
    this.currentPreset = 'focus-project';
    const base = card.basePose.position;
    const targetVec = new THREE.Vector3(base.x, base.y + 0.12, base.z);
    // Offset camera along vector from card toward center viewer zone
    const dir = new THREE.Vector3(-base.x, 0, 5.2 - base.z).normalize();
    this.cameraGoalTarget.copy(targetVec).addScaledVector(dir, 0.9);
    this.cameraGoalPos.copy(targetVec).addScaledVector(dir, 4.35);
    this.cameraGoalPos.y = base.y + 0.42;
    this.cameraTransitionActive = true;
  }

  private focusSkillNode(skillId: string): void {
    this.currentPreset = 'focus-skill';
    const idx = this.skillRig.nodes.findIndex((n) => n.skill.id === skillId);
    if (idx < 0) return;
    const pos = computeSkillBurstPosition(idx, this.skillRig.nodes.length, 1.0);
    this.cameraGoalTarget.set(pos.x * 0.65, pos.y, pos.z);
    this.cameraGoalPos.set(pos.x * 0.85, pos.y + 0.35, pos.z + 5.15);
    this.cameraTransitionActive = true;
  }

  public focusWorkstation(station: WorkstationKind): void {
    this.currentPreset = 'focus-station';
    const pos = this.workshopProps.getStationPosition(station);
    const dirX = station === 'resume' ? 1 : -1;
    this.cameraGoalTarget.set(pos.x * 0.78, 0.95, pos.z);
    this.cameraGoalPos.set(pos.x + dirX * 2.15, 1.95, pos.z + 4.35);
    this.cameraTransitionActive = true;
    this.callbacks.onStatsChange?.({ hoveredLabel: this.getHoveredLabel(), preset: 'focus-station' });
  }

  public focusConsoles(): void {
    this.currentPreset = 'overview';
    this.cameraGoalTarget.set(0, 1.05, 1.65);
    this.cameraGoalPos.set(0, 2.75, 9.6);
    this.cameraTransitionActive = true;
    this.callbacks.onStatsChange?.({ hoveredLabel: this.getHoveredLabel(), preset: 'overview' });
  }

  private getHoveredLabel(): string | null {
    if (this.hoveredHero) return 'Click to pop skills in 3D';
    if (this.hoveredGuideBot) return 'Guide Bot · Click to start guided tour';
    if (this.hoveredConsole === 'leetcode') {
      return this.leetcodeData
        ? `LeetCode · ${this.leetcodeData.totalSolved} solved`
        : 'Click to sync LeetCode';
    }
    if (this.hoveredConsole === 'linkedin') {
      return this.linkedinData?.fullName
        ? `LinkedIn · ${this.linkedinData.fullName}`
        : 'Click to sync LinkedIn';
    }
    if (this.hoveredStation === 'resume') {
      return 'Workstation 01 · Click for About, Education & Resume';
    }
    if (this.hoveredStation === 'terminal') {
      return 'Workstation 02 · Click for Live Repo README & Specs';
    }
    if (this.hoveredCardId) {
      const card = this.projectCards.find((c) => c.project.id === this.hoveredCardId);
      return card ? card.project.displayName : null;
    }
    if (this.hoveredSkillId) {
      const node = this.skillRig.nodes.find((n) => n.skill.id === this.hoveredSkillId);
      return node ? node.skill.name : null;
    }
    return null;
  }

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private performRaycast(): THREE.Intersection | null {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    for (const hit of hits) {
      const kind = hit.object.userData?.kind;
      if (kind === 'skill' && !this.skillsOpen) continue;
      return hit;
    }
    return null;
  }

  private handlePointerMove(e: PointerEvent): void {
    this.updatePointerNdc(e);
    const now = performance.now();
    if (now - this.lastHoverRaycast < 45) return;
    this.lastHoverRaycast = now;

    const hit = this.performRaycast();
    const prevHover =
      this.hoveredCardId ||
      this.hoveredSkillId ||
      this.hoveredConsole ||
      this.hoveredStation ||
      (this.hoveredGuideBot ? 'guide-bot' : null) ||
      (this.hoveredHero ? 'hero' : null);

    this.hoveredCardId = null;
    this.hoveredSkillId = null;
    this.hoveredConsole = null;
    this.hoveredStation = null;
    this.hoveredGuideBot = false;
    this.hoveredHero = false;

    if (hit) {
      const data = hit.object.userData;
      if (data.kind === 'project') {
        this.hoveredCardId = data.projectId;
        if (hit.uv) {
          this.hoveredPointerLocal.x = (hit.uv.x - 0.5) * 2;
          this.hoveredPointerLocal.y = (hit.uv.y - 0.5) * 2;
        }
      } else if (data.kind === 'skill') {
        this.hoveredSkillId = data.skillId;
      } else if (data.kind === 'console') {
        this.hoveredConsole = data.consoleKind as ProfileConsoleKind;
      } else if (data.kind === 'workstation') {
        this.hoveredStation = data.station as WorkstationKind;
      } else if (data.kind === 'guide-bot') {
        this.hoveredGuideBot = true;
      } else if (data.kind === 'hero') {
        this.hoveredHero = true;
      }
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.renderer.domElement.style.cursor = 'grab';
    }

    this.workshopProps.setHoveredStation(this.hoveredStation);
    this.workshopProps.setHoveredGuideBot(this.hoveredGuideBot);

    const nextHover =
      this.hoveredCardId ||
      this.hoveredSkillId ||
      this.hoveredConsole ||
      this.hoveredStation ||
      (this.hoveredGuideBot ? 'guide-bot' : null) ||
      (this.hoveredHero ? 'hero' : null);
    if (nextHover && nextHover !== prevHover) {
      this.callbacks.onHoverSound();
    }
    if (nextHover !== prevHover) {
      this.callbacks.onStatsChange?.({
        hoveredLabel: this.getHoveredLabel(),
        preset: this.currentPreset,
      });
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
    this.updatePointerNdc(e);
  }

  private handlePointerUp(e: PointerEvent): void {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Ignore orbit drag releases

    this.updatePointerNdc(e);
    const hit = this.performRaycast();
    if (!hit) {
      this.callbacks.onDismissOverlays?.();
      return;
    }

    const data = hit.object.userData;
    if (data.kind === 'hero') {
      const nextOpen = !this.skillsOpen;
      this.setSkillsOpen(nextOpen, true);
      this.callbacks.onSkillsToggle(nextOpen);
    } else if (data.kind === 'project') {
      const card = this.projectCards.find((c) => c.project.id === data.projectId);
      if (card) {
        this.selectedProjectId = card.project.id;
        this.selectedSkillId = null;
        this.focusProjectCard(card);
        this.callbacks.onSelect({ type: 'project', data: card.project });
      }
    } else if (data.kind === 'skill') {
      const node = this.skillRig.nodes.find((n) => n.skill.id === data.skillId);
      if (node) {
        this.selectedSkillId = node.skill.id;
        this.selectedProjectId = null;
        this.focusSkillNode(node.skill.id);
        this.callbacks.onSelect({ type: 'skill', data: node.skill });
      }
    } else if (data.kind === 'console') {
      const kind = data.consoleKind as ProfileConsoleKind;
      const targetConsole = kind === 'leetcode' ? this.leetcodeConsole : this.linkedinConsole;
      const cx = targetConsole.root.position.x;
      const cz = targetConsole.root.position.z;
      this.cameraGoalTarget.set(cx * 0.72, 0.85, cz - 0.15);
      this.cameraGoalPos.set(cx * 0.45, 1.85, cz + 4.95);
      this.cameraTransitionActive = true;
      this.callbacks.onOpenProfileTab?.(kind);
    } else if (data.kind === 'workstation') {
      const station = data.station as WorkstationKind;
      this.focusWorkstation(station);
      this.callbacks.onOpenWorkstation?.(station);
    } else if (data.kind === 'guide-bot') {
      this.callbacks.onStartTour?.();
    }
  }

  private handleResize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    this.startTimeMs = performance.now();
    this.lastFrameMs = this.startTimeMs;
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(Math.max((now - this.lastFrameMs) / 1000, 0.001), 0.05);
      this.lastFrameMs = now;
      const elapsed = (now - this.startTimeMs) / 1000;

      this.updateLightingAndTheme(dt);
      this.updateHero(elapsed, dt);
      this.updateProjectCards(elapsed, dt);
      this.updateSkillNodes(elapsed, dt);
      this.updateProfileConsoles(elapsed, dt);
      this.workshopProps.update(elapsed, dt);
      this.updateSpotlight(elapsed, dt);
      this.updateCamera(dt);

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private updateLightingAndTheme(dt: number): void {
    const p = this.theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
    const rate = 5.0;

    if (this.scene.background instanceof THREE.Color) {
      _bgColor.setHex(p.bg);
      this.scene.background.lerp(_bgColor, 1 - Math.exp(-rate * dt));
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(this.scene.background);
        this.scene.fog.density = dampValue(this.scene.fog.density, p.fogDensity, rate, dt);
      }
    }

    this.renderer.toneMappingExposure = dampValue(
      this.renderer.toneMappingExposure,
      p.exposure,
      rate,
      dt,
    );

    _targetColor.setHex(p.floor);
    this.floorMat.color.lerp(_targetColor, 1 - Math.exp(-rate * dt));

    _targetColor.setHex(p.plinth);
    this.hero.materials.plinth.color.lerp(_targetColor, 1 - Math.exp(-rate * dt));

    _targetColor.setHex(p.shell);
    this.hero.materials.shell.color.lerp(_targetColor, 1 - Math.exp(-rate * dt));

    _targetColor.setHex(p.keyColor);
    this.keyLight.color.lerp(_targetColor, 1 - Math.exp(-rate * dt));
    this.keyLight.intensity = dampValue(this.keyLight.intensity, p.keyIntensity, rate, dt);

    _targetColor.setHex(p.hemiSky);
    this.hemiLight.color.lerp(_targetColor, 1 - Math.exp(-rate * dt));
    _targetColor.setHex(p.hemiGround);
    this.hemiLight.groundColor.lerp(_targetColor, 1 - Math.exp(-rate * dt));
    this.hemiLight.intensity = dampValue(this.hemiLight.intensity, p.hemiIntensity, rate, dt);

    _targetColor.setHex(p.rimColor);
    this.rimLight.color.lerp(_targetColor, 1 - Math.exp(-rate * dt));
    this.rimLight.intensity = dampValue(this.rimLight.intensity, p.rimIntensity, rate, dt);

    _targetColor.setHex(p.spotColor);
    this.spotLight.color.lerp(_targetColor, 1 - Math.exp(-rate * dt));
    this.spotLight.intensity = dampValue(this.spotLight.intensity, p.spotIntensity, rate, dt);
    this.volumetricCone.material.uniforms.uColor.value.lerp(
      _targetColor,
      1 - Math.exp(-rate * dt),
    );
    this.volumetricCone.material.uniforms.uOpacity.value = dampValue(
      this.volumetricCone.material.uniforms.uOpacity.value,
      p.beamOpacity,
      rate,
      dt,
    );

    _targetColor.setHex(p.dustColor);
    this.dustMat.color.lerp(_targetColor, 1 - Math.exp(-rate * dt));
    this.dustMat.opacity = dampValue(this.dustMat.opacity, p.dustOpacity, rate, dt);
  }

  private updateHero(elapsed: number, dt: number): void {
    const ringExpand = this.skillsOpen ? 1.08 : 1.0;
    const hoverExpand = this.hoveredHero ? 1.04 : 1.0;
    const targetRingScale = ringExpand * hoverExpand;

    const currentScale = this.hero.outerRing.scale.x;
    const nextScale = dampValue(currentScale, targetRingScale, 6.5, dt);
    this.hero.outerRing.scale.setScalar(nextScale);
    this.hero.innerRing.scale.setScalar(
      dampValue(this.hero.innerRing.scale.x, this.skillsOpen ? 1.12 : 1.0, 6.5, dt),
    );

    // Outer halo rotates strictly in XY plane behind the portrait (never slices the face)
    this.hero.outerRing.rotation.set(0, 0, elapsed * 0.14);
    // Inner calibration ring orbits flat around the stepped plinth
    this.hero.innerRing.rotation.set(Math.PI / 2, 0, -elapsed * 0.22);

    this.hero.coreCrystal.rotation.y = elapsed * 0.9;
    this.hero.coreCrystal.rotation.x = Math.sin(elapsed * 0.8) * 0.35;
    this.hero.materials.core.emissiveIntensity = dampValue(
      this.hero.materials.core.emissiveIntensity,
      this.skillsOpen || this.hoveredHero ? 2.15 : 1.3,
      6.0,
      dt,
    );
    this.hero.accentLight.intensity = dampValue(
      this.hero.accentLight.intensity,
      this.theme === 'dark' ? (this.skillsOpen ? 3.2 : 1.9) : 0.8,
      5.0,
      dt,
    );

    // Subtle poised tilt tracking pointer on the monolith frame
    const targetFrameYaw = this.hoveredHero
      ? this.pointerNdc.x * 0.14
      : Math.sin(elapsed * 0.35) * 0.06;
    const targetFramePitch = this.hoveredHero
      ? -this.pointerNdc.y * 0.06
      : Math.cos(elapsed * 0.45) * 0.018;
    this.hero.headGroup.rotation.y = dampValue(this.hero.headGroup.rotation.y, targetFrameYaw, 4.5, dt);
    this.hero.headGroup.rotation.x = dampValue(this.hero.headGroup.rotation.x, targetFramePitch, 4.5, dt);

    // Gently rotate drifting dust motes
    this.dustPoints.rotation.y = elapsed * 0.018;
  }

  private updateProjectCards(elapsed: number, dt: number): void {
    for (let i = 0; i < this.projectCards.length; i++) {
      const card = this.projectCards[i];
      const isHovered = this.hoveredCardId === card.project.id;
      const isSelected = this.selectedProjectId === card.project.id;

      const target = computeCardInteractionTarget({
        basePose: card.basePose,
        isHovered,
        isSelected,
        pointerX: isHovered ? this.hoveredPointerLocal.x : 0,
        pointerY: isHovered ? this.hoveredPointerLocal.y : 0,
      });

      // Harmonic levitation bobbing
      const bob = Math.sin(elapsed * 0.95 + card.basePose.bobPhase) * (isSelected ? 0.025 : 0.065);
      const stiff = 135;
      const damp = 17;

      card.springs.x = stepSpring(card.springs.x, target.x, stiff, damp, dt);
      card.springs.y = stepSpring(card.springs.y, target.y + bob, stiff, damp, dt);
      card.springs.z = stepSpring(card.springs.z, target.z, stiff, damp, dt);
      card.springs.scale = stepSpring(card.springs.scale, target.scale, 150, 18, dt);
      card.springs.tiltX = stepSpring(card.springs.tiltX, target.tiltX, 160, 19, dt);
      card.springs.tiltY = stepSpring(card.springs.tiltY, target.tiltY, 160, 19, dt);

      card.group.position.set(card.springs.x.value, card.springs.y.value, card.springs.z.value);
      card.group.scale.setScalar(card.springs.scale.value);
      card.group.rotation.set(
        card.basePose.pitch + card.springs.tiltX.value,
        card.basePose.yaw + card.springs.tiltY.value,
        0,
      );

      card.shadowDisc.position.set(card.springs.x.value, 0.018, card.springs.z.value);
      card.shadowDisc.scale.setScalar(card.springs.scale.value);

      // Subtle rim glow lift on hover/selection
      const glowTarget = isSelected ? 1.35 : isHovered ? 0.92 : 0.25;
      card.edgeGlowMat.emissiveIntensity = dampValue(
        card.edgeGlowMat.emissiveIntensity,
        glowTarget,
        8.0,
        dt,
      );
    }
  }

  private updateSkillNodes(elapsed: number, dt: number): void {
    const total = this.skillRig.nodes.length;
    for (let i = 0; i < total; i++) {
      const node = this.skillRig.nodes[i];
      const isHovered = this.hoveredSkillId === node.skill.id;
      const isSelected = this.selectedSkillId === node.skill.id;

      const burstPos = computeSkillBurstPosition(i, total, this.skillsOpen ? 1.0 : 0.0);
      const bob = this.skillsOpen ? Math.sin(elapsed * 1.4 + i * 0.9) * 0.07 : 0;

      const targetX = this.skillsOpen ? burstPos.x : 0;
      const targetY = this.skillsOpen ? burstPos.y + bob : 2.05;
      const targetZ = this.skillsOpen ? burstPos.z : -0.45;
      const targetScale = this.skillsOpen
        ? isSelected
          ? 1.22
          : isHovered
            ? 1.12
            : 1.0
        : 0.001;

      const stiff = this.skillsOpen ? 120 : 200;
      const damp = this.skillsOpen ? 15 : 26;

      node.springs.x = stepSpring(node.springs.x, targetX, stiff, damp, dt);
      node.springs.y = stepSpring(node.springs.y, targetY, stiff, damp, dt);
      node.springs.z = stepSpring(node.springs.z, targetZ, stiff, damp, dt);
      node.springs.scale = stepSpring(node.springs.scale, targetScale, 145, 17, dt);

      node.group.position.set(node.springs.x.value, node.springs.y.value, node.springs.z.value);
      node.group.scale.setScalar(Math.max(node.springs.scale.value, 0.001));
      node.group.visible = node.springs.scale.value > 0.08;

      // Face camera softly so labels are always crisp and readable
      if (node.group.visible) {
        node.group.lookAt(this.camera.position);
      }

      node.bezelMat.emissiveIntensity = dampValue(
        node.bezelMat.emissiveIntensity,
        isSelected ? 1.25 : isHovered ? 0.85 : 0.18,
        8.0,
        dt,
      );

      // Update glowing tether line endpoints anchored behind portrait frame
      const attr = node.tetherGeo.attributes.position as THREE.BufferAttribute;
      attr.setXYZ(0, 0, 2.05, -0.22);
      attr.setXYZ(1, node.springs.x.value, node.springs.y.value, node.springs.z.value);
      attr.needsUpdate = true;
      node.tetherMat.opacity = dampValue(
        node.tetherMat.opacity,
        this.skillsOpen ? (isSelected || isHovered ? 0.72 : 0.28) : 0.0,
        7.5,
        dt,
      );
      node.tetherLine.visible = node.tetherMat.opacity > 0.02;
    }
  }

  private updateProfileConsoles(elapsed: number, dt: number): void {
    const consoles = [this.leetcodeConsole, this.linkedinConsole];
    consoles.forEach((c, idx) => {
      const hovered = this.hoveredConsole === c.kind;
      const targetY = c.baseScreenY + (hovered ? 0.08 : Math.sin(elapsed * 1.15 + idx * 1.9) * 0.012);
      const targetScale = hovered ? 1.07 : 1.0;
      const targetTiltX = hovered ? -0.1 : -0.22;

      c.springs.y = stepSpring(c.springs.y, targetY, 150, 18, dt);
      c.springs.scale = stepSpring(c.springs.scale, targetScale, 155, 18, dt);
      c.springs.tiltX = stepSpring(c.springs.tiltX, targetTiltX, 145, 17, dt);

      c.screenGroup.position.y = c.springs.y.value;
      c.screenGroup.scale.setScalar(c.springs.scale.value);
      c.screenGroup.rotation.x = c.springs.tiltX.value;

      c.accentMat.emissiveIntensity = dampValue(
        c.accentMat.emissiveIntensity,
        hovered ? 1.45 : 0.45,
        8.0,
        dt,
      );
    });
  }

  private updateSpotlight(elapsed: number, dt: number): void {
    if (this.selectedProjectId) {
      const card = this.projectCards.find((c) => c.project.id === this.selectedProjectId);
      if (card) this.spotAimGoal.copy(card.group.position);
    } else if (this.hoveredCardId) {
      const card = this.projectCards.find((c) => c.project.id === this.hoveredCardId);
      if (card) this.spotAimGoal.copy(card.group.position);
    } else if (this.hoveredConsole) {
      const c = this.hoveredConsole === 'leetcode' ? this.leetcodeConsole : this.linkedinConsole;
      this.spotAimGoal.set(c.root.position.x, 0.72, c.root.position.z);
    } else if (this.hoveredStation) {
      this.spotAimGoal.copy(this.workshopProps.getStationPosition(this.hoveredStation));
    } else if (this.selectedSkillId) {
      const node = this.skillRig.nodes.find((n) => n.skill.id === this.selectedSkillId);
      if (node) this.spotAimGoal.copy(node.group.position);
    } else if (this.hoveredSkillId) {
      const node = this.skillRig.nodes.find((n) => n.skill.id === this.hoveredSkillId);
      if (node) this.spotAimGoal.copy(node.group.position);
    } else {
      this.spotAimGoal.set(
        Math.sin(elapsed * 0.25) * 0.45,
        1.85,
        Math.cos(elapsed * 0.22) * 0.25,
      );
    }

    this.spotAimCurrent.lerp(this.spotAimGoal, 1 - Math.exp(-5.5 * dt));
    this.spotTarget.position.copy(this.spotAimCurrent);

    // Move spot apex slightly above target so volumetric beam sweeps smoothly
    _vA.set(this.spotAimCurrent.x * 0.35, 7.6, this.spotAimCurrent.z * 0.35 + 1.8);
    this.spotLight.position.lerp(_vA, 1 - Math.exp(-3.8 * dt));
    this.volumetricCone.mesh.position.copy(this.spotLight.position);

    _vB.subVectors(this.spotAimCurrent, this.spotLight.position);
    const dist = _vB.length();
    if (dist > 0.01) {
      _vC.copy(_vB).divideScalar(dist);
      _quat.setFromUnitVectors(_upVec, _vC);
      this.volumetricCone.mesh.quaternion.copy(_quat);
    }
  }

  private updateCamera(dt: number): void {
    if (!this.cameraTransitionActive) return;

    const lambda = 5.2;
    this.camera.position.x = dampValue(this.camera.position.x, this.cameraGoalPos.x, lambda, dt);
    this.camera.position.y = dampValue(this.camera.position.y, this.cameraGoalPos.y, lambda, dt);
    this.camera.position.z = dampValue(this.camera.position.z, this.cameraGoalPos.z, lambda, dt);

    this.controls.target.x = dampValue(this.controls.target.x, this.cameraGoalTarget.x, lambda, dt);
    this.controls.target.y = dampValue(this.controls.target.y, this.cameraGoalTarget.y, lambda, dt);
    this.controls.target.z = dampValue(this.controls.target.z, this.cameraGoalTarget.z, lambda, dt);

    if (
      this.camera.position.distanceTo(this.cameraGoalPos) < 0.03 &&
      this.controls.target.distanceTo(this.cameraGoalTarget) < 0.03
    ) {
      this.cameraTransitionActive = false;
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMoveBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.controls.dispose();
    this.hero.dispose();
    this.projectCards.forEach((c) => c.dispose());
    this.sharedCardGeos.dispose();
    this.skillRig.nodes.forEach((n) => n.dispose());
    this.skillRig.disposeShared();
    this.leetcodeConsole.dispose();
    this.linkedinConsole.dispose();
    this.workshopProps.dispose();

    this.volumetricCone.geometry.dispose();
    this.volumetricCone.material.dispose();
    this.dustGeo.dispose();
    this.dustMat.dispose();

    this.floorMat.dispose();
    this.floorOverlayMat.dispose();
    this.floorTextures.bumpMap.dispose();
    this.floorTextures.roughnessMap.dispose();
    this.floorTextures.ringOverlayDark.dispose();
    this.floorTextures.ringOverlayLight.dispose();
    this.shadowTexture.dispose();
    this.metalBumpMap.dispose();
    this.envRT.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
