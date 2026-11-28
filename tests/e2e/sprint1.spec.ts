import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

const TEST_ENV = {
  ...process.env,
  DATABASE_URL: "file:./test.db",
};

function attachTelemetry(
  page: Page,
  allowStatusCodes: number[] = [],
) {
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
      expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
      expect(pageErrors, `Page errors: ${pageErrors.join(" | ")}`).toEqual([]);
      expect(failedRequests, `Unexpected HTTP >= 400: ${failedRequests.join(" | ")}`).toEqual([]);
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

test.describe("Sprint 1 E2E Verification (TC-04 .. TC-08)", () => {
  test("TC-04: SSR HTML and RSC payload contain zero answer/explanation/evidence leakage", async ({
    request,
  }) => {
    const routes = [
      "/",
      "/practice/academic-full-test-01",
      "/practice/academic-full-test-01?passage=1",
    ];

    for (const route of routes) {
      const res = await request.get(route);
      expect(res.status()).toBe(200);
      const html = await res.text();

      expect(html).not.toContain("acceptedAnswers");
      expect(html).not.toContain("acceptedAnswersJson");
      expect(html).not.toContain('"explanation"');
      expect(html).not.toContain("evidenceQuote");
      expect(html).not.toContain("evidenceParagraphLabel");
      expect(html).not.toContain("Đoạn A khẳng định hơn 3/4");
    }
  });

  test("TC-05: Home test library filters, topic, status, and both Empty States at 1440x900", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page);

    await page.goto("/");
    await expect(
      page.getByTestId("test-card-academic-full-test-01"),
    ).toBeVisible();
    await expect(
      page.getByTestId("test-card-ancient-obsidian-maritime-networks"),
    ).toBeVisible();
    await expect(
      page.getByTestId("test-card-mycorrhizal-forest-communication"),
    ).toBeVisible();

    // Filter by mode: Passage lẻ
    await page.getByRole("button", { name: "Passage lẻ", exact: true }).click();
    await expect(
      page.getByTestId("test-card-academic-full-test-01"),
    ).toBeHidden();
    await expect(
      page.getByTestId("test-card-ancient-obsidian-maritime-networks"),
    ).toBeVisible();
    await expect(
      page.getByTestId("test-card-mycorrhizal-forest-communication"),
    ).toBeVisible();

    // Filter by mode: Full Test
    await page.getByRole("button", { name: "Full Test", exact: true }).click();
    await expect(
      page.getByTestId("test-card-academic-full-test-01"),
    ).toBeVisible();
    await expect(
      page.getByTestId("test-card-ancient-obsidian-maritime-networks"),
    ).toBeHidden();

    // Reset back to All modes
    await page.getByRole("button", { name: "Tất cả", exact: true }).first().click();

    // Filter by question type + topic
    await page
      .locator("#filter-question-type")
      .selectOption("MATCHING_HEADINGS");
    await expect(
      page.getByTestId("test-card-ancient-obsidian-maritime-networks"),
    ).toBeHidden();
    await expect(
      page.getByTestId("test-card-mycorrhizal-forest-communication"),
    ).toBeVisible();

    await page.locator("#filter-topic").selectOption("Botany & Ecology");
    await expect(
      page.getByTestId("test-card-academic-full-test-01"),
    ).toBeHidden();
    await expect(
      page.getByTestId("test-card-mycorrhizal-forest-communication"),
    ).toBeVisible();

    // Clear filters and test search
    await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
    await page.locator("#test-search-input").fill("Obsidian");
    await expect(
      page.getByTestId("test-card-ancient-obsidian-maritime-networks"),
    ).toBeVisible();
    await expect(
      page.getByTestId("test-card-academic-full-test-01"),
    ).toBeHidden();

    // No match search -> Empty State
    await page.locator("#test-search-input").fill("khong-co-ket-qua-xyz");
    await expect(
      page.getByText("Không tìm thấy đề phù hợp với bộ lọc hiện tại"),
    ).toBeVisible();
    await page
      .getByRole("region", { name: "Không tìm thấy đề phù hợp" })
      .getByRole("button", { name: "Xóa bộ lọc" })
      .click();

    // Filter COMPLETED when 0 COMPLETED attempts exist -> Empty State
    await page.getByRole("button", { name: "Đã làm", exact: true }).click();
    await expect(
      page.getByText("Không tìm thấy đề phù hợp với bộ lọc hiện tại"),
    ).toBeVisible();
    await page
      .getByRole("region", { name: "Không tìm thấy đề phù hợp" })
      .getByRole("button", { name: "Xóa bộ lọc" })
      .click();
    await expect(
      page.getByTestId("test-card-academic-full-test-01"),
    ).toBeVisible();

    // Test 0-test Empty DB state (and immediately restore seed in finally)
    try {
      execSync(
        'npx tsx -e "import { PrismaClient } from \'@prisma/client\'; const p = new PrismaClient(); p.test.deleteMany().then(() => p.$disconnect());"',
        {
          stdio: "pipe",
          env: TEST_ENV,
        },
      );
      await page.reload();
      await expect(
        page.getByText("Kho đề hiện chưa có bài đọc nào"),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Nạp đề JSON" }).last(),
      ).toHaveAttribute("href", "/import");
    } finally {
      execSync("npx tsx prisma/seed.ts", {
        stdio: "pipe",
        env: TEST_ENV,
      });
    }

    telemetry.assertHealthy();
  });

  test("TC-06: Detail modal responsiveness (1440x900 & 390x844) and deterministic ?passage= handling", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page, [404]);

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");

      const fullCard = page.getByTestId("test-card-academic-full-test-01");
      await fullCard.getByRole("button", { name: "Chi tiết đề" }).click();

      const dialog = page.locator("dialog[open]");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Passage 1", { exact: true })).toBeVisible();
      await expect(dialog.getByText("Passage 2", { exact: true })).toBeVisible();
      await expect(dialog.getByText("Passage 3", { exact: true })).toBeVisible();

      const fullBtn = dialog.getByRole("link", { name: /Thi Full Test/ });
      await expect(fullBtn).toBeVisible();
      const box = await fullBtn.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      }

      await assertNoHorizontalOverflow(page);

      if (vp.width === 1440) {
        await dialog.getByRole("link", { name: /Luyện Passage 2/ }).click();
        await expect(page).toHaveURL(
          /\/practice\/academic-full-test-01\?passage=2$/,
        );
        await expect(
          page.getByText("Luyện riêng Passage 2 (từ Full Test)"),
        ).toBeVisible();
        await expect(
          page.getByTestId("passage-warning-banner"),
        ).toHaveCount(0);
      } else {
        await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
        await expect(dialog).toBeHidden();
      }
    }

    // Invalid ?passage= fallbacks
    for (const badUrl of [
      "/practice/academic-full-test-01?passage=99",
      "/practice/academic-full-test-01?passage=abc",
      "/practice/academic-full-test-01?passage=1&passage=2",
      "/practice/ancient-obsidian-maritime-networks?passage=2",
    ]) {
      const res = await page.goto(badUrl);
      expect(res?.status()).toBe(200);
      await expect(
        page.getByTestId("passage-warning-banner"),
      ).toBeVisible();
    }

    // Non-existent slug -> 404
    const notFoundRes = await page.goto("/practice/slug-khong-ton-tai");
    expect(notFoundRes?.status()).toBe(404);
    await expect(
      page.getByText("Không tìm thấy đề thi yêu cầu"),
    ).toBeVisible();

    telemetry.assertHealthy();
  });

  test("TC-07: /import workflow, invalid files, dryRun validation, slugConflict, 201 save, and F5 persistence", async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const telemetry = attachTelemetry(page, [400, 409]);

    const tplRes = await request.get("/api/tests/template");
    expect(tplRes.status()).toBe(200);
    const validTemplateText = await tplRes.text();
    const validTemplateObj = JSON.parse(validTemplateText) as Record<
      string,
      any
    >;

    const createdSlugs: string[] = [];

    try {
      await page.goto("/import");
      const fileInput = page.locator("#json-file-input");

      // 1. Upload valid file first to confirm Preview, then upload non-json to test reset
      await fileInput.setInputFiles({
        name: "valid-template.json",
        mimeType: "application/json",
        buffer: Buffer.from(validTemplateText, "utf8"),
      });
      await expect(page.getByTestId("import-preview-panel")).toBeVisible();
      await expect(page.getByText("100% dẫn chứng hợp lệ (13/13 câu)")).toBeVisible();

      // 2. Non-.json file -> error panel & resets old preview
      await fileInput.setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("hello", "utf8"),
      });
      await expect(page.getByTestId("import-error-panel")).toBeVisible();
      await expect(page.getByTestId("import-preview-panel")).toBeHidden();

      // 3. Empty 0-byte .json file -> error
      await fileInput.setInputFiles({
        name: "empty.json",
        mimeType: "application/json",
        buffer: Buffer.alloc(0),
      });
      await expect(page.getByTestId("import-error-panel")).toBeVisible();
      await expect(page.getByText("Tệp JSON bị rỗng")).toBeVisible();

      // 4. Malformed JSON syntax -> error
      await fileInput.setInputFiles({
        name: "broken.json",
        mimeType: "application/json",
        buffer: Buffer.from("{bad json", "utf8"),
      });
      await expect(page.getByTestId("import-error-panel")).toBeVisible();
      await expect(page.getByText("Tệp JSON sai cú pháp.")).toBeVisible();

      // 5. Business rule error (fabricated evidenceQuote) -> 400 error list
      const badEvidenceObj = JSON.parse(validTemplateText) as Record<
        string,
        any
      >;
      badEvidenceObj.passages[0].questionGroups[0].questions[0].evidenceQuote =
        "Fabricated evidence quote missing from text.";
      await fileInput.setInputFiles({
        name: "bad-evidence.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(badEvidenceObj), "utf8"),
      });
      await expect(page.getByTestId("import-error-panel")).toBeVisible();
      await expect(page.getByText(/Passage 1, Câu 1/)).toBeVisible();

      // 6. Upload valid template JSON & save -> 201
      await fileInput.setInputFiles({
        name: "valid-template.json",
        mimeType: "application/json",
        buffer: Buffer.from(validTemplateText, "utf8"),
      });
      await expect(page.getByTestId("import-preview-panel")).toBeVisible();
      await page
        .getByRole("button", { name: "Xác nhận lưu vào Kho đề" })
        .click();

      await expect(page.getByTestId("import-success-panel")).toBeVisible();
      createdSlugs.push(validTemplateObj.slug);
      await expect(
        page.getByRole("link", { name: "Làm thử ngay" }),
      ).toHaveAttribute(
        "href",
        `/practice/${validTemplateObj.slug}`,
      );

      // 7. Re-upload SAME file -> slugConflict detected in dryRun -> test 409 recovery -> use suggestedSlug -> save 201
      await page.getByRole("button", { name: "Nạp đề khác" }).click();
      await fileInput.setInputFiles({
        name: "valid-template-dup.json",
        mimeType: "application/json",
        buffer: Buffer.from(validTemplateText, "utf8"),
      });
      await expect(page.getByTestId("import-preview-panel")).toBeVisible();
      const suggestedSlug = `${validTemplateObj.slug}-2`;
      const suggestBtn = page.getByRole("button", {
        name: `Dùng gợi ý: ${suggestedSlug}`,
      });
      await expect(suggestBtn).toBeVisible();

      // Trigger 409 once before resolving slug directly on UI
      await page
        .getByRole("button", { name: "Xác nhận lưu vào Kho đề" })
        .click();
      await expect(page.getByTestId("import-preview-panel")).toBeVisible();
      await expect(page.locator("#slug-feedback")).toContainText("đã tồn tại");

      await suggestBtn.click();

      await page
        .getByRole("button", { name: "Xác nhận lưu vào Kho đề" })
        .click();
      await expect(page.getByTestId("import-success-panel")).toBeVisible();
      createdSlugs.push(suggestedSlug);

      // 8. Navigate to / and verify F5 reload persistence
      await page.getByRole("link", { name: "Xem trong Kho đề" }).click();
      await expect(page).toHaveURL(/\/$/);
      await expect(
        page.getByTestId(`test-card-${validTemplateObj.slug}`),
      ).toBeVisible();
      await expect(
        page.getByTestId(`test-card-${suggestedSlug}`),
      ).toBeVisible();

      await page.reload();
      await expect(
        page.getByTestId(`test-card-${validTemplateObj.slug}`),
      ).toBeVisible();
      await expect(
        page.getByTestId(`test-card-${suggestedSlug}`),
      ).toBeVisible();
    } finally {
      for (const slug of createdSlugs) {
        await request.delete(`/api/tests/${slug}`);
      }
    }

    telemetry.assertHealthy();
  });

  test("TC-08: Responsive layout & console/network health on 1440x900 and 390x844", async ({
    page,
  }) => {
    const telemetry = attachTelemetry(page);

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);

      for (const url of [
        "/",
        "/import",
        "/practice/academic-full-test-01",
      ]) {
        await page.goto(url);
        await assertNoHorizontalOverflow(page);
      }
    }

    telemetry.assertHealthy();
  });
});
