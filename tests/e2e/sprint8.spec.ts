import { expect, test, type Locator, type Page } from "@playwright/test";
import { clearTestDbAttempts } from "./helpers/test-db";

interface StudyCatalogResponse {
  tests: Array<{
    id: string;
    slug: string;
    title: string;
    passages: Array<{
      id: string;
      passageNumber: number;
      title: string;
      totalParagraphCount: number;
      totalQuestions: number;
      groups: Array<{
        id: string;
        questionType: string;
        startQuestion: number;
        endQuestion: number;
        questionCount: number;
        totalParagraphCount: number;
        relevantParagraphCount: number;
      }>;
    }>;
  }>;
  stats: {
    totalTests: number;
    totalPassages: number;
    totalGroups: number;
  };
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

async function expectElementInScrollContainerViewport(
  container: Locator,
  target: Locator,
) {
  await expect(async () => {
    const [cBox, tBox] = await Promise.all([
      container.boundingBox(),
      target.boundingBox(),
    ]);
    expect(cBox).not.toBeNull();
    expect(tBox).not.toBeNull();
    if (!cBox || !tBox) return;
    expect(tBox.y).toBeGreaterThanOrEqual(cBox.y - 6);
    expect(tBox.y + tBox.height).toBeLessThanOrEqual(cBox.y + cBox.height + 6);
  }).toPass({ timeout: 5000 });
}

async function selectSubstringInDisplayParagraph(
  page: Page,
  displayParagraphIndex: number,
  phrase: string,
) {
  const result = await page.evaluate(
    ({ pIdx, text }) => {
      const pEl = document.querySelector(
        `p[data-paragraph-text="true"][data-paragraph-index="${pIdx}"]`,
      ) as HTMLElement | null;
      if (!pEl) return { ok: false, reason: `missing paragraph ${pIdx}` };

      const walker = document.createTreeWalker(pEl, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (parent?.closest('[data-skip-selection-offset="true"]')) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });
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

      const startIdx = fullText.indexOf(text);
      if (startIdx === -1) {
        return { ok: false, reason: `phrase not found: ${text}` };
      }
      const endIdx = startIdx + text.length;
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
    { pIdx: displayParagraphIndex, text: phrase },
  );

  expect(result.ok, result.reason).toBe(true);
  return result.fullText as string;
}

async function fetchCatalog(page: Page): Promise<StudyCatalogResponse> {
  const res = await page.request.get("/api/study/catalog");
  expect(res.status()).toBe(200);
  return (await res.json()) as StudyCatalogResponse;
}

test.describe("Sprint 8 E2E: Untimed Custom Study Mode & Targeted Paragraph Excerpts (TC-03 .. TC-08)", () => {
  test.beforeAll(() => {
    clearTestDbAttempts();
  });

  test.afterAll(() => {
    clearTestDbAttempts();
  });

  test("TC-03: navigates via StudioHeader & Home CTA to /study builder with independent tabs, multi-type filter, 12-unit cap & empty state", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);
    const catalog = await fetchCatalog(page);

    const cam19T1 = catalog.tests.find((t) => t.slug === "cambridge-19-test-1")!;
    const obsidian = catalog.tests.find(
      (t) => t.slug === "ancient-obsidian-maritime-networks",
    )!;
    const cam19P1 = cam19T1.passages[0];
    const cam19Tfng = cam19P1.groups[0];
    const obsidianP1 = obsidian.passages[0];

    // 1. From Home (/), check nav-study-link & home-study-cta
    await page.goto("/");
    await expect(page.getByTestId("nav-study-link")).toBeVisible();
    await expect(page.getByTestId("home-study-cta")).toBeVisible();
    await expect(page.getByTestId("nav-study-link")).toHaveAttribute(
      "href",
      "/study",
    );
    await expect(page.getByTestId("home-study-cta")).toHaveAttribute(
      "href",
      "/study",
    );

    // 2. Enter /study via header link
    await page.getByTestId("nav-study-link").click();
    await expect(page).toHaveURL(/\/study$/);
    await expect(page.getByTestId("nav-study-link")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByTestId("nav-library-link")).not.toHaveAttribute(
      "aria-current",
      "page",
    );
    await assertNoHorizontalOverflow(page);

    // 3. Tab 1: Multi-select QuestionType filter (TFNG + SUMMARY_WORD_BANK)
    await expect(page.getByTestId("study-tab-groups")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByTestId("study-type-filter-TFNG").click();
    await page.getByTestId("study-type-filter-SUMMARY_WORD_BANK").click();

    await expect(
      page.getByTestId(`study-group-excerpt-badge-${cam19Tfng.id}`),
    ).toContainText("Chỉ đọc 6/11 đoạn liên quan");

    // Quick select 3
    await page.getByTestId("study-quick-select-3").click();
    await expect(page.getByTestId("study-selected-count")).toContainText(
      "3/12",
    );

    // Select all filtered (reset to ALL first so > 12 groups exist -> capped at 12 + notice)
    await page.getByTestId("study-type-filter-ALL").click();
    await page.getByTestId("study-select-all-filtered").click();
    await expect(page.getByTestId("study-selected-count")).toContainText(
      "12/12",
    );
    await expect(page.getByTestId("study-limit-notice")).toBeVisible();

    // Clear selection -> start button disabled
    await page.getByTestId("study-clear-selection").click();
    await expect(page.getByTestId("study-selected-count")).toContainText(
      "0/12",
    );
    await expect(page.getByTestId("study-start-btn")).toBeDisabled();

    // Empty filter state + reset button
    await page
      .getByTestId("study-search-input")
      .fill("khong-co-nhom-nao-khop-xyz-999");
    await expect(page.getByTestId("study-filter-empty")).toBeVisible();
    await page.getByTestId("study-reset-filters-btn").click();
    await expect(
      page.getByTestId(`study-group-card-${cam19Tfng.id}`),
    ).toBeVisible();

    // Pick 1 group on Tab 1
    await page.getByTestId(`study-group-card-${cam19Tfng.id}`).click();
    await expect(page.getByTestId("study-selected-count")).toContainText(
      "1/12",
    );

    // 4. Switch to Tab 2 (Passages) -> selection is completely independent!
    await page.getByTestId("study-tab-passages").click();
    await expect(page.getByTestId("study-selected-count")).toContainText(
      "0/12",
    );
    await page.getByTestId(`study-passage-card-${cam19P1.id}`).click();
    await page.getByTestId(`study-passage-card-${obsidianP1.id}`).click();

    await expect(page.getByTestId("study-selected-count")).toContainText(
      "2/12",
    );
    await expect(page.getByTestId("study-selected-questions")).toContainText(
      "26 câu",
    );
    await expect(page.getByTestId("study-selection-bar")).toContainText(
      "Không giới hạn thời gian",
    );
    await expect(page.getByTestId("study-start-btn")).toHaveAttribute(
      "href",
      `/study/session?mode=passages&ids=${encodeURIComponent(cam19P1.id)},${encodeURIComponent(obsidianP1.id)}`,
    );

    // Switching back to Tab 1 preserves Tab 1's 1 selected group
    await page.getByTestId("study-tab-groups").click();
    await expect(page.getByTestId("study-selected-count")).toContainText(
      "1/12",
    );

    // Switch back to Tab 2 and navigate to session
    await page.getByTestId("study-tab-passages").click();
    await page.getByTestId("study-start-btn").click();
    await expect(page).toHaveURL(/\/study\/session\?mode=passages&ids=/);
    await expect(page.getByTestId("study-workspace")).toBeVisible();

    telemetry.assertHealthy();
  });

  test("TC-04: renders targeted paragraph excerpts per group with omitted markers, unit switching, palette jumps & resizer", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);
    const catalog = await fetchCatalog(page);

    const cam19P1 = catalog.tests.find((t) => t.slug === "cambridge-19-test-1")!
      .passages[0];
    const obsidianP1 = catalog.tests.find(
      (t) => t.slug === "ancient-obsidian-maritime-networks",
    )!.passages[0];

    const u1Group = cam19P1.groups[0]; // TFNG: 6/11 paragraphs
    const u2Group = cam19P1.groups[1]; // FILL_BLANK: 5/11 paragraphs
    const u3Group = obsidianP1.groups[0]; // MATCHING_INFORMATION: 5/6 paragraphs

    await page.goto(
      `/study/session?mode=groups&ids=${u1Group.id},${u2Group.id},${u3Group.id}`,
    );
    await expect(page.getByTestId("study-workspace")).toBeVisible();

    // Landmarks & viewport lock
    const layoutInfo = await page.evaluate(() => ({
      headers: document.querySelectorAll("header").length,
      mains: document.querySelectorAll("main").length,
      footers: document.querySelectorAll("footer").length,
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
    }));
    expect(layoutInfo.headers).toBe(1);
    expect(layoutInfo.mains).toBe(1);
    expect(layoutInfo.footers).toBe(1);
    expect(layoutInfo.scrollHeight).toBeLessThanOrEqual(layoutInfo.clientHeight);
    await assertNoHorizontalOverflow(page);

    // Unit 1: strictly 6 excerpt paragraphs with display indices 0..5 & omitted indicators
    await expect(page.getByTestId("study-excerpt-badge")).toContainText(
      "6/11 đoạn liên quan",
    );
    const u1Paras = page.locator('p[data-paragraph-text="true"]');
    await expect(u1Paras).toHaveCount(6);
    const u1Indices = await u1Paras.evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-paragraph-index")),
    );
    expect(u1Indices).toEqual(["0", "1", "2", "3", "4", "5"]);

