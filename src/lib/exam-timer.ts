import type { TestModeValue } from "./ielts-types";

export const MIN_CUSTOM_MINUTES = 5;
export const MAX_CUSTOM_MINUTES = 180;
export const DEFAULT_FULL_TEST_MINUTES = 60;
export const DEFAULT_SINGLE_PASSAGE_MINUTES = 20;
export const FULL_TEST_DURATION_PRESETS = [45, 60, 75, 90] as const;
export const SINGLE_PASSAGE_DURATION_PRESETS = [15, 20, 25, 30] as const;

export type TimerSeverity = "normal" | "warning" | "critical" | "expired";

export interface DurationSelectionResult {
  durationSeconds: number;
  durationMinutes: number;
  isCustomDuration: boolean;
  warning: string | null;
}

export type CustomDurationValidationResult =
  | { valid: true; minutes: number }
  | { valid: false; message: string };

export interface BuildPracticeHrefOptions {
  mode?: TestModeValue;
  passageNumber?: number | null;
  durationMinutes?: number | null;
  defaultDurationMinutes?: number;
  retake?: boolean;
}

export function getDefaultDurationSeconds(
  testDurationSeconds: number,
  mode: TestModeValue,
  selectedPassageNumber: number | null,
): number {
  const isSingleScope =
    mode === "SINGLE_PASSAGE" || selectedPassageNumber !== null;
  if (isSingleScope) {
    return Math.min(testDurationSeconds, DEFAULT_SINGLE_PASSAGE_MINUTES * 60);
  }
  return testDurationSeconds;
}

export function getInitialDurationSeconds(
  testDurationSeconds: number,
  mode: TestModeValue,
  selectedPassageNumber: number | null,
  customDurationSeconds?: number | null,
): number {
  if (
    typeof customDurationSeconds === "number" &&
    Number.isInteger(customDurationSeconds) &&
    customDurationSeconds >= MIN_CUSTOM_MINUTES * 60 &&
    customDurationSeconds <= MAX_CUSTOM_MINUTES * 60
  ) {
    return customDurationSeconds;
  }
  return getDefaultDurationSeconds(
    testDurationSeconds,
    mode,
    selectedPassageNumber,
  );
}

export function resolveDurationSelection(
  rawDuration: string | string[] | undefined,
  defaultDurationSeconds: number,
): DurationSelectionResult {
  const defaultMinutes = Math.max(1, Math.round(defaultDurationSeconds / 60));

  if (rawDuration === undefined) {
    return {
      durationSeconds: defaultDurationSeconds,
      durationMinutes: defaultMinutes,
      isCustomDuration: false,
      warning: null,
    };
  }

  if (Array.isArray(rawDuration)) {
    return {
      durationSeconds: defaultDurationSeconds,
      durationMinutes: defaultMinutes,
      isCustomDuration: false,
      warning: `Tham số ?duration bị lặp nhiều lần; hệ thống đã áp dụng thời lượng mặc định (${defaultMinutes} phút).`,
    };
  }

  const trimmed = rawDuration.trim();
  if (trimmed === "") {
    return {
      durationSeconds: defaultDurationSeconds,
      durationMinutes: defaultMinutes,
      isCustomDuration: false,
      warning: `Tham số thời lượng (?duration) đang để trống; hệ thống đã áp dụng mặc định (${defaultMinutes} phút).`,
    };
  }

  if (!/^-?\d+$/.test(trimmed)) {
    return {
      durationSeconds: defaultDurationSeconds,
      durationMinutes: defaultMinutes,
      isCustomDuration: false,
      warning: `Thời lượng "${rawDuration}" không hợp lệ (chỉ chấp nhận số nguyên từ ${MIN_CUSTOM_MINUTES} đến ${MAX_CUSTOM_MINUTES} phút); hệ thống đã áp dụng mặc định (${defaultMinutes} phút).`,
    };
  }

  const parsedMinutes = Number(trimmed);
  if (
    !Number.isSafeInteger(parsedMinutes) ||
    parsedMinutes < MIN_CUSTOM_MINUTES ||
    parsedMinutes > MAX_CUSTOM_MINUTES
  ) {
    return {
      durationSeconds: defaultDurationSeconds,
      durationMinutes: defaultMinutes,
      isCustomDuration: false,
      warning: `Thời lượng ${trimmed} phút nằm ngoài giới hạn cho phép (${MIN_CUSTOM_MINUTES}–${MAX_CUSTOM_MINUTES} phút); hệ thống đã áp dụng mặc định (${defaultMinutes} phút).`,
    };
  }

  const durationSeconds = parsedMinutes * 60;
  return {
    durationSeconds,
    durationMinutes: parsedMinutes,
    isCustomDuration: durationSeconds !== defaultDurationSeconds,
    warning: null,
  };
}

