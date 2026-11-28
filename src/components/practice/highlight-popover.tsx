"use client";

import { Highlighter, Trash2, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type {
  ParagraphSelectionSlice,
  PopoverCoordinates,
} from "@/lib/dom-selection";
import {
  HIGHLIGHT_COLORS,
  HIGHLIGHT_COLOR_LABELS,
  type ExamThemeTokens,
  type HighlightColor,
} from "@/lib/exam-workspace";
import { cn } from "@/lib/utils";

export type HighlightPopoverState =
  | {
      mode: "create";
      slices: ParagraphSelectionSlice[];
      coords: PopoverCoordinates;
    }
  | {
      mode: "edit";
      highlightId: string;
      currentColor: HighlightColor;
      coords: PopoverCoordinates;
    };

interface HighlightPopoverProps {
  popover: HighlightPopoverState | null;
  themeTokens: ExamThemeTokens;
  onApplyNewHighlight: (color: HighlightColor) => void;
  onEditHighlightColor: (color: HighlightColor) => void;
  onDeleteSingleHighlight: () => void;
  onClose: () => void;
}

export function HighlightPopover({
  popover,
  themeTokens,
  onApplyNewHighlight,
  onEditHighlightColor,
  onDeleteSingleHighlight,
  onClose,
}: HighlightPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popover) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    const handleResize = () => {
      onClose();
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) {
        return;
      }
      if (
        target instanceof Element &&
        target.closest("[data-highlight-id]") &&
        popover.mode === "edit"
      ) {
        return;
      }
      onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [popover, onClose]);

  if (!popover) {
    return null;
  }

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Công cụ tô sáng văn bản"
      data-testid="highlight-popover"
      data-popover-mode={popover.mode}
      data-popover-placement={popover.coords.placement}
      style={{
        left: `${popover.coords.left}px`,
        top: `${popover.coords.top}px`,
        backgroundColor: themeTokens.popoverBg,
        borderColor: themeTokens.popoverBorder,
        color: themeTokens.ink,
      }}
      className="fixed z-40 flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 shadow-lg"
    >
      {popover.mode === "create" ? (
        <>
          <button
            type="button"
            data-testid="highlight-apply-yellow"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onApplyNewHighlight("yellow")}
            style={{
              backgroundColor: themeTokens.highlights.yellow.bg,
              color: themeTokens.highlights.yellow.ink,
              borderColor: themeTokens.highlights.yellow.swatch,
            }}
            className="inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer"
          >
            <Highlighter className="h-3 w-3" aria-hidden="true" />
            <span>Tô vàng</span>
          </button>
          {(["mint", "rose"] as const).map((color) => (
            <button
              key={color}
              type="button"
              data-testid={`highlight-apply-${color}`}
              aria-label={`Tô màu ${HIGHLIGHT_COLOR_LABELS[color]}`}
              title={`Tô màu ${HIGHLIGHT_COLOR_LABELS[color]}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onApplyNewHighlight(color)}
              style={{
                backgroundColor: themeTokens.highlights[color].swatch,
              }}
              className="h-6 w-6 rounded-full border border-black/15 transition-transform hover:scale-110 cursor-pointer"
            />
          ))}
        </>
      ) : (
        <>
          {HIGHLIGHT_COLORS.map((color) => {
            const isSelected = popover.currentColor === color;
            return (
              <button
                key={color}
                type="button"
                data-testid={`highlight-edit-${color}`}
                aria-label={`Đổi sang màu ${HIGHLIGHT_COLOR_LABELS[color]}`}
                title={`Đổi sang màu ${HIGHLIGHT_COLOR_LABELS[color]}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onEditHighlightColor(color)}
                style={{
                  backgroundColor: themeTokens.highlights[color].swatch,
                }}
                className={cn(
                  "h-6 w-6 rounded-full border border-black/20 transition-transform hover:scale-110 cursor-pointer",
                  isSelected && "ring-2 ring-offset-1 ring-current",
                )}
              />
            );
          })}

          <span
            style={{ backgroundColor: themeTokens.border }}
            className="mx-0.5 h-5 w-px"
            aria-hidden="true"
          />

          <button
            type="button"
            data-testid="highlight-delete-single"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onDeleteSingleHighlight}
            style={{
              color: themeTokens.id === "dark" ? "#FDA4AF" : "#991B1B",
            }}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold cursor-pointer",
              themeTokens.id === "dark"
                ? "hover:bg-[#3D1820]"
                : "hover:bg-[#FDECEC]",
            )}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xóa</span>
          </button>
        </>
      )}

      <button
        type="button"
        aria-label="Đóng công cụ tô sáng"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClose}
        style={{ color: themeTokens.inkMuted }}
        className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded-md hover:opacity-75 cursor-pointer"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}