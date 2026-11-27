import { z } from "zod";
import {
  COMPLETION_QUESTION_TYPES,
  type GroupBody,
  type ImportPreviewDTO,
  MATCHING_OPTION_QUESTION_TYPES,
  type OptionItem,
  type PassageParagraph,
  QUESTION_TYPES,
  type QuestionTypeValue,
  RESERVED_SLUGS,
  SLUG_REGEX,
  TEST_MODES,
  type TestModeValue,
  type ValidationIssue,
} from "./ielts-types";
import {
  countWords,
  normalizeWhitespaceAndQuotes,
  slugifyTitle,
} from "./text-normalize";

const optionItemSchema = z.object({
  key: z
    .string({ error: "Khóa lựa chọn (key) phải là chuỗi." })
    .trim()
    .min(1, "Khóa lựa chọn (key) không được rỗng."),
  text: z
    .string({ error: "Nội dung lựa chọn (text) phải là chuỗi." })
    .trim()
    .min(1, "Nội dung lựa chọn (text) không được rỗng."),
});

const groupBodySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("paragraphs"),
    title: z.string().trim().optional(),
    blocks: z
      .array(z.string().trim().min(1, "Đoạn văn trong groupBody không được rỗng."))
      .min(1, "groupBody.blocks phải có ít nhất 1 đoạn."),
  }),
  z.object({
    kind: z.literal("table"),
    title: z.string().trim().optional(),
    headers: z
      .array(z.string().trim().min(1, "Tiêu đề cột bảng không được rỗng."))
      .min(1, "groupBody.headers phải có ít nhất 1 cột."),
    rows: z
      .array(z.array(z.string()))
      .min(1, "groupBody.rows phải có ít nhất 1 hàng."),
  }),
]);

const questionInputSchema = z.object({
  questionNumber: z
    .number({ error: "questionNumber phải là số nguyên." })
    .int("questionNumber phải là số nguyên.")
    .positive("questionNumber phải lớn hơn 0."),
  prompt: z
    .string({ error: "prompt phải là chuỗi." })
    .trim()
    .min(1, "Nội dung câu hỏi (prompt) không được để trống."),
  options: z.array(optionItemSchema).nullable().optional(),
  acceptedAnswers: z
    .array(z.string({ error: "Mỗi đáp án phải là chuỗi." }))
    .min(1, "Mỗi câu hỏi phải có ít nhất 1 đáp án hợp lệ (acceptedAnswers)."),
  explanation: z.string({ error: "explanation phải là chuỗi." }),
  evidenceQuote: z.string({ error: "evidenceQuote phải là chuỗi." }),
  evidenceParagraphLabel: z.string().trim().nullable().optional(),
});

const questionGroupInputSchema = z.object({
  questionType: z.enum(QUESTION_TYPES, {
    error: "questionType không thuộc 13 dạng câu hỏi IELTS Reading chuẩn.",
  }),
  startQuestion: z
    .number({ error: "startQuestion phải là số nguyên." })
    .int("startQuestion phải là số nguyên.")
    .positive("startQuestion phải lớn hơn 0."),
  endQuestion: z
    .number({ error: "endQuestion phải là số nguyên." })
    .int("endQuestion phải là số nguyên.")
    .positive("endQuestion phải lớn hơn 0."),
  instruction: z
    .string({ error: "instruction phải là chuỗi." })
    .trim()
    .min(5, "Hướng dẫn nhóm câu hỏi (instruction) tối thiểu 5 ký tự."),
  wordLimit: z
    .number({ error: "wordLimit phải là số nguyên." })
    .int("wordLimit phải là số nguyên.")
    .positive("wordLimit phải >= 1.")
    .nullable()
    .optional(),
  wordLimitLabel: z.string().trim().nullable().optional(),
  sharedOptions: z.array(optionItemSchema).nullable().optional(),
  groupBody: groupBodySchema.nullable().optional(),
  multiSelectCount: z
    .number({ error: "multiSelectCount phải là số nguyên." })
    .int("multiSelectCount phải là số nguyên.")
    .min(2, "multiSelectCount cho MCQ_MULTI phải >= 2.")
    .nullable()
    .optional(),
  questions: z
    .array(questionInputSchema)
    .min(1, "Mỗi nhóm câu hỏi phải có ít nhất 1 câu hỏi."),
});

