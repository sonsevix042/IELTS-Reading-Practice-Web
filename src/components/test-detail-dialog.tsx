"use client";

import {
  ArrowRight,
  BookText,
  Clock,
  FileCheck2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { QUESTION_TYPE_META, type TestSummaryDTO } from "@/lib/ielts-types";
import { formatDurationMinutes } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { buttonVariants } from "./ui/button";

interface TestDetailDialogProps {
  test: TestSummaryDTO | null;
  onClose: () => void;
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
        <>
          <div className="flex items-start justify-between gap-4 border-b border-[#E4E2DC] px-5 py-4 sm:px-6">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={test.mode === "FULL_TEST" ? "burgundy" : "teal"}
                >
                  {test.mode === "FULL_TEST" ? "Full Test" : "Passage lẻ"}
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
                test.mode === "FULL_TEST" &&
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
                  <BookText className="h-3.5 w-3.5 text-[#0F5C5C]" aria-hidden="true" />
                  {test.passageCount} Passage · {test.totalQuestions} câu hỏi
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-[#0F5C5C]" aria-hidden="true" />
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
              onClick={() => dialogRef.current?.close()}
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

                      {test.mode === "FULL_TEST" ? (
                        <Link
                          href={`/practice/${test.slug}?passage=${passage.passageNumber}`}
                          className={buttonVariants({
                            variant: "outline",
                            size: "sm",
                          })}
                        >
                          <span>Luyện Passage {passage.passageNumber}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-[#E4E2DC] bg-[#FAF9F6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 rounded-b-2xl">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              Đóng
            </button>

            <Link
              href={`/practice/${test.slug}`}
              className={buttonVariants({
                variant: test.mode === "FULL_TEST" ? "burgundy" : "primary",
                size: "md",
              })}
            >
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {test.mode === "FULL_TEST"
                  ? `Thi Full Test (${formatDurationMinutes(test.durationSeconds)})`
                  : `Bắt đầu làm bài (${formatDurationMinutes(test.durationSeconds)})`}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </>
      ) : null}
    </dialog>
  );
}
