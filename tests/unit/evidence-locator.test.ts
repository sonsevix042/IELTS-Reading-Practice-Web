import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildEvidenceOverlaySegments,
  locateAllEvidenceInPassage,
  locateEvidenceInParagraph,
  normalizeWithIndexMap,
  toLengthPreservingLowercase,
} from "@/lib/evidence-locator";
import { EXAM_THEME_CONFIG, EXAM_THEMES } from "@/lib/exam-theme";
import type { TextHighlight } from "@/lib/highlight-engine";

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("Sprint 5 Evidence Locator & Overlay Engine (TC-01)", () => {
  it("TC-01(a): maps normalized evidenceQuote back to exact UTF-16 offsets in original paragraph content", () => {
    const rawParagraph =
      "  Early surveys\u00A0revealed   that \u201Cgrey\u00A0infrastructure\u201D\u2014such as\n\tconcrete\u2019s sealed\tdrains\u2014failed during storms.  ";
    const quote =
      'that "grey infrastructure"-such as concrete\'s sealed drains-failed';

    const hit = locateEvidenceInParagraph(rawParagraph, quote);
    expect(hit).not.toBeNull();
    expect(rawParagraph.slice(hit!.startOffset, hit!.endOffset)).toBe(
      "that \u201Cgrey\u00A0infrastructure\u201D\u2014such as\n\tconcrete\u2019s sealed\tdrains\u2014failed",
    );

    // Case-insensitive fallback + 1-to-1 UTF-16 length preservation across \u0130 ('İ')
    const turkishPrefixParagraph =
      "Field note \u0130stanbul:  The   Coastal  Obsidian  Route  remained active.";
    const lowerQuote = "the coastal obsidian route remained active.";
    expect(toLengthPreservingLowercase("\u0130stanbul").length).toBe(
      "\u0130stanbul".length,
    );
    const { normalized, origStartByNorm } = normalizeWithIndexMap(
      turkishPrefixParagraph,
    );
    expect(origStartByNorm.length).toBe(normalized.length);

    const caseHit = locateEvidenceInParagraph(
      turkishPrefixParagraph,
      lowerQuote,
    );
    expect(caseHit).not.toBeNull();
    expect(
      turkishPrefixParagraph.slice(caseHit!.startOffset, caseHit!.endOffset),
    ).toBe("The   Coastal  Obsidian  Route  remained active.");

    // Non-matching & blank quotes return null safely
    expect(locateEvidenceInParagraph(rawParagraph, "   ")).toBeNull();
    expect(
      locateEvidenceInParagraph(rawParagraph, "completely unrelated text"),
    ).toBeNull();
  });

  it("TC-01(b): prioritizes evidenceParagraphLabel, falls back across passage, and safely handles missing quotes", () => {
    const passage = {
      passageNumber: 2,
      paragraphs: [
        {
          label: "A",
          content:
            "Shared phrase appears here first. Alpha section focuses on geology.",
        },
        {
          label: "B",
          content:
            "Shared phrase appears here second. Beta section provides direct evidence for Q15.",
        },
        {
          label: "C",
          content:
            "Gamma section describes later transformations across the region.",
        },
      ],
      questionGroups: [
        {
          questions: [
            {
              questionNumber: 14,
              evidenceQuote: "Shared phrase appears here",
              evidenceParagraphLabel: "B",
            },
            {
              questionNumber: 15,
              evidenceQuote: "Gamma section describes later transformations",
              evidenceParagraphLabel: null,
            },
            {
              questionNumber: 16,
              evidenceQuote: "Beta section provides direct evidence for Q15.",
              evidenceParagraphLabel: "Z", // mismatched label -> fallback scan finds B
            },
            {
              questionNumber: 17,
              evidenceQuote: "This quote is absent from every paragraph.",
              evidenceParagraphLabel: "C",
            },
            {
              questionNumber: 18,
              evidenceQuote: "Another missing quote with unknown label.",
              evidenceParagraphLabel: "Q",
            },
          ],
        },
      ],
    };

    const located = locateAllEvidenceInPassage(passage);
    expect(located).toHaveLength(5);

    // Q14 prioritized Paragraph B despite Paragraph A also containing the quote
    expect(located[0]).toMatchObject({
      questionNumber: 14,
      passageNumber: 2,
      paragraphIndex: 1,
      paragraphLabel: "B",
      found: true,
    });

    // Q15 found via passage scan when label is null
    expect(located[1]).toMatchObject({
      questionNumber: 15,
      paragraphIndex: 2,
      paragraphLabel: "C",
      found: true,
    });

    // Q16 found via fallback scan when label is mismatched
    expect(located[2]).toMatchObject({
      questionNumber: 16,
      paragraphIndex: 1,
      paragraphLabel: "B",
      found: true,
    });

    // Q17 not found, preserves fallback paragraphIndex for label C
    expect(located[3]).toEqual({
      questionNumber: 17,
      passageNumber: 2,
      paragraphIndex: 2,
      paragraphLabel: "C",
      startOffset: null,
      endOffset: null,
      found: false,
    });

    // Q18 not found and no valid label -> paragraphIndex null, no throw
    expect(located[4]).toEqual({
      questionNumber: 18,
      passageNumber: 2,
      paragraphIndex: null,
      paragraphLabel: "Q",
      startOffset: null,
      endOffset: null,
      found: false,
    });
  });

  it("TC-01(b-seeded): locates 100% of evidenceQuotes across all seeded JSON test files", () => {
    const testsDir = path.resolve(process.cwd(), "data", "tests");
    for (const fileName of fs.readdirSync(testsDir)) {
      if (!fileName.endsWith(".json")) continue;
      const testJson = JSON.parse(
        fs.readFileSync(path.join(testsDir, fileName), "utf8"),
      ) as {
        passages: Array<{
          passageNumber: number;
          paragraphs: Array<{ label?: string; content: string }>;
          questionGroups: Array<{
            questions: Array<{
              questionNumber: number;
              evidenceQuote: string;
              evidenceParagraphLabel?: string | null;
            }>;
          }>;
        }>;
      };

      for (const p of testJson.passages) {
        const normalizedGroups = p.questionGroups.map((g) => ({
          questions: g.questions.map((q) => ({
            questionNumber: q.questionNumber,
            evidenceQuote: q.evidenceQuote,
            evidenceParagraphLabel: q.evidenceParagraphLabel ?? null,
          })),
        }));
        const hits = locateAllEvidenceInPassage({
          passageNumber: p.passageNumber,
          paragraphs: p.paragraphs,
          questionGroups: normalizedGroups,
        });
        for (const hit of hits) {
          expect(
            hit.found,
            `${fileName} P${p.passageNumber} Q${hit.questionNumber} should locate`,
          ).toBe(true);
          expect(hit.paragraphIndex).not.toBeNull();
          expect(hit.startOffset).not.toBeNull();
          expect(hit.endOffset).not.toBeNull();
        }
      }
    }
  });

  it("TC-01(c): atomically splits overlapping personal highlights + identical/overlapping evidence spans with zero character loss", () => {
    const content =
      "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const highlights: TextHighlight[] = [
      // Cuts across start of Q1 [10, 40)
      {
        id: "hl-start",
        passageNumber: 1,
        paragraphIndex: 0,
        startOffset: 4,
        endOffset: 15,
        color: "yellow",
      },
      // Cuts across middle of Q1 and intersection with Q2 [22, 28)
      {
        id: "hl-mid",
        passageNumber: 1,
        paragraphIndex: 0,
        startOffset: 22,
        endOffset: 28,
        color: "mint",
      },
      // Cuts across end of Q2 [45, 58)
      {
        id: "hl-end",
        passageNumber: 1,
        paragraphIndex: 0,
        startOffset: 45,
        endOffset: 58,
        color: "rose",
      },
    ];

    const evidences = [
      // Q1 & Q2 share the exact same span [10, 40)
      { questionNumber: 1, startOffset: 10, endOffset: 40 },
      { questionNumber: 2, startOffset: 10, endOffset: 40 },
      // Q3 partially overlaps [25, 50)
      { questionNumber: 3, startOffset: 25, endOffset: 50 },
    ];

    const segments = buildEvidenceOverlaySegments(
      content,
      highlights,
      evidences,
      2,
    );

    // 1. Reconstructing all segment text MUST equal original content character-for-character
    expect(segments.map((s) => s.text).join("")).toBe(content);

    // 2. Each questionNumber appears at most ONCE in startingEvidenceQuestionNumbers
    const badgeCounts = new Map<number, number>();
    for (const seg of segments) {
      for (const qNum of seg.startingEvidenceQuestionNumbers) {
        badgeCounts.set(qNum, (badgeCounts.get(qNum) ?? 0) + 1);
      }
    }
    expect(badgeCounts.get(1)).toBe(1);
    expect(badgeCounts.get(2)).toBe(1);
    expect(badgeCounts.get(3)).toBe(1);

    // 3. Verify segment at intersection [25, 28) carries mint highlight AND Q1, Q2, Q3 AND isActiveEvidence=true
    const intersectionSeg = segments.find(
      (s) => s.startOffset === 25 && s.endOffset === 28,
    );
    expect(intersectionSeg).toBeDefined();
    expect(intersectionSeg?.highlight?.color).toBe("mint");
    expect(intersectionSeg?.evidenceQuestionNumbers).toEqual([1, 2, 3]);
    expect(intersectionSeg?.startingEvidenceQuestionNumbers).toEqual([3]);
    expect(intersectionSeg?.isActiveEvidence).toBe(true);

    // 4. Verify highlight enveloping full evidence works cleanly too
    const envSegments = buildEvidenceOverlaySegments(
      content,
      [
        {
          id: "hl-cover",
          passageNumber: 1,
          paragraphIndex: 0,
          startOffset: 0,
          endOffset: content.length,
          color: "yellow",
        },
      ],
      [{ questionNumber: 9, startOffset: 12, endOffset: 30 }],
      null,
    );
    expect(envSegments.map((s) => s.text).join("")).toBe(content);
    expect(envSegments).toHaveLength(3);
    expect(envSegments[1].highlight?.color).toBe("yellow");
    expect(envSegments[1].evidenceQuestionNumbers).toEqual([9]);
    expect(envSegments[1].isActiveEvidence).toBe(false);
  });

  it("TC-01(d): meets WCAG AA (>= 4.5:1) contrast for all evidence tokens and underlines over surfaceBg & personal highlights across light/warm/dark themes", () => {
    for (const themeId of EXAM_THEMES) {
      const tokens = EXAM_THEME_CONFIG[themeId];
      const ev = tokens.evidence;

      expect(
        contrastRatio(ev.ink, ev.bg),
        `${themeId} evidence ink/bg`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(ev.activeInk, ev.activeBg),
        `${themeId} evidence activeInk/activeBg`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(ev.badgeInk, ev.badgeBg),
        `${themeId} evidence badgeInk/badgeBg`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(ev.activeBadgeInk, ev.activeBadgeBg),
        `${themeId} evidence activeBadgeInk/activeBadgeBg`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(ev.border, tokens.surfaceBg),
        `${themeId} evidence border/surfaceBg`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(ev.underline, tokens.surfaceBg),
        `${themeId} evidence underline/surfaceBg`,
      ).toBeGreaterThanOrEqual(4.5);

      for (const hlColor of ["yellow", "mint", "rose"] as const) {
        const hlBg = tokens.highlights[hlColor].bg;
        expect(
          contrastRatio(ev.underline, hlBg),
          `${themeId} evidence underline over ${hlColor} highlight`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
