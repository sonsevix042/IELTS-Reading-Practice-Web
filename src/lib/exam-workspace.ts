import type { SafePassageDTO, TestModeValue } from "./ielts-types";

export * from "./exam-questions";
export * from "./exam-theme";
export * from "./exam-timer";
export * from "./highlight-engine";

export function resolvePassageSelection(
  rawPassage: string | string[] | undefined,
  mode: TestModeValue,
  passageCount: number,
): {
  selectedPassageNumber: number | null;
  warning: string | null;
} {
  if (rawPassage === undefined) {
    return {
      selectedPassageNumber: mode === "SINGLE_PASSAGE" ? 1 : null,
      warning: null,
    };
  }

  if (Array.isArray(rawPassage)) {
    return {
      selectedPassageNumber: mode === "SINGLE_PASSAGE" ? 1 : null,
      warning:
        mode === "SINGLE_PASSAGE"
          ? "Tham số ?passage bị lặp nhiều lần; hệ thống đã tự động chuyển về Passage 1 mặc định."
          : "Tham số ?passage bị lặp nhiều lần; hệ thống đã tự động chuyển về chế độ Full Test mặc định.",
    };
  }

  const trimmed = rawPassage.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return {
      selectedPassageNumber: mode === "SINGLE_PASSAGE" ? 1 : null,
      warning:
        mode === "SINGLE_PASSAGE"
          ? `Tham số Passage "${rawPassage}" không hợp lệ; hệ thống đã chuyển về Passage 1 mặc định.`
          : `Tham số Passage "${rawPassage}" không hợp lệ; hệ thống đã chuyển về chế độ Full Test mặc định.`,
    };
  }

  const parsedNumber = Number(trimmed);
  if (mode === "SINGLE_PASSAGE" && parsedNumber !== 1) {
    return {
      selectedPassageNumber: 1,
      warning: `Đề Passage lẻ chỉ có 1 bài đọc (không có Passage ${parsedNumber}); hệ thống đã chuyển về Passage 1 mặc định.`,
    };
  }

  if (parsedNumber < 1 || parsedNumber > passageCount) {
    return {
      selectedPassageNumber: mode === "SINGLE_PASSAGE" ? 1 : null,
      warning: `Đề thi này chỉ có ${passageCount} Passage (không có Passage ${parsedNumber}); hệ thống đã chuyển về chế độ mặc định.`,
    };
  }

  return {
    selectedPassageNumber: parsedNumber,
    warning: null,
  };
}

export function getPassageQuestionNumbers(passage: SafePassageDTO): number[] {
  const numbers: number[] = [];
  for (const group of passage.questionGroups) {
    for (const q of group.questions) {
      numbers.push(q.questionNumber);
    }
  }
  return numbers.sort((a, b) => a - b);
}

export function getInitialQuestionNumber(
  passages: SafePassageDTO[],
  activePassageNumber: number,
): number {
  const target =
    passages.find((p) => p.passageNumber === activePassageNumber) ??
    passages[0];
  if (!target) return 1;
  const nums = getPassageQuestionNumbers(target);
  return nums[0] ?? 1;
}

export function findPassageByQuestionNumber(
  passages: SafePassageDTO[],
  questionNumber: number,
): number | null {
  for (const passage of passages) {
    for (const group of passage.questionGroups) {
      if (group.questions.some((q) => q.questionNumber === questionNumber)) {
        return passage.passageNumber;
      }
    }
  }
  return null;
}

export function getPassageQuestionRange(passage: SafePassageDTO): {
  startQuestion: number;
  endQuestion: number;
  questionNumbers: number[];
} {
  const questionNumbers = getPassageQuestionNumbers(passage);
  return {
    startQuestion: questionNumbers[0] ?? 0,
    endQuestion: questionNumbers[questionNumbers.length - 1] ?? 0,
    questionNumbers,
  };
}