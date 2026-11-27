"use client";

import {
  AlertCircle,
  Clock,
  History,
  Loader2,
  RotateCcw,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, type RefObject } from "react";
import {
  formatCountdown,
  isQuestionAnswered,
  type ExamDraftPayload,
  type ExamThemeTokens,
  type SubmissionSummary,
} from "@/lib/exam-workspace";

function useModalDialogSync(
  dialogRef: RefObject<HTMLDialogElement | null>,
  open: boolean,
  options: {
    allowLightDismiss: boolean;
    onDismiss?: () => void;
    preventCancel?: boolean;
  },
) {
  const onDismissRef = useRef(options.onDismiss);
  onDismissRef.current = options.onDismiss;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [dialogRef, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onDismissRef.current?.();
    };

    const handleCancel = (e: Event) => {
      if (options.preventCancel) {
        e.preventDefault();
      }
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("cancel", handleCancel);

    let removeFallback: (() => void) | null = null;

    if (
      options.allowLightDismiss &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      removeFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("cancel", handleCancel);
      if (removeFallback) removeFallback();
    };
  }, [dialogRef, options.allowLightDismiss, options.preventCancel]);
}

interface ResumeDraftDialogProps {
  draft: ExamDraftPayload | null;
  totalQuestions: number;
  themeTokens: ExamThemeTokens;
  onContinue: () => void;
  onRestart: () => void;
}

