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

test.describe("Sprint 6 E2E Verification (TC-03 .. TC-09)", () => {
  test.beforeAll(() => {
    clearTestDbAttempts();
  });

  test.afterAll(() => {
    clearTestDbAttempts();
  });

  test("TC-03: StudioHeader 3 links & /history Empty State 1 at 1440x900", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      await page.goto("/");

      await expect(page.getByTestId("nav-library-link")).toHaveAttribute(
        "href",
        "/",
      );
      await expect(page.getByTestId("nav-history-link")).toHaveAttribute(
        "href",
        "/history",
      );
      await expect(page.getByTestId("nav-import-link")).toHaveAttribute(
        "href",
        "/import",
      );
      await expect(page.getByTestId("nav-library-link")).toHaveAttribute(
        "aria-current",
        "page",
      );

      await page.getByTestId("nav-history-link").click();
      await expect(page).toHaveURL(/\/history$/);
      await expect(page.getByTestId("nav-history-link")).toHaveAttribute(
        "aria-current",
        "page",
      );

      const landmarks = await page.evaluate(() => ({
        headers: document.querySelectorAll("header").length,
        mains: document.querySelectorAll("main").length,
        footers: document.querySelectorAll("footer").length,
      }));
      expect(landmarks).toEqual({ headers: 1, mains: 1, footers: 1 });

      await expect(page.getByTestId("history-empty-state")).toBeVisible();
      await expect(page.getByTestId("history-empty-cta")).toHaveAttribute(
        "href",
        "/",
      );
      await page.getByTestId("history-empty-cta").click();
      await expect(page).toHaveURL(/\/$/);

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-04: Home / library integration (single bestAttempt selection, counts, estimation badge & status filters)", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      // 1. Complete Obsidian via real exam UI
      await page.goto("/practice/ancient-obsidian-maritime-networks");
      await page.getByTestId("choice-1-C").click();
      await page.getByTestId("choice-2-B").click();
      await page.getByTestId("slot-input-10").fill("neutron activation");
      await page.getByTestId("submit-exam-btn").click();
      await page.getByTestId("submit-confirm-proceed").click();
      await expect(page).toHaveURL(/\/result\/[a-z0-9-]+$/i, {
        timeout: 15000,
      });

      // 2. Complete ?passage=2 of academic-full-test-01 with high score (11/13)
      const p2Res = await request.post("/api/attempts", {
        data: {
          testSlug: "academic-full-test-01",
          mode: "SINGLE_PASSAGE",
          passageNumber: 2,
          submitReason: "manual",
          timeSpentSeconds: 300,
          answers: {
            "14": "ii",
            "15": "vii",
            "16": "vi",
            "17": "iii",
            "18": "iv",
            "19": "i",
            "20": "C",
            "21": "B",
            "22": "A",
            "23": "A",
            "24": "C",
          },
        },
      });
      expect(p2Res.status()).toBe(201);

      await page.goto("/");
      // Status badge must NOT be a <button> (to preserve Sprint 1 filter button locator)
      const fullBadge = page.getByTestId(
        "test-status-badge-academic-full-test-01",
      );
      await expect(fullBadge).toContainText("Đã làm");
      const badgeTag = await fullBadge.evaluate((el) => el.tagName);
      expect(badgeTag).not.toBe("BUTTON");

      const fullSummaryBefore = page.getByTestId(
        "test-completion-summary-academic-full-test-01",
      );
      await expect(fullSummaryBefore).toContainText("1 lần làm");
      await expect(fullSummaryBefore).toContainText("11/13 câu");
      await expect(fullSummaryBefore).toContainText("Ước lượng P2");

      // 3. Submit an official FULL_TEST on academic-full-test-01 (even with lower Band -> must become bestAttempt!)
      const fullRes = await request.post("/api/attempts", {
        data: {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 600,
          answers: { "1": "TRUE", "2": "FALSE" },
        },
      });
      expect(fullRes.status()).toBe(201);

      await page.reload();
      const fullSummaryAfter = page.getByTestId(
        "test-completion-summary-academic-full-test-01",
      );
      await expect(fullSummaryAfter).toContainText("2 lần làm");
      await expect(fullSummaryAfter).toContainText("2/40 câu");
      await expect(fullSummaryAfter).toContainText("Band 1.5");
      await expect(fullSummaryAfter).not.toContainText("Ước lượng P2");

      const obsidianSummary = page.getByTestId(
        "test-completion-summary-ancient-obsidian-maritime-networks",
      );
      await expect(obsidianSummary).toContainText("1 lần làm");
      await expect(obsidianSummary).toContainText("3/13 câu");

      // Test Completed / Not Started filters
      await page.getByRole("button", { name: "Đã làm", exact: true }).click();
      await expect(
        page.getByTestId("test-card-academic-full-test-01"),
      ).toBeVisible();
      await expect(
        page.getByTestId("test-card-ancient-obsidian-maritime-networks"),
      ).toBeVisible();
      await expect(
        page.getByTestId("test-card-mycorrhizal-forest-communication"),
      ).toBeHidden();

      await page.getByRole("button", { name: "Chưa làm", exact: true }).click();
      await expect(
        page.getByTestId("test-card-mycorrhizal-forest-communication"),
      ).toBeVisible();
      await expect(
        page.getByTestId("test-card-academic-full-test-01"),
      ).toBeHidden();

      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-05: /history 4 KPIs, SVG BandTrendChart (1 point + 0.0 boundary + >= 6 points), cumulative QuestionType ranking & F5 persistence", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      // (a) Single attempt with bandScore = 0.0 edge case
      const zeroRes = await request.post("/api/attempts", {
        data: {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 90,
          answers: {},
        },
      });
      expect(zeroRes.status()).toBe(201);

      await page.goto("/history");
      await expect(page.getByTestId("history-kpi-total")).toContainText("1");
      await expect(page.getByTestId("history-kpi-avg-band")).toContainText(
        "0.0",
      );
      const singleCircle = page.locator('[data-band-point="1"]');
      await expect(singleCircle).toHaveCount(1);
      const circleCheck = await singleCircle.evaluate((el) => {
        const cx = Number(el.getAttribute("cx"));
        const cy = Number(el.getAttribute("cy"));
        return { cx, cy, finite: Number.isFinite(cx) && Number.isFinite(cy) };
      });
      expect(circleCheck.finite).toBe(true);
      expect(circleCheck.cy).toBeLessThanOrEqual(240 - 16);
      expect(circleCheck.cy).toBeGreaterThanOrEqual(16);

      // (b) Add 5 more attempts (total 6: mixed FULL_TEST official & SINGLE_PASSAGE estimated)
      const payloads = [
        {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 600,
          answers: { "1": "TRUE", "2": "FALSE", "7": "luminous bacteria" },
        },
        {
          testSlug: "academic-full-test-01",
          mode: "SINGLE_PASSAGE",
          passageNumber: 2,
          submitReason: "manual",
          timeSpentSeconds: 300,
          answers: { "14": "ii", "15": "v", "20": "C", "23": "A", "24": "C" },
        },
        {
          testSlug: "mycorrhizal-forest-communication",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 240,
          answers: { "1": "vii" },
        },
        {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 900,
          answers: {
            "1": "TRUE",
            "2": "FALSE",
            "3": "NOT GIVEN",
            "4": "TRUE",
            "5": "FALSE",
            "6": "TRUE",
            "7": "luminous bacteria",
            "8": "counter-illumination",
          },
        },
        {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 360,
          answers: {
            "1": "C",
            "2": "B",
            "3": "F",
            "4": "A",
            "5": "E",
            "10": "neutron activation",
            "11": "Melos",
            "12": "double-hulled outrigger",
            "13": "edge damage",
          },
        },
      ];

      for (const body of payloads) {
        const res = await request.post("/api/attempts", { data: body });
        expect(res.status()).toBe(201);
      }

      // F5 reload persistence on /history
      await page.reload();
      await expect(page.getByTestId("history-kpi-total")).toContainText("6");
      await expect(page.getByTestId("history-kpi-total")).toContainText(
        "2 Full Test · 4 Passage lẻ",
      );
      await expect(page.getByTestId("history-kpi-avg-band")).toContainText(
        "2 chính thức · 4 ước lượng",
      );

      // Trend chart renders 6 points & distinguishes official vs estimated
      await expect(page.locator("[data-band-point]")).toHaveCount(6);
      await expect(
        page.getByTestId("history-trend-point-2"),
      ).toHaveAttribute("data-band-type", "official");
      await expect(
        page.getByTestId("history-trend-point-3"),
      ).toHaveAttribute("data-band-type", "estimated");
      await page.getByTestId("history-trend-point-2").click();
      await expect(
        page.getByTestId("history-trend-selected-detail"),
      ).toContainText("Chính thức");

      // Cumulative QuestionType stats show weakest badge
      await expect(
        page.getByTestId("history-question-type-stats"),
      ).toBeVisible();
      await expect(
        page.locator('[data-testid^="history-weakest-badge-"]').first(),
      ).toBeVisible();

      // (c) Verify 100% score alone shows zero weak badges
      clearTestDbAttempts();
      const perfectRes = await request.post("/api/attempts", {
        data: {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 300,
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
        },
      });
      expect(perfectRes.status()).toBe(201);
      await page.reload();
      await expect(
        page.getByText("Hoàn thành xuất sắc mọi dạng bài"),
      ).toBeVisible();
      await expect(
        page.locator('[data-testid^="history-weakest-badge-"]'),
      ).toHaveCount(0);

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-06: /history search, mode filters, 4 sort options & Empty State 2", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      const attObsidianLow = await request.post("/api/attempts", {
        data: {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 120,
          answers: { "1": "C" }, // 1/13, low Band
        },
      });
      const { attemptId: obsidianLowId } =
        (await attObsidianLow.json()) as { attemptId: string };

      const attFullMid = await request.post("/api/attempts", {
        data: {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 500,
          answers: {
            "1": "TRUE",
            "2": "FALSE",
            "3": "FALSE",
            "4": "NOT GIVEN",
            "5": "TRUE",
            "6": "FALSE",
            "7": "luminous bacteria",
            "8": "counter-illumination",
            "9": "blue mucus",
            "10": "700",
            "11": "dissolved oxygen",
            "12": "ten minutes",
            "13": "470 nanometres",
            "14": "ii",
            "15": "vii",
            "16": "vi",
          }, // 16/40 -> score=16, Band 5.0
        },
      });
      const { attemptId: fullMidId } = (await attFullMid.json()) as {
        attemptId: string;
      };

      const attMycoHighBand = await request.post("/api/attempts", {
        data: {
          testSlug: "mycorrhizal-forest-communication",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          submitReason: "manual",
          timeSpentSeconds: 400,
          answers: {
            "1": "iv",
            "2": "i",
            "3": "vi",
            "4": "v",
            "5": "ii",
            "6": "FALSE",
            "7": "TRUE",
            "8": "FALSE",
            "9": "NOT GIVEN",
            "10": "TRUE",
            "11": "root hairs",
            "12": "defensive enzymes",
            "13": "fungal tissue",
            "14": "biological markets",
          }, // 14/14 -> score=14, Band 9.0
        },
      });
      const { attemptId: mycoHighId } = (await attMycoHighBand.json()) as {
        attemptId: string;
      };

      await page.goto("/history");
      const cards = page.locator('[data-testid^="history-attempt-card-"]');
      await expect(cards).toHaveCount(3);

      // Mode filters
      await page.getByTestId("history-filter-mode-FULL_TEST").click();
      await expect(cards).toHaveCount(1);
      await expect(
        page.getByTestId(`history-attempt-card-${fullMidId}`),
      ).toBeVisible();

      await page.getByTestId("history-filter-mode-SINGLE_PASSAGE").click();
      await expect(cards).toHaveCount(2);

      await page.getByTestId("history-filter-mode-ALL").click();
      await expect(cards).toHaveCount(3);

      // Search
      await page.getByTestId("history-search-input").fill("Obsidian");
      await expect(cards).toHaveCount(1);
      await expect(
        page.getByTestId(`history-attempt-card-${obsidianLowId}`),
      ).toBeVisible();

      // Empty State 2 + reset
      await page.getByTestId("history-search-input").fill("khong-co-ket-qua");
      await expect(page.getByTestId("history-filter-empty")).toBeVisible();
      await page.getByTestId("history-empty-reset-filters").click();
      await expect(cards).toHaveCount(3);

      // Sort options (all 4 produce distinct orderings!)
      await page.getByTestId("history-sort-select").selectOption("oldest");
      await expect(cards.first()).toHaveAttribute(
        "data-testid",
        `history-attempt-card-${obsidianLowId}`,
      );

      await page.getByTestId("history-sort-select").selectOption("highest_band");
      await expect(cards.first()).toHaveAttribute(
        "data-testid",
        `history-attempt-card-${mycoHighId}`,
      );

      await page.getByTestId("history-sort-select").selectOption("highest_score");
      await expect(cards.first()).toHaveAttribute(
        "data-testid",
        `history-attempt-card-${fullMidId}`,
      );

      await page.getByTestId("history-sort-select").selectOption("newest");
      await expect(cards.first()).toHaveAttribute(
        "data-testid",
        `history-attempt-card-${mycoHighId}`,
      );

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-07: Open Split-Screen Review from /history & Smart ?retake=1 flow (draft isolation + empty F5 + subsequent F5 resume)", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    try {
      const p2Res = await request.post("/api/attempts", {
        data: {
          testSlug: "academic-full-test-01",
          mode: "SINGLE_PASSAGE",
          passageNumber: 2,
          submitReason: "manual",
          timeSpentSeconds: 240,
          answers: { "14": "ii", "25": "wrong" },
          highlights: [
            {
              id: "hl-hist-1",
              passageNumber: 2,
              paragraphIndex: 0,
              startOffset: 0,
              endOffset: 24,
              color: "yellow",
            },
          ],
        },
      });
      expect(p2Res.status()).toBe(201);
      const { attemptId } = (await p2Res.json()) as { attemptId: string };

      await page.goto("/history");

      // (a) Open Review 2-col directly from history card
      await expect(
        page.getByTestId(`history-review-link-${attemptId}`),
      ).toHaveAttribute("href", `/result/${attemptId}?view=review`);
      await page.getByTestId(`history-review-link-${attemptId}`).click();
      await expect(page).toHaveURL(new RegExp(`/result/${attemptId}\\?view=review$`));
      await expect(page.getByTestId("review-split-workspace")).toBeVisible();
      await expect(
        page.locator('[data-highlight-id="hl-hist-1"]'),
      ).toBeVisible();
      await page.getByTestId("review-view-evidence-14").click();
      await expectElementInScrollContainerViewport(
        page.getByTestId("review-passage-scroll-container"),
        page.getByTestId("evidence-badge-14"),
      );

      // (b) Pre-seed BOTH :passage-2 draft and unrelated :full draft in localStorage
      await page.goto("/history");
      await page.evaluate(() => {
        window.localStorage.setItem(
          "ielts-studio-exam-draft-v1:academic-full-test-01:passage-2",
          JSON.stringify({
            version: 1,
            testSlug: "academic-full-test-01",
            scopeKey: "passage-2",
            answers: { "14": "i" },
            flaggedQuestions: [14],
            highlights: [],
            remainingSeconds: 600,
            activePassageNumber: 2,
            activeQuestionNumber: 14,
            updatedAt: new Date().toISOString(),
          }),
        );
        window.localStorage.setItem(
          "ielts-studio-exam-draft-v1:academic-full-test-01:full",
          JSON.stringify({
            version: 1,
            testSlug: "academic-full-test-01",
            scopeKey: "full",
            answers: { "1": "TRUE" },
            flaggedQuestions: [],
            highlights: [],
            remainingSeconds: 3000,
            activePassageNumber: 1,
            activeQuestionNumber: 1,
            updatedAt: new Date().toISOString(),
          }),
        );
      });

      const retakeLink = page.getByTestId(`history-retake-link-${attemptId}`);
      await expect(retakeLink).toHaveAttribute(
        "href",
        "/practice/academic-full-test-01?passage=2&retake=1",
      );
      await retakeLink.click();

      // URL preserves ?passage=2 and strips retake=1 cleanly
      await expect(page).toHaveURL(
        /\/practice\/academic-full-test-01\?passage=2$/,
      );
      await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);
      await expect(page.getByTestId("exam-timer-display")).toHaveText("20:00");
      await expect(page.getByTestId("palette-answered-summary")).toHaveText(
        "Đã làm 0/13 câu",
      );
      await expect(page.getByTestId("question-select-14")).toHaveValue("");

      // Unrelated :full draft MUST remain intact
      const fullDraftPreserved = await page.evaluate(() =>
        window.localStorage.getItem(
          "ielts-studio-exam-draft-v1:academic-full-test-01:full",
        ),
      );
      expect(fullDraftPreserved).not.toBeNull();

      // (c) Immediate F5 with 0 interactions -> NO ResumeDraftDialog
      await page.reload();
      await expect(page.getByTestId("resume-draft-dialog")).toHaveCount(0);
      await expect(page.getByTestId("exam-timer-display")).toHaveText("20:00");

      // (d) Answer Q14 -> F5 a 2nd time -> ResumeDraftDialog appears & restores new answer
      await page.getByTestId("question-select-14").selectOption("ii");
      await page.reload();
      await expect(page.getByTestId("resume-draft-dialog")).toBeVisible();
      await page.getByTestId("resume-draft-continue").click();
      await expect(page.getByTestId("question-select-14")).toHaveValue("ii");

      await page.evaluate(() => window.localStorage.clear());
      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-08: Mobile 390x844 — StudioHeader 3 links, /history with >= 8 attempts X-axis thinning & Review filter flex-wrap fix", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const telemetry = attachTelemetry(page);

    try {
      let lastAttemptId = "";
      for (let i = 0; i < 8; i += 1) {
        const res = await request.post("/api/attempts", {
          data: {
            testSlug:
              i % 2 === 0
                ? "ancient-obsidian-maritime-networks"
                : "academic-full-test-01",
            mode: i % 2 === 0 ? "SINGLE_PASSAGE" : "FULL_TEST",
            passageNumber: null,
            submitReason: "manual",
            timeSpentSeconds: 120 + i * 20,
            answers: i % 2 === 0 ? { "1": "C" } : { "1": "TRUE", "2": "TRUE" },
            flaggedQuestions: [2],
          },
        });
        expect(res.status()).toBe(201);
        const json = (await res.json()) as { attemptId: string };
        lastAttemptId = json.attemptId;
      }

      // Check 3 routes on Mobile 390x844
      for (const route of ["/", "/history", "/import"]) {
        await page.goto(route);
        await assertNoHorizontalOverflow(page);

        // Verify StudioHeader 3 links visible, single-line text, no overflow
        for (const testId of [
          "nav-library-link",
          "nav-history-link",
          "nav-import-link",
        ]) {
          const link = page.getByTestId(testId);
          await expect(link).toBeVisible();
          const box = await link.boundingBox();
          expect(box).not.toBeNull();
          if (box) {
            expect(box.x + box.width).toBeLessThanOrEqual(390);
            expect(box.height).toBeLessThanOrEqual(46);
          }
        }
      }

      // On /history with 8 attempts: check thinned X-axis labels (<= 7, keeps #1 and #8) & no NaN
      await page.goto("/history");
      await expect(page.locator("[data-band-point]")).toHaveCount(8);
      const xLabels = await page
        .locator("[data-xaxis-label]")
        .evaluateAll((els) =>
          els.map((el) => Number(el.getAttribute("data-xaxis-label"))),
        );
      expect(xLabels.length).toBeLessThanOrEqual(7);
      expect(xLabels[0]).toBe(1);
      expect(xLabels[xLabels.length - 1]).toBe(8);
      await assertNoHorizontalOverflow(page);

      // Verify Sprint 5 review filter pill flex-wrap fix on 390x844
      await page.goto(`/result/${lastAttemptId}?view=review`);
      await page.getByTestId("review-mobile-tab-questions").click();
      await assertNoHorizontalOverflow(page);

      const filterGroup = page.getByRole("group", {
        name: "Lọc danh sách câu hỏi giải thích",
      });
      const groupAudit = await filterGroup.evaluate((el) => ({
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        flexWrap: getComputedStyle(el).flexWrap,
      }));
      expect(groupAudit.flexWrap).toBe("wrap");
      expect(groupAudit.scrollWidth).toBeLessThanOrEqual(
        groupAudit.clientWidth,
      );

      const flaggedFilterBox = await page
        .getByTestId("review-filter-flagged")
        .boundingBox();
      expect(flaggedFilterBox).not.toBeNull();
      if (flaggedFilterBox) {
        expect(flaggedFilterBox.x + flaggedFilterBox.width).toBeLessThanOrEqual(
          390,
        );
      }

      telemetry.assertHealthy();
    } finally {
      clearTestDbAttempts();
    }
  });

  test("TC-09: Zero Answer Leakage across /, /history, /practice/[slug], /api/tests & /api/attempts", async ({
    request,
  }) => {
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

      for (const endpoint of [
        "/",
        "/history",
        "/practice/academic-full-test-01",
        "/api/tests",
        "/api/tests/academic-full-test-01",
        "/api/attempts",
      ]) {
        const res = await request.get(endpoint);
        expect(res.status()).toBe(200);
        const bodyText = await res.text();
        expect(bodyText).not.toContain("acceptedAnswers");
        expect(bodyText).not.toContain("acceptedAnswersJson");
        expect(bodyText).not.toContain('"explanation"');
        expect(bodyText).not.toContain("evidenceQuote");
        expect(bodyText).not.toContain("evidenceParagraphLabel");
      }
    } finally {
      clearTestDbAttempts();
    }
  });
});