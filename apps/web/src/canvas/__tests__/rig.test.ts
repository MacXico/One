import type { ShotAnimStyle } from '@pitchcraft/engine';
import { describe, expect, it } from 'vitest';
import {
  ALL_BATSMAN_CLIPS,
  BATSMAN_SHOT_CLIPS,
} from '../animations/batsmanAnims';
import { ALL_FIELDER_CLIPS } from '../animations/fielderAnims';
import {
  ALL_RIG_JOINTS,
  applyEase,
  blendPoses,
  mirrorPose,
  sampleClip,
  type AnimationClip,
} from '../animations/keyframeEngine';
import { ALL_PACER_CLIPS } from '../animations/pacerAnims';
import { ALL_SPINNER_CLIPS } from '../animations/spinnerAnims';
import { soundEngine } from '../../audio/soundEngine';
import { CameraDirector } from '../cameraDirector';
import { createCameraBasis, projectPoint, unprojectToGroundPlane } from '../projection';
import { JOINT_NAMES, type RigPose } from '../rig';

const SAMPLE_TS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];

const REQUIRED_SHOT_STYLES: readonly ShotAnimStyle[] = [
  'FORWARD_DEFENSE',
  'COVER_DRIVE',
  'STRAIGHT_DRIVE',
  'BACKFOOT_CUT',
  'PULL_HOOK',
  'SWEEP_SLOG',
  'LOFT_SIX',
  'HELICOPTER_SHOT',
  'DILSCOOP_RAMP',
  'REVERSE_SWEEP',
  'UPPER_CUT',
  'PLAY_AND_MISS',
  'THICK_EDGE',
];

function assertPoseFiniteAndBounded(pose: RigPose, label: string): void {
  for (const joint of ALL_RIG_JOINTS) {
    const p = pose[joint];
    expect(p, `${label} missing joint ${joint}`).toBeDefined();
    expect(Number.isFinite(p.x), `${label}.${joint}.x not finite`).toBe(true);
    expect(Number.isFinite(p.y), `${label}.${joint}.y not finite`).toBe(true);
    expect(Number.isFinite(p.z), `${label}.${joint}.z not finite`).toBe(true);
    // Strict anatomical bounding envelope around athlete origin (meters)
    expect(Math.abs(p.x), `${label}.${joint}.x=${p.x} out of bounds`).toBeLessThanOrEqual(2.5);
    expect(Math.abs(p.y), `${label}.${joint}.y=${p.y} out of bounds`).toBeLessThanOrEqual(2.5);
    expect(p.z, `${label}.${joint}.z=${p.z} below turf`).toBeGreaterThanOrEqual(-0.08);
    expect(p.z, `${label}.${joint}.z=${p.z} too high`).toBeLessThanOrEqual(3.2);
  }
}

function verifyClipSuite(groupName: string, clips: readonly AnimationClip[]): void {
  describe(`${groupName} clips`, () => {
    for (const clip of clips) {
      it(`${clip.name} produces finite bounded poses for RHB & LHB across t in [0,1]`, () => {
        expect(clip.durationSec).toBeGreaterThan(0);
        expect(clip.keyframes.length).toBeGreaterThanOrEqual(2);
        expect(clip.keyframes[0].t).toBe(0);
        expect(clip.keyframes[clip.keyframes.length - 1].t).toBe(1);

        for (const t of SAMPLE_TS) {
          assertPoseFiniteAndBounded(sampleClip(clip, t, false), `${clip.name}@${t}(R)`);
          assertPoseFiniteAndBounded(sampleClip(clip, t, true), `${clip.name}@${t}(L)`);
        }

        // Clamping beyond [0, 1] stays finite and bounded
        assertPoseFiniteAndBounded(sampleClip(clip, -0.5, false), `${clip.name}@-0.5`);
        assertPoseFiniteAndBounded(sampleClip(clip, 1.5, true), `${clip.name}@1.5`);
      });
    }
  });
}