const passageInputSchema = z.object({
  passageNumber: z
    .number({ error: "passageNumber phải là số nguyên." })
    .int("passageNumber phải là số nguyên.")
    .positive("passageNumber phải >= 1."),
  title: z
    .string({ error: "Tiêu đề Passage phải là chuỗi." })
    .trim()
    .min(3, "Tiêu đề Passage tối thiểu 3 ký tự."),
  subtitle: z.string().trim().nullable().optional(),
  paragraphs: z
    .array(
      z.object({
        label: z.string().trim().nullable().optional(),
        content: z.string({ error: "Nội dung đoạn văn phải là chuỗi." }),
      }),
    )
    .min(1, "Mỗi Passage phải có ít nhất 1 đoạn văn."),
  questionGroups: z
    .array(questionGroupInputSchema)
    .min(1, "Mỗi Passage phải có ít nhất 1 nhóm câu hỏi."),
});

const testImportSchema = z.object({
  slug: z.string({ error: "slug phải là chuỗi." }).optional(),
  title: z
    .string({ error: "title phải là chuỗi." })
    .trim()
    .min(3, "Tiêu đề đề thi (title) tối thiểu 3 ký tự."),
  source: z
    .string({ error: "source phải là chuỗi." })
    .trim()
    .min(2, "Nguồn đề (source) tối thiểu 2 ký tự."),
  topic: z
    .string({ error: "topic phải là chuỗi." })
    .trim()
    .min(2, "Chủ đề (topic) tối thiểu 2 ký tự."),
  mode: z.enum(TEST_MODES, {
    error: "Chế độ đề (mode) phải là SINGLE_PASSAGE hoặc FULL_TEST.",
  }),
  durationSeconds: z
    .number({ error: "durationSeconds phải là số nguyên." })
    .int("durationSeconds phải là số nguyên.")
    .positive("durationSeconds phải lớn hơn 0.")
    .optional(),
  description: z.string().trim().nullable().optional(),
  passages: z
    .array(passageInputSchema)
    .min(1, "Đề thi phải có ít nhất 1 Passage."),
});

export interface NormalizedQuestionPayload {
  questionNumber: number;
  prompt: string;
  options: OptionItem[] | null;
  acceptedAnswers: string[];
  explanation: string;
  evidenceQuote: string;
  evidenceParagraphLabel: string | null;
}

export interface NormalizedQuestionGroupPayload {
  orderIndex: number;
  questionType: QuestionTypeValue;
  startQuestion: number;
  endQuestion: number;
  instruction: string;
  wordLimit: number | null;
  wordLimitLabel: string | null;
  sharedOptions: OptionItem[] | null;
  groupBody: GroupBody | null;
  multiSelectCount: number | null;
  questions: NormalizedQuestionPayload[];
}

export interface NormalizedPassagePayload {
  passageNumber: number;
  title: string;
  subtitle: string | null;
  paragraphs: PassageParagraph[];
  questionGroups: NormalizedQuestionGroupPayload[];
}

export interface NormalizedTestPayload {
  slug: string;
  title: string;
  source: string;
  topic: string;
  mode: TestModeValue;
  durationSeconds: number;
  description: string | null;
  passages: NormalizedPassagePayload[];
}

export type ValidationResult =
  | {
      ok: true;
      data: NormalizedTestPayload;
      preview: ImportPreviewDTO;
    }
  | {
      ok: false;
      errors: ValidationIssue[];
    };

function formatZodPath(path: PropertyKey[]): string {
  if (path.length === 0) return "root";
  return path
    .map((segment, index) =>
      typeof segment === "number"
        ? `[${segment}]`
        : index === 0
          ? String(segment)
          : `.${String(segment)}`,
    )
    .join("");
}

function validateUniqueOptionKeys(
  items: OptionItem[],
  path: string,
  contextLabel: string,
  issues: ValidationIssue[],
): { normalized: OptionItem[]; keyMap: Map<string, string> } {
  const keyMap = new Map<string, string>();
  const normalized: OptionItem[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const key = items[i].key.trim();
    const text = items[i].text.trim();
    const lookup = key.toUpperCase();

    if (keyMap.has(lookup)) {
      issues.push({
        path: `${path}[${i}].key`,
        message: `${contextLabel}: Khóa lựa chọn "${key}" bị trùng lặp.`,
      });
    } else {
      keyMap.set(lookup, key);
    }

    normalized.push({ key, text });
  }

  return { normalized, keyMap };
}

function areOptionListsEqual(a: OptionItem[], b: OptionItem[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].key.trim().toUpperCase() !== b[i].key.trim().toUpperCase() ||
      normalizeWhitespaceAndQuotes(a[i].text) !==
        normalizeWhitespaceAndQuotes(b[i].text)
    ) {
      return false;
    }
  }
  return true;
}