    await expect(page.getByTestId("excerpt-omitted-before-4")).toContainText(
      "••• Đã lược bỏ 1 đoạn không liên quan •••",
    );
    await expect(page.getByTestId("excerpt-omitted-before-8")).toContainText(
      "••• Đã lược bỏ 2 đoạn không liên quan •••",
    );
    await expect(page.getByTestId("excerpt-omitted-after")).toContainText(
      "••• Đã lược bỏ 2 đoạn không liên quan •••",
    );

    // Unit 2: switch tab -> 5 excerpt paragraphs (0..4) & Questions 8–13
    await page.getByTestId("study-unit-tab-1").click();
    await expect(page.getByTestId("study-excerpt-badge")).toContainText(
      "5/11 đoạn liên quan",
    );
    await expect(page.locator('p[data-paragraph-text="true"]')).toHaveCount(5);
    await expect(page.getByTestId("excerpt-omitted-before-2")).toContainText(
      "••• Đã lược bỏ 2 đoạn không liên quan •••",
    );
    await expect(
      page.getByTestId("study-questions-scroll-container"),
    ).toContainText("Questions 8–13");

    // Unit 3: jump via StudyPalette -> Obsidian Matching Information (5/6 paragraphs, omitting D)
    await page.getByTestId("study-palette-2-q-1").click();
    await expect(page.getByTestId("study-excerpt-badge")).toContainText(
      "5/6 đoạn liên quan",
    );
    await expect(page.locator('p[data-paragraph-text="true"]')).toHaveCount(5);
    await expect(page.getByTestId("excerpt-omitted-before-4")).toContainText(
      "••• Đã lược bỏ 1 đoạn không liên quan •••",
    );

