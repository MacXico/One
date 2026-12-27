import { describe, expect, it } from 'vitest';
import {
  ULTRA_EDGE_SAMPLE_COUNT,
  ULTRA_EDGE_SPIKE_THRESHOLD,
  buildDrsData,
  createRng,
  evaluateHawkEye,
  generateUltraEdgeSamples,
  redactDrsForClient,
  resolveDrsOutcome,
  shouldRetainReview,
} from '../src/index.js';
import type { BallEvent, BowlInput, PhysicsBallResult } from '../src/index.js';

function makePhysics(overrides: Partial<PhysicsBallResult> = {}): PhysicsBallResult {
  return {
    speedKph: 142,
    rpmSpin: 0,
    swingDeg: 1.5,
    spinDeg: 0,
    reverseSwingActive: false,
    roughPatchHit: false,
    footworkMatch: 'MISMATCH',
    timingGrade: 'MISSED',
    shotAnimStyle: 'PLAY_AND_MISS',
    isNoBall: false,
    isWide: false,
    ballContactMade: false,
    isThinEdge: false,
    isThickEdge: false,
    isLofted: false,
    exitSpeedMps: 0,
    launchElevationDeg: 0,
    hitsStumpsUnplayed: false,
    lbwCandidate: true,
    caughtBehindCandidate: false,
    stumpingCandidate: false,
    impactPoint: { x: 0.01, y: 0, z: 0.42 },
    projectedStumpPoint: { x: 0.01, y: -1.22, z: 0.38 },
    deliveryTrajectory: [
      { x: 0.02, y: 4, z: 0.2, t: 0.3 },
      { x: 0.01, y: 0, z: 0.42, t: 0.45 },
    ],
    hitTrajectory: [],
    landingPoint: { x: 0.01, y: -1.22 },
    nextBallShine: 80,
    nextConfidenceDelta: -4,
    nextStaminaDrain: 3,
    ...overrides,
  };
}

const sampleBowl: BowlInput = {
  deliveryType: 'FAST_STRAIGHT',
  pitchX: 0.02,
  pitchY: 3.4,
  seamOrRevDial: 0.5,
  paceEffort: 0.85,
  releaseTiming: 0,
  aftertouchX: 0,
  fieldPreset: 'BALANCED',
};

