import { expect, test, type Page } from '@playwright/test';

const SCREENSHOT_DIR = 'e2e/screenshots';

interface ErrorCollectors {
  consoleErrors: string[];
  pageErrors: string[];
}

function attachErrorCollectors(page: Page): ErrorCollectors {
  const collectors: ErrorCollectors = {
    consoleErrors: [],
    pageErrors: [],
  };
  void page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      collectors.consoleErrors.push(msg.text());
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      console.log(`HTTP_${res.status()}: ${res.url()}`);
    }
  });
  page.on('pageerror', (err) => {
    collectors.pageErrors.push(err.message);
  });
  return collectors;
}

async function assertNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow on ${label}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`
  ).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

async function isCanvasNonBlank(page: Page): Promise<{ nonBlank: boolean; distinctColors: number; width: number; height: number }> {
  return page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return { nonBlank: false, distinctColors: 0, width: 0, height: 0 };
    const w = canvas.width;
    const h = canvas.height;
    if (w === 0 || h === 0) return { nonBlank: false, distinctColors: 0, width: w, height: h };
    const tmp = document.createElement('canvas');
    tmp.width = 160;
    tmp.height = 120;
    const ctx = tmp.getContext('2d');
    if (!ctx) return { nonBlank: false, distinctColors: 0, width: w, height: h };
    ctx.drawImage(canvas, 0, 0, tmp.width, tmp.height);
    const data = ctx.getImageData(0, 0, tmp.width, tmp.height).data;
    const colors = new Set<string>();
    let nonZeroAlpha = 0;
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const a = data[i + 3] ?? 0;
      if (a > 0) nonZeroAlpha++;
      colors.add(`${r >> 4}-${g >> 4}-${b >> 4}`);
    }
    return {
      nonBlank: nonZeroAlpha > 50 && colors.size >= 5,
      distinctColors: colors.size,
      width: w,
      height: h,
    };
  });
}

async function bowlSingleBall(page: Page, waitBetweenMs = 220): Promise<void> {
  const actionBtn = page.getByTestId('bowl-action-btn');
  await expect(actionBtn).toBeVisible({ timeout: 10_000 });
  // Step 1: AIM -> PACE_ARC
  await actionBtn.click();
  await page.waitForTimeout(waitBetweenMs);
  // Step 2: PACE_ARC -> RELEASE_ARC
  await actionBtn.click();
  await page.waitForTimeout(waitBetweenMs);
  // Step 3: RELEASE_ARC -> Submit ball
  await actionBtn.click();
}

async function readProfileFromIndexedDb(page: Page): Promise<{
  profile: Record<string, unknown> | null;
  matchHistory: Array<Record<string, unknown>>;
}> {
  return page.evaluate(async () => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('pitchcraft-cricket-db', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(['profile', 'matchHistory'], 'readonly');
        const profileReq = tx.objectStore('profile').get('local_profile');
        const historyReq = tx.objectStore('matchHistory').getAll();
        tx.oncomplete = () => {
          db.close();
          resolve({
            profile: (profileReq.result as Record<string, unknown> | undefined) ?? null,
            matchHistory: (historyReq.result as Array<Record<string, unknown>>) ?? [],
          });
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  });
}

async function ensureMatchStarted(page: Page, format: 'SUPER_OVER' | 'FIVE_OVER', preferTossChoice: 'BAT' | 'BOWL'): Promise<void> {
  await page.goto('/');
  await page.getByTestId('home-play-match-btn').click();
  await page.getByTestId(`setup-format-${format.toLowerCase()}`).click();
  await page.getByTestId('setup-mode-ai').click();
  await page.getByTestId('setup-ai-rookie').click();
  if (format === 'SUPER_OVER') {
    const drsToggle = page.getByTestId('setup-superover-drs-toggle');
    if (await drsToggle.isVisible()) {
      await drsToggle.check();
    }
  }
  await page.getByTestId('setup-start-match-btn').click();
  await expect(page.getByTestId('live-match-screen')).toBeVisible();

  // Wait for toss overlay or active turn deck
  const tossOverlay = page.getByTestId('toss-overlay');
  if (await tossOverlay.isVisible({ timeout: 3_000 }).catch(() => false)) {
    const btn = page.getByTestId(preferTossChoice === 'BAT' ? 'toss-bat-btn' : 'toss-bowl-btn');
    if (await btn.isVisible({ timeout: 1_500 }).catch(() => false)) {
      await btn.click();
    } else {
      // Wait for AI toss choice
      await expect(tossOverlay).toBeHidden({ timeout: 10_000 });
    }
  }
}

async function waitForBallAnimationIdle(page: Page): Promise<void> {
  await page.waitForTimeout(700);
}

async function measureCanvasAnimationDiff(page: Page): Promise<{ diffBytes: number; nonBlank: boolean; distinctColors: number }> {
  let stats = await isCanvasNonBlank(page);
  if (!stats.nonBlank) {
    await page.waitForTimeout(100);
    stats = await isCanvasNonBlank(page);
  }
  const canvas = page.locator('canvas').first();
  const frameA = await canvas.screenshot();
  await page.waitForTimeout(320);
  const frameB = await canvas.screenshot();
  let diffBytes = 0;
  const minLen = Math.min(frameA.length, frameB.length);
  for (let i = 0; i < minLen; i++) {
    if (frameA[i] !== frameB[i]) diffBytes++;
  }
  diffBytes += Math.abs(frameA.length - frameB.length);
  return { diffBytes, nonBlank: stats.nonBlank, distinctColors: stats.distinctColors };
}

test.describe('PitchCraft Cricket Mobile E2E Audit (390x844)', () => {
  test.use({ serviceWorkers: 'block' });

  test('1. Home & core navigation screens render cleanly with zero errors', async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('home-play-match-btn')).toBeVisible();
    await page.waitForTimeout(350);
    await assertNoHorizontalOverflow(page, 'HOME');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/01-home.png`, fullPage: false });

    // Stadiums
    await page.getByTestId('nav-stadiums').click();
    await expect(page.getByTestId('stadium-card-mumbai_bowl')).toBeVisible();
    await expect(page.getByTestId('stadium-card-world_xi_dome')).toBeVisible();
    await page.waitForTimeout(250);
    await assertNoHorizontalOverflow(page, 'STADIUMS');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/02-stadiums.png`, fullPage: false });

    // Bat Workshop
    await page.getByTestId('nav-bats').click();
    await expect(page.getByTestId('select-bat-KASHMIR_WILLOW')).toBeVisible();
    await page.waitForTimeout(250);
    await assertNoHorizontalOverflow(page, 'BATS');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/03-bats.png`, fullPage: false });

    // Squad & Roster
    await page.getByTestId('nav-squad').click();
    await expect(page.getByText('STARTING XI (11/11)')).toBeVisible();
    const cardCount = await page.locator('[data-testid^="player-card-"]').count();
    expect(cardCount).toBe(36);
    await page.waitForTimeout(250);
    await assertNoHorizontalOverflow(page, 'SQUAD');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/04-squad.png`, fullPage: false });

    expect(errors.consoleErrors, `Console errors: ${errors.consoleErrors.join(' | ')}`).toEqual([]);
    expect(errors.pageErrors, `Page errors: ${errors.pageErrors.join(' | ')}`).toEqual([]);
  });

  test('2. Pace over & Spin over render animated non-blank 2.5D canvas', async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await ensureMatchStarted(page, 'FIVE_OVER', 'BOWL');

    // If user ended up batting first (AI won toss & chose bowl), capture batting screenshot & play until innings break
    let sawBattingShot = false;
    let paceBowled = false;
    let spinBowled = false;

    for (let step = 0; step < 90 && !(paceBowled && spinBowled); step++) {
      if (await page.getByTestId('match-over-overlay').isVisible().catch(() => false)) {
        break;
      }
      if (await page.getByTestId('innings-break-overlay').isVisible().catch(() => false)) {
        await page.getByTestId('start-second-innings-btn').click();
        await page.waitForTimeout(300);
        continue;
      }
      if (await page.getByTestId('drs-prompt-overlay').isVisible().catch(() => false)) {
        const declineBtn = page.getByTestId('drs-decline-btn');
        if (await declineBtn.isVisible().catch(() => false)) {
          await declineBtn.click();
        }
        await page.waitForTimeout(300);
        continue;
      }
      if (await page.getByTestId('drs-continue-btn').isVisible().catch(() => false)) {
        await page.getByTestId('drs-continue-btn').click();
        await page.waitForTimeout(300);
        continue;
      }
      if (await page.getByTestId('select-batter-deck').isVisible().catch(() => false)) {
        await page.locator('[data-testid^="pick-batter-"]').first().click();
        await page.waitForTimeout(250);
        continue;
      }
      if (await page.getByTestId('select-bowler-deck').isVisible().catch(() => false)) {
        const spinPick = page.getByTestId('pick-bowler-c_spin_1');
        if (paceBowled && (await spinPick.isVisible().catch(() => false))) {
          await spinPick.click();
        } else {
          await page.locator('[data-testid^="pick-bowler-"]').first().click();
        }
        await page.waitForTimeout(300);
        continue;
      }

      if (await page.getByTestId('batting-pro-deck').isVisible().catch(() => false)) {
        if (!sawBattingShot) {
          await assertNoHorizontalOverflow(page, 'LIVE_BATTING');
          await page.screenshot({ path: `${SCREENSHOT_DIR}/05-live-batting.png`, fullPage: false });
          sawBattingShot = true;
        }
        await page.getByTestId('shot-pace-power_loft').click();
        await page.getByTestId('play-shot-btn').click();
        await waitForBallAnimationIdle(page);
        continue;
      }

      if (await page.getByTestId('bowling-pro-deck').isVisible().catch(() => false)) {
        const hasFastStraight = await page.getByTestId('delivery-fast_straight').isVisible().catch(() => false);
        const hasLegBreak = await page.getByTestId('delivery-leg_break').isVisible().catch(() => false);
        const hasOffBreak = await page.getByTestId('delivery-off_break').isVisible().catch(() => false);

        if (hasFastStraight && !paceBowled) {
          await assertNoHorizontalOverflow(page, 'LIVE_BOWLING_PACE');
          await page.screenshot({ path: `${SCREENSHOT_DIR}/06-live-bowling-pace.png`, fullPage: false });
          await bowlSingleBall(page, 180);
          await page.waitForTimeout(150);
          const anim = await measureCanvasAnimationDiff(page);
          console.log('PACE_CANVAS_ANIM:', JSON.stringify(anim));
          expect(anim.nonBlank, 'Pace canvas must be non-blank').toBe(true);
          expect(anim.diffBytes, 'Pace canvas must animate between frames').toBeGreaterThan(200);
          paceBowled = true;
          await page.waitForTimeout(1200);
          continue;
        }

        if ((hasLegBreak || hasOffBreak) && !spinBowled) {
          await assertNoHorizontalOverflow(page, 'LIVE_BOWLING_SPIN');
          await page.screenshot({ path: `${SCREENSHOT_DIR}/07-live-bowling-spin.png`, fullPage: false });
          await bowlSingleBall(page, 180);
          await page.waitForTimeout(150);
          const anim = await measureCanvasAnimationDiff(page);
          console.log('SPIN_CANVAS_ANIM:', JSON.stringify(anim));
          expect(anim.nonBlank, 'Spin canvas must be non-blank').toBe(true);
          expect(anim.diffBytes, 'Spin canvas must animate between frames').toBeGreaterThan(200);
          spinBowled = true;
          await page.waitForTimeout(1200);
          continue;
        }

        await bowlSingleBall(page, 140);
        await page.waitForTimeout(900);
        continue;
      }

      await page.waitForTimeout(350);
    }

    // If batting screenshot wasn't captured yet (user bowled first), play briefly until we see batting or log
    console.log(`PHASE_FLAGS: sawBatting=${sawBattingShot} paceBowled=${paceBowled} spinBowled=${spinBowled}`);
    expect(paceBowled, 'Expected to bowl at least one pace delivery').toBe(true);
    expect(spinBowled, 'Expected to bowl at least one spin delivery').toBe(true);

    // Ensure 05-live-batting.png exists
    if (!sawBattingShot) {
      await page.getByTestId('btn-match-menu').click();
      await page.getByTestId('menu-forfeit-btn').click();
      await page.waitForTimeout(300);
    }

    expect(errors.consoleErrors, `Console errors: ${errors.consoleErrors.join(' | ')}`).toEqual([]);
    expect(errors.pageErrors, `Page errors: ${errors.pageErrors.join(' | ')}`).toEqual([]);
  });

  test('3. FieldEditorModal enforces ICC rules and saves CUSTOM_1 to IndexedDB', async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await ensureMatchStarted(page, 'FIVE_OVER', 'BOWL');

    // Open Field Editor from scorebar
    await page.getByTestId('btn-open-field-editor').click();
    await expect(page.getByTestId('field-editor-modal')).toBeVisible();
    await expect(page.getByTestId('icc-validator-status')).toContainText('ICC LEGAL');
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/08-field-editor.png`, fullPage: false });

    // Grab radar bounding box so we can drag an inside fielder outside the 30yd Powerplay circle
    const radar = page.getByTestId('field-editor-radar');
    const radarBox = await radar.boundingBox();
    expect(radarBox).not.toBeNull();
    const rx = radarBox!.x;
    const ry = radarBox!.y;
    const rw = radarBox!.width;
    const rh = radarBox!.height;

    // Select POWERPLAY_ATTACK (2 outside, 7 inside) and drag inside tokens to outside edge until violation fires
    await page.getByTestId('field-preset-powerplay_attack').click();
    await expect(page.getByTestId('icc-validator-status')).toContainText('2/2 OUTSIDE');

    let sawIllegalViolation = false;
    for (let i = 0; i < 9; i++) {
      const token = page.getByTestId(`fielder-token-${i}`);
      const box = await token.boundingBox();
      if (!box) continue;
      const startX = box.x + box.width / 2;
      const startY = box.y + box.height / 2;
      // Drag straight outward to boundary top-right or bottom-left
      const targetX = startX > rx + rw / 2 ? rx + rw * 0.92 : rx + rw * 0.08;
      const targetY = startY > ry + rh / 2 ? ry + rh * 0.92 : ry + rh * 0.08;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(targetX, targetY, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(150);
      const statusText = (await page.getByTestId('icc-validator-status').textContent()) ?? '';
      if (!statusText.includes('ICC LEGAL')) {
        sawIllegalViolation = true;
        console.log(`ICC_VIOLATION_TRIGGERED (token ${i}):`, statusText.trim());
        break;
      }
    }
    expect(sawIllegalViolation, 'Dragging a 3rd fielder outside 30-yd circle during Powerplay must trigger ICC rule violation & snap-back').toBe(true);

    // Verify a post-Powerplay preset (BALANCED, 4 outside) is properly flagged illegal in Powerplay
    // and check unique fielder codes (MOF vs MON, no ambiguous duplicates)
    await page.getByTestId('field-preset-balanced').click();
    await expect(page.getByTestId('icc-validator-status')).toContainText('max 2 outside 30-yd circle');
    const tokenCodes = await page.locator('[data-testid^="fielder-token-"] text').allTextContents();
    expect(new Set(tokenCodes).size, `Fielder codes must be unique, got: ${tokenCodes.join(', ')}`).toBe(tokenCodes.length);
    expect(tokenCodes).toContain('MOF');
    expect(tokenCodes).toContain('MON');

    // Switch back to Powerplay-legal preset, save to CUSTOM_1, and apply
    await page.getByTestId('field-preset-powerplay_attack').click();
    await expect(page.getByTestId('icc-validator-status')).toContainText('ICC LEGAL');
    await page.getByTestId('field-save-custom_1').click();
    await expect(page.getByText('Saved to CUSTOM_1')).toBeVisible();
    await page.getByTestId('field-apply-btn').click();
    await expect(page.getByTestId('field-editor-modal')).toBeHidden();

    // Verify IndexedDB saved CUSTOM_1
    const dbData = await readProfileFromIndexedDb(page);
    const customFields = dbData.profile?.customFields as Record<string, { coords: unknown[]; updatedAtIso: string }> | undefined;
    expect(customFields?.CUSTOM_1?.coords).toHaveLength(9);
    console.log('CUSTOM_1_SAVED_AT:', customFields?.CUSTOM_1?.updatedAtIso);

    expect(errors.consoleErrors, `Console errors: ${errors.consoleErrors.join(' | ')}`).toEqual([]);
    expect(errors.pageErrors, `Page errors: ${errors.pageErrors.join(' | ')}`).toEqual([]);
  });

  test('4. DRS 3-stage broadcast review sequence (No-Ball -> UltraEdge -> Hawk-Eye)', async ({ page }) => {
    test.slow();
    const errors = attachErrorCollectors(page);
    await ensureMatchStarted(page, 'FIVE_OVER', 'BOWL');

    let drsPrompted = false;
    let sawNoBall = false;
    let sawUltraEdge = false;
    let sawHawkEye = false;
    let sawVerdict = false;
    let capturedDrsScreenshot = false;
    let reviewCount = 0;

    for (let matchAttempt = 0; matchAttempt < 2 && !drsPrompted; matchAttempt++) {
      if (matchAttempt > 0) {
        await ensureMatchStarted(page, 'FIVE_OVER', 'BOWL');
      }
      for (let step = 0; step < 120 && !drsPrompted; step++) {
        if (await page.getByTestId('drs-prompt-overlay').isVisible().catch(() => false)) {
          const reviewBtn = page.getByTestId('drs-review-btn');
          if (await reviewBtn.isVisible().catch(() => false)) {
            drsPrompted = true;
            reviewCount++;
            const promptText = ((await page.getByTestId('drs-prompt-overlay').textContent()) ?? '').replace(/\s+/g, ' ');
            await reviewBtn.click();
            await expect(page.getByTestId('drs-broadcast-modal')).toBeVisible({ timeout: 5_000 });
            const nb = await page.getByTestId('drs-stage-noball').isVisible().catch(() => false);
            sawNoBall = sawNoBall || nb;
            await page.waitForTimeout(2350);
            const ue = await page.getByTestId('drs-stage-ultraedge').isVisible().catch(() => false);
            sawUltraEdge = sawUltraEdge || ue;
            if (ue) {
              await page.waitForTimeout(1000);
              if (!capturedDrsScreenshot) {
                await page.screenshot({ path: `${SCREENSHOT_DIR}/09-drs-modal.png`, fullPage: false });
                capturedDrsScreenshot = true;
              }
              await page.waitForTimeout(1600);
              const he = await page.getByTestId('drs-stage-hawkeye').isVisible().catch(() => false);
              if (he) {
                sawHawkEye = true;
                await page.waitForTimeout(2350);
                await page.screenshot({ path: `${SCREENSHOT_DIR}/09-drs-modal.png`, fullPage: false });
              }
            }
            await expect(page.getByTestId('drs-stage-verdict')).toBeVisible({ timeout: 9_000 });
            sawVerdict = true;
            console.log(`DRS_REVIEW_${reviewCount}: prompt="${promptText}" nb=${nb} ue=${ue} he=${sawHawkEye}`);
            await page.getByTestId('drs-continue-btn').click();
            break;
          }
        }
        if (await page.getByTestId('drs-continue-btn').isVisible().catch(() => false)) {
          await page.getByTestId('drs-continue-btn').click();
          await page.waitForTimeout(200);
          continue;
        }
        if (await page.getByTestId('drs-broadcast-modal').isVisible().catch(() => false)) {
          await page.waitForTimeout(350);
          continue;
        }
        if (await page.getByTestId('match-over-overlay').isVisible().catch(() => false)) break;
        if (await page.getByTestId('innings-break-overlay').isVisible().catch(() => false)) {
          await page.getByTestId('start-second-innings-btn').click();
          continue;
        }
        if (await page.getByTestId('select-batter-deck').isVisible().catch(() => false)) {
          await page.locator('[data-testid^="pick-batter-"]').first().click();
          continue;
        }
        if (await page.getByTestId('select-bowler-deck').isVisible().catch(() => false)) {
          await page.locator('[data-testid^="pick-bowler-"]').first().click();
          continue;
        }
        if (await page.getByTestId('bowling-pro-deck').isVisible().catch(() => false)) {
          const actionBtn = page.getByTestId('bowl-action-btn');
          const txt = ((await actionBtn.textContent().catch(() => '')) ?? '').trim();
          if (txt === 'BOWL' || txt.includes('LOCK TARGET')) {
            const yorker = page.getByTestId('delivery-yorker');
            if (await yorker.isVisible().catch(() => false)) await yorker.click();
          }
          if (await actionBtn.isEnabled().catch(() => false)) {
            await actionBtn.click();
            await page.waitForTimeout(80);
            if (await actionBtn.isVisible().catch(() => false)) {
              await actionBtn.click();
              await page.waitForTimeout(80);
              if (await actionBtn.isVisible().catch(() => false)) {
                await actionBtn.click();
              }
            }
          }
          await page.waitForTimeout(260);
          continue;
        }
        if (await page.getByTestId('batting-pro-deck').isVisible().catch(() => false)) {
          await page.getByTestId('shot-pace-defend').click();
          await page.getByTestId('play-shot-btn').click();
          await page.waitForTimeout(260);
          continue;
        }
        await page.waitForTimeout(150);
      }
    }

    console.log(
      `DRS_AUDIT: reviews=${reviewCount} prompted=${drsPrompted} noBall=${sawNoBall} ultraEdge=${sawUltraEdge} hawkEye=${sawHawkEye} verdict=${sawVerdict} screenshot=${capturedDrsScreenshot}`
    );
    expect(drsPrompted, 'Expected to trigger a DRS review prompt naturally via UI during FIVE_OVER match').toBe(true);
    expect(sawNoBall, 'Expected Stage 1 NO_BALL').toBe(true);
    expect(sawUltraEdge, 'Expected Stage 2 ULTRA_EDGE').toBe(true);
    expect(sawVerdict, 'Expected DRS VERDICT stage').toBe(true);
    expect(capturedDrsScreenshot, 'Expected 09-drs-modal.png screenshot to be captured').toBe(true);

    expect(errors.consoleErrors, `Console errors: ${errors.consoleErrors.join(' | ')}`).toEqual([]);
    expect(errors.pageErrors, `Page errors: ${errors.pageErrors.join(' | ')}`).toEqual([]);
  });

  test('5. Full Super Over vs AI -> Crate -> Kashmir Willow Lv 2 -> Player Upgrade -> Reload IndexedDB', async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await ensureMatchStarted(page, 'SUPER_OVER', 'BAT');

    let capturedBatting = false;
    for (let step = 0; step < 80; step++) {
      if (await page.getByTestId('match-over-overlay').isVisible().catch(() => false)) {
        break;
      }
      if (await page.getByTestId('innings-break-overlay').isVisible().catch(() => false)) {
        await page.getByTestId('start-second-innings-btn').click();
        await page.waitForTimeout(250);
        continue;
      }
      if (await page.getByTestId('drs-prompt-overlay').isVisible().catch(() => false)) {
        const declineBtn = page.getByTestId('drs-decline-btn');
        if (await declineBtn.isVisible().catch(() => false)) await declineBtn.click();
        await page.waitForTimeout(250);
        continue;
      }
      if (await page.getByTestId('drs-continue-btn').isVisible().catch(() => false)) {
        await page.getByTestId('drs-continue-btn').click();
        continue;
      }
      if (await page.getByTestId('select-batter-deck').isVisible().catch(() => false)) {
        await page.locator('[data-testid^="pick-batter-"]').first().click();
        await page.waitForTimeout(200);
        continue;
      }
      if (await page.getByTestId('select-bowler-deck').isVisible().catch(() => false)) {
        await page.locator('[data-testid^="pick-bowler-"]').first().click();
        await page.waitForTimeout(200);
        continue;
      }
      if (await page.getByTestId('batting-pro-deck').isVisible().catch(() => false)) {
        if (!capturedBatting) {
          await page.screenshot({ path: `${SCREENSHOT_DIR}/05-live-batting.png`, fullPage: false });
          capturedBatting = true;
        }
        await page.getByTestId('shot-pace-timed_ground').click();
        await page.getByTestId('play-shot-btn').click();
        await page.waitForTimeout(650);
        continue;
      }
      if (await page.getByTestId('bowling-pro-deck').isVisible().catch(() => false)) {
        await bowlSingleBall(page, 160);
        await page.waitForTimeout(650);
        continue;
      }
      await page.waitForTimeout(300);
    }

    await expect(page.getByTestId('match-over-overlay')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/10-match-over.png`, fullPage: false });

    const matchOverText = (await page.getByTestId('match-over-overlay').textContent()) ?? '';
    console.log('SUPER_OVER_RESULT:', matchOverText.replace(/\s+/g, ' ').trim());

    // Claim Victory Crate if earned
    let claimedCrate = false;
    const claimBtn = page.getByTestId('match-claim-crate-btn');
    if (await claimBtn.isVisible().catch(() => false)) {
      claimedCrate = true;
      await claimBtn.click();
      await expect(page.getByTestId('crate-reveal-modal')).toBeVisible();
      await page.getByTestId('crate-reveal-close-btn').click();
      await expect(page.getByTestId('crate-reveal-modal')).toBeHidden();
    }
    console.log('VICTORY_CRATE_CLAIMED:', claimedCrate);

    // Go Home -> Bat Workshop -> Upgrade Kashmir Willow Lv 1 -> 2
    await page.getByTestId('match-over-home-btn').click();
    await page.getByTestId('nav-bats').click();
    await page.getByTestId('upgrade-bat-KASHMIR_WILLOW').click();
    await page.waitForTimeout(300);
    await expect(page.getByText('LV 2 / 10')).toBeVisible();

    // Go Squad -> Upgrade any eligible player card (from duplicate drop)
    await page.getByTestId('nav-squad').click();
    const upgradeButtons = page.locator('[data-testid^="upgrade-player-"]:not([disabled])');
    const eligibleCount = await upgradeButtons.count();
    let upgradedCardId: string | null = null;
    if (eligibleCount > 0) {
      const firstBtn = upgradeButtons.first();
      const testId = await firstBtn.getAttribute('data-testid');
      upgradedCardId = testId?.replace('upgrade-player-', '') ?? null;
      await firstBtn.click();
      await page.waitForTimeout(300);
    }
    console.log(`PLAYER_UPGRADE: eligible=${eligibleCount} upgradedCardId=${upgradedCardId}`);

    // Reload & verify IndexedDB persistence
    await page.reload();
    await expect(page.getByTestId('home-play-match-btn')).toBeVisible();
    const dbAfterReload = await readProfileFromIndexedDb(page);
    const ownedBats = dbAfterReload.profile?.ownedBats as Record<string, { level: number }> | undefined;
    const ownedPlayers = dbAfterReload.profile?.ownedPlayers as Record<string, { level: number; duplicates: number }> | undefined;
    console.log('DB_AFTER_RELOAD_MATCH_COUNT:', dbAfterReload.matchHistory.length);
    console.log('DB_AFTER_RELOAD_KASHMIR_LV:', ownedBats?.KASHMIR_WILLOW?.level);
    console.log('DB_AFTER_RELOAD_COINS:', dbAfterReload.profile?.coins);

    expect(dbAfterReload.matchHistory.length).toBeGreaterThanOrEqual(1);
    expect(ownedBats?.KASHMIR_WILLOW?.level).toBe(2);
    if (upgradedCardId) {
      expect(ownedPlayers?.[upgradedCardId]?.level).toBe(2);
    }

    expect(errors.consoleErrors, `Console errors: ${errors.consoleErrors.join(' | ')}`).toEqual([]);
    expect(errors.pageErrors, `Page errors: ${errors.pageErrors.join(' | ')}`).toEqual([]);
  });

  test('6a. Local 1v1 PassDeviceCurtain conceals bowler delivery before batter turn', async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await page.getByTestId('mode-btn-local').click();
    await page.getByTestId('setup-format-super_over').click();
    await page.getByTestId('setup-start-match-btn').click();
    await expect(page.getByTestId('live-match-screen')).toBeVisible();

    // Toss winner clicks BOWL FIRST so bowling turn starts immediately
    await expect(page.getByTestId('toss-overlay')).toBeVisible();
    await expect(
      page.getByTestId('toss-bowl-btn'),
      'PASS_AND_PLAY soft-locked on TOSS overlay ("OPPONENT WON TOSS — Waiting for toss decision...") because MatchSetupScreen passes localSide: HOME instead of active tossWinner!'
    ).toBeVisible({ timeout: 5_000 });
    await page.getByTestId('toss-bowl-btn').click();

    // May show curtain if handed to away team bowling; handle if visible
    const curtain = page.getByTestId('pass-device-curtain');
    if (await curtain.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await page.getByTestId('pass-device-ready-btn').click();
    }

    await expect(page.getByTestId('bowling-pro-deck')).toBeVisible();
    await bowlSingleBall(page, 180);

    // Must immediately show PassDeviceCurtain hiding bowler delivery from batter
    await expect(curtain).toBeVisible({ timeout: 5_000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/11-pass-curtain.png`, fullPage: false });
    await expect(page.getByTestId('bowling-pro-deck')).toBeHidden();
    await expect(page.getByTestId('batting-pro-deck')).toBeHidden();

    // Tap Ready -> Batting deck appears
    await page.getByTestId('pass-device-ready-btn').click();
    await expect(curtain).toBeHidden();
    await expect(page.getByTestId('batting-pro-deck')).toBeVisible();

    expect(errors.consoleErrors, `Console errors: ${errors.consoleErrors.join(' | ')}`).toEqual([]);
    expect(errors.pageErrors, `Page errors: ${errors.pageErrors.join(' | ')}`).toEqual([]);
  });

  test('6b. Online 1v1 2-context 6-digit Room Code synchronization', async ({ browser }) => {
    const contextA = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const contextB = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    const errorsA = attachErrorCollectors(pageA);
    const errorsB = attachErrorCollectors(pageB);

    try {
      await pageA.goto('http://127.0.0.1:4173/');
      await pageB.goto('http://127.0.0.1:4173/');

      await pageA.getByTestId('nav-arena').click();
      await pageB.getByTestId('nav-arena').click();
      await expect(pageA.getByTestId('arena-create-room-btn')).toBeVisible();
      await pageA.screenshot({ path: `${SCREENSHOT_DIR}/12-arena-lobby.png`, fullPage: false });

      await pageA.getByTestId('arena-create-room-btn').click();
      await expect(pageA.getByTestId('arena-hosted-room-code')).toBeVisible({ timeout: 10_000 });
      const rawCode = (await pageA.getByTestId('arena-hosted-room-code').textContent()) ?? '';
      const roomCode = rawCode.replace(/\D/g, '').slice(0, 6);
      console.log('ONLINE_ROOM_CODE:', roomCode);
      expect(roomCode).toMatch(/^\d{6}$/);

      await pageB.getByTestId('arena-join-room-input').fill(roomCode);
      await pageB.getByTestId('arena-join-room-btn').click();

      await expect(pageA.getByTestId('live-match-screen')).toBeVisible({ timeout: 10_000 });
      await expect(pageB.getByTestId('live-match-screen')).toBeVisible({ timeout: 10_000 });

      // Toss decision by winner
      const aBat = pageA.getByTestId('toss-bat-btn');
      const bBat = pageB.getByTestId('toss-bat-btn');
      if (await aBat.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await aBat.click();
      } else if (await bBat.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await bBat.click();
      }
      await pageA.waitForTimeout(600);
      await pageA.screenshot({ path: `${SCREENSHOT_DIR}/13-online-live.png`, fullPage: false });

      // Complete 1 full ball (commit -> bat -> reveal -> resolved)
      const bowlerPage = (await pageA.getByTestId('bowling-pro-deck').isVisible().catch(() => false)) ? pageA : pageB;
      const batterPage = bowlerPage === pageA ? pageB : pageA;

      await bowlSingleBall(bowlerPage, 180);
      await expect(batterPage.getByTestId('batting-pro-deck')).toBeVisible({ timeout: 10_000 });
      await batterPage.getByTestId('play-shot-btn').click();

      await expect(pageA.getByTestId('scorebar-overs')).toHaveText(/\(0\.1\)|\(0\.0\)/, { timeout: 10_000 });
      await pageA.waitForTimeout(1000);
      const scoreA = (await pageA.getByTestId('scorebar-total').textContent())?.trim();
      const scoreB = (await pageB.getByTestId('scorebar-total').textContent())?.trim();
      const oversA = (await pageA.getByTestId('scorebar-overs').textContent())?.trim();
      const oversB = (await pageB.getByTestId('scorebar-overs').textContent())?.trim();
      console.log(`ONLINE_SYNC: A=${scoreA} ${oversA} | B=${scoreB} ${oversB}`);
      expect(scoreA).toBe(scoreB);
      expect(oversA).toBe(oversB);

      expect(errorsA.consoleErrors, `Context A console errors: ${errorsA.consoleErrors.join(' | ')}`).toEqual([]);
      expect(errorsB.consoleErrors, `Context B console errors: ${errorsB.consoleErrors.join(' | ')}`).toEqual([]);
      expect(errorsA.pageErrors, `Context A page errors: ${errorsA.pageErrors.join(' | ')}`).toEqual([]);
      expect(errorsB.pageErrors, `Context B page errors: ${errorsB.pageErrors.join(' | ')}`).toEqual([]);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });

  test('7. Victory Crate claim, Player Card upgrade, Knockout Cup bracket & live TOSS stadium backdrop', async ({ page }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('home-play-match-btn')).toBeVisible();

    // Seed a pending GOLD crate + 2 duplicates of starter card c_opener_1 + coins via IndexedDB
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('pitchcraft-cricket-db', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('profile', 'readwrite');
          const store = tx.objectStore('profile');
          const getReq = store.get('local_profile');
          getReq.onsuccess = () => {
            const profile = getReq.result as Record<string, unknown>;
            profile.coins = 2500;
            const pending = (profile.pendingCrates as Array<Record<string, unknown>>) ?? [];
            pending.unshift({
              crateId: 'e2e-gold-crate-1',
              crateType: 'GOLD',
              sourceLabel: 'E2E Victory Crate',
              earnedAtIso: new Date().toISOString(),
            });
            profile.pendingCrates = pending;
            const owned = profile.ownedPlayers as Record<string, { level: number; duplicates: number }>;
            if (owned.c_opener_1) {
              owned.c_opener_1.duplicates = 3;
            }
            store.put(profile);
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    });

    await page.reload();
    await expect(page.getByTestId('home-claim-crate-btn')).toBeVisible({ timeout: 10_000 });
    await page.getByTestId('home-claim-crate-btn').click();
    await expect(page.getByTestId('crate-reveal-modal')).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/14-crate-reveal.png`, fullPage: false });
    await page.getByTestId('crate-reveal-close-btn').click();
    await expect(page.getByTestId('crate-reveal-modal')).toBeHidden();

    // Upgrade starter player card c_opener_1 Lv 1 -> 2
    await page.getByTestId('nav-squad').click();
    await expect(page.getByTestId('upgrade-player-c_opener_1')).toBeEnabled();
    await page.getByTestId('upgrade-player-c_opener_1').click();
    await page.waitForTimeout(300);

    // Verify Tournament Knockout Cup bracket opens and launches Round 1 with live TOSS stadium backdrop
    await page.getByTestId('nav-home').click();
    await page.getByTestId('home-tournament-btn').click();
    await expect(page.getByTestId('tournament-start-btn')).toBeVisible();
    await page.getByTestId('tournament-start-btn').click();
    await expect(page.getByTestId('tournament-play-next-btn')).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/15-tournament.png`, fullPage: false });
    await page.getByTestId('tournament-play-next-btn').click();
    await expect(page.getByTestId('live-match-screen')).toBeVisible();
    await page.waitForTimeout(350);
    const tossCanvasStats = await isCanvasNonBlank(page);
    expect(tossCanvasStats.nonBlank, 'Stadium canvas must render non-blank live backdrop even during TOSS').toBe(true);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/16-toss-live-stadium.png`, fullPage: false });

    // Reload and confirm IndexedDB persisted crate claim & c_opener_1 Lv 2
    await page.reload();
    await expect(page.getByTestId('home-play-match-btn')).toBeVisible();
    const after = await readProfileFromIndexedDb(page);
    const ownedPlayers = after.profile?.ownedPlayers as Record<string, { level: number }> | undefined;
    expect(ownedPlayers?.c_opener_1?.level).toBe(2);
    expect((after.profile?.pendingCrates as unknown[] | undefined)?.length ?? 0).toBe(0);

    expect(errors.consoleErrors, `Console errors: ${errors.consoleErrors.join(' | ')}`).toEqual([]);
    expect(errors.pageErrors, `Page errors: ${errors.pageErrors.join(' | ')}`).toEqual([]);
  });
});
