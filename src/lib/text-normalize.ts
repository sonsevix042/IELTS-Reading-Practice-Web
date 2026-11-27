/**
 * Chuẩn hóa khoảng trắng, smart quotes và dấu gạch nối dùng thống nhất
 * cho kiểm định dẫn chứng (evidenceQuote) và đếm từ (wordLimit).
 */
export function normalizeWhitespaceAndQuotes(input: string): string {
  return input
    .replace(/[\r\n\t\u00A0]+/g, " ")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(input: string): number {
  const normalized = normalizeWhitespaceAndQuotes(input);
  if (!normalized) return 0;
  return normalized.split(" ").filter(Boolean).length;
}

export function slugifyTitle(title: string): string {
  const ascii = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const clipped = ascii.slice(0, 80).replace(/-+$/g, "");
  if (clipped.length >= 3) {
    return clipped;
  }
  return clipped ? `${clipped}-test` : "ielts-reading-test";
}