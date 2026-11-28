import { expect, test, type Page } from "@playwright/test";
import { clearTestDbAttempts } from "./helpers/test-db";

const ALL_11_SEEDED_SLUGS = [
  "academic-full-test-01",
  "ancient-obsidian-maritime-networks",
  "mycorrhizal-forest-communication",
  "cambridge-19-test-1",
  "cambridge-19-test-2",
  "cambridge-19-test-3",
  "cambridge-19-test-4",
  "cambridge-21-test-1",
  "cambridge-21-test-2",
  "cambridge-21-test-3",
  "cambridge-21-test-4",
] as const;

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

test.describe("Sprint 7 E2E: Custom Exam Duration & 11-Test Library (TC-03 .. TC-08)", () => {
  test.beforeAll(() => {
    clearTestDbAttempts();
  });

  test.afterAll(() => {
    clearTestDbAttempts();
  });

  test("TC-03: renders 11 seeded tests and validates Full/Passage duration pickers independently", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    await page.goto("/");

    for (const slug of ALL_11_SEEDED_SLUGS) {
      await expect(page.getByTestId(`test-card-${slug}`)).toBeVisible();
    }

    // 1. Open Full Test custom duration dialog via library button
    await page.getByTestId("test-duration-btn-cambridge-19-test-1").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await expect(dialog.getByTestId("duration-picker-full")).toBeVisible();
    await expect(dialog.getByTestId("duration-picker-passage")).toBeVisible();

    const fullInput = dialog.getByTestId("duration-custom-input-full");
    const passageInput = dialog.getByTestId("duration-custom-input-passage");
    await expect(fullInput).toHaveValue("60");
    await expect(passageInput).toHaveValue("20");

    const startFullBtn = dialog.getByTestId("start-full-test-btn");
    const startP1Btn = dialog.getByTestId("start-passage-1-btn");
    const startP2Btn = dialog.getByTestId("start-passage-2-btn");

    await expect(startFullBtn).toHaveAttribute(
      "href",
      "/practice/cambridge-19-test-1",
    );
    await expect(startP2Btn).toHaveAttribute(
      "href",
      "/practice/cambridge-19-test-1?passage=2",
    );

    // 2. Selecting Full preset 90 updates Full CTA only (Passage stays independent)
    await dialog.getByTestId("duration-preset-full-90").click();
    await expect(fullInput).toHaveValue("90");
    await expect(startFullBtn).toHaveAttribute(
      "href",
      "/practice/cambridge-19-test-1?duration=90",
    );
    await expect(startP2Btn).toHaveAttribute(
      "href",
      "/practice/cambridge-19-test-1?passage=2",
    );

    // 3. Invalid custom inputs on Full picker disable Full CTA only; Passage buttons remain usable
    for (const badValue of ["", "0", "4", "181", "abc", "45.5"]) {
      await fullInput.fill(badValue);
      await expect(fullInput).toHaveAttribute("aria-invalid", "true");
      await expect(dialog.getByTestId("duration-error-full")).toBeVisible();
      await expect(startFullBtn).toBeDisabled();
      await expect(startP1Btn).toHaveAttribute(
        "href",
        "/practice/cambridge-19-test-1?passage=1",
      );
      await expect(startP2Btn).toHaveAttribute(
        "href",
        "/practice/cambridge-19-test-1?passage=2",
      );
    }

    // 4. Clicking a Full preset clears invalid state immediately & updates input to preset
    await dialog.getByTestId("duration-preset-full-75").click();
    await expect(fullInput).toHaveValue("75");
    await expect(fullInput).toHaveAttribute("aria-invalid", "false");
    await expect(dialog.getByTestId("duration-error-full")).toHaveCount(0);
    await expect(startFullBtn).toHaveAttribute(
      "href",
      "/practice/cambridge-19-test-1?duration=75",
    );

    // 5. Closing and reopening resets local picker state cleanly
    await dialog.getByRole("button", { name: "Đóng chi tiết cấu trúc đề" }).click();
    await expect(dialog).toBeHidden();

    await page.getByTestId("test-duration-btn-cambridge-19-test-1").click();
    await expect(dialog).toBeVisible();
    await expect(fullInput).toHaveValue("60");
    await expect(passageInput).toHaveValue("20");

    // 6. Verify Single Passage picker validation & reset
    await dialog.getByRole("button", { name: "Đóng chi tiết cấu trúc đề" }).click();
    await page
      .getByTestId("test-duration-btn-ancient-obsidian-maritime-networks")
      .click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("duration-picker-full")).toHaveCount(0);
    await expect(dialog.getByTestId("duration-picker-passage")).toBeVisible();
    await expect(passageInput).toHaveValue("20");

    const startSingleBtn = dialog.getByTestId("start-single-test-btn");
    await expect(startSingleBtn).toHaveAttribute(
      "href",
      "/practice/ancient-obsidian-maritime-networks",
    );

    await passageInput.fill("4");
    await expect(dialog.getByTestId("duration-error-passage")).toBeVisible();
    await expect(startSingleBtn).toBeDisabled();

    await dialog.getByTestId("duration-preset-passage-15").click();
    await expect(passageInput).toHaveValue("15");
    await expect(dialog.getByTestId("duration-error-passage")).toHaveCount(0);
    await expect(startSingleBtn).toHaveAttribute(
      "href",
      "/practice/ancient-obsidian-maritime-networks?duration=15",
    );

    await dialog.getByRole("button", { name: "Đóng chi tiết cấu trúc đề" }).click();
    telemetry.assertHealthy();
  });

  test("TC-04: normalizes default URL durations, shows invalid banners, protects Zero Answer Leakage & isolates custom drafts", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      // 1. Default normalization: ?duration=60 on Full Test & ?passage=2&duration=20 -> no custom badge
      await page.goto("/practice/academic-full-test-01?duration=60");
      await expect(page.getByTestId("exam-timer-display")).toHaveText(/^(60:00|59:5\d)$/);
      await expect(page.getByTestId("exam-target-duration-badge")).toHaveCount(0);
      await expect(page.getByTestId("duration-warning-banner")).toHaveCount(0);

      await page.goto("/practice/academic-full-test-01?passage=2&duration=20");
      await expect(page.getByTestId("exam-timer-display")).toHaveText(/^(20:00|19:5\d)$/);
      await expect(page.getByTestId("exam-target-duration-badge")).toHaveCount(0);
      await expect(page.getByTestId("duration-warning-banner")).toHaveCount(0);

      // 2. Invalid ?passage=99&duration=abc shows both dismissible warning banners & uses default 60:00
      await page.goto("/practice/academic-full-test-01?passage=99&duration=abc");
      await expect(page.getByTestId("passage-warning-banner")).toBeVisible();
      const durationBanner = page.getByTestId("duration-warning-banner");
      await expect(durationBanner).toBeVisible();
      await expect(page.getByTestId("exam-timer-display")).toHaveText(/^(60:00|59:5\d)$/);

      await durationBanner
        .getByRole("button", { name: "Đóng thông báo" })
        .click();
      await expect(durationBanner).toHaveCount(0);

      // 3. Draft isolation between ?duration=90 and default 60m
      await page.goto("/practice/academic-full-test-01?duration=90");
      await expect(page.getByTestId("exam-workspace")).toHaveAttribute(
        "data-hydrated",
        "true",
      );
      await expect(page.getByTestId("exam-target-duration-badge")).toHaveText(
        "Mục tiêu: 90 phút",
      );
      await expect(page.getByTestId("exam-timer-display")).toHaveText(/^(90:00|89:5\d)$/);

      await page.getByTestId("choice-1-TRUE").click();
      await expect(async () => {
        const hasCustomDraft = await page.evaluate(() =>
          Boolean(
            window.localStorage.getItem(
              "ielts-studio-exam-draft-v1:academic-full-test-01:full:duration-90",
            ),
          ),
        );
        expect(hasCustomDraft).toBe(true);
      }).toPass({ timeout: 5000 });

      // Default 60m session must NOT see the 90m draft
      await page.goto("/practice/academic-full-test-01");
      await expect(page.getByTestId("exam-workspace")).toHaveAttribute(
        "data-hydrated",
        "true",
      );
      await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);
      await expect(page.getByTestId("choice-1-TRUE")).toHaveAttribute(
        "aria-pressed",
        "false",
      );

      // Returning to ?duration=90 prompts ResumeDraftDialog, then restart clears it cleanly
      await page.goto("/practice/academic-full-test-01?duration=90");
      await expect(page.getByTestId("resume-draft-dialog")).toBeVisible();
      await page.getByTestId("resume-draft-restart").click();
      await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);

      // 4. Zero Answer Leakage check on public API payloads
      const [testsText, detailText] = await Promise.all([
        (await request.get("/api/tests")).text(),
        (await request.get("/api/tests/cambridge-19-test-1")).text(),
      ]);
      for (const body of [testsText, detailText]) {
        expect(body).not.toContain("acceptedAnswers");
        expect(body).not.toContain('"explanation"');
        expect(body).not.toContain("evidenceQuote");
      }

      telemetry.assertHealthy();
    } finally {
      await page.evaluate(() => window.localStorage.clear());
    }
  });

  test("TC-05 .. TC-07: proportional 5-min timer, auto-submit at 00:00, /result F5, /history & retake preserving ?duration=", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      // Part A: 5-minute custom session with proportional thresholds & auto-submit
      await page.clock.install();
      await page.goto("/practice/ancient-obsidian-maritime-networks?duration=5");

      const timerBox = page.getByTestId("exam-timer");
      const timerText = page.getByTestId("exam-timer-display");
      await expect(page.getByTestId("exam-target-duration-badge")).toHaveText(
        "Mục tiêu: 5 phút",
      );
      await expect(timerText).toHaveText("05:00");
      await expect(timerBox).toHaveAttribute("data-timer-state", "normal");

      await page.getByTestId("choice-1-C").click();

      // 3m50s elapsed -> 01:10 left (<= 75s = 25% of 300s -> warning)
      await page.clock.fastForward(230_000);
      await expect(timerText).toHaveText("01:10");
      await expect(timerBox).toHaveAttribute("data-timer-state", "warning");

      // 45s more -> 00:25 left (<= 30s -> critical)
      await page.clock.fastForward(45_000);
      await expect(timerText).toHaveText("00:25");
      await expect(timerBox).toHaveAttribute("data-timer-state", "critical");

      // 30s more -> hits 00:00 and auto-submits once
      await page.clock.fastForward(30_000);
      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15_000,
      });

      const fiveMinAttemptId = page.url().split("/result/")[1]!;
      await expect(page.getByTestId("result-expired-notice")).toBeVisible();
      await expect(page.getByTestId("result-time-spent")).toHaveText("05:00");
      await expect(page.getByTestId("result-target-duration")).toContainText(
        "Mục tiêu tùy chỉnh: 05:00 (5 phút)",
      );
      await expect(page.getByTestId("result-retry-link")).toHaveAttribute(
        "href",
        "/practice/ancient-obsidian-maritime-networks?duration=5&retake=1",
      );

      // F5 reload keeps custom duration accurately
      await page.reload();
      await expect(page.getByTestId("result-time-spent")).toHaveText("05:00");
      await expect(page.getByTestId("result-target-duration")).toContainText(
        "Mục tiêu tùy chỉnh: 05:00 (5 phút)",
      );

      // Part B: Verify /history badge + retake preserving ?duration=5 (and stripping ?retake=1)
      await page.goto("/history");
      await expect(
        page.getByTestId(`history-attempt-target-duration-${fiveMinAttemptId}`),
      ).toHaveText("05:00");
      await expect(
        page.getByTestId(`history-attempt-card-${fiveMinAttemptId}`),
      ).toContainText("Mục tiêu 5 phút");

      const historyRetake = page.getByTestId(
        `history-retake-link-${fiveMinAttemptId}`,
      );
      await expect(historyRetake).toHaveAttribute(
        "href",
        "/practice/ancient-obsidian-maritime-networks?duration=5&retake=1",
      );

      await historyRetake.click();
      await expect(page).toHaveURL(
        /\/practice\/ancient-obsidian-maritime-networks\?duration=5$/,
        { timeout: 15_000 },
      );
      await expect(page.getByTestId("exam-target-duration-badge")).toHaveText(
        "Mục tiêu: 5 phút",
      );
      await expect(page.getByTestId("exam-timer-display")).toHaveText("05:00");

      // Part C: Passage-scoped custom session (?passage=2&duration=15) manual submit & retake
      await page.goto("/practice/academic-full-test-01?passage=2&duration=15");
      await expect(page.getByTestId("exam-target-duration-badge")).toHaveText(
        "Mục tiêu: 15 phút",
      );
      await page.getByTestId("question-select-14").selectOption("ii");
      await page.getByTestId("submit-exam-btn").click();
      await expect(page.getByTestId("submit-confirm-dialog")).toBeVisible();
      await page.getByTestId("submit-confirm-proceed").click();

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15_000,
      });
      await expect(page.getByTestId("result-target-duration")).toContainText(
        "Mục tiêu tùy chỉnh: 15:00 (15 phút)",
      );
      await expect(page.getByTestId("result-retry-link")).toHaveAttribute(
        "href",
        "/practice/academic-full-test-01?passage=2&duration=15&retake=1",
      );

      await page.getByTestId("result-retry-link").click();
      await expect(page).toHaveURL(
        /\/practice\/academic-full-test-01\?passage=2&duration=15$/,
        { timeout: 15_000 },
      );
      await expect(page.getByTestId("exam-target-duration-badge")).toHaveText(
        "Mục tiêu: 15 phút",
      );

      telemetry.assertHealthy();
    } finally {
      await page.evaluate(() => window.localStorage.clear());
      clearTestDbAttempts();
    }
  });

  test("TC-08: Mobile 390x844 layout keeps dialog CTAs in viewport, 0px horizontal overflow & WCAG contrast across 3 themes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const telemetry = attachTelemetry(page);

    try {
      // 1. Mobile TestDetailDialog bounding check
      await page.goto("/");
      await assertNoHorizontalOverflow(page);

      await page.getByTestId("test-duration-btn-cambridge-19-test-1").click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      const startFullBtn = dialog.getByTestId("start-full-test-btn");
      const closeBtn = dialog.getByRole("button", {
        name: "Đóng chi tiết cấu trúc đề",
      });
      const [dBox, btnBox, closeBox] = await Promise.all([
        dialog.boundingBox(),
        startFullBtn.boundingBox(),
        closeBtn.boundingBox(),
      ]);
      expect(dBox).not.toBeNull();
      expect(btnBox).not.toBeNull();
      expect(closeBox).not.toBeNull();
      if (dBox && btnBox && closeBox) {
        expect(dBox.x).toBeGreaterThanOrEqual(0);
        expect(dBox.x + dBox.width).toBeLessThanOrEqual(390);
        expect(dBox.y).toBeGreaterThanOrEqual(0);
        expect(dBox.y + dBox.height).toBeLessThanOrEqual(844);
        expect(closeBox.y).toBeGreaterThanOrEqual(0);
        expect(btnBox.y + btnBox.height).toBeLessThanOrEqual(844);
      }
      await assertNoHorizontalOverflow(page);

      // 2. Mobile ExamTopbar badge contrast & 0px overflow across light, sepia, dark
      await page.goto("/practice/cambridge-19-test-1?duration=45");
      const badge = page.getByTestId("exam-target-duration-badge");
      await expect(badge).toHaveText("Mục tiêu: 45 phút");

      for (const themeKey of ["light", "warm", "dark"] as const) {
        await page.getByTestId(`exam-theme-${themeKey}`).click({ timeout: 5_000 });
        await expect(page.getByTestId("exam-workspace")).toHaveAttribute(
          "data-exam-theme",
          themeKey,
        );
        await assertNoHorizontalOverflow(page);

        const contrast = await badge.evaluate((el) => {
          const parseRgb = (css: string) => {
            const nums = css.match(/\d+(\.\d+)?/g)?.map(Number) ?? [0, 0, 0];
            return [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0];
          };
          const relLum = ([r, g, b]: number[]) => {
            const toLin = (v: number) => {
              const s = v / 255;
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            };
            return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
          };
          const style = window.getComputedStyle(el);
          const l1 = relLum(parseRgb(style.color));
          const l2 = relLum(parseRgb(style.backgroundColor));
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        });
        expect(contrast).toBeGreaterThanOrEqual(4.5);
      }

      telemetry.assertHealthy();
    } finally {
      await page.evaluate(() => window.localStorage.clear());
    }
  });
});