function validateGroupBodyPlaceholders(
  groupBody: GroupBody,
  startQuestion: number,
  endQuestion: number,
  path: string,
  contextLabel: string,
  issues: ValidationIssue[],
): void {
  const texts: string[] = [];

  if (groupBody.kind === "paragraphs") {
    texts.push(...groupBody.blocks);
  } else {
    for (let r = 0; r < groupBody.rows.length; r += 1) {
      if (groupBody.rows[r].length !== groupBody.headers.length) {
        issues.push({
          path: `${path}.rows[${r}]`,
          message: `${contextLabel}: Hàng ${r + 1} của bảng có ${groupBody.rows[r].length} ô nhưng tiêu đề có ${groupBody.headers.length} cột.`,
        });
      }
      texts.push(...groupBody.rows[r]);
    }
  }

  const counts = new Map<number, number>();
  const pattern = /\{\{q(\d+)\}\}/g;

  for (const segment of texts) {
    let match: RegExpExecArray | null;
    pattern.lastIndex = 0;
    while ((match = pattern.exec(segment)) !== null) {
      const qNum = Number(match[1]);
      if (qNum < startQuestion || qNum > endQuestion) {
        issues.push({
          path,
          message: `${contextLabel}: Placeholder {{q${qNum}}} nằm ngoài dải câu hỏi ${startQuestion}–${endQuestion} của nhóm.`,
        });
      }
      counts.set(qNum, (counts.get(qNum) ?? 0) + 1);
    }
  }

  for (let q = startQuestion; q <= endQuestion; q += 1) {
    const count = counts.get(q) ?? 0;
    if (count === 0) {
      issues.push({
        path,
        message: `${contextLabel}: groupBody thiếu placeholder {{q${q}}} cho câu hỏi số ${q}.`,
      });
    } else if (count > 1) {
      issues.push({
        path,
        message: `${contextLabel}: Placeholder {{q${q}}} bị lặp ${count} lần trong groupBody.`,
      });
    }
  }
}

export function validateSlugFormat(slug: string): string | null {
  const trimmed = slug.trim();
  if (trimmed.length < 3 || trimmed.length > 80) {
    return `Mã định danh (slug) "${trimmed}" phải dài từ 3 đến 80 ký tự.`;
  }
  if (!SLUG_REGEX.test(trimmed)) {
    return `Mã định danh (slug) "${trimmed}" chỉ được chứa chữ thường a-z, số 0-9 và dấu gạch ngang nối đơn (không đầu/cuối).`;
  }
  if (RESERVED_SLUGS.has(trimmed)) {
    return `Mã định danh (slug) "${trimmed}" nằm trong danh sách từ khóa hệ thống bị cấm.`;
  }
  return null;
}

