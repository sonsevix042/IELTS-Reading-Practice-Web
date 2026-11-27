import { NextResponse } from "next/server";
import { getAttemptResultById } from "@/lib/attempt-service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  const { attemptId } = await context.params;
  const result = await getAttemptResultById(attemptId);

  if (!result) {
    return NextResponse.json(
      { error: `Không tìm thấy kết quả lượt làm bài "${attemptId}".` },
      { status: 404 },
    );
  }

  return NextResponse.json({ result }, { status: 200 });
}
