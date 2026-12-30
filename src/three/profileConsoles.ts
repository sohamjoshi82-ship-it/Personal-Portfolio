import * as THREE from 'three';
import { LeetCodeProfile, LinkedInProfile, ThemeMode } from '../types/portfolio';
import { SpringState, computeProfileConsolePose } from './physics';
import { formatCompactNumber } from '../utils/github';

export type ProfileConsoleKind = 'leetcode' | 'linkedin';

export interface ProfileConsoleInstance {
  kind: ProfileConsoleKind;
  root: THREE.Group;
  screenGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  faceMat: THREE.MeshBasicMaterial;
  faceTexture: THREE.CanvasTexture;
  frameMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  baseYaw: number;
  baseScreenY: number;
  springs: {
    y: SpringState;
    scale: SpringState;
    tiltX: SpringState;
  };
  updateData: (params: {
    theme: ThemeMode;
    leetcode: LeetCodeProfile | null;
    linkedin: LinkedInProfile | null;
    maxAnisotropy: number;
  }) => void;
  dispose: () => void;
}

const PLATE_W = 1.72;
const PLATE_H = 1.08;
const PLATE_D = 0.055;

function createRoundedShape(w: number, h: number, r: number): THREE.Shape {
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

function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - size, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y + size);
  ctx.stroke();
  ctx.restore();
}

