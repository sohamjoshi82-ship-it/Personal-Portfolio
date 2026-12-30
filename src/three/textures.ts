import * as THREE from 'three';
import { PortfolioProject, SkillItem, ThemeMode } from '../types/portfolio';
import { formatCompactNumber, formatUpdatedDate } from '../utils/github';

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lineCount++;
      if (lineCount >= maxLines) {
        let truncated = line;
        while (ctx.measureText(`${truncated}...`).width > maxWidth && truncated.length > 0) {
          truncated = truncated.slice(0, -1);
        }
        ctx.fillText(`${truncated}...`, x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
  }
  return y + lineHeight;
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

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.76)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.36)');
    grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createStudioFloorTextures(maxAnisotropy: number): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  ringOverlayDark: THREE.CanvasTexture;
  ringOverlayLight: THREE.CanvasTexture;
} {
  const size = 512;

  // Precision CAD matte anodized / drafting surface grain + crisp coordinate grid
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (bCtx && rCtx) {
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b8b8b8';
    rCtx.fillRect(0, 0, size, size);

    // Subtle fine micro-texture so floor never looks plastic
    let seed = 2026;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 2400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 1 + rand() * 2;
      const val = Math.floor(118 + rand() * 22);
      bCtx.fillStyle = `rgb(${val},${val},${val})`;
      bCtx.fillRect(x, y, w, w);

      const rVal = Math.floor(165 + rand() * 45);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, y, w * 1.5, w * 1.5);
    }

    // Crisp etched technical drafting sub-grid
    const subStep = size / 8;
    bCtx.strokeStyle = 'rgba(92,92,92,0.38)';
    bCtx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const p = i * subStep;
      bCtx.beginPath();
      bCtx.moveTo(p, 0);
      bCtx.lineTo(p, size);
      bCtx.moveTo(0, p);
      bCtx.lineTo(size, p);
      bCtx.stroke();
    }

    // Primary drafting tile groove
    bCtx.strokeStyle = 'rgba(56,56,56,0.65)';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(1, 1, size - 2, size - 2);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 14);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 14);
  roughnessMap.anisotropy = maxAnisotropy;

  // Concentric CAD drafting protractor + orthogonal axis hairlines overlay
  const buildOverlay = (isDark: boolean): THREE.CanvasTexture => {
    const oSize = 1024;
    const oCanvas = document.createElement('canvas');
    oCanvas.width = oSize;
    oCanvas.height = oSize;
    const ctx = oCanvas.getContext('2d');
    if (ctx) {
      const cx = oSize / 2;
      const cy = oSize / 2;
      const strokeAccent = isDark ? 'rgba(224, 154, 72, 0.34)' : 'rgba(180, 114, 38, 0.32)';
      const strokeGrid = isDark ? 'rgba(125, 175, 232, 0.14)' : 'rgba(30, 41, 59, 0.11)';
      const strokeMajor = isDark ? 'rgba(125, 175, 232, 0.24)' : 'rgba(30, 41, 59, 0.19)';

      // Orthogonal technical blueprint grid inside circular drafting mat
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 492, 0, Math.PI * 2);
      ctx.clip();

      const step = 32;
      for (let p = 0; p <= oSize; p += step) {
        const isAxis = p === cx || p === cy;
        ctx.strokeStyle = isAxis ? strokeMajor : strokeGrid;
        ctx.lineWidth = isAxis ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, oSize);
        ctx.moveTo(0, p);
        ctx.lineTo(oSize, p);
        ctx.stroke();
      }
      ctx.restore();

      // Concentric calibrated protractor circles
      const radii = [128, 224, 336, 432, 492];
      radii.forEach((rad, i) => {
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = i === 1 || i === 3 ? strokeAccent : strokeMajor;
        ctx.lineWidth = i === 1 || i === 3 ? 2.5 : 1.5;
        if (i === 2) {
          ctx.setLineDash([8, 8]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Precision degree tick marks around 432px protractor ring
      for (let deg = 0; deg < 360; deg += 5) {
        const a = (deg * Math.PI) / 180;
        const isMajor = deg % 30 === 0;
        const isMid = deg % 15 === 0;
        const inner = isMajor ? 412 : isMid ? 420 : 426;
        const outer = 432;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
        ctx.strokeStyle = isMajor ? strokeAccent : strokeMajor;
        ctx.lineWidth = isMajor ? 2 : 1;
        ctx.stroke();
      }

      // Cardinal axis degree markers
      ctx.fillStyle = isDark ? 'rgba(203, 213, 225, 0.55)' : 'rgba(30, 41, 59, 0.58)';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('0°', cx, cy - 462);
      ctx.fillText('180°', cx, cy + 462);
      ctx.fillText('90°', cx + 464, cy);
      ctx.fillText('270°', cx - 464, cy);
    }
    const tex = new THREE.CanvasTexture(oCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  return {
    bumpMap,
    roughnessMap,
    ringOverlayDark: buildOverlay(true),
    ringOverlayLight: buildOverlay(false),
  };
}

export function createBrushedMetalBumpMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    let seed = 4242;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let y = 0; y < size; y++) {
      const shade = Math.floor(112 + rand() * 34);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createProjectCardTexture(
  project: PortfolioProject,
  index: number,
  theme: ThemeMode,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 1024;
  const height = 640;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isDark = theme === 'dark';

    // Technical engineering spec plate background
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    if (isDark) {
      bgGrad.addColorStop(0, '#101826');
      bgGrad.addColorStop(1, '#0b1019');
    } else {
      bgGrad.addColorStop(0, '#f4f6f9');
      bgGrad.addColorStop(1, '#e6ebf0');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle CAD drafting grid across spec plate
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(125,175,232,0.055)' : 'rgba(15,23,42,0.055)';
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
    ctx.restore();

    // Subtle schematic trace lines in top-right quadrant
    ctx.save();
    const traceColor = isDark ? 'rgba(224,154,72,0.22)' : 'rgba(15,23,42,0.14)';
    ctx.strokeStyle = traceColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width - 270, 88);
    ctx.lineTo(width - 178, 88);
    ctx.lineTo(width - 144, 122);
    ctx.lineTo(width - 68, 122);
    ctx.moveTo(width - 220, 152);
    ctx.lineTo(width - 160, 152);
    ctx.lineTo(width - 132, 180);
    ctx.lineTo(width - 68, 180);
    ctx.stroke();
    // Node circles on schematic
    [
      [width - 270, 88],
      [width - 68, 122],
      [width - 220, 152],
      [width - 68, 180],
    ].forEach(([nx, ny]) => {
      ctx.beginPath();
      ctx.arc(nx, ny, 5, 0, Math.PI * 2);
      ctx.fillStyle = traceColor;
      ctx.fill();
    });
    ctx.restore();

    // Corner engineering registration crosshairs
    const crossColor = isDark ? 'rgba(224,154,72,0.45)' : 'rgba(15,23,42,0.28)';
    drawCrosshair(ctx, 42, 42, 10, crossColor);
    drawCrosshair(ctx, width - 42, 42, 10, crossColor);
    drawCrosshair(ctx, 42, height - 42, 10, crossColor);
    drawCrosshair(ctx, width - 42, height - 42, 10, crossColor);

    // Accent top bar
    ctx.fillStyle = project.accentColor;
    ctx.fillRect(72, 68, 78, 7);

    // Index & Language technical header
    ctx.fillStyle = isDark ? '#93a4bc' : '#334155';
    ctx.font = '600 26px "JetBrains Mono", monospace';
    const numLabel = `SPEC ${String(index + 1).padStart(2, '0')}`;
    ctx.fillText(`${numLabel}  ·  ${project.language}`, 72, 130);

    // Project Title
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '700 66px "Bricolage Grotesque", system-ui, sans-serif';
    wrapText(ctx, project.displayName, 72, 214, width - 144, 72, 2);

    // Precision rule divider with tiny center notch
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.28)' : 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(72, 344);
    ctx.lineTo(width - 72, 344);
    ctx.stroke();

    // Description prose
    ctx.fillStyle = isDark ? '#cbd5e1' : '#1e293b';
    ctx.font = '500 34px "DM Sans", system-ui, sans-serif';
    wrapText(ctx, project.description, 72, 404, width - 144, 46, 3);

    // Millimeter scale ticks above bottom footer line
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.2)' : 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(72, 532);
    ctx.lineTo(width - 72, 532);
    ctx.stroke();
    for (let x = 72; x <= width - 72; x += 22) {
      const major = (x - 72) % 88 === 0;
      ctx.beginPath();
      ctx.moveTo(x, 532);
      ctx.lineTo(x, major ? 520 : 526);
      ctx.stroke();
    }

    const statsText = `${formatCompactNumber(project.stars)} stars  ·  ${formatCompactNumber(project.forks)} forks  ·  ${formatUpdatedDate(project.updatedAt)}`;
    ctx.fillStyle = isDark ? '#93a4bc' : '#334155';
    ctx.font = '600 25px "JetBrains Mono", monospace';
    ctx.fillText(statsText, 72, 582);

    ctx.fillStyle = isDark ? project.accentColor : '#9a5b13';
    ctx.font = '700 25px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Inspect ↗', width - 72, 582);
    ctx.textAlign = 'left';

    // Crisp outer technical inset border
    roundedRectPath(ctx, 22, 22, width - 44, height - 44, 18);
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSkillMedallionTexture(
  skill: SkillItem,
  theme: ThemeMode,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isDark = theme === 'dark';
    const cx = size / 2;
    const cy = size / 2;

    // Precision technical instrument dial fill
    const bgGrad = ctx.createRadialGradient(cx, cy * 0.85, 20, cx, cy, size * 0.5);
    if (isDark) {
      bgGrad.addColorStop(0, '#131d2d');
      bgGrad.addColorStop(1, '#0b1019');
    } else {
      bgGrad.addColorStop(0, '#f8fafc');
      bgGrad.addColorStop(1, '#e1e7ee');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Outer calibrated ring
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.strokeStyle = skill.color;
    ctx.lineWidth = 14;
    ctx.stroke();

    // Fine engineering radial dial ticks
    for (let deg = 0; deg < 360; deg += 15) {
      const a = (deg * Math.PI) / 180;
      const major = deg % 45 === 0;
      const inner = major ? 182 : 194;
      const outer = 208;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.strokeStyle = isDark
        ? major
          ? 'rgba(248,250,252,0.45)'
          : 'rgba(148,163,184,0.28)'
        : major
          ? 'rgba(15,23,42,0.45)'
          : 'rgba(15,23,42,0.22)';
      ctx.lineWidth = major ? 3.5 : 2;
      ctx.stroke();
    }

    // Center crosshair hint
    drawCrosshair(
      ctx,
      cx,
      cy,
      150,
      isDark ? 'rgba(148,163,184,0.08)' : 'rgba(15,23,42,0.06)',
    );

    // Label auto-fitted cleanly inside the dial tick circle
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let fontSize = 70;
    ctx.font = `700 ${fontSize}px "Bricolage Grotesque", system-ui, sans-serif`;
    while (fontSize > 34 && ctx.measureText(skill.shortLabel).width > 304) {
      fontSize -= 4;
      ctx.font = `700 ${fontSize}px "Bricolage Grotesque", system-ui, sans-serif`;
    }
    ctx.fillText(skill.shortLabel, cx, cy - 10);

    // Real metric sub-label (repo count, solved count, or platform)
    ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
    ctx.font = '600 28px "JetBrains Mono", monospace';
    ctx.fillText(skill.years, cx, cy + 56);

    // Compact source tag inside bottom of dial
    const sourceBadge =
      skill.source === 'github'
        ? 'GITHUB'
        : skill.source === 'leetcode'
          ? 'LEETCODE'
          : skill.source === 'linkedin'
            ? 'LINKEDIN'
            : '';
    if (sourceBadge) {
      ctx.fillStyle = skill.color;
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(sourceBadge, cx, cy + 104);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders any image (default CSE portrait, GitHub avatar, or uploaded selfie)
 * center-cropped ("cover") into a high-DPI 3:4 portrait CanvasTexture with subtle
 * technical registration corner ticks.
 */
export function drawPortraitToCanvasTexture(params: {
  image: HTMLImageElement | null;
  fallbackName: string;
  theme: ThemeMode;
  maxAnisotropy: number;
}): THREE.CanvasTexture {
  const { image, fallbackName, theme, maxAnisotropy } = params;
  const width = 768;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isDark = theme === 'dark';
    ctx.fillStyle = isDark ? '#111824' : '#cbd5e1';
    ctx.fillRect(0, 0, width, height);

    if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
      // Aspect-preserving cover crop biased slightly upward to protect headroom
      const imgAspect = image.naturalWidth / image.naturalHeight;
      const targetAspect = width / height;
      let sx = 0;
      let sy = 0;
      let sw = image.naturalWidth;
      let sh = image.naturalHeight;

      if (imgAspect > targetAspect) {
        sw = image.naturalHeight * targetAspect;
        sx = (image.naturalWidth - sw) * 0.5;
      } else {
        sh = image.naturalWidth / targetAspect;
        sy = (image.naturalHeight - sh) * 0.25;
      }
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);

      // Gentle bottom scrim for subtle architectural integration
      const scrim = ctx.createLinearGradient(0, height * 0.72, 0, height);
      scrim.addColorStop(0, 'rgba(10, 16, 25, 0.0)');
      scrim.addColorStop(1, 'rgba(10, 16, 25, 0.68)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
    } else {
      // Clean minimalist typographic monogram while image loads or if offline
      ctx.fillStyle = isDark ? '#1b2638' : '#e2e8f0';
      ctx.fillRect(0, 0, width, height);
      const initials = fallbackName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('');
      ctx.fillStyle = isDark ? '#e09a48' : '#0f172a';
      ctx.font = '700 180px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials || 'CS', width / 2, height / 2 - 20);
    }

    // Subtle technical viewfinder corner brackets (non-obstructive)
    const bracketColor = 'rgba(224, 154, 72, 0.75)';
    ctx.strokeStyle = bracketColor;
    ctx.lineWidth = 4;
    const m = 28;
    const len = 36;
    [
      [m, m, 1, 1],
      [width - m, m, -1, 1],
      [m, height - m, 1, -1],
      [width - m, height - m, -1, -1],
    ].forEach(([x, y, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(x + dx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * len);
      ctx.stroke();
    });

    // Subtle clean name caption along bottom edge of portrait
    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.font = '600 32px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(fallbackName, 36, height - 48);

    ctx.fillStyle = 'rgba(224, 154, 72, 0.9)';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('CLICK FOR SKILLS', width - 36, height - 48);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
