import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stepSpring,
  dampValue,
  computeProjectArcPose,
  computeSkillBurstPosition,
  computeCardInteractionTarget,
  computeProfileConsolePose,
} from './physics';

test('stepSpring converges monotonically toward target with critical-ish damping', () => {
  let state = { value: 0, velocity: 0 };
  for (let i = 0; i < 180; i++) {
    state = stepSpring(state, 1, 140, 22, 1 / 60);
  }
  assert.ok(Math.abs(state.value - 1) < 0.01, `expected near 1, got ${state.value}`);
  assert.ok(Math.abs(state.velocity) < 0.05, `expected low velocity, got ${state.velocity}`);
});

test('dampValue approaches target smoothly and handles dt clamp', () => {
  const half = dampValue(0, 10, 6, 0.05);
  assert.ok(half > 0 && half < 10);
  const clamped = dampValue(0, 10, 6, 5); // huge dt clamped to 0.1
  assert.ok(clamped < 10);
});

test('computeProjectArcPose fans cards into unobstructed left and right flanking wings', () => {
  const leftInner = computeProjectArcPose(0, 6);
  const leftOuter = computeProjectArcPose(2, 6);
  const rightInner = computeProjectArcPose(3, 6);
  const rightOuter = computeProjectArcPose(5, 6);

  assert.ok(leftOuter.position.x < leftInner.position.x);
  assert.ok(leftInner.position.x < -2.0);
  assert.ok(rightInner.position.x > 2.0);
  assert.ok(rightOuter.position.x > rightInner.position.x);
  assert.ok(Math.abs(leftOuter.position.x + rightOuter.position.x) < 0.001);
  assert.ok(leftInner.position.z < 0 && rightInner.position.z < 0);
});

test('computeSkillBurstPosition pops skills into flanking arcs leaving portrait center clear', () => {
  const closed = computeSkillBurstPosition(0, 8, 0);
  assert.ok(closed.z < 0, `expected closed skill behind frame, got z=${closed.z}`);

  const openPositions = Array.from({ length: 8 }, (_, i) => computeSkillBurstPosition(i, 8, 1));
  for (let i = 0; i < 4; i++) {
    assert.ok(openPositions[i].x < -1.8, `left skill ${i} too close to center: ${openPositions[i].x}`);
  }
  for (let i = 4; i < 8; i++) {
    assert.ok(openPositions[i].x > 1.8, `right skill ${i} too close to center: ${openPositions[i].x}`);
  }
  for (let i = 0; i < openPositions.length; i++) {
    for (let j = i + 1; j < openPositions.length; j++) {
      const a = openPositions[i];
      const b = openPositions[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      assert.ok(d > 1.1, `skills ${i} and ${j} too close: ${d.toFixed(2)}`);
    }
  }
});

test('computeCardInteractionTarget pulls forward, scales up, and tilts on hover', () => {
  const basePose = computeProjectArcPose(1, 5);
  const idle = computeCardInteractionTarget({
    basePose,
    isHovered: false,
    isSelected: false,
    pointerX: 0,
    pointerY: 0,
  });
  const hovered = computeCardInteractionTarget({
    basePose,
    isHovered: true,
    isSelected: false,
    pointerX: 0.8,
    pointerY: -0.5,
  });

  assert.ok(hovered.z > idle.z);
  assert.ok(hovered.scale > idle.scale);
  assert.ok(hovered.tiltY > 0);
  assert.ok(hovered.tiltX > 0);
});

test('computeProfileConsolePose places LeetCode and LinkedIn symmetrically clear of plinth', () => {
  const lc = computeProfileConsolePose('leetcode');
  const li = computeProfileConsolePose('linkedin');

  assert.equal(lc.position.y, 0);
  assert.equal(li.position.y, 0);
  assert.ok(lc.position.x < -2.6);
  assert.ok(li.position.x > 2.6);
  assert.ok(Math.abs(lc.position.x + li.position.x) < 0.001);
  assert.ok(lc.yaw > 0 && li.yaw < 0);
  assert.ok(lc.pitch < 0 && li.pitch < 0);
});
