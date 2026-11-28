export interface ParagraphSelectionSlice {
  paragraphIndex: number;
  startOffset: number;
  endOffset: number;
}

export interface PopoverCoordinates {
  left: number;
  top: number;
  placement: "above" | "below";
}

function isSkippedSelectionElement(node: Node): boolean {
  return (
    node.nodeType === Node.ELEMENT_NODE &&
    (node as Element).getAttribute("data-skip-selection-offset") === "true"
  );
}

function getNodeTextLength(node: Node): number {
  if (isSkippedSelectionElement(node)) {
    return 0;
  }
  if (node.nodeType === Node.TEXT_NODE) {
    return (node as Text).data.length;
  }
  let total = 0;
  for (let i = 0; i < node.childNodes.length; i += 1) {
    total += getNodeTextLength(node.childNodes[i]);
  }
  return total;
}

function countCharsBeforeBoundary(
  node: Node,
  targetNode: Node,
  targetOffset: number,
): { count: number; found: boolean } {
  if (isSkippedSelectionElement(node)) {
    return {
      count: 0,
      found: node === targetNode || node.contains(targetNode),
    };
  }

  if (node === targetNode) {
    if (node.nodeType === Node.TEXT_NODE) {
      return {
        count: Math.min(targetOffset, (node as Text).data.length),
        found: true,
      };
    }
    let count = 0;
    const limit = Math.min(targetOffset, node.childNodes.length);
    for (let i = 0; i < limit; i += 1) {
      count += getNodeTextLength(node.childNodes[i]);
    }
    return { count, found: true };
  }

  if (node.nodeType === Node.TEXT_NODE) {
    return { count: (node as Text).data.length, found: false };
  }

  let count = 0;
  for (let i = 0; i < node.childNodes.length; i += 1) {
    const res = countCharsBeforeBoundary(
      node.childNodes[i],
      targetNode,
      targetOffset,
    );
    count += res.count;
    if (res.found) {
      return { count, found: true };
    }
  }
  return { count, found: false };
}

function compareBoundaryToElement(
  boundaryNode: Node,
  boundaryOffset: number,
  paraEl: HTMLElement,
): "before" | "inside" | "after" {
  if (paraEl.contains(boundaryNode)) {
    return "inside";
  }

  if (boundaryNode.contains(paraEl)) {
    let directChild: Node = paraEl;
    while (directChild.parentNode && directChild.parentNode !== boundaryNode) {
      directChild = directChild.parentNode;
    }
    const idx = Array.prototype.indexOf.call(
      boundaryNode.childNodes,
      directChild,
    );
    if (idx === -1) return "before";
    return boundaryOffset <= idx ? "before" : "after";
  }

  const pos = paraEl.compareDocumentPosition(boundaryNode);
  if ((pos & Node.DOCUMENT_POSITION_PRECEDING) !== 0) {
    return "before";
  }
  return "after";
}

function getNormalizedTextContent(paraEl: HTMLElement): string {
  const walker = document.createTreeWalker(paraEl, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (parent?.closest('[data-skip-selection-offset="true"]')) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let full = "";
  let current = walker.nextNode();
  while (current) {
    full += (current as Text).data;
    current = walker.nextNode();
  }
  return full;
}

export function extractPassageSelection(
  passageBodyEl: HTMLElement,
  selection: Selection | null,
): {
  slices: ParagraphSelectionSlice[];
  rect: DOMRect;
} | null {
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }

  const range = selection.getRangeAt(0);
  if (
    !passageBodyEl.contains(range.startContainer) ||
    !passageBodyEl.contains(range.endContainer)
  ) {
    return null;
  }

  const paragraphNodes = passageBodyEl.querySelectorAll<HTMLElement>(
    '[data-paragraph-text="true"]',
  );
  const slices: ParagraphSelectionSlice[] = [];

  for (const paraEl of paragraphNodes) {
    const indexAttr = paraEl.getAttribute("data-paragraph-index");
    if (indexAttr === null) continue;
    const paragraphIndex = Number(indexAttr);
    if (!Number.isInteger(paragraphIndex) || paragraphIndex < 0) continue;

    const startRel = compareBoundaryToElement(
      range.startContainer,
      range.startOffset,
      paraEl,
    );
    const endRel = compareBoundaryToElement(
      range.endContainer,
      range.endOffset,
      paraEl,
    );

    if (startRel === "after" || endRel === "before") {
      continue;
    }

    const fullText = getNormalizedTextContent(paraEl);
    if (fullText.length === 0) continue;

    const startOffset =
      startRel === "before"
        ? 0
        : countCharsBeforeBoundary(
            paraEl,
            range.startContainer,
            range.startOffset,
          ).count;

    const endOffset =
      endRel === "after"
        ? fullText.length
        : countCharsBeforeBoundary(
            paraEl,
            range.endContainer,
            range.endOffset,
          ).count;

    if (endOffset <= startOffset) continue;
    const selectedText = fullText.slice(startOffset, endOffset);
    if (selectedText.trim().length === 0) continue;

    slices.push({
      paragraphIndex,
      startOffset,
      endOffset,
    });
  }

  if (slices.length === 0) {
    return null;
  }

  let rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    const firstClientRect = range.getClientRects()[0];
    if (firstClientRect) {
      rect = firstClientRect;
    }
  }

  return { slices, rect };
}

export function computeClampedPopoverPosition(
  anchorRect: Pick<DOMRect, "left" | "top" | "right" | "bottom" | "width">,
  viewport: { width: number; height: number },
  popoverSize: { width: number; height: number } = { width: 256, height: 46 },
  topSafeMargin = 68,
): PopoverCoordinates {
  const edgePadding = 8;
  const gap = 8;

  const centeredLeft =
    anchorRect.left + anchorRect.width / 2 - popoverSize.width / 2;
  const maxLeft = Math.max(
    edgePadding,
    viewport.width - popoverSize.width - edgePadding,
  );
  const left = Math.min(Math.max(edgePadding, centeredLeft), maxLeft);

  const aboveTop = anchorRect.top - popoverSize.height - gap;
  const belowTop = anchorRect.bottom + gap;

  const fitsAbove = aboveTop >= topSafeMargin;
  const fitsBelow = belowTop + popoverSize.height <= viewport.height - edgePadding;

  let placement: "above" | "below" = "above";
  let rawTop = aboveTop;

  if (!fitsAbove && fitsBelow) {
    placement = "below";
    rawTop = belowTop;
  } else if (!fitsAbove && !fitsBelow) {
    placement = anchorRect.top < viewport.height / 2 ? "below" : "above";
    rawTop = placement === "below" ? belowTop : aboveTop;
  }

  const maxTop = Math.max(
    edgePadding,
    viewport.height - popoverSize.height - edgePadding,
  );
  const top = Math.min(Math.max(edgePadding, rawTop), maxTop);

  return { left, top, placement };
}