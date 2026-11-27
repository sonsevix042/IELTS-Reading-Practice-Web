import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

const TEST_ENV = {
  ...process.env,
  DATABASE_URL: "file:./test.db",
};

function clearTestDbAttempts() {
  execSync(
    'npx tsx -e "import { PrismaClient } from \'@prisma/client\'; const p = new PrismaClient(); p.attempt.deleteMany().then(() => p.$disconnect());"',
    {
      stdio: "pipe",
      env: TEST_ENV,
    },
  );
}

function attachTelemetry(page: Page, allowStatusCodes: number[] = []) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (!allowStatusCodes.some((code) => text.includes(String(code)))) {
        consoleErrors.push(text);
      }
    }
  });

  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  page.on("response", (res) => {
    const status = res.status();
    if (status >= 400 && !allowStatusCodes.includes(status)) {
      failedRequests.push(`${status} ${res.url()}`);
    }
  });

  return {
    assertHealthy() {
      expect(
        consoleErrors,
        `Console errors: ${consoleErrors.join(" | ")}`,
      ).toEqual([]);
      expect(pageErrors, `Page errors: ${pageErrors.join(" | ")}`).toEqual([]);
      expect(
        failedRequests,
        `Unexpected HTTP >= 400: ${failedRequests.join(" | ")}`,
      ).toEqual([]);
    },
  };
}

async function assertNoHorizontalOverflow(page: Page) {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(dims.scrollWidth).toBeLessThanOrEqual(dims.clientWidth);
}

async function dragSelectParagraphSlice(
  page: Page,
  startParaIndex: number,
  startCharOffset: number,
  endParaIndex: number,
  endCharOffset: number,
) {
  const points = await page.evaluate(
    ({ startPara, startOff, endPara, endOff }) => {
      function resolvePoint(paraIdx: number, charOffset: number) {
        const paraEl = document.querySelector(
          `[data-paragraph-text="true"][data-paragraph-index="${paraIdx}"]`,
        );
        if (!paraEl) {
          throw new Error(`Missing paragraph ${paraIdx}`);
        }
        const walker = document.createTreeWalker(paraEl, NodeFilter.SHOW_TEXT);
        let remaining = charOffset;
        let node = walker.nextNode() as Text | null;
        while (node) {
          const len = node.data.length;
          if (remaining <= len) {
            const range = document.createRange();
            range.setStart(node, Math.max(0, remaining));
            range.collapse(true);
            const rect =
              range.getClientRects()[0] ?? range.getBoundingClientRect();
            return { x: rect.left + 1, y: rect.top + rect.height / 2 };
          }
          remaining -= len;
          node = walker.nextNode() as Text | null;
        }
        throw new Error(`Offset ${charOffset} out of bounds in para ${paraIdx}`);
      }

      return {
        start: resolvePoint(startPara, startOff),
        end: resolvePoint(endPara, endOff),
      };
    },
    {
      startPara: startParaIndex,
      startOff: startCharOffset,
      endPara: endParaIndex,
      endOff: endCharOffset,
    },
  );

  await page.mouse.move(points.start.x, points.start.y);
  await page.mouse.down();
  await page.mouse.move(points.end.x, points.end.y, { steps: 8 });
  await page.mouse.up();
}