describe('UltraEdge waveform & 3D Hawk-Eye', () => {
  it('generates 64 normalized UltraEdge samples with spike > 0.72 only when edge detected', () => {
    const flat = generateUltraEdgeSamples(false, false, createRng(10));
    expect(flat).toHaveLength(ULTRA_EDGE_SAMPLE_COUNT);
    expect(Math.max(...flat)).toBeLessThan(ULTRA_EDGE_SPIKE_THRESHOLD);
    expect(flat.every((v) => v >= 0 && v <= 1)).toBe(true);

    const padOnly = generateUltraEdgeSamples(false, true, createRng(11));
    expect(padOnly).toHaveLength(64);
    expect(Math.max(...padOnly)).toBeGreaterThan(0.3);
    expect(Math.max(...padOnly)).toBeLessThan(ULTRA_EDGE_SPIKE_THRESHOLD);

    const edge = generateUltraEdgeSamples(true, false, createRng(12));
    expect(edge).toHaveLength(64);
    expect(Math.max(...edge)).toBeGreaterThan(ULTRA_EDGE_SPIKE_THRESHOLD);
  });

  it('evaluates Hawk-Eye pitching/impact/wickets verdicts for RHB and LHB', () => {
    const deadCenter = evaluateHawkEye(
      { x: 0, y: 3.5 },
      { x: 0, y: 0, z: 0.4 },
      { x: 0, y: -1.22, z: 0.35 },
      'RHB',
      []
    );
    expect(deadCenter.pitching).toBe('IN_LINE');
    expect(deadCenter.impact).toBe('IN_LINE');
    expect(deadCenter.wickets).toBe('HITTING');

    // Pitching at x = -0.20 is OUTSIDE_LEG for RHB, OUTSIDE_OFF for LHB
    const rhbLeg = evaluateHawkEye(
      { x: -0.2, y: 3.5 },
      { x: -0.2, y: 0, z: 0.4 },
      { x: 0.2, y: -1.22, z: 0.35 },
      'RHB',
      []
    );
    expect(rhbLeg.pitching).toBe('OUTSIDE_LEG');
    expect(rhbLeg.impact).toBe('OUTSIDE_LEG');
    expect(rhbLeg.wickets).toBe('MISSING');

    const lhbOff = evaluateHawkEye(
      { x: -0.2, y: 3.5 },
      { x: -0.2, y: 0, z: 0.4 },
      { x: 0.01, y: -1.22, z: 0.35 },
      'LHB',
      []
    );
    expect(lhbOff.pitching).toBe('OUTSIDE_OFF');
    expect(lhbOff.impact).toBe('OUTSIDE_OFF');
    expect(lhbOff.wickets).toBe('HITTING');

    // Grazing stump edge (0.1143 < x <= 0.1503) -> UMPIRES_CALL
    const clipping = evaluateHawkEye(
      { x: 0.0, y: 3.5 },
      { x: 0.02, y: 0, z: 0.4 },
      { x: 0.13, y: -1.22, z: 0.4 },
      'RHB',
      []
    );
    expect(clipping.wickets).toBe('UMPIRES_CALL');
  });

  it('retains review on Overturned OR Umpires Call, and decrements on Upheld', () => {
    expect(shouldRetainReview('OUT', 'NOT_OUT')).toBe(true);
    expect(shouldRetainReview('NOT_OUT', 'OUT')).toBe(true);
    expect(
      shouldRetainReview('OUT', 'OUT', {
        pitching: 'IN_LINE',
        impact: 'IN_LINE',
        wickets: 'UMPIRES_CALL',
        projectedPoints: [],
      })
    ).toBe(true);
    expect(
      shouldRetainReview('OUT', 'OUT', {
        pitching: 'IN_LINE',
        impact: 'IN_LINE',
        wickets: 'HITTING',
        projectedPoints: [],
      })
    ).toBe(false);
    expect(
      shouldRetainReview('NOT_OUT', 'NOT_OUT', {
        pitching: 'OUTSIDE_LEG',
        impact: 'IN_LINE',
        wickets: 'MISSING',
        projectedPoints: [],
      })
    ).toBe(false);
  });

  it('overturns OUT on Front-Foot No-Ball and on UltraEdge bat deflection during LBW', () => {
    const nb = resolveDrsOutcome({
      onFieldCall: 'OUT',
      frontFootNoBall: true,
      edgeDetected: false,
      appealType: 'LBW',
      hawkEye: { pitching: 'IN_LINE', impact: 'IN_LINE', wickets: 'HITTING', projectedPoints: [] },
    });
    expect(nb).toEqual({ finalDecision: 'NOT_OUT', reviewRetained: true });

    const insideEdge = resolveDrsOutcome({
      onFieldCall: 'OUT',
      frontFootNoBall: false,
      edgeDetected: true,
      appealType: 'LBW',
      hawkEye: { pitching: 'IN_LINE', impact: 'IN_LINE', wickets: 'HITTING', projectedPoints: [] },
    });
    expect(insideEdge).toEqual({ finalDecision: 'NOT_OUT', reviewRetained: true });
  });

  it('exhibits calibrated ~7% human umpire error margin over a large seeded sample', () => {
    const phys = makePhysics();
    let errors = 0;
    const total = 1500;
    for (let i = 0; i < total; i++) {
      const drs = buildDrsData({
        physics: phys,
        bowl: sampleBowl,
        strikerHand: 'RHB',
        appealType: 'LBW',
        isFreeHit: false,
        rng: createRng(10000 + i),
      });
      if (drs.onFieldCall !== drs.trueOutcome) {
        errors += 1;
      }
    }
    const rate = errors / total;
    expect(rate).toBeGreaterThan(0.045);
    expect(rate).toBeLessThan(0.098);
  });

  it('disables reviews on Free Hit balls and redacts spoilers before DRS resolves', () => {
    const fhDrs = buildDrsData({
      physics: makePhysics(),
      bowl: sampleBowl,
      strikerHand: 'RHB',
      appealType: 'LBW',
      isFreeHit: true,
      rng: createRng(7),
    });
    expect(fhDrs.reviewable).toBe(false);
    expect(fhDrs.onFieldCall).toBe('NOT_OUT');
    expect(fhDrs.finalDecision).toBe('NOT_OUT');

    const fullDrs = buildDrsData({
      physics: makePhysics({ isThinEdge: true, lbwCandidate: false, caughtBehindCandidate: true }),
      bowl: sampleBowl,
      strikerHand: 'RHB',
      appealType: 'CAUGHT_BEHIND',
      isFreeHit: false,
      rng: createRng(4),
    });
    const ball = { drs: fullDrs } as BallEvent;
    const redacted = redactDrsForClient(ball);
    expect(redacted.drs?.ultraEdgeSamples).toEqual([]);
    expect(redacted.drs?.edgeDetected).toBe(false);
    expect(redacted.drs?.hawkEye).toBeUndefined();
    expect(redacted.drs?.frontFootNoBall).toBe(false);
    expect(redacted.drs?.onFieldCall).toBe(fullDrs.onFieldCall);
  });
});
