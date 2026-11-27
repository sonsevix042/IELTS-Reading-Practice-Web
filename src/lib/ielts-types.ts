export const TEST_MODES = ["SINGLE_PASSAGE", "FULL_TEST"] as const;
export type TestModeValue = (typeof TEST_MODES)[number];

export const QUESTION_TYPES = [
  "FILL_BLANK",
  "SUMMARY_COMPLETION",
  "TABLE_COMPLETION",
  "SHORT_ANSWER",
  "TFNG",
  "YNNG",
  "MCQ_SINGLE",
  "MCQ_MULTI",
  "MATCHING_HEADINGS",
  "MATCHING_INFORMATION",
  "MATCHING_FEATURES",
  "MATCHING_SENTENCE_ENDINGS",
  "SUMMARY_WORD_BANK",
] as const;
export type QuestionTypeValue = (typeof QUESTION_TYPES)[number];

export const COMPLETION_QUESTION_TYPES = new Set<QuestionTypeValue>([
  "FILL_BLANK",
  "SUMMARY_COMPLETION",
  "TABLE_COMPLETION",
  "SHORT_ANSWER",
]);

export const MATCHING_OPTION_QUESTION_TYPES = new Set<QuestionTypeValue>([
  "MATCHING_HEADINGS",
  "MATCHING_INFORMATION",
  "MATCHING_FEATURES",
  "MATCHING_SENTENCE_ENDINGS",
  "SUMMARY_WORD_BANK",
]);

export const RESERVED_SLUGS = new Set([
  "template",
  "import",
  "new",
  "api",
  "admin",
  "tests",
  "practice",
]);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export interface QuestionTypeMeta {
  label: string;
  shortLabel: string;
  category: "Completion" | "Selection" | "Matching";
  categoryVi: string;
}

export const QUESTION_TYPE_META: Record<QuestionTypeValue, QuestionTypeMeta> = {
  FILL_BLANK: {
    label: "Sentence / Note Completion",
    shortLabel: "Note / Sentence",
    category: "Completion",
    categoryVi: "Điền từ",
  },
  SUMMARY_COMPLETION: {
    label: "Summary Completion",
    shortLabel: "Summary",
    category: "Completion",
    categoryVi: "Điền từ",
  },
  TABLE_COMPLETION: {
    label: "Table Completion",
    shortLabel: "Table",
    category: "Completion",
    categoryVi: "Điền từ",
  },
  SHORT_ANSWER: {
    label: "Short-answer Questions",
    shortLabel: "Short Answer",
    category: "Completion",
    categoryVi: "Điền từ",
  },
  TFNG: {
    label: "True / False / Not Given",
    shortLabel: "True / False / NG",
    category: "Selection",
    categoryVi: "Chọn đáp án",
  },
  YNNG: {
    label: "Yes / No / Not Given",
    shortLabel: "Yes / No / NG",
    category: "Selection",
    categoryVi: "Chọn đáp án",
  },
  MCQ_SINGLE: {
    label: "Multiple Choice (Single)",
    shortLabel: "MCQ Single",
    category: "Selection",
    categoryVi: "Chọn đáp án",
  },
  MCQ_MULTI: {
    label: "Multiple Choice (Multiple)",
    shortLabel: "MCQ Multi",
    category: "Selection",
    categoryVi: "Chọn đáp án",
  },
  MATCHING_HEADINGS: {
    label: "Matching Headings",
    shortLabel: "Headings",
    category: "Matching",
    categoryVi: "Nối thông tin",
  },
  MATCHING_INFORMATION: {
    label: "Matching Information",
    shortLabel: "Paragraph Info",
    category: "Matching",
    categoryVi: "Nối thông tin",
  },
  MATCHING_FEATURES: {
    label: "Matching Features",
    shortLabel: "Features",
    category: "Matching",
    categoryVi: "Nối thông tin",
  },
  MATCHING_SENTENCE_ENDINGS: {
    label: "Matching Sentence Endings",
    shortLabel: "Sentence Endings",
    category: "Matching",
    categoryVi: "Nối thông tin",
  },
  SUMMARY_WORD_BANK: {
    label: "Summary (Word Bank)",
    shortLabel: "Word Bank",
    category: "Matching",
    categoryVi: "Nối thông tin",
  },
};

export interface OptionItem {
  key: string;
  text: string;
}

export interface PassageParagraph {
  label?: string;
  content: string;
}

export type GroupBody =
  | {
      kind: "paragraphs";
      title?: string;
      blocks: string[];
    }
  | {
      kind: "table";
      title?: string;
      headers: string[];
      rows: string[][];
    };

export interface PassageSummaryDTO {
  passageNumber: number;
  title: string;
  subtitle: string | null;
  questionCount: number;
  startQuestion: number;
  endQuestion: number;
  questionTypes: QuestionTypeValue[];
}

export interface TestSummaryDTO {
  id: string;
  slug: string;
  title: string;
  source: string;
  topic: string;
  mode: TestModeValue;
  durationSeconds: number;
  description: string | null;
  isSeeded: boolean;
  totalQuestions: number;
  passageCount: number;
  questionTypes: QuestionTypeValue[];
  completionStatus: "NOT_STARTED" | "COMPLETED";
  bestScore: number | null;
  bestBandScore: number | null;
  createdAt: string;
  passages: PassageSummaryDTO[];
}

export interface TestsListStatsDTO {
  totalTests: number;
  fullTestCount: number;
  singlePassageCount: number;
  completedTestsCount: number;
}

export interface TestsListResponseDTO {
  tests: TestSummaryDTO[];
  topics: string[];
  stats: TestsListStatsDTO;
}

export interface SafeQuestionDTO {
  id: string;
  questionNumber: number;
  prompt: string;
  options: OptionItem[] | null;
}

export interface SafeQuestionGroupDTO {
  id: string;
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
  questions: SafeQuestionDTO[];
}

export interface SafePassageDTO {
  id: string;
  passageNumber: number;
  title: string;
  subtitle: string | null;
  paragraphs: PassageParagraph[];
  questionGroups: SafeQuestionGroupDTO[];
}

export interface TestDetailDTO {
  id: string;
  slug: string;
  title: string;
  source: string;
  topic: string;
  mode: TestModeValue;
  durationSeconds: number;
  description: string | null;
  isSeeded: boolean;
  totalQuestions: number;
  passages: SafePassageDTO[];
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ImportPreviewPassageDTO {
  passageNumber: number;
  title: string;
  paragraphCount: number;
  questionCount: number;
  startQuestion: number;
  endQuestion: number;
  questionTypes: QuestionTypeValue[];
}

export interface ImportPreviewDTO {
  slug: string;
  title: string;
  source: string;
  topic: string;
  mode: TestModeValue;
  durationSeconds: number;
  description: string | null;
  passageCount: number;
  totalQuestions: number;
  questionTypes: QuestionTypeValue[];
  evidenceVerifiedCount: number;
  passages: ImportPreviewPassageDTO[];
  slugConflict?: boolean;
  suggestedSlug?: string;
}