export interface SpringState {
  value: number;
  velocity: number;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface CardAnchorPose {
  position: Vec3Like;
  yaw: number;
  pitch: number;
  bobPhase: number;
}

/**
 * Second-order damped harmonic spring step (semi-implicit Euler).
 * Clamps dt to avoid numerical instability across tab switches.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): SpringState {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  const displacement = state.value - target;
  const springForce = -stiffness * displacement;
  const dampingForce = -damping * state.velocity;
  const acceleration = springForce + dampingForce;

  const velocity = state.velocity + acceleration * safeDt;
  const value = state.value + velocity * safeDt;
  return { value, velocity };
}

/**
 * Frame-rate independent exponential damping.
 */
export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  const safeDt = Math.min(Math.max(dt, 0), 0.1);
  const alpha = 1 - Math.exp(-lambda * safeDt);
  return current + (target - current) * alpha;
}

/**
 * Computes evenly spaced amphitheater semicircle poses behind/around the hero centerpiece.
 */
export function computeProjectArcPose(index: number, total: number): CardAnchorPose {
  const safeTotal = Math.max(total, 1);
  if (safeTotal === 1) {
    return { position: { x: 0, y: 2.55, z: -4.8 }, yaw: 0, pitch: -0.04, bobPhase: 0 };
  }

  // Split cards cleanly into Left Wing and Right Wing so the hero centerpiece
  // stays framed in the spotlight with zero occlusion behind its head.
  const half = Math.ceil(safeTotal / 2);
  const isLeft = index < half;
  const wingIndex = isLeft ? index : index - half;
  const wingCount = isLeft ? half : safeTotal - half;
  const side = isLeft ? -1 : 1;

  // Inner -> outer spread on each side with crisp breathing room
  const localT = wingCount === 1 ? 0.5 : wingIndex / (wingCount - 1);
  const x = side * (3.05 + localT * 2.25);
  const z = -4.2 + localT * 1.65;

  // Wide vertical amphitheater stagger so adjacent cards never kiss corners
  const verticalSlots = [3.52, 1.56, 3.22, 1.65];
  const y = verticalSlots[wingIndex % verticalSlots.length] - (isLeft ? 0 : 0.06);

  // Face gently inward toward camera zone near (0, 2.3, 8.6)
  const yaw = Math.atan2(-x, 8.4 - z) * 0.72;
  const pitch = -0.025;

  return {
    position: { x, y, z },
    yaw,
    pitch,
    bobPhase: index * 1.17,
  };
}

/**
 * Computes two clean flanking arcs around the hero portrait so zero skill
 * medallions ever obstruct the developer's face. Closed origin rests behind frame.
 */
export function computeSkillBurstPosition(
  index: number,
  total: number,
  openFactor: number,
): Vec3Like {
  const safeTotal = Math.max(total, 1);
  const clamped = Math.min(Math.max(openFactor, 0), 1.25);
  const restX = 0;
  const restY = 2.05;
  const restZ = -0.45;

  if (clamped <= 0.0001) {
    return { x: restX, y: restY, z: restZ };
  }

  const half = Math.ceil(safeTotal / 2);
  const isLeft = index < half;
  const side = isLeft ? -1 : 1;
  const colIndex = isLeft ? index : index - half;
  const colCount = isLeft ? half : safeTotal - half;
  const t = colCount <= 1 ? 0.5 : colIndex / (colCount - 1);

  // Non-uniform vertical rhythm & horizontal bulge so every medallion has generous clearance
  const arcBulge = Math.sin(t * Math.PI);
  const yCurve = t === 0 || t === 1 ? t : t < 0.5 ? t * 0.82 : 1 - (1 - t) * 0.82;
  const targetX = side * (1.96 + arcBulge * 1.24);
  const targetY = 0.72 + yCurve * 2.94;
  const targetZ = 0.48 + arcBulge * 0.18;

  return {
    x: restX + (targetX - restX) * clamped,
    y: restY + (targetY - restY) * clamped,
    z: restZ + (targetZ - restZ) * clamped,
  };
}

/**
 * Computes card hover/focus spring targets (pull-forward, lift, and pointer tilt).
 */
export function computeCardInteractionTarget(params: {
  basePose: CardAnchorPose;
  isHovered: boolean;
  isSelected: boolean;
  pointerX: number; // -1..1 relative to card
  pointerY: number; // -1..1 relative to card
}): {
  x: number;
  y: number;
  z: number;
  scale: number;
  tiltX: number;
  tiltY: number;
} {
  const { basePose, isHovered, isSelected, pointerX, pointerY } = params;
  const clampPtr = (v: number) => Math.max(-1, Math.min(1, v));
  const px = clampPtr(pointerX);
  const py = clampPtr(pointerY);

  // Pull card smoothly toward viewer center when hovered/selected
  const dirX = -basePose.position.x;
  const dirZ = 5.2 - basePose.position.z;
  const len = Math.hypot(dirX, dirZ) || 1;
  const pull = isSelected ? 1.15 : isHovered ? 0.52 : 0;

  return {
    x: basePose.position.x + (dirX / len) * pull,
    y: basePose.position.y + (isSelected ? 0.24 : isHovered ? 0.14 : 0),
    z: basePose.position.z + (dirZ / len) * pull,
    scale: isSelected ? 1.12 : isHovered ? 1.06 : 1.0,
    tiltX: isHovered && !isSelected ? -py * 0.14 : 0,
    tiltY: isHovered && !isSelected ? px * 0.18 : 0,
  };
}

/**
 * Computes front-flanking floor positions for the 3D LeetCode (left) and
 * LinkedIn (right) consoles so they clear the portrait monolith, project wings,
 * and popped skill dials.
 */
export function computeProfileConsolePose(kind: 'leetcode' | 'linkedin'): {
  position: Vec3Like;
  yaw: number;
  pitch: number;
} {
  const side = kind === 'leetcode' ? -1 : 1;
  return {
    position: { x: side * 3.18, y: 0, z: 1.48 },
    yaw: -side * 0.44,
    pitch: -0.22,
  };
}
