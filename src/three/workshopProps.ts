import * as THREE from 'three';
import { ThemeMode, WorkstationKind } from '../types/portfolio';

export interface WorkshopPropsHandles {
  root: THREE.Group;
  hitMeshes: THREE.Mesh[];
  getStationPosition: (station: WorkstationKind) => THREE.Vector3;
  setHoveredStation: (station: WorkstationKind | null) => void;
  setHoveredGuideBot: (hovered: boolean) => void;
  update: (elapsed: number, dt: number) => void;
  setTheme: (theme: ThemeMode) => void;
  dispose: () => void;
}

interface RoverRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headGroup: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  patrol: (elapsed: number) => { x: number; z: number; yaw: number; speedMag: number };
  lastX: number;
  lastZ: number;
}

interface TerminalScreen {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  accent: string;
  phase: number;
  headerLabel: string;
}

function drawTerminalFrame(
  screen: TerminalScreen,
  elapsed: number,
  isDark: boolean,
): void {
  const { ctx, canvas, accent, phase, headerLabel } = screen;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = isDark ? '#08101a' : '#0f172a';
  ctx.fillRect(0, 0, w, h);

  // Subtle top bar
  ctx.fillStyle = isDark ? '#142032' : '#1e293b';
  ctx.fillRect(0, 0, w, 28);
  ctx.fillStyle = accent;
  ctx.fillRect(12, 10, 8, 8);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText(headerLabel, 28, 18);

  // Scrolling live code/syntax bars on left half
  const codeWidth = w * 0.56;
  const scrollOffset = Math.floor(elapsed * 2.2 + phase * 3);
  for (let i = 0; i < 8; i++) {
    const lineNum = i + scrollOffset;
    const indent = (lineNum % 3) * 14;
    const len = 36 + ((lineNum * 37) % 108);
    const y = 44 + i * 18;
    ctx.fillStyle = i % 3 === 0 ? accent : i % 2 === 0 ? '#64748b' : '#cbd5e1';
    ctx.globalAlpha = i === (scrollOffset % 8) ? 0.95 : 0.65;
    ctx.fillRect(16 + indent, y, Math.min(len, codeWidth - indent - 20), 6);
  }
  ctx.globalAlpha = 1;

  // Live animated oscilloscope / metric wave on right half
  const gx = w * 0.58;
  const gy = 48;
  const gw = w * 0.37;
  const gh = 68;
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(gx, gy, gw, gh);

  ctx.beginPath();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  for (let x = 0; x <= gw; x += 6) {
    const t = x / gw;
    const amp = Math.sin(t * 10 + elapsed * 3.5 + phase) * 0.35 + Math.cos(t * 21 - elapsed * 2.2) * 0.14;
    const py = gy + gh * 0.5 + amp * gh;
    if (x === 0) ctx.moveTo(gx + x, py);
    else ctx.lineTo(gx + x, py);
  }
  ctx.stroke();

  // Animated CPU / MEM bar gauges at bottom right
  for (let b = 0; b < 3; b++) {
    const by = 134 + b * 18;
    const val = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * (1.2 + b * 0.4) + phase + b));
    ctx.fillStyle = 'rgba(148,163,184,0.2)';
    ctx.fillRect(gx, by, gw, 8);
    ctx.fillStyle = b === 0 ? accent : b === 1 ? '#38bdf8' : '#34d399';
    ctx.fillRect(gx, by, gw * val, 8);
  }
}

/**
 * Adds lively CSE CAD-studio props around the portfolio perimeter:
 * - 2 autonomous wheeled rover robots patrolling outer tracks
 * - 1 waving articulated lab companion robot on a charging dock
 * - 2 dual-monitor computer workstations with live animated screens
 * - 2 compact server rack compute towers with rhythmic status LEDs
 */
