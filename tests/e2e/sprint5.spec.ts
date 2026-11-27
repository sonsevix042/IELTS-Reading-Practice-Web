import { expect, test, type Locator, type Page } from "@playwright/test";
import { clearTestDbAttempts } from "./helpers/test-db";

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

async function expectElementInScrollContainerViewport(
  container: Locator,
  target: Locator,
) {
  await expect(async () => {
    const boxes = await Promise.all([
      container.boundingBox(),
      target.boundingBox(),
    ]);
    const cBox = boxes[0];
    const tBox = boxes[1];
    expect(cBox).not.toBeNull();
    expect(tBox).not.toBeNull();
    if (!cBox || !tBox) return;
    expect(tBox.y).toBeGreaterThanOrEqual(cBox.y - 4);
    expect(tBox.y + tBox.height).toBeLessThanOrEqual(cBox.y + cBox.height + 4);
  }).toPass({ timeout: 5000 });
}

async function selectSubstringInParagraph(
  page: Page,
  paragraphIndex: number,
  substring: string,
) {
  const result = await page.evaluate(
    ({ pIdx, phrase }) => {
      const pEl = document.querySelector(
        `[data-paragraph-index="${pIdx}"]`,
      ) as HTMLElement | null;
      if (!pEl) return { ok: false, reason: "missing paragraph" };
      const walker = document.createTreeWalker(pEl, NodeFilter.SHOW_TEXT);
      const nodes: Array<{ node: Text; start: number; end: number }> = [];
      let fullText = "";
      let current: Node | null;
      while ((current = walker.nextNode()) !== null) {
        const textNode = current as Text;
        const val = textNode.nodeValue ?? "";
        nodes.push({
          node: textNode,
          start: fullText.length,
          end: fullText.length + val.length,
        });
        fullText += val;
      }

      const startIdx = fullText.indexOf(phrase);
      if (startIdx === -1) {
        return { ok: false, reason: `phrase not found: ${phrase}` };
      }
      const endIdx = startIdx + phrase.length;

      const startEntry = nodes.find(
        (n) => startIdx >= n.start && startIdx < n.end,
      );
      const endEntry = nodes.find((n) => endIdx > n.start && endIdx <= n.end);
      if (!startEntry || !endEntry) {
        return { ok: false, reason: "range boundary failed" };
      }

      const range = document.createRange();
      range.setStart(startEntry.node, startIdx - startEntry.start);
      range.setEnd(endEntry.node, endIdx - endEntry.start);

      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      pEl.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      return { ok: true, fullText };
    },
    { pIdx: paragraphIndex, phrase: substring },
  );

  expect(result.ok, result.reason).toBe(true);
  return result.fullText as string;
}

