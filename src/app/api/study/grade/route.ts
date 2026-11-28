import { NextRequest, NextResponse } from "next/server";
import { MAX_ATTEMPT_PAYLOAD_BYTES } from "@/lib/ielts-types";
import { gradeStudySession } from "@/lib/study-service";

export const dynamic = "force-dynamic";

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
          error: "Dung lượng dữ liệu kiểm tra vượt quá giới hạn tối đa 1 MB.",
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
        error: "Không thể đọc dữ liệu kiểm tra gửi lên.",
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
        error: "Dung lượng dữ liệu kiểm tra vượt quá giới hạn tối đa 1 MB.",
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
        error: "Dữ liệu kiểm tra bị rỗng.",
        errors: [
          {
            path: "root",
            message: "Nội dung JSON gửi lên không được để trống.",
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
        error: "Dữ liệu kiểm tra sai cú pháp JSON.",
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

  const outcome = await gradeStudySession(parsedJson);
  if (!outcome.ok) {
    return NextResponse.json(
      {
        error: outcome.error,
        ...(outcome.errors ? { errors: outcome.errors } : {}),
      },
      { status: outcome.status },
    );
  }

  return NextResponse.json(outcome.result, { status: 200 });
}