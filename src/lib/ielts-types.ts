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
  completedAttemptsCount: number;
  bestScore: number | null;
  bestScoreTotalQuestions: number | null;
  bestAccuracyPercent: number | null;
  bestBandScore: number | null;
  bestBandIsEstimated: boolean;
  bestAttemptPassageNumber: number | null;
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

export const SUBMIT_REASONS = ["MANUAL", "EXPIRED"] as const;
export type SubmitReasonValue = (typeof SUBMIT_REASONS)[number];

export const MAX_ATTEMPT_PAYLOAD_BYTES = 1024 * 1024;

export type QuestionGradingStatus = "CORRECT" | "INCORRECT" | "UNANSWERED";

export interface GradedQuestionDetail {
  questionNumber: number;
  passageNumber: number;
  questionType: QuestionTypeValue;
  wordLimit: number | null;
  wordCount: number;
  exceededWordLimit: boolean;
  userAnswer: string;
  acceptedAnswers: string[];
  groupAcceptedAnswers: string[] | null;
  isCorrect: boolean;
  isUnanswered: boolean;
  isFlagged: boolean;
  status: QuestionGradingStatus;
}

export interface ReviewQuestionInfoDTO {
  id: string;
  questionNumber: number;
  prompt: string;
  options: OptionItem[] | null;
  acceptedAnswers: string[];
  explanation: string;
  evidenceQuote: string;
  evidenceParagraphLabel: string | null;
}

export interface ReviewQuestionGroupDTO {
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
  questions: ReviewQuestionInfoDTO[];
}

export interface ReviewPassageDTO {
  id: string;
  passageNumber: number;
  title: string;
  subtitle: string | null;
  paragraphs: PassageParagraph[];
  questionGroups: ReviewQuestionGroupDTO[];
}

export interface ReviewQuestionDetail extends GradedQuestionDetail {
  prompt: string;
  instruction: string;
  options: OptionItem[] | null;
  sharedOptions: OptionItem[] | null;
  explanation: string;
  evidenceQuote: string;
  evidenceParagraphLabel: string | null;
}

export interface PassageBreakdownItem {
  passageNumber: number;
  passageTitle: string;
  startQuestion: number;
  endQuestion: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercent: number;
}

export interface QuestionTypeBreakdownItem {
  questionType: QuestionTypeValue;
  label: string;
  shortLabel: string;
  categoryVi: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercent: number;
}

export interface GradedAttemptResult {
  score: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  flaggedCount: number;
  accuracyPercent: number;
  bandScore: number;
  isEstimatedBand: boolean;
  equivalentScore40: number;
  questions: GradedQuestionDetail[];
  passageBreakdown: PassageBreakdownItem[];
  questionTypeBreakdown: QuestionTypeBreakdownItem[];
}

export interface AttemptHighlightItem {
  id: string;
  passageNumber: number;
  paragraphIndex: number;
  startOffset: number;
  endOffset: number;
  color: "yellow" | "mint" | "rose";
}

export interface AttemptResultDTO {
  attemptId: string;
  testId: string;
  testSlug: string;
  testTitle: string;
  testSource: string;
  testTopic: string;
  testMode: TestModeValue;
  attemptMode: TestModeValue;
  passageNumber: number | null;
  durationSeconds: number;
  effectiveDurationSeconds: number;
  configuredDurationSeconds: number;
  isCustomDuration: boolean;
  submitReason: SubmitReasonValue;
  timeSpentSeconds: number;
  submittedAt: string;
  submittedAtFormatted: string;
  score: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  flaggedCount: number;
  accuracyPercent: number;
  bandScore: number;
  isEstimatedBand: boolean;
  equivalentScore40: number;
  questions: ReviewQuestionDetail[];
  passages: ReviewPassageDTO[];
  passageBreakdown: PassageBreakdownItem[];
  questionTypeBreakdown: QuestionTypeBreakdownItem[];
  flaggedQuestions: number[];
  highlights: AttemptHighlightItem[];
}

export interface SubmitAttemptRequestDTO {
  testSlug: string;
  mode?: TestModeValue;
  passageNumber?: number | null;
  submitReason?: "manual" | "expired" | SubmitReasonValue;
  timeSpentSeconds: number;
  configuredDurationSeconds?: number | null;
  answers: Record<string, string>;
  flaggedQuestions?: number[];
  highlights?: AttemptHighlightItem[];
}

