import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { QUESTION_TYPES } from "@/lib/ielts-types";
import { validateTestImportPayload } from "@/lib/test-import-validator";
import { IELTS_READING_JSON_TEMPLATE } from "@/lib/test-template";
import { normalizeWhitespaceAndQuotes } from "@/lib/text-normalize";

function cloneTemplate(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(IELTS_READING_JSON_TEMPLATE)) as Record<
    string,
    unknown
  >;
}

describe("normalizeWhitespaceAndQuotes", () => {
  it("normalizes newlines, tabs, nbsp, smart quotes, and dashes", () => {
    const input =
      "  “Deep-sea\u00A0organisms”\n\tuse\u2014‘bioluminescence’\r\n  daily. ";
    expect(normalizeWhitespaceAndQuotes(input)).toBe(
      `"Deep-sea organisms" use-'bioluminescence' daily.`,
    );
  });
});

describe("Seed & Template Integrity (TC-01 / TC-02)", () => {
  it("validates IELTS_READING_JSON_TEMPLATE cleanly", () => {
    const res = validateTestImportPayload(cloneTemplate());
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.preview.totalQuestions).toBe(13);
      expect(res.preview.evidenceVerifiedCount).toBe(13);
    }
  });

  it("validates all seed files in data/tests/, covers all 13 QuestionTypes, and verifies 100% evidenceQuotes", () => {
    const dataDir = path.resolve(process.cwd(), "data", "tests");
    const files = fs
      .readdirSync(dataDir)
      .filter((f) => f.endsWith(".json"))
      .sort();

    expect(files.length).toBeGreaterThanOrEqual(3);

    let fullTests = 0;
    let singlePassages = 0;
    const coveredTypes = new Set<string>();

    for (const file of files) {
      const raw = JSON.parse(
        fs.readFileSync(path.join(dataDir, file), "utf8"),
      ) as unknown;
      const result = validateTestImportPayload(raw);
      expect(result.ok, `Seed file ${file} errors: ${result.ok ? "" : JSON.stringify(result.errors)}`).toBe(true);
      if (result.ok) {
        if (result.data.mode === "FULL_TEST") {
          fullTests += 1;
          expect(result.data.passages).toHaveLength(3);
          expect(result.preview.totalQuestions).toBe(40);
          expect(result.preview.evidenceVerifiedCount).toBe(40);
        } else {
          singlePassages += 1;
          expect(result.data.passages).toHaveLength(1);
          expect(result.preview.totalQuestions).toBeGreaterThanOrEqual(13);
          expect(result.preview.totalQuestions).toBeLessThanOrEqual(14);
          expect(result.preview.evidenceVerifiedCount).toBe(
            result.preview.totalQuestions,
          );
        }
        for (const qt of result.preview.questionTypes) {
          coveredTypes.add(qt);
        }
      }
    }

    expect(fullTests).toBeGreaterThanOrEqual(1);
    expect(singlePassages).toBeGreaterThanOrEqual(2);
    for (const qt of QUESTION_TYPES) {
      expect(coveredTypes.has(qt), `Missing QuestionType ${qt} in seed tests`).toBe(
        true,
      );
    }
  });
});

