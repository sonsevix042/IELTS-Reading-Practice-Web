import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Isolate integration tests to prisma/test.db BEFORE loading Prisma Client
process.env.DATABASE_URL = "file:./test.db";

describe("Integration: Idempotent Seed, API Contracts & Zero Answer Leakage (TC-02, TC-03, TC-04)", () => {
  let prisma: typeof import("@/lib/prisma").prisma;
  let runSeed: typeof import("../../prisma/seed").runSeed;
  let getTests: typeof import("@/app/api/tests/route").GET;
  let getTemplate: typeof import("@/app/api/tests/template/route").GET;
  let importTest: typeof import("@/app/api/tests/import/route").POST;
  let getTestBySlug: typeof import("@/app/api/tests/[slug]/route").GET;
  let deleteTestBySlug: typeof import("@/app/api/tests/[slug]/route").DELETE;
  let IELTS_READING_JSON_TEMPLATE: typeof import("@/lib/test-template").IELTS_READING_JSON_TEMPLATE;

  beforeAll(async () => {
    const prismaDir = path.resolve(process.cwd(), "prisma");
    for (const file of fs.readdirSync(prismaDir)) {
      if (file.startsWith("test.db")) {
        fs.rmSync(path.join(prismaDir, file), { force: true });
      }
    }

    execSync("npx prisma db push --skip-generate --accept-data-loss", {
      stdio: "pipe",
      env: { ...process.env, DATABASE_URL: "file:./test.db" },
    });

    ({ prisma } = await import("@/lib/prisma"));
    ({ runSeed } = await import("../../prisma/seed"));
    ({ GET: getTests } = await import("@/app/api/tests/route"));
    ({ GET: getTemplate } = await import("@/app/api/tests/template/route"));
    ({ POST: importTest } = await import("@/app/api/tests/import/route"));
    ({ GET: getTestBySlug, DELETE: deleteTestBySlug } = await import(
      "@/app/api/tests/[slug]/route"
    ));
    ({ IELTS_READING_JSON_TEMPLATE } = await import("@/lib/test-template"));
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  it("TC-02: runs seed twice idempotently and preserves user-imported isSeeded=false tests", async () => {
    const first = await runSeed();
    expect(first.seededSlugs.length).toBeGreaterThanOrEqual(3);

    // Import a custom test before running seed the 2nd time
    const customPayload = JSON.parse(
      JSON.stringify(IELTS_READING_JSON_TEMPLATE),
    ) as Record<string, unknown>;
    customPayload.slug = "custom-user-preserved-test";

    const importReq = new NextRequest("http://localhost:3100/api/tests/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(customPayload),
    });
    const importRes = await importTest(importReq);
    expect(importRes.status).toBe(201);

    const beforeCounts = {
      tests: await prisma.test.count(),
      passages: await prisma.passage.count(),
      questions: await prisma.question.count(),
    };

    const second = await runSeed();
    expect(second.seededSlugs).toEqual(first.seededSlugs);

    const afterCounts = {
      tests: await prisma.test.count(),
      passages: await prisma.passage.count(),
      questions: await prisma.question.count(),
    };

    expect(afterCounts).toEqual(beforeCounts);

    const preserved = await prisma.test.findUnique({
      where: { slug: "custom-user-preserved-test" },
      select: { isSeeded: true },
    });
    expect(preserved?.isSeeded).toBe(false);

    // Cleanup custom fixture
    const delRes = await deleteTestBySlug(
      new Request("http://localhost:3100/api/tests/custom-user-preserved-test"),
      { params: Promise.resolve({ slug: "custom-user-preserved-test" }) },
    );
    expect(delRes.status).toBe(200);
  });

  it("TC-03: enforces API status codes 200, 201, 400, 403, 404, 409, 413 cleanly", async () => {
    // GET /api/tests valid + invalid enum query params
    const listRes = await getTests(
      new NextRequest("http://localhost:3100/api/tests?mode=FULL_TEST"),
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { tests: unknown[] };
    expect(listJson.tests.length).toBeGreaterThanOrEqual(1);

    for (const badQuery of [
      "mode=INVALID",
      "questionType=XYZ",
      "status=WRONG",
    ]) {
      const badRes = await getTests(
        new NextRequest(`http://localhost:3100/api/tests?${badQuery}`),
      );
      expect(badRes.status).toBe(400);
    }

    // GET /api/tests/template
    const tplRes = await getTemplate();
    expect(tplRes.status).toBe(200);
    const tplText = await tplRes.text();

    // GET /api/tests/[slug] valid and 404
    const detailRes = await getTestBySlug(
      new Request("http://localhost:3100/api/tests/academic-full-test-01"),
      { params: Promise.resolve({ slug: "academic-full-test-01" }) },
    );
    expect(detailRes.status).toBe(200);

    const notFoundRes = await getTestBySlug(
      new Request("http://localhost:3100/api/tests/khong-ton-tai"),
      { params: Promise.resolve({ slug: "khong-ton-tai" }) },
    );
    expect(notFoundRes.status).toBe(404);

    // POST /api/tests/import: empty body, syntax error, array [], >2MB
    for (const badBody of ["", "{bad json", "[]"]) {
      const badReq = new NextRequest("http://localhost:3100/api/tests/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: badBody,
      });
      const badRes = await importTest(badReq);
      expect(badRes.status).toBe(400);
    }

    const hugeBody = " ".repeat(2 * 1024 * 1024 + 64);
    const hugeReq = new NextRequest("http://localhost:3100/api/tests/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: hugeBody,
    });
    const hugeRes = await importTest(hugeReq);
    expect(hugeRes.status).toBe(413);

    // Valid import -> 201
    const createRes = await importTest(
      new NextRequest("http://localhost:3100/api/tests/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: tplText,
      }),
    );
    expect(createRes.status).toBe(201);

    // dryRun on duplicate slug -> 200 with slugConflict & suggestedSlug
    const dryConflictRes = await importTest(
      new NextRequest("http://localhost:3100/api/tests/import?dryRun=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: tplText,
      }),
    );
    expect(dryConflictRes.status).toBe(200);
    const dryConflictJson = (await dryConflictRes.json()) as {
      preview: { slugConflict?: boolean; suggestedSlug?: string };
    };
    expect(dryConflictJson.preview.slugConflict).toBe(true);
    expect(dryConflictJson.preview.suggestedSlug).toBe(
      "sample-urban-rooftop-biodiversity-2",
    );

    // Save on duplicate slug -> 409
    const conflictRes = await importTest(
      new NextRequest("http://localhost:3100/api/tests/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: tplText,
      }),
    );
    expect(conflictRes.status).toBe(409);

    // DELETE seeded -> 403, missing -> 404, user-imported -> 200
    const delSeedRes = await deleteTestBySlug(
      new Request("http://localhost:3100/api/tests/academic-full-test-01"),
      { params: Promise.resolve({ slug: "academic-full-test-01" }) },
    );
    expect(delSeedRes.status).toBe(403);

    const delMissingRes = await deleteTestBySlug(
      new Request("http://localhost:3100/api/tests/missing-slug"),
      { params: Promise.resolve({ slug: "missing-slug" }) },
    );
    expect(delMissingRes.status).toBe(404);

    const delUserRes = await deleteTestBySlug(
      new Request(
        "http://localhost:3100/api/tests/sample-urban-rooftop-biodiversity",
      ),
      {
        params: Promise.resolve({
          slug: "sample-urban-rooftop-biodiversity",
        }),
      },
    );
    expect(delUserRes.status).toBe(200);
  });

  it("TC-04: guarantees Zero Answer Leakage across GET and POST API payloads", async () => {
    const listRes = await getTests(
      new NextRequest("http://localhost:3100/api/tests"),
    );
    const listText = await listRes.text();

    const detailRes = await getTestBySlug(
      new Request("http://localhost:3100/api/tests/academic-full-test-01"),
      { params: Promise.resolve({ slug: "academic-full-test-01" }) },
    );
    const detailText = await detailRes.text();

    const uniquePayload = JSON.parse(
      JSON.stringify(IELTS_READING_JSON_TEMPLATE),
    ) as Record<string, unknown>;
    uniquePayload.slug = "zero-leak-check-temp";
    const importRes = await importTest(
      new NextRequest("http://localhost:3100/api/tests/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(uniquePayload),
      }),
    );
    expect(importRes.status).toBe(201);
    const importText = await importRes.text();

    for (const payloadText of [listText, detailText, importText]) {
      expect(payloadText).not.toContain("acceptedAnswers");
      expect(payloadText).not.toContain("acceptedAnswersJson");
      expect(payloadText).not.toContain('"explanation"');
      expect(payloadText).not.toContain("evidenceQuote");
      expect(payloadText).not.toContain("evidenceParagraphLabel");
      expect(payloadText).not.toContain("Đoạn A khẳng định hơn 3/4");
    }

    await deleteTestBySlug(
      new Request("http://localhost:3100/api/tests/zero-leak-check-temp"),
      { params: Promise.resolve({ slug: "zero-leak-check-temp" }) },
    );
  });
});
