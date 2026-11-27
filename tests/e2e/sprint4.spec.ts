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

test.describe("Sprint 4 E2E Verification (TC-03 .. TC-08)", () => {
  test.beforeAll(() => {
    clearTestDbAttempts();
  });

  test.afterAll(() => {
    clearTestDbAttempts();
  });

  test("TC-03: Full Test IELTS auto-grading (variants, case/whitespace, word-limit penalty, MCQ_MULTI partial, Band Score & breakdowns)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      await page.goto("/practice/academic-full-test-01");

      // Q1: TRUE (CORRECT)
      await page.getByTestId("choice-1-TRUE").click();
      // Q2: TRUE (WRONG, accepted FALSE) + Flagged
      await page.getByTestId("choice-2-TRUE").click();
      await page.getByTestId("flag-question-2").click();
      // Q4: UNANSWERED + Flagged
      await page.getByTestId("flag-question-4").click();
      // Q7: extra whitespace + mixed case -> CORRECT
      await page.getByTestId("slot-input-7").fill("  lUminous  bActeria  ");
      // Q8: exceeds wordLimit=2 (4 words) -> INCORRECT even though target words appear
      await page
        .getByTestId("slot-input-8")
        .fill("very bright counter-illumination light");
      // Q12: accepted variant "10 minutes" -> CORRECT
      await page.getByTestId("question-input-12").fill("10 minutes");

      // Passage 2 MCQ_MULTI (Q23-24: accepted A, C; choose C and E -> 1/2 mark)
      await page.getByTestId("passage-tab-2").click();
      await page.getByTestId("mcq-multi-23-E").check();
      await page.getByTestId("mcq-multi-23-C").check();

      await page.getByTestId("submit-exam-btn").click();
      await expect(page.getByTestId("submit-confirm-dialog")).toBeVisible();
      await page.getByTestId("submit-confirm-proceed").click();

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });

      await expect(page.getByTestId("result-manual-notice")).toBeVisible();
      await expect(page.getByTestId("result-band-score")).toHaveText("2.5");
      await expect(page.getByTestId("result-band-type-label")).toHaveText(
        "Band Score IELTS Academic",
      );
      await expect(page.getByTestId("result-raw-score")).toHaveText("4/40");
      await expect(page.getByTestId("result-accuracy")).toHaveText("10.0%");

      // Passage breakdown has all 3 passages
      await expect(page.getByTestId("result-passage-row-1")).toContainText(
        "3/13",
      );
      await expect(page.getByTestId("result-passage-row-2")).toContainText(
        "1/13",
      );
      await expect(page.getByTestId("result-passage-row-3")).toContainText(
        "0/14",
      );

      // Question type breakdown
      await expect(
        page.getByTestId("result-type-row-TABLE_COMPLETION"),
      ).toContainText("1/4");
      await expect(
        page.getByTestId("result-type-row-MCQ_MULTI"),
      ).toContainText("1/2");

      // Individual rows & word-limit penalty badge
      await expect(page.getByTestId("result-question-row-7")).toHaveAttribute(
        "data-status",
        "CORRECT",
      );
      await expect(page.getByTestId("result-question-row-8")).toHaveAttribute(
        "data-status",
        "INCORRECT",
      );
      await expect(page.getByTestId("result-word-limit-badge-8")).toContainText(
        "Vượt giới hạn từ (4/2 từ)",
      );
      await expect(page.getByTestId("result-question-row-12")).toHaveAttribute(
        "data-status",
        "CORRECT",
      );
      await expect(page.getByTestId("result-question-row-23")).toHaveAttribute(
        "data-status",
        "CORRECT",
      );
      await expect(page.getByTestId("result-question-row-24")).toHaveAttribute(
        "data-status",
        "INCORRECT",
      );
      await expect(page.getByTestId("result-question-row-2")).toHaveAttribute(
        "data-flagged",
        "true",
      );
      await expect(page.getByTestId("result-flag-badge-4")).toBeVisible();

      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-04: Both Single Passage modes (obsidian & ?passage=2), Estimated Band, 4 filters, F5 SQLite persistence & retry links", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      // (a) Standalone Single Passage: ancient-obsidian-maritime-networks (13 questions)
      await page.goto("/practice/ancient-obsidian-maritime-networks");
      await page.getByTestId("choice-1-C").click(); // CORRECT
      await page.getByTestId("choice-2-A").click(); // INCORRECT (accepted B)
      await page.getByTestId("slot-input-10").fill("neutron activation"); // CORRECT
      await page.getByTestId("flag-question-2").click();
      await page.getByTestId("flag-question-11").click();

      await page.getByTestId("submit-exam-btn").click();
      await page.getByTestId("submit-confirm-proceed").click();

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });

      await expect(page.getByTestId("result-band-type-label")).toHaveText(
        "Band ước lượng tương đương",
      );
      await expect(page.getByTestId("result-raw-score")).toHaveText("2/13");
      await expect(page.getByTestId("result-accuracy")).toHaveText("15.4%");
      await expect(page.getByTestId("result-time-spent")).toHaveText(
        /^\d{2}:\d{2}$/,
      );

      // Test all 4 quick filters
      await page.getByTestId("result-filter-incorrect").click();
      await expect(
        page.locator('[data-testid^="result-question-row-"]'),
      ).toHaveCount(1);
      await expect(page.getByTestId("result-question-row-2")).toBeVisible();

      await page.getByTestId("result-filter-unanswered").click();
      await expect(
        page.locator('[data-testid^="result-question-row-"]'),
      ).toHaveCount(10);
      await expect(page.getByTestId("result-question-row-11")).toBeVisible();

      await page.getByTestId("result-filter-flagged").click();
      await expect(
        page.locator('[data-testid^="result-question-row-"]'),
      ).toHaveCount(2);
      await expect(page.getByTestId("result-question-row-2")).toBeVisible();
      await expect(page.getByTestId("result-question-row-11")).toBeVisible();

      await page.getByTestId("result-filter-all").click();
      await expect(
        page.locator('[data-testid^="result-question-row-"]'),
      ).toHaveCount(13);

      // F5 reload persistence directly from SQLite
      await page.reload();
      await expect(page.getByTestId("result-raw-score")).toHaveText("2/13");
      await expect(page.getByTestId("result-band-type-label")).toHaveText(
        "Band ước lượng tương đương",
      );
      await expect(page.getByTestId("result-question-row-2")).toHaveAttribute(
        "data-status",
        "INCORRECT",
      );
      await expect(page.getByTestId("result-question-row-2")).toHaveAttribute(
        "data-flagged",
        "true",
      );

      // Verify retry link & back home link
      await expect(page.getByTestId("result-retry-link")).toHaveAttribute(
        "href",
        "/practice/ancient-obsidian-maritime-networks",
      );
      await page.getByTestId("result-retry-link").click();
      await expect(page).toHaveURL(
        /\/practice\/ancient-obsidian-maritime-networks$/,
      );
      await expect(page.getByTestId("exam-timer-display")).toHaveText("20:00");
      await expect(page.getByTestId("palette-answered-summary")).toHaveText(
        "Đã làm 0/13 câu",
      );

      // (b) Single Passage from Full Test: ?passage=2 (Q14-26, 13 questions)
      await page.goto("/practice/academic-full-test-01?passage=2");
      await page.getByTestId("question-select-14").selectOption("ii"); // CORRECT
      await page.getByTestId("question-select-20").selectOption("C"); // CORRECT
      await page.getByTestId("slot-input-25").fill("wrong answer"); // INCORRECT

      await page.getByTestId("submit-exam-btn").click();
      await page.getByTestId("submit-confirm-proceed").click();

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });

      await expect(page.getByTestId("result-band-type-label")).toHaveText(
        "Band ước lượng tương đương",
      );
      await expect(page.getByTestId("result-raw-score")).toHaveText("2/13");
      await expect(page.getByTestId("result-passage-row-2")).toBeVisible();
      await expect(page.getByTestId("result-passage-row-1")).toHaveCount(0);
      await expect(page.getByTestId("result-passage-row-3")).toHaveCount(0);

      // Table contains ONLY Q14..Q26
      await expect(
        page.locator('[data-testid^="result-question-row-"]'),
      ).toHaveCount(13);
      await expect(page.getByTestId("result-question-row-14")).toBeVisible();
      await expect(page.getByTestId("result-question-row-26")).toBeVisible();
      await expect(page.getByTestId("result-question-row-1")).toHaveCount(0);
      await expect(page.getByTestId("result-question-row-27")).toHaveCount(0);

      // Retry link preserves ?passage=2
      await expect(page.getByTestId("result-retry-link")).toHaveAttribute(
        "href",
        "/practice/academic-full-test-01?passage=2",
      );

      await page.getByTestId("result-back-home-link").click();
      await expect(page).toHaveURL(/\/$/);

      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-05: API error preserves answers & localStorage draft, locked dialog during submission, and double-submit prevention", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page, [500]);

    try {
      await page.goto("/practice/ancient-obsidian-maritime-networks");
      await page.getByTestId("choice-1-C").click();
      await page.getByTestId("choice-2-B").click();
      await page.getByTestId("slot-input-10").fill("neutron activation");

      // Verify draft exists in localStorage before failing submit
      const draftKey =
        "ielts-studio-exam-draft-v1:ancient-obsidian-maritime-networks:passage-1";
      const draftBefore = await page.evaluate(
        (k) => window.localStorage.getItem(k),
        draftKey,
      );
      expect(draftBefore).not.toBeNull();

      // 1. Fail first POST /api/attempts with 500
      let failOnce = true;
      let delayedRequests = 0;
      await page.route("**/api/attempts", async (route) => {
        if (route.request().method() !== "POST") {
          await route.continue();
          return;
        }
        if (failOnce) {
          failOnce = false;
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: "Lỗi máy chủ thử nghiệm 500." }),
          });
          return;
        }
        delayedRequests += 1;
        await new Promise((r) => setTimeout(r, 450));
        await route.continue();
      });

      await page.getByTestId("submit-exam-btn").click();
      const proceedBtn = page.getByTestId("submit-confirm-proceed");
      const cancelBtn = page.getByTestId("submit-confirm-cancel");
      await proceedBtn.click();

      // Error alert shows; answers & localStorage draft are preserved
      await expect(page.getByTestId("submit-error-alert")).toBeVisible();
      await expect(page.getByTestId("submit-error-alert")).toContainText(
        "Lỗi máy chủ thử nghiệm 500.",
      );
      await expect(page.getByTestId("slot-input-10")).toHaveValue(
        "neutron activation",
      );
      const draftAfterError = await page.evaluate(
        (k) => window.localStorage.getItem(k),
        draftKey,
      );
      expect(draftAfterError).not.toBeNull();

      // 2. Retry -> slow request -> locked dialog (Esc/backdrop cannot dismiss) & double-submit blocked
      await expect(proceedBtn).toHaveText("Thử nộp lại");
      await proceedBtn.click();

      await expect(proceedBtn).toBeDisabled();
      await expect(proceedBtn).toContainText("Đang chấm điểm...");
      await expect(cancelBtn).toBeDisabled();

      // Try Escape & outside click while submitting -> dialog stays open
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("submit-confirm-dialog")).toBeVisible();
      await page.mouse.click(10, 10);
      await expect(page.getByTestId("submit-confirm-dialog")).toBeVisible();

      // Wait for redirect after 201
      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });
      expect(delayedRequests).toBe(1);
      await expect(page.getByTestId("result-raw-score")).toHaveText("3/13");

      // Draft cleared ONLY after 201 success
      const draftAfterSuccess = await page.evaluate(
        (k) => window.localStorage.getItem(k),
        draftKey,
      );
      expect(draftAfterSuccess).toBeNull();

      await page.unroute("**/api/attempts");
      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-06: 00:00 auto-submit flow & error recovery preserving localStorage draft", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page, [500]);

    try {
      // (a) Normal 00:00 auto-submit
      await page.clock.install();
      let postCountA = 0;
      page.on("request", (req) => {
        if (
          req.method() === "POST" &&
          req.url().endsWith("/api/attempts")
        ) {
          postCountA += 1;
        }
      });

      await page.goto("/practice/ancient-obsidian-maritime-networks");
      await page.getByTestId("choice-1-C").click();
      await page.getByTestId("slot-input-10").fill("neutron activation");
      await page.clock.fastForward(1_205_000);

      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });
      expect(postCountA).toBe(1);
      await expect(page.getByTestId("result-expired-notice")).toBeVisible();
      await expect(page.getByTestId("result-raw-score")).toHaveText("2/13");
      await expect(page.getByTestId("result-time-spent")).toHaveText("20:00");

      // (b) 00:00 auto-submit when API returns 500 -> rigid TimerExpiredDialog + retry succeeds
      const draftKey =
        "ielts-studio-exam-draft-v1:ancient-obsidian-maritime-networks:passage-1";
      let failExpiredOnce = true;
      await page.route("**/api/attempts", async (route) => {
        if (route.request().method() !== "POST") {
          await route.continue();
          return;
        }
        if (failExpiredOnce) {
          failExpiredOnce = false;
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: "Lỗi mạng khi tự động thu bài." }),
          });
          return;
        }
        await route.continue();
      });

      await page.goto("/practice/ancient-obsidian-maritime-networks");
      await page.getByTestId("choice-1-C").click();
      await page.getByTestId("slot-input-10").fill("neutron activation");

      // Ensure draft is stored before 00:00
      const savedBeforeExpire = await page.evaluate(
        (k) => window.localStorage.getItem(k),
        draftKey,
      );
      expect(savedBeforeExpire).not.toBeNull();

      await page.clock.fastForward(1_205_000);

      const expiredDialog = page.getByTestId("timer-expired-dialog");
      await expect(expiredDialog).toBeVisible();
      await expect(page.getByTestId("expired-submit-error")).toContainText(
        "Lỗi mạng khi tự động thu bài.",
      );
      await expect(page.getByTestId("slot-input-10")).toBeDisabled();

      // Rigid modal: Escape & outside click do NOT close
      await page.keyboard.press("Escape");
      await expect(expiredDialog).toBeVisible();
      await page.mouse.click(10, 10);
      await expect(expiredDialog).toBeVisible();

      // Draft still preserved in localStorage
      const savedOnError = await page.evaluate(
        (k) => window.localStorage.getItem(k),
        draftKey,
      );
      expect(savedOnError).not.toBeNull();

      // Click Retry -> succeeds -> draft cleared -> /result/[attemptId]
      await page.getByTestId("expired-retry-submit-btn").click();
      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });
      await expect(page.getByTestId("result-expired-notice")).toBeVisible();
      await expect(page.getByTestId("result-raw-score")).toHaveText("2/13");

      const draftClearedAfterRetry = await page.evaluate(
        (k) => window.localStorage.getItem(k),
        draftKey,
      );
      expect(draftClearedAfterRetry).toBeNull();

      await page.unroute("**/api/attempts");
      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-07: Polite 404 result page & Zero Answer Leakage verification", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page, [404]);

    const res404 = await page.goto("/result/attempt-khong-ton-tai-xyz");
    expect(res404?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Không tìm thấy kết quả bài thi" }),
    ).toBeVisible();

    const landmarks = await page.evaluate(() => ({
      headers: document.querySelectorAll("header").length,
      mains: document.querySelectorAll("main").length,
      footers: document.querySelectorAll("footer").length,
    }));
    expect(landmarks).toEqual({ headers: 1, mains: 1, footers: 1 });

    await page.getByTestId("result-not-found-home").click();
    await expect(page).toHaveURL(/\/$/);

    // Zero Answer Leakage on /practice/academic-full-test-01
    const practiceRes = await request.get("/practice/academic-full-test-01");
    expect(practiceRes.status()).toBe(200);
    const html = await practiceRes.text();
    expect(html).not.toContain("acceptedAnswers");
    expect(html).not.toContain('"explanation"');
    expect(html).not.toContain("evidenceQuote");
    expect(html).not.toContain("evidenceParagraphLabel");

    telemetry.assertHealthy();
  });

  test("TC-08: Desktop & Mobile 0px overflow with unbroken long answer, unique DOM testids, and 100% score positive state", async ({
    page,
    request,
  }) => {
    const telemetry = attachTelemetry(page);

    try {
      // (a) Long unbroken 85-char answer string -> check 0px overflow on 1440x900 & 390x844
      const longUnbroken =
        "supercalifragilisticexpialidociousverylongcontinuouswordwithoutanyspacesatall1234567890";
      const longRes = await request.post("/api/attempts", {
        data: {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 180,
          answers: {
            "1": "C",
            "10": longUnbroken,
          },
          flaggedQuestions: [10],
        },
      });
      expect(longRes.status()).toBe(201);
      const longJson = (await longRes.json()) as { attemptId: string };

      for (const vp of [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ]) {
        await page.setViewportSize(vp);
        await page.goto(`/result/${longJson.attemptId}`);
        await expect(
          page.getByTestId("result-user-answer-10"),
        ).toContainText(longUnbroken);
        await assertNoHorizontalOverflow(page);

        // Single-DOM guarantee: each status badge testid appears exactly once
        await expect(
          page.getByTestId("result-status-badge-10"),
        ).toHaveCount(1);
      }

      // (b) 100% score attempt -> NO "Cần ôn luyện thêm" weak label
      const perfectRes = await request.post("/api/attempts", {
        data: {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 420,
          answers: {
            "1": "C",
            "2": "B",
            "3": "F",
            "4": "A",
            "5": "E",
            "6": "B",
            "7": "A",
            "8": "E",
            "9": "D",
            "10": "neutron activation",
            "11": "Melos",
            "12": "double-hulled outrigger",
            "13": "edge damage",
          },
          flaggedQuestions: [],
        },
      });
      expect(perfectRes.status()).toBe(201);
      const perfectJson = (await perfectRes.json()) as { attemptId: string };

      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`/result/${perfectJson.attemptId}`);
      await expect(page.getByTestId("result-band-score")).toHaveText("9.0");
      await expect(page.getByTestId("result-accuracy")).toHaveText("100.0%");
      await expect(
        page.getByText("Hoàn thành xuất sắc mọi dạng bài"),
      ).toBeVisible();
      await expect(
        page.locator('[data-testid^="result-weakest-badge-"]'),
      ).toHaveCount(0);

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });
});