describe("validateTestImportPayload — Rejection & Edge Cases (TC-01)", () => {
  it("rejects non-object JSON payloads", () => {
    for (const bad of [null, [], "hello", 42, true]) {
      const res = validateTestImportPayload(bad);
      expect(res.ok).toBe(false);
    }
  });

  it("rejects invalid slug formats and reserved slugs", () => {
    for (const badSlug of [
      "ab",
      "Invalid Slug",
      "-leading-dash",
      "trailing-dash-",
      "double--dash",
      "import",
      "template",
      "practice",
      "tests",
    ]) {
      const payload = cloneTemplate();
      payload.slug = badSlug;
      const res = validateTestImportPayload(payload);
      expect(res.ok, `Expected slug "${badSlug}" to fail`).toBe(false);
    }
  });

  it("rejects SINGLE_PASSAGE with 12 questions or 2 passages", () => {
    const p12 = cloneTemplate() as any;
    p12.passages[0].questionGroups[3].endQuestion = 12;
    p12.passages[0].questionGroups[3].questions.pop();
    const res12 = validateTestImportPayload(p12);
    expect(res12.ok).toBe(false);

    const pTwoPassages = cloneTemplate() as any;
    pTwoPassages.passages.push({ ...pTwoPassages.passages[0], passageNumber: 2 });
    const resTwo = validateTestImportPayload(pTwoPassages);
    expect(resTwo.ok).toBe(false);
  });

  it("rejects FULL_TEST with 39 questions", () => {
    const fullPath = path.resolve(
      process.cwd(),
      "data",
      "tests",
      "full-test-01.json",
    );
    const full = JSON.parse(fs.readFileSync(fullPath, "utf8")) as any;
    const lastGroup = full.passages[2].questionGroups[2];
    lastGroup.endQuestion = 39;
    lastGroup.questions.pop();
    lastGroup.groupBody.blocks[1] = lastGroup.groupBody.blocks[1].replace(
      "{{q40}}",
      "capacity",
    );
    const res = validateTestImportPayload(full);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.message.includes("40"))).toBe(true);
    }
  });

  it("rejects duplicate or gapped question numbers", () => {
    const payload = cloneTemplate() as any;
    payload.passages[0].questionGroups[0].questions[2].questionNumber = 4;
    const res = validateTestImportPayload(payload);
    expect(res.ok).toBe(false);
  });

  it("rejects duplicate paragraph labels and missing labels on MATCHING_HEADINGS", () => {
    const matchingPath = path.resolve(
      process.cwd(),
      "data",
      "tests",
      "single-passage-02-mycorrhizal.json",
    );
    const dupLabel = JSON.parse(fs.readFileSync(matchingPath, "utf8")) as any;
    dupLabel.passages[0].paragraphs[1].label = "A";
    expect(validateTestImportPayload(dupLabel).ok).toBe(false);

    const missingLabel = JSON.parse(fs.readFileSync(matchingPath, "utf8")) as any;
    delete missingLabel.passages[0].paragraphs[0].label;
    expect(validateTestImportPayload(missingLabel).ok).toBe(false);
  });

  it("rejects duplicate keys in options and sharedOptions", () => {
    const payload = cloneTemplate() as any;
    payload.passages[0].questionGroups[1].questions[0].options[1].key = "a";
    const res = validateTestImportPayload(payload);
    expect(res.ok).toBe(false);
  });

  it("enforces MCQ_MULTI uniform options normalization and distinct answer keys", () => {
    const fullPath = path.resolve(
      process.cwd(),
      "data",
      "tests",
      "full-test-01.json",
    );
    const validPerQuestion = JSON.parse(fs.readFileSync(fullPath, "utf8")) as any;
    const mcqMulti = validPerQuestion.passages[1].questionGroups[2];
    const shared = mcqMulti.sharedOptions;
    delete mcqMulti.sharedOptions;
    mcqMulti.questions[0].options = shared;
    mcqMulti.questions[1].options = shared;

    const okRes = validateTestImportPayload(validPerQuestion);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      const normGroup = okRes.data.passages[1].questionGroups[2];
      expect(normGroup.sharedOptions).toHaveLength(5);
      expect(normGroup.questions[0].options).toBeNull();
    }

    const dupAnswer = JSON.parse(fs.readFileSync(fullPath, "utf8")) as any;
    dupAnswer.passages[1].questionGroups[2].questions[1].acceptedAnswers = ["A"];
    expect(validateTestImportPayload(dupAnswer).ok).toBe(false);
  });

  it("rejects missing {{qN}} placeholder in SUMMARY_COMPLETION and TABLE_COMPLETION", () => {
    const summaryBad = cloneTemplate() as any;
    summaryBad.passages[0].questionGroups[2].groupBody.blocks[0] =
      summaryBad.passages[0].questionGroups[2].groupBody.blocks[0].replace(
        "{{q10}}",
        "wildflowers",
      );
    expect(validateTestImportPayload(summaryBad).ok).toBe(false);

    const fullPath = path.resolve(
      process.cwd(),
      "data",
      "tests",
      "full-test-01.json",
    );
    const tableBad = JSON.parse(fs.readFileSync(fullPath, "utf8")) as any;
    tableBad.passages[0].questionGroups[1].groupBody.rows[0][1] =
      "Missing placeholder";
    expect(validateTestImportPayload(tableBad).ok).toBe(false);
  });

  it("rejects completion answers exceeding wordLimit", () => {
    const payload = cloneTemplate() as any;
    payload.passages[0].questionGroups[3].questions[0].acceptedAnswers = [
      "solitary bees and beetles",
    ];
    const res = validateTestImportPayload(payload);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.some((e) => e.message.includes("wordLimit"))).toBe(true);
    }
  });

  it("rejects invalid TFNG answer values and multiple answers", () => {
    const payload = cloneTemplate() as any;
    payload.passages[0].questionGroups[0].questions[0].acceptedAnswers = ["YES"];
    expect(validateTestImportPayload(payload).ok).toBe(false);

    const multiTfng = cloneTemplate() as any;
    multiTfng.passages[0].questionGroups[0].questions[0].acceptedAnswers = [
      "TRUE",
      "FALSE",
    ];
    expect(validateTestImportPayload(multiTfng).ok).toBe(false);
  });

  it("rejects fabricated evidenceQuote or wrong evidenceParagraphLabel", () => {
    const badQuote = cloneTemplate() as any;
    badQuote.passages[0].questionGroups[0].questions[0].evidenceQuote =
      "This exact sentence definitely does not appear anywhere in the passage.";
    const resQuote = validateTestImportPayload(badQuote);
    expect(resQuote.ok).toBe(false);
    if (!resQuote.ok) {
      expect(
        resQuote.errors.some((e) => e.message.includes("Passage 1, Câu 1")),
      ).toBe(true);
    }

    const wrongLabel = cloneTemplate() as any;
    wrongLabel.passages[0].questionGroups[0].questions[0].evidenceParagraphLabel =
      "D";
    const resLabel = validateTestImportPayload(wrongLabel);
    expect(resLabel.ok).toBe(false);
  });
});