export function validateCustomDurationInput(
  rawValue: string,
): CustomDurationValidationResult {
  const trimmed = rawValue.trim();
  if (trimmed === "") {
    return {
      valid: false,
      message: `Vui lòng nhập số phút từ ${MIN_CUSTOM_MINUTES} đến ${MAX_CUSTOM_MINUTES}.`,
    };
  }

  if (!/^-?\d+$/.test(trimmed)) {
    return {
      valid: false,
      message: `Chỉ nhập số nguyên từ ${MIN_CUSTOM_MINUTES} đến ${MAX_CUSTOM_MINUTES} phút.`,
    };
  }

  const minutes = Number(trimmed);
  if (
    !Number.isSafeInteger(minutes) ||
    minutes < MIN_CUSTOM_MINUTES ||
    minutes > MAX_CUSTOM_MINUTES
  ) {
    return {
      valid: false,
      message: `Thời lượng hợp lệ từ ${MIN_CUSTOM_MINUTES} đến ${MAX_CUSTOM_MINUTES} phút.`,
    };
  }

  return { valid: true, minutes };
}

export function getTimerSeverity(
  remainingSeconds: number,
  initialDurationSeconds?: number,
): TimerSeverity {
  if (remainingSeconds <= 0) return "expired";

  if (
    initialDurationSeconds === undefined ||
    !Number.isFinite(initialDurationSeconds) ||
    initialDurationSeconds >= 1200
  ) {
    if (remainingSeconds < 120) return "critical";
    if (remainingSeconds < 600) return "warning";
    return "normal";
  }

  const safeInitial = Math.max(1, Math.floor(initialDurationSeconds));
  const warningThreshold = Math.min(
    safeInitial - 1,
    Math.floor(safeInitial * 0.25),
  );
  const criticalThreshold = Math.min(
    safeInitial - 1,
    Math.max(30, Math.floor(safeInitial * 0.1)),
  );

  if (remainingSeconds <= criticalThreshold) return "critical";
  if (remainingSeconds <= warningThreshold) return "warning";
  return "normal";
}

export function buildPracticeHref(
  slug: string,
  options: BuildPracticeHrefOptions = {},
): string {
  const params = new URLSearchParams();
  const hasPassage =
    typeof options.passageNumber === "number" &&
    Number.isInteger(options.passageNumber) &&
    options.passageNumber >= 1;

  if (hasPassage) {
    params.set("passage", String(options.passageNumber));
  }

  const resolvedDefaultMinutes =
    typeof options.defaultDurationMinutes === "number" &&
    Number.isFinite(options.defaultDurationMinutes) &&
    options.defaultDurationMinutes > 0
      ? Math.round(options.defaultDurationMinutes)
      : options.mode === "SINGLE_PASSAGE" || hasPassage
        ? DEFAULT_SINGLE_PASSAGE_MINUTES
        : DEFAULT_FULL_TEST_MINUTES;

  if (
    typeof options.durationMinutes === "number" &&
    Number.isInteger(options.durationMinutes) &&
    options.durationMinutes >= MIN_CUSTOM_MINUTES &&
    options.durationMinutes <= MAX_CUSTOM_MINUTES &&
    options.durationMinutes !== resolvedDefaultMinutes
  ) {
    params.set("duration", String(options.durationMinutes));
  }

  if (options.retake === true) {
    params.set("retake", "1");
  }

  const qs = params.toString();
  return qs ? `/practice/${slug}?${qs}` : `/practice/${slug}`;
}

export function formatCountdown(
  remainingSeconds: number,
  showSeconds: boolean,
): string {
  const safeSeconds = Math.max(0, Math.floor(remainingSeconds));

  if (!showSeconds) {
    if (safeSeconds === 0) {
      return "00:00";
    }
    if (safeSeconds < 60) {
      return "< 1 phút";
    }
    return `${Math.ceil(safeSeconds / 60)} phút`;
  }

  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatCountUp(
  elapsedSeconds: number,
  showTimer = true,
): string {
  if (!showTimer) {
    return "Đã ẩn";
  }
  const safeSeconds = Math.max(
    0,
    Math.floor(Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0),
  );
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}