export function ResumeDraftDialog({
  draft,
  totalQuestions,
  themeTokens,
  onContinue,
  onRestart,
}: ResumeDraftDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const isOpen = draft !== null;

  useModalDialogSync(dialogRef, isOpen, {
    allowLightDismiss: false,
    preventCancel: true,
  });

  const answeredCount = draft
    ? Object.values(draft.answers).filter((v) => isQuestionAnswered(v)).length
    : 0;
  const flaggedCount = draft ? draft.flaggedQuestions.length : 0;
  const highlightCount = draft ? draft.highlights.length : 0;
  const remainingText = draft
    ? formatCountdown(draft.remainingSeconds, true)
    : "00:00";

  const closedByProps = { closedby: "none" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-testid="resume-draft-dialog"
      onCancel={(e) => e.preventDefault()}
      {...closedByProps}
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.border,
        color: themeTokens.ink,
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border p-5 shadow-xl sm:p-6 open:flex open:flex-col open:gap-4"
    >
      <div className="flex items-start gap-3">
        <div
          style={{
            backgroundColor: themeTokens.accentSoftBg,
            color: themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        >
          <History className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 id={titleId} className="text-base font-bold sm:text-lg">
            Khôi phục phiên làm bài đang dở?
          </h2>
          <p
            id={descId}
            style={{ color: themeTokens.inkMuted }}
            className="text-xs leading-relaxed sm:text-sm"
          >
            Hệ thống phát hiện bản nháp bạn đã làm trước đó. Đồng hồ đang tạm
            dừng cho đến khi bạn chọn tiếp tục hoặc làm lại từ đầu.
          </p>
        </div>
      </div>

      <div
        style={{
          backgroundColor: themeTokens.surfaceBg,
          borderColor: themeTokens.border,
        }}
        className="grid grid-cols-2 gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm"
      >
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Đã trả lời
          </span>
          <strong className="font-bold tabular-nums">
            {answeredCount}/{totalQuestions} câu
          </strong>
        </div>
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Thời gian còn lại
          </span>
          <strong className="font-mono font-bold tabular-nums">
            {remainingText}
          </strong>
        </div>
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Đánh dấu gắn cờ
          </span>
          <strong className="font-bold tabular-nums">{flaggedCount} câu</strong>
        </div>
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Vùng tô sáng
          </span>
          <strong className="font-bold tabular-nums">
            {highlightCount} đoạn
          </strong>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <button
          type="button"
          data-testid="resume-draft-restart"
          onClick={onRestart}
          style={{
            backgroundColor: themeTokens.surfaceBg,
            borderColor: themeTokens.border,
            color: themeTokens.ink,
          }}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition-opacity hover:opacity-85 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Làm lại từ đầu</span>
        </button>

        <button
          type="button"
          autoFocus
          data-testid="resume-draft-continue"
          onClick={onContinue}
          style={{
            backgroundColor: themeTokens.accent,
            color: themeTokens.accentInk,
          }}
          className="inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-opacity hover:opacity-90 cursor-pointer"
        >
          Tiếp tục phiên đang làm
        </button>
      </div>
    </dialog>
  );
}

interface SubmitConfirmDialogProps {
  open: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  summary: SubmissionSummary;
  formattedRemainingTime: string;
  themeTokens: ExamThemeTokens;
  onCancel: () => void;
  onConfirm: () => void;
}

export function SubmitConfirmDialog({
  open,
  isSubmitting,
  submitError,
  summary,
  formattedRemainingTime,
  themeTokens,
  onCancel,
  onConfirm,
}: SubmitConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useModalDialogSync(dialogRef, open, {
    allowLightDismiss: !isSubmitting,
    onDismiss: onCancel,
    preventCancel: isSubmitting,
  });

  const closedByProps = {
    closedby: isSubmitting ? "none" : "any",
  } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-testid="submit-confirm-dialog"
      onCancel={(e) => {
        if (isSubmitting) {
          e.preventDefault();
        }
      }}
      {...closedByProps}
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.border,
        color: themeTokens.ink,
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border p-5 shadow-xl sm:p-6 open:flex open:flex-col open:gap-4"
    >
      <div className="flex items-start gap-3">
        <div
          style={{
            backgroundColor: themeTokens.accentSoftBg,
            color: themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        >
          {isSubmitting ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-1.5">
          <h2 id={titleId} className="text-base font-bold sm:text-lg">
            {isSubmitting ? "Đang chấm điểm bài làm..." : "Xác nhận nộp bài?"}
          </h2>
          <p
            id={descId}
            style={{ color: themeTokens.inkMuted }}
            className="text-xs leading-relaxed sm:text-sm"
          >
            {isSubmitting
              ? "Hệ thống đang đối chiếu đáp án chuẩn IELTS và quy đổi Band Score. Vui lòng chờ trong giây lát."
              : "Sau khi nộp, bài làm sẽ được chấm điểm chuẩn IELTS và chuyển tới trang tổng quan kết quả."}
          </p>
        </div>
      </div>

      <div
        style={{
          backgroundColor: themeTokens.surfaceBg,
          borderColor: themeTokens.border,
        }}
        className="grid grid-cols-2 gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm"
      >
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Đã trả lời
          </span>
          <strong
            data-testid="submit-summary-answered"
            style={{ color: themeTokens.answeredInk }}
            className="font-bold tabular-nums"
          >
            {summary.answeredCount}/{summary.totalQuestions} câu
          </strong>
        </div>
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Còn bỏ trống
          </span>
          <strong
            data-testid="submit-summary-unanswered"
            className="font-bold tabular-nums"
          >
            {summary.unansweredCount} câu
          </strong>
        </div>
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Đang gắn cờ
          </span>
          <strong
            data-testid="submit-summary-flagged"
            style={{ color: themeTokens.flagInk }}
            className="font-bold tabular-nums"
          >
            {summary.flaggedCount} câu
          </strong>
        </div>
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Thời gian còn lại
          </span>
          <strong className="font-mono font-bold tabular-nums">
            {formattedRemainingTime}
          </strong>
        </div>
      </div>

      {summary.unansweredCount > 0 || summary.flaggedCount > 0 ? (
        <p
          style={{
            backgroundColor: themeTokens.warningBg,
            borderColor: themeTokens.warningBorder,
            color: themeTokens.warningInk,
          }}
          className="rounded-lg border px-3 py-2 text-xs font-medium leading-relaxed"
        >
          Lưu ý: Bạn vẫn còn {summary.unansweredCount} câu bỏ trống và{" "}
          {summary.flaggedCount} câu đang gắn cờ xem lại.
        </p>
      ) : null}

      {submitError && !isSubmitting ? (
        <div
          role="alert"
          data-testid="submit-error-alert"
          style={{
            backgroundColor: themeTokens.id === "dark" ? "#3D1820" : "#FDECEC",
            borderColor: themeTokens.id === "dark" ? "#F87171" : "#E5A0A4",
            color: themeTokens.id === "dark" ? "#FECACA" : "#991B1B",
          }}
          className="flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium leading-relaxed"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold">{submitError}</p>
            <p className="opacity-90">
              Đáp án và bản nháp tự động trên trình duyệt vẫn được giữ nguyên.
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <button
          type="button"
          autoFocus
          disabled={isSubmitting}
          data-testid="submit-confirm-cancel"
          onClick={() => {
            if (!isSubmitting) {
              dialogRef.current?.close();
            }
          }}
          style={{
            backgroundColor: themeTokens.surfaceBg,
            borderColor: themeTokens.border,
            color: themeTokens.ink,
          }}
          className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-semibold transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          Quay lại làm tiếp
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          data-testid="submit-confirm-proceed"
          onClick={onConfirm}
          style={{
            backgroundColor: themeTokens.accent,
            color: themeTokens.accentInk,
          }}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Đang chấm điểm...</span>
            </>
          ) : submitError ? (
            <span>Thử nộp lại</span>
          ) : (
            <span>Xác nhận nộp bài</span>
          )}
        </button>
      </div>
    </dialog>
  );
}

interface TimerExpiredDialogProps {
  open: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  summary: SubmissionSummary;
  themeTokens: ExamThemeTokens;
  onRetry: () => void;
}

export function TimerExpiredDialog({
  open,
  isSubmitting,
  submitError,
  summary,
  themeTokens,
  onRetry,
}: TimerExpiredDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useModalDialogSync(dialogRef, open, {
    allowLightDismiss: false,
    preventCancel: true,
  });

  const closedByProps = { closedby: "none" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-testid="timer-expired-dialog"
      onCancel={(e) => e.preventDefault()}
      {...closedByProps}
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.border,
        color: themeTokens.ink,
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border p-5 shadow-xl sm:p-6 open:flex open:flex-col open:gap-4"
    >
      <div className="flex items-start gap-3">
        <div
          style={{
            backgroundColor: themeTokens.id === "dark" ? "#3D1820" : "#FDECEC",
            color: themeTokens.id === "dark" ? "#FECACA" : "#991B1B",
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        >
          <Clock className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 id={titleId} className="text-base font-bold sm:text-lg">
            Đã hết thời gian làm bài (00:00)
          </h2>
          <p
            id={descId}
            style={{ color: themeTokens.inkMuted }}
            className="text-xs leading-relaxed sm:text-sm"
          >
            {submitError && !isSubmitting
              ? "Hết giờ và các ô trả lời đã được khóa, nhưng hệ thống gặp sự cố khi gửi bài lên máy chủ."
              : "Hệ thống đã tự động khóa các ô trả lời và đang tự động thu bài & chấm điểm..."}
          </p>
        </div>
      </div>

      <div
        style={{
          backgroundColor: themeTokens.surfaceBg,
          borderColor: themeTokens.border,
        }}
        className="grid grid-cols-2 gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm"
      >
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Số câu đã làm
          </span>
          <strong
            style={{ color: themeTokens.answeredInk }}
            className="font-bold tabular-nums"
          >
            {summary.answeredCount}/{summary.totalQuestions} câu
          </strong>
        </div>
        <div>
          <span style={{ color: themeTokens.inkMuted }} className="block text-[11px]">
            Số câu bỏ trống
          </span>
          <strong className="font-bold tabular-nums">
            {summary.unansweredCount} câu
          </strong>
        </div>
      </div>

      {!submitError || isSubmitting ? (
        <div
          role="status"
          aria-live="polite"
          style={{
            backgroundColor: themeTokens.accentSoftBg,
            borderColor: themeTokens.accentSoftBorder,
            color: themeTokens.ink,
          }}
          className="flex items-center gap-2.5 rounded-xl border p-3 text-xs font-medium"
        >
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin"
            style={{
              color: themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
            }}
            aria-hidden="true"
          />
          <span>Đang tự động thu bài &amp; chấm điểm chuẩn IELTS...</span>
        </div>
      ) : (
        <>
          <div
            role="alert"
            data-testid="expired-submit-error"
            style={{
              backgroundColor: themeTokens.id === "dark" ? "#3D1820" : "#FDECEC",
              borderColor: themeTokens.id === "dark" ? "#F87171" : "#E5A0A4",
              color: themeTokens.id === "dark" ? "#FECACA" : "#991B1B",
            }}
            className="flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium leading-relaxed"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-semibold">{submitError}</p>
              <p className="opacity-90">
                Toàn bộ đáp án và bản nháp trên trình duyệt vẫn được bảo toàn để
                bạn thử nộp lại.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Link
              href="/"
              data-testid="expired-modal-home"
              style={{
                backgroundColor: themeTokens.surfaceBg,
                borderColor: themeTokens.border,
                color: themeTokens.ink,
              }}
              className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-semibold transition-opacity hover:opacity-85"
            >
              Quay lại Kho đề
            </Link>

            <button
              type="button"
              autoFocus
              disabled={isSubmitting}
              data-testid="expired-retry-submit-btn"
              onClick={onRetry}
              style={{
                backgroundColor: themeTokens.accent,
                color: themeTokens.accentInk,
              }}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-opacity hover:opacity-90 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Thử nộp lại</span>
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

