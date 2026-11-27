import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PracticeWorkspace } from "@/components/practice/practice-workspace";
import { resolvePassageSelection } from "@/lib/exam-workspace";
import { getTestDetailBySlug } from "@/lib/test-service";

export const dynamic = "force-dynamic";

interface PracticePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    passage?: string | string[];
    retake?: string | string[];
  }>;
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
    title: `Phòng thi: ${test.title}`,
  };
}

export default async function PracticeExamPage({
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

  const rawRetake = Array.isArray(resolvedSearchParams.retake)
    ? resolvedSearchParams.retake[0]
    : resolvedSearchParams.retake;
  const isRetake = rawRetake === "1" || rawRetake === "true";

  return (
    <PracticeWorkspace
      key={`${test.slug}:${selectedPassageNumber ?? "full"}:${isRetake ? "retake" : "normal"}`}
      test={test}
      selectedPassageNumber={selectedPassageNumber}
      warning={warning}
      isRetake={isRetake}
    />
  );
}