describe('14-Joint Skeletal Rig & Animation Engine', () => {
  it('exports the canonical JOINT_NAMES contract', () => {
    expect(JOINT_NAMES).toEqual([
      'pelvis',
      'spine',
      'chest',
      'neck',
      'head',
      'lShoulder',
      'rShoulder',
      'lElbow',
      'rElbow',
      'lWrist',
      'rWrist',
      'lHip',
      'rHip',
      'lKnee',
      'rKnee',
      'lAnkle',
      'rAnkle',
    ]);
    expect(ALL_RIG_JOINTS).toContain('batGrip');
    expect(ALL_RIG_JOINTS).toContain('batTip');
  });

  it('implements ALL 13 canonical ShotAnimStyle batsman clips', () => {
    for (const style of REQUIRED_SHOT_STYLES) {
      expect(BATSMAN_SHOT_CLIPS[style], `missing clip for ${style}`).toBeDefined();
      expect(BATSMAN_SHOT_CLIPS[style].name).toBe(style);
    }
  });

  verifyClipSuite('Pacer', ALL_PACER_CLIPS);
  verifyClipSuite('Spinner', ALL_SPINNER_CLIPS);
  verifyClipSuite('Batsman (incl. all 13 strokes & dive)', ALL_BATSMAN_CLIPS);
  verifyClipSuite('Keeper, Fielder & Umpire', ALL_FIELDER_CLIPS);

  it('mirrors RHB <-> LHB cleanly and double-mirror is identity', () => {
    const coverClip = BATSMAN_SHOT_CLIPS.COVER_DRIVE;
    const rhb = sampleClip(coverClip, 0.52, false);
    const lhb = mirrorPose(rhb);
    const restored = mirrorPose(lhb);

    // Anatomical swap + X inversion
    expect(lhb.lShoulder.x).toBeCloseTo(-rhb.rShoulder.x, 6);
    expect(lhb.rShoulder.x).toBeCloseTo(-rhb.lShoulder.x, 6);
    expect(lhb.lWrist.y).toBeCloseTo(rhb.rWrist.y, 6);
    expect(lhb.batTip.x).toBeCloseTo(-rhb.batTip.x, 6);

    for (const joint of ALL_RIG_JOINTS) {
      expect(restored[joint].x).toBeCloseTo(rhb[joint].x, 6);
      expect(restored[joint].y).toBeCloseTo(rhb[joint].y, 6);
      expect(restored[joint].z).toBeCloseTo(rhb[joint].z, 6);
    }
  });

  it('cross-fades smoothly between arbitrary clips with bounded intermediate poses', () => {
    const pacerPose = sampleClip(ALL_PACER_CLIPS[1], 0.35, false);
    const divePose = sampleClip(BATSMAN_SHOT_CLIPS.DILSCOOP_RAMP, 0.5, true);
    for (const alpha of [0, 0.25, 0.5, 0.75, 1]) {
      const blended = blendPoses(pacerPose, divePose, alpha);
      assertPoseFiniteAndBounded(blended, `blend@${alpha}`);
    }
  });

  it('evaluates all cubic-Bezier easings cleanly in [0, 1]', () => {
    for (const ease of ['linear', 'easeInQuad', 'easeOutCubic', 'easeInOutSine', 'whipSnap'] as const) {
      expect(applyEase(0, ease)).toBeCloseTo(0, 5);
      expect(applyEase(1, ease)).toBeCloseTo(1, 5);
      for (const t of SAMPLE_TS) {
        const v = applyEase(t, ease);
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(-0.001);
        expect(v).toBeLessThanOrEqual(1.001);
      }
    }
  });

  it('projects bowler-POV camera-X sign correctly (+x RHB off side -> screen LEFT)', () => {
    const bowlerBasis = createCameraBasis(
      {
        pos: { x: 0, y: 42, z: 7.5 },
        target: { x: 0, y: 8.5, z: 2.0 },
        fovDeg: 40,
        rollDeg: 0,
        shakeX: 0,
        shakeY: 0,
      },
      390,
      464
    );

    const offSide = projectPoint({ x: 8, y: 0, z: 0 }, bowlerBasis);
    const legSide = projectPoint({ x: -8, y: 0, z: 0 }, bowlerBasis);
    expect(offSide.visible).toBe(true);
    expect(legSide.visible).toBe(true);
    expect(offSide.x).toBeLessThan(bowlerBasis.cx); // Screen LEFT!
    expect(legSide.x).toBeGreaterThan(bowlerBasis.cx); // Screen RIGHT!

    // Conversely, batting camera behind keeper looking toward +y places +x on screen RIGHT
    const battingBasis = createCameraBasis(
      {
        pos: { x: 0, y: -12, z: 3.5 },
        target: { x: 0, y: 10, z: 1.0 },
        fovDeg: 40,
        rollDeg: 0,
        shakeX: 0,
        shakeY: 0,
      },
      390,
      464
    );
    expect(projectPoint({ x: 8, y: 10, z: 0 }, battingBasis).x).toBeGreaterThan(battingBasis.cx);
    expect(projectPoint({ x: -8, y: 10, z: 0 }, battingBasis).x).toBeLessThan(battingBasis.cx);
  });

  it('round-trips screen taps accurately via unprojectToGroundPlane', () => {
    const basis = createCameraBasis(
      {
        pos: { x: 0.8, y: 42, z: 7.4 },
        target: { x: 0, y: 8.5, z: 2.0 },
        fovDeg: 40,
        rollDeg: 0,
        shakeX: 0,
        shakeY: 0,
      },
      390,
      464
    );
    const target = { x: 0.45, y: 6.2, z: 0 };
    const screen = projectPoint(target, basis);
    const recovered = unprojectToGroundPlane(screen.x, screen.y, basis, 0);
    expect(recovered).not.toBeNull();
    expect(recovered!.x).toBeCloseTo(target.x, 3);
    expect(recovered!.y).toBeCloseTo(target.y, 3);
  });

  it('manages CameraDirector spring damping, 60ms hit-stop, and shake decay', () => {
    const dir = new CameraDirector('BOWLER_RUNUP');
    dir.triggerHitStop(60);
    expect(dir.consumeHitStop(0.02)).toBe(true);
    expect(dir.consumeHitStop(0.05)).toBe(true);
    expect(dir.consumeHitStop(0.01)).toBe(false);

    dir.triggerShake(7.0, 280, 26);
    const p1 = dir.update({ mode: 'PERFECT_IMPACT', dt: 0.016, timeSec: 0.1 });
    expect(Math.hypot(p1.shakeX, p1.shakeY)).toBeGreaterThan(0);
    let pEnd = p1;
    for (let i = 0; i < 25; i++) {
      pEnd = dir.update({ mode: 'PERFECT_IMPACT', dt: 0.02, timeSec: 0.1 + i * 0.02 });
    }
    expect(pEnd.shakeX).toBe(0);
    expect(pEnd.shakeY).toBe(0);
    expect(Number.isFinite(pEnd.fovDeg)).toBe(true);
  });

  it('keeps procedural soundEngine strictly Node/SSR-safe', async () => {
    await expect(soundEngine.unlock()).resolves.toBeUndefined();
    soundEngine.setVolume(0.75);
    soundEngine.setMuted(false);
    expect(soundEngine.isMuted()).toBe(false);
    expect(soundEngine.isEnabled()).toBe(true);
    expect(() => {
      soundEngine.playBatCrack(1.0, 'PERFECT');
      soundEngine.playSnick();
      soundEngine.playPadImpact();
      soundEngine.playPadThud();
      soundEngine.playTimber();
      soundEngine.playBounce('ROUGH');
      soundEngine.playFootstep(0.6);
      soundEngine.playCrowdAmbience(0.5);
      soundEngine.playCrowdCheer('SIX');
      soundEngine.playCrowdRoar('FOUR');
      soundEngine.playCrowdGasp();
      soundEngine.playAppeal();
      soundEngine.startDrsSuspense();
      soundEngine.playDrsBeep();
      soundEngine.playDrsReveal('OUT');
      soundEngine.stopDrsSuspense();
      soundEngine.playUmpireHorn();
      soundEngine.playHorn();
      soundEngine.playCrateOpen('LEGEND');
      soundEngine.playUiTick();
      soundEngine.stopCrowdAmbience();
    }).not.toThrow();
    soundEngine.setMuted(true);
    expect(soundEngine.isMuted()).toBe(true);
    soundEngine.setEnabled(true);
    expect(soundEngine.isEnabled()).toBe(true);
  });
});
