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
  let submitAttempt: typeof import("@/app/api/attempts/route").POST;
  let listAttempts: typeof import("@/app/api/attempts/route").GET;
  let getAttemptById: typeof import("@/app/api/attempts/[attemptId]/route").GET;
  let getStudyCatalog: typeof import("@/app/api/study/catalog/route").GET;
  let postStudyGrade: typeof import("@/app/api/study/grade/route").POST;
  let buildStudySessionFromDb: typeof import("@/lib/study-service").buildStudySessionFromDb;
  let IELTS_READING_JSON_TEMPLATE: typeof import("@/lib/test-template").IELTS_READING_JSON_TEMPLATE;

  beforeAll(async () => {
    const prismaDir = path.resolve(process.cwd(), "prisma");
    for (const file of fs.readdirSync(prismaDir)) {
      if (file.startsWith("test.db")) {
        fs.rmSync(path.join(prismaDir, file), { force: true });
      }
    }

    execSync(
      "npx prisma generate --schema=prisma/schema.sqlite.prisma && npx prisma db push --schema=prisma/schema.sqlite.prisma --skip-generate --accept-data-loss",
      {
        stdio: "pipe",
        env: { ...process.env, DATABASE_URL: "file:./test.db" },
      },
    );

    ({ prisma } = await import("@/lib/prisma"));
    ({ runSeed } = await import("../../prisma/seed"));
    ({ GET: getTests } = await import("@/app/api/tests/route"));
    ({ GET: getTemplate } = await import("@/app/api/tests/template/route"));
    ({ POST: importTest } = await import("@/app/api/tests/import/route"));
    ({ GET: getTestBySlug, DELETE: deleteTestBySlug } = await import(
      "@/app/api/tests/[slug]/route"
    ));
    ({ POST: submitAttempt, GET: listAttempts } = await import(
      "@/app/api/attempts/route"
    ));
    ({ GET: getAttemptById } = await import(
      "@/app/api/attempts/[attemptId]/route"
    ));
    ({ GET: getStudyCatalog } = await import("@/app/api/study/catalog/route"));
    ({ POST: postStudyGrade } = await import("@/app/api/study/grade/route"));
    ({ buildStudySessionFromDb } = await import("@/lib/study-service"));
    ({ IELTS_READING_JSON_TEMPLATE } = await import("@/lib/test-template"));
  }, 60_000);

  afterAll(async () => {
    if (prisma) {
      await prisma.attempt.deleteMany();
      await prisma.$disconnect();
    }
  });

  it("TC-02: runs seed twice idempotently across all 11 tests and preserves user-imported isSeeded=false tests", async () => {
    const first = await runSeed();
    expect(first.seededSlugs.length).toBeGreaterThanOrEqual(11);
    expect(first.seededSlugs).toEqual(
      expect.arrayContaining([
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
      ]),
    );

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
  }, 60_000);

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

  it("TC-05 (Sprint 4): enforces POST /api/attempts validation (413, 400, 404, 201), GET /api/attempts/[id] (200, 404) & preserves Zero Answer Leakage", async () => {
    const createdAttemptIds: string[] = [];

    try {
      // 1. > 1MB payload -> 413
      const hugeAttemptBody = " ".repeat(1024 * 1024 + 64);
      const hugeRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: hugeAttemptBody,
        }),
      );
      expect(hugeRes.status).toBe(413);

      // 2. Empty, malformed JSON, non-object ([], null, primitive) -> 400 (never 500)
      for (const badJson of ["", "{broken", "[]", "null", '"hello"', "42"]) {
        const res = await submitAttempt(
          new NextRequest("http://localhost:3100/api/attempts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: badJson,
          }),
        );
        expect(res.status).toBe(400);
      }

      // 3. Bounds & cross-field violations -> 400
      const tooManyAnswerKeys: Record<string, string> = {};
      for (let i = 1; i <= 101; i += 1) {
        tooManyAnswerKeys[String(i)] = "A";
      }

      const invalidPayloads: unknown[] = [
        // negative timeSpentSeconds
        {
          testSlug: "academic-full-test-01",
          timeSpentSeconds: -1,
          answers: {},
        },
        // answer string > 1000 chars
        {
          testSlug: "academic-full-test-01",
          timeSpentSeconds: 10,
          answers: { "1": "x".repeat(1001) },
        },
        // > 100 answer keys
        {
          testSlug: "academic-full-test-01",
          timeSpentSeconds: 10,
          answers: tooManyAnswerKeys,
        },
        // highlight with startOffset >= endOffset
        {
          testSlug: "academic-full-test-01",
          timeSpentSeconds: 10,
          answers: {},
          highlights: [
            {
              id: "hl-1",
              passageNumber: 1,
              paragraphIndex: 0,
              startOffset: 10,
              endOffset: 10,
              color: "yellow",
            },
          ],
        },
        // highlight with invalid color
        {
          testSlug: "academic-full-test-01",
          timeSpentSeconds: 10,
          answers: {},
          highlights: [
            {
              id: "hl-1",
              passageNumber: 1,
              paragraphIndex: 0,
              startOffset: 0,
              endOffset: 5,
              color: "purple",
            },
          ],
        },
        // > 500 highlights
        {
          testSlug: "academic-full-test-01",
          timeSpentSeconds: 10,
          answers: {},
          highlights: Array.from({ length: 501 }, (_, idx) => ({
            id: `hl-${idx}`,
            passageNumber: 1,
            paragraphIndex: 0,
            startOffset: 0,
            endOffset: 2,
            color: "yellow",
          })),
        },
        // Cross-check: FULL_TEST mode with passageNumber=2
        {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          passageNumber: 2,
          timeSpentSeconds: 10,
          answers: {},
        },
        // Cross-check: SINGLE_PASSAGE mode on FULL_TEST without passageNumber
        {
          testSlug: "academic-full-test-01",
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          timeSpentSeconds: 10,
          answers: {},
        },
        // Out of range passageNumber on FULL_TEST
        {
          testSlug: "academic-full-test-01",
          mode: "SINGLE_PASSAGE",
          passageNumber: 99,
          timeSpentSeconds: 10,
          answers: {},
        },
        // Invalid passageNumber=2 on SINGLE_PASSAGE test
        {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "SINGLE_PASSAGE",
          passageNumber: 2,
          timeSpentSeconds: 10,
          answers: {},
        },
        // FULL_TEST mode on SINGLE_PASSAGE test
        {
          testSlug: "ancient-obsidian-maritime-networks",
          mode: "FULL_TEST",
          passageNumber: null,
          timeSpentSeconds: 10,
          answers: {},
        },
      ];

      for (const payload of invalidPayloads) {
        const res = await submitAttempt(
          new NextRequest("http://localhost:3100/api/attempts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }),
        );
        expect(res.status).toBe(400);
      }

      // 4. Non-existent testSlug -> 404
      const missingTestRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "khong-ton-tai-slug",
            timeSpentSeconds: 20,
            answers: {},
          }),
        }),
      );
      expect(missingTestRes.status).toBe(404);

      // 5. Valid Case A: FULL_TEST (40 questions, isEstimatedBand: false)
      const fullRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "FULL_TEST",
            passageNumber: null,
            submitReason: "manual",
            timeSpentSeconds: 300,
            answers: {
              "1": "true",
              "7": "  lUminous  bActeria ",
              "8": "very bright counter-illumination light", // exceeds wordLimit=2 -> WRONG
              "12": "10 minutes",
              "23": "C",
              "24": "A", // reversed MCQ_MULTI -> 2/2
            },
            flaggedQuestions: [1, 8],
            highlights: [
              {
                id: "hl-1",
                passageNumber: 1,
                paragraphIndex: 0,
                startOffset: 0,
                endOffset: 10,
                color: "yellow",
              },
            ],
          }),
        }),
      );
      expect(fullRes.status).toBe(201);
      const fullJson = (await fullRes.json()) as {
        attemptId: string;
        result: {
          attemptMode: string;
          passageNumber: number | null;
          score: number;
          totalQuestions: number;
          bandScore: number;
          isEstimatedBand: boolean;
        };
      };
      createdAttemptIds.push(fullJson.attemptId);
      expect(fullJson.result.attemptMode).toBe("FULL_TEST");
      expect(fullJson.result.passageNumber).toBeNull();
      expect(fullJson.result.score).toBe(5);
      expect(fullJson.result.totalQuestions).toBe(40);
      expect(fullJson.result.bandScore).toBe(2.5);
      expect(fullJson.result.isEstimatedBand).toBe(false);

      // 6. Valid Case B: SINGLE_PASSAGE from FULL_TEST (?passage=2)
      const p2Res = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "SINGLE_PASSAGE",
            passageNumber: 2,
            submitReason: "expired",
            timeSpentSeconds: 1200,
            answers: {
              "1": "TRUE", // outside Passage 2 -> must be ignored
              "14": "ii",
              "23": "C",
              "24": "E",
            },
            flaggedQuestions: [14],
          }),
        }),
      );
      expect(p2Res.status).toBe(201);
      const p2Json = (await p2Res.json()) as {
        attemptId: string;
        result: {
          attemptMode: string;
          passageNumber: number | null;
          score: number;
          totalQuestions: number;
          isEstimatedBand: boolean;
          submitReason: string;
          passageBreakdown: Array<{ passageNumber: number }>;
        };
      };
      createdAttemptIds.push(p2Json.attemptId);
      expect(p2Json.result.attemptMode).toBe("SINGLE_PASSAGE");
      expect(p2Json.result.passageNumber).toBe(2);
      expect(p2Json.result.score).toBe(2);
      expect(p2Json.result.totalQuestions).toBe(13);
      expect(p2Json.result.isEstimatedBand).toBe(true);
      expect(p2Json.result.submitReason).toBe("EXPIRED");
      expect(p2Json.result.passageBreakdown.map((p) => p.passageNumber)).toEqual([
        2,
      ]);

      // 7. Valid Case C: Standalone SINGLE_PASSAGE (passageNumber: 1 normalizes to null)
      const singleRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "ancient-obsidian-maritime-networks",
            mode: "SINGLE_PASSAGE",
            passageNumber: 1,
            submitReason: "manual",
            timeSpentSeconds: 90,
            answers: { "1": "C", "10": "neutron activation" },
          }),
        }),
      );
      expect(singleRes.status).toBe(201);
      const singleJson = (await singleRes.json()) as {
        attemptId: string;
        result: {
          attemptMode: string;
          passageNumber: number | null;
          score: number;
          totalQuestions: number;
          isEstimatedBand: boolean;
        };
      };
      createdAttemptIds.push(singleJson.attemptId);
      expect(singleJson.result.attemptMode).toBe("SINGLE_PASSAGE");
      expect(singleJson.result.passageNumber).toBeNull();
      expect(singleJson.result.score).toBe(2);
      expect(singleJson.result.totalQuestions).toBe(13);
      expect(singleJson.result.isEstimatedBand).toBe(true);

      // 8. GET /api/attempts/[attemptId] -> 200 & 404
      const fetchRes = await getAttemptById(
        new Request(`http://localhost:3100/api/attempts/${fullJson.attemptId}`),
        { params: Promise.resolve({ attemptId: fullJson.attemptId }) },
      );
      expect(fetchRes.status).toBe(200);
      const fetchJson = (await fetchRes.json()) as {
        result: { attemptId: string; score: number };
      };
      expect(fetchJson.result.attemptId).toBe(fullJson.attemptId);
      expect(fetchJson.result.score).toBe(5);

      const missingAttemptRes = await getAttemptById(
        new Request("http://localhost:3100/api/attempts/missing-attempt-id"),
        { params: Promise.resolve({ attemptId: "missing-attempt-id" }) },
      );
      expect(missingAttemptRes.status).toBe(404);

      // 9. Zero Answer Leakage check on /api/tests & /api/tests/[slug] EVEN WITH COMPLETED attempts
      const listText = await (
        await getTests(new NextRequest("http://localhost:3100/api/tests"))
      ).text();
      const detailText = await (
        await getTestBySlug(
          new Request("http://localhost:3100/api/tests/academic-full-test-01"),
          { params: Promise.resolve({ slug: "academic-full-test-01" }) },
        )
      ).text();

      for (const payloadText of [listText, detailText]) {
        expect(payloadText).not.toContain("acceptedAnswers");
        expect(payloadText).not.toContain("acceptedAnswersJson");
        expect(payloadText).not.toContain('"explanation"');
        expect(payloadText).not.toContain("evidenceQuote");
        expect(payloadText).not.toContain("evidenceParagraphLabel");
      }
    } finally {
      if (createdAttemptIds.length > 0) {
        await prisma.attempt.deleteMany({
          where: { id: { in: createdAttemptIds } },
        });
      }
    }
  });

  it("TC-06 (Sprint 5): enriches review passages, highlights & explanations on attempt APIs, recovers legacy Sprint 4 Attempt rows safely & preserves Zero Answer Leakage", async () => {
    const createdAttemptIds: string[] = [];

    try {
      // 1. Full Test submit -> returns 3 passages, highlights, and full review question details
      const fullPostRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "FULL_TEST",
            passageNumber: null,
            submitReason: "manual",
            timeSpentSeconds: 240,
            answers: { "1": "TRUE", "14": "ii", "27": "B" },
            flaggedQuestions: [1, 27],
            highlights: [
              {
                id: "hl-1",
                passageNumber: 1,
                paragraphIndex: 0,
                startOffset: 0,
                endOffset: 25,
                color: "yellow",
              },
              {
                id: "hl-2",
                passageNumber: 3,
                paragraphIndex: 1,
                startOffset: 5,
                endOffset: 25,
                color: "mint",
              },
            ],
          }),
        }),
      );
      expect(fullPostRes.status).toBe(201);
      const fullPostJson = (await fullPostRes.json()) as {
        attemptId: string;
        result: {
          passages: Array<{
            passageNumber: number;
            paragraphs: Array<{ content: string }>;
          }>;
          highlights: Array<{ id: string }>;
          questions: Array<{
            questionNumber: number;
            prompt: string;
            explanation: string;
            evidenceQuote: string;
            evidenceParagraphLabel: string | null;
          }>;
        };
      };
      createdAttemptIds.push(fullPostJson.attemptId);
      expect(fullPostJson.result.passages.map((p) => p.passageNumber)).toEqual([
        1, 2, 3,
      ]);
      expect(fullPostJson.result.highlights).toHaveLength(2);
      expect(fullPostJson.result.questions).toHaveLength(40);
      expect(fullPostJson.result.questions[0].explanation.length).toBeGreaterThanOrEqual(
        10,
      );
      expect(fullPostJson.result.questions[0].evidenceQuote.length).toBeGreaterThanOrEqual(
        8,
      );

      // GET /api/attempts/[id] returns matching review structure
      const fullGetRes = await getAttemptById(
        new Request(`http://localhost:3100/api/attempts/${fullPostJson.attemptId}`),
        { params: Promise.resolve({ attemptId: fullPostJson.attemptId }) },
      );
      expect(fullGetRes.status).toBe(200);
      const fullGetJson = (await fullGetRes.json()) as typeof fullPostJson;
      expect(fullGetJson.result.passages).toHaveLength(3);
      expect(fullGetJson.result.highlights).toHaveLength(2);
      expect(fullGetJson.result.questions[26].evidenceParagraphLabel).toBe("B");

      // 2. ?passage=2 returns ONLY Passage 2 (no Passage 1 or 3 leakage)
      const p2Res = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "SINGLE_PASSAGE",
            passageNumber: 2,
            submitReason: "manual",
            timeSpentSeconds: 180,
            answers: { "14": "ii" },
            highlights: [
              {
                id: "hl-p2",
                passageNumber: 2,
                paragraphIndex: 0,
                startOffset: 0,
                endOffset: 20,
                color: "rose",
              },
            ],
          }),
        }),
      );
      expect(p2Res.status).toBe(201);
      const p2Json = (await p2Res.json()) as {
        attemptId: string;
        result: {
          passages: Array<{ passageNumber: number }>;
          questions: Array<{ questionNumber: number; explanation: string }>;
          highlights: Array<{ id: string }>;
        };
      };
      createdAttemptIds.push(p2Json.attemptId);
      expect(p2Json.result.passages.map((p) => p.passageNumber)).toEqual([2]);
      expect(p2Json.result.questions.map((q) => q.questionNumber)).toEqual([
        14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26,
      ]);
      expect(p2Json.result.highlights).toHaveLength(1);
      expect(p2Json.result.questions[0].explanation.length).toBeGreaterThanOrEqual(
        10,
      );

      // 3. Simulate legacy Sprint 4 Attempt rows (highlightsJson="null", flaggedJson="", minimal gradedDetailsJson)
      const obsidianTest = await prisma.test.findUniqueOrThrow({
        where: { slug: "ancient-obsidian-maritime-networks" },
        select: { id: true },
      });

      const legacySprint4Row = await prisma.attempt.create({
        data: {
          testId: obsidianTest.id,
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          status: "COMPLETED",
          submitReason: "MANUAL",
          score: 1,
          totalQuestions: 13,
          accuracyPercent: 7.7,
          bandScore: 2.0,
          isEstimatedBand: true,
          timeSpentSeconds: 120,
          answersJson: JSON.stringify({ "1": "C" }),
          flaggedJson: "",
          highlightsJson: "null",
          gradedDetailsJson: JSON.stringify({
            equivalentScore40: 3,
            questions: [
              {
                questionNumber: 1,
                passageNumber: 1,
                questionType: "MATCHING_INFORMATION",
                wordLimit: null,
                wordCount: 1,
                exceededWordLimit: false,
                userAnswer: "C",
                acceptedAnswers: ["C"],
                groupAcceptedAnswers: null,
                isCorrect: true,
                isUnanswered: false,
                isFlagged: false,
                status: "CORRECT",
              },
            ],
            passageBreakdown: [],
            questionTypeBreakdown: [],
          }),
          submittedAt: new Date(),
        },
        select: { id: true },
      });
      createdAttemptIds.push(legacySprint4Row.id);

      const legacyRes = await getAttemptById(
        new Request(`http://localhost:3100/api/attempts/${legacySprint4Row.id}`),
        { params: Promise.resolve({ attemptId: legacySprint4Row.id }) },
      );
      expect(legacyRes.status).toBe(200);
      const legacyJson = (await legacyRes.json()) as {
        result: {
          highlights: unknown[];
          flaggedQuestions: unknown[];
          passages: Array<{ passageNumber: number }>;
          questions: Array<{
            questionNumber: number;
            prompt: string;
            explanation: string;
            evidenceQuote: string;
            evidenceParagraphLabel: string | null;
          }>;
        };
      };
      expect(legacyJson.result.highlights).toEqual([]);
      expect(legacyJson.result.flaggedQuestions).toEqual([]);
      expect(legacyJson.result.passages).toHaveLength(1);
      expect(legacyJson.result.questions[0].prompt).toContain("ancient people");
      expect(legacyJson.result.questions[0].explanation).toContain("Đoạn C");
      expect(legacyJson.result.questions[0].evidenceQuote).toContain(
        "Crucially, these crossings",
      );
      expect(legacyJson.result.questions[0].evidenceParagraphLabel).toBe("C");

      // Even with null gradedDetailsJson, fallback grading recovers safely without TypeError
      const nullSnapshotRow = await prisma.attempt.create({
        data: {
          testId: obsidianTest.id,
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          status: "COMPLETED",
          submitReason: "MANUAL",
          score: 1,
          totalQuestions: 13,
          accuracyPercent: 7.7,
          bandScore: 2.0,
          isEstimatedBand: true,
          timeSpentSeconds: 90,
          answersJson: JSON.stringify({ "1": "C" }),
          flaggedJson: "null",
          highlightsJson: "null",
          gradedDetailsJson: "null",
          submittedAt: new Date(),
        },
        select: { id: true },
      });
      createdAttemptIds.push(nullSnapshotRow.id);

      const nullSnapRes = await getAttemptById(
        new Request(`http://localhost:3100/api/attempts/${nullSnapshotRow.id}`),
        { params: Promise.resolve({ attemptId: nullSnapshotRow.id }) },
      );
      expect(nullSnapRes.status).toBe(200);
      const nullSnapJson = (await nullSnapRes.json()) as {
        result: {
          highlights: unknown[];
          flaggedQuestions: unknown[];
          questions: Array<{ status: string; explanation: string }>;
        };
      };
      expect(nullSnapJson.result.highlights).toEqual([]);
      expect(nullSnapJson.result.flaggedQuestions).toEqual([]);
      expect(nullSnapJson.result.questions).toHaveLength(13);
      expect(nullSnapJson.result.questions[0].status).toBe("CORRECT");
      expect(nullSnapJson.result.questions[0].explanation.length).toBeGreaterThanOrEqual(
        10,
      );

      // 4. Zero Answer Leakage check on /api/tests & /api/tests/[slug] with COMPLETED attempts
      const listText = await (
        await getTests(new NextRequest("http://localhost:3100/api/tests"))
      ).text();
      const detailText = await (
        await getTestBySlug(
          new Request("http://localhost:3100/api/tests/academic-full-test-01"),
          { params: Promise.resolve({ slug: "academic-full-test-01" }) },
        )
      ).text();

      for (const payloadText of [listText, detailText]) {
        expect(payloadText).not.toContain("acceptedAnswers");
        expect(payloadText).not.toContain("acceptedAnswersJson");
        expect(payloadText).not.toContain('"explanation"');
        expect(payloadText).not.toContain("evidenceQuote");
        expect(payloadText).not.toContain("evidenceParagraphLabel");
      }
    } finally {
      if (createdAttemptIds.length > 0) {
        await prisma.attempt.deleteMany({
          where: { id: { in: createdAttemptIds } },
        });
      }
    }
  });

  it("TC-07 (Sprint 6): validates GET /api/attempts (200/400), aggregates analytics, selects single bestAttempt on /api/tests, recovers corrupt rows & preserves Zero Answer Leakage", async () => {
    const createdAttemptIds: string[] = [];

    try {
      // 1. 0 attempts -> 200 empty state payload
      const emptyRes = await listAttempts(
        new NextRequest("http://localhost:3100/api/attempts"),
      );
      expect(emptyRes.status).toBe(200);
      const emptyJson = (await emptyRes.json()) as {
        attempts: unknown[];
        totalCompletedCount: number;
        filteredCount: number;
        analytics: {
          averageBandScore: number | null;
          highestBandScore: number | null;
          cumulativeQuestionTypeStats: unknown[];
        };
      };
      expect(emptyJson.attempts).toEqual([]);
      expect(emptyJson.totalCompletedCount).toBe(0);
      expect(emptyJson.filteredCount).toBe(0);
      expect(emptyJson.analytics.averageBandScore).toBeNull();
      expect(emptyJson.analytics.highestBandScore).toBeNull();
      expect(emptyJson.analytics.cumulativeQuestionTypeStats).toEqual([]);

      // 2. Invalid query params -> 400 { error, details }; whitespace-only q -> 200
      for (const badQuery of [
        "mode=INVALID",
        "sort=random",
        "mode=",
        "sort=",
        `q=${"x".repeat(201)}`,
      ]) {
        const badRes = await listAttempts(
          new NextRequest(`http://localhost:3100/api/attempts?${badQuery}`),
        );
        expect(badRes.status).toBe(400);
        const badBody = (await badRes.json()) as {
          error?: string;
          details?: unknown[];
        };
        expect(typeof badBody.error).toBe("string");
        expect(Array.isArray(badBody.details)).toBe(true);
      }

      const wsRes = await listAttempts(
        new NextRequest("http://localhost:3100/api/attempts?q=%20%20%20"),
      );
      expect(wsRes.status).toBe(200);

      // 3. Submit ?passage=2 on academic-full-test-01 (estimated Band higher than later full test)
      const p2Res = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "SINGLE_PASSAGE",
            passageNumber: 2,
            submitReason: "manual",
            timeSpentSeconds: 300,
            answers: {
              "14": "ii",
              "15": "v",
              "16": "vii",
              "17": "i",
              "18": "vi",
              "19": "iv",
              "20": "C",
              "21": "A",
              "22": "B",
              "23": "A",
              "24": "C",
            },
          }),
        }),
      );
      expect(p2Res.status).toBe(201);
      const p2Json = (await p2Res.json()) as {
        attemptId: string;
        result: { score: number; bandScore: number };
      };
      createdAttemptIds.push(p2Json.attemptId);

      // Before any official FULL_TEST attempt exists, /api/tests picks ?passage=2 as bestAttempt
      const testsBeforeFullRes = await getTests(
        new NextRequest("http://localhost:3100/api/tests"),
      );
      expect(testsBeforeFullRes.status).toBe(200);
      const testsBeforeFullJson = (await testsBeforeFullRes.json()) as {
        tests: Array<{
          slug: string;
          completionStatus: string;
          completedAttemptsCount: number;
          bestScore: number | null;
          bestScoreTotalQuestions: number | null;
          bestBandScore: number | null;
          bestBandIsEstimated: boolean;
          bestAttemptPassageNumber: number | null;
        }>;
      };
      const fullTestCardEst = testsBeforeFullJson.tests.find(
        (t) => t.slug === "academic-full-test-01",
      );
      expect(fullTestCardEst?.completionStatus).toBe("COMPLETED");
      expect(fullTestCardEst?.completedAttemptsCount).toBe(1);
      expect(fullTestCardEst?.bestScore).toBe(p2Json.result.score);
      expect(fullTestCardEst?.bestScoreTotalQuestions).toBe(13);
      expect(fullTestCardEst?.bestBandScore).toBe(p2Json.result.bandScore);
      expect(fullTestCardEst?.bestBandIsEstimated).toBe(true);
      expect(fullTestCardEst?.bestAttemptPassageNumber).toBe(2);

      // 4. Submit official FULL_TEST on academic-full-test-01 (lower Band than ?passage=2, MUST still be chosen!)
      const fullRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "FULL_TEST",
            passageNumber: null,
            submitReason: "manual",
            timeSpentSeconds: 600,
            answers: { "1": "TRUE", "2": "FALSE" },
          }),
        }),
      );
      expect(fullRes.status).toBe(201);
      const fullJson = (await fullRes.json()) as {
        attemptId: string;
        result: { score: number; bandScore: number };
      };
      createdAttemptIds.push(fullJson.attemptId);

      // Submit standalone SINGLE_PASSAGE
      const obsidianRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "ancient-obsidian-maritime-networks",
            mode: "SINGLE_PASSAGE",
            passageNumber: null,
            submitReason: "manual",
            timeSpentSeconds: 180,
            answers: { "1": "C", "10": "neutron activation" },
          }),
        }),
      );
      expect(obsidianRes.status).toBe(201);
      const obsidianJson = (await obsidianRes.json()) as { attemptId: string };
      createdAttemptIds.push(obsidianJson.attemptId);

      // Verify /api/tests now prioritizes the official FULL_TEST attempt as single bestAttempt
      const testsAfterFullRes = await getTests(
        new NextRequest("http://localhost:3100/api/tests"),
      );
      const testsAfterFullJson =
        (await testsAfterFullRes.json()) as typeof testsBeforeFullJson;
      const fullTestCardOfficial = testsAfterFullJson.tests.find(
        (t) => t.slug === "academic-full-test-01",
      );
      expect(fullTestCardOfficial?.completedAttemptsCount).toBe(2);
      expect(fullTestCardOfficial?.bestScore).toBe(fullJson.result.score);
      expect(fullTestCardOfficial?.bestScoreTotalQuestions).toBe(40);
      expect(fullTestCardOfficial?.bestBandScore).toBe(
        fullJson.result.bandScore,
      );
      expect(fullTestCardOfficial?.bestBandIsEstimated).toBe(false);
      expect(fullTestCardOfficial?.bestAttemptPassageNumber).toBeNull();

      // 5. Verify GET /api/attempts filtering, search, sort & lightweight zero-leakage payload
      const allRes = await listAttempts(
        new NextRequest("http://localhost:3100/api/attempts"),
      );
      expect(allRes.status).toBe(200);
      const allText = await allRes.text();
      for (const forbidden of [
        "paragraphsJson",
        "acceptedAnswers",
        '"explanation"',
        "evidenceQuote",
        "evidenceParagraphLabel",
      ]) {
        expect(allText).not.toContain(forbidden);
      }
      const allJson = JSON.parse(allText) as {
        attempts: Array<{
          attemptId: string;
          attemptMode: string;
          bandScore: number;
          score: number;
        }>;
        analytics: {
          totalCompletedCount: number;
          fullTestCount: number;
          singlePassageCount: number;
          officialBandCount: number;
          estimatedBandCount: number;
          bandTrend: Array<{ attemptId: string }>;
          cumulativeQuestionTypeStats: Array<{
            questionType: string;
            accuracyPercent: number;
          }>;
        };
        totalCompletedCount: number;
        filteredCount: number;
      };
      expect(allJson.totalCompletedCount).toBe(3);
      expect(allJson.filteredCount).toBe(3);
      expect(allJson.analytics.fullTestCount).toBe(1);
      expect(allJson.analytics.singlePassageCount).toBe(2);
      expect(allJson.analytics.officialBandCount).toBe(1);
      expect(allJson.analytics.estimatedBandCount).toBe(2);
      expect(allJson.analytics.bandTrend).toHaveLength(3);
      expect(
        allJson.analytics.cumulativeQuestionTypeStats.length,
      ).toBeGreaterThan(0);

      const fullOnlyRes = await listAttempts(
        new NextRequest("http://localhost:3100/api/attempts?mode=FULL_TEST"),
      );
      const fullOnlyJson = (await fullOnlyRes.json()) as typeof allJson;
      expect(fullOnlyJson.filteredCount).toBe(1);
      expect(fullOnlyJson.totalCompletedCount).toBe(3);
      expect(fullOnlyJson.attempts[0].attemptId).toBe(fullJson.attemptId);

      const searchObsidianRes = await listAttempts(
        new NextRequest("http://localhost:3100/api/attempts?q=Obsidian"),
      );
      const searchObsidianJson =
        (await searchObsidianRes.json()) as typeof allJson;
      expect(searchObsidianJson.filteredCount).toBe(1);
      expect(searchObsidianJson.attempts[0].attemptId).toBe(
        obsidianJson.attemptId,
      );

      const highestBandRes = await listAttempts(
        new NextRequest(
          "http://localhost:3100/api/attempts?sort=highest_band",
        ),
      );
      const highestBandJson = (await highestBandRes.json()) as typeof allJson;
      expect(highestBandJson.attempts[0].attemptId).toBe(p2Json.attemptId);

      // 6. Legacy / corrupt SQLite row recovery (null score/bandScore/submittedAt, corrupt breakdown & questions)
      const obsidianTest = await prisma.test.findUniqueOrThrow({
        where: { slug: "ancient-obsidian-maritime-networks" },
        select: { id: true },
      });
      const corruptRow = await prisma.attempt.create({
        data: {
          testId: obsidianTest.id,
          mode: "SINGLE_PASSAGE",
          passageNumber: null,
          status: "COMPLETED",
          submitReason: "MANUAL",
          score: null,
          totalQuestions: 13,
          accuracyPercent: 0,
          bandScore: null,
          isEstimatedBand: true,
          timeSpentSeconds: 60,
          answersJson: "{}",
          flaggedJson: "[]",
          highlightsJson: "[]",
          gradedDetailsJson: JSON.stringify({
            questionTypeBreakdown: [null, { questionType: "UNKNOWN_TYPE" }],
            questions: [
              null,
              { questionType: "BAD", status: "CORRECT" },
              { questionType: "TFNG", status: "CORRECT" },
              { questionType: "TFNG", status: "INCORRECT" },
            ],
          }),
          submittedAt: null,
        },
        select: { id: true },
      });
      createdAttemptIds.push(corruptRow.id);

      const corruptListRes = await listAttempts(
        new NextRequest("http://localhost:3100/api/attempts"),
      );
      expect(corruptListRes.status).toBe(200);
      const corruptListJson = (await corruptListRes.json()) as {
        attempts: Array<{
          attemptId: string;
          score: number;
          bandScore: number;
          questionTypeBreakdown: Array<{
            questionType: string;
            correctCount: number;
            totalQuestions: number;
          }>;
        }>;
      };
      const recovered = corruptListJson.attempts.find(
        (a) => a.attemptId === corruptRow.id,
      );
      expect(recovered).toBeDefined();
      expect(recovered?.score).toBe(1);
      expect(recovered?.bandScore).toBe(0);
      expect(recovered?.questionTypeBreakdown).toHaveLength(1);
      expect(recovered?.questionTypeBreakdown[0].questionType).toBe("TFNG");
      expect(recovered?.questionTypeBreakdown[0].correctCount).toBe(1);
      expect(recovered?.questionTypeBreakdown[0].totalQuestions).toBe(2);

      // Final Zero Answer Leakage check on /api/tests & /api/tests/[slug]
      const finalListText = await (
        await getTests(new NextRequest("http://localhost:3100/api/tests"))
      ).text();
      const finalDetailText = await (
        await getTestBySlug(
          new Request("http://localhost:3100/api/tests/academic-full-test-01"),
          { params: Promise.resolve({ slug: "academic-full-test-01" }) },
        )
      ).text();
      for (const payloadText of [finalListText, finalDetailText]) {
        expect(payloadText).not.toContain("acceptedAnswers");
        expect(payloadText).not.toContain("acceptedAnswersJson");
        expect(payloadText).not.toContain('"explanation"');
        expect(payloadText).not.toContain("evidenceQuote");
        expect(payloadText).not.toContain("evidenceParagraphLabel");
      }
    } finally {
      if (createdAttemptIds.length > 0) {
        await prisma.attempt.deleteMany({
          where: { id: { in: createdAttemptIds } },
        });
      }
    }
  });

  it("TC-08 (Sprint 7): persists custom configuredDurationSeconds, validates bounds, supports all 3 gradedDetailsJson shapes & preserves Zero Answer Leakage", async () => {
    const createdAttemptIds: string[] = [];

    try {
      // 1. Custom 90-minute Full Test submit with timeSpentSeconds = 4500 (> 60m default, valid <= 5400)
      const post90Res = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "FULL_TEST",
            passageNumber: null,
            submitReason: "manual",
            timeSpentSeconds: 4500,
            configuredDurationSeconds: 5400,
            answers: { "1": "TRUE" },
            flaggedQuestions: [1],
            highlights: [],
          }),
        }),
      );
      expect(post90Res.status).toBe(201);
      const post90Json = (await post90Res.json()) as {
        attemptId: string;
        result: {
          durationSeconds: number;
          effectiveDurationSeconds: number;
          configuredDurationSeconds: number;
          isCustomDuration: boolean;
          timeSpentSeconds: number;
        };
      };
      createdAttemptIds.push(post90Json.attemptId);
      expect(post90Json.result.durationSeconds).toBe(3600);
      expect(post90Json.result.configuredDurationSeconds).toBe(5400);
      expect(post90Json.result.effectiveDurationSeconds).toBe(5400);
      expect(post90Json.result.isCustomDuration).toBe(true);
      expect(post90Json.result.timeSpentSeconds).toBe(4500);

      // Re-read from GET /api/attempts/[id]
      const get90Res = await getAttemptById(
        new Request(`http://localhost:3100/api/attempts/${post90Json.attemptId}`),
        { params: Promise.resolve({ attemptId: post90Json.attemptId }) },
      );
      expect(get90Res.status).toBe(200);
      const get90Json = (await get90Res.json()) as {
        result: {
          configuredDurationSeconds: number;
          effectiveDurationSeconds: number;
          isCustomDuration: boolean;
          timeSpentSeconds: number;
        };
      };
      expect(get90Json.result.configuredDurationSeconds).toBe(5400);
      expect(get90Json.result.effectiveDurationSeconds).toBe(5400);
      expect(get90Json.result.isCustomDuration).toBe(true);
      expect(get90Json.result.timeSpentSeconds).toBe(4500);

      // 2. Early submit with custom 5-min single-passage scope (300s)
      const post5mRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "SINGLE_PASSAGE",
            passageNumber: 2,
            submitReason: "manual",
            timeSpentSeconds: 120,
            configuredDurationSeconds: 300,
            answers: {},
            flaggedQuestions: [],
            highlights: [],
          }),
        }),
      );
      expect(post5mRes.status).toBe(201);
      const post5mJson = (await post5mRes.json()) as {
        attemptId: string;
        result: {
          configuredDurationSeconds: number;
          effectiveDurationSeconds: number;
          isCustomDuration: boolean;
          timeSpentSeconds: number;
        };
      };
      createdAttemptIds.push(post5mJson.attemptId);
      expect(post5mJson.result.configuredDurationSeconds).toBe(300);
      expect(post5mJson.result.effectiveDurationSeconds).toBe(300);
      expect(post5mJson.result.isCustomDuration).toBe(true);
      expect(post5mJson.result.timeSpentSeconds).toBe(120);

      // 3. Invalid configuredDurationSeconds return 400; timeSpentSeconds > configured clamps safely
      for (const badBody of [
        {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          timeSpentSeconds: 60,
          configuredDurationSeconds: 240,
          answers: {},
        },
        {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          timeSpentSeconds: 60,
          configuredDurationSeconds: 10860,
          answers: {},
        },
        {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          timeSpentSeconds: 60,
          configuredDurationSeconds: 1830,
          answers: {},
        },
        {
          testSlug: "academic-full-test-01",
          mode: "FULL_TEST",
          timeSpentSeconds: 60,
          configuredDurationSeconds: 45.5,
          answers: {},
        },
      ]) {
        const badRes = await submitAttempt(
          new NextRequest("http://localhost:3100/api/attempts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(badBody),
          }),
        );
        expect(badRes.status).toBe(400);
      }

      const clampedRes = await submitAttempt(
        new NextRequest("http://localhost:3100/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: "academic-full-test-01",
            mode: "FULL_TEST",
            timeSpentSeconds: 5500,
            configuredDurationSeconds: 5400,
            answers: {},
          }),
        }),
      );
      expect(clampedRes.status).toBe(201);
      const clampedJson = (await clampedRes.json()) as {
        attemptId: string;
        result: { timeSpentSeconds: number; configuredDurationSeconds: number };
      };
      createdAttemptIds.push(clampedJson.attemptId);
      expect(clampedJson.result.configuredDurationSeconds).toBe(5400);
      expect(clampedJson.result.timeSpentSeconds).toBe(5400);

      // 4. Backward compatibility for Sprint 4-6 object (missing configuredDurationSeconds) AND legacy array GradedQuestionDetail[]
      const singleTest = await prisma.test.findUnique({
        where: { slug: "ancient-obsidian-maritime-networks" },
        select: { id: true },
      });
      const fullTest = await prisma.test.findUnique({
        where: { slug: "academic-full-test-01" },
        select: { id: true },
      });
      expect(singleTest).not.toBeNull();
      expect(fullTest).not.toBeNull();

      const singleTotalQuestions = await prisma.question.count({
        where: { group: { passage: { testId: singleTest!.id } } },
      });
      const fullTotalQuestions = await prisma.question.count({
        where: { group: { passage: { testId: fullTest!.id } } },
      });

      const sprint46Row = await prisma.attempt.create({
        data: {
          testId: singleTest!.id,
          mode: "SINGLE_PASSAGE",
          passageNumber: 1,
          status: "COMPLETED",
          submitReason: "MANUAL",
          score: 1,
          totalQuestions: singleTotalQuestions,
          accuracyPercent: 7.7,
          bandScore: 4.0,
          isEstimatedBand: true,
          timeSpentSeconds: 600,
          answersJson: JSON.stringify({ "1": "TRUE" }),
          flaggedJson: "[]",
          highlightsJson: "[]",
          gradedDetailsJson: JSON.stringify({
            details: [
              {
                questionNumber: 1,
                questionType: "TFNG",
                status: "CORRECT",
                userAnswer: "TRUE",
                correctAnswer: "TRUE",
                acceptedAnswers: ["TRUE"],
                explanation: "Legacy details key.",
                evidenceQuote: "Obsidian.",
                evidenceParagraphLabel: "A",
              },
            ],
            passageBreakdown: [],
            questionTypeBreakdown: [
              {
                questionType: "TFNG",
                label: "True / False / Not Given",
                shortLabel: "TFNG",
                categoryVi: "Phán đoán",
                totalQuestions: 1,
                correctCount: 1,
                incorrectCount: 0,
                unansweredCount: 0,
                accuracyPercent: 100,
              },
            ],
          }),
        },
        select: { id: true },
      });
      createdAttemptIds.push(sprint46Row.id);

      const arrayLegacyRow = await prisma.attempt.create({
        data: {
          testId: fullTest!.id,
          mode: "FULL_TEST",
          passageNumber: null,
          status: "COMPLETED",
          submitReason: "MANUAL",
          score: 1,
          totalQuestions: fullTotalQuestions,
          accuracyPercent: 2.5,
          bandScore: 1.0,
          isEstimatedBand: false,
          timeSpentSeconds: 900,
          answersJson: JSON.stringify({ "1": "TRUE", "2": "TRUE" }),
          flaggedJson: "[]",
          highlightsJson: "[]",
          gradedDetailsJson: JSON.stringify([
            {
              questionNumber: 1,
              questionType: "TFNG",
              status: "CORRECT",
              userAnswer: "TRUE",
              correctAnswer: "TRUE",
              acceptedAnswers: ["TRUE"],
              explanation: "Array snapshot item 1.",
              evidenceQuote: "Quote 1",
              evidenceParagraphLabel: "A",
            },
            {
              questionNumber: 2,
              questionType: "TFNG",
              status: "INCORRECT",
              userAnswer: "TRUE",
              correctAnswer: "FALSE",
              acceptedAnswers: ["FALSE"],
              explanation: "Array snapshot item 2.",
              evidenceQuote: "Quote 2",
              evidenceParagraphLabel: "A",
            },
          ]),
        },
        select: { id: true },
      });
      createdAttemptIds.push(arrayLegacyRow.id);

      const sprint46GetRes = await getAttemptById(
        new Request(`http://localhost:3100/api/attempts/${sprint46Row.id}`),
        { params: Promise.resolve({ attemptId: sprint46Row.id }) },
      );
      expect(sprint46GetRes.status).toBe(200);
      const sprint46GetJson = (await sprint46GetRes.json()) as {
        result: {
          configuredDurationSeconds: number;
          effectiveDurationSeconds: number;
          isCustomDuration: boolean;
          questions: Array<{ questionNumber: number; status: string }>;
        };
      };
      expect(sprint46GetJson.result.configuredDurationSeconds).toBe(1200);
      expect(sprint46GetJson.result.effectiveDurationSeconds).toBe(1200);
      expect(sprint46GetJson.result.isCustomDuration).toBe(false);
      expect(sprint46GetJson.result.questions[0]?.status).toBe("CORRECT");

      const arrayGetRes = await getAttemptById(
        new Request(`http://localhost:3100/api/attempts/${arrayLegacyRow.id}`),
        { params: Promise.resolve({ attemptId: arrayLegacyRow.id }) },
      );
      expect(arrayGetRes.status).toBe(200);
      const arrayGetJson = (await arrayGetRes.json()) as {
        result: {
          configuredDurationSeconds: number;
          effectiveDurationSeconds: number;
          isCustomDuration: boolean;
          questions: Array<{ questionNumber: number; status: string }>;
        };
      };
      expect(arrayGetJson.result.configuredDurationSeconds).toBe(3600);
      expect(arrayGetJson.result.effectiveDurationSeconds).toBe(3600);
      expect(arrayGetJson.result.isCustomDuration).toBe(false);
      expect(arrayGetJson.result.questions.length).toBeGreaterThanOrEqual(2);

      // GET /api/attempts verifies all 4 rows cleanly (Sprint 7 + Sprint 4-6 + array legacy)
      const listRes = await listAttempts(
        new NextRequest("http://localhost:3100/api/attempts"),
      );
      expect(listRes.status).toBe(200);
      const listJson = (await listRes.json()) as {
        attempts: Array<{
          attemptId: string;
          defaultDurationSeconds: number;
          configuredDurationSeconds: number;
          isCustomDuration: boolean;
          questionTypeBreakdown: Array<{
            questionType: string;
            correctCount: number;
            totalQuestions: number;
          }>;
        }>;
      };

      const item90 = listJson.attempts.find((a) => a.attemptId === post90Json.attemptId);
      expect(item90).toMatchObject({
        defaultDurationSeconds: 3600,
        configuredDurationSeconds: 5400,
        isCustomDuration: true,
      });

      const item5m = listJson.attempts.find((a) => a.attemptId === post5mJson.attemptId);
      expect(item5m).toMatchObject({
        defaultDurationSeconds: 1200,
        configuredDurationSeconds: 300,
        isCustomDuration: true,
      });

      const item46 = listJson.attempts.find((a) => a.attemptId === sprint46Row.id);
      expect(item46).toMatchObject({
        defaultDurationSeconds: 1200,
        configuredDurationSeconds: 1200,
        isCustomDuration: false,
      });
      expect(item46?.questionTypeBreakdown[0]).toMatchObject({
        questionType: "TFNG",
        correctCount: 1,
        totalQuestions: 1,
      });

      const itemArray = listJson.attempts.find((a) => a.attemptId === arrayLegacyRow.id);
      expect(itemArray).toMatchObject({
        defaultDurationSeconds: 3600,
        configuredDurationSeconds: 3600,
        isCustomDuration: false,
      });
      expect(itemArray?.questionTypeBreakdown[0]).toMatchObject({
        questionType: "TFNG",
        correctCount: 1,
        totalQuestions: 2,
      });

      // Zero Answer Leakage remains intact
      const detailLeakCheck = await (
        await getTestBySlug(
          new Request("http://localhost:3100/api/tests/cambridge-19-test-1"),
          { params: Promise.resolve({ slug: "cambridge-19-test-1" }) },
        )
      ).text();
      expect(detailLeakCheck).not.toContain("acceptedAnswers");
      expect(detailLeakCheck).not.toContain('"explanation"');
      expect(detailLeakCheck).not.toContain("evidenceQuote");
    } finally {
      if (createdAttemptIds.length > 0) {
        await prisma.attempt.deleteMany({
          where: { id: { in: createdAttemptIds } },
        });
      }
    }
  });

  it("TC-09 (Sprint 8): validates GET /api/study/catalog, buildStudySessionFromDb, POST /api/study/grade (413/400/404/200) & Zero Answer Leakage", async () => {
    // 1. GET /api/study/catalog -> 200 with all 11 seeded tests, accurate excerpt counts & 0 answer leakage
    const catalogRes = await getStudyCatalog();
    expect(catalogRes.status).toBe(200);
    const catalogRaw = await catalogRes.text();

    for (const forbidden of [
      "acceptedAnswers",
      "acceptedAnswersJson",
      '"explanation"',
      "evidenceQuote",
      "evidenceParagraphLabel",
    ]) {
      expect(catalogRaw).not.toContain(forbidden);
    }

    const catalog = JSON.parse(catalogRaw) as {
      tests: Array<{
        id: string;
        slug: string;
        passages: Array<{
          id: string;
          passageNumber: number;
          totalParagraphCount: number;
          groups: Array<{
            id: string;
            questionType: string;
            startQuestion: number;
            endQuestion: number;
            totalParagraphCount: number;
            relevantParagraphCount: number;
          }>;
        }>;
      }>;
      stats: { totalTests: number; totalPassages: number; totalGroups: number };
    };

    expect(catalog.stats.totalTests).toBeGreaterThanOrEqual(11);
    expect(catalog.stats.totalGroups).toBeGreaterThanOrEqual(83);

    const cam19T1 = catalog.tests.find((t) => t.slug === "cambridge-19-test-1");
    const obsidian = catalog.tests.find(
      (t) => t.slug === "ancient-obsidian-maritime-networks",
    );
    const fullTest01 = catalog.tests.find(
      (t) => t.slug === "academic-full-test-01",
    );
    expect(cam19T1).toBeDefined();
    expect(obsidian).toBeDefined();
    expect(fullTest01).toBeDefined();

    const cam19P1 = cam19T1!.passages[0];
    const cam19P1Tfng = cam19P1.groups[0];
    const cam19P1Fill = cam19P1.groups[1];
    const obsidianP1 = obsidian!.passages[0];
    const obsidianMatchGroup = obsidianP1.groups[0];
    const fullTestP2McqMulti = fullTest01!.passages[1].groups.find(
      (g) => g.questionType === "MCQ_MULTI",
    );
    expect(fullTestP2McqMulti).toBeDefined();

    expect(cam19P1Tfng.totalParagraphCount).toBe(11);
    expect(cam19P1Tfng.relevantParagraphCount).toBe(6);
    expect(cam19P1Fill.totalParagraphCount).toBe(11);
    expect(cam19P1Fill.relevantParagraphCount).toBe(5);
    expect(obsidianMatchGroup.totalParagraphCount).toBe(6);
    expect(obsidianMatchGroup.relevantParagraphCount).toBe(5);

    // 2. buildStudySessionFromDb validation (400 / 404 / 200) & Zero Answer Leakage
    const badMode = await buildStudySessionFromDb({
      mode: "invalid",
      ids: [cam19P1Tfng.id],
    });
    expect(badMode.ok).toBe(false);
    if (!badMode.ok) expect(badMode.status).toBe(400);

    const emptyIds = await buildStudySessionFromDb({
      mode: "groups",
      ids: [],
    });
    expect(emptyIds.ok).toBe(false);
    if (!emptyIds.ok) expect(emptyIds.status).toBe(400);

    const thirteenIds = Array.from({ length: 13 }, (_, i) => `id-${i}`);
    const tooManyIds = await buildStudySessionFromDb({
      mode: "groups",
      ids: thirteenIds,
    });
    expect(tooManyIds.ok).toBe(false);
    if (!tooManyIds.ok) expect(tooManyIds.status).toBe(400);

    const missingId = await buildStudySessionFromDb({
      mode: "groups",
      ids: ["non-existent-group-id"],
    });
    expect(missingId.ok).toBe(false);
    if (!missingId.ok) expect(missingId.status).toBe(404);

    // Valid groups session preserving exact selected order & Zero Answer Leakage
    const builtGroups = await buildStudySessionFromDb({
      mode: "groups",
      ids: [obsidianMatchGroup.id, cam19P1Tfng.id, cam19P1Fill.id],
    });
    expect(builtGroups.ok).toBe(true);
    if (builtGroups.ok) {
      expect(builtGroups.session.unitIds).toEqual([
        obsidianMatchGroup.id,
        cam19P1Tfng.id,
        cam19P1Fill.id,
      ]);
      expect(builtGroups.session.units[0].paragraphs).toHaveLength(5);
      expect(builtGroups.session.units[1].paragraphs).toHaveLength(6);
      expect(builtGroups.session.units[2].paragraphs).toHaveLength(5);
      const serialized = JSON.stringify(builtGroups.session);
      for (const forbidden of [
        "acceptedAnswers",
        "acceptedAnswersJson",
        '"explanation"',
        "evidenceQuote",
        "evidenceParagraphLabel",
      ]) {
        expect(serialized).not.toContain(forbidden);
      }
    }

    // Valid passages session (multi-test full paragraphs)
    const builtPassages = await buildStudySessionFromDb({
      mode: "passages",
      ids: [cam19P1.id, obsidianP1.id],
    });
    expect(builtPassages.ok).toBe(true);
    if (builtPassages.ok) {
      expect(builtPassages.session.units[0].isExcerpt).toBe(false);
      expect(builtPassages.session.units[0].paragraphs).toHaveLength(11);
      expect(builtPassages.session.units[1].paragraphs).toHaveLength(6);
    }

    // 3. POST /api/study/grade -> 413 > 1MB
    const hugeRes = await postStudyGrade(
      new NextRequest("http://localhost:3100/api/study/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: " ".repeat(1024 * 1024 + 64),
      }),
    );
    expect(hugeRes.status).toBe(413);

    // 4. POST /api/study/grade -> 400 malformed / non-object JSON
    for (const badBody of ["", "{broken", "[]", "null", '"str"', "123"]) {
      const res = await postStudyGrade(
        new NextRequest("http://localhost:3100/api/study/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: badBody,
        }),
      );
      expect(res.status).toBe(400);
    }

    // 5. POST /api/study/grade -> 400 validation edge cases (duplicate unitIds, >12 unitIds, >12 answersByUnit keys, answer >1000 chars)
    const thirteenAnswersKeys: Record<string, Record<string, string>> = {};
    for (let i = 0; i < 13; i += 1) {
      thirteenAnswersKeys[`u-${i}`] = { "1": "A" };
    }

    const invalidGradePayloads: unknown[] = [
      // duplicate unitIds (must return 400, never silently dedupe)
      {
        mode: "groups",
        unitIds: [cam19P1Tfng.id, cam19P1Tfng.id],
        answersByUnit: {},
      },
      // empty unitIds
      {
        mode: "groups",
        unitIds: [],
        answersByUnit: {},
      },
      // > 12 unitIds
      {
        mode: "groups",
        unitIds: thirteenIds,
        answersByUnit: {},
      },
      // > 12 keys in answersByUnit
      {
        mode: "groups",
        unitIds: [cam19P1Tfng.id],
        answersByUnit: thirteenAnswersKeys,
      },
      // answer > 1000 chars
      {
        mode: "groups",
        unitIds: [cam19P1Tfng.id],
        answersByUnit: { [cam19P1Tfng.id]: { "1": "a".repeat(1001) } },
      },
    ];

    for (const payload of invalidGradePayloads) {
      const res = await postStudyGrade(
        new NextRequest("http://localhost:3100/api/study/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
      );
      expect(res.status).toBe(400);
    }

    // 6. POST /api/study/grade -> 404 when any unitId is missing
    const missingUnitRes = await postStudyGrade(
      new NextRequest("http://localhost:3100/api/study/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "groups",
          unitIds: [cam19P1Tfng.id, "does-not-exist-id"],
          answersByUnit: {},
        }),
      }),
    );
    expect(missingUnitRes.status).toBe(404);

    // 7. POST /api/study/grade -> 200 multi-unit with overlapping Q1 + wordLimit + MCQ_MULTI + display-index locatedEvidence
    const gradeRes = await postStudyGrade(
      new NextRequest("http://localhost:3100/api/study/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "groups",
          unitIds: [
            cam19P1Tfng.id,
            obsidianMatchGroup.id,
            cam19P1Fill.id,
            fullTestP2McqMulti!.id,
          ],
          answersByUnit: {
            // Both cam19P1Tfng and obsidianMatchGroup have Question 1!
            [cam19P1Tfng.id]: { "1": "FALSE", "7": "TRUE" },
            [obsidianMatchGroup.id]: { "1": "C", "2": "A" }, // Q1 right (C), Q2 wrong (B)
            [cam19P1Fill.id]: {
              "8": "  paint ",
              "9": "too much topspin", // exceeds wordLimit=1 -> INCORRECT
            },
            [fullTestP2McqMulti!.id]: {
              "23": "C",
              "24": "A", // reversed order -> 2/2 CORRECT
            },
          },
          flaggedByUnit: {
            [cam19P1Tfng.id]: [7],
          },
          highlightsByUnit: {
            [cam19P1Tfng.id]: [
              {
                id: "hl-display-idx-5",
                paragraphIndex: 5, // display index 5 = originalIndex 8 (valid in 6-paragraph excerpt)
                startOffset: 0,
                endOffset: 20,
                color: "yellow",
              },
              {
                id: "hl-out-of-excerpt",
                paragraphIndex: 8, // >= 6 -> sanitized out
                startOffset: 0,
                endOffset: 10,
                color: "rose",
              },
            ],
          },
        }),
      }),
    );
    expect(gradeRes.status).toBe(200);
    const gradeJson = (await gradeRes.json()) as {
      ok: true;
      totalScore: number;
      totalQuestions: number;
      units: Array<{
        unitId: string;
        score: number;
        totalQuestions: number;
        questions: Array<{
          questionNumber: number;
          status: string;
          exceededWordLimit: boolean;
          isFlagged: boolean;
          locatedEvidence: {
            paragraphIndex: number | null;
            found: boolean;
          };
        }>;
        sanitizedHighlights: Array<{ id: string; paragraphIndex: number }>;
      }>;
    };

    expect(gradeJson.ok).toBe(true);
    expect(gradeJson.units).toHaveLength(4);

    // Unit 0 (cam19P1Tfng): Q1 FALSE (correct), Q7 TRUE (correct & flagged, evidence at display index 5!)
    const u0 = gradeJson.units[0];
    expect(u0.score).toBe(2);
    const u0Q7 = u0.questions.find((q) => q.questionNumber === 7);
    expect(u0Q7?.status).toBe("CORRECT");
    expect(u0Q7?.isFlagged).toBe(true);
    expect(u0Q7?.locatedEvidence.found).toBe(true);
    expect(u0Q7?.locatedEvidence.paragraphIndex).toBe(5);
    expect(u0.sanitizedHighlights).toEqual([
      expect.objectContaining({ id: "hl-display-idx-5", paragraphIndex: 5 }),
    ]);

    // Unit 1 (obsidianMatchGroup): Q1 C (correct, isolated from Unit 0 Q1!), Q2 A (incorrect)
    const u1 = gradeJson.units[1];
    expect(u1.score).toBe(1);
    expect(u1.questions.find((q) => q.questionNumber === 1)?.status).toBe(
      "CORRECT",
    );
    expect(u1.questions.find((q) => q.questionNumber === 2)?.status).toBe(
      "INCORRECT",
    );

    // Unit 2 (cam19P1Fill): Q8 "paint" correct, Q9 exceeds wordLimit=1 -> INCORRECT
    const u2 = gradeJson.units[2];
    expect(u2.score).toBe(1);
    expect(u2.questions.find((q) => q.questionNumber === 8)?.status).toBe(
      "CORRECT",
    );
    const u2Q9 = u2.questions.find((q) => q.questionNumber === 9);
    expect(u2Q9?.status).toBe("INCORRECT");
    expect(u2Q9?.exceededWordLimit).toBe(true);

    // Unit 3 (MCQ_MULTI): reversed C + A -> 2/2 CORRECT
    const u3 = gradeJson.units[3];
    expect(u3.score).toBe(2);
    expect(gradeJson.totalScore).toBe(6);

    // Study Mode NEVER writes to Attempt table
    const attemptsCount = await prisma.attempt.count();
    expect(attemptsCount).toBe(0);
  });
});