export interface SubmitAttemptResponseDTO {
  ok: true;
  attemptId: string;
  result: AttemptResultDTO;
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

export const HISTORY_SORT_OPTIONS = [
  "newest",
  "oldest",
  "highest_band",
  "highest_score",
] as const;
export type HistorySortOption = (typeof HISTORY_SORT_OPTIONS)[number];

export interface HistoryAttemptSummaryDTO {
  attemptId: string;
  testId: string;
  testSlug: string;
  testTitle: string;
  testSource: string;
  testTopic: string;
  testMode: TestModeValue;
  attemptMode: TestModeValue;
  passageNumber: number | null;
  submitReason: SubmitReasonValue;
  score: number;
  totalQuestions: number;
  accuracyPercent: number;
  bandScore: number;
  isEstimatedBand: boolean;
  timeSpentSeconds: number;
  defaultDurationSeconds: number;
  configuredDurationSeconds: number;
  isCustomDuration: boolean;
  submittedAt: string;
  submittedAtFormatted: string;
  questionTypeBreakdown: QuestionTypeBreakdownItem[];
}

export interface BandTrendPointDTO {
  attemptId: string;
  index: number;
  testSlug: string;
  testTitle: string;
  attemptMode: TestModeValue;
  passageNumber: number | null;
  bandScore: number;
  isEstimatedBand: boolean;
  score: number;
  totalQuestions: number;
  accuracyPercent: number;
  submittedAt: string;
  submittedAtFormatted: string;
}

export interface CumulativeQuestionTypeStatDTO extends QuestionTypeBreakdownItem {
  attemptsCount: number;
  isWeakest: boolean;
  needsImprovement: boolean;
}

export interface HistoryAnalyticsDTO {
  totalCompletedCount: number;
  fullTestCount: number;
  singlePassageCount: number;
  officialBandCount: number;
  estimatedBandCount: number;
  averageBandScore: number | null;
  highestBandScore: number | null;
  highestOfficialBandScore: number | null;
  averageAccuracyPercent: number | null;
  weakestAccuracy: number | null;
  weakestQuestionTypes: QuestionTypeValue[];
  bandTrend: BandTrendPointDTO[];
  cumulativeQuestionTypeStats: CumulativeQuestionTypeStatDTO[];
}

export interface HistoryAttemptsResponseDTO {
  attempts: HistoryAttemptSummaryDTO[];
  analytics: HistoryAnalyticsDTO;
  totalCompletedCount: number;
  filteredCount: number;
}

export const STUDY_MODES = ["groups", "passages"] as const;
export type StudyModeValue = (typeof STUDY_MODES)[number];
export const MAX_STUDY_UNITS = 12;

export interface StudyExcerptParagraphDTO {
  originalIndex: number;
  label: string;
  content: string;
  omittedBeforeCount: number;
}

export interface StudyCatalogGroupDTO {
  id: string;
  orderIndex: number;
  questionType: QuestionTypeValue;
  startQuestion: number;
  endQuestion: number;
  questionCount: number;
  wordLimitLabel: string | null;
  totalParagraphCount: number;
  relevantParagraphCount: number;
}

export interface StudyCatalogPassageDTO {
  id: string;
  passageNumber: number;
  title: string;
  subtitle: string | null;
  totalParagraphCount: number;
  totalQuestions: number;
  questionTypes: QuestionTypeValue[];
  groups: StudyCatalogGroupDTO[];
}

export interface StudyCatalogTestDTO {
  id: string;
  slug: string;
  title: string;
  source: string;
  topic: string;
  mode: TestModeValue;
  isSeeded: boolean;
  totalQuestions: number;
  passages: StudyCatalogPassageDTO[];
}

export interface StudyCatalogDTO {
  tests: StudyCatalogTestDTO[];
  stats: {
    totalTests: number;
    totalPassages: number;
    totalGroups: number;
  };
}

export interface StudyUnitDTO {
  unitId: string;
  unitType: "group" | "passage";
  testId: string;
  testSlug: string;
  testTitle: string;
  testSource: string;
  testTopic: string;
  passageId: string;
  passageNumber: number;
  passageTitle: string;
  passageSubtitle: string | null;
  isExcerpt: boolean;
  totalParagraphCount: number;
  relevantParagraphCount: number;
  paragraphs: StudyExcerptParagraphDTO[];
  startQuestion: number;
  endQuestion: number;
  questionCount: number;
  questionGroups: SafeQuestionGroupDTO[];
}

export interface StudySessionDTO {
  mode: StudyModeValue;
  unitIds: string[];
  units: StudyUnitDTO[];
  totalQuestions: number;
}

export interface StudyHighlightItem {
  id: string;
  paragraphIndex: number;
  startOffset: number;
  endOffset: number;
  color: "yellow" | "mint" | "rose";
}

export interface StudyLocatedEvidenceDTO {
  questionNumber: number;
  passageNumber: number;
  paragraphIndex: number | null;
  paragraphLabel: string | null;
  startOffset: number | null;
  endOffset: number | null;
  found: boolean;
}

export interface StudyGradedQuestionDTO extends GradedQuestionDetail {
  unitId: string;
  prompt: string;
  instruction: string;
  options: OptionItem[] | null;
  sharedOptions: OptionItem[] | null;
  explanation: string;
  evidenceQuote: string;
  evidenceParagraphLabel: string | null;
  locatedEvidence: StudyLocatedEvidenceDTO;
}

export interface StudyUnitGradeDTO {
  unitId: string;
  score: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  flaggedCount: number;
  accuracyPercent: number;
  questionTypeBreakdown: QuestionTypeBreakdownItem[];
  questions: StudyGradedQuestionDTO[];
  sanitizedHighlights: StudyHighlightItem[];
}

export interface StudyGradeRequestDTO {
  mode: StudyModeValue;
  unitIds: string[];
  answersByUnit: Record<string, Record<string, string>>;
  flaggedByUnit?: Record<string, number[]>;
  highlightsByUnit?: Record<string, StudyHighlightItem[]>;
}

export interface StudyGradeResponseDTO {
  ok: true;
  mode: StudyModeValue;
  totalScore: number;
  totalQuestions: number;
  overallAccuracyPercent: number;
  units: StudyUnitGradeDTO[];
}