    // Drag study-resizer and verify width updates smoothly
    const passageContainer = page.getByTestId("study-passage-scroll-container");
    const resizer = page.getByTestId("study-resizer");
    const beforeBox = await passageContainer.boundingBox();
    const resizerBox = await resizer.boundingBox();
    expect(beforeBox).not.toBeNull();
    expect(resizerBox).not.toBeNull();

    await page.mouse.move(
      resizerBox!.x + resizerBox!.width / 2,
      resizerBox!.y + resizerBox!.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      resizerBox!.x + resizerBox!.width / 2 + 120,
      resizerBox!.y + resizerBox!.height / 2,
      { steps: 8 },
    );
    await page.mouse.up();

    const afterBox = await passageContainer.boundingBox();
    expect(afterBox!.width).toBeGreaterThan(beforeBox!.width + 40);

    telemetry.assertHealthy();
  });

  test("TC-05: supports multi-passage untimed count-up timer, isolated Q1 answers/highlights & per-unit input locking", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);
    const catalog = await fetchCatalog(page);

    const cam19P1 = catalog.tests.find((t) => t.slug === "cambridge-19-test-1")!
      .passages[0];
    const obsidianP1 = catalog.tests.find(
      (t) => t.slug === "ancient-obsidian-maritime-networks",
    )!.passages[0];

    await page.goto(
      `/study/session?mode=passages&ids=${cam19P1.id},${obsidianP1.id}`,
    );

    // 1. Untimed badge & count-up timer increasing
    await expect(page.getByTestId("study-mode-badge")).toContainText(
      "Không giới hạn thời gian",
    );
    const timerContainer = page.getByTestId("study-countup-timer");
    await expect(timerContainer).toHaveAttribute("data-timer-mode", "countup");

    const initialText = await page
      .getByTestId("study-countup-display")
      .innerText();
    expect(initialText).toMatch(/Đã luyện:\s*\d{2}:\d{2}/);

    await expect(async () => {
      const nextText = await page
        .getByTestId("study-countup-display")
        .innerText();
      const match = /(\d{2}):(\d{2})/.exec(nextText);
      expect(match).not.toBeNull();
      const totalSecs = Number(match![1]) * 60 + Number(match![2]);
      expect(totalSecs).toBeGreaterThanOrEqual(2);
    }).toPass({ timeout: 5000 });

    // Hide & show count-up timer
    await page.getByTestId("study-toggle-timer").click();
    await expect(page.getByTestId("study-countup-display")).toHaveText("Đã ẩn");
    await page.getByTestId("study-toggle-timer").click();
    await expect(page.getByTestId("study-countup-display")).toContainText(
      "Đã luyện:",
    );

    // 2. Unit 1 (cambridge-19-test-1 P1): Q1 = FALSE + yellow highlight
    await page.getByTestId("choice-1-FALSE").click();
    await selectSubstringInDisplayParagraph(page, 0, "British professional tennis player");
    await page.getByTestId("highlight-apply-yellow").click();
    await expect(
      page.locator('mark[data-highlight-color="yellow"]'),
    ).toHaveCount(1);

    // 3. Unit 2 (obsidian P1): Q1 is independent -> answer Q1 = C + rose highlight
    await page.getByTestId("study-unit-tab-1").click();
    await expect(page.getByTestId("choice-1-C")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.getByTestId("choice-1-C").click();
    await selectSubstringInDisplayParagraph(page, 0, "volcanic glass");
    await page.getByTestId("highlight-apply-rose").click();
    await expect(page.locator('mark[data-highlight-color="rose"]')).toHaveCount(
      1,
    );
    await expect(
      page.locator('mark[data-highlight-color="yellow"]'),
    ).toHaveCount(0);

    // 4. Switch back to Unit 1 -> Q1 still FALSE, yellow highlight still intact
    await page.getByTestId("study-unit-tab-0").click();
    await expect(page.getByTestId("choice-1-FALSE")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(
      page.locator('mark[data-highlight-color="yellow"]'),
    ).toHaveCount(1);
    await expect(page.locator('mark[data-highlight-color="rose"]')).toHaveCount(
      0,
    );

    // 5. Check Unit 1 -> locks Unit 1 inputs, while Unit 2 remains fully editable!
    await page.getByTestId("study-check-unit-btn").click();
    await expect(page.getByTestId("study-unit-score")).toContainText("1/13");
    await expect(page.getByTestId("choice-1-FALSE")).toBeDisabled();

    await page.getByTestId("study-unit-tab-1").click();
    await expect(page.getByTestId("choice-2-B")).toBeEnabled();
    await page.getByTestId("choice-2-B").click();
    await expect(page.getByTestId("choice-2-B")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByTestId("flag-question-2").click();
    await expect(page.getByTestId("flag-question-2")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    telemetry.assertHealthy();
  });

  test("TC-06: verifies F5 persistence, grading/explanations, overlapping highlight + 2-way evidence scroll, filter auto-reset & unit/session resets", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page, [500]);
    const catalog = await fetchCatalog(page);

    const cam19Tfng = catalog.tests.find(
      (t) => t.slug === "cambridge-19-test-1",
    )!.passages[0].groups[0];
    const obsidianMatch = catalog.tests.find(
      (t) => t.slug === "ancient-obsidian-maritime-networks",
    )!.passages[0].groups[0];

    await page.goto(
      `/study/session?mode=groups&ids=${cam19Tfng.id},${obsidianMatch.id}`,
    );

    // Highlight overlapping Q7 evidence on display index 5 (original paragraph 8)
    const originalPara5Text = await selectSubstringInDisplayParagraph(
      page,
      5,
      "serving power of US professional player Pete Sampras",
    );
    await page.getByTestId("highlight-apply-yellow").click();
    await expect(
      page.locator('mark[data-highlight-color="yellow"]'),
    ).toHaveCount(1);

    // Answer Q1 (correct FALSE), Q2 (incorrect TRUE + flagged), Q7 (correct TRUE)
    await page.getByTestId("choice-1-FALSE").click();
    await page.getByTestId("choice-2-TRUE").click();
    await page.getByTestId("flag-question-2").click();
    await page.getByTestId("choice-7-TRUE").click();

    // Wait >= 1s so elapsedSeconds > 0 before check + F5
    await page.waitForTimeout(1200);

    // Intentional 500 error on /api/study/grade -> shows study-grade-error & preserves user answers
    await page.route("**/api/study/grade", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: "Lỗi máy chủ tạm thời." }),
      });
    });
    await page.getByTestId("study-check-unit-btn").click();
    await expect(page.getByTestId("study-grade-error")).toBeVisible();
    await expect(page.getByTestId("choice-1-FALSE")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("choice-1-FALSE")).toBeEnabled();
    await page.unroute("**/api/study/grade");

    // Check Unit 1 directly (no blocking confirm dialog)
    await page.getByTestId("study-check-unit-btn").click();
    await expect(page.getByTestId("study-grade-error")).toHaveCount(0);
    await expect(page.getByTestId("study-unit-score")).toContainText("2/7");
    await expect(page.getByTestId("study-status-badge-1")).toHaveText("Đúng");
    await expect(page.getByTestId("study-status-badge-2")).toHaveText("Sai");
    await expect(page.getByTestId("study-explanation-7")).toBeVisible();
    await expect(page.getByTestId("study-view-evidence-7")).toBeVisible();

    // Post-check highlight AFTER [Câu 7] badge exists -> dom-selection guard prevents offset shift!
    await selectSubstringInDisplayParagraph(page, 5, "four to five lead weights");
    await page.getByTestId("highlight-apply-rose").click();
    await expect(
      page.locator('mark[data-highlight-color="rose"]'),
    ).toHaveText("four to five lead weights");
    // Delete the extra rose highlight so subsequent count checks stay clean
    await page.locator('mark[data-highlight-color="rose"]').click();
    await page.getByTestId("highlight-delete-single").click();
    await expect(
      page.locator('mark[data-highlight-color="rose"]'),
    ).toHaveCount(0);

    // F5 Reload -> silent auto-restore preserves answers, score, explanations, highlights & elapsed timer
    await page.reload();
    await expect(page.getByTestId("study-unit-score")).toContainText("2/7");
    await expect(page.getByTestId("study-explanation-7")).toBeVisible();
    await expect(
      page.locator('mark[data-highlight-color="yellow"]'),
    ).toHaveCount(1);
    const restoredTimerText = await page
      .getByTestId("study-countup-display")
      .innerText();
    expect(restoredTimerText).not.toBe("Đã luyện: 00:00");

    // Forward evidence scroll: click "Xem dẫn chứng" on Q7 -> scrolls [Câu 7] into passage viewport
    await page.getByTestId("study-view-evidence-7").click();
    const passageScroll = page.getByTestId("study-passage-scroll-container");
    const badge7 = page.getByTestId("study-evidence-badge-7");
    await expect(badge7).toBeVisible();
    await expectElementInScrollContainerViewport(passageScroll, badge7);

    // Verify overlapping highlight + evidence integrity (no nested button/mark & exact text reconstruction)
    const domAudit = await page.evaluate(() => {
      const p5 = document.querySelector(
        'p[data-paragraph-text="true"][data-paragraph-index="5"]',
      )!;
      const reconstructed = Array.from(
        p5.querySelectorAll('[data-passage-segment="true"]'),
      )
        .map((el) => el.textContent ?? "")
        .join("");
      return {
        reconstructed,
        btnInMark: p5.querySelectorAll("mark button").length,
        markInBtn: p5.querySelectorAll("button mark").length,
        overlapCount: p5.querySelectorAll(
          'mark[data-highlight-color="yellow"][data-evidence-questions~="7"]',
        ).length,
      };
    });
    expect(domAudit.reconstructed).toBe(originalPara5Text);
    expect(domAudit.btnInMark).toBe(0);
    expect(domAudit.markInBtn).toBe(0);
    expect(domAudit.overlapCount).toBeGreaterThanOrEqual(1);

    // Clicking the personal highlight <mark> inside evidence still opens edit popover & edits color!
    await page
      .locator(
        'mark[data-highlight-color="yellow"][data-evidence-questions~="7"]',
      )
      .first()
      .click();
    await expect(page.getByTestId("highlight-popover")).toHaveAttribute(
      "data-popover-mode",
      "edit",
    );
    await page.getByTestId("highlight-edit-mint").click();
    await expect(
      page.locator('mark[data-highlight-color="mint"]'),
    ).toHaveCount(1);

    // Enable "Chỉ câu sai" filter -> Q7 (CORRECT) is hidden -> click [Câu 7] badge -> auto-resets filter to ALL & scrolls to #question-7!
    await page.getByTestId("study-filter-incorrect").click();
    await expect(page.locator("#question-7")).toHaveCount(0);
    await expect(page.locator("#question-2")).toBeVisible();

    await badge7.click();
    await expect(page.getByTestId("study-filter-all")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator("#question-7")).toBeVisible();
    await expectElementInScrollContainerViewport(
      page.getByTestId("study-questions-scroll-container"),
      page.locator("#question-7"),
    );

    // Check All Units -> session score covers 2/2 units, single study-reset-session-btn
    await page.getByTestId("study-check-all-btn").click();
    await expect(page.getByTestId("study-session-score")).toContainText(
      "2/2 phần",
    );
    await expect(page.getByTestId("study-check-all-btn")).toHaveCount(0);
    await expect(page.getByTestId("study-reset-session-btn")).toHaveCount(1);

    // Reset current unit -> clears unit grade/answers, KEEPS personal mint highlight!
    await page.getByTestId("study-reset-unit-btn").click();
    await expect(page.getByTestId("study-unit-score")).toHaveCount(0);
    await expect(page.getByTestId("choice-1-FALSE")).toBeEnabled();
    await expect(page.getByTestId("choice-1-FALSE")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(
      page.locator('mark[data-highlight-color="mint"]'),
    ).toHaveCount(1);

    // Reset entire session -> wipes ALL highlights, grades, answers & timer!
    await page.getByTestId("study-reset-session-btn").click();
    await expect(page.getByTestId("study-session-score")).toHaveCount(0);
    await expect(
      page.locator('mark[data-highlight-color="mint"]'),
    ).toHaveCount(0);
    await expect(page.getByTestId("study-countup-display")).toHaveText(
      "Đã luyện: 00:00",
    );

    telemetry.assertHealthy();
  });

  test("TC-07: Mobile 390x844 responsive 4-link header, /study, split tabs, scroll retention, themes & invalid session URLs", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const telemetry = attachTelemetry(page);
    const catalog = await fetchCatalog(page);

    const cam19Tfng = catalog.tests.find(
      (t) => t.slug === "cambridge-19-test-1",
    )!.passages[0].groups[0];

    // 1. Check 4-link StudioHeader & 0px overflow across /, /study, /history, /import
    for (const route of ["/", "/study", "/history", "/import"]) {
      await page.goto(route);
      await assertNoHorizontalOverflow(page);

      for (const navId of [
        "nav-library-link",
        "nav-study-link",
        "nav-history-link",
        "nav-import-link",
      ]) {
        const link = page.getByTestId(navId);
        await expect(link).toBeVisible();
        const box = await link.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeLessThanOrEqual(46);
        expect(box!.x + box!.width).toBeLessThanOrEqual(390);
      }
    }

    // 2. /study Tab 1 & Tab 2 + sticky bar on Mobile 390x844
    await page.goto("/study");
    await page.getByTestId(`study-group-card-${cam19Tfng.id}`).click();
    await expect(page.getByTestId("study-selection-bar")).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.getByTestId("study-tab-passages").click();
    await assertNoHorizontalOverflow(page);

    // 3. /study/session on Mobile 390x844: 3 themes, scroll preservation, 2-way tab switching
    await page.goto(`/study/session?mode=groups&ids=${cam19Tfng.id}`);
    await expect(page.getByTestId("study-workspace")).toBeVisible();

    for (const themeId of ["light", "warm", "dark"] as const) {
      await page.getByTestId(`study-theme-${themeId}`).click();
      await expect(page.getByTestId("study-workspace")).toHaveAttribute(
        "data-study-theme",
        themeId,
      );
      await assertNoHorizontalOverflow(page);
    }
    await page.getByTestId("study-theme-light").click();

    // Scroll passage manually -> switch to questions -> switch back -> scrollTop preserved!
    const passageScroll = page.getByTestId("study-passage-scroll-container");
    await passageScroll.evaluate((el) => {
      el.scrollTop = 220;
      el.dispatchEvent(new Event("scroll"));
    });
    const savedPassageScroll = await passageScroll.evaluate(
      (el) => el.scrollTop,
    );
    expect(savedPassageScroll).toBeGreaterThanOrEqual(150);

    await page.getByTestId("study-mobile-tab-questions").click();
    await expect(page.getByTestId("study-mobile-tab-questions")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByTestId("study-mobile-tab-passage").click();
    await expect(page.getByTestId("study-mobile-tab-passage")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const restoredPassageScroll = await passageScroll.evaluate(
      (el) => el.scrollTop,
    );
    expect(restoredPassageScroll).toBeGreaterThanOrEqual(150);

    // Check answers on Questions tab -> full-width explanation card -> click "Xem dẫn chứng" -> auto switches to Passage tab!
    await page.getByTestId("study-mobile-tab-questions").click();
    await page.getByTestId("choice-7-TRUE").click();
    await page.getByTestId("study-check-unit-btn").click();
    await expect(page.getByTestId("study-explanation-7")).toBeVisible();
    await assertNoHorizontalOverflow(page);

    const expBox = await page
      .getByTestId("study-explanation-7")
      .boundingBox();
    expect(expBox).not.toBeNull();
    expect(expBox!.width).toBeGreaterThanOrEqual(260);

    await page.getByTestId("study-view-evidence-7").click();
    await expect(page.getByTestId("study-mobile-tab-passage")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expectElementInScrollContainerViewport(
      passageScroll,
      page.getByTestId("study-evidence-badge-7"),
    );

    // Reverse click [Câu 7] -> auto switches back to Questions tab!
    await page.getByTestId("study-evidence-badge-7").click();
    await expect(page.getByTestId("study-mobile-tab-questions")).toHaveAttribute(
      "aria-selected",
      "true",
    );

    // 4. Invalid URLs return HTTP 200 with study-session-error & 1 header / 1 main / 1 footer
    for (const badUrl of [
      "/study/session?mode=groups&ids=invalid-id",
      "/study/session?mode=invalid&ids=a",
      "/study/session?mode=groups&mode=passages&ids=a",
    ]) {
      const res = await page.goto(badUrl);
      expect(res?.status()).toBe(200);
      await expect(page.getByTestId("study-session-error")).toBeVisible();
      await assertNoHorizontalOverflow(page);

      const landmarks = await page.evaluate(() => ({
        headers: document.querySelectorAll("header").length,
        mains: document.querySelectorAll("main").length,
        footers: document.querySelectorAll("footer").length,
      }));
      expect(landmarks).toEqual({ headers: 1, mains: 1, footers: 1 });
    }

    telemetry.assertHealthy();
  });

  test("TC-08: guarantees 100% Zero Answer Leakage across /api/study/catalog, /study & /study/session SSR/RSC payloads", async ({
    page,
  }) => {
    const catalog = await fetchCatalog(page);
    const cam19P1 = catalog.tests.find((t) => t.slug === "cambridge-19-test-1")!
      .passages[0];
    const cam19Tfng = cam19P1.groups[0];

    const urls = [
      "/api/study/catalog",
      "/study",
      `/study/session?mode=groups&ids=${cam19Tfng.id}`,
      `/study/session?mode=passages&ids=${cam19P1.id}`,
    ];

    for (const url of urls) {
      const res = await page.request.get(url);
      expect(res.status(), `Unexpected status for ${url}`).toBe(200);
      const raw = await res.text();
      for (const forbidden of [
        "acceptedAnswers",
        "acceptedAnswersJson",
        '"explanation"',
        "evidenceQuote",
        "evidenceParagraphLabel",
      ]) {
        expect(raw, `Leaked ${forbidden} in ${url}`).not.toContain(forbidden);
      }
    }
  });
});