export function validateTestImportPayload(rawInput: unknown): ValidationResult {
  if (
    rawInput === null ||
    typeof rawInput !== "object" ||
    Array.isArray(rawInput)
  ) {
    return {
      ok: false,
      errors: [
        {
          path: "root",
          message:
            "Tệp JSON không hợp lệ: Dữ liệu gốc bắt buộc phải là một JSON object (không chấp nhận mảng, null hoặc giá trị đơn).",
        },
      ],
    };
  }

  const parsed = testImportSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => ({
        path: formatZodPath(issue.path),
        message: issue.message,
      })),
    };
  }

  const input = parsed.data;
  const issues: ValidationIssue[] = [];

  const resolvedSlug =
    input.slug !== undefined ? input.slug.trim() : slugifyTitle(input.title);
  const slugError = validateSlugFormat(resolvedSlug);
  if (slugError) {
    issues.push({ path: "slug", message: slugError });
  }

  const durationSeconds =
    input.durationSeconds ?? (input.mode === "FULL_TEST" ? 3600 : 1200);

  if (input.mode === "SINGLE_PASSAGE") {
    if (input.passages.length !== 1) {
      issues.push({
        path: "passages",
        message: `Chế độ SINGLE_PASSAGE yêu cầu đúng 1 Passage, hiện có ${input.passages.length} Passage.`,
      });
    }
  } else if (input.passages.length !== 3) {
    issues.push({
      path: "passages",
      message: `Chế độ FULL_TEST yêu cầu đúng 3 Passages, hiện có ${input.passages.length} Passage.`,
    });
  }

  let expectedQuestionNumber = 1;
  let evidenceVerifiedCount = 0;
  const allQuestionTypes = new Set<QuestionTypeValue>();
  const normalizedPassages: NormalizedPassagePayload[] = [];
  const previewPassages: ImportPreviewDTO["passages"] = [];

  for (let pIdx = 0; pIdx < input.passages.length; pIdx += 1) {
    const passage = input.passages[pIdx];
    const passagePath = `passages[${pIdx}]`;
    const expectedPassageNumber = pIdx + 1;

    if (passage.passageNumber !== expectedPassageNumber) {
      issues.push({
        path: `${passagePath}.passageNumber`,
        message: `Passage thứ ${expectedPassageNumber} phải có passageNumber = ${expectedPassageNumber} (hiện là ${passage.passageNumber}).`,
      });
    }

    const passageNeedsLabels = passage.questionGroups.some(
      (g) =>
        g.questionType === "MATCHING_HEADINGS" ||
        g.questionType === "MATCHING_INFORMATION",
    );

    const paragraphLabels = new Set<string>();
    const paragraphTextByLabel = new Map<string, string>();
    const normalizedParagraphs: PassageParagraph[] = [];
    const normalizedParagraphTexts: string[] = [];

    for (let paraIdx = 0; paraIdx < passage.paragraphs.length; paraIdx += 1) {
      const para = passage.paragraphs[paraIdx];
      const paraPath = `${passagePath}.paragraphs[${paraIdx}]`;
      const contentNorm = normalizeWhitespaceAndQuotes(para.content);

      if (!contentNorm) {
        issues.push({
          path: `${paraPath}.content`,
          message: `Passage ${passage.passageNumber}, Đoạn ${paraIdx + 1}: Nội dung đoạn văn không được để trống.`,
        });
      }

      const rawLabel = para.label?.trim() ?? "";
      const normLabel = rawLabel ? rawLabel.toUpperCase() : undefined;

      if (passageNeedsLabels && !normLabel) {
        issues.push({
          path: `${paraPath}.label`,
          message: `Passage ${passage.passageNumber}, Đoạn ${paraIdx + 1}: Bắt buộc đánh nhãn đoạn (VD: A, B, C...) vì Passage có câu hỏi Matching Headings / Matching Information.`,
        });
      }

      if (normLabel) {
        if (paragraphLabels.has(normLabel)) {
          issues.push({
            path: `${paraPath}.label`,
            message: `Passage ${passage.passageNumber}: Nhãn đoạn "${normLabel}" bị trùng lặp.`,
          });
        } else {
          paragraphLabels.add(normLabel);
          paragraphTextByLabel.set(normLabel, contentNorm);
        }
      }

      normalizedParagraphTexts.push(contentNorm);
      normalizedParagraphs.push({
        ...(normLabel ? { label: normLabel } : {}),
        content: para.content.trim(),
      });
    }

    const fullPassageTextNorm = normalizedParagraphTexts.join(" ");
    const passageQuestionTypes = new Set<QuestionTypeValue>();
    const passageStartQuestion = expectedQuestionNumber;
    const normalizedGroups: NormalizedQuestionGroupPayload[] = [];

    for (let gIdx = 0; gIdx < passage.questionGroups.length; gIdx += 1) {
      const group = passage.questionGroups[gIdx];
      const groupPath = `${passagePath}.questionGroups[${gIdx}]`;
      const groupContext = `Passage ${passage.passageNumber}, Nhóm ${gIdx + 1} (${group.questionType})`;
      passageQuestionTypes.add(group.questionType);
      allQuestionTypes.add(group.questionType);

      if (group.startQuestion > group.endQuestion) {
        issues.push({
          path: `${groupPath}.startQuestion`,
          message: `${groupContext}: startQuestion (${group.startQuestion}) không được lớn hơn endQuestion (${group.endQuestion}).`,
        });
      }

      const expectedGroupLen = Math.max(
        0,
        group.endQuestion - group.startQuestion + 1,
      );
      if (
        group.startQuestion <= group.endQuestion &&
        group.questions.length !== expectedGroupLen
      ) {
        issues.push({
          path: `${groupPath}.questions`,
          message: `${groupContext}: Dải câu ${group.startQuestion}–${group.endQuestion} yêu cầu ${expectedGroupLen} câu hỏi nhưng hiện có ${group.questions.length} câu.`,
        });
      }

      let normalizedSharedOptions: OptionItem[] | null = null;
      let sharedKeyMap = new Map<string, string>();

      if (group.sharedOptions && group.sharedOptions.length > 0) {
        const res = validateUniqueOptionKeys(
          group.sharedOptions,
          `${groupPath}.sharedOptions`,
          groupContext,
          issues,
        );
        normalizedSharedOptions = res.normalized;
        sharedKeyMap = res.keyMap;
      }

      if (group.questionType === "MCQ_MULTI") {
        if (expectedGroupLen < 2) {
          issues.push({
            path: groupPath,
            message: `${groupContext}: Dạng MCQ_MULTI phải là cụm từ 2 câu hỏi trở lên.`,
          });
        }
        if (group.multiSelectCount !== expectedGroupLen) {
          issues.push({
            path: `${groupPath}.multiSelectCount`,
            message: `${groupContext}: multiSelectCount (${group.multiSelectCount ?? "thiếu"}) phải bằng số lượng câu hỏi trong nhóm (${expectedGroupLen}).`,
          });
        }

        if (!normalizedSharedOptions) {
          const firstOpts = group.questions[0]?.options;
          if (!firstOpts || firstOpts.length === 0) {
            issues.push({
              path: `${groupPath}.sharedOptions`,
              message: `${groupContext}: MCQ_MULTI bắt buộc khai báo sharedOptions (hoặc options đồng nhất ở các câu trong nhóm).`,
            });
          } else {
            const firstRes = validateUniqueOptionKeys(
              firstOpts,
              `${groupPath}.questions[0].options`,
              groupContext,
              issues,
            );
            let allMatch = true;
            for (let qIdx = 1; qIdx < group.questions.length; qIdx += 1) {
              const qOpts = group.questions[qIdx].options ?? [];
              if (!areOptionListsEqual(firstRes.normalized, qOpts)) {
                allMatch = false;
                issues.push({
                  path: `${groupPath}.questions[${qIdx}].options`,
                  message: `${groupContext}: Bộ lựa chọn options của Câu ${group.questions[qIdx].questionNumber} phải đồng nhất với các câu khác trong cụm MCQ_MULTI.`,
                });
              }
            }
            if (allMatch) {
              normalizedSharedOptions = firstRes.normalized;
              sharedKeyMap = firstRes.keyMap;
            }
          }
        }

        if (
          normalizedSharedOptions &&
          normalizedSharedOptions.length < expectedGroupLen + 1
        ) {
          issues.push({
            path: `${groupPath}.sharedOptions`,
            message: `${groupContext}: MCQ_MULTI chọn ${expectedGroupLen} đáp án cần tối thiểu ${expectedGroupLen + 1} lựa chọn (hiện có ${normalizedSharedOptions.length}).`,
          });
        }
      }

      if (MATCHING_OPTION_QUESTION_TYPES.has(group.questionType)) {
        if (!normalizedSharedOptions || normalizedSharedOptions.length === 0) {
          issues.push({
            path: `${groupPath}.sharedOptions`,
            message: `${groupContext}: Bắt buộc khai báo danh sách sharedOptions không rỗng.`,
          });
        } else if (group.questionType === "MATCHING_INFORMATION") {
          for (const opt of normalizedSharedOptions) {
            if (!paragraphLabels.has(opt.key.toUpperCase())) {
              issues.push({
                path: `${groupPath}.sharedOptions`,
                message: `${groupContext}: Lựa chọn đoạn "${opt.key}" trong sharedOptions không khớp nhãn đoạn nào của Passage ${passage.passageNumber}.`,
              });
            }
          }
        }
      }

      if (COMPLETION_QUESTION_TYPES.has(group.questionType)) {
        if (!group.wordLimit || group.wordLimit < 1) {
          issues.push({
            path: `${groupPath}.wordLimit`,
            message: `${groupContext}: Nhóm câu hỏi điền từ / trả lời ngắn bắt buộc khai báo wordLimit >= 1.`,
          });
        }
      }

      if (
        group.questionType === "SUMMARY_COMPLETION" ||
        group.questionType === "SUMMARY_WORD_BANK"
      ) {
        if (!group.groupBody || group.groupBody.kind !== "paragraphs") {
          issues.push({
            path: `${groupPath}.groupBody`,
            message: `${groupContext}: Bắt buộc có groupBody định dạng { kind: "paragraphs", blocks: [...] } chứa các placeholder {{qN}}.`,
          });
        } else {
          validateGroupBodyPlaceholders(
            group.groupBody,
            group.startQuestion,
            group.endQuestion,
            `${groupPath}.groupBody`,
            groupContext,
            issues,
          );
        }
      } else if (group.questionType === "TABLE_COMPLETION") {
        if (!group.groupBody || group.groupBody.kind !== "table") {
          issues.push({
            path: `${groupPath}.groupBody`,
            message: `${groupContext}: Bắt buộc có groupBody định dạng { kind: "table", headers: [...], rows: [[...]] } chứa các placeholder {{qN}}.`,
          });
        } else {
          validateGroupBodyPlaceholders(
            group.groupBody,
            group.startQuestion,
            group.endQuestion,
            `${groupPath}.groupBody`,
            groupContext,
            issues,
          );
        }
      } else if (group.questionType === "FILL_BLANK" && group.groupBody) {
        if (group.groupBody.kind !== "paragraphs") {
          issues.push({
            path: `${groupPath}.groupBody`,
            message: `${groupContext}: groupBody cho FILL_BLANK chỉ hỗ trợ kind = "paragraphs".`,
          });
        } else {
          validateGroupBodyPlaceholders(
            group.groupBody,
            group.startQuestion,
            group.endQuestion,
            `${groupPath}.groupBody`,
            groupContext,
            issues,
          );
        }
      }

      const mcqMultiUsedKeys = new Set<string>();
      const normalizedQuestions: NormalizedQuestionPayload[] = [];

      for (let qIdx = 0; qIdx < group.questions.length; qIdx += 1) {
        const q = group.questions[qIdx];
        const qPath = `${groupPath}.questions[${qIdx}]`;
        const qContext = `Passage ${passage.passageNumber}, Câu ${q.questionNumber}`;
        const expectedInGroup = group.startQuestion + qIdx;

        if (q.questionNumber !== expectedInGroup) {
          issues.push({
            path: `${qPath}.questionNumber`,
            message: `${qContext}: Thứ tự câu hỏi trong nhóm phải là ${expectedInGroup} (hiện là ${q.questionNumber}).`,
          });
        }

        if (q.questionNumber !== expectedQuestionNumber) {
          issues.push({
            path: `${qPath}.questionNumber`,
            message: `${qContext}: Số thứ tự câu hỏi toàn đề phải liên tục, kỳ vọng Câu ${expectedQuestionNumber} nhưng gặp Câu ${q.questionNumber}.`,
          });
        }
        expectedQuestionNumber += 1;

        const cleanedAnswers = q.acceptedAnswers
          .map((a) => normalizeWhitespaceAndQuotes(a))
          .filter(Boolean);

        if (cleanedAnswers.length === 0) {
          issues.push({
            path: `${qPath}.acceptedAnswers`,
            message: `${qContext}: Đáp án hợp lệ không được chứa toàn khoảng trắng.`,
          });
        }

        let normalizedQuestionOptions: OptionItem[] | null = null;
        let normalizedAccepted = cleanedAnswers;

        if (group.questionType === "TFNG") {
          if (cleanedAnswers.length !== 1) {
            issues.push({
              path: `${qPath}.acceptedAnswers`,
              message: `${qContext}: Dạng TFNG chỉ được phép có đúng 1 đáp án.`,
            });
          } else {
            const val = cleanedAnswers[0].toUpperCase();
            if (!["TRUE", "FALSE", "NOT GIVEN"].includes(val)) {
              issues.push({
                path: `${qPath}.acceptedAnswers`,
                message: `${qContext}: Dạng TFNG chỉ chấp nhận "TRUE", "FALSE" hoặc "NOT GIVEN" (nhận "${cleanedAnswers[0]}").`,
              });
            }
            normalizedAccepted = [val];
          }
        } else if (group.questionType === "YNNG") {
          if (cleanedAnswers.length !== 1) {
            issues.push({
              path: `${qPath}.acceptedAnswers`,
              message: `${qContext}: Dạng YNNG chỉ được phép có đúng 1 đáp án.`,
            });
          } else {
            const val = cleanedAnswers[0].toUpperCase();
            if (!["YES", "NO", "NOT GIVEN"].includes(val)) {
              issues.push({
                path: `${qPath}.acceptedAnswers`,
                message: `${qContext}: Dạng YNNG chỉ chấp nhận "YES", "NO" hoặc "NOT GIVEN" (nhận "${cleanedAnswers[0]}").`,
              });
            }
            normalizedAccepted = [val];
          }
        } else if (group.questionType === "MCQ_SINGLE") {
          if (!q.options || q.options.length < 2) {
            issues.push({
              path: `${qPath}.options`,
              message: `${qContext}: Dạng MCQ_SINGLE cần tối thiểu 2 lựa chọn (options).`,
            });
          } else {
            const optRes = validateUniqueOptionKeys(
              q.options,
              `${qPath}.options`,
              qContext,
              issues,
            );
            normalizedQuestionOptions = optRes.normalized;

            if (cleanedAnswers.length !== 1) {
              issues.push({
                path: `${qPath}.acceptedAnswers`,
                message: `${qContext}: Dạng MCQ_SINGLE chỉ được phép có đúng 1 đáp án.`,
              });
            } else {
              const matchedKey = optRes.keyMap.get(
                cleanedAnswers[0].toUpperCase(),
              );
              if (!matchedKey) {
                issues.push({
                  path: `${qPath}.acceptedAnswers`,
                  message: `${qContext}: Đáp án "${cleanedAnswers[0]}" không khớp khóa (key) nào trong options.`,
                });
              } else {
                normalizedAccepted = [matchedKey];
              }
            }
          }
        } else if (group.questionType === "MCQ_MULTI") {
          if (cleanedAnswers.length !== 1) {
            issues.push({
              path: `${qPath}.acceptedAnswers`,
              message: `${qContext}: Mỗi vị trí câu trong nhóm MCQ_MULTI phải giữ đúng 1 khóa đáp án (acceptedAnswers length === 1).`,
            });
          } else if (normalizedSharedOptions) {
            const matchedKey = sharedKeyMap.get(cleanedAnswers[0].toUpperCase());
            if (!matchedKey) {
              issues.push({
                path: `${qPath}.acceptedAnswers`,
                message: `${qContext}: Đáp án "${cleanedAnswers[0]}" không tồn tại trong sharedOptions của nhóm MCQ_MULTI.`,
              });
            } else if (mcqMultiUsedKeys.has(matchedKey.toUpperCase())) {
              issues.push({
                path: `${qPath}.acceptedAnswers`,
                message: `${qContext}: Đáp án "${matchedKey}" bị trùng với một câu khác trong cùng nhóm MCQ_MULTI.`,
              });
            } else {
              mcqMultiUsedKeys.add(matchedKey.toUpperCase());
              normalizedAccepted = [matchedKey];
            }
          }
        } else if (MATCHING_OPTION_QUESTION_TYPES.has(group.questionType)) {
          if (cleanedAnswers.length !== 1) {
            issues.push({
              path: `${qPath}.acceptedAnswers`,
              message: `${qContext}: Dạng ${group.questionType} chỉ được phép có đúng 1 đáp án.`,
            });
          } else if (normalizedSharedOptions) {
            const matchedKey = sharedKeyMap.get(cleanedAnswers[0].toUpperCase());
            if (!matchedKey) {
              issues.push({
                path: `${qPath}.acceptedAnswers`,
                message: `${qContext}: Đáp án "${cleanedAnswers[0]}" không khớp khóa (key) nào trong sharedOptions.`,
              });
            } else {
              normalizedAccepted = [matchedKey];
            }
          }
        } else if (COMPLETION_QUESTION_TYPES.has(group.questionType)) {
          const limit = group.wordLimit ?? 0;
          if (limit >= 1) {
            for (const ans of cleanedAnswers) {
              const wc = countWords(ans);
              if (wc > limit) {
                issues.push({
                  path: `${qPath}.acceptedAnswers`,
                  message: `${qContext}: Biến thể đáp án "${ans}" có ${wc} từ, vượt quá giới hạn wordLimit = ${limit}.`,
                });
              }
            }
          }
        }

        const explanationNorm = normalizeWhitespaceAndQuotes(q.explanation);
        if (explanationNorm.length < 10) {
          issues.push({
            path: `${qPath}.explanation`,
            message: `${qContext}: Giải thích (explanation) tối thiểu 10 ký tự sau chuẩn hóa.`,
          });
        }

        const evidenceNorm = normalizeWhitespaceAndQuotes(q.evidenceQuote);
        const evidenceLabelNorm = q.evidenceParagraphLabel?.trim()
          ? q.evidenceParagraphLabel.trim().toUpperCase()
          : null;

        if (evidenceNorm.length < 8) {
          issues.push({
            path: `${qPath}.evidenceQuote`,
            message: `${qContext}: Trích dẫn dẫn chứng (evidenceQuote) tối thiểu 8 ký tự sau chuẩn hóa.`,
          });
        } else {
          if (!fullPassageTextNorm.includes(evidenceNorm)) {
            issues.push({
              path: `${qPath}.evidenceQuote`,
              message: `${qContext}: Trích dẫn dẫn chứng (evidenceQuote) không được tìm thấy trong nội dung văn bản Passage ${passage.passageNumber}.`,
            });
          } else if (evidenceLabelNorm) {
            const targetParagraph = paragraphTextByLabel.get(evidenceLabelNorm);
            if (!targetParagraph) {
              issues.push({
                path: `${qPath}.evidenceParagraphLabel`,
                message: `${qContext}: Nhãn đoạn dẫn chứng "${evidenceLabelNorm}" không tồn tại trong Passage ${passage.passageNumber}.`,
              });
            } else if (!targetParagraph.includes(evidenceNorm)) {
              issues.push({
                path: `${qPath}.evidenceQuote`,
                message: `${qContext}: Trích dẫn dẫn chứng (evidenceQuote) không nằm trong đoạn "${evidenceLabelNorm}" của Passage ${passage.passageNumber}.`,
              });
            } else {
              evidenceVerifiedCount += 1;
            }
          } else {
            evidenceVerifiedCount += 1;
          }
        }

        normalizedQuestions.push({
          questionNumber: q.questionNumber,
          prompt: q.prompt.trim(),
          options: normalizedQuestionOptions,
          acceptedAnswers: normalizedAccepted,
          explanation: q.explanation.trim(),
          evidenceQuote: q.evidenceQuote.trim(),
          evidenceParagraphLabel: evidenceLabelNorm,
        });
      }

      normalizedGroups.push({
        orderIndex: gIdx + 1,
        questionType: group.questionType,
        startQuestion: group.startQuestion,
        endQuestion: group.endQuestion,
        instruction: group.instruction.trim(),
        wordLimit: group.wordLimit ?? null,
        wordLimitLabel: group.wordLimitLabel?.trim() || null,
        sharedOptions: normalizedSharedOptions,
        groupBody: group.groupBody ?? null,
        multiSelectCount:
          group.questionType === "MCQ_MULTI"
            ? (group.multiSelectCount ?? null)
            : null,
        questions: normalizedQuestions,
      });
    }

    const passageEndQuestion = expectedQuestionNumber - 1;
    const passageQuestionCount =
      passageEndQuestion >= passageStartQuestion
        ? passageEndQuestion - passageStartQuestion + 1
        : 0;

    normalizedPassages.push({
      passageNumber: passage.passageNumber,
      title: passage.title.trim(),
      subtitle: passage.subtitle?.trim() || null,
      paragraphs: normalizedParagraphs,
      questionGroups: normalizedGroups,
    });

    previewPassages.push({
      passageNumber: passage.passageNumber,
      title: passage.title.trim(),
      paragraphCount: normalizedParagraphs.length,
      questionCount: passageQuestionCount,
      startQuestion: passageStartQuestion,
      endQuestion: passageEndQuestion,
      questionTypes: Array.from(passageQuestionTypes),
    });
  }

  const totalQuestions = expectedQuestionNumber - 1;
  if (input.mode === "SINGLE_PASSAGE") {
    if (totalQuestions < 13 || totalQuestions > 14) {
      issues.push({
        path: "passages",
        message: `Chế độ SINGLE_PASSAGE yêu cầu tổng số câu hỏi từ 13 đến 14 câu (hiện có ${totalQuestions} câu).`,
      });
    }
  } else if (totalQuestions !== 40) {
    issues.push({
      path: "passages",
      message: `Chế độ FULL_TEST yêu cầu đúng 40 câu hỏi (hiện có ${totalQuestions} câu).`,
    });
  }

  if (issues.length > 0) {
    return { ok: false, errors: issues };
  }

  const data: NormalizedTestPayload = {
    slug: resolvedSlug,
    title: input.title.trim(),
    source: input.source.trim(),
    topic: input.topic.trim(),
    mode: input.mode,
    durationSeconds,
    description: input.description?.trim() || null,
    passages: normalizedPassages,
  };

  const preview: ImportPreviewDTO = {
    slug: data.slug,
    title: data.title,
    source: data.source,
    topic: data.topic,
    mode: data.mode,
    durationSeconds: data.durationSeconds,
    description: data.description,
    passageCount: data.passages.length,
    totalQuestions,
    questionTypes: Array.from(allQuestionTypes),
    evidenceVerifiedCount,
    passages: previewPassages,
  };

  return { ok: true, data, preview };
}
