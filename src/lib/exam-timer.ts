import type { TestModeValue } from "./ielts-types";

export type TimerSeverity = "normal" | "warning" | "critical" | "expired";

export function getInitialDurationSeconds(
  testDurationSeconds: number,
  mode: TestModeValue,
  selectedPassageNumber: number | null,
): number {
  const isSingleScope =
    mode === "SINGLE_PASSAGE" || selectedPassageNumber !== null;
  if (isSingleScope) {
    return Math.min(testDurationSeconds, 1200);
  }
  return testDurationSeconds;
}

export function getTimerSeverity(remainingSeconds: number): TimerSeverity {
  if (remainingSeconds <= 0) return "expired";
  if (remainingSeconds < 120) return "critical";
  if (remainingSeconds < 600) return "warning";
  return "normal";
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