function drawEllipsisText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
): void {
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let out = text;
  while (out.length > 0 && ctx.measureText(`${out}...`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  ctx.fillText(`${out}...`, x, y);
}

function drawConsoleBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: ThemeMode,
  accent: string,
): void {
  const isDark = theme === 'dark';
  const grad = ctx.createLinearGradient(0, 0, width, height);
  if (isDark) {
    grad.addColorStop(0, '#101927');
    grad.addColorStop(1, '#0a1019');
  } else {
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(1, '#e7edf3');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Fine CAD grid lines
  ctx.strokeStyle = isDark ? 'rgba(125,175,232,0.06)' : 'rgba(15,23,42,0.05)';
  ctx.lineWidth = 1;
  for (let x = 64; x < width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 64; y < height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Outer technical border + accent bar
  ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.fillStyle = accent;
  ctx.fillRect(64, 58, 92, 8);

  const crossColor = isDark ? 'rgba(224,154,72,0.42)' : 'rgba(15,23,42,0.28)';
  drawCrosshair(ctx, 42, 42, 10, crossColor);
  drawCrosshair(ctx, width - 42, 42, 10, crossColor);
  drawCrosshair(ctx, 42, height - 42, 10, crossColor);
  drawCrosshair(ctx, width - 42, height - 42, 10, crossColor);
}

function createLeetCodeTexture(
  profile: LeetCodeProfile | null,
  theme: ThemeMode,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isDark = theme === 'dark';
    const accent = '#f59e0b';
    drawConsoleBackground(ctx, w, h, theme, accent);

    // Header
    ctx.fillStyle = accent;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('LEETCODE  ·  DSA TELEMETRY', 64, 118);

    if (profile) {
      // Big total solved figure
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 112px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.fillText(String(profile.totalSolved), 64, 252);

      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '600 30px "JetBrains Mono", monospace';
      ctx.fillText('PROBLEMS SOLVED', 64, 300);

      // Right side handle & rating
      ctx.textAlign = 'right';
      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 36px "Bricolage Grotesque", system-ui, sans-serif';
      drawEllipsisText(ctx, `@${profile.username}`, w - 64, 206, 400);

      if (profile.contestRating) {
        ctx.fillStyle = accent;
        ctx.font = '700 32px "JetBrains Mono", monospace';
        ctx.fillText(`Rating ${Math.round(profile.contestRating)}`, w - 64, 256);
      }
      if (profile.ranking) {
        ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
        ctx.font = '600 26px "JetBrains Mono", monospace';
        ctx.fillText(`Rank #${formatCompactNumber(profile.ranking)}`, w - 64, 298);
      }
      ctx.textAlign = 'left';

      // Divider
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(64, 344);
      ctx.lineTo(w - 64, 344);
      ctx.stroke();

      // Easy / Medium / Hard progress bars
      const total = Math.max(profile.totalSolved, 1);
      const bars = [
        { label: 'EASY', count: profile.easySolved, color: '#10b981', y: 398 },
        { label: 'MED', count: profile.mediumSolved, color: '#f59e0b', y: 452 },
        { label: 'HARD', count: profile.hardSolved, color: '#f43f5e', y: 506 },
      ];
      const barX = 186;
      const barW = 630;
      bars.forEach((b) => {
        ctx.fillStyle = b.color;
        ctx.font = '700 26px "JetBrains Mono", monospace';
        ctx.fillText(b.label, 64, b.y + 8);

        ctx.fillStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.12)';
        ctx.fillRect(barX, b.y - 14, barW, 24);

        const fillW = Math.max(12, Math.round((b.count / total) * barW));
        ctx.fillStyle = b.color;
        ctx.fillRect(barX, b.y - 14, fillW, 24);

        ctx.textAlign = 'right';
        ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        ctx.font = '700 28px "JetBrains Mono", monospace';
        ctx.fillText(String(b.count), w - 64, b.y + 8);
        ctx.textAlign = 'left';
      });

      // Footer tags + action
      const topTags = profile.topTags
        .slice(0, 3)
        .map((t) => `${t.tagName} (${t.problemsSolved})`)
        .join(' · ');
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '600 22px "JetBrains Mono", monospace';
      drawEllipsisText(ctx, topTags || 'Public stats synced live', 64, 578, 690);

      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = '700 24px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Sync ↗', w - 64, 578);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 72px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.fillText('LeetCode', 64, 248);

      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '500 34px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Click this console to sync live solved', 64, 326);
      ctx.fillText('counts, contest rating & top DSA tags.', 64, 376);

      // Subtle wireframe preview bars
      ['#10b981', '#f59e0b', '#f43f5e'].forEach((c, idx) => {
        const y = 446 + idx * 36;
        ctx.fillStyle = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(15,23,42,0.1)';
        ctx.fillRect(64, y, w - 128, 14);
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(64, y, (w - 128) * (0.55 - idx * 0.14), 14);
        ctx.globalAlpha = 1;
      });

      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = '700 26px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Connect handle ↗', w - 64, 586);
      ctx.textAlign = 'left';
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createLinkedInTexture(
  profile: LinkedInProfile | null,
  theme: ThemeMode,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isDark = theme === 'dark';
    const accent = '#0ea5e9';
    drawConsoleBackground(ctx, w, h, theme, accent);

    ctx.fillStyle = accent;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('LINKEDIN  ·  IDENTITY CARD', 64, 118);

    // Subtle square monogram mark on top-right
    ctx.fillStyle = accent;
    ctx.fillRect(w - 140, 74, 76, 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 44px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('in', w - 102, 114);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    if (profile) {
      const displayName = profile.fullName || profile.handle || 'LinkedIn Profile';
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 66px "Bricolage Grotesque", system-ui, sans-serif';
      drawEllipsisText(ctx, displayName, 64, 240, w - 128);

      ctx.fillStyle = isDark ? '#cbd5e1' : '#1e293b';
      ctx.font = '500 34px "DM Sans", system-ui, sans-serif';
      drawEllipsisText(
        ctx,
        profile.headline || 'Computer Science & Engineering',
        64,
        304,
        w - 128,
      );

      const meta = [profile.company, profile.location].filter(Boolean).join('  ·  ');
      if (meta) {
        ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
        ctx.font = '600 26px "JetBrains Mono", monospace';
        drawEllipsisText(ctx, meta, 64, 358, w - 128);
      }

      // Divider
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(64, 404);
      ctx.lineTo(w - 64, 404);
      ctx.stroke();

      // Synced skills readout
      ctx.fillStyle = accent;
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText('SYNCED SKILLS', 64, 448);

      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '600 30px "DM Sans", system-ui, sans-serif';
      const skillsLine =
        profile.skills.length > 0
          ? profile.skills.slice(0, 5).join('  ·  ')
          : 'Open panel to add skills';
      drawEllipsisText(ctx, skillsLine, 64, 502, w - 128);

      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '600 22px "JetBrains Mono", monospace';
      drawEllipsisText(
        ctx,
        profile.handle ? `linkedin.com/in/${profile.handle}` : 'LinkedIn synced',
        64,
        578,
        690,
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = '700 24px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Edit ↗', w - 64, 578);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 72px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.fillText('LinkedIn', 64, 248);

      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '500 34px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Click this console to add your profile', 64, 326);
      ctx.fillText('URL, headline, and skills (or JSON).', 64, 376);

      // Subtle wireframe resume lines
      [0.72, 0.56, 0.4].forEach((frac, idx) => {
        const y = 446 + idx * 36;
        ctx.fillStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.12)';
        ctx.fillRect(64, y, (w - 128) * frac, 14);
      });

      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = '700 26px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Add profile ↗', w - 64, 586);
      ctx.textAlign = 'left';
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a precision-machined CAD pedestal console for LeetCode (left) or LinkedIn (right).
 */
export function buildProfileConsole(params: {
  kind: ProfileConsoleKind;
  theme: ThemeMode;
  leetcode: LeetCodeProfile | null;
  linkedin: LinkedInProfile | null;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
  shadowTexture: THREE.CanvasTexture;
  metalBumpMap: THREE.CanvasTexture;
}): ProfileConsoleInstance {
  const {
    kind,
    theme,
    leetcode,
    linkedin,
    maxAnisotropy,
    isSoftwareGl,
    shadowTexture,
    metalBumpMap,
  } = params;

  const pose = computeProfileConsolePose(kind);
  const accentHex = kind === 'leetcode' ? 0xf59e0b : 0x0ea5e9;

  const root = new THREE.Group();
  root.name = kind === 'leetcode' ? 'LeetCodeConsole' : 'LinkedInConsole';
  root.position.set(pose.position.x, 0, pose.position.z);
  root.rotation.y = pose.yaw;

  const geos: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const frameMat = new THREE.MeshStandardMaterial({
    color: theme === 'dark' ? 0x1d2738 : 0xcbd5e1,
    metalness: 0.78,
    roughness: 0.34,
    bumpMap: metalBumpMap,
    bumpScale: 0.002,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.42,
    metalness: 0.65,
    roughness: 0.25,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a05b,
    metalness: 0.9,
    roughness: 0.24,
  });

  // Ground contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: theme === 'dark' ? 0.48 : 0.34,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(track(new THREE.PlaneGeometry(2.15, 1.45)), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.016;
  root.add(shadowDisc);

  // Beveled low footplate grounded at y = 0..0.06
  const baseGeo = track(new THREE.BoxGeometry(1.48, 0.06, 0.56));
  const baseMesh = new THREE.Mesh(baseGeo, frameMat);
  baseMesh.position.y = 0.03;
  baseMesh.castShadow = !isSoftwareGl;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);

  // Subtle accent trim along front edge of base
  const baseTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 0.016, 0.025)), accentMat);
  baseTrim.position.set(0, 0.056, 0.27);
  root.add(baseTrim);

  // Dual machined riser pillars
  const pillarGeo = track(new THREE.CylinderGeometry(0.03, 0.042, 0.48, 12));
  [-0.44, 0.44].forEach((px) => {
    const pillar = new THREE.Mesh(pillarGeo, frameMat);
    pillar.position.set(px, 0.28, -0.05);
    pillar.rotation.x = -0.14;
    pillar.castShadow = !isSoftwareGl;
    root.add(pillar);
  });

  // Tilted display housing group (springs softly on hover!)
  const baseScreenY = 0.72;
  const screenGroup = new THREE.Group();
  screenGroup.position.set(0, baseScreenY, 0.02);
  screenGroup.rotation.x = pose.pitch;
  root.add(screenGroup);

  const chassisShape = createRoundedShape(PLATE_W, PLATE_H, 0.08);
  const chassisGeo = track(
    new THREE.ExtrudeGeometry(chassisShape, {
      depth: PLATE_D,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.016,
      bevelSegments: 2,
      curveSegments: 10,
    }),
  );
  chassisGeo.center();
  const chassisMesh = new THREE.Mesh(chassisGeo, frameMat);
  chassisMesh.castShadow = !isSoftwareGl;
  chassisMesh.receiveShadow = true;
  screenGroup.add(chassisMesh);

  // Top luminous accent strip
  const topStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(PLATE_W * 0.36, 0.024, 0.026)),
    accentMat,
  );
  topStrip.position.set(0, PLATE_H * 0.5 + 0.015, 0.018);
  screenGroup.add(topStrip);

  // Glare-free high-DPI faceplate
  let faceTexture =
    kind === 'leetcode'
      ? createLeetCodeTexture(leetcode, theme, maxAnisotropy)
      : createLinkedInTexture(linkedin, theme, maxAnisotropy);
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTexture,
    color: 0xffffff,
    toneMapped: false,
  });

  const faceGeo = track(new THREE.PlaneGeometry(PLATE_W - 0.08, PLATE_H - 0.08));
  const frontFace = new THREE.Mesh(faceGeo, faceMat);
  frontFace.position.z = PLATE_D * 0.5 + 0.017;
  screenGroup.add(frontFace);

  // Back plate so 360° orbit stays finished
  const backFace = new THREE.Mesh(faceGeo, frameMat);
  backFace.rotation.y = Math.PI;
  backFace.position.z = -(PLATE_D * 0.5 + 0.017);
  screenGroup.add(backFace);

  // 4 corner clamp bolts
  const boltGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 6));
  const bx = PLATE_W * 0.5 - 0.065;
  const by = PLATE_H * 0.5 - 0.065;
  [
    [-bx, by],
    [bx, by],
    [-bx, -by],
    [bx, -by],
  ].forEach(([cx, cy]) => {
    const bolt = new THREE.Mesh(boltGeo, brassMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(cx, cy, PLATE_D * 0.5 + 0.02);
    screenGroup.add(bolt);
  });

  // Invisible raycast proxy covering the tilted screen
  const hitMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(PLATE_W + 0.08, PLATE_H + 0.08)),
    new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }),
  );
  hitMesh.position.z = PLATE_D * 0.5 + 0.024;
  hitMesh.userData = { kind: 'console', consoleKind: kind };
  screenGroup.add(hitMesh);

  const instance: ProfileConsoleInstance = {
    kind,
    root,
    screenGroup,
    hitMesh,
    faceMat,
    faceTexture,
    frameMat,
    accentMat,
    shadowMat,
    baseYaw: pose.yaw,
    baseScreenY,
    springs: {
      y: { value: baseScreenY, velocity: 0 },
      scale: { value: 1.0, velocity: 0 },
      tiltX: { value: pose.pitch, velocity: 0 },
    },
    updateData: ({ theme: nextTheme, leetcode: nextLc, linkedin: nextLi, maxAnisotropy: nextAniso }) => {
      const nextTex =
        kind === 'leetcode'
          ? createLeetCodeTexture(nextLc, nextTheme, nextAniso)
          : createLinkedInTexture(nextLi, nextTheme, nextAniso);
      faceMat.map = nextTex;
      faceMat.needsUpdate = true;
      faceTexture.dispose();
      faceTexture = nextTex;
      instance.faceTexture = nextTex;
      frameMat.color.setHex(nextTheme === 'dark' ? 0x1d2738 : 0xcbd5e1);
      shadowMat.opacity = nextTheme === 'dark' ? 0.48 : 0.34;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      faceTexture.dispose();
      faceMat.dispose();
      frameMat.dispose();
      accentMat.dispose();
      brassMat.dispose();
      shadowMat.dispose();
      (hitMesh.material as THREE.Material).dispose();
    },
  };

  return instance;
}
