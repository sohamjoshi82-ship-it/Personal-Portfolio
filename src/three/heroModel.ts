import * as THREE from 'three';
import { ThemeMode } from '../types/portfolio';
import { drawPortraitToCanvasTexture } from './textures';

export interface HeroSculptureHandles {
  root: THREE.Group;
  hitTarget: THREE.Mesh;
  headGroup: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  coreCrystal: THREE.Mesh;
  accentLight: THREE.PointLight;
  materials: {
    plinth: THREE.MeshStandardMaterial;
    shell: THREE.MeshStandardMaterial;
    brass: THREE.MeshPhysicalMaterial;
    titanium: THREE.MeshStandardMaterial;
    visor: THREE.MeshPhysicalMaterial;
    core: THREE.MeshStandardMaterial;
    shadowMat: THREE.MeshBasicMaterial;
  };
  setPortraitImage: (params: {
    url: string;
    name: string;
    theme: ThemeMode;
    maxAnisotropy: number;
    fallbackUrl?: string;
  }) => void;
  refreshPortraitOverlay: (name: string, theme: ThemeMode, maxAnisotropy: number) => void;
  dispose: () => void;
}

const FRAME_W = 1.72;
const FRAME_H = 2.28;
const FRAME_DEPTH = 0.085;

function createRoundedFrameShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Precision-machined CAD 3D Portrait Monolith representing the developer themselves
 * (14+ composite hardware parts on a stepped drafting turntable plinth).
 */
