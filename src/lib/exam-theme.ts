import type { HighlightColor } from "./highlight-engine";

export type ExamFontSize = "S" | "M" | "L" | "XL";
export type ExamTheme = "light" | "warm" | "dark";

export const EXAM_FONT_SIZES: readonly ExamFontSize[] = [
  "S",
  "M",
  "L",
  "XL",
] as const;

export const EXAM_THEMES: readonly ExamTheme[] = [
  "light",
  "warm",
  "dark",
] as const;

export const FONT_SIZE_CONFIG: Record<
  ExamFontSize,
  { label: string; px: number; lineHeight: number }
> = {
  S: { label: "Nhỏ (15px)", px: 15, lineHeight: 1.72 },
  M: { label: "Vừa (17px)", px: 17, lineHeight: 1.76 },
  L: { label: "Lớn (19px)", px: 19, lineHeight: 1.8 },
  XL: { label: "Rất lớn (21px)", px: 21, lineHeight: 1.82 },
};

export interface ExamThemeTokens {
  id: ExamTheme;
  label: string;
  shortLabel: string;
  colorScheme: "light" | "dark";
  shellBg: string;
  surfaceBg: string;
  cardBg: string;
  mutedBg: string;
  border: string;
  ink: string;
  inkMuted: string;
  accent: string;
  accentInk: string;
  accentSoftBg: string;
  accentSoftBorder: string;
  flagBg: string;
  flagBorder: string;
  flagInk: string;
  popoverBg: string;
  popoverBorder: string;
  highlights: Record<
    HighlightColor,
    { bg: string; ink: string; swatch: string }
  >;
}

export const EXAM_THEME_CONFIG: Record<ExamTheme, ExamThemeTokens> = {
  light: {
    id: "light",
    label: "Sáng tiêu chuẩn",
    shortLabel: "Sáng",
    colorScheme: "light",
    shellBg: "#F4F3EE",
    surfaceBg: "#FCFBF8",
    cardBg: "#FFFFFF",
    mutedBg: "#F1EFE8",
    border: "#E4E2DC",
    ink: "#1A2230",
    inkMuted: "#4B5565",
    accent: "#0F5C5C",
    accentInk: "#FFFFFF",
    accentSoftBg: "#ECF4F3",
    accentSoftBorder: "#B8D8D6",
    flagBg: "#FEF6E6",
    flagBorder: "#D97706",
    flagInk: "#9A5B0B",
    popoverBg: "#FFFFFF",
    popoverBorder: "#D5D1C7",
    highlights: {
      yellow: { bg: "#FEF08A", ink: "#1A2230", swatch: "#FACC15" },
      mint: { bg: "#CCFBF1", ink: "#134E4A", swatch: "#2DD4BF" },
      rose: { bg: "#FFE4E6", ink: "#881337", swatch: "#FB7185" },
    },
  },
  warm: {
    id: "warm",
    label: "Kem ấm dịu mắt",
    shortLabel: "Kem",
    colorScheme: "light",
    shellBg: "#EDE4D0",
    surfaceBg: "#F6EFE0",
    cardBg: "#FAF4E6",
    mutedBg: "#EFE6D2",
    border: "#DDD2BA",
    ink: "#2B241B",
    inkMuted: "#5E5242",
    accent: "#0F5C5C",
    accentInk: "#FFFFFF",
    accentSoftBg: "#E6EFEA",
    accentSoftBorder: "#ADC9C3",
    flagBg: "#FDEFC8",
    flagBorder: "#C26D0A",
    flagInk: "#7C4305",
    popoverBg: "#FAF4E6",
    popoverBorder: "#CDBE9E",
    highlights: {
      yellow: { bg: "#FEF08A", ink: "#1A2230", swatch: "#FACC15" },
      mint: { bg: "#CCFBF1", ink: "#134E4A", swatch: "#2DD4BF" },
      rose: { bg: "#FFE4E6", ink: "#881337", swatch: "#FB7185" },
    },
  },
  dark: {
    id: "dark",
    label: "Tối tương phản dịu",
    shortLabel: "Tối",
    colorScheme: "dark",
    shellBg: "#0F141B",
    surfaceBg: "#161B22",
    cardBg: "#1C232D",
    mutedBg: "#242C38",
    border: "#303846",
    ink: "#E6EDF3",
    inkMuted: "#9FB0C3",
    accent: "#146660",
    accentInk: "#FFFFFF",
    accentSoftBg: "#173035",
    accentSoftBorder: "#2D5F62",
    flagBg: "#332510",
    flagBorder: "#F59E0B",
    flagInk: "#FCD34D",
    popoverBg: "#1C232D",
    popoverBorder: "#3D4756",
    highlights: {
      yellow: { bg: "#6B5300", ink: "#FEF9C3", swatch: "#D9A404" },
      mint: { bg: "#134E4A", ink: "#CCFBF1", swatch: "#2DD4BF" },
      rose: { bg: "#701A34", ink: "#FFE4E6", swatch: "#F43F5E" },
    },
  },
};

export function isValidExamFontSize(value: unknown): value is ExamFontSize {
  return (
    typeof value === "string" &&
    (EXAM_FONT_SIZES as readonly string[]).includes(value)
  );
}

export function isValidExamTheme(value: unknown): value is ExamTheme {
  return (
    typeof value === "string" &&
    (EXAM_THEMES as readonly string[]).includes(value)
  );
}