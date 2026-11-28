import { AlertTriangle, ArrowLeft, Layers } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StudioFooter } from "@/components/studio-chrome";
import { StudioHeader } from "@/components/studio-header";
import { StudyWorkspace } from "@/components/study/study-workspace";
import { buttonVariants } from "@/components/ui/button";
import { buildStudySessionFromDb } from "@/lib/study-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Phòng Luyện tập Không giới hạn Thời gian",
};

interface StudySessionPageProps {
  searchParams: Promise<{
    mode?: string | string[];
    ids?: string | string[];
  }>;
}

function StudySessionErrorView({ message }: { message: string }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#FAF9F6]">
      <StudioHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 items-center justify-center px-4 py-12 outline-none sm:px-6"
      >
        <section
          data-testid="study-session-error"
          aria-labelledby="study-session-error-heading"
          className="w-full max-w-lg rounded-2xl border border-[#E4E2DC] bg-white p-6 text-center shadow-xs sm:p-8"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#F1D59B] bg-[#FEF6E6] text-[#9A5B0B]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1
            id="study-session-error-heading"
            className="mt-4 text-xl font-bold tracking-tight text-[#1A2230]"
          >
            Không thể khởi tạo phiên luyện tập
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5565]">
            {message}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
            <Link
              href="/study"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại Trình tạo Phiên</span>
            </Link>
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              <Layers className="h-4 w-4 text-[#0F5C5C]" aria-hidden="true" />
              <span>Về Kho đề</span>
            </Link>
          </div>
        </section>
      </main>
      <StudioFooter />
    </div>
  );
}

export default async function StudySessionPage({
  searchParams,
}: StudySessionPageProps) {
  const resolved = await searchParams;

  if (Array.isArray(resolved.mode) || Array.isArray(resolved.ids)) {
    return (
      <StudySessionErrorView message="Đường dẫn phiên luyện tập chứa tham số bị lặp (mode hoặc ids). Vui lòng chọn lại từ Trình tạo Phiên Luyện tập." />
    );
  }

  if (typeof resolved.mode !== "string" || typeof resolved.ids !== "string") {
    return (
      <StudySessionErrorView message="Thiếu tham số chế độ (mode) hoặc danh sách phần luyện tập (ids). Vui lòng chọn ít nhất 1 dạng đề hoặc Passage để bắt đầu." />
    );
  }

  if (resolved.ids.length > 2000) {
    return (
      <StudySessionErrorView message="Danh sách phần luyện tập trên URL vượt quá độ dài cho phép. Vui lòng tạo lại phiên tối đa 12 phần." />
    );
  }

  const rawIds = resolved.ids
    .split(",")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);

  const built = await buildStudySessionFromDb({
    mode: resolved.mode,
    ids: rawIds,
  });

  if (!built.ok) {
    return <StudySessionErrorView message={built.error} />;
  }

  return (
    <StudyWorkspace
      key={`${built.session.mode}:${built.session.unitIds.join(",")}`}
      session={built.session}
    />
  );
}
