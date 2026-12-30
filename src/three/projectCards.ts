import * as THREE from 'three';
import { PortfolioProject, ThemeMode } from '../types/portfolio';
import { CardAnchorPose, SpringState } from './physics';
import { createProjectCardTexture } from './textures';

export interface ProjectCardInstance {
  project: PortfolioProject;
  index: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  faceMat: THREE.MeshBasicMaterial;
  faceTexture: THREE.CanvasTexture;
  frameMat: THREE.MeshStandardMaterial;
  edgeGlowMat: THREE.MeshStandardMaterial;
  shadowDisc: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  basePose: CardAnchorPose;
  springs: {
    x: SpringState;
    y: SpringState;
    z: SpringState;
    scale: SpringState;
    tiltX: SpringState;
    tiltY: SpringState;
  };
  updateThemeTexture: (theme: ThemeMode, maxAnisotropy: number) => void;
  dispose: () => void;
}

const CARD_WIDTH = 2.48;
const CARD_HEIGHT = 1.56;
const CARD_DEPTH = 0.055;

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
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

export function createProjectCardRig(params: {
  project: PortfolioProject;
  index: number;
  basePose: CardAnchorPose;
  theme: ThemeMode;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
  shadowTexture: THREE.CanvasTexture;
  metalBumpMap: THREE.CanvasTexture;
  sharedChassisGeo: THREE.BufferGeometry;
  sharedFaceGeo: THREE.BufferGeometry;
  sharedPinGeo: THREE.BufferGeometry;
  sharedShadowGeo: THREE.BufferGeometry;
}): ProjectCardInstance {
  const {
    project,
    index,
    basePose,
    theme,
    maxAnisotropy,
    isSoftwareGl,
    shadowTexture,
    metalBumpMap,
    sharedChassisGeo,
    sharedFaceGeo,
    sharedPinGeo,
    sharedShadowGeo,
  } = params;

  const group = new THREE.Group();
  group.position.set(basePose.position.x, basePose.position.y, basePose.position.z);
  group.rotation.order = 'YXZ';
  group.rotation.set(basePose.pitch, basePose.yaw, 0);

  // Anodized chassis frame
  const frameMat = new THREE.MeshStandardMaterial({
    color: theme === 'dark' ? 0x242c3a : 0xd5d0c7,
    metalness: 0.78,
    roughness: 0.34,
    bumpMap: metalBumpMap,
    bumpScale: 0.002,
  });

  const chassis = new THREE.Mesh(sharedChassisGeo, frameMat);
  chassis.castShadow = !isSoftwareGl;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Subtle accent rim strip along top bevel
  const edgeGlowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(project.accentColor),
    emissive: new THREE.Color(project.accentColor),
    emissiveIntensity: 0.35,
    metalness: 0.6,
    roughness: 0.25,
  });
  const topBarGeo = new THREE.BoxGeometry(CARD_WIDTH * 0.32, 0.022, 0.022);
  const topBar = new THREE.Mesh(topBarGeo, edgeGlowMat);
  topBar.position.set(0, CARD_HEIGHT * 0.5 + 0.016, 0.02);
  group.add(topBar);

  // High-DPI CanvasTexture faceplate (unlit tone-mapped finish prevents glare wash-out)
  let faceTexture = createProjectCardTexture(project, index, theme, maxAnisotropy);
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTexture,
    color: 0xffffff,
    toneMapped: false,
  });

  const faceMesh = new THREE.Mesh(sharedFaceGeo, faceMat);
  faceMesh.position.z = CARD_DEPTH * 0.5 + 0.018;
  group.add(faceMesh);

  // 4 machined corner pins for hardware craftsmanship
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a05b,
    metalness: 0.92,
    roughness: 0.22,
  });
  const px = CARD_WIDTH * 0.5 - 0.1;
  const py = CARD_HEIGHT * 0.5 - 0.1;
  [
    [-px, py],
    [px, py],
    [-px, -py],
    [px, -py],
  ].forEach(([cx, cy]) => {
    const pin = new THREE.Mesh(sharedPinGeo, pinMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(cx, cy, CARD_DEPTH * 0.5 + 0.022);
    group.add(pin);
  });

  // Back subtle matte plate so rotating behind cards looks clean
  const backMesh = new THREE.Mesh(sharedFaceGeo, frameMat);
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -(CARD_DEPTH * 0.5 + 0.018);
  group.add(backMesh);

  // Simplified clickable raycast proxy matching card surface
  const hitMesh = new THREE.Mesh(
    sharedFaceGeo,
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
  );
  hitMesh.position.z = CARD_DEPTH * 0.5 + 0.026;
  hitMesh.userData = { kind: 'project', projectId: project.id, index };
  group.add(hitMesh);

  // Floating contact shadow disc grounded on the studio floor beneath the card
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: theme === 'dark' ? 0.3 : 0.24,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(sharedShadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.set(basePose.position.x, 0.018, basePose.position.z);

  const instance: ProjectCardInstance = {
    project,
    index,
    group,
    hitMesh,
    faceMat,
    faceTexture,
    frameMat,
    edgeGlowMat,
    shadowDisc,
    shadowMat,
    basePose,
    springs: {
      x: { value: basePose.position.x, velocity: 0 },
      y: { value: basePose.position.y - 0.32 - index * 0.06, velocity: 1.4 },
      z: { value: basePose.position.z - 0.45, velocity: 0.8 },
      scale: { value: 0.62, velocity: 0.6 },
      tiltX: { value: 0.14, velocity: 0 },
      tiltY: { value: 0, velocity: 0 },
    },
    updateThemeTexture: (nextTheme: ThemeMode, nextAniso: number) => {
      const nextTex = createProjectCardTexture(project, index, nextTheme, nextAniso);
      faceMat.map = nextTex;
      faceMat.needsUpdate = true;
      faceTexture.dispose();
      faceTexture = nextTex;
      instance.faceTexture = nextTex;
      frameMat.color.setHex(nextTheme === 'dark' ? 0x242c3a : 0xd5d0c7);
      shadowMat.opacity = nextTheme === 'dark' ? 0.3 : 0.24;
    },
    dispose: () => {
      topBarGeo.dispose();
      faceTexture.dispose();
      faceMat.dispose();
      frameMat.dispose();
      edgeGlowMat.dispose();
      pinMat.dispose();
      shadowMat.dispose();
      (hitMesh.material as THREE.Material).dispose();
    },
  };

  return instance;
}

export function createSharedProjectCardGeometries(): {
  chassis: THREE.BufferGeometry;
  face: THREE.BufferGeometry;
  pin: THREE.BufferGeometry;
  shadow: THREE.BufferGeometry;
  dispose: () => void;
} {
  const shape = createRoundedRectShape(CARD_WIDTH, CARD_HEIGHT, 0.12);
  const chassis = new THREE.ExtrudeGeometry(shape, {
    depth: CARD_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 12,
  });
  chassis.center();

  const face = new THREE.PlaneGeometry(CARD_WIDTH - 0.12, CARD_HEIGHT - 0.12);
  const pin = new THREE.CylinderGeometry(0.022, 0.022, 0.018, 12);
  const shadow = new THREE.PlaneGeometry(2.6, 1.3);

  return {
    chassis,
    face,
    pin,
    shadow,
    dispose: () => {
      chassis.dispose();
      face.dispose();
      pin.dispose();
      shadow.dispose();
    },
  };
}