test.describe("Sprint 3 E2E Verification (TC-02 .. TC-08)", () => {
  test.beforeAll(() => {
    clearTestDbAttempts();
  });

  test.afterAll(() => {
    clearTestDbAttempts();
  });
  test("TC-02: Completion types (TABLE, SUMMARY, FILL_BLANK with/without groupBody, SHORT_ANSWER), 2-way slot sync, and IELTS word-limit warnings", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    // 1. academic-full-test-01: TABLE_COMPLETION (Q7), SHORT_ANSWER (Q11), Passage 2 FILL_BLANK with groupBody (Q25)
    await page.goto("/practice/academic-full-test-01");

    const slot7 = page.getByTestId("slot-input-7");
    const qInput7 = page.getByTestId("question-input-7");
    const slotWrapper7 = page.locator('[data-slot-question="7"]');

    await slot7.fill("luminous bacteria");
    await expect(slotWrapper7).toHaveAttribute("data-active", "true");
    await expect(qInput7).toHaveValue("luminous bacteria");
    await expect(page.getByTestId("palette-question-7")).toHaveAttribute(
      "data-answered",
      "true",
    );

    // Reverse sync + jump-to-slot
    await qInput7.fill("well-known bacteria");
    await expect(slot7).toHaveValue("well-known bacteria");
    await expect(page.getByTestId("word-limit-warning-7")).toHaveCount(0);
    await expect(page.getByTestId("slot-word-limit-warning-7")).toHaveCount(0);
    await page.getByTestId("jump-to-slot-7").click();
    await expect(slotWrapper7).toBeInViewport();

    // Exceed wordLimit = 2 (non-blocking)
    await slot7.fill("very luminous bacteria");
    await expect(slot7).toHaveValue("very luminous bacteria");
    await expect(page.getByTestId("word-limit-warning-7")).toBeVisible();
    await expect(page.getByTestId("slot-word-limit-warning-7")).toBeVisible();

    // Clear input back to "" -> warning hides and palette turns unanswered
    await slot7.fill("");
    await expect(page.getByTestId("word-limit-warning-7")).toHaveCount(0);
    await expect(page.getByTestId("slot-word-limit-warning-7")).toHaveCount(0);
    await expect(page.getByTestId("palette-question-7")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // Whitespace only -> stays unanswered
    await slot7.fill("   ");
    await expect(page.getByTestId("palette-question-7")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // SHORT_ANSWER (Q11, wordLimit = 3)
    const qInput11 = page.getByTestId("question-input-11");
    await qInput11.fill("dissolved oxygen");
    await expect(page.getByTestId("palette-question-11")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await expect(page.getByTestId("word-limit-warning-11")).toHaveCount(0);
    await qInput11.fill("too many total words here");
    await expect(page.getByTestId("word-limit-warning-11")).toBeVisible();

    // Passage 2 FILL_BLANK with groupBody (Q25)
    await page.getByTestId("passage-tab-2").click();
    await page.getByTestId("slot-input-25").fill("underground conduits");
    await expect(page.getByTestId("question-input-25")).toHaveValue(
      "underground conduits",
    );
    await expect(page.getByTestId("palette-question-25")).toHaveAttribute(
      "data-answered",
      "true",
    );

    // 2. ancient-obsidian-maritime-networks: SUMMARY_COMPLETION (Q10)
    await page.goto("/practice/ancient-obsidian-maritime-networks");
    await page.getByTestId("slot-input-10").fill("neutron activation");
    await expect(page.getByTestId("question-input-10")).toHaveValue(
      "neutron activation",
    );
    await expect(page.getByTestId("palette-question-10")).toHaveAttribute(
      "data-answered",
      "true",
    );

    // 3. mycorrhizal-forest-communication: FILL_BLANK without groupBody (Q11)
    await page.goto("/practice/mycorrhizal-forest-communication");
    await page.getByTestId("question-input-11").fill("root hairs");
    await expect(page.getByTestId("palette-question-11")).toHaveAttribute(
      "data-answered",
      "true",
    );

    await page.evaluate(() => window.localStorage.clear());
    telemetry.assertHealthy();
  });

  test("TC-03: Selection types (TFNG, YNNG, MCQ_SINGLE, MCQ_MULTI) with cap, reverse-order sorting, and palette sync", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    await page.goto("/practice/academic-full-test-01");

    // TFNG: select, switch, click again to deselect
    await page.getByTestId("choice-1-TRUE").click();
    await expect(page.getByTestId("palette-question-1")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await page.getByTestId("choice-1-FALSE").click();
    await expect(page.getByTestId("choice-1-FALSE")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByTestId("choice-1-FALSE").click();
    await expect(page.getByTestId("palette-question-1")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // MCQ_MULTI (Passage 2, Q23-24, choose 2 from A-E)
    await page.getByTestId("passage-tab-2").click();
    const cbA = page.getByTestId("mcq-multi-23-A");
    const cbB = page.getByTestId("mcq-multi-23-B");
    const cbC = page.getByTestId("mcq-multi-23-C");
    const cbD = page.getByTestId("mcq-multi-23-D");
    const cbE = page.getByTestId("mcq-multi-23-E");

    // Select C first -> only Q23 answered
    await cbC.check();
    await expect(page.getByTestId("palette-question-23")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await expect(page.getByTestId("palette-question-24")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // Select A second (reverse order) -> canonical ["A", "C"], both answered, B/D/E disabled
    await cbA.check();
    await expect(page.getByTestId("palette-question-23")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await expect(page.getByTestId("palette-question-24")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await expect(page.locator("#question-23")).toContainText("Phương án gán: A");
    await expect(page.locator("#question-24")).toContainText("Phương án gán: C");
    await expect(cbB).toBeDisabled();
    await expect(cbD).toBeDisabled();
    await expect(cbE).toBeDisabled();

    // Jump up button to shared MCQ_MULTI block
    await page.getByTestId("jump-to-mcq-multi-23").click();
    await expect(page.locator("#mcq-multi-group-23")).toBeInViewport();

    // Uncheck both -> unselected options re-enabled and both palette tiles revert to false
    await cbA.uncheck();
    await expect(cbB).toBeEnabled();
    await expect(page.getByTestId("palette-question-24")).toHaveAttribute(
      "data-answered",
      "false",
    );
    await cbC.uncheck();
    await expect(page.getByTestId("palette-question-23")).toHaveAttribute(
      "data-answered",
      "false",
    );
    await expect(page.getByTestId("palette-question-24")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // Passage 3: MCQ_SINGLE (Q27) & YNNG (Q31)
    await page.getByTestId("passage-tab-3").click();
    await page.getByTestId("choice-27-B").click();
    await expect(page.getByTestId("palette-question-27")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await page.getByTestId("choice-27-B").click();
    await expect(page.getByTestId("palette-question-27")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // Verify YNNG preserves YES/NO labels
    await expect(page.getByTestId("choice-31-YES")).toBeVisible();
    await expect(page.getByTestId("choice-31-NO")).toBeVisible();
    await expect(page.getByTestId("choice-31-TRUE")).toHaveCount(0);
    await page.getByTestId("choice-31-NO").click();
    await expect(page.getByTestId("palette-question-31")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await page.getByTestId("choice-31-NO").click();
    await expect(page.getByTestId("palette-question-31")).toHaveAttribute(
      "data-answered",
      "false",
    );

    await page.evaluate(() => window.localStorage.clear());
    telemetry.assertHealthy();
  });

  test("TC-04: All 5 Matching types, non-locking used indicators, 2-way Word Bank sync, and clearing back to empty", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    // 1. academic-full-test-01: MATCHING_HEADINGS, MATCHING_FEATURES, SUMMARY_WORD_BANK
    await page.goto("/practice/academic-full-test-01");
    await page.getByTestId("passage-tab-2").click();

    // MATCHING_HEADINGS (Q14-19)
    const select14 = page.getByTestId("question-select-14");
    const select15 = page.getByTestId("question-select-15");
    await select14.selectOption("ii");
    await expect(
      page.locator('[data-option-key="ii"]').first(),
    ).toHaveAttribute("data-option-used", "true");
    await expect(page.getByTestId("palette-question-14")).toHaveAttribute(
      "data-answered",
      "true",
    );
    // Still allows selecting "ii" on Q15 without locking
    await select15.selectOption("ii");
    await expect(select15).toHaveValue("ii");
    // Clear both back to ""
    await select14.selectOption("");
    await select15.selectOption("");
    await expect(
      page.locator('[data-option-key="ii"]').first(),
    ).toHaveAttribute("data-option-used", "false");
    await expect(page.getByTestId("palette-question-14")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // MATCHING_FEATURES (Q20-22)
    const select20 = page.getByTestId("question-select-20");
    await select20.selectOption("C");
    await expect(
      page.locator('[data-option-key="C"]').first(),
    ).toHaveAttribute("data-option-used", "true");
    await expect(page.getByTestId("palette-question-20")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await select20.selectOption("");
    await expect(
      page.locator('[data-option-key="C"]').first(),
    ).toHaveAttribute("data-option-used", "false");
    await expect(page.getByTestId("palette-question-20")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // SUMMARY_WORD_BANK (Passage 3, Q36-40)
    await page.getByTestId("passage-tab-3").click();
    const slotSelect36 = page.getByTestId("slot-select-36");
    const qSelect36 = page.getByTestId("question-select-36");
    await slotSelect36.selectOption("F");
    await expect(qSelect36).toHaveValue("F");
    await expect(
      page.locator('[data-option-key="F"]').first(),
    ).toHaveAttribute("data-option-used", "true");
    await expect(page.getByTestId("palette-question-36")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await page.getByTestId("jump-to-slot-36").click();
    await expect(page.locator('[data-slot-question="36"]')).toBeInViewport();
    await qSelect36.selectOption("");
    await expect(slotSelect36).toHaveValue("");
    await expect(page.getByTestId("palette-question-36")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // 2. ancient-obsidian-maritime-networks: MATCHING_INFORMATION & MATCHING_SENTENCE_ENDINGS
    await page.goto("/practice/ancient-obsidian-maritime-networks");

    // MATCHING_INFORMATION (Q1-5) — paragraph reuse allowed & toggle off
    await page.getByTestId("choice-1-C").click();
    await page.getByTestId("choice-2-C").click();
    const infoOptionC = page.locator('[data-option-key="C"]').first();
    await expect(infoOptionC).toHaveAttribute("data-option-used", "true");
    await expect(page.getByTestId("palette-question-1")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await page.getByTestId("choice-1-C").click();
    await page.getByTestId("choice-2-C").click();
    await expect(infoOptionC).toHaveAttribute("data-option-used", "false");
    await expect(page.getByTestId("palette-question-1")).toHaveAttribute(
      "data-answered",
      "false",
    );

    // MATCHING_SENTENCE_ENDINGS (Q6-9)
    const select6 = page.getByTestId("question-select-6");
    await select6.selectOption("B");
    await expect(
      page.locator('[data-option-key="B"]').nth(1),
    ).toHaveAttribute("data-option-used", "true");
    await expect(page.getByTestId("palette-question-6")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await select6.selectOption("");
    await expect(page.getByTestId("palette-question-6")).toHaveAttribute(
      "data-answered",
      "false",
    );

    await page.evaluate(() => window.localStorage.clear());
    telemetry.assertHealthy();
  });

  test("TC-05: 4-state Question Palette combinations, answered counter, and clean mobile cross-passage scroll reset", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/practice/academic-full-test-01");

    await expect(page.getByTestId("palette-answered-summary")).toHaveText(
      "Đã làm 0/40 câu",
    );

    // Triple simultaneous state: Active + Answered + Flagged on Question 1
    await page.getByTestId("choice-1-TRUE").click();
    await page.getByTestId("flag-question-1").click();
    const p1 = page.getByTestId("palette-question-1");
    await expect(p1).toHaveAttribute("data-active", "true");
    await expect(p1).toHaveAttribute("data-answered", "true");
    await expect(p1).toHaveAttribute("data-flagged", "true");
    await expect(page.getByTestId("palette-flag-dot-1")).toBeVisible();
    await expect(page.getByTestId("palette-answered-summary")).toHaveText(
      "Đã làm 1/40 câu",
    );

    // Mobile 390x844 cross-passage jump scroll reset check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.localStorage.clear());
    await page.goto("/practice/academic-full-test-01");

    await page.getByTestId("mobile-tab-questions").click();
    const questionsScroll = page.getByTestId("questions-scroll-container");
    await questionsScroll.evaluate((el) => {
      el.scrollTop = 1000;
    });
    await page.waitForTimeout(80);
    await page.getByTestId("mobile-tab-passage").click();

    await page.getByTestId("palette-question-14").click();
    await expect(page.getByTestId("mobile-tab-questions")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("#question-14")).toBeInViewport();
    const newScrollTop = await questionsScroll.evaluate((el) => el.scrollTop);
    expect(newScrollTop).toBeLessThan(650);

    await page.evaluate(() => window.localStorage.clear());
    telemetry.assertHealthy();
  });

  test("TC-06: localStorage draft isolation, meaningful progress threshold, paused/rigid ResumeDraftDialog, and corrupt JSON fallback", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    await page.clock.install();
    await page.goto("/practice/academic-full-test-01");

    // 1. Wait 10s with 0 interactions (and whitespace only) -> NO resume dialog on reload
    await page.getByTestId("slot-input-7").fill("   ");
    await page.clock.fastForward(10_000);
    await page.reload();
    await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);

    // 2. Highlight-only -> triggers ResumeDraftDialog on reload
    await dragSelectParagraphSlice(page, 0, 0, 0, 18);
    await page.getByTestId("highlight-apply-yellow").click();
    await page.reload();
    await expect(page.getByTestId("resume-draft-dialog")).toBeVisible();
    await page.getByTestId("resume-draft-restart").click();
    await expect(page.getByTestId("resume-draft-dialog")).toBeHidden();
    await expect(page.locator("mark[data-highlight-id]")).toHaveCount(0);

    // 3. Create meaningful draft across passages + highlight + flag + timer advance
    await page.getByTestId("choice-1-TRUE").click();
    await page.getByTestId("flag-question-3").click();
    await dragSelectParagraphSlice(page, 0, 0, 0, 18);
    await page.getByTestId("highlight-apply-yellow").click();
    await page.getByTestId("passage-tab-2").click();
    await page.getByTestId("question-select-14").selectOption("ii");
    await page.clock.fastForward(90_000); // 58:30 left

    await page.reload();
    const resumeDialog = page.getByTestId("resume-draft-dialog");
    await expect(resumeDialog).toBeVisible();

    // Rigid dialog: Escape & outside click do NOT dismiss; timer stays paused
    await page.keyboard.press("Escape");
    await expect(resumeDialog).toBeVisible();
    await page.mouse.click(10, 10);
    await expect(resumeDialog).toBeVisible();

    const timerBeforePauseWait = await page
      .getByTestId("exam-timer-display")
      .innerText();
    await page.clock.fastForward(30_000);
    await expect(resumeDialog).toBeVisible();
    await expect(page.getByTestId("exam-timer-display")).toHaveText(
      timerBeforePauseWait,
    );

    // Continue draft -> restores Passage 2, Q14="ii", Passage 1 Q1="TRUE", Q3 flagged, highlight, and timer resumes
    await page.getByTestId("resume-draft-continue").click();
    await expect(resumeDialog).toBeHidden();
    await expect(page.getByTestId("question-select-14")).toHaveValue("ii");
    await expect(page.getByTestId("palette-question-1")).toHaveAttribute(
      "data-answered",
      "true",
    );
    await expect(page.getByTestId("palette-question-3")).toHaveAttribute(
      "data-flagged",
      "true",
    );

    // Add new highlight after resume to confirm no ID collision
    await dragSelectParagraphSlice(page, 0, 0, 0, 15);
    await page.getByTestId("highlight-apply-mint").click();
    await expect(page.locator("mark[data-highlight-id]")).toHaveCount(1);

    await page.getByTestId("passage-tab-1").click();
    await expect(page.locator("mark[data-highlight-id]")).toHaveCount(1);
    await expect(page.getByTestId("choice-1-TRUE")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Scope isolation: ?passage=2 does NOT see Full Test draft
    await page.goto("/practice/academic-full-test-01?passage=2");
    await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);
    await expect(page.getByTestId("question-select-14")).toHaveValue("");

    // Return to Full Test -> Restart wipes everything cleanly
    await page.goto("/practice/academic-full-test-01");
    await expect(resumeDialog).toBeVisible();
    await page.getByTestId("resume-draft-restart").click();
    await expect(page.getByTestId("palette-answered-summary")).toHaveText(
      "Đã làm 0/40 câu",
    );
    await expect(page.getByTestId("exam-timer-display")).toHaveText("60:00");

    // Corrupt JSON payload in localStorage recovers safely with 0 console/page errors
    await page.evaluate(() => {
      window.localStorage.setItem(
        "ielts-studio-exam-draft-v1:academic-full-test-01:full",
        "{broken-json-payload",
      );
    });
    await page.reload();
    await expect(page.getByTestId("exam-workspace")).toBeVisible();
    await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);

    await page.evaluate(() => window.localStorage.clear());
    telemetry.assertHealthy();
  });

  test("TC-07: Manual submit flow, draft cleanup, single POST /api/attempts, and 00:00 auto-submit to /result/[attemptId]", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      let attemptPostCount = 0;
      page.on("request", (req) => {
        if (
          req.method() === "POST" &&
          req.url().endsWith("/api/attempts")
        ) {
          attemptPostCount += 1;
        }
      });

      await page.clock.install();
      await page.goto("/practice/ancient-obsidian-maritime-networks");

      // Answer 5 questions (Q1..Q5 correct) & flag 2
      await page.getByTestId("choice-1-C").click();
      await page.getByTestId("choice-2-B").click();
      await page.getByTestId("choice-3-F").click();
      await page.getByTestId("choice-4-A").click();
      await page.getByTestId("choice-5-E").click();
      await page.getByTestId("flag-question-1").click();
      await page.getByTestId("flag-question-6").click();
      await page.clock.fastForward(60_000); // 19:00 left

      await page.getByTestId("submit-exam-btn").click();
      await expect(page.getByTestId("submit-confirm-dialog")).toBeVisible();
      await expect(page.getByTestId("submit-summary-answered")).toHaveText(
        "5/13 câu",
      );
      await expect(page.getByTestId("submit-summary-unanswered")).toHaveText(
        "8 câu",
      );
      await expect(page.getByTestId("submit-summary-flagged")).toHaveText(
        "2 câu",
      );

      // Cancel -> answer Q6 (B = correct) -> proceed -> POST /api/attempts (201) -> /result/[attemptId]
      await page.getByTestId("submit-confirm-cancel").click();
      await page.getByTestId("question-select-6").selectOption("B");
      await page.getByTestId("submit-exam-btn").click();
      await page.getByTestId("submit-confirm-proceed").click();

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });
      expect(attemptPostCount).toBe(1);
      await expect(page.getByTestId("result-manual-notice")).toBeVisible();
      await expect(page.getByTestId("result-raw-score")).toHaveText("6/13");
      await expect(page.getByText("6 Đúng", { exact: true })).toBeVisible();
      await expect(page.getByText("0 Sai", { exact: true })).toBeVisible();
      await expect(page.getByText("7 Bỏ trống", { exact: true })).toBeVisible();
      await expect(page.getByTestId("result-time-spent")).toHaveText("01:00");

      // Retry -> localStorage draft was cleared so NO ResumeDraftDialog & clean 20:00
      await page.getByTestId("result-retry-link").click();
      await expect(page).toHaveURL(
        /\/practice\/ancient-obsidian-maritime-networks$/,
      );
      await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);
      await expect(page.getByTestId("exam-timer-display")).toHaveText("20:00");
      await expect(page.getByTestId("slot-input-10")).toBeEnabled();
      await expect(page.getByTestId("slot-input-10")).toHaveValue("");

      // Expired 00:00 auto-submit flow
      await page.getByTestId("choice-1-C").click();
      await page.getByTestId("slot-input-10").fill("neutron activation");
      await page.clock.fastForward(1_205_000);

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });
      expect(attemptPostCount).toBe(2);
      await expect(page.getByTestId("result-expired-notice")).toBeVisible();
      await expect(page.getByTestId("result-raw-score")).toHaveText("2/13");
      await expect(page.getByTestId("result-time-spent")).toHaveText("20:00");

      // Retry again -> clean unlocked 20:00 session (no leftover draft)
      await page.getByTestId("result-retry-link").click();
      await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);
      await expect(page.getByTestId("exam-timer-display")).toHaveText("20:00");
      await expect(page.getByTestId("slot-input-10")).toBeEnabled();
      await expect(page.getByTestId("slot-input-10")).toHaveValue("");

      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-08: Desktop & Mobile overflow check, 3-theme WCAG AA contrast audit, and Zero Answer Leakage", async ({
    page,
    request,
  }) => {
    const telemetry = attachTelemetry(page);

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/practice/academic-full-test-01");

      // Trigger word limit warning + answered state
      if (vp.width < 1024) {
        await page.getByTestId("mobile-tab-questions").click();
      }
      await page.getByTestId("choice-1-TRUE").click();
      await page.getByTestId("slot-input-7").fill("very luminous bacteria");
      await page.getByTestId("palette-question-36").click();
      await page.getByTestId("slot-select-36").selectOption("F");

      for (const themeKey of ["light", "warm", "dark"] as const) {
        await page.getByTestId(`exam-theme-${themeKey}`).click();
        await assertNoHorizontalOverflow(page);
      }

      // Check submit confirm modal layout without overflow
      await page.getByTestId("submit-exam-btn").click();
      await expect(page.getByTestId("submit-confirm-dialog")).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await page.getByTestId("submit-confirm-cancel").click();

      await page.evaluate(() => window.localStorage.clear());
    }

    // Browser contrast audit on dark theme
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/practice/academic-full-test-01");
    await page.getByTestId("exam-theme-dark").click();
    await page.getByTestId("choice-1-TRUE").click();
    await page.getByTestId("slot-input-7").fill("very luminous bacteria");

    const contrasts = await page.evaluate(() => {
      function parseRgb(rgbStr: string): [number, number, number] {
        const m = rgbStr.match(/\d+/g);
        if (!m || m.length < 3) return [0, 0, 0];
        return [Number(m[0]), Number(m[1]), Number(m[2])];
      }
      function lum([r, g, b]: [number, number, number]): number {
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      }
      function ratio(a: string, b: string): number {
        const l1 = lum(parseRgb(a));
        const l2 = lum(parseRgb(b));
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }

      const paletteBtn = document.querySelector(
        '[data-testid="palette-question-1"]',
      )!;
      const warnEl = document.querySelector(
        '[data-testid="word-limit-warning-7"]',
      )!;
      const inputEl = document.querySelector(
        '[data-testid="slot-input-7"]',
      )!;

      const pStyle = getComputedStyle(paletteBtn);
      const wStyle = getComputedStyle(warnEl);
      const iStyle = getComputedStyle(inputEl);

      return {
        paletteAnswered: ratio(pStyle.color, pStyle.backgroundColor),
        wordWarning: ratio(wStyle.color, wStyle.backgroundColor),
        input: ratio(iStyle.color, iStyle.backgroundColor),
      };
    });

    expect(contrasts.paletteAnswered).toBeGreaterThanOrEqual(4.5);
    expect(contrasts.wordWarning).toBeGreaterThanOrEqual(4.5);
    expect(contrasts.input).toBeGreaterThanOrEqual(4.5);

    // Zero Answer Leakage across HTML/RSC + DOM + localStorage
    const res = await request.get("/practice/academic-full-test-01");
    const html = await res.text();
    const domAndStorage = await page.evaluate(() => ({
      html: document.documentElement.innerHTML,
      storage: JSON.stringify(window.localStorage),
    }));

    for (const payload of [html, domAndStorage.html, domAndStorage.storage]) {
      expect(payload).not.toContain("acceptedAnswers");
      expect(payload).not.toContain('"explanation"');
      expect(payload).not.toContain("evidenceQuote");
      expect(payload).not.toContain("evidenceParagraphLabel");
    }

    await page.evaluate(() => window.localStorage.clear());
    telemetry.assertHealthy();
  });
});