export function buildHeroSculpture(params: {
  isSoftwareGl: boolean;
  shadowTexture: THREE.CanvasTexture;
  metalBumpMap: THREE.CanvasTexture;
  initialPortraitUrl: string;
  initialName: string;
  initialTheme: ThemeMode;
  maxAnisotropy: number;
}): HeroSculptureHandles {
  const {
    isSoftwareGl,
    shadowTexture,
    metalBumpMap,
    initialPortraitUrl,
    initialName,
    initialTheme,
    maxAnisotropy,
  } = params;

  const root = new THREE.Group();
  root.name = 'DeveloperPortraitMonolith';

  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  let loadedImg: HTMLImageElement | null = null;
  let currentUrl = '';
  let loadRequestId = 0;

  // Materials with calibrated roughness/metalness contrast
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x161f2e,
    roughness: 0.82,
    metalness: 0.14,
  });

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x1c2536,
    roughness: 0.42,
    metalness: 0.72,
    bumpMap: metalBumpMap,
    bumpScale: 0.003,
  });

  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe09a48,
    metalness: 0.94,
    roughness: 0.22,
    bumpMap: metalBumpMap,
    bumpScale: 0.004,
    clearcoat: 0.35,
    clearcoatRoughness: 0.2,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x6b7c93,
    metalness: 0.88,
    roughness: 0.32,
    bumpMap: metalBumpMap,
    bumpScale: 0.003,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    metalness: 0.1,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.7,
    transparent: true,
    opacity: isSoftwareGl ? 0.14 : 0.2,
    ior: 1.5,
    thickness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xf4c482,
    emissive: 0xe09a48,
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.4,
  });

  // Portrait CanvasTexture material (glare-free so skin tones & glasses read faithfully)
  let portraitTex = drawPortraitToCanvasTexture({
    image: null,
    fallbackName: initialName,
    theme: initialTheme,
    maxAnisotropy,
  });
  const portraitMat = new THREE.MeshBasicMaterial({
    map: portraitTex,
    color: 0xffffff,
    toneMapped: false,
  });

  const applyPortraitCanvas = (name: string, theme: ThemeMode, aniso: number) => {
    const nextTex = drawPortraitToCanvasTexture({
      image: loadedImg,
      fallbackName: name,
      theme,
      maxAnisotropy: aniso,
    });
    portraitMat.map = nextTex;
    portraitMat.needsUpdate = true;
    portraitTex.dispose();
    portraitTex = nextTex;
  };

  // 1. Soft radial contact shadow grounded cleanly on drafting floor (y = 0.015)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 3.8)), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // 2. Precision stepped turntable plinth (LatheGeometry, y = 0 .. 0.56)
  const plinthPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.42, 0.0),
    new THREE.Vector2(1.42, 0.12),
    new THREE.Vector2(1.28, 0.18),
    new THREE.Vector2(1.28, 0.3),
    new THREE.Vector2(1.06, 0.36),
    new THREE.Vector2(1.02, 0.5),
    new THREE.Vector2(0.88, 0.56),
    new THREE.Vector2(0.0, 0.56),
  ];
  const plinthMesh = new THREE.Mesh(
    trackGeo(new THREE.LatheGeometry(plinthPoints, 56)),
    plinthMat,
  );
  plinthMesh.castShadow = !isSoftwareGl;
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);

  // 3. Machined copper calibration rings recessed on plinth
  const baseRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.29, 0.018, 12, 64)),
    brassMat,
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.185;
  root.add(baseRing);

  const upperPlinthRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.98, 0.022, 12, 64)),
    brassMat,
  );
  upperPlinthRing.rotation.x = Math.PI / 2;
  upperPlinthRing.position.y = 0.51;
  root.add(upperPlinthRing);

  // 4. Dual angled titanium gantry support pillars anchoring monolith to plinth
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.06, 0.72, 16));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.06, 16));
  [-0.56, 0.56].forEach((px) => {
    const pillar = new THREE.Mesh(pillarGeo, titaniumMat);
    pillar.position.set(px, 0.82, 0);
    pillar.castShadow = !isSoftwareGl;
    root.add(pillar);

    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.set(px, 0.56, 0);
    root.add(collar);
  });

  // Lower horizontal structural crossbar under frame
  const crossBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.36, 0.08, 0.14)),
    titaniumMat,
  );
  crossBar.position.set(0, 0.96, 0);
  crossBar.castShadow = !isSoftwareGl;
  root.add(crossBar);

  // 5. Monolith Portrait Frame Group (subtle organic breathing poise on headGroup handle)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.15, 0);
  root.add(headGroup);

  // Beveled anodized aluminum chassis frame
  const frameShape = createRoundedFrameShape(FRAME_W + 0.18, FRAME_H + 0.18, 0.09);
  const frameGeo = trackGeo(
    new THREE.ExtrudeGeometry(frameShape, {
      depth: FRAME_DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.024,
      bevelSegments: 3,
      curveSegments: 16,
    }),
  );
  frameGeo.center();
  const frameMesh = new THREE.Mesh(frameGeo, shellMat);
  frameMesh.castShadow = !isSoftwareGl;
  frameMesh.receiveShadow = true;
  headGroup.add(frameMesh);

  // Outer perimeter copper/brass trim bezel
  const trimBarH = trackGeo(new THREE.BoxGeometry(FRAME_W + 0.24, 0.028, 0.04));
  const topTrim = new THREE.Mesh(trimBarH, brassMat);
  topTrim.position.set(0, (FRAME_H + 0.2) * 0.5, 0.04);
  headGroup.add(topTrim);

  const botTrim = new THREE.Mesh(trimBarH, brassMat);
  botTrim.position.set(0, -(FRAME_H + 0.2) * 0.5, 0.04);
  headGroup.add(botTrim);

  // 6. Portrait high-DPI image plate inside frame
  const photoGeo = trackGeo(new THREE.PlaneGeometry(FRAME_W, FRAME_H));
  const photoMesh = new THREE.Mesh(photoGeo, portraitMat);
  photoMesh.position.z = FRAME_DEPTH * 0.5 + 0.028;
  headGroup.add(photoMesh);

  // Back etched technical slate plate so 360° orbit looks sleek from behind
  const backPlate = new THREE.Mesh(photoGeo, plinthMat);
  backPlate.rotation.y = Math.PI;
  backPlate.position.z = -(FRAME_DEPTH * 0.5 + 0.028);
  headGroup.add(backPlate);

  // 7. Four precision machined corner clamp bolts
  const boltGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 6));
  const bx = FRAME_W * 0.5 + 0.04;
  const by = FRAME_H * 0.5 + 0.04;
  [
    [-bx, by],
    [bx, by],
    [-bx, -by],
    [bx, -by],
  ].forEach(([cx, cy]) => {
    const bolt = new THREE.Mesh(boltGeo, brassMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(cx, cy, FRAME_DEPTH * 0.5 + 0.022);
    headGroup.add(bolt);
  });

  // 8. Top luminous registration core crystal (pulses warmly when skills pop!)
  const topSocket = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.11, 0.018, 12, 24)),
    brassMat,
  );
  topSocket.position.set(0, FRAME_H * 0.5 + 0.21, 0.02);
  headGroup.add(topSocket);

  const coreCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.068, 0)), coreMat);
  coreCrystal.position.set(0, FRAME_H * 0.5 + 0.21, 0.02);
  headGroup.add(coreCrystal);

  // 9. Calibrated CAD rings framing the monolith without ever crossing the portrait plane
  // Outer brass halo sits strictly behind the frame (z = -0.34, rotating in XY plane)
  const outerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.68, 0.018, 12, 96)),
    brassMat,
  );
  outerRing.position.set(0, 2.15, -0.34);
  outerRing.rotation.set(0, 0, 0);
  root.add(outerRing);

  // Inner titanium turntable calibration ring orbits flat around the stepped plinth
  const innerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.48, 0.015, 10, 84)),
    titaniumMat,
  );
  innerRing.position.set(0, 0.54, 0);
  innerRing.rotation.set(Math.PI / 2, 0, 0);
  root.add(innerRing);

  // 10. Subtle front accent light illuminating frame bevels
  const accentLight = new THREE.PointLight(0xe09a48, 1.7, 7, 2);
  accentLight.position.set(0, 2.0, 1.25);
  root.add(accentLight);

  // 11. Simplified invisible proxy collider matching the full monolith frame for crisp raycasting
  const hitTarget = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(FRAME_W + 0.28, FRAME_H + 0.55, 0.45)),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitTarget.position.set(0, 2.05, 0);
  hitTarget.userData = { kind: 'hero' };
  root.add(hitTarget);

  const setPortraitImage: HeroSculptureHandles['setPortraitImage'] = ({
    url,
    name,
    theme,
    maxAnisotropy: aniso,
    fallbackUrl,
  }) => {
    const reqId = ++loadRequestId;
    if (!url) {
      loadedImg = null;
      currentUrl = '';
      applyPortraitCanvas(name, theme, aniso);
      return;
    }

    if (url === currentUrl && loadedImg) {
      applyPortraitCanvas(name, theme, aniso);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (reqId !== loadRequestId) return;
      loadedImg = img;
      currentUrl = url;
      applyPortraitCanvas(name, theme, aniso);
    };
    img.onerror = () => {
      if (reqId !== loadRequestId) return;
      if (fallbackUrl && fallbackUrl !== url) {
        setPortraitImage({
          url: fallbackUrl,
          name,
          theme,
          maxAnisotropy: aniso,
        });
      } else {
        loadedImg = null;
        currentUrl = '';
        applyPortraitCanvas(name, theme, aniso);
      }
    };
    img.src = url;
  };

  // Load initial portrait immediately
  setPortraitImage({
    url: initialPortraitUrl,
    name: initialName,
    theme: initialTheme,
    maxAnisotropy,
  });

  return {
    root,
    hitTarget,
    headGroup,
    outerRing,
    innerRing,
    coreCrystal,
    accentLight,
    materials: {
      plinth: plinthMat,
      shell: shellMat,
      brass: brassMat,
      titanium: titaniumMat,
      visor: visorMat,
      core: coreMat,
      shadowMat,
    },
    setPortraitImage,
    refreshPortraitOverlay: (name, theme, aniso) => {
      applyPortraitCanvas(name, theme, aniso);
    },
    dispose: () => {
      loadRequestId++;
      geometries.forEach((g) => g.dispose());
      portraitTex.dispose();
      portraitMat.dispose();
      plinthMat.dispose();
      shellMat.dispose();
      brassMat.dispose();
      titaniumMat.dispose();
      visorMat.dispose();
      coreMat.dispose();
      shadowMat.dispose();
      (hitTarget.material as THREE.Material).dispose();
    },
  };
}
