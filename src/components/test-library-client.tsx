"use client";

import {
  ArrowRight,
  BookOpenCheck,
  Clock,
  FilePlus2,
  FilterX,
  FolderSearch,
  Layers,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  QUESTION_TYPES,
  QUESTION_TYPE_META,
  type QuestionTypeValue,
  type TestSummaryDTO,
  type TestsListStatsDTO,
} from "@/lib/ielts-types";
import { cn, formatDurationMinutes } from "@/lib/utils";
import { TestDetailDialog } from "./test-detail-dialog";
import { Badge } from "./ui/badge";
import { Button, buttonVariants } from "./ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "./ui/card";

interface TestLibraryClientProps {
  initialTests: TestSummaryDTO[];
  initialTopics: string[];
  initialStats: TestsListStatsDTO;
}

type ModeFilter = "ALL" | "SINGLE_PASSAGE" | "FULL_TEST";
type StatusFilter = "ALL" | "NOT_STARTED" | "COMPLETED";

export function TestLibraryClient({
  initialTests,
  initialTopics,
  initialStats,
}: TestLibraryClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [questionTypeFilter, setQuestionTypeFilter] = useState<
    "ALL" | QuestionTypeValue
  >("ALL");
  const [topicFilter, setTopicFilter] = useState<string>("ALL");
  const [selectedTest, setSelectedTest] = useState<TestSummaryDTO | null>(null);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    modeFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    questionTypeFilter !== "ALL" ||
    topicFilter !== "ALL";

  const resetFilters = () => {
    setSearchQuery("");
    setModeFilter("ALL");
    setStatusFilter("ALL");
    setQuestionTypeFilter("ALL");
    setTopicFilter("ALL");
  };

  const filteredTests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialTests.filter((test) => {
      if (modeFilter !== "ALL" && test.mode !== modeFilter) return false;
      if (statusFilter !== "ALL" && test.completionStatus !== statusFilter)
        return false;
      if (
        questionTypeFilter !== "ALL" &&
        !test.questionTypes.includes(questionTypeFilter)
      ) {
        return false;
      }
      if (topicFilter !== "ALL" && test.topic !== topicFilter) return false;
      if (q) {
        const haystack =
          `${test.title} ${test.source} ${test.topic}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    initialTests,
    searchQuery,
    modeFilter,
    statusFilter,
    questionTypeFilter,
    topicFilter,
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Studio Overview Band */}
      <section
        aria-labelledby="library-heading"
        className="rounded-2xl border border-[#E4E2DC] bg-white p-5 shadow-[0_1px_3px_rgba(26,34,48,0.04)] sm:p-7"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B8D8D6] bg-[#ECF4F3] px-3 py-1 text-xs font-semibold text-[#0F5C5C]">
              <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kho đề Academic IELTS Reading</span>
            </div>
            <h1
              id="library-heading"
              className="text-2xl font-bold tracking-tight text-[#1A2230] sm:text-3xl"
            >
              Chọn đề luyện tập chuẩn khảo thí CD-IELTS
            </h1>
            <p className="text-sm leading-relaxed text-[#4B5565] sm:text-base">
              Luyện chuyên sâu từng{" "}
              <strong className="font-semibold text-[#1A2230]">
                Passage lẻ (20 phút)
              </strong>{" "}
              hoặc thi thử trọn bộ{" "}
              <strong className="font-semibold text-[#1A2230]">
                Full Test 40 câu (60 phút)
              </strong>
              , hoặc nạp thêm bộ đề riêng từ tệp JSON chuẩn hóa.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Link
              href="/study"
              data-testid="home-study-cta"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              <Sparkles className="h-4 w-4 text-[#0F5C5C]" aria-hidden="true" />
              <span>Chế độ Luyện tập</span>
            </Link>
            <Link
              href="/import"
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              <span>Nạp đề JSON</span>
            </Link>
          </div>
        </div>

        {/* Real DB Statistics Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#EFECE5] pt-5 sm:grid-cols-4">
          <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-4 py-3">
            <p className="text-xs font-medium text-[#4B5565]">Tổng số đề</p>
            <p className="mt-1 text-2xl font-bold text-[#1A2230] tabular-nums">
              {initialStats.totalTests}
            </p>
          </div>
          <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-4 py-3">
            <p className="text-xs font-medium text-[#4B5565]">
              Full Test (40 câu)
            </p>
            <p className="mt-1 text-2xl font-bold text-[#8C2D38] tabular-nums">
              {initialStats.fullTestCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-4 py-3">
            <p className="text-xs font-medium text-[#4B5565]">
              Passage lẻ (13–14 câu)
            </p>
            <p className="mt-1 text-2xl font-bold text-[#0F5C5C] tabular-nums">
              {initialStats.singlePassageCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-4 py-3">
            <p className="text-xs font-medium text-[#4B5565]">Đã hoàn thành</p>
            <p className="mt-1 text-2xl font-bold text-[#1A2230] tabular-nums">
              {initialStats.completedTestsCount}
            </p>
          </div>
        </div>
      </section>

      {/* Search & Filter Bar */}
      <search aria-label="Tìm kiếm và lọc kho đề">
        <div className="rounded-2xl border border-[#E4E2DC] bg-white p-4 shadow-[0_1px_2px_rgba(26,34,48,0.03)] sm:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Search Input */}
            <div className="min-w-0 lg:col-span-4">
              <label
                htmlFor="test-search-input"
                className="mb-1.5 block text-xs font-semibold text-[#4B5565]"
              >
                Tìm kiếm đề đọc
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7787]"
                  aria-hidden="true"
                />
                <input
                  id="test-search-input"
                  name="q"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm theo tiêu đề, chủ đề hoặc nguồn..."
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="h-10 w-full rounded-lg border border-[#D5D1C7] bg-[#FAF9F6] pl-9 pr-3 text-sm text-[#1A2230] placeholder:text-[#6E7787] focus:border-[#0F5C5C] focus:bg-white"
                />
              </div>
            </div>

            {/* Question Type Select */}
            <div className="min-w-0 sm:col-span-6 lg:col-span-4">
              <label
                htmlFor="filter-question-type"
                className="mb-1.5 block text-xs font-semibold text-[#4B5565]"
              >
                Lọc theo dạng câu hỏi
              </label>
              <select
                id="filter-question-type"
                value={questionTypeFilter}
                onChange={(e) =>
                  setQuestionTypeFilter(
                    e.target.value as "ALL" | QuestionTypeValue,
                  )
                }
                className="h-10 w-full rounded-lg border border-[#D5D1C7] bg-[#FAF9F6] px-3 text-sm text-[#1A2230] focus:border-[#0F5C5C] focus:bg-white"
              >
                <option value="ALL">Tất cả 13 dạng câu hỏi</option>
                {QUESTION_TYPES.map((qt) => (
                  <option key={qt} value={qt}>
                    {QUESTION_TYPE_META[qt].label} (
                    {QUESTION_TYPE_META[qt].categoryVi})
                  </option>
                ))}
              </select>
            </div>

            {/* Topic Select */}
            <div className="min-w-0 sm:col-span-6 lg:col-span-4">
              <label
                htmlFor="filter-topic"
                className="mb-1.5 block text-xs font-semibold text-[#4B5565]"
              >
                Chủ đề học thuật
              </label>
              <select
                id="filter-topic"
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#D5D1C7] bg-[#FAF9F6] px-3 text-sm text-[#1A2230] focus:border-[#0F5C5C] focus:bg-white"
              >
                <option value="ALL">Tất cả chủ đề</option>
                {initialTopics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mode & Status Pill Rows */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE5] pt-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-[#4B5565]">
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  Chế độ:
                </span>
                {(
                  [
                    { value: "ALL", label: "Tất cả" },
                    { value: "SINGLE_PASSAGE", label: "Passage lẻ" },
                    { value: "FULL_TEST", label: "Full Test" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={modeFilter === item.value}
                    onClick={() => setModeFilter(item.value)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      modeFilter === item.value
                        ? "border-[#0F5C5C] bg-[#0F5C5C] text-white"
                        : "border-[#E4E2DC] bg-[#F7F6F2] text-[#4B5565] hover:bg-[#ECE9E0] hover:text-[#1A2230]",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-[#4B5565]">
                  Trạng thái:
                </span>
                {(
                  [
                    { value: "ALL", label: "Tất cả" },
                    { value: "NOT_STARTED", label: "Chưa làm" },
                    { value: "COMPLETED", label: "Đã làm" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={statusFilter === item.value}
                    onClick={() => setStatusFilter(item.value)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      statusFilter === item.value
                        ? "border-[#1A2230] bg-[#1A2230] text-white"
                        : "border-[#E4E2DC] bg-[#F7F6F2] text-[#4B5565] hover:bg-[#ECE9E0] hover:text-[#1A2230]",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                role="status"
                aria-live="polite"
                className="text-xs font-medium text-[#4B5565] tabular-nums"
              >
                Hiển thị{" "}
                <strong className="text-[#1A2230]">
                  {filteredTests.length}
                </strong>{" "}
                / {initialTests.length} đề
              </span>

              {hasActiveFilters ? (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xóa bộ lọc</span>
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </search>

      {/* Empty States or Test Cards Grid */}
      {initialTests.length === 0 ? (
        <section
          aria-label="Kho đề trống"
          className="rounded-2xl border border-dashed border-[#D5D1C7] bg-white px-6 py-14 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECF4F3] text-[#0F5C5C]">
            <FilePlus2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#1A2230]">
            Kho đề hiện chưa có bài đọc nào
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5565]">
            Hãy tải tệp đề IELTS Reading chuẩn định dạng JSON lên để bắt đầu xây
            dựng thư viện luyện thi của bạn.
          </p>
          <div className="mt-6">
            <Link
              href="/import"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              <span>Nạp đề JSON</span>
            </Link>
          </div>
        </section>
      ) : filteredTests.length === 0 ? (
        <section
          aria-label="Không tìm thấy đề phù hợp"
          className="rounded-2xl border border-dashed border-[#D5D1C7] bg-white px-6 py-14 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F7F6F2] text-[#4B5565]">
            <FolderSearch className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#1A2230]">
            Không tìm thấy đề phù hợp với bộ lọc hiện tại
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5565]">
            {statusFilter === "COMPLETED" && initialStats.completedTestsCount === 0
              ? "Bạn chưa có lượt làm bài nào hoàn thành (COMPLETED). Hãy thử làm một đề hoặc chuyển về trạng thái Tất cả."
              : "Thử điều chỉnh từ khóa tìm kiếm, chế độ luyện tập hoặc xóa bộ lọc để xem toàn bộ kho đề."}
          </p>
          <div className="mt-6">
            <Button variant="primary" size="md" onClick={resetFilters}>
              <FilterX className="h-4 w-4" aria-hidden="true" />
              <span>Xóa bộ lọc</span>
            </Button>
          </div>
        </section>
      ) : (
        <section aria-label="Danh sách đề IELTS Reading">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredTests.map((test) => {
              const isFull = test.mode === "FULL_TEST";
              const visibleTypes = test.questionTypes.slice(0, 4);
              const remainingTypesCount =
                test.questionTypes.length - visibleTypes.length;

              return (
                <Card
                  key={test.id}
                  data-testid={`test-card-${test.slug}`}
                  className="flex min-w-0 flex-col transition-all duration-150 hover:-translate-y-0.5 hover:border-[#C9C4B8] hover:shadow-sm"
                >
                  <CardHeader className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={isFull ? "burgundy" : "teal"}>
                        {isFull ? "Full Test" : "Passage lẻ"}
                      </Badge>
                      <Badge
                        data-testid={`test-status-badge-${test.slug}`}
                        variant={
                          test.completionStatus === "COMPLETED"
                            ? "emerald"
                            : "neutral"
                        }
                        className="tabular-nums"
                      >
                        {test.completionStatus === "COMPLETED"
                          ? `Đã làm${
                              test.bestBandScore !== null
                                ? ` · Band ${test.bestBandScore.toFixed(1)}`
                                : ""
                            }`
                          : "Chưa làm"}
                      </Badge>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <h2 className="font-serif text-lg font-semibold leading-snug text-[#1A2230]">
                        {test.title}
                      </h2>
                      <p className="truncate text-xs font-medium text-[#4B5565]">
                        {test.source} · {test.topic}
                      </p>
                    </div>
                  </CardHeader>

                  <CardContent className="flex-1 space-y-4">
                    <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-3 py-2.5 text-center tabular-nums">
                      <div>
                        <p className="text-[11px] font-medium text-[#4B5565]">
                          Bài đọc
                        </p>
                        <p className="text-sm font-bold text-[#1A2230]">
                          {test.passageCount} Passage
                        </p>
                      </div>
                      <div className="border-x border-[#E4E2DC]">
                        <p className="text-[11px] font-medium text-[#4B5565]">
                          Số câu
                        </p>
                        <p className="text-sm font-bold text-[#1A2230]">
                          {test.totalQuestions} câu
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[#4B5565]">
                          Thời lượng
                        </p>
                        <p className="inline-flex items-center justify-center gap-1 text-sm font-bold text-[#1A2230]">
                          <Clock className="h-3.5 w-3.5 text-[#0F5C5C]" aria-hidden="true" />
                          {formatDurationMinutes(test.durationSeconds)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold tracking-wide text-[#4B5565] uppercase">
                        Dạng câu hỏi trong đề
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {visibleTypes.map((qt) => (
                          <Badge key={qt} variant="neutral">
                            {QUESTION_TYPE_META[qt].shortLabel}
                          </Badge>
                        ))}
                        {remainingTypesCount > 0 ? (
                          <Badge variant="neutral">
                            +{remainingTypesCount} dạng khác
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    {test.completionStatus === "COMPLETED" ? (
                      <div
                        data-testid={`test-completion-summary-${test.slug}`}
                        className="rounded-xl border border-[#B7DFCC] bg-[#ECF8F1]/60 px-3 py-2.5 text-xs text-[#1A2230] tabular-nums"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-semibold text-[#136F46]">
                            {test.completedAttemptsCount} lần làm
                          </span>
                          {test.mode === "FULL_TEST" &&
                          test.bestBandIsEstimated ? (
                            <span className="rounded bg-[#FEF6E6] px-1.5 py-0.5 text-[11px] font-semibold text-[#9A5B0B]">
                              Ước lượng
                              {test.bestAttemptPassageNumber !== null
                                ? ` P${test.bestAttemptPassageNumber}`
                                : ""}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[#374151]">
                          <span>
                            Điểm cao nhất:{" "}
                            <strong className="font-bold text-[#1A2230]">
                              {test.bestScore !== null &&
                              test.bestScoreTotalQuestions !== null
                                ? `${test.bestScore}/${test.bestScoreTotalQuestions} câu`
                                : "—"}
                            </strong>
                            {test.bestAccuracyPercent !== null
                              ? ` (${test.bestAccuracyPercent.toFixed(1)}%)`
                              : ""}
                          </span>
                          {test.bestBandScore !== null ? (
                            <span className="font-bold text-[#0F5C5C]">
                              Band {test.bestBandScore.toFixed(1)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </CardContent>

                  <CardFooter className="flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedTest(test)}
                    >
                      <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Chi tiết đề</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      data-testid={`test-duration-btn-${test.slug}`}
                      onClick={() => setSelectedTest(test)}
                    >
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tùy chỉnh giờ</span>
                    </Button>

                    <Link
                      href={`/practice/${test.slug}`}
                      className={buttonVariants({
                        variant: isFull ? "burgundy" : "primary",
                        size: "sm",
                      })}
                    >
                      <span>{isFull ? "Thi Full Test" : "Luyện Passage"}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      <TestDetailDialog
        test={selectedTest}
        onClose={() => setSelectedTest(null)}
      />
    </div>
  );
}
