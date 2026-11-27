"use client";

import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileJson,
  FileUp,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  type ImportPreviewDTO,
  MAX_IMPORT_BYTES,
  QUESTION_TYPE_META,
  type ValidationIssue,
} from "@/lib/ielts-types";
import { validateSlugFormat } from "@/lib/test-import-validator";
import { cn, formatDurationMinutes } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Button, buttonVariants } from "./ui/button";
import { Card, CardContent, CardHeader } from "./ui/card";

interface SavedTestSummary {
  id: string;
  slug: string;
  title: string;
  mode: string;
  durationSeconds: number;
}

export function JsonImportClient() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const slugInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [rawObject, setRawObject] = useState<Record<string, unknown> | null>(
    null,
  );
  const [isChecking, setIsChecking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [errorTitle, setErrorTitle] = useState<string | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);

  const [preview, setPreview] = useState<ImportPreviewDTO | null>(null);
  const [slugInput, setSlugInput] = useState("");
  const [slugConflict, setSlugConflict] = useState(false);
  const [suggestedSlug, setSuggestedSlug] = useState<string | null>(null);
  const [slugInlineError, setSlugInlineError] = useState<string | null>(null);

  const [savedTest, setSavedTest] = useState<SavedTestSummary | null>(null);

  const resetAllState = () => {
    setSelectedFileName(null);
    setRawObject(null);
    setErrorTitle(null);
    setIssues([]);
    setPreview(null);
    setSlugInput("");
    setSlugConflict(false);
    setSuggestedSlug(null);
    setSlugInlineError(null);
    setSavedTest(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const resetPreviewAndErrors = () => {
    setRawObject(null);
    setErrorTitle(null);
    setIssues([]);
    setPreview(null);
    setSlugInput("");
    setSlugConflict(false);
    setSuggestedSlug(null);
    setSlugInlineError(null);
    setSavedTest(null);
  };

  const processSelectedFile = async (file: File) => {
    resetPreviewAndErrors();
    setSelectedFileName(file.name);

    if (!file.name.toLowerCase().endsWith(".json")) {
      setErrorTitle("Định dạng tệp không hợp lệ.");
      setIssues([
        {
          path: "file",
          message: `Tệp "${file.name}" không phải tệp .json. Vui lòng chọn tệp có phần mở rộng .json.`,
        },
      ]);
      return;
    }

    if (file.size === 0) {
      setErrorTitle("Tệp JSON bị rỗng (0 bytes).");
      setIssues([
        {
          path: "file",
          message:
            "Tệp được chọn không có nội dung. Vui lòng chọn tệp JSON đề thi hợp lệ.",
        },
      ]);
      return;
    }

    if (file.size > MAX_IMPORT_BYTES) {
      setErrorTitle("Dung lượng tệp vượt quá giới hạn 2 MB.");
      setIssues([
        {
          path: "file",
          message: `Dung lượng tệp là ${(file.size / (1024 * 1024)).toFixed(2)} MB, vượt quá mức tối đa 2 MB cho phép.`,
        },
      ]);
      return;
    }

    let rawText = "";
    try {
      rawText = await file.text();
    } catch {
      setErrorTitle("Không thể đọc nội dung tệp.");
      setIssues([
        {
          path: "file",
          message: "Trình duyệt không thể đọc tệp đã chọn. Vui lòng thử lại.",
        },
      ]);
      return;
    }

    if (!rawText.trim()) {
      setErrorTitle("Tệp JSON không chứa dữ liệu.");
      setIssues([
        {
          path: "root",
          message: "Nội dung tệp chỉ chứa khoảng trắng.",
        },
      ]);
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      setErrorTitle("Tệp JSON sai cú pháp.");
      setIssues([
        {
          path: "root",
          message:
            "Không thể phân tích cú pháp JSON. Vui lòng kiểm tra dấu ngoặc, dấu phẩy hoặc chuỗi ký tự trong tệp.",
        },
      ]);
      return;
    }

    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      setErrorTitle("Cấu trúc JSON gốc không hợp lệ.");
      setIssues([
        {
          path: "root",
          message:
            "Dữ liệu JSON gốc phải là một đối tượng (JSON object {...}), không phải mảng hoặc giá trị đơn.",
        },
      ]);
      return;
    }

    setIsChecking(true);
    try {
      const response = await fetch("/api/tests/import?dryRun=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: rawText,
      });

      const body = (await response.json().catch(() => null)) as {
        error?: string;
        details?: ValidationIssue[];
        preview?: ImportPreviewDTO;
      } | null;

      if (!response.ok || !body?.preview) {
        setErrorTitle(
          body?.error ?? "Dữ liệu đề thi chưa đạt quy chuẩn kiểm duyệt.",
        );
        setIssues(
          body?.details && body.details.length > 0
            ? body.details
            : [
                {
                  path: "root",
                  message: "Kiểm định phía máy chủ không thành công.",
                },
              ],
        );
        return;
      }

      setRawObject(parsed as Record<string, unknown>);
      setPreview(body.preview);
      setSlugInput(body.preview.slug);
      setSlugConflict(Boolean(body.preview.slugConflict));
      setSuggestedSlug(body.preview.suggestedSlug ?? null);
    } catch {
      setErrorTitle("Mất kết nối tới máy chủ kiểm định.");
      setIssues([
        {
          path: "network",
          message: "Không thể gửi tệp kiểm tra. Vui lòng thử lại.",
        },
      ]);
    } finally {
      setIsChecking(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleConfirmSave = async () => {
    if (!rawObject || !preview) return;

    const candidateSlug = slugInput.trim();
    const slugErr = validateSlugFormat(candidateSlug);
    if (slugErr) {
      setSlugInlineError(slugErr);
      slugInputRef.current?.focus();
      return;
    }

    setSlugInlineError(null);
    setErrorTitle(null);
    setIssues([]);
    setIsSaving(true);

    try {
      const payloadToSave = {
        ...rawObject,
        slug: candidateSlug,
      };

      const response = await fetch("/api/tests/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadToSave),
      });

      const body = (await response.json().catch(() => null)) as {
        error?: string;
        slugConflict?: boolean;
        suggestedSlug?: string;
        details?: ValidationIssue[];
        test?: SavedTestSummary;
      } | null;

      if (response.status === 409) {
        setSlugConflict(true);
        setSuggestedSlug(body?.suggestedSlug ?? null);
        setSlugInlineError(
          body?.error ??
            `Mã định danh "${candidateSlug}" đã tồn tại. Vui lòng đổi slug khác.`,
        );
        slugInputRef.current?.focus();
        return;
      }

      if (!response.ok || !body?.test) {
        setErrorTitle(body?.error ?? "Không thể lưu đề thi vào kho đề.");
        setIssues(
          body?.details ?? [
            { path: "root", message: "Có lỗi xảy ra khi lưu dữ liệu." },
          ],
        );
        return;
      }

      setSavedTest(body.test);
      setSlugConflict(false);
    } catch {
      setErrorTitle("Mất kết nối khi lưu đề thi.");
      setIssues([
        {
          path: "network",
          message: "Không thể kết nối tới API lưu đề. Vui lòng thử lại.",
        },
      ]);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Header & Template Download */}
      <section className="rounded-2xl border border-[#E4E2DC] bg-white p-5 shadow-[0_1px_2px_rgba(26,34,48,0.04)] sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B8D8D6] bg-[#ECF4F3] px-3 py-1 text-xs font-semibold text-[#0F5C5C]">
              <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trình nạp &amp; kiểm định đề JSON</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1A2230] sm:text-3xl">
              Nạp đề IELTS Reading từ tệp JSON
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#4B5565]">
              Hệ thống tự động rà soát cấu trúc bài đọc, tính liên tục câu hỏi
              (13–14 câu cho Passage lẻ, 40 câu cho Full Test), giới hạn từ và
              đối chiếu 100% câu dẫn chứng trong văn bản trước khi lưu.
            </p>
          </div>

          <a
            href="/api/tests/template"
            download="ielts-reading-template.json"
            className={buttonVariants({ variant: "outline", size: "md" })}
          >
            <Download className="h-4 w-4 text-[#0F5C5C]" aria-hidden="true" />
            <span>Tải tệp JSON mẫu</span>
          </a>
        </div>
      </section>

      {/* Success Banner State */}
      {savedTest ? (
        <Card
          role="status"
          aria-live="polite"
          data-testid="import-success-panel"
          className="border-[#B7DFCC] bg-[#F5FBF8]"
        >
          <CardContent className="space-y-5 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#136F46] text-white">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <h2 className="text-xl font-bold text-[#1A2230]">
                  Đã lưu đề mới vào Kho đề thành công!
                </h2>
                <p className="text-sm text-[#4B5565]">
                  Đề{" "}
                  <strong className="font-semibold text-[#1A2230]">
                    {savedTest.title}
                  </strong>{" "}
                  (slug:{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-[#0F5C5C]">
                    {savedTest.slug}
                  </code>
                  ) đã được ghi bền vững vào cơ sở dữ liệu SQLite.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={`/practice/${savedTest.slug}`}
                className={buttonVariants({ variant: "primary", size: "lg" })}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Làm thử ngay</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                href="/"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>Xem trong Kho đề</span>
              </Link>

              <Button variant="ghost" size="lg" onClick={resetAllState}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Nạp đề khác</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Upload Zone */}
      {!savedTest ? (
        <Card>
          <CardHeader className="border-b border-[#EFECE5] pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1A2230]">
                1. Chọn hoặc kéo thả tệp đề (.json)
              </h2>
              {selectedFileName ? (
                <Button variant="ghost" size="sm" onClick={resetAllState}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chọn lại tệp khác</span>
                </Button>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="p-5 sm:p-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              className={cn(
                "flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
                isDragging
                  ? "border-[#0F5C5C] bg-[#ECF4F3]/70"
                  : "border-[#D5D1C7] bg-[#FAF9F6] hover:border-[#0F5C5C]/60",
              )}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#0F5C5C] shadow-xs ring-1 ring-[#E4E2DC]">
                <FileUp className="h-6 w-6" aria-hidden="true" />
              </div>

              <p className="mt-4 text-sm font-semibold text-[#1A2230]">
                {selectedFileName
                  ? `Tệp đang chọn: ${selectedFileName}`
                  : "Kéo thả tệp .json vào đây hoặc nhấn nút bên dưới"}
              </p>
              <p className="mt-1 text-xs text-[#4B5565]">
                Hỗ trợ tệp <code className="font-mono">.json</code> (tối đa 2 MB,
                đúng chuẩn JSON object).
              </p>

              <div className="mt-5">
                <label
                  htmlFor="json-file-input"
                  className={buttonVariants({
                    variant: "primary",
                    size: "md",
                  })}
                >
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isChecking ? "Đang kiểm định..." : "Chọn tệp JSON từ máy"}
                  </span>
                </label>
                <input
                  ref={fileInputRef}
                  id="json-file-input"
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  disabled={isChecking || isSaving}
                  className="visually-hidden"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Error List Panel */}
      {errorTitle ? (
        <Card
          role="alert"
          aria-live="assertive"
          data-testid="import-error-panel"
          className="border-[#E5C6CA] bg-[#FDF6F7]"
        >
          <CardHeader className="flex flex-row items-start gap-3 border-b border-[#F1D8DC] pb-3.5">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#8C2D38]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1">
              <h2 className="text-base font-bold text-[#8C2D38]">
                {errorTitle}
              </h2>
              <p className="text-xs text-[#4B5565]">
                Vui lòng kiểm tra các vị trí lỗi dưới đây và tải lại tệp sau khi
                chỉnh sửa:
              </p>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <ul className="max-h-72 space-y-2 overflow-y-auto text-sm">
              {issues.map((issue, idx) => (
                <li
                  key={`${issue.path}-${idx}`}
                  className="flex flex-col gap-1 rounded-lg border border-[#F1D8DC] bg-white px-3.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-2.5"
                >
                  <code className="shrink-0 rounded bg-[#F8ECEE] px-2 py-0.5 font-mono text-xs font-semibold text-[#8C2D38]">
                    {issue.path}
                  </code>
                  <span className="text-sm text-[#1A2230]">
                    {issue.message}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {/* Preview Card */}
      {preview && !savedTest ? (
        <Card
          data-testid="import-preview-panel"
          className="border-[#B8D8D6] bg-white"
        >
          <CardHeader className="border-b border-[#EFECE5] pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      preview.mode === "FULL_TEST" ? "burgundy" : "teal"
                    }
                  >
                    {preview.mode === "FULL_TEST" ? "Full Test" : "Passage lẻ"}
                  </Badge>
                  <Badge variant="emerald">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      100% dẫn chứng hợp lệ ({preview.evidenceVerifiedCount}/
                      {preview.totalQuestions} câu)
                    </span>
                  </Badge>
                </div>
                <h2 className="font-serif text-xl font-semibold text-[#1A2230]">
                  {preview.title}
                </h2>
                <p className="text-xs text-[#4B5565]">
                  Nguồn: {preview.source} · Chủ đề: {preview.topic} · Thời
                  lượng: {formatDurationMinutes(preview.durationSeconds)} ·{" "}
                  <span className="tabular-nums">
                    {preview.passageCount} Passage / {preview.totalQuestions} câu
                  </span>
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5 pt-5">
            {/* Editable Slug & Conflict Resolution */}
            <div className="rounded-xl border border-[#E4E2DC] bg-[#FAF9F6] p-4">
              <label
                htmlFor="import-slug-input"
                className="block text-xs font-bold text-[#1A2230]"
              >
                Mã định danh URL (slug)
              </label>
              <p className="mt-0.5 text-xs text-[#4B5565]">
                Chỉ gồm chữ thường <code className="font-mono">a-z</code>, số{" "}
                <code className="font-mono">0-9</code> và dấu gạch ngang nối đơn
                (3–80 ký tự). Bạn có thể chỉnh trực tiếp mà không cần sửa lại
                tệp JSON.
              </p>

              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  ref={slugInputRef}
                  id="import-slug-input"
                  type="text"
                  value={slugInput}
                  onChange={(e) => {
                    setSlugInput(e.target.value);
                    setSlugInlineError(null);
                    setSlugConflict(false);
                  }}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-invalid={
                    slugConflict || slugInlineError ? "true" : undefined
                  }
                  aria-describedby="slug-feedback"
                  className={cn(
                    "h-10 flex-1 rounded-lg border bg-white px-3 font-mono text-sm text-[#1A2230]",
                    slugConflict || slugInlineError
                      ? "border-[#B45309] ring-1 ring-[#B45309]/30"
                      : "border-[#D5D1C7]",
                  )}
                />

                {suggestedSlug ? (
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      setSlugInput(suggestedSlug);
                      setSlugConflict(false);
                      setSlugInlineError(null);
                    }}
                  >
                    Dùng gợi ý: {suggestedSlug}
                  </Button>
                ) : null}
              </div>

              <div id="slug-feedback" className="mt-2">
                {slugConflict ? (
                  <p
                    role="alert"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A5B0B]"
                  >
                    <AlertTriangle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {slugInlineError ??
                        `Mã định danh "${slugInput}" đã tồn tại trong kho đề. Vui lòng đổi slug hoặc bấm nút gợi ý bên cạnh.`}
                    </span>
                  </p>
                ) : slugInlineError ? (
                  <p role="alert" className="text-xs font-semibold text-[#8C2D38]">
                    {slugInlineError}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Passages Preview */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold tracking-wider text-[#4B5565] uppercase">
                Tóm tắt cấu trúc bài đọc trong tệp
              </h3>
              <div className="space-y-2.5">
                {preview.passages.map((p) => (
                  <div
                    key={p.passageNumber}
                    className="rounded-xl border border-[#E4E2DC] bg-[#FCFCFA] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-serif text-base font-semibold text-[#1A2230]">
                        Passage {p.passageNumber}: {p.title}
                      </p>
                      <span className="text-xs font-semibold text-[#0F5C5C] tabular-nums">
                        {p.paragraphCount} đoạn · Câu {p.startQuestion}–
                        {p.endQuestion} ({p.questionCount} câu)
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {p.questionTypes.map((qt) => (
                        <Badge key={qt} variant="neutral">
                          {QUESTION_TYPE_META[qt].shortLabel}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#EFECE5] pt-4">
              <Button variant="outline" size="md" onClick={resetAllState}>
                Hủy bỏ
              </Button>
              <Button
                variant="primary"
                size="lg"
                disabled={isSaving}
                onClick={handleConfirmSave}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSaving
                    ? "Đang lưu vào Kho đề..."
                    : "Xác nhận lưu vào Kho đề"}
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Compact Spec Reference */}
      <Card>
        <CardHeader className="border-b border-[#EFECE5] pb-3.5">
          <h2 className="text-base font-bold text-[#1A2230]">
            Quy cách nhanh cho tệp JSON đề thi
          </h2>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 pt-4 text-xs leading-relaxed text-[#4B5565] sm:grid-cols-3">
          <div className="space-y-1">
            <p className="font-bold text-[#1A2230]">1. Quy mô &amp; Số thứ tự</p>
            <p>
              <code className="font-mono text-[#0F5C5C]">SINGLE_PASSAGE</code>:
              1 Passage, 13–14 câu (mặc định 1200s).{" "}
              <code className="font-mono text-[#8C2D38]">FULL_TEST</code>: 3
              Passages, đúng 40 câu liên tục <code className="font-mono">1..40</code>{" "}
              (3600s).
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[#1A2230]">2. 13 Dạng câu hỏi chuẩn</p>
            <p>
              Hỗ trợ đủ Completion (<code className="font-mono">FILL_BLANK</code>
              , <code className="font-mono">SUMMARY_COMPLETION</code>,{" "}
              <code className="font-mono">TABLE_COMPLETION</code>,{" "}
              <code className="font-mono">SHORT_ANSWER</code>), Selection (
              <code className="font-mono">TFNG</code>,{" "}
              <code className="font-mono">YNNG</code>,{" "}
              <code className="font-mono">MCQ_SINGLE</code>,{" "}
              <code className="font-mono">MCQ_MULTI</code>) và Matching.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[#1A2230]">3. Toàn vẹn dẫn chứng</p>
            <p>
              Mọi câu đều phải có <code className="font-mono">acceptedAnswers</code>,{" "}
              <code className="font-mono">explanation</code> (&gt;= 10 ký tự) và{" "}
              <code className="font-mono">evidenceQuote</code> (&gt;= 8 ký tự)
              tồn tại nguyên văn trong Passage tương ứng.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
