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
  backward = false,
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
            const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
            return { x: rect.left + 1, y: rect.top + rect.height / 2 };
          }
          remaining -= len;
          node = walker.nextNode() as Text | null;
        }
        throw new Error(`Offset ${charOffset} out of bounds in para ${paraIdx}`);
      }

      const start = resolvePoint(startPara, startOff);
      const end = resolvePoint(endPara, endOff);
      return { start, end };
    },
    {
      startPara: startParaIndex,
      startOff: startCharOffset,
      endPara: endParaIndex,
      endOff: endCharOffset,
    },
  );

  const from = backward ? points.end : points.start;
  const to = backward ? points.start : points.end;

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

test.describe("Sprint 2 E2E Verification (TC-02 .. TC-09)", () => {
  test.beforeAll(() => {
    clearTestDbAttempts();
  });

  test.afterAll(() => {
    clearTestDbAttempts();
  });
  test("TC-02: Desktop 100dvh shell, single landmarks, resizable split-screen, and independent scrolling", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    await page.goto("/practice/academic-full-test-01");
    await expect(page.getByTestId("exam-workspace")).toBeVisible();

    const landmarkCounts = await page.evaluate(() => ({
      headers: document.querySelectorAll("header").length,
      mains: document.querySelectorAll("main").length,
      footers: document.querySelectorAll("footer").length,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));

    expect(landmarkCounts.headers).toBe(1);
    expect(landmarkCounts.mains).toBe(1);
    expect(landmarkCounts.footers).toBe(1);
    expect(landmarkCounts.scrollHeight).toBeLessThanOrEqual(
      landmarkCounts.innerHeight,
    );
    expect(landmarkCounts.scrollWidth).toBeLessThanOrEqual(
      landmarkCounts.clientWidth,
    );

    const passageScroll = page.getByTestId("passage-scroll-container");
    const questionsScroll = page.getByTestId("questions-scroll-container");
    const resizer = page.getByTestId("exam-resizer");
    await expect(resizer).toBeVisible();

    const initialLeftBox = await passageScroll.boundingBox();
    const initialRightBox = await questionsScroll.boundingBox();
    const resizerBox = await resizer.boundingBox();
    expect(initialLeftBox).not.toBeNull();
    expect(initialRightBox).not.toBeNull();
    expect(resizerBox).not.toBeNull();

    // Drag divider 150px to the left
    if (resizerBox) {
      const startX = resizerBox.x + resizerBox.width / 2;
      const startY = resizerBox.y + resizerBox.height / 2;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX - 150, startY, { steps: 10 });
      await page.mouse.up();
    }

    const resizedLeftBox = await passageScroll.boundingBox();
    const resizedRightBox = await questionsScroll.boundingBox();
    expect(resizedLeftBox!.width).toBeLessThan(initialLeftBox!.width - 80);
    expect(resizedRightBox!.width).toBeGreaterThan(initialRightBox!.width + 80);
    // Min size 28% protects columns from collapsing
    expect(resizedLeftBox!.width).toBeGreaterThanOrEqual(350);

    // Independent vertical scroll
    await passageScroll.evaluate((el) => {
      el.scrollTop = 260;
    });
    await page.waitForTimeout(80);
    expect(
      await questionsScroll.evaluate((el) => el.scrollTop),
    ).toBe(0);

    await questionsScroll.evaluate((el) => {
      el.scrollTop = 240;
    });
    await page.waitForTimeout(80);
    expect(
      await passageScroll.evaluate((el) => el.scrollTop),
    ).toBeGreaterThanOrEqual(240);

    telemetry.assertHealthy();
  });

  test("TC-03: Mobile 390x844 tabbed switcher, scrollTop preservation, and resize across 1024px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const telemetry = attachTelemetry(page);

    await page.goto("/practice/academic-full-test-01");
    await expect(page.getByTestId("mobile-tab-passage")).toBeVisible();
    await expect(page.getByTestId("mobile-tab-questions")).toBeVisible();
    await expect(page.getByTestId("exam-resizer")).toHaveCount(0);
    await expect(page.getByText("Full Test (3 Passages)")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Quay lại Kho đề" }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);

    const passageScroll = page.getByTestId("passage-scroll-container");
    const questionsScroll = page.getByTestId("questions-scroll-container");

    await passageScroll.evaluate((el) => {
      el.scrollTop = 260;
    });
    await page.waitForTimeout(80);

    await page.getByTestId("mobile-tab-questions").click();
    await questionsScroll.evaluate((el) => {
      el.scrollTop = 240;
    });
    await page.waitForTimeout(80);

    // Switch back to Passage -> scrollTop must stay preserved (> 200px)
    await page.getByTestId("mobile-tab-passage").click();
    await expect(passageScroll).toBeVisible();
    const restoredPassageTop = await passageScroll.evaluate(
      (el) => el.scrollTop,
    );
    expect(restoredPassageTop).toBeGreaterThanOrEqual(200);

    // Switch back to Questions -> scrollTop must stay preserved (> 200px)
    await page.getByTestId("mobile-tab-questions").click();
    const restoredQuestionsTop = await questionsScroll.evaluate(
      (el) => el.scrollTop,
    );
    expect(restoredQuestionsTop).toBeGreaterThanOrEqual(200);

    // Resize across 1024px breakpoint and back
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.getByTestId("exam-resizer")).toBeVisible();
    expect(
      await passageScroll.evaluate((el) => el.scrollTop),
    ).toBeGreaterThan(100);
    expect(
      await questionsScroll.evaluate((el) => el.scrollTop),
    ).toBeGreaterThan(100);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId("mobile-tab-questions")).toBeVisible();
    await assertNoHorizontalOverflow(page);

    telemetry.assertHealthy();
  });

  test("TC-04: Passage switching, ?passage= modes, 404 shell, and zero answer leakage", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page, [404]);

    // 1. Full Test switching across Passages 1 -> 2 -> 3 -> 1 preserves scrollTop
    await page.goto("/practice/academic-full-test-01");
    await expect(page.getByTestId("exam-timer-display")).toHaveText("60:00");
    await expect(
      page.getByRole("heading", { name: "Living Lanterns of the Abyssal Zone" }),
    ).toBeVisible();

    const passageScroll = page.getByTestId("passage-scroll-container");
    await passageScroll.evaluate((el) => {
      el.scrollTop = 210;
    });
    await page.waitForTimeout(80);

    await page.getByTestId("passage-tab-2").click();
    await expect(
      page.getByRole("heading", {
        name: "Sponge Cities and the Hydrology of Urban Resilience",
      }),
    ).toBeVisible();
    await expect(page.locator("#question-14")).toBeVisible();

    await page.getByTestId("passage-tab-3").click();
    await expect(
      page.getByRole("heading", {
        name: "The Paradox of Cognitive Offloading in the Digital Age",
      }),
    ).toBeVisible();
    await expect(page.locator("#question-27")).toBeVisible();

    await page.getByTestId("passage-tab-1").click();
    expect(
      await passageScroll.evaluate((el) => el.scrollTop),
    ).toBeGreaterThanOrEqual(180);

    // 2. Single Passage from Full Test (?passage=2) -> 20:00 & starts on Q14
    await page.goto("/practice/academic-full-test-01?passage=2");
    await expect(
      page.getByText("Luyện riêng Passage 2 (từ Full Test)"),
    ).toBeVisible();
    await expect(page.getByTestId("exam-timer-display")).toHaveText("20:00");
    await expect(page.getByTestId("palette-question-14")).toHaveAttribute(
      "data-active",
      "true",
    );
    await expect(page.getByTestId("palette-question-1")).toHaveCount(0);

    // 3. Standalone Single Passage -> 20:00
    await page.goto("/practice/ancient-obsidian-maritime-networks");
    await expect(page.getByText("Passage lẻ")).toBeVisible();
    await expect(page.getByTestId("exam-timer-display")).toHaveText("20:00");

    // 4. Invalid ?passage=99 warning banner + dismiss
    await page.goto("/practice/academic-full-test-01?passage=99");
    const banner = page.getByTestId("passage-warning-banner");
    await expect(banner).toBeVisible();
    await banner.getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(banner).toBeHidden();

    // 5. 404 preserves StudioHeader & back link
    const notFoundRes = await page.goto("/practice/slug-khong-ton-tai");
    expect(notFoundRes?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Không tìm thấy đề thi yêu cầu" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Nạp đề JSON" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Quay lại Kho đề" }),
    ).toHaveAttribute("href", "/");

    // 6. Zero Answer Leakage check on SSR HTML + RSC payload
    const res = await request.get("/practice/academic-full-test-01");
    const html = await res.text();
    expect(html).not.toContain("acceptedAnswers");
    expect(html).not.toContain('"explanation"');
    expect(html).not.toContain("evidenceQuote");
    expect(html).not.toContain("evidenceParagraphLabel");

    telemetry.assertHealthy();
  });

  test("TC-05: Highlight engine (forward, backward, multi-paragraph, merge/split, out-of-pane, edit/delete, auto-dismiss, clear all)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    await page.goto("/practice/academic-full-test-01");

    const originalPara0Text = await page
      .locator('[data-paragraph-text="true"][data-paragraph-index="0"]')
      .innerText();
    const originalPara1Text = await page
      .locator('[data-paragraph-text="true"][data-paragraph-index="1"]')
      .innerText();

    // 1. Forward selection -> Yellow highlight
    await dragSelectParagraphSlice(page, 0, 0, 0, 24, false);
    await expect(page.getByTestId("highlight-popover")).toBeVisible();
    await page.getByTestId("highlight-apply-yellow").click();
    await expect(page.getByTestId("highlight-popover")).toBeHidden();
    await expect(
      page.locator('mark[data-highlight-color="yellow"]'),
    ).toHaveCount(1);

    // 2. Backward selection in Paragraph 1 -> Mint highlight
    await dragSelectParagraphSlice(page, 1, 3, 1, 25, true);
    await expect(page.getByTestId("highlight-popover")).toBeVisible();
    await page.getByTestId("highlight-apply-mint").click();
    await expect(
      page.locator('mark[data-highlight-color="mint"]'),
    ).toHaveCount(1);

    // 3. Cross-boundary selection overlapping existing yellow mark -> Rose split
    await dragSelectParagraphSlice(page, 0, 12, 0, 34, false);
    await expect(page.getByTestId("highlight-popover")).toBeVisible();
    await page.getByTestId("highlight-apply-rose").click();
    await expect(
      page.locator('mark[data-highlight-color="rose"]'),
    ).toHaveCount(1);

    // 4. Multi-paragraph selection across Paragraph 0 & Paragraph 1 (label B stays unhighlighted)
    await dragSelectParagraphSlice(page, 0, originalPara0Text.length - 16, 1, 12, false);
    await expect(page.getByTestId("highlight-popover")).toBeVisible();
    await page.getByTestId("highlight-apply-yellow").click();

    // Verify paragraph texts stay 100% verbatim
    expect(
      await page
        .locator('[data-paragraph-text="true"][data-paragraph-index="0"]')
        .innerText(),
    ).toBe(originalPara0Text);
    expect(
      await page
        .locator('[data-paragraph-text="true"][data-paragraph-index="1"]')
        .innerText(),
    ).toBe(originalPara1Text);

    // 5. Whitespace-only selection -> no popover ("Whereas jellyfish..." -> index 7..8 is " ")
    await dragSelectParagraphSlice(page, 2, 7, 2, 8, false);
    await expect(page.getByTestId("highlight-popover")).toBeHidden();

    // 6. Selecting text inside QuestionsPane -> no highlight popover
    const qPromptBox = await page
      .locator("#question-1 p")
      .first()
      .boundingBox();
    expect(qPromptBox).not.toBeNull();
    if (qPromptBox) {
      await page.mouse.move(qPromptBox.x + 8, qPromptBox.y + 8);
      await page.mouse.down();
      await page.mouse.move(qPromptBox.x + 120, qPromptBox.y + 8, { steps: 6 });
      await page.mouse.up();
    }
    await expect(page.getByTestId("highlight-popover")).toBeHidden();

    // 7. Click mark -> edit popover -> change color & delete single mark
    const roseMark = page.locator('mark[data-highlight-color="rose"]').first();
    await roseMark.click();
    await expect(page.getByTestId("highlight-popover")).toHaveAttribute(
      "data-popover-mode",
      "edit",
    );
    await page.getByTestId("highlight-edit-mint").click();
    await expect(
      page.locator('mark[data-highlight-color="rose"]'),
    ).toHaveCount(0);

    // Delete one mint mark
    const markCountBeforeDelete = await page.locator("mark[data-highlight-id]").count();
    await page.locator('mark[data-highlight-color="mint"]').first().click();
    await page.getByTestId("highlight-delete-single").click();
    expect(await page.locator("mark[data-highlight-id]").count()).toBe(
      markCountBeforeDelete - 1,
    );

    // 8. Switch to Passage 2 & back to Passage 1 -> marks preserved
    const marksBeforeSwitch = await page.locator("mark[data-highlight-id]").count();
    await page.getByTestId("passage-tab-2").click();
    await expect(page.locator("mark[data-highlight-id]")).toHaveCount(0);
    await page.getByTestId("passage-tab-1").click();
    await expect(page.locator("mark[data-highlight-id]")).toHaveCount(
      marksBeforeSwitch,
    );

    // 9. Popover auto-dismiss on Escape, scroll, and outside click + viewport clamping
    await dragSelectParagraphSlice(page, 0, 0, 0, 15, false);
    const popBox = await page.getByTestId("highlight-popover").boundingBox();
    expect(popBox).not.toBeNull();
    expect(popBox!.x).toBeGreaterThanOrEqual(0);
    expect(popBox!.y).toBeGreaterThanOrEqual(0);
    expect(popBox!.x + popBox!.width).toBeLessThanOrEqual(1440);
    expect(popBox!.y + popBox!.height).toBeLessThanOrEqual(900);

    await page.keyboard.press("Escape");
    await expect(page.getByTestId("highlight-popover")).toBeHidden();

    await dragSelectParagraphSlice(page, 1, 28, 1, 45, false);
    await expect(page.getByTestId("highlight-popover")).toBeVisible();
    await page.getByTestId("passage-scroll-container").evaluate((el) => {
      el.scrollTop = 120;
    });
    await expect(page.getByTestId("highlight-popover")).toBeHidden();

    // Outside click dismisses popover
    await dragSelectParagraphSlice(page, 2, 0, 2, 16, false);
    await expect(page.getByTestId("highlight-popover")).toBeVisible();
    await page.mouse.click(20, 140);
    await expect(page.getByTestId("highlight-popover")).toBeHidden();

    // 10. Clear all highlights in Passage 1 with inline confirm
    await page.getByTestId("clear-all-highlights-btn").click();
    await expect(page.getByTestId("clear-highlights-confirm")).toBeVisible();
    await page.getByTestId("confirm-clear-highlights-btn").click();
    await expect(page.locator("mark[data-highlight-id]")).toHaveCount(0);

    telemetry.assertHealthy();
  });

  test("TC-06: Font sizes S..XL, mobile table scrolling, and 3 WCAG AA themes", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/practice/academic-full-test-01");

      // Font size progression S -> M -> L -> XL
      const sizes: number[] = [];
      for (const sizeKey of ["S", "M", "L", "XL"] as const) {
        await page.getByTestId(`font-size-${sizeKey}`).click();
        const px = await page
          .locator('[data-paragraph-text="true"]')
          .first()
          .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
        sizes.push(px);
        await assertNoHorizontalOverflow(page);
      }
      expect(sizes).toEqual([15, 17, 19, 21]);

      // Switch to Questions tab on Mobile at XL to verify Table Completion doesn't overflow page
      if (vp.width < 1024) {
        await page.getByTestId("mobile-tab-questions").click();
        await assertNoHorizontalOverflow(page);
        await page.getByTestId("mobile-tab-passage").click();
      }
    }

    // Verify 3 themes + WCAG AA highlight contrast on dark theme at 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/practice/academic-full-test-01");

    // Add 3 color highlights
    await dragSelectParagraphSlice(page, 0, 0, 0, 14, false);
    await page.getByTestId("highlight-apply-yellow").click();
    await dragSelectParagraphSlice(page, 0, 20, 0, 35, false);
    await page.getByTestId("highlight-apply-mint").click();
    await dragSelectParagraphSlice(page, 0, 40, 0, 55, false);
    await page.getByTestId("highlight-apply-rose").click();

    await page.getByTestId("exam-theme-warm").click();
    await expect(page.getByTestId("exam-workspace")).toHaveAttribute(
      "data-exam-theme",
      "warm",
    );

    await page.getByTestId("exam-theme-dark").click();
    await expect(page.getByTestId("exam-workspace")).toHaveAttribute(
      "data-exam-theme",
      "dark",
    );

    const themeSync = await page.evaluate(() => {
      const header = document.querySelector("header");
      const footer = document.querySelector("footer");
      const qCard = document.getElementById("question-1");
      return {
        headerBg: header ? getComputedStyle(header).backgroundColor : "",
        headerInk: header ? getComputedStyle(header).color : "",
        footerBg: footer ? getComputedStyle(footer).backgroundColor : "",
        qCardInk: qCard ? getComputedStyle(qCard).color : "",
      };
    });
    expect(themeSync.headerBg).toBe("rgb(28, 35, 45)");
    expect(themeSync.headerInk).toBe("rgb(230, 237, 243)");
    expect(themeSync.footerBg).toBe("rgb(28, 35, 45)");
    expect(themeSync.qCardInk).toBe("rgb(230, 237, 243)");

    const contrastResults = await page.evaluate(() => {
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

      const marks = Array.from(document.querySelectorAll("mark[data-highlight-id]"));
      return marks.map((el) => {
        const st = getComputedStyle(el);
        return {
          color: el.getAttribute("data-highlight-color"),
          contrast: ratio(st.color, st.backgroundColor),
        };
      });
    });

    expect(contrastResults).toHaveLength(3);
    for (const item of contrastResults) {
      expect(item.contrast).toBeGreaterThanOrEqual(4.5);
    }

    // Clear persisted localStorage preferences before leaving
    await page.evaluate(() => window.localStorage.clear());
    telemetry.assertHealthy();
  });

  test("TC-07: Countdown timer, hide/show seconds, thresholds (<10m, <2m, 00:00), and single auto-submit to result", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      await page.clock.install();
      await page.goto("/practice/ancient-obsidian-maritime-networks");

      const timerBox = page.getByTestId("exam-timer");
      const timerText = page.getByTestId("exam-timer-display");
      const toggleBtn = page.getByTestId("toggle-timer-seconds");

      await expect(timerText).toHaveText("20:00");
      await expect(timerBox).toHaveAttribute("data-timer-state", "normal");

      // Toggle hide/show seconds
      await toggleBtn.click();
      await expect(timerText).toHaveText("20 phút");
      await toggleBtn.click();
      await expect(timerText).toHaveText("20:00");

      // Fast-forward 10m10s -> 09:50 left (< 10m -> warning)
      await page.clock.fastForward(610_000);
      await expect(timerBox).toHaveAttribute("data-timer-state", "warning");
      await expect(timerText).toHaveText("09:50");

      // Fast-forward 8m10s more -> 01:40 left (< 2m -> critical)
      await page.clock.fastForward(490_000);
      await expect(timerBox).toHaveAttribute("data-timer-state", "critical");
      await expect(timerText).toHaveText("01:40");

      // Hide seconds at 01:40 -> "2 phút", at 00:20 -> "< 1 phút"
      await toggleBtn.click();
      await expect(timerText).toHaveText("2 phút");
      await page.clock.fastForward(80_000);
      await expect(timerText).toHaveText("< 1 phút");

      let attemptPostCount = 0;
      page.on("request", (req) => {
        if (
          req.method() === "POST" &&
          req.url().endsWith("/api/attempts")
        ) {
          attemptPostCount += 1;
        }
      });

      // Fast-forward to 00:00 -> expired auto-submit triggers ONCE & redirects to /result/[attemptId]
      await page.clock.fastForward(25_000);
      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });
      await expect(page.getByTestId("result-expired-notice")).toBeVisible();
      await expect(page.getByTestId("result-time-spent")).toHaveText("20:00");

      // Further clock ticks do not trigger duplicate POST /api/attempts
      await page.clock.fastForward(5_000);
      expect(attemptPostCount).toBe(1);

      // Navigate back to test library from result page
      await page.getByTestId("result-back-home-link").click();
      await expect(page).toHaveURL(/\/$/);

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-08: Question flagging, unique IDs, simultaneous Active+Flagged, and cross-passage/tab palette jumps", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);

    // Desktop 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/practice/academic-full-test-01");

    // Check unique #question-N IDs
    const duplicateIds = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('[id^="question-"]'));
      const seen = new Set<string>();
      const dups: string[] = [];
      for (const el of els) {
        if (seen.has(el.id)) dups.push(el.id);
        seen.add(el.id);
      }
      return dups;
    });
    expect(duplicateIds).toEqual([]);

    // Flag Question 3 -> synced on palette -> click Question 3 on palette -> both Active + Flagged
    await page.getByTestId("flag-question-3").click();
    const paletteQ3 = page.getByTestId("palette-question-3");
    await expect(paletteQ3).toHaveAttribute("data-flagged", "true");
    await expect(page.getByTestId("palette-flag-dot-3")).toBeVisible();

    await paletteQ3.click();
    await expect(paletteQ3).toHaveAttribute("data-active", "true");
    await expect(paletteQ3).toHaveAttribute("data-flagged", "true");
    await expect(page.getByTestId("palette-flag-dot-3")).toBeVisible();

    // Unflag Question 3
    await page.getByTestId("flag-question-3").click();
    await expect(paletteQ3).toHaveAttribute("data-flagged", "false");

    // Cross-passage jump from Passage 1 -> Question 32 (Passage 3)
    await page.getByTestId("palette-question-32").click();
    await expect(
      page.getByRole("heading", {
        name: "The Paradox of Cognitive Offloading in the Digital Age",
      }),
    ).toBeVisible();
    await expect(page.getByTestId("palette-question-32")).toHaveAttribute(
      "data-active",
      "true",
    );

    const q32 = page.locator("#question-32");
    await expect(q32).toBeInViewport();

    // Mobile 390x844: on Passage tab, click Question 32 -> auto-switches to Questions tab and scrolls into view
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/practice/academic-full-test-01");
    await expect(page.getByTestId("mobile-tab-passage")).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await page.getByTestId("palette-question-32").click();
    await expect(page.getByTestId("mobile-tab-questions")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("#question-32")).toBeInViewport();

    telemetry.assertHealthy();
  });
});