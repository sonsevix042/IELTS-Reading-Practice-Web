import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Clock,
  Info,
  Layers,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { QUESTION_TYPE_META } from "@/lib/ielts-types";
import { getTestDetailBySlug } from "@/lib/test-service";
import { formatDurationMinutes } from "@/lib/utils";

export const dynamic = "force-dynamic";

interface PracticePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ passage?: string | string[] }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const test = await getTestDetailBySlug(slug);
  if (!test) {
    return { title: "Không tìm thấy đề thi" };
  }
  return {
    title: `Chuẩn bị phòng thi: ${test.title}`,
  };
}

function resolvePassageSelection(
  rawPassage: string | string[] | undefined,
  mode: "SINGLE_PASSAGE" | "FULL_TEST",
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

export default async function PracticeBriefingPage({
  params,
  searchParams,
}: PracticePageProps) {
  const { slug } = await params;
  const resolvedSearchParams = await searchParams;
  const test = await getTestDetailBySlug(slug);

  if (!test) {
    notFound();
  }

  const { selectedPassageNumber, warning } = resolvePassageSelection(
    resolvedSearchParams.passage,
    test.mode,
    test.passages.length,
  );

  const activePassages =
    selectedPassageNumber !== null
      ? test.passages.filter((p) => p.passageNumber === selectedPassageNumber)
      : test.passages;

  const isSingleModeView =
    test.mode === "SINGLE_PASSAGE" || selectedPassageNumber !== null;

  const activeQuestionCount = activePassages.reduce(
    (sum, p) =>
      sum + p.questionGroups.reduce((gSum, g) => gSum + g.questions.length, 0),
    0,
  );
  const activeDurationSeconds = isSingleModeView
    ? Math.min(test.durationSeconds, 1200)
    : test.durationSeconds;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Quay lại Kho đề</span>
        </Link>

        <Badge variant="emerald">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Chế độ phòng thi bảo mật đáp án</span>
        </Badge>
      </div>

      {warning ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="passage-warning-banner"
          className="flex items-start gap-3 rounded-xl border border-[#F1D59B] bg-[#FEF6E6] px-4 py-3 text-sm text-[#9A5B0B]"
        >
          <AlertTriangle
            className="mt-0.5 h-4.5 w-4.5 shrink-0"
            aria-hidden="true"
          />
          <p className="font-medium">{warning}</p>
        </div>
      ) : null}

      <Card>
        <CardHeader className="space-y-3 border-b border-[#EFECE5] pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isSingleModeView ? "teal" : "burgundy"}>
              {test.mode === "FULL_TEST" && selectedPassageNumber !== null
                ? `Luyện riêng Passage ${selectedPassageNumber} (từ Full Test)`
                : test.mode === "FULL_TEST"
                  ? "Full Test (3 Passages)"
                  : "Passage lẻ"}
            </Badge>
            <Badge variant="neutral">{test.topic}</Badge>
            <Badge variant="neutral">{test.source}</Badge>
          </div>

          <h1 className="font-serif text-2xl font-semibold leading-snug text-[#1A2230] sm:text-3xl">
            {test.title}
          </h1>

          {test.description ? (
            <p className="text-sm leading-relaxed text-[#4B5565]">
              {test.description}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
            <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-4 py-3">
              <p className="text-xs font-medium text-[#4B5565]">Phạm vi bài</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-lg font-bold text-[#1A2230] tabular-nums">
                <BookOpen className="h-4 w-4 text-[#0F5C5C]" aria-hidden="true" />
                {activePassages.length} Passage
              </p>
            </div>
            <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-4 py-3">
              <p className="text-xs font-medium text-[#4B5565]">Tổng câu hỏi</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-lg font-bold text-[#1A2230] tabular-nums">
                <Layers className="h-4 w-4 text-[#0F5C5C]" aria-hidden="true" />
                {activeQuestionCount} câu hỏi
              </p>
            </div>
            <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-4 py-3">
              <p className="text-xs font-medium text-[#4B5565]">
                Thời lượng tiêu chuẩn
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-lg font-bold text-[#1A2230] tabular-nums">
                <Clock className="h-4 w-4 text-[#0F5C5C]" aria-hidden="true" />
                {formatDurationMinutes(activeDurationSeconds)}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          {test.mode === "FULL_TEST" ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#4B5565]">
                Chuyển phạm vi luyện tập:
              </span>
              <Link
                href={`/practice/${test.slug}`}
                className={buttonVariants({
                  variant:
                    selectedPassageNumber === null ? "burgundy" : "outline",
                  size: "sm",
                })}
              >
                Full Test (40 câu)
              </Link>
              {test.passages.map((p) => (
                <Link
                  key={p.passageNumber}
                  href={`/practice/${test.slug}?passage=${p.passageNumber}`}
                  className={buttonVariants({
                    variant:
                      selectedPassageNumber === p.passageNumber
                        ? "primary"
                        : "outline",
                    size: "sm",
                  })}
                >
                  Passage {p.passageNumber}
                </Link>
              ))}
            </div>
          ) : null}

          <div className="space-y-3">
            <h2 className="text-xs font-bold tracking-wider text-[#4B5565] uppercase">
              Thông tin bài đọc &amp; phân bổ câu hỏi
            </h2>
            {activePassages.map((passage) => (
              <div
                key={passage.id}
                className="rounded-xl border border-[#E4E2DC] bg-[#FCFCFA] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#0F5C5C] uppercase">
                      Passage {passage.passageNumber} ·{" "}
                      {passage.paragraphs.length} đoạn văn
                    </span>
                    <h3 className="font-serif text-lg font-semibold text-[#1A2230]">
                      {passage.title}
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {passage.questionGroups.map((group) => (
                    <div
                      key={group.id}
                      className="rounded-lg border border-[#EFECE5] bg-white px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#1A2230] tabular-nums">
                          Câu {group.startQuestion}–{group.endQuestion}
                        </span>
                        <Badge variant="neutral">
                          {QUESTION_TYPE_META[group.questionType].shortLabel}
                        </Badge>
                      </div>
                      {group.wordLimitLabel ? (
                        <p className="mt-1 font-medium text-[#8C2D38]">
                          Giới hạn: {group.wordLimitLabel}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-[#B8D8D6] bg-[#ECF4F3]/70 p-4 text-sm text-[#1A2230]">
            <Info
              className="mt-0.5 h-5 w-5 shrink-0 text-[#0F5C5C]"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold">
                Trạng thái Phòng thi Mô phỏng CD-IELTS (Sprint 2)
              </p>
              <p className="text-xs leading-relaxed text-[#4B5565]">
                Không gian làm bài Split-Screen (kéo giãn 2 cột, bôi đen
                Highlight bài đọc, đồng hồ đếm ngược và thanh điều hướng câu hỏi)
                sẽ được kích hoạt ở <strong>Sprint 2</strong>. Hiện tại toàn bộ
                dữ liệu đề thi đã được tải an toàn từ SQLite và bảo mật tuyệt
                đối đáp án.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