export function buildWorkshopProps(params: {
  initialTheme: ThemeMode;
  isSoftwareGl: boolean;
  shadowTexture: THREE.CanvasTexture;
  metalBumpMap: THREE.CanvasTexture;
  maxAnisotropy: number;
}): WorkshopPropsHandles {
  const { initialTheme, isSoftwareGl, shadowTexture, metalBumpMap, maxAnisotropy } = params;
  const root = new THREE.Group();
  root.name = 'WorkshopProps';

  let currentTheme: ThemeMode = initialTheme;
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Shared CAD materials matched to hero monolith & consoles
  const bodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: currentTheme === 'dark' ? 0x1f293b : 0xd5dde7,
      metalness: 0.72,
      roughness: 0.36,
      bumpMap: metalBumpMap,
      bumpScale: 0.002,
    }),
  );
  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: currentTheme === 'dark' ? 0x121824 : 0x334155,
      metalness: 0.45,
      roughness: 0.65,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe09a48,
      metalness: 0.9,
      roughness: 0.24,
    }),
  );
  const cyanGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
  );
  const amberGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
  );
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: currentTheme === 'dark' ? 0.44 : 0.28,
      depthWrite: false,
    }),
  );

  // --- 1. Two autonomous patrolling wheeled rover robots ---
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16));
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 10));
  const rovers: RoverRig[] = [];

  const createRover = (opts: {
    patrol: (elapsed: number) => { x: number; z: number; yaw: number; speedMag: number };
    accentColor: number;
  }): RoverRig => {
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 0.72)), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.014;
    group.add(shadow);

    // Lower chassis
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.18, 0.42)), bodyMat);
    chassis.position.y = 0.18;
    chassis.castShadow = !isSoftwareGl;
    group.add(chassis);

    // Top deck beveled cowling
    const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.34)), darkTrimMat);
    deck.position.set(-0.02, 0.3, 0);
    group.add(deck);

    // Side brass bumper trim
    const bumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.03, 0.45)), brassMat);
    bumper.position.y = 0.12;
    group.add(bumper);

    // 4 spinning wheels with brass hubs
    const wheels: THREE.Mesh[] = [];
    const wx = 0.2;
    const wz = 0.23;
    [
      [-wx, -wz],
      [wx, -wz],
      [-wx, wz],
      [wx, wz],
    ].forEach(([x, z]) => {
      const wheel = new THREE.Mesh(wheelGeo, darkTrimMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.11, z);
      const hub = new THREE.Mesh(hubGeo, brassMat);
      wheel.add(hub);
      group.add(wheel);
      wheels.push(wheel);
    });

    // Articulated sensor turret head
    const headGroup = new THREE.Group();
    headGroup.position.set(0.06, 0.38, 0);
    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 12)), brassMat);
    headGroup.add(neck);

    const headBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.26)), bodyMat);
    headBox.position.y = 0.11;
    headGroup.add(headBox);

    const visorMat = opts.accentColor === 0x38bdf8 ? cyanGlowMat : amberGlowMat;
    const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.055, 0.2)), visorMat);
    visor.position.set(0.125, 0.115, 0);
    headGroup.add(visor);

    // Tiny antenna + blinking tip beacon
    const antenna = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6)), darkTrimMat);
    antenna.position.set(-0.08, 0.26, -0.08);
    headGroup.add(antenna);

    const beaconMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: opts.accentColor,
        emissive: opts.accentColor,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    );
    const tip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 8, 8)), beaconMat);
    tip.position.set(-0.08, 0.36, -0.08);
    headGroup.add(tip);

    group.add(headGroup);
    const start = opts.patrol(0);
    group.position.set(start.x, 0, start.z);
    group.rotation.y = start.yaw;
    root.add(group);
    return {
      group,
      wheels,
      headGroup,
      beaconMat,
      patrol: opts.patrol,
      lastX: start.x,
      lastZ: start.z,
    };
  };

  // Rover 1 (cyan): patrols a clean front-floor runway between the LeetCode & LinkedIn consoles
  // (never clips consoles, plinth, or bottom ControlDock)
  rovers.push(
    createRover({
      accentColor: 0x38bdf8,
      patrol: (t) => {
        const s = Math.sin(t * 0.48 + 0.4);
        const ds = Math.cos(t * 0.48 + 0.4) * 0.48;
        const x = s * 1.55;
        const z = 2.08 + Math.cos(s * 0.9) * 0.16;
        const vx = ds * 1.55;
        const vz = -Math.sin(s * 0.9) * 0.9 * ds * 0.16;
        return {
          x,
          z,
          yaw: Math.atan2(-vz, vx),
          speedMag: Math.hypot(vx, vz),
        };
      },
    }),
    // Rover 2 (amber): patrols the open rear semi-arc behind the hero plinth & under the project wings
    createRover({
      accentColor: 0xf59e0b,
      patrol: (t) => {
        // Angle swings smoothly between left-rear and right-rear behind plinth (z < -0.5)
        const u = Math.sin(t * 0.34 - 0.5);
        const du = Math.cos(t * 0.34 - 0.5) * 0.34;
        const angle = Math.PI * 1.5 + u * 1.05; // [pi*1.5 - 1.05, pi*1.5 + 1.05]
        const dAngle = du * 1.05;
        const r = 3.1;
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        const vx = -Math.sin(angle) * r * dAngle;
        const vz = Math.cos(angle) * r * dAngle;
        return {
          x,
          z,
          yaw: Math.atan2(-vz, vx),
          speedMag: Math.hypot(vx, vz),
        };
      },
    }),
  );

  // --- 2. Articulated Waving Companion Lab Bot on Side Charging Pad ---
  const compBot = new THREE.Group();
  compBot.position.set(-4.72, 0, 1.38);
  compBot.rotation.y = 0.78;

  const padShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.1, 1.1)), shadowMat);
  padShadow.rotation.x = -Math.PI / 2;
  padShadow.position.y = 0.015;
  compBot.add(padShadow);

  const chargePad = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.06, 24)), darkTrimMat);
  chargePad.position.y = 0.03;
  compBot.add(chargePad);

  const padRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      roughness: 0.25,
    }),
  );
  const padRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.39, 0.015, 8, 32)), padRingMat);
  padRing.rotation.x = Math.PI / 2;
  padRing.position.y = 0.062;
  compBot.add(padRing);

  const botTorsoGroup = new THREE.Group();
  botTorsoGroup.position.y = 0.06;
  const botPedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.46, 16)), bodyMat);
  botPedestal.position.y = 0.23;
  botPedestal.castShadow = !isSoftwareGl;
  botTorsoGroup.add(botPedestal);

  const botChestRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.014, 8, 24)), brassMat);
  botChestRing.rotation.x = Math.PI / 2;
  botChestRing.position.y = 0.36;
  botTorsoGroup.add(botChestRing);

  const botHead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.22, 0.24)), bodyMat);
  botHead.position.y = 0.58;
  botTorsoGroup.add(botHead);

  const botEyeL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 10, 10)), cyanGlowMat);
  botEyeL.position.set(-0.07, 0.59, 0.125);
  botTorsoGroup.add(botEyeL);
  const botEyeR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 10, 10)), cyanGlowMat);
  botEyeR.position.set(0.07, 0.59, 0.125);
  botTorsoGroup.add(botEyeR);

  // Articulated waving arm
  const botArmPivot = new THREE.Group();
  botArmPivot.position.set(0.22, 0.42, 0);
  const upperArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 8)), brassMat);
  upperArm.position.y = 0.11;
  botArmPivot.add(upperArm);
  const claw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.08, 0.05)), darkTrimMat);
  claw.position.y = 0.26;
  botArmPivot.add(claw);
  botTorsoGroup.add(botArmPivot);

  compBot.add(botTorsoGroup);
  root.add(compBot);

  // --- 3. Two Dual-Monitor Computer Workstations with Live Animated Terminal Screens ---
  const terminalScreens: TerminalScreen[] = [];
  const hitMeshes: THREE.Mesh[] = [];
  const stationPositions: Record<WorkstationKind, THREE.Vector3> = {
    resume: new THREE.Vector3(-5.65, 0.9, -0.45),
    terminal: new THREE.Vector3(5.65, 0.9, -0.45),
  };
  const stationGlowMats: Partial<Record<WorkstationKind, THREE.MeshStandardMaterial>> = {};
  let hoveredStation: WorkstationKind | null = null;
  let hoveredGuideBot = false;

  const hitMat = trackMat(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );

  // Raycast hitbox covering companion waving guide bot
  const guideBotHitMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.5, 0.92, 12)), hitMat);
  guideBotHitMesh.position.set(0, 0.46, 0);
  guideBotHitMesh.userData = { kind: 'guide-bot' };
  compBot.add(guideBotHitMesh);
  hitMeshes.push(guideBotHitMesh);

  const createWorkstation = (opts: {
    station: WorkstationKind;
    headerLabel: string;
    x: number;
    z: number;
    yaw: number;
    accent: string;
    phase: number;
  }) => {
    const desk = new THREE.Group();
    desk.position.set(opts.x, 0, opts.z);
    desk.rotation.y = opts.yaw;
    stationPositions[opts.station].set(opts.x, 0.95, opts.z);

    const dShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.3, 1.35)), shadowMat);
    dShadow.rotation.x = -Math.PI / 2;
    dShadow.position.y = 0.015;
    desk.add(dShadow);

    // Desk slab + 4 brushed aluminum legs
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.06, 0.86)), bodyMat);
    top.position.y = 0.72;
    top.castShadow = !isSoftwareGl;
    top.receiveShadow = true;
    desk.add(top);

    const legGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.032, 0.72, 10));
    [
      [-0.78, -0.34],
      [0.78, -0.34],
      [-0.78, 0.34],
      [0.78, 0.34],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, darkTrimMat);
      leg.position.set(lx, 0.36, lz);
      desk.add(leg);
    });

    // Live animated monitor CanvasTexture
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAnisotropy;

    if (ctx) {
      const screenObj: TerminalScreen = {
        canvas,
        ctx,
        texture,
        accent: opts.accent,
        phase: opts.phase,
        headerLabel: opts.headerLabel,
      };
      drawTerminalFrame(screenObj, 0, currentTheme === 'dark');
      terminalScreens.push(screenObj);
    }

    const screenMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: texture,
        color: 0xffffff,
        toneMapped: false,
      }),
    );

    const accentHex = opts.accent === '#38bdf8' ? 0x38bdf8 : 0xf59e0b;
    const deskGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      }),
    );
    stationGlowMats[opts.station] = deskGlowMat;

    // Primary ultra-wide monitor + stand
    const standPole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.28, 0.06)), darkTrimMat);
    standPole.position.set(0, 0.88, -0.18);
    desk.add(standPole);

    const monitorHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.48, 0.045)), darkTrimMat);
    monitorHousing.position.set(0, 1.08, -0.15);
    desk.add(monitorHousing);

    const monitorAccentStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.025, 0.05)), deskGlowMat);
    monitorAccentStrip.position.set(0, 1.33, -0.15);
    desk.add(monitorAccentStrip);

    const screenPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.1, 0.42)), screenMat);
    screenPlane.position.set(0, 1.08, -0.125);
    desk.add(screenPlane);

    // Angled side secondary vertical monitor
    const sideMon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.46, 0.04)), darkTrimMat);
    sideMon.position.set(0.74, 1.05, -0.05);
    sideMon.rotation.y = -0.45;
    desk.add(sideMon);

    const sideScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.28, 0.4)), screenMat);
    sideScreen.position.set(0.728, 1.05, -0.025);
    sideScreen.rotation.y = -0.45;
    desk.add(sideScreen);

    // Keyboard & mouse
    const kb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.022, 0.18)), darkTrimMat);
    kb.position.set(-0.08, 0.76, 0.18);
    desk.add(kb);
    const mouse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.024, 0.11)), brassMat);
    mouse.position.set(0.34, 0.76, 0.18);
    desk.add(mouse);

    // Compact glowing desktop PC tower under right edge
    const pcTower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.56, 0.52)), darkTrimMat);
    pcTower.position.set(-0.56, 0.28, 0.05);
    pcTower.castShadow = !isSoftwareGl;
    desk.add(pcTower);

    const fanRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.085, 0.012, 8, 20)), deskGlowMat);
    fanRing.position.set(-0.56, 0.36, 0.315);
    desk.add(fanRing);

    // Raycast hitbox covering desk & dual monitors
    const hitMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.95, 1.45, 1.15)), hitMat);
    hitMesh.position.set(0, 0.74, 0);
    hitMesh.userData = { kind: 'workstation', station: opts.station };
    desk.add(hitMesh);
    hitMeshes.push(hitMesh);

    root.add(desk);
  };

  createWorkstation({
    station: 'resume',
    headerLabel: 'BIO.MD // RESUME',
    x: -5.65,
    z: -0.45,
    yaw: 0.72,
    accent: '#38bdf8',
    phase: 0.2,
  });
  createWorkstation({
    station: 'terminal',
    headerLabel: 'README.MD // SPECS',
    x: 5.65,
    z: -0.45,
    yaw: -0.72,
    accent: '#f59e0b',
    phase: 2.1,
  });

  // --- 4. Two Compact Server Rack Compute Towers with Blinking Status LEDs ---
  const serverLeds: Array<{ mat: THREE.MeshStandardMaterial; phase: number }> = [];

  const createServerRack = (x: number, z: number, yaw: number, phaseOffset: number) => {
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    rack.rotation.y = yaw;

    const rShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.5, 1.2)), shadowMat);
    rShadow.rotation.x = -Math.PI / 2;
    rShadow.position.y = 0.015;
    rack.add(rShadow);

    const cabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 2.38, 0.66)), darkTrimMat);
    cabinet.position.y = 1.19;
    cabinet.castShadow = !isSoftwareGl;
    rack.add(cabinet);

    const trimCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.06, 0.7)), brassMat);
    trimCap.position.y = 2.4;
    rack.add(trimCap);

    // 7 server blade faceplates + tiny status LEDs
    const bladeGeo = trackGeo(new THREE.BoxGeometry(0.76, 0.22, 0.03));
    const ledGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.028, 0.02));
    for (let i = 0; i < 7; i++) {
      const y = 0.34 + i * 0.29;
      const blade = new THREE.Mesh(bladeGeo, bodyMat);
      blade.position.set(0, y, 0.335);
      rack.add(blade);

      const colorHex = i % 3 === 0 ? 0x38bdf8 : i % 3 === 1 ? 0x34d399 : 0xf59e0b;
      const ledMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 1.1,
          roughness: 0.2,
        }),
      );
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(-0.28, y, 0.355);
      rack.add(led);
      serverLeds.push({ mat: ledMat, phase: phaseOffset + i * 0.85 });
    }

    root.add(rack);
  };

  createServerRack(-7.35, -3.55, 0.54, 0.0);
  createServerRack(7.35, -3.55, -0.54, 1.7);

  let lastScreenUpdate = -1;

  return {
    root,
    hitMeshes,
    getStationPosition: (station: WorkstationKind) => stationPositions[station].clone(),
    setHoveredStation: (station: WorkstationKind | null) => {
      hoveredStation = station;
    },
    setHoveredGuideBot: (hovered: boolean) => {
      hoveredGuideBot = hovered;
    },
    update: (elapsed: number, _dt: number) => {
      // Update patrolling rovers along collision-free drafting lanes
      rovers.forEach((rover, i) => {
        const pose = rover.patrol(elapsed);
        const dx = pose.x - rover.lastX;
        const dz = pose.z - rover.lastZ;
        const dist = Math.hypot(dx, dz);
        rover.lastX = pose.x;
        rover.lastZ = pose.z;

        rover.group.position.set(pose.x, 0, pose.z);
        rover.group.rotation.y = pose.yaw;

        if (dist > 0.0001) {
          rover.wheels.forEach((w) => {
            w.rotation.y += dist * 9.0;
          });
        }
        rover.headGroup.rotation.y = Math.sin(elapsed * 1.4 + i * 2.1) * 0.42;
        rover.beaconMat.emissiveIntensity = 0.7 + 0.9 * (0.5 + 0.5 * Math.sin(elapsed * 4.5 + i));
      });

      // Animate waving companion robot (waves faster & glows on hover)
      const waveRate = hoveredGuideBot ? 6.2 : 3.1;
      const waveAmp = hoveredGuideBot ? 0.52 : 0.35;
      botTorsoGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.28;
      botArmPivot.rotation.z = -0.35 + Math.sin(elapsed * waveRate) * waveAmp;
      const ringTarget = hoveredGuideBot ? 2.6 : 1.0 + 0.25 * Math.sin(elapsed * 2.4);
      padRingMat.emissiveIntensity += (ringTarget - padRingMat.emissiveIntensity) * 0.2;

      // Subtle hover boost on workstation accents
      (['resume', 'terminal'] as WorkstationKind[]).forEach((st) => {
        const mat = stationGlowMats[st];
        if (!mat) return;
        const target = hoveredStation === st ? 2.15 : 1.05;
        mat.emissiveIntensity += (target - mat.emissiveIntensity) * 0.2;
      });

      // Rhythmic server rack status lights
      serverLeds.forEach((s) => {
        const pulse = 0.45 + 0.95 * (0.5 + 0.5 * Math.sin(elapsed * 2.8 + s.phase));
        s.mat.emissiveIntensity = pulse;
      });

      // Refresh live terminal CanvasTextures gently (~4fps) so computers run smoothly
      if (elapsed - lastScreenUpdate >= 0.26) {
        lastScreenUpdate = elapsed;
        const isDark = currentTheme === 'dark';
        terminalScreens.forEach((sc) => {
          drawTerminalFrame(sc, elapsed, isDark);
          sc.texture.needsUpdate = true;
        });
      }
    },
    setTheme: (nextTheme: ThemeMode) => {
      if (currentTheme === nextTheme) return;
      currentTheme = nextTheme;
      bodyMat.color.setHex(nextTheme === 'dark' ? 0x1f293b : 0xd5dde7);
      darkTrimMat.color.setHex(nextTheme === 'dark' ? 0x121824 : 0x334155);
      shadowMat.opacity = nextTheme === 'dark' ? 0.44 : 0.28;
      lastScreenUpdate = -1;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      terminalScreens.forEach((sc) => sc.texture.dispose());
    },
  };
}