test.describe("Sprint 5 E2E Verification (TC-03 .. TC-09)", () => {
  test.beforeAll(() => {
    clearTestDbAttempts();
  });

  test.afterAll(() => {
    clearTestDbAttempts();
  });

  test("TC-03: Overview <-> 2-col Review mode switch, 100dvh viewport lock, independent scroll & forward evidence auto-scroll across 3 Passages", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      await page.goto("/practice/academic-full-test-01");
      await page.getByTestId("choice-1-TRUE").click();
      await page.getByTestId("passage-tab-2").click();
      await page.getByTestId("question-select-14").selectOption("ii");
      await page.getByTestId("submit-exam-btn").click();
      await page.getByTestId("submit-confirm-proceed").click();

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });

      // Default is Overview with footer visible
      await expect(page.getByTestId("result-tab-overview")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(page.locator("footer")).toBeVisible();

      // Click "Xem dẫn chứng" for Q27 (Passage 3) right inside Overview table
      await page.getByTestId("overview-view-evidence-27").click();

      await expect(page).toHaveURL(/\?view=review$/);
      await expect(page.getByTestId("result-tab-review")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(page.getByTestId("review-split-workspace")).toBeVisible();

      // 100dvh viewport lock: 1 <main>, no footer, document scrollHeight <= clientHeight
      const layoutAudit = await page.evaluate(() => ({
        mainCount: document.querySelectorAll("main").length,
        footerCount: document.querySelectorAll("footer").length,
        scrollHeight: document.documentElement.scrollHeight,
        clientHeight: document.documentElement.clientHeight,
      }));
      expect(layoutAudit.mainCount).toBe(1);
      expect(layoutAudit.footerCount).toBe(0);
      expect(layoutAudit.scrollHeight).toBeLessThanOrEqual(
        layoutAudit.clientHeight,
      );

      // Switched to Passage 3 and scrolled [Câu 27] into visible viewport
      await expect(page.getByTestId("review-passage-tab-3")).toHaveAttribute(
        "aria-current",
        "page",
      );
      const passageContainer = page.getByTestId(
        "review-passage-scroll-container",
      );
      const questionsContainer = page.getByTestId(
        "review-questions-scroll-container",
      );
      await expectElementInScrollContainerViewport(
        passageContainer,
        page.getByTestId("evidence-badge-27"),
      );
      await expect(page.getByTestId("evidence-badge-27")).toHaveAttribute(
        "data-evidence-active",
        "true",
      );

      // Verify independent column scrolling
      await questionsContainer.evaluate((el) => {
        el.scrollTop = 420;
      });
      await passageContainer.evaluate((el) => {
        el.scrollTop = 120;
      });
      const scrollSnapshot = await Promise.all([
        questionsContainer.evaluate((el) => el.scrollTop),
        passageContainer.evaluate((el) => el.scrollTop),
      ]);
      expect(scrollSnapshot[0]).toBeGreaterThanOrEqual(300);
      expect(scrollSnapshot[1]).toBeGreaterThanOrEqual(80);

      // Forward auto-scroll inside Review pane: Q14 (Passage 2) -> Q1 (Passage 1)
      await page.getByTestId("review-view-evidence-14").click();
      await expect(page.getByTestId("review-passage-tab-2")).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expectElementInScrollContainerViewport(
        passageContainer,
        page.getByTestId("evidence-badge-14"),
      );

      await page.getByTestId("review-view-evidence-1").click();
      await expect(page.getByTestId("review-passage-tab-1")).toHaveAttribute(
        "aria-current",
        "page",
      );
      await expectElementInScrollContainerViewport(
        passageContainer,
        page.getByTestId("evidence-badge-1"),
      );

      // Return to Overview -> footer restored & ?view=review removed
      await page.getByTestId("result-tab-overview").click();
      await expect(page).not.toHaveURL(/\?view=review/);
      await expect(page.locator("footer")).toBeVisible();

      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-04: Preserves personal highlights overlaid with evidence spans, zero character loss, valid HTML, and resizable split", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      await page.goto("/practice/ancient-obsidian-maritime-networks");

      // Highlight across start boundary of Q1 evidence in Paragraph C (index 2)
      const originalParaCText = await selectSubstringInParagraph(
        page,
        2,
        "kilometres wide. Crucially, these crossings took place",
      );
      await expect(page.getByTestId("highlight-popover")).toBeVisible();
      await page.getByTestId("highlight-apply-yellow").click();

      // Highlight inside middle of Q1 evidence
      await selectSubstringInParagraph(page, 2, "millennia before the advent");
      await expect(page.getByTestId("highlight-popover")).toBeVisible();
      await page.getByTestId("highlight-apply-mint").click();

      await page.getByTestId("choice-1-C").click();
      await page.getByTestId("submit-exam-btn").click();
      await page.getByTestId("submit-confirm-proceed").click();

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });

      await page.getByTestId("overview-view-evidence-1").click();
      await expect(page.getByTestId("review-split-workspace")).toBeVisible();

      // Verify segment reconstruction excluding [data-evidence-badge] matches 100% original text
      const reconstructedParaC = await page.evaluate(() => {
        const p = document.querySelector(
          '[data-review-paragraph-index="2"]',
        );
        if (!p) return "";
        const segs = Array.from(
          p.querySelectorAll('[data-passage-segment="true"]'),
        );
        return segs.map((el) => el.textContent ?? "").join("");
      });
      expect(reconstructedParaC).toBe(originalParaCText);

      // Personal highlights preserved alongside Q1 evidence badge
      await expect(
        page.locator('[data-review-paragraph-index="2"] [data-highlight-color="yellow"]'),
      ).toHaveCount(2); // split at boundary of Q1 evidence quote!
      await expect(
        page.locator('[data-review-paragraph-index="2"] [data-highlight-color="mint"]'),
      ).toHaveCount(1);
      await expect(page.getByTestId("evidence-badge-1")).toBeVisible();

      // Valid HTML check: no nested button inside button or mark, no mark inside button
      const invalidNesting = await page.evaluate(() => ({
        btnInBtn: document.querySelectorAll("button button").length,
        btnInMark: document.querySelectorAll("mark button").length,
        markInBtn: document.querySelectorAll("button mark").length,
      }));
      expect(invalidNesting).toEqual({
        btnInBtn: 0,
        btnInMark: 0,
        markInBtn: 0,
      });

      // Resizable split drag
      const leftPanelBefore = await page
        .getByTestId("review-passage-scroll-container")
        .boundingBox();
      const resizerBox = await page.getByTestId("review-resizer").boundingBox();
      expect(leftPanelBefore).not.toBeNull();
      expect(resizerBox).not.toBeNull();
      if (leftPanelBefore && resizerBox) {
        const startX = resizerBox.x + resizerBox.width / 2;
        const startY = resizerBox.y + resizerBox.height / 2;
        await page.mouse.move(startX, startY);
        await page.mouse.down();
        await page.mouse.move(startX + 160, startY, { steps: 10 });
        await page.mouse.up();

        const leftPanelAfter = await page
          .getByTestId("review-passage-scroll-container")
          .boundingBox();
        expect(leftPanelAfter?.width ?? 0).toBeGreaterThan(
          leftPanelBefore.width + 80,
        );
      }

      await assertNoHorizontalOverflow(page);
      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-05: Review filters, empty state reset, option KEY — text resolution, and reverse auto-scroll resetting active filter", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      // Create attempt on Obsidian: Q1 CORRECT, Q2 INCORRECT + Flagged, Q11 Flagged
      const obsidianRes = await request.post("/api/attempts", {
        data: {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 200,
          answers: { "1": "C", "2": "A" },
          flaggedQuestions: [2, 11],
        },
      });
      expect(obsidianRes.status()).toBe(201);
      const obsidianJson = (await obsidianRes.json()) as { attemptId: string };

      await page.goto(`/result/${obsidianJson.attemptId}`);
      await page.getByTestId("result-tab-review").click();

      // Check all 4 filters
      await expect(
        page.locator('[data-testid^="review-question-card-"]'),
      ).toHaveCount(13);

      await page.getByTestId("review-filter-unanswered").click();
      await expect(
        page.locator('[data-testid^="review-question-card-"]'),
      ).toHaveCount(11);

      await page.getByTestId("review-filter-flagged").click();
      await expect(
        page.locator('[data-testid^="review-question-card-"]'),
      ).toHaveCount(2);

      // Filter to ONLY INCORRECT -> Q1 (CORRECT) is hidden!
      await page.getByTestId("review-filter-incorrect").click();
      await expect(
        page.locator('[data-testid^="review-question-card-"]'),
      ).toHaveCount(1);
      await expect(page.getByTestId("review-question-card-1")).toHaveCount(0);

      // Reverse auto-scroll: click [Câu 1] badge on the left Passage pane
      await page.getByTestId("evidence-badge-1").click();

      // Filter automatically resets to ALL and scrolls #review-question-1 into view
      await expect(page.getByTestId("review-filter-all")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(page.getByTestId("review-question-card-1")).toBeVisible();
      await expect(page.getByTestId("review-explanation-1")).toContainText(
        "Đoạn C",
      );
      await expectElementInScrollContainerViewport(
        page.getByTestId("review-questions-scroll-container"),
        page.getByTestId("review-question-card-1"),
      );

      // Verify empty state + reset on ?passage=2 (0 flagged, 0 incorrect) + KEY — text + MCQ_MULTI groupAcceptedAnswers
      const p2Res = await request.post("/api/attempts", {
        data: {
          testSlug: "academic-full-test-01",
          mode: "SINGLE_PASSAGE",
          passageNumber: 2,
          submitReason: "manual",
          timeSpentSeconds: 300,
          answers: { "14": "ii", "23": "C", "24": "A" },
          flaggedQuestions: [],
        },
      });
      expect(p2Res.status()).toBe(201);
      const p2Json = (await p2Res.json()) as { attemptId: string };

      await page.goto(`/result/${p2Json.attemptId}?view=review`);

      await page.getByTestId("review-filter-flagged").click();
      await expect(page.getByTestId("review-filter-empty")).toBeVisible();
      await page.getByTestId("review-filter-reset-all").click();
      await expect(page.getByTestId("review-filter-all")).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      await expect(
        page.getByTestId("review-accepted-answers-14"),
      ).toContainText(
        "ii — Why sealing urban ground worsens both floods and water scarcity",
      );
      await expect(
        page.getByTestId("review-accepted-answers-23"),
      ).toContainText("Nhóm chọn nhiều đáp án");
      await expect(
        page.getByTestId("review-accepted-answers-23"),
      ).toContainText("A —");
      await expect(
        page.getByTestId("review-accepted-answers-23"),
      ).toContainText("C —");

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-06: ?passage=2 isolation, shared-quote distinct badges (Q25/Q26), and F5 persistence on ?view=review", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      const res = await request.post("/api/attempts", {
        data: {
          testSlug: "academic-full-test-01",
          mode: "SINGLE_PASSAGE",
          passageNumber: 2,
          submitReason: "manual",
          timeSpentSeconds: 450,
          answers: { "14": "ii", "25": "reservoirs" },
          flaggedQuestions: [25],
          highlights: [
            {
              id: "hl-p2-test",
              passageNumber: 2,
              paragraphIndex: 0,
              startOffset: 0,
              endOffset: 30,
              color: "yellow",
            },
          ],
        },
      });
      expect(res.status()).toBe(201);
      const { attemptId } = (await res.json()) as { attemptId: string };

      await page.goto(`/result/${attemptId}?view=review`);

      // Isolated strictly to Passage 2 (Q14..26)
      await expect(page.getByTestId("review-passage-tab-1")).toHaveCount(0);
      await expect(page.getByTestId("review-passage-tab-3")).toHaveCount(0);
      await expect(
        page.locator('[data-testid^="review-question-card-"]'),
      ).toHaveCount(13);
      await expect(page.getByTestId("review-question-card-14")).toBeVisible();
      await expect(page.getByTestId("review-question-card-26")).toBeVisible();

      // Shared evidence quote (Q25 & Q26) renders distinct non-nested badges
      await expect(page.getByTestId("evidence-badge-25")).toHaveCount(1);
      await expect(page.getByTestId("evidence-badge-26")).toHaveCount(1);

      await page.getByTestId("evidence-badge-26").click();
      await expectElementInScrollContainerViewport(
        page.getByTestId("review-questions-scroll-container"),
        page.getByTestId("review-question-card-26"),
      );

      await page.getByTestId("evidence-badge-25").click();
      await expectElementInScrollContainerViewport(
        page.getByTestId("review-questions-scroll-container"),
        page.getByTestId("review-question-card-25"),
      );

      // F5 reload persistence on ?view=review
      await page.reload();
      await expect(page.getByTestId("result-tab-review")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(page.getByTestId("review-split-workspace")).toBeVisible();
      await expect(
        page.locator('[data-highlight-id="hl-p2-test"]'),
      ).toBeVisible();
      await expect(page.getByTestId("review-explanation-25")).toBeVisible();

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-07: Mobile 390x844 tabs, manual scroll preservation, 0px overflow & bi-directional evidence auto-scroll", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const telemetry = attachTelemetry(page);

    try {
      const res = await request.post("/api/attempts", {
        data: {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 360,
          answers: { "1": "C", "13": "edge damage" },
          flaggedQuestions: [13],
        },
      });
      expect(res.status()).toBe(201);
      const { attemptId } = (await res.json()) as { attemptId: string };

      await page.goto(`/result/${attemptId}`);

      // Overview mobile check: button visible, 0px overflow
      await expect(page.getByTestId("overview-view-evidence-1")).toBeVisible();
      await assertNoHorizontalOverflow(page);

      // Enter Review mode
      await page.getByTestId("result-tab-review").click();
      await expect(page.getByTestId("review-mobile-tab-passage")).toBeVisible();
      await expect(
        page.getByTestId("review-mobile-tab-questions"),
      ).toBeVisible();

      const docAudit = await page.evaluate(() => ({
        scrollHeight: document.documentElement.scrollHeight,
        clientHeight: document.documentElement.clientHeight,
      }));
      expect(docAudit.scrollHeight).toBeLessThanOrEqual(docAudit.clientHeight);
      await assertNoHorizontalOverflow(page);

      // Manual scroll preservation across mobile tabs
      await page.getByTestId("review-mobile-tab-questions").click();
      await assertNoHorizontalOverflow(page);
      const qScroller = page.getByTestId("review-questions-scroll-container");
      await qScroller.evaluate((el) => {
        el.scrollTop = 640;
      });
      const savedQTop = await qScroller.evaluate((el) => el.scrollTop);
      expect(savedQTop).toBeGreaterThanOrEqual(500);

      await page.getByTestId("review-mobile-tab-passage").click();
      const pScroller = page.getByTestId("review-passage-scroll-container");
      await pScroller.evaluate((el) => {
        el.scrollTop = 320;
      });

      await page.getByTestId("review-mobile-tab-questions").click();
      const restoredQTop = await qScroller.evaluate((el) => el.scrollTop);
      expect(Math.abs(restoredQTop - savedQTop)).toBeLessThanOrEqual(5);

      // Forward auto-scroll on Mobile: click "Xem dẫn chứng" Q13 -> auto-switches to "Bài đọc" tab & scrolls [Câu 13]
      await page.getByTestId("review-view-evidence-13").click();
      await expect(
        page.getByTestId("review-mobile-tab-passage"),
      ).toHaveAttribute("aria-selected", "true");
      await expectElementInScrollContainerViewport(
        pScroller,
        page.getByTestId("evidence-badge-13"),
      );
      await assertNoHorizontalOverflow(page);

      // Reverse auto-scroll on Mobile: click [Câu 3] badge on Passage -> auto-switches to "Câu hỏi" tab & scrolls #review-question-3
      await page.getByTestId("evidence-badge-3").click();
      await expect(
        page.getByTestId("review-mobile-tab-questions"),
      ).toHaveAttribute("aria-selected", "true");
      await expectElementInScrollContainerViewport(
        qScroller,
        page.getByTestId("review-question-card-3"),
      );
      await assertNoHorizontalOverflow(page);

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-08: 3 themes (light/warm/dark), font sizes (S..XL), scroll preservation on style change & unique DOM testids", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      const res = await request.post("/api/attempts", {
        data: {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 150,
          answers: { "1": "C" },
        },
      });
      expect(res.status()).toBe(201);
      const { attemptId } = (await res.json()) as { attemptId: string };

      await page.goto(`/result/${attemptId}?view=review`);
      await expect(
        page.locator('[data-studio-layout="full-viewport"]'),
      ).toBeVisible();

      const pScroller = page.getByTestId("review-passage-scroll-container");
      await pScroller.evaluate((el) => {
        el.scrollTop = 260;
      });
      const initialScroll = await pScroller.evaluate((el) => el.scrollTop);
      expect(initialScroll).toBeGreaterThanOrEqual(200);

      // Font size S -> XL increases font-size & preserves scroll
      await page.getByTestId("review-font-size-S").click();
      const sSize = await page
        .locator('[data-review-paragraph-index="0"]')
        .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));

      await page.getByTestId("review-font-size-XL").click();
      const xlSize = await page
        .locator('[data-review-paragraph-index="0"]')
        .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
      expect(xlSize).toBeGreaterThan(sSize);

      // Themes warm & dark update data-review-theme & preserve scroll
      await page.getByTestId("review-theme-warm").click();
      await expect(page.getByTestId("review-split-workspace")).toHaveAttribute(
        "data-review-theme",
        "warm",
      );

      await page.getByTestId("review-theme-dark").click();
      await expect(page.getByTestId("review-split-workspace")).toHaveAttribute(
        "data-review-theme",
        "dark",
      );

      const scrollAfterStyleChanges = await pScroller.evaluate(
        (el) => el.scrollTop,
      );
      expect(scrollAfterStyleChanges).toBeGreaterThanOrEqual(200);

      // Unique testids across mode transitions
      await expect(page.getByTestId("result-tab-overview")).toHaveCount(1);
      await expect(page.getByTestId("result-tab-review")).toHaveCount(1);
      await page.getByTestId("result-tab-overview").click();
      await expect(page.getByTestId("result-tab-overview")).toHaveCount(1);
      await expect(page.getByTestId("result-status-badge-1")).toHaveCount(1);
      await page.getByTestId("result-tab-review").click();
      await expect(page.getByTestId("review-question-card-1")).toHaveCount(1);

      // Reload preserves dark theme & XL font size from localStorage
      await page.reload();
      await expect(page.getByTestId("review-split-workspace")).toHaveAttribute(
        "data-review-theme",
        "dark",
      );
      await expect(page.getByTestId("review-split-workspace")).toHaveAttribute(
        "data-review-font-size",
        "XL",
      );

      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-09: Security & Zero Answer Leakage stays intact after completed attempts", async ({
    page,
    request,
  }) => {
    const telemetry = attachTelemetry(page);

    try {
      const postRes = await request.post("/api/attempts", {
        data: {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 300,
          answers: { "1": "TRUE" },
        },
      });
      expect(postRes.status()).toBe(201);

      const practiceRes = await request.get("/practice/academic-full-test-01");
      expect(practiceRes.status()).toBe(200);
      const practiceHtml = await practiceRes.text();

      const listRes = await request.get("/api/tests");
      expect(listRes.status()).toBe(200);
      const listText = await listRes.text();

      const detailRes = await request.get("/api/tests/academic-full-test-01");
      expect(detailRes.status()).toBe(200);
      const detailText = await detailRes.text();

      for (const payload of [practiceHtml, listText, detailText]) {
        expect(payload).not.toContain("acceptedAnswers");
        expect(payload).not.toContain('"explanation"');
        expect(payload).not.toContain("evidenceQuote");
        expect(payload).not.toContain("evidenceParagraphLabel");
      }

      // Also verify practice page opens clean without leaked DOM markers
      await page.goto("/practice/academic-full-test-01");
      await expect(page.getByTestId("exam-workspace")).toBeVisible();
      await expect(page.locator('[data-testid^="evidence-badge-"]')).toHaveCount(
        0,
      );

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });
});
