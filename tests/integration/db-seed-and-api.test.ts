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
  let getAttemptById: typeof import("@/app/api/attempts/[attemptId]/route").GET;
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
    ({ POST: submitAttempt } = await import("@/app/api/attempts/route"));
    ({ GET: getAttemptById } = await import(
      "@/app/api/attempts/[attemptId]/route"
    ));
    ({ IELTS_READING_JSON_TEMPLATE } = await import("@/lib/test-template"));
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.attempt.deleteMany();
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
});
