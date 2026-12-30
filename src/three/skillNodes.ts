import * as THREE from 'three';
import { SkillItem, ThemeMode } from '../types/portfolio';
import { SpringState } from './physics';
import { createSkillMedallionTexture } from './textures';

export interface SkillNodeInstance {
  skill: SkillItem;
  index: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  faceMat: THREE.MeshBasicMaterial;
  faceTexture: THREE.CanvasTexture;
  bezelMat: THREE.MeshStandardMaterial;
  tetherLine: THREE.Line;
  tetherGeo: THREE.BufferGeometry;
  tetherMat: THREE.LineBasicMaterial;
  springs: {
    x: SpringState;
    y: SpringState;
    z: SpringState;
    scale: SpringState;
  };
  updateThemeTexture: (theme: ThemeMode, maxAnisotropy: number) => void;
  dispose: () => void;
}

export function createSkillNodes(params: {
  skills: SkillItem[];
  theme: ThemeMode;
  maxAnisotropy: number;
}): {
  group: THREE.Group;
  nodes: SkillNodeInstance[];
  disposeShared: () => void;
} {
  const { skills, theme, maxAnisotropy } = params;
  const parent = new THREE.Group();
  parent.name = 'SkillNodes';

  const bodyGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.08, 32);
  const ringGeo = new THREE.TorusGeometry(0.5, 0.026, 12, 36);
  const faceGeo = new THREE.CircleGeometry(0.47, 32);

  const nodes: SkillNodeInstance[] = skills.map((skill, index) => {
    const group = new THREE.Group();
    group.position.set(0, 2.05, -0.45);
    group.scale.setScalar(0.001);
    group.visible = false;

    const bezelMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(skill.color),
      metalness: 0.85,
      roughness: 0.24,
      emissive: new THREE.Color(skill.color),
      emissiveIntensity: 0.18,
    });

    const body = new THREE.Mesh(bodyGeo, bezelMat);
    body.rotation.x = Math.PI / 2;
    group.add(body);

    const rim = new THREE.Mesh(ringGeo, bezelMat);
    rim.position.z = 0.032;
    group.add(rim);

    let faceTexture = createSkillMedallionTexture(skill, theme, maxAnisotropy);
    const faceMat = new THREE.MeshBasicMaterial({
      map: faceTexture,
      color: 0xffffff,
      toneMapped: false,
    });

    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.z = 0.044;
    group.add(frontFace);

    const backFace = new THREE.Mesh(faceGeo, faceMat);
    backFace.rotation.y = Math.PI;
    backFace.position.z = -0.044;
    group.add(backFace);

    const hitMesh = new THREE.Mesh(
      faceGeo,
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
    );
    hitMesh.position.z = 0.05;
    hitMesh.userData = { kind: 'skill', skillId: skill.id, index };
    group.add(hitMesh);

    // Subtle luminous tether line from behind hero frame to medallion
    const tetherGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 2.05, -0.22),
      new THREE.Vector3(0, 2.05, -0.45),
    ]);
    const tetherMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(skill.color),
      transparent: true,
      opacity: 0.0,
    });
    const tetherLine = new THREE.Line(tetherGeo, tetherMat);
    tetherLine.visible = false;
    parent.add(tetherLine);
    parent.add(group);

    const node: SkillNodeInstance = {
      skill,
      index,
      group,
      hitMesh,
      faceMat,
      faceTexture,
      bezelMat,
      tetherLine,
      tetherGeo,
      tetherMat,
      springs: {
        x: { value: 0, velocity: 0 },
        y: { value: 2.05, velocity: 0 },
        z: { value: -0.45, velocity: 0 },
        scale: { value: 0.001, velocity: 0 },
      },
      updateThemeTexture: (nextTheme: ThemeMode, nextAniso: number) => {
        const nextTex = createSkillMedallionTexture(skill, nextTheme, nextAniso);
        faceMat.map = nextTex;
        faceMat.needsUpdate = true;
        faceTexture.dispose();
        faceTexture = nextTex;
        node.faceTexture = nextTex;
      },
      dispose: () => {
        faceTexture.dispose();
        faceMat.dispose();
        bezelMat.dispose();
        tetherGeo.dispose();
        tetherMat.dispose();
        (hitMesh.material as THREE.Material).dispose();
      },
    };

    return node;
  });

  return {
    group: parent,
    nodes,
    disposeShared: () => {
      bodyGeo.dispose();
      ringGeo.dispose();
      faceGeo.dispose();
    },
  };
}
