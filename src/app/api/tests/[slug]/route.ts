import { NextResponse } from "next/server";
import {
  deleteNonSeededTestBySlug,
  getTestDetailBySlug,
} from "@/lib/test-service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const test = await getTestDetailBySlug(slug);

  if (!test) {
    return NextResponse.json(
      { error: `Không tìm thấy đề thi với slug "${slug}".` },
      { status: 404 },
    );
  }

  return NextResponse.json({ test }, { status: 200 });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const result = await deleteNonSeededTestBySlug(slug);

  if (result.status === 404) {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }
  if (result.status === 403) {
    return NextResponse.json({ error: result.error }, { status: 403 });
  }

  return NextResponse.json(
    { ok: true, deletedSlug: result.deletedSlug },
    { status: 200 },
  );
}
