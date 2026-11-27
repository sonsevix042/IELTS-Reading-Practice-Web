import { NextRequest, NextResponse } from "next/server";
import {
  createAndGradeAttempt,
  listHistoryAttemptsFromDb,
  parseListAttemptsSearchParams,
} from "@/lib/attempt-service";
import { MAX_ATTEMPT_PAYLOAD_BYTES } from "@/lib/ielts-types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const parsed = parseListAttemptsSearchParams(request.nextUrl.searchParams);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        error: "Tham số truy vấn lịch sử không hợp lệ.",
        details: parsed.errors,
      },
      { status: 400 },
    );
  }

  const data = await listHistoryAttemptsFromDb(parsed.query);
  return NextResponse.json(data, { status: 200 });
}

export async function POST(request: NextRequest) {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (
      Number.isFinite(declaredLength) &&
      declaredLength > MAX_ATTEMPT_PAYLOAD_BYTES
    ) {
      return NextResponse.json(
        {
          error: "Dung lượng dữ liệu nộp bài vượt quá giới hạn tối đa 1 MB.",
          errors: [
            {
              path: "root",
              message: "Kích thước payload vượt quá 1 MB (1,048,576 bytes).",
            },
          ],
        },
        { status: 413 },
      );
    }
  }

  let rawBytes: ArrayBuffer;
  try {
    rawBytes = await request.arrayBuffer();
  } catch {
    return NextResponse.json(
      {
        error: "Không thể đọc dữ liệu nộp bài gửi lên.",
        errors: [
          {
            path: "root",
            message: "Nội dung yêu cầu không hợp lệ.",
          },
        ],
      },
      { status: 400 },
    );
  }

  if (rawBytes.byteLength > MAX_ATTEMPT_PAYLOAD_BYTES) {
    return NextResponse.json(
      {
        error: "Dung lượng dữ liệu nộp bài vượt quá giới hạn tối đa 1 MB.",
        errors: [
          {
            path: "root",
            message: "Kích thước payload vượt quá 1 MB (1,048,576 bytes).",
          },
        ],
      },
      { status: 413 },
    );
  }

  const rawText = new TextDecoder("utf-8", { fatal: false }).decode(rawBytes);
  if (!rawText.trim()) {
    return NextResponse.json(
      {
        error: "Dữ liệu nộp bài bị rỗng.",
        errors: [
          {
            path: "root",
            message: "Nội dung JSON nộp bài không được để trống.",
          },
        ],
      },
      { status: 400 },
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      {
        error: "Dữ liệu nộp bài sai cú pháp JSON.",
        errors: [
          {
            path: "root",
            message: "Không thể phân tích cú pháp JSON gửi lên.",
          },
        ],
      },
      { status: 400 },
    );
  }

  const outcome = await createAndGradeAttempt(parsedJson);
  if (!outcome.ok) {
    return NextResponse.json(
      {
        error: outcome.error,
        ...(outcome.errors ? { errors: outcome.errors } : {}),
      },
      { status: outcome.status },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      attemptId: outcome.attemptId,
      result: outcome.result,
    },
    { status: 201 },
  );
}
