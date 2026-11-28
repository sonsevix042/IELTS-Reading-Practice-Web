"use client";

import {
  AlertCircle,
  ArrowRight,
  BookText,
  Clock,
  FileCheck2,
  Timer,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  buildPracticeHref,
  DEFAULT_SINGLE_PASSAGE_MINUTES,
  FULL_TEST_DURATION_PRESETS,
  getDefaultDurationSeconds,
  MAX_CUSTOM_MINUTES,
  MIN_CUSTOM_MINUTES,
  SINGLE_PASSAGE_DURATION_PRESETS,
  validateCustomDurationInput,
} from "@/lib/exam-timer";
import { QUESTION_TYPE_META, type TestSummaryDTO } from "@/lib/ielts-types";
import { cn, formatDurationMinutes } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { buttonVariants } from "./ui/button";

interface TestDetailDialogProps {
  test: TestSummaryDTO | null;
  onClose: () => void;
}

interface DurationPickerBlockProps {
  title: string;
  subtitle: string;
  presets: readonly number[];
  defaultMinutes: number;
  rawInput: string;
  onRawInputChange: (next: string) => void;
  scopeKey: "full" | "passage";
  accentTone: "burgundy" | "teal";
}

function DurationPickerBlock({
  title,
  subtitle,
  presets,
  defaultMinutes,
  rawInput,
  onRawInputChange,
  scopeKey,
  accentTone,
}: DurationPickerBlockProps) {
  const inputId = useId();
  const errorId = useId();
  const validation = validateCustomDurationInput(rawInput);
  const activeMinutes = validation.valid ? validation.minutes : null;

  return (
    <div
      data-testid={`duration-picker-${scopeKey}`}
      className="min-w-0 space-y-3 rounded-xl border border-[#E4E2DC] bg-[#FAF9F6] p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1A2230] sm:text-sm">
            <Timer
              className={cn(
                "h-4 w-4 shrink-0",
                accentTone === "burgundy" ? "text-[#8C2D38]" : "text-[#0F5C5C]",
              )}
              aria-hidden="true"
            />
            <span>{title}</span>
          </div>
          <p className="text-[11px] text-[#4B5565] sm:text-xs">{subtitle}</p>
        </div>

        <span className="inline-flex shrink-0 items-center rounded-md border border-[#E4E2DC] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#4B5565] tabular-nums">
          Mặc định: {defaultMinutes} phút
        </span>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label={`Chọn mốc thời gian ${title}`}
          className="flex flex-wrap items-center gap-1.5"
        >
          {presets.map((preset) => {
            const isSelected = activeMinutes === preset;
            return (
              <button
                key={preset}
                type="button"
                data-testid={`duration-preset-${scopeKey}-${preset}`}
                aria-pressed={isSelected}
                onClick={() => onRawInputChange(String(preset))}
                className={cn(
                  "inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums whitespace-nowrap",
                  isSelected
                    ? accentTone === "burgundy"
                      ? "border-[#8C2D38] bg-[#8C2D38] text-white"
                      : "border-[#0F5C5C] bg-[#0F5C5C] text-white"
                    : "border-[#D5D1C7] bg-white text-[#1A2230] hover:bg-[#EFECE5]",
                )}
              >
                {preset} phút
                {preset === defaultMinutes ? " (Chuẩn)" : ""}
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <label
            htmlFor={inputId}
            className="shrink-0 text-xs font-semibold text-[#4B5565]"
          >
            Tùy chỉnh:
          </label>
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            data-testid={`duration-custom-input-${scopeKey}`}
            value={rawInput}
            onChange={(e) => onRawInputChange(e.target.value)}
            aria-label={`Nhập số phút tùy chỉnh cho ${title}`}
            aria-invalid={!validation.valid}
            aria-describedby={!validation.valid ? errorId : undefined}
            placeholder={`${MIN_CUSTOM_MINUTES}–${MAX_CUSTOM_MINUTES}`}
            className={cn(
              "h-8 w-20 rounded-lg border bg-white px-2.5 text-center font-mono text-xs font-semibold text-[#1A2230] tabular-nums focus:outline-none",
              !validation.valid
                ? "border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B]"
                : "border-[#D5D1C7] focus:border-[#0F5C5C]",
            )}
          />
          <span className="shrink-0 text-xs text-[#4B5565]">phút</span>
        </div>
      </div>

      {!validation.valid ? (
        <div
          id={errorId}
          role="alert"
          data-testid={`duration-error-${scopeKey}`}
          className="flex items-start gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-medium text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{validation.message}</span>
        </div>
      ) : null}
    </div>
  );
}

function TestDetailDialogContent({
  test,
  headingId,
  onRequestClose,
}: {
  test: TestSummaryDTO;
  headingId: string;
  onRequestClose: () => void;
}) {
  const isFullTest = test.mode === "FULL_TEST";
  const defaultFullMinutes = Math.max(
    MIN_CUSTOM_MINUTES,
    Math.round(test.durationSeconds / 60),
  );
  const defaultPassageMinutes = isFullTest
    ? DEFAULT_SINGLE_PASSAGE_MINUTES
    : Math.max(
        MIN_CUSTOM_MINUTES,
        Math.round(
          getDefaultDurationSeconds(
            test.durationSeconds,
            "SINGLE_PASSAGE",
            1,
          ) / 60,
        ),
      );

  const [fullDurationInput, setFullDurationInput] = useState(() =>
    String(defaultFullMinutes),
  );
  const [passageDurationInput, setPassageDurationInput] = useState(() =>
    String(defaultPassageMinutes),
  );

  const fullValidation = validateCustomDurationInput(fullDurationInput);
  const passageValidation = validateCustomDurationInput(passageDurationInput);

  return (
    <>
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E4E2DC] px-5 py-4 sm:px-6">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isFullTest ? "burgundy" : "teal"}>
              {isFullTest ? "Full Test" : "Passage lẻ"}
            </Badge>
            <Badge variant="neutral">{test.topic}</Badge>
            <Badge
              variant={
                test.completionStatus === "COMPLETED" ? "emerald" : "neutral"
              }
              className="tabular-nums"
            >
              {test.completionStatus === "COMPLETED"
                ? `Đã làm${test.bestBandScore !== null ? ` · Band ${test.bestBandScore.toFixed(1)}` : ""}`
                : "Chưa làm"}
            </Badge>
            {test.completionStatus === "COMPLETED" &&
            isFullTest &&
            test.bestBandIsEstimated ? (
              <Badge variant="amber" className="tabular-nums">
                Ước lượng
                {test.bestAttemptPassageNumber !== null
                  ? ` P${test.bestAttemptPassageNumber}`
                  : ""}
              </Badge>
            ) : null}
          </div>
          <h2
            id={headingId}
            className="font-serif text-lg font-semibold leading-snug text-[#1A2230] sm:text-xl"
          >
            {test.title}
          </h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B5565] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <BookText
                className="h-3.5 w-3.5 text-[#0F5C5C]"
                aria-hidden="true"
              />
              {test.passageCount} Passage · {test.totalQuestions} câu hỏi
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock
                className="h-3.5 w-3.5 text-[#0F5C5C]"
                aria-hidden="true"
              />
              {formatDurationMinutes(test.durationSeconds)}
            </span>
            <span>Nguồn: {test.source}</span>
            {test.completionStatus === "COMPLETED" ? (
              <span className="font-semibold text-[#136F46]">
                {test.completedAttemptsCount} lần làm
                {test.bestScore !== null &&
                test.bestScoreTotalQuestions !== null
                  ? ` · Cao nhất ${test.bestScore}/${test.bestScoreTotalQuestions} câu`
                  : ""}
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onRequestClose}
          aria-label="Đóng chi tiết cấu trúc đề"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E2DC] bg-white text-[#4B5565] transition-colors hover:bg-[#F7F6F2] hover:text-[#1A2230] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
        {test.description ? (
          <p className="rounded-lg border border-[#EFECE5] bg-[#F7F6F2] px-3.5 py-2.5 text-sm leading-relaxed text-[#4B5565]">
            {test.description}
          </p>
        ) : null}

        {isFullTest ? (
          <DurationPickerBlock
            title="Thời lượng Thi Full Test"
            subtitle="Chọn nhanh hoặc nhập số phút (5–180) cho trọn bộ 3 Passages · 40 câu."
            presets={FULL_TEST_DURATION_PRESETS}
            defaultMinutes={defaultFullMinutes}
            rawInput={fullDurationInput}
            onRawInputChange={setFullDurationInput}
            scopeKey="full"
            accentTone="burgundy"
          />
        ) : null}

        <DurationPickerBlock
          title={
            isFullTest
              ? "Thời lượng khi chọn Luyện Passage lẻ"
              : "Thời lượng làm bài (Passage lẻ)"
          }
          subtitle={
            isFullTest
              ? "Áp dụng cho cả 3 nút Luyện Passage 1, 2, 3 bên dưới (độc lập với Full Test)."
              : "Chọn nhanh mốc gợi ý hoặc nhập số phút tùy chỉnh trong khoảng 5–180 phút."
          }
          presets={SINGLE_PASSAGE_DURATION_PRESETS}
          defaultMinutes={defaultPassageMinutes}
          rawInput={passageDurationInput}
          onRawInputChange={setPassageDurationInput}
          scopeKey="passage"
          accentTone="teal"
        />

        <div className="space-y-3">
          <h3 className="text-xs font-bold tracking-wider text-[#4B5565] uppercase">
            Cấu trúc các bài đọc ({test.passageCount} Passage)
          </h3>
          <ul className="space-y-3">
            {test.passages.map((passage) => (
              <li
                key={passage.passageNumber}
                className="rounded-xl border border-[#E4E2DC] bg-[#FCFCFA] p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded bg-[#1A2230] px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
                        Passage {passage.passageNumber}
                      </span>
                      <span className="text-xs font-medium text-[#4B5565] tabular-nums">
                        Câu {passage.startQuestion}–{passage.endQuestion} (
                        {passage.questionCount} câu)
                      </span>
                    </div>
                    <p className="font-serif text-base font-semibold text-[#1A2230]">
                      {passage.title}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {passage.questionTypes.map((qt) => (
                        <Badge key={qt} variant="neutral">
                          {QUESTION_TYPE_META[qt].shortLabel}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {isFullTest ? (
                    passageValidation.valid ? (
                      <Link
                        href={buildPracticeHref(test.slug, {
                          mode: "FULL_TEST",
                          passageNumber: passage.passageNumber,
                          durationMinutes: passageValidation.minutes,
                          defaultDurationMinutes: defaultPassageMinutes,
                        })}
                        data-testid={`start-passage-${passage.passageNumber}-btn`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "shrink-0 tabular-nums",
                        )}
                      >
                        <span>
                          Luyện Passage {passage.passageNumber} (
                          {passageValidation.minutes} phút)
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        data-testid={`start-passage-${passage.passageNumber}-btn`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "shrink-0",
                        )}
                      >
                        <span>
                          Luyện Passage {passage.passageNumber} (5–180 phút)
                        </span>
                      </button>
                    )
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex shrink-0 flex-col-reverse gap-2.5 rounded-b-2xl border-t border-[#E4E2DC] bg-[#FAF9F6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <button
          type="button"
          onClick={onRequestClose}
          className={buttonVariants({ variant: "outline", size: "md" })}
        >
          Đóng
        </button>

        {isFullTest ? (
          fullValidation.valid ? (
            <Link
              href={buildPracticeHref(test.slug, {
                mode: "FULL_TEST",
                durationMinutes: fullValidation.minutes,
                defaultDurationMinutes: defaultFullMinutes,
              })}
              data-testid="start-full-test-btn"
              className={cn(
                buttonVariants({ variant: "burgundy", size: "md" }),
                "tabular-nums",
              )}
            >
              <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Thi Full Test ({fullValidation.minutes} phút)</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              data-testid="start-full-test-btn"
              className={buttonVariants({ variant: "burgundy", size: "md" })}
            >
              <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Thi Full Test (Chọn 5–180 phút)</span>
            </button>
          )
        ) : passageValidation.valid ? (
          <Link
            href={buildPracticeHref(test.slug, {
              mode: "SINGLE_PASSAGE",
              durationMinutes: passageValidation.minutes,
              defaultDurationMinutes: defaultPassageMinutes,
            })}
            data-testid="start-single-test-btn"
            className={cn(
              buttonVariants({ variant: "primary", size: "md" }),
              "tabular-nums",
            )}
          >
            <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Bắt đầu làm bài ({passageValidation.minutes} phút)</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        ) : (
          <button
            type="button"
            disabled
            data-testid="start-single-test-btn"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Bắt đầu làm bài (Chọn 5–180 phút)</span>
          </button>
        )}
      </div>
    </>
  );
}

export function TestDetailDialog({ test, onClose }: TestDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (test) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [test]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleClose);

    // Fallback light-dismiss for browsers without native <dialog closedby="any">
    let pressedOutside = false;
    let removeFallback: (() => void) | null = null;

    if (!("closedBy" in HTMLDialogElement.prototype)) {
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
      if (removeFallback) removeFallback();
    };
  }, [onClose]);

  const closedByProps = { closedby: "any" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      {...closedByProps}
      className="m-auto w-[calc(100%-1.5rem)] max-w-2xl max-h-[88dvh] rounded-2xl border border-[#E4E2DC] bg-white p-0 text-[#1A2230] shadow-xl open:flex open:flex-col"
    >
      {test ? (
        <TestDetailDialogContent
          key={test.id}
          test={test}
          headingId={headingId}
          onRequestClose={() => dialogRef.current?.close()}
        />
      ) : null}
    </dialog>
  );
}
