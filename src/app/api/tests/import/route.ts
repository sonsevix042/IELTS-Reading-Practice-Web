import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { MAX_IMPORT_BYTES } from "@/lib/ielts-types";
import { validateTestImportPayload } from "@/lib/test-import-validator";
import {
  checkSlugAvailability,
  createImportedTest,
} from "@/lib/test-service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const dryRun = request.nextUrl.searchParams.get("dryRun") === "true";

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_IMPORT_BYTES) {
      return NextResponse.json(
        {
          error: "Dung lượng tệp JSON vượt quá giới hạn tối đa 2 MB.",
          details: [
            {
              path: "file",
              message:
                "Kích thước dữ liệu vượt quá 2 MB (2,097,152 bytes). Vui lòng giảm dung lượng tệp.",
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
        error: "Không thể đọc dữ liệu gửi lên.",
        details: [
          {
            path: "root",
            message: "Nội dung yêu cầu không hợp lệ.",
          },
        ],
      },
      { status: 400 },
    );
  }

  if (rawBytes.byteLength > MAX_IMPORT_BYTES) {
    return NextResponse.json(
      {
        error: "Dung lượng tệp JSON vượt quá giới hạn tối đa 2 MB.",
        details: [
          {
            path: "file",
            message:
              "Kích thước dữ liệu vượt quá 2 MB (2,097,152 bytes). Vui lòng giảm dung lượng tệp.",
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
        error: "Nội dung yêu cầu trống, vui lòng cung cấp tệp JSON đề thi.",
        details: [
          {
            path: "root",
            message: "Nội dung JSON không được để trống.",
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
        error: "Tệp JSON sai cú pháp.",
        details: [
          {
            path: "root",
            message:
              "Không thể phân tích cú pháp JSON. Vui lòng kiểm tra dấu ngoặc, dấu phẩy hoặc chuỗi ký tự.",
          },
        ],
      },
      { status: 400 },
    );
  }

  const validation = validateTestImportPayload(parsedJson);
  if (!validation.ok) {
    return NextResponse.json(
      {
        error: "Dữ liệu đề thi JSON chưa đạt quy chuẩn kiểm duyệt.",
        details: validation.errors,
      },
      { status: 400 },
    );
  }

  const availability = await checkSlugAvailability(validation.data.slug);

  if (dryRun) {
    return NextResponse.json(
      {
        ok: true,
        dryRun: true,
        preview: {
          ...validation.preview,
          slugConflict: availability.slugConflict,
          ...(availability.suggestedSlug
            ? { suggestedSlug: availability.suggestedSlug }
            : {}),
        },
      },
      { status: 200 },
    );
  }

  if (availability.slugConflict) {
    return NextResponse.json(
      {
        error: `Mã định danh (slug) "${validation.data.slug}" đã tồn tại trong kho đề.`,
        slugConflict: true,
        suggestedSlug: availability.suggestedSlug,
        details: [
          {
            path: "slug",
            message: `Mã định danh "${validation.data.slug}" đã tồn tại. Gợi ý khả dụng: "${availability.suggestedSlug}".`,
          },
        ],
      },
      { status: 409 },
    );
  }

  try {
    const created = await createImportedTest(validation.data, {
      isSeeded: false,
    });
    return NextResponse.json(
      {
        ok: true,
        test: created,
        preview: validation.preview,
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const retryAvail = await checkSlugAvailability(validation.data.slug);
      return NextResponse.json(
        {
          error: `Mã định danh (slug) "${validation.data.slug}" đã tồn tại trong kho đề.`,
          slugConflict: true,
          suggestedSlug: retryAvail.suggestedSlug,
          details: [
            {
              path: "slug",
              message: `Mã định danh "${validation.data.slug}" đã tồn tại.`,
            },
          ],
        },
        { status: 409 },
      );
    }
    throw error;
  }
}
