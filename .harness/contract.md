# SPRINT CONTRACT — Sprint 5: Giải thích Chi tiết & Tính năng Tự cuộn Định vị Câu Dẫn chứng trên Bài đọc

- **Status:** APPROVED *(đã được `@evaluator` rà soát lần 2 và phê duyệt; `@generator` sẵn sàng triển khai Sprint 5 trong `src/` & `tests/`)*
- **Target Quality Bar:** `>= 8/10` trên cả 4 trục (`Product Depth`, `Functionality`, `Visual Design`, `Code Quality`)
- **Retry Budget:** Tối đa `3` vòng lặp sửa lỗi cho Sprint 5
- **File Scope (Phạm vi mã nguồn & kiểm thử Sprint 5):**
  - `src/lib/ielts-types.ts` *(bổ sung `ReviewQuestionInfoDTO`, `ReviewQuestionGroupDTO`, `ReviewPassageDTO`, `ReviewQuestionDetail` kế thừa `GradedQuestionDetail`, và mở rộng `AttemptResultDTO` gồm `passages: ReviewPassageDTO[]` + `questions: ReviewQuestionDetail[]`)*
  - `src/lib/attempt-service.ts` *(bổ sung helper `buildReviewDataForAttempt(...)` truy vấn `passages` thuộc phạm vi lượt thi kèm `paragraphs`, `questionGroups`, `prompt`, `options`, `sharedOptions`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel` cho cả `createAndGradeAttempt` và `getAttemptResultById`; ép kiểm tra `Array.isArray(...)` sau `safeJsonParse` để an toàn với `"null"`/`""` của bản ghi Sprint 4 cũ và kẹp biên offset highlight/cờ hợp lệ; tuyệt đối không chỉnh sửa `src/lib/test-service.ts` để bảo toàn 100% Zero Answer Leakage trên `/api/tests`, `/api/tests/[slug]`, `/practice/[slug]`)*
  - `src/lib/exam-theme.ts` *(bổ sung bảng màu `evidence` cho cả 3 themes `light` / `warm` / `dark`: `bg`, `ink`, `activeBg`, `activeInk`, `border`, `underline`, `badgeBg`, `badgeInk`, `activeBadgeBg`, `activeBadgeInk` đạt chuẩn WCAG AA `>= 4.5:1` cả trên `surfaceBg` lẫn trên cả 3 màu `highlights[color].bg`)*
  - `src/lib/evidence-locator.ts` *(module thuần 0 phụ thuộc Next.js/Prisma để unit-test độc lập: chuẩn hóa chuỗi kèm bảng ánh xạ chỉ số ký tự UTF-16 1-1 ngược về `paragraph.content` gốc, bảo toàn bất biến độ dài 1-1 khi lowercase fallback, định vị `[startOffset, endOffset)` ưu tiên đoạn khớp `evidenceParagraphLabel` rồi fallback quét các đoạn trong Passage của câu hỏi, xử lý an toàn trường hợp không khớp quote, và kết hợp `highlight-engine.ts` dựng các đoạn văn bản nguyên tử `buildEvidenceOverlaySegments(...)` không mất/không lặp ký tự khi highlight cá nhân chồng lấn hoặc nhiều câu hỏi trùng/giao nhau `evidenceQuote`)*
  - `src/components/studio-chrome.tsx` *(bổ sung lightweight React Context `useStudioChromeLayout()` — tuyệt đối KHÔNG dùng `useSearchParams()` trực tiếp trong `StudioChrome` để tránh lỗi `<Suspense>` lúc build route tĩnh/`_not-found` — cho phép chế độ `"Giải thích & Dẫn chứng (2 cột)"` chuyển khung ngoài sang `flex h-dvh flex-col overflow-hidden`, ẩn `<StudioFooter />` và đặt `<main id="main-content" className="flex min-h-0 flex-1 flex-col overflow-hidden outline-none">`, kèm cleanup tự reset về layout mặc định khi unmount / rời route)*
  - `src/app/result/[attemptId]/page.tsx` *(đọc `searchParams` `view` — nếu `view === "review"` truyền `initialViewMode="review"` xuống `ResultOverviewClient`, mặc định `"overview"`)*
  - `src/components/result/result-overview-client.tsx` *(giữ **duy nhất 1** thanh `role="tablist"` gồm `result-tab-overview` & `result-tab-review` ở phần đầu trang — thu gọn thành thanh bar mỏng `shrink-0` khi ở Review; đồng bộ `?view=review` qua `window.history.replaceState` khi bật Review và xóa `?view=review` khi về Tổng quan; bổ sung nút **"Xem dẫn chứng"** `overview-view-evidence-N` trong `result-answers-table` với `<td>` Mobile tách khỏi vùng badge `absolute right-3.5 top-3.5`; chỉ mount cây DOM của chế độ đang mở để bảo toàn 100% `data-testid` Sprint 4)*
  - `src/components/result/review-split-workspace.tsx`, `src/components/result/review-passage-pane.tsx`, `src/components/result/review-questions-pane.tsx` *(giao diện Interactive Split-Screen Review không render `<main>` thứ 2, nhận `min-h-0 flex-1 overflow-hidden`: Desktop `>= 1024px` dùng `react-resizable-panels` v4 `Group`/`Panel`/`Separator` 2 cột cuộn độc lập; Mobile `< 1024px` dùng tab `"Bài đọc"` / `"Câu hỏi"` bảo toàn vị trí cuộn và `0px` tràn ngang; chọn nhanh Passage 1/2/3, cỡ chữ `S/M/L/XL`, 3 themes `light`/`warm`/`dark` đồng bộ `ielts-studio-exam-prefs-v1` mà không làm mất `scrollTop`; bộ lọc `Tất cả`, `Chỉ câu sai`, `Bỏ trống`, `Gắn cờ` kèm `review-filter-empty` + nút reset về `"Tất cả"`; hiển thị giải thích tiếng Việt `explanation`, `groupAcceptedAnswers` cho `MCQ_MULTI` & diễn giải `KEY — text` từ `options`/`sharedOptions`; badge `[Câu N]` đặt làm `<button>` sibling ngoài `<mark>`; cơ chế **Tự cuộn Hai chiều (Bi-Directional Evidence Auto-Scroll)** + hiệu ứng nhấn nhá dịu ~1.5s)*
  - Các file kiểm thử:
    - `tests/unit/evidence-locator.test.ts` *(Unit tests Vitest cho `src/lib/evidence-locator.ts` và kiểm toán WCAG AA `>= 4.5:1` trên 3 themes `light`/`warm`/`dark` gồm cả `underline` trên `surfaceBg` và `highlights[color].bg`)*
    - `tests/integration/db-seed-and-api.test.ts` *(bổ sung kiểm thử `GET /api/attempts/[attemptId]` & `POST /api/attempts` trả đủ `passages`, `highlights`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel` đúng phạm vi Full Test vs `?passage=2` vs Single Passage, giả lập bản ghi `Attempt` cũ format Sprint 4 vẫn hồi phục đầy đủ từ DB không `TypeError`, và tái khẳng định Zero Answer Leakage trên `/api/tests` & `/api/tests/[slug]`)*
    - `tests/e2e/helpers/test-db.ts` *(rút helper `clearTestDbAttempts()` dùng chung cho E2E tests; cập nhật `sprint2.spec.ts`, `sprint3.spec.ts`, `sprint4.spec.ts` import helper dùng chung này mà không thay đổi logic/assertions, giữ nguyên 100% `tests/e2e/sprint1.spec.ts`)*
    - `tests/e2e/sprint5.spec.ts` *(E2E Playwright toàn diện trên `1440x900` & `390x844`)*

---

## 1. Ranh giới Phạm vi & Bảo toàn Tính tương thích

### A. Trong Phạm vi Sprint 5 (`In Scope`)
1. **Bổ sung dữ liệu Review sau nộp bài (CHỈ trên `/result/[attemptId]` và `GET /api/attempts/[attemptId]`):**
   - Bổ sung `visiblePassages` (đúng 1 Passage với Single Passage / `?passage=N`, hoặc đủ 3 Passages với Full Test), `highlights` thí sinh đã tô khi thi (`Attempt.highlightsJson`), và `prompt`, `instruction`, `options`, `sharedOptions`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel` của từng câu hỏi thuộc lượt thi.
   - **Bảo toàn tuyệt đối Zero Answer Leakage:** Không chỉnh sửa `src/lib/test-service.ts`, `GET /api/tests`, `GET /api/tests/[slug]` hay SSR `/practice/[slug]`. Khi chưa nộp bài, thí sinh tuyệt đối không thể dò thấy đáp án, giải thích hay dẫn chứng.
2. **Thuật toán Thuần Định vị & Chồng lớp Dẫn chứng (`src/lib/evidence-locator.ts`):**
   - Ánh xạ chuỗi `evidenceQuote` bằng chuẩn hóa khoảng trắng/smart quotes/dashes kèm bảng map chỉ số UTF-16 1-1 về chuỗi gốc `paragraph.content` để lấy chính xác `[startOffset, endOffset)` (giữ bất biến độ dài 1-1 cả khi lowercase fallback).
   - Ưu tiên định vị trong đoạn khớp `evidenceParagraphLabel`; nếu thiếu nhãn hoặc không khớp tại đoạn nhãn thì quét các đoạn còn lại trong Passage; nếu không khớp ở đâu vẫn trả fallback an toàn (`found: false`) không gây lỗi runtime.
   - Chồng lớp sạch giữa `TextHighlight` cá nhân (`yellow`/`mint`/`rose`) và lớp `Evidence` (xanh lam học thuật + viền/gạch chân + nhãn `[Câu N]` là `<button>` sibling không lồng trong `<mark>`), xử lý trọn vẹn cả trường hợp highlight cá nhân cắt đầu/giữa/cuối/bao trùm câu dẫn chứng lẫn trường hợp 2 câu hỏi chia sẻ hoặc giao cắt một phần `evidenceQuote` (tuyệt đối không mất hoặc lặp ký tự gốc).
3. **Giao diện Interactive Split-Screen Review ngay trên `/result/[attemptId]`:**
   - Khóa khung nhìn `100dvh` gọn gàng qua `StudioChrome` layout context (chỉ 1 `<main>` toàn trang, ẩn footer & khóa cuộn ngoài khi ở chế độ 2 cột; trả nguyên hiện trạng khi quay về Tổng quan hoặc đổi route).
   - Tích hợp mượt với Tổng quan Điểm số Sprint 4 qua thanh chuyển chế độ **"Tổng quan Điểm số"** <-> **"Giải thích & Dẫn chứng (2 cột)"** (duy nhất 1 tablist ở đầu trang + đồng bộ `?view=review` để F5 giữ nguyên chế độ Review), đồng thời nút **"Xem dẫn chứng"** ở cả bảng Tổng quan lẫn trong cột phải Review 2 cột đều mở chế độ 2 cột và định vị đúng câu đó.
   - Desktop (`>= 1024px`, `1440x900`): `react-resizable-panels` v4 (`Group`/`Panel`/`Separator`) 2 cột cuộn độc lập (`minSize="28%"`, `maxSize="72%"`).
   - Mobile (`< 1024px`, `390x844`): thanh tab `"Bài đọc"` / `"Câu hỏi"` bảo toàn vị trí cuộn, `0px` tràn ngang (`scrollWidth <= clientWidth`).
   - Hỗ trợ chọn nhanh Passage (`Passage 1 / 2 / 3` với Full Test), cỡ chữ (`S/M/L/XL`) và 3 themes (`light`/`warm`/`dark`) đạt WCAG AA.
4. **Cơ chế Tự cuộn Hai chiều (Bi-Directional Evidence Auto-Scroll):**
   - **Chiều thuận:** Bấm **"Xem dẫn chứng"** ở Câu `N` -> mở chế độ 2 cột (nếu đang ở Tổng quan), gọi `flushCurrentScrollPositions()`, tự động chuyển đúng Passage chứa Câu `N`, tự động chuyển sang tab `"Bài đọc"` nếu đang ở Mobile, đợi DOM render xong rồi cuộn mượt cột Bài đọc đưa vùng dẫn chứng `[Câu N]` vào giữa tầm nhìn và nhấn nhá dịu (~1.5s).
   - **Chiều ngược:** Trên cột Bài đọc, bấm vào nút `[Câu N]` (`evidence-badge-N`) hoặc click vùng dẫn chứng `<mark>` (khi không đang bôi đen text) -> gọi `flushCurrentScrollPositions()`, tự động chuyển về tab `"Câu hỏi"` nếu đang ở Mobile, tự động đưa bộ lọc về `"Tất cả"` nếu Câu `N` đang bị ẩn bởi bộ lọc (VD đang lọc `"Chỉ câu sai"` mà bấm dẫn chứng của câu Đúng), rồi cuộn mượt cột phải tới `#review-question-N` và nhấn nhá dịu (~1.5s).
5. **Tối ưu E2E Test Infrastructure:**
   - Rút helper `clearTestDbAttempts()` dùng chung tại `tests/e2e/helpers/test-db.ts` cho `sprint2.spec.ts`, `sprint3.spec.ts`, `sprint4.spec.ts`, `sprint5.spec.ts` (giữ nguyên 100% `sprint1.spec.ts`).

### B. Ngoài Phạm vi Sprint 5 (`Out of Scope` — dành cho Sprint 6)
- Trang Lịch sử làm bài `/history` liệt kê toàn bộ các lần nộp bài quá khứ.
- Biểu đồ/chỉ số xu hướng Band Score theo thời gian và bảng tổng hợp độ chính xác tích lũy qua nhiều lượt thi.
- Bổ sung hay thay đổi UI huy hiệu hoàn thành/best score trên thẻ Kho đề `/` ngoài hành vi đã có từ Sprint 1.

---

## 2. Đặc tả Kỹ thuật & Trải nghiệm Sản phẩm (What gets built)

### A. Mở rộng DTOs & Service (`src/lib/ielts-types.ts` & `src/lib/attempt-service.ts`)

1. **Kiểu dữ liệu mới trong `src/lib/ielts-types.ts`:**
   - `ReviewQuestionInfoDTO`: `{ id: string; questionNumber: number; prompt: string; options: OptionItem[] | null; acceptedAnswers: string[]; explanation: string; evidenceQuote: string; evidenceParagraphLabel: string | null }`
   - `ReviewQuestionGroupDTO`: `{ id: string; orderIndex: number; questionType: QuestionTypeValue; startQuestion: number; endQuestion: number; instruction: string; wordLimit: number | null; wordLimitLabel: string | null; sharedOptions: OptionItem[] | null; groupBody: GroupBody | null; multiSelectCount: number | null; questions: ReviewQuestionInfoDTO[] }`
   - `ReviewPassageDTO`: `{ id: string; passageNumber: number; title: string; subtitle: string | null; paragraphs: PassageParagraph[]; questionGroups: ReviewQuestionGroupDTO[] }`
   - `ReviewQuestionDetail extends GradedQuestionDetail`: bổ sung `{ prompt: string; instruction: string; options: OptionItem[] | null; sharedOptions: OptionItem[] | null; explanation: string; evidenceQuote: string; evidenceParagraphLabel: string | null }`
   - `AttemptResultDTO`: cập nhật `questions: ReviewQuestionDetail[]` và bổ sung `passages: ReviewPassageDTO[]`.
   - Lưu ý: Giữ nguyên `GradedQuestionDetail` và `GradedAttemptResult` trong `src/lib/grader.ts` để toàn bộ unit tests `tests/unit/grader.test.ts` của Sprint 4 giữ nguyên tính thuần khiết và không bị phá vỡ.

2. **Xây dựng dữ liệu Review phía Server (`src/lib/attempt-service.ts`):**
   - Trong `createAndGradeAttempt` (trên `visibleDbPassages` đã truy vấn sẵn) và `getAttemptResultById` (include thêm `test.passages` theo `orderBy: { passageNumber: "asc" }` kèm `questionGroups` + `questions`):
     - Nếu `record.passageNumber !== null`, lọc `visibleDbPassages` chỉ giữ đúng 1 Passage có `passageNumber === record.passageNumber` (tránh lộ nội dung Passage 1 hoặc Passage 3 khi thí sinh chỉ luyện riêng `?passage=2`).
     - Sau `safeJsonParse(...)` cho `record.flaggedJson`, `record.highlightsJson`, `record.gradedDetailsJson`: **bắt buộc kiểm tra `Array.isArray(...)` và từng phần tử hợp lệ** trước khi xử lý (tránh `JSON.parse("null")` trả `null` gây `TypeError` với các bản ghi `Attempt` cũ hoặc dữ liệu khuyết).
     - Dùng helper chung `buildReviewDataForAttempt(visibleDbPassages, gradedQuestions, rawHighlights)` để:
       1. Dựng `passages: ReviewPassageDTO[]` từ `visibleDbPassages`.
       2. Làm giàu từng phần tử `GradedQuestionDetail` trong `snapshot.questions` thành `ReviewQuestionDetail` bằng cách tra cứu `questionNumber` trong `visibleDbPassages` (đảm bảo bản ghi `Attempt` cũ format Sprint 4 chưa có `explanation`/`evidenceQuote`/`prompt` trong `gradedDetailsJson` vẫn đọc đầy đủ từ DB).
       3. Lọc & kẹp biên `highlights`: chỉ giữ các highlight thuộc `visibleDbPassages`, `0 <= paragraphIndex < paragraphs.length`, `startOffset >= 0`, `endOffset <= paragraphs[paragraphIndex].content.length`, và `startOffset < endOffset`.
   - Cả `POST /api/attempts` (khi `201`), `GET /api/attempts/[attemptId]` (khi `200`), và SSR `/result/[attemptId]` đều trả về `AttemptResultDTO` đồng nhất.

---

### B. Thuật toán Thuần Định vị & Chồng lớp Dẫn chứng (`src/lib/evidence-locator.ts`)

1. **Chuẩn hóa kèm Bảng Ánh xạ Chỉ số UTF-16 1-1 (`normalizeWithIndexMap(content: string)`):**
   - Dựng chuỗi chuẩn hóa tương đương quy tắc `normalizeWhitespaceAndQuotes(content)` trên từng ký tự UTF-16 (`0 <= i < content.length`):
     - Gom các ký tự khoảng trắng (`/\s/` hoặc `\u00A0`) liên tiếp thành 1 dấu cách `" "` (bỏ khoảng trắng đầu và cuối chuỗi).
     - Quy đổi smart double quotes (`\u201C\u201D\u201E\u201F`) -> `'"'`; smart single quotes/apostrophes (`\u2018\u2019\u201A\u201B`) -> `"'"`; en/em-dash (`\u2013\u2014`) -> `"-"`.
     - Với mỗi ký tự tại vị trí `normIdx` trong chuỗi chuẩn hóa, lưu song song hai mảng `origStartByNorm[normIdx]` và `origEndByNorm[normIdx]` trỏ về chỉ số UTF-16 gốc trong `content`.
   - Khi tìm `normQuote = normalizeWhitespaceAndQuotes(evidenceQuote)`:
     - Nếu `normQuote.length === 0`, trả về `null`.
     - Tìm `matchIdx = normContent.indexOf(normQuote)`. Nếu `-1`, tạo bản lowercase **bảo toàn bất biến độ dài 1-1 từng ký tự** (`Array.from` / loop trên từng ký tự `normContent[k]`: chỉ dùng `ch.toLowerCase()` khi `ch.toLowerCase().length === 1`, ngược lại giữ nguyên `ch` — tránh lệch chỉ số với ký tự đặc biệt như `\u0130` `'İ'`) cho cả `normContent` và `normQuote` rồi tìm `indexOf`.
     - Khi khớp `[matchIdx, matchIdx + normQuote.length - 1]`, trả về `{ startOffset: origStartByNorm[matchIdx], endOffset: origEndByNorm[matchIdx + normQuote.length - 1] }`.
     - Bảo đảm bất biến: `content.slice(startOffset, endOffset)` luôn là chuỗi con nguyên bản trong `paragraph.content` (không mất dấu ngoặc kép cong, em-dash hay khoảng trắng gốc) và dùng chung hệ tọa độ UTF-16 với `TextHighlight` (`src/lib/dom-selection.ts`).

2. **Định vị Câu Dẫn chứng trong Passage (`locateQuestionEvidenceInPassage` & `locateAllEvidenceInPassage`):**
   - Đầu vào mỗi câu hỏi: `{ questionNumber, evidenceQuote, evidenceParagraphLabel }`.
   - Quy tắc ưu tiên đoạn:
     1. Nếu `evidenceParagraphLabel` khác rỗng: tìm đoạn có `(p.label ?? "").trim().toUpperCase() === evidenceParagraphLabel.trim().toUpperCase()`. Thử `locateEvidenceInParagraph(para.content, evidenceQuote)` trong đoạn đó trước.
     2. Nếu không có `evidenceParagraphLabel` hoặc đoạn khớp nhãn không tìm thấy quote: quét lần lượt các đoạn `0 .. paragraphs.length - 1` của Passage đó để tìm đoạn đầu tiên khớp `evidenceQuote`.
     3. Nếu vẫn không tìm thấy: trả về `{ questionNumber, passageNumber, paragraphIndex: fallbackParaIdxByLabel ?? null, paragraphLabel: evidenceParagraphLabel, startOffset: null, endOffset: null, found: false }`.

3. **Chồng lớp Nguyên tử Highlight Cá nhân + Nhiều Câu Dẫn chứng (`buildEvidenceOverlaySegments`):**
   - Đầu vào cho một đoạn văn `content`:
     - `paragraphHighlights: TextHighlight[]` (được chuẩn hóa/cắt phạm vi `[0, content.length]`, lọc trùng lặp/rỗng theo `highlight-engine.ts`).
     - `paragraphEvidences: Array<{ questionNumber: number; startOffset: number; endOffset: number }>` (đã kẹp `[0, content.length]`, `startOffset < endOffset`).
     - `activeQuestionNumber: number | null`.
   - Thuật toán chia đoạn nguyên tử:
     1. Thu thập toàn bộ điểm biên `{ 0, content.length, ...highlight.start/end, ...evidence.start/end }` vào `Set<number>`, sắp xếp tăng dần.
     2. Với mỗi khoảng `[a, b)` (`a < b`), tạo 1 `EvidenceOverlaySegment`:
        - `startOffset: a`, `endOffset: b`, `text: content.slice(a, b)`
        - `highlight`: `TextHighlight | null` phủ lên `[a, b)`
        - `evidenceQuestionNumbers`: mảng số câu hỏi có dẫn chứng phủ `[a, b)` (sắp xếp tăng dần)
        - `startingEvidenceQuestionNumbers`: mảng số câu hỏi có `evidence.startOffset === a` (sắp xếp tăng dần)
        - `isActiveEvidence`: `activeQuestionNumber !== null && evidenceQuestionNumbers.includes(activeQuestionNumber)`
   - Các bất biến bắt buộc:
     - `segments.map((s) => s.text).join("") === content` trong **mọi** tình huống (không giao cắt, highlight cắt đầu/giữa/cuối quote, highlight bao trùm quote, quote bao trùm highlight, 2 câu hỏi trùng y hệt `evidenceQuote`, 2 câu hỏi giao cắt một phần `evidenceQuote`).
     - Mỗi `questionNumber` được định vị trong Passage xuất hiện trong `startingEvidenceQuestionNumbers` **tối đa 1 lần** -> đảm bảo `data-testid="evidence-badge-N"` luôn là duy nhất trong DOM!
     - **HTML hợp lệ (không lồng `<button>` trong `<button>` hay `<mark>`):** Mỗi nút badge `[Câu N]` (`<button type="button" data-testid="evidence-badge-N" data-evidence-badge={N} aria-label="Xem giải thích Câu N">`) render làm phần tử **sibling** ngay trước đoạn text mở đầu của dẫn chứng; mọi đoạn text của đoạn văn (plain, highlight-only, evidence-only, overlap) gắn `data-passage-segment="true"` để tách biệt hoàn toàn văn bản gốc với các nhãn `[Câu N]`.

---

### C. Bảng màu Dẫn chứng & Chuẩn Tương phản WCAG AA (`src/lib/exam-theme.ts`)

- Mở rộng `ExamThemeTokens` với nhóm `evidence`:
  ```ts
  evidence: {
    bg: string;
    ink: string;
    activeBg: string;
    activeInk: string;
    border: string;
    underline: string;
    badgeBg: string;
    badgeInk: string;
    activeBadgeBg: string;
    activeBadgeInk: string;
  };
  ```
- Hệ màu **Xanh lam học thuật (Academic Blue)** tách biệt hoàn toàn với Highlight cá nhân (`yellow`, `mint`, `rose`) và đạt WCAG AA (`>= 4.5:1`) trên cả `surfaceBg` lẫn trên cả 3 màu `highlights[color].bg`:
  - `light` (`surfaceBg: "#FCFBF8"`) & `warm` (`surfaceBg: "#F6EFE0"`):
    - `bg: "#DBEAFE"`, `ink: "#1E3A8A"`, `activeBg: "#BFDBFE"`, `activeInk: "#172554"`, `border: "#2563EB"`, `underline: "#1D4ED8"`, `badgeBg: "#1D4ED8"`, `badgeInk: "#FFFFFF"`, `activeBadgeBg: "#1E3A8A"`, `activeBadgeInk: "#FFFFFF"`.
  - `dark` (`surfaceBg: "#161B22"`):
    - `bg: "#172554"`, `ink: "#DBEAFE"`, `activeBg: "#1E3A8A"`, `activeInk: "#EFF6FF"`, `border: "#60A5FA"`, `underline: "#BFDBFE"`, `badgeBg: "#1D4ED8"`, `badgeInk: "#FFFFFF"`, `activeBadgeBg: "#2563EB"`, `activeBadgeInk: "#FFFFFF"`.
- **Quy tắc hiển thị khi Highlight cá nhân chồng lấn lên Dẫn chứng:**
  - Nếu đoạn vừa có `highlight` cá nhân (`yellow`/`mint`/`rose`) vừa thuộc `evidenceQuestionNumbers`:
    - Giữ nguyên nền & màu chữ của `themeTokens.highlights[highlight.color]` (`data-highlight-id` + `data-highlight-color`) để thí sinh thấy đúng vùng mình đã tô khi làm bài.
    - Đồng thời phủ chỉ dấu lớp Dẫn chứng bằng đường viền chân/gạch chân (`borderBottom: 2px solid themeTokens.evidence.underline`, tăng độ dày/viền nổi khi `isActiveEvidence` hoặc đang flash ~1.5s) và nút pill `[Câu N]` (`evidence-badge-N`) đặt tách biệt làm sibling ngay trước đoạn mở đầu dẫn chứng.

---

### D. Kiến trúc `100dvh`, Giao diện Interactive Split-Screen Review & Tự cuộn Hai chiều (`src/components/studio-chrome.tsx`, `src/app/result/[attemptId]/page.tsx`, `src/components/result/*`)

1. **Khóa khung nhìn `100dvh` qua `StudioChrome` Context (`src/components/studio-chrome.tsx`):**
   - Tạo `StudioChromeLayoutContext` nhẹ cung cấp `{ fullViewportMode, setFullViewportMode }` (**tuyệt đối không dùng `useSearchParams()`** trong `StudioChrome` để không vi phạm ranh giới `<Suspense>` của Next.js khi build static/404).
   - Khi `fullViewportMode === false` (mặc định ở Kho đề `/`, Nạp đề `/import`, và tab `"Tổng quan Điểm số"`): giữ nguyên `<StudioHeader />` + `<main id="main-content" tabIndex={-1} className="flex-1 outline-none">{children}</main>` + `<StudioFooter />`.
   - Khi `fullViewportMode === true` (bật ở tab `"Giải thích & Dẫn chứng (2 cột)"` trên `/result/[attemptId]`):
     - Khung bao ngoài chuyển thành `flex h-dvh flex-col overflow-hidden`.
     - Ẩn `<StudioFooter />`.
     - Đặt `<main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col overflow-hidden outline-none">`.
   - `ResultOverviewClient` kích hoạt `setFullViewportMode(viewMode === "review")` và có `useEffect(() => () => setFullViewportMode(false), [setFullViewportMode])` để luôn dọn sạch về mặc định khi unmount hoặc bấm link chuyển sang `/`, `/import`, `/practice/...`.
   - `ReviewSplitWorkspace` **không** render thẻ `<main>` thứ 2 (`document.querySelectorAll("main").length === 1`), dùng `flex min-h-0 flex-1 flex-col overflow-hidden` để cả Desktop (`1440x900`) và Mobile (`390x844`) khớp trọn `100dvh` (`document.documentElement.scrollHeight <= document.documentElement.clientHeight`).

2. **Tích hợp & Đồng bộ `?view=review` trên `/result/[attemptId]` (`page.tsx` & `ResultOverviewClient`):**
   - `src/app/result/[attemptId]/page.tsx` đọc `searchParams: Promise<{ view?: string | string[] }>`: nếu `view === "review"` (lấy phần tử đầu nếu là mảng), truyền `initialViewMode="review"` xuống `ResultOverviewClient`; ngược lại mặc định `"overview"`.
   - `ResultOverviewClient` giữ **duy nhất 1** thanh `role="tablist"` (`aria-label="Chế độ xem kết quả"`) ở đầu trang gồm:
     - `data-testid="result-tab-overview"`: **"Tổng quan Điểm số"**
     - `data-testid="result-tab-review"`: **"Giải thích & Dẫn chứng (2 cột)"**
     *(Khi ở chế độ Review, phần header kết quả thu gọn thành thanh bar mỏng `shrink-0` gắn liền tablist này, kèm Band Score, điểm thô, nút `"Quay lại Kho đề"` & `"Làm lại đề này"` — KHÔNG render thêm nút `result-tab-overview` thứ 2 trong `ReviewSplitWorkspace`).*
   - Khi chuyển chế độ qua `setViewMode(nextMode)` hoặc bấm `"Xem dẫn chứng"` từ bảng Tổng quan: cập nhật URL đồng bộ qua `window.history.replaceState(null, "", nextUrl)` (`?view=review` khi ở Review, xóa tham số `view` khi về Tổng quan) để F5 giữ nguyên đúng chế độ đang xem mà không reload lại toàn trang.
   - Trong bảng đối chiếu của tab Tổng quan (`result-answers-table`), bổ sung nút **"Xem dẫn chứng"** (`data-testid="overview-view-evidence-N"`) nằm trong `<td>` có `className="block pt-2 md:table-cell md:px-4 md:py-3.5 md:align-top md:whitespace-nowrap"` (tách biệt hẳn dưới vùng `absolute right-3.5 top-3.5` của badge trạng thái trên Mobile `< 768px`, đảm bảo `0px` tràn ngang).
   - Chỉ mount cây DOM của chế độ đang kích hoạt (`viewMode === "overview"` hoặc `viewMode === "review"`) để không bao giờ trùng lặp `data-testid`.

3. **Không gian Review 2 cột (`ReviewSplitWorkspace`, `ReviewPassagePane`, `ReviewQuestionsPane`):**
   - **Thanh điều khiển đọc hiểu gọn phía trên:** chọn cỡ chữ `S / M / L / XL` (`data-testid="review-font-size-S|M|L|XL"`) và 3 themes `Sáng / Kem / Tối` (`data-testid="review-theme-light|warm|dark"`) đồng bộ `localStorage` (`ielts-studio-exam-prefs-v1`). Việc đổi theme hoặc cỡ chữ tuyệt đối **không** reset `scrollTop` hiện tại của bài đọc hay câu hỏi.
   - **Desktop (`>= 1024px`, `useSyncExternalStore` với `matchMedia("(min-width: 1024px)")`, server snapshot `true`):**
     - Dùng `react-resizable-panels` v4 (`Group` `orientation="horizontal"`, `Panel` `defaultSize="50%"` `minSize="28%"` `maxSize="72%"`, `Separator` `data-testid="review-resizer"`).
     - Hai cột cuộn dọc độc lập (`overflow-y-auto overscroll-contain`):
       - **Cột trái (`ReviewPassagePane`, `data-testid="review-passage-scroll-container"`):** nút chuyển nhanh Passage (`data-testid="review-passage-tab-N"` khi có `> 1` Passage), chú thích phân biệt `Highlight cá nhân` vs `Dẫn chứng [Câu N]`, và nội dung văn bản bài đọc hiển thị đoạn văn + highlight cá nhân + lớp Dẫn chứng + `<button type="button" data-testid="evidence-badge-N">`.
       - **Cột phải (`ReviewQuestionsPane`, `data-testid="review-questions-scroll-container"`):**
         - Bộ lọc nhanh toàn bài: `review-filter-all`, `review-filter-incorrect`, `review-filter-unanswered`, `review-filter-flagged` kèm số đếm; khi lọc rỗng hiển thị trạng thái lịch sự **`data-testid="review-filter-empty"`** kèm nút reset về `"Tất cả"` (`data-testid="review-filter-reset-all"`).
         - Danh sách thẻ câu hỏi theo thứ tự tăng dần (`id="review-question-N"`, `data-testid="review-question-card-N"`), chia tiêu đề Passage rõ ràng (khi Full Test), hiển thị câu hỏi/ngữ cảnh, đáp án của thí sinh (`min-w-0 [overflow-wrap:anywhere]`, kèm badge vượt word-limit nếu có), đáp án đúng chuẩn IELTS (**hiển thị đủ `groupAcceptedAnswers` cho `MCQ_MULTI` và diễn giải đầy đủ `KEY — text` từ `options`/`sharedOptions`** cho trắc nghiệm & Matching, VD `ii — Why sealing urban ground...`), khung **Giải thích chi tiết** tiếng Việt (`data-testid="review-explanation-N"`), nhãn đoạn dẫn chứng `evidenceParagraphLabel`, ghi chú lịch sự `data-testid="review-evidence-fallback-N"` nếu không khớp nguyên văn, và nút **"Xem dẫn chứng"** (`data-testid="review-view-evidence-N"`).
   - **Mobile (`< 1024px`, `390x844`):**
     - Thanh tab cố định **"Bài đọc"** (`data-testid="review-mobile-tab-passage"`) và **"Câu hỏi"** (`data-testid="review-mobile-tab-questions"`).
     - Cả hai panel giữ mount trong stack `relative min-h-0 flex-1 overflow-hidden` (`visible` vs `invisible pointer-events-none absolute inset-0` + `inert`) kèm `scrollPositionsRef` bảo toàn vị trí cuộn thủ công khi chuyển tab, `0px` tràn ngang (`scrollWidth <= clientWidth`).

4. **Cơ chế Tự cuộn Hai chiều (Bi-Directional Evidence Auto-Scroll) & Tránh Race Condition:**
   - Dùng bộ đếm `nonce` (`{ questionNumber: number; nonce: number }`) để bấm lại cùng 1 câu (sau khi cuộn đi nơi khác) vẫn cuộn lại chuẩn xác.
   - **Chiều thuận (`handleLocateEvidence(questionNumber)`):**
     1. Gọi `flushCurrentScrollPositions()` trước khi đổi tab/Passage; tìm Passage chứa `questionNumber`; nếu đang ở `"overview"` thì chuyển `viewMode = "review"` và đồng bộ `?view=review`; chuyển `activePassageNumber = targetPassage`.
     2. Nếu `!isDesktop`, chuyển `reviewMobileTab = "passage"`.
     3. Đánh dấu `pendingEvidenceScrollRef.current = { questionNumber, nonce }` để `useLayoutEffect` khôi phục scroll **không** ghi đè `passageScrollRef.current.scrollTop`.
     4. Đặt `activeEvidenceQuestionNumber = questionNumber`, bật `flashEvidenceQuestionNumber = questionNumber` (`1500ms` kèm `clearTimeout`).
     5. Trong `useEffect` sau render (`viewMode === "review"`, `(isDesktop || reviewMobileTab === "passage")`, `activePassage.passageNumber === targetPassage`):
        - Nếu `loc.found === true`: tìm `[data-evidence-badge="${N}"]` (fallback `[data-evidence-questions~="${N}"]`) trong `passageScrollRef.current` -> gọi `scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" })`.
        - Nếu `loc.found === false && loc.paragraphIndex !== null`: cuộn tới `[data-paragraph-index="${loc.paragraphIndex}"]`.
        - Nếu `loc.found === false && loc.paragraphIndex === null`: chỉ chuyển đúng Passage chứa câu và hiển thị `review-evidence-fallback-N` trên thẻ câu hỏi (**tuyệt đối không** gọi `scrollIntoView` vào `null`).
   - **Chiều ngược (`handleJumpFromEvidenceToQuestion(questionNumber)`):**
     1. Khi bấm nút `[Câu N]` (`evidence-badge-N`) -> chọn chính xác `N`; khi bấm vào `<mark data-evidence-questions="...">` -> kiểm tra `const sel = window.getSelection(); if (sel && !sel.isCollapsed) return;`, sau đó chọn `activeEvidenceQuestionNumber` nếu nằm trong danh sách, ngược lại chọn phần tử đầu tiên.
     2. Gọi `flushCurrentScrollPositions()` trước khi đổi tab/lọc.
     3. Nếu `reviewFilter !== "ALL"` mà Câu `N` không thuộc tập câu đang hiển thị -> tự động đặt `reviewFilter = "ALL"` để `#review-question-N` chắc chắn tồn tại trong DOM.
     4. Nếu `!isDesktop`, chuyển `reviewMobileTab = "questions"`.
     5. Đánh dấu `pendingQuestionScrollRef.current = { questionNumber, nonce }` để `useLayoutEffect` không ghi đè `questionsScrollRef.current.scrollTop`.
     6. Đặt `activeEvidenceQuestionNumber = questionNumber`, bật `flashReviewQuestionNumber = questionNumber` (`1500ms` kèm `clearTimeout`).
     7. Trong `useEffect` sau render (`viewMode === "review"`, `(isDesktop || reviewMobileTab === "questions")`, tìm thấy `#review-question-${N}`): gọi `el.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "center" })`.

---

### E. Helper Dùng chung cho E2E Tests (`tests/e2e/helpers/test-db.ts`)

- Tách hàm `clearTestDbAttempts()` (cùng `TEST_DB_ENV`) từ 3 file `sprint2.spec.ts`, `sprint3.spec.ts`, `sprint4.spec.ts` vào `tests/e2e/helpers/test-db.ts`.
- Cập nhật `sprint2.spec.ts`, `sprint3.spec.ts`, `sprint4.spec.ts` và `sprint5.spec.ts` import `clearTestDbAttempts()` từ `./helpers/test-db` (không thay đổi bất kỳ kịch bản hay assertion nào của Sprint 2–4; giữ nguyên 100% `sprint1.spec.ts`).

---

## 3. Tiêu chí Nghiệm thu Bắt buộc cho `@evaluator` (How it is tested)

| ID | Nhóm Kiểm thử | Kịch bản Kiểm thử | Kết quả Mong đợi (Bắt buộc PASS) |
| :--- | :--- | :--- | :--- |
| **TC-01** | Unit Test (`Vitest`) — `src/lib/evidence-locator.ts` & `exam-theme.ts` | Kiểm thử toàn diện trong `tests/unit/evidence-locator.test.ts`: (a) `locateEvidenceInParagraph` khớp chính xác `[startOffset, endOffset)` dù chênh lệch smart quotes `“”‘’`, en/em-dash `–—`, `\r\n\t\u00A0` và khoảng trắng kép, bất biến độ dài 1-1 khi lowercase fallback (kể cả ký tự `\u0130`), đồng thời `content.slice(start, end)` bảo toàn nguyên văn gốc; (b) `locateAllEvidenceInPassage` ưu tiên đúng `evidenceParagraphLabel`, fallback quét đoạn khác khi thiếu nhãn/lệch nhãn, và trả `found: false` an toàn không throw khi không khớp trích dẫn; (c) `buildEvidenceOverlaySegments` khi highlight cá nhân (`yellow`/`mint`/`rose`) cắt đầu, giữa, cuối hoặc bao trùm lên `evidenceQuote`, và khi 2 câu hỏi có `evidenceQuote` trùng nhau hoàn toàn hoặc giao cắt một phần: `segments.map(s => s.text).join("") === content` luôn đúng, mỗi `questionNumber` chỉ xuất hiện 1 lần trong `startingEvidenceQuestionNumbers`; (d) kiểm toán độ tương phản WCAG AA (`>= 4.5:1`) cho toàn bộ cặp màu `evidence` (`ink`/`bg`, `activeInk`/`activeBg`, `badgeInk`/`badgeBg`, `activeBadgeInk`/`activeBadgeBg`, `border`/`surfaceBg`) VÀ kiểm toán **`underline` trên `surfaceBg` lẫn trên cả 3 màu `highlights[color].bg`** trên cả 3 themes `light`, `warm`, `dark`. | 100% unit tests Vitest PASS (cùng toàn bộ unit tests Sprint 1–4). |
| **TC-02** | Integration Test (`Vitest`) — `GET /api/attempts/[id]`, `POST /api/attempts`, Legacy `Attempt` & Zero Answer Leakage | Mở rộng `tests/integration/db-seed-and-api.test.ts` (trên `prisma/test.db`, dọn sạch `Attempt` sau khi chạy): (a) kiểm chứng `POST /api/attempts` (`201`) và `GET /api/attempts/[id]` (`200`) cho Full Test trả đủ `passages` (`3` Passages), `highlights`, và từng câu có `prompt`, `instruction`, `options`, `sharedOptions`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel`; (b) kiểm chứng cho `?passage=2` của Full Test chỉ trả `passages` có đúng 1 Passage (`passageNumber === 2`) và `13` câu `14..26` (không rò rỉ Passage 1/3); (c) giả lập bản ghi `Attempt` cũ định dạng Sprint 4 (`highlightsJson: "null"`, `flaggedJson: ""`, `gradedDetailsJson` chỉ có điểm số thô chưa có `explanation`/`evidenceQuote`/`prompt`) -> `getAttemptResultById` vẫn trả `highlights: []`, `flaggedQuestions: []`, `passages` và làm giàu đầy đủ `explanation`/`evidenceQuote` từ SQLite không `TypeError`; (d) kiểm chứng `GET /api/tests` và `GET /api/tests/[slug]` sau khi có `Attempt` `COMPLETED` vẫn 100% Zero Answer Leakage (`acceptedAnswers`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel` = 0). | Toàn bộ API integration tests PASS, `test.db` sạch `Attempt`. |
| **TC-03** | E2E Playwright (`1440x900`) — Chuyển chế độ, Khóa khung `100dvh`, Cuộn độc lập & Tự cuộn Chiều thuận xuyên Passage | Mở `/practice/academic-full-test-01`, làm vài câu ở Passage 1 & Passage 2 -> nộp bài -> `/result/[attemptId]`: (a) mặc định mở `"Tổng quan Điểm số"`, `StudioFooter` hiển thị bình thường; bấm nút **"Xem dẫn chứng"** (`overview-view-evidence-27`) ngay trong bảng Tổng quan -> chuyển sang `"Giải thích & Dẫn chứng (2 cột)"` + đồng bộ URL `?view=review`, kiểm tra `document.querySelectorAll("main").length === 1`, `document.documentElement.scrollHeight <= document.documentElement.clientHeight`, `<footer />` ẩn, tự động kích hoạt tab `Passage 3` (`review-passage-tab-3`), cuộn mượt cột trái đưa `[Câu 27]` (`evidence-badge-27`) vào khung nhìn của `review-passage-scroll-container`; (b) kiểm chứng `review-passage-scroll-container` và `review-questions-scroll-container` cuộn độc lập với nhau, bấm `"Xem dẫn chứng"` của Câu `14` (Passage 2) và Câu `1` (Passage 1) -> chuyển Passage & cuộn chuẩn xác; (c) bấm lại `result-tab-overview` -> trở về Tổng quan, URL xóa `?view=review` và `StudioFooter` hiện lại bình thường. | Khung `100dvh` gọn sạch không 2 scrollbar, 1 `<main>`, chuyển chế độ & tự cuộn chiều thuận xuyên 3 Passages chính xác 100%. |
| **TC-04** | E2E Playwright (`1440x900`) — Bảo toàn Highlight cá nhân, Chồng lớp Highlight + Evidence, HTML hợp lệ & Resizable Split | Trên `/practice/ancient-obsidian-maritime-networks`, bôi đen tô vàng (`yellow`) cụm từ cắt ngang biên đầu câu dẫn chứng Câu `1` trong Paragraph C (**`"kilometres wide. Crucially, these crossings took place"`** — giao với `"Crucially, these crossings took place millennia before the advent..."`) và tô xanh (`mint`) một cụm từ khác cắt giữa dẫn chứng -> nộp bài -> mở `"Giải thích & Dẫn chứng (2 cột)"`: (a) ghép text của các `[data-passage-segment="true"]` trong Paragraph C (loại trừ cây con `[data-evidence-badge]`) khớp **100%** nguyên văn gốc `paragraph.content`, phần highlight cá nhân (`data-highlight-color="yellow"`, `data-highlight-color="mint"`) hiển thị nguyên vẹn song song với lớp Dẫn chứng (`evidence-badge-1` là `<button>` sibling ngoài `<mark>` + gạch chân xanh lam); (b) kiểm tra không có `<button>` lồng trong `<button>` hay trong `<mark>`; (c) kéo thanh ngăn `review-resizer` thay đổi tỷ lệ 2 cột mượt mà, `scrollWidth <= clientWidth`. | Highlight cá nhân giữ nguyên, chồng lớp với Evidence rõ ràng không mất/lặp chữ, HTML hợp lệ, kéo giãn 2 cột trơn tru. |
| **TC-05** | E2E Playwright (`1440x900`) — Bộ lọc Review, Empty State, Diễn giải `KEY — text` & Tự cuộn Chiều ngược | Trên `/result/[attemptId]` của `ancient-obsidian-maritime-networks` (và `academic-full-test-01?passage=2` cho `MCQ_MULTI` & `MATCHING_HEADINGS`): (a) kiểm tra đủ 4 bộ lọc Review (`review-filter-all`, `review-filter-incorrect`, `review-filter-unanswered`, `review-filter-flagged`), trường hợp bộ lọc rỗng hiển thị `review-filter-empty` kèm nút reset về `"Tất cả"`; mỗi thẻ câu hiển thị đầy đủ `review-explanation-N`, đáp án đối chiếu có kèm `KEY — text` (VD `MATCHING_HEADINGS` hiện đủ tiêu đề, `MCQ_MULTI` hiện `groupAcceptedAnswers`); (b) đang bật `"Chỉ câu sai"` (lúc này `#review-question-1` bị ẩn khỏi cột phải) -> bấm nút `[Câu 1]` (`evidence-badge-1`) trên cột Bài đọc bên trái -> bộ lọc tự động reset về `"Tất cả"` (`review-filter-all` `aria-pressed="true"`), `#review-question-1` xuất hiện và được cuộn mượt vào vùng nhìn thấy của `review-questions-scroll-container` kèm trạng thái nổi bật. | Bộ lọc, empty state, diễn giải đáp án đầy đủ; tự cuộn chiều ngược tự gỡ bộ lọc ẩn câu Đúng và định vị đúng `#review-question-N`. |
| **TC-06** | E2E Playwright (`1440x900`) — Single Passage (`?passage=2`), Câu trùng Dẫn chứng & F5 Persistence trên `?view=review` | (a) Nộp bài `/practice/academic-full-test-01?passage=2` -> vào Review chỉ hiển thị duy nhất `Passage 2 (Câu 14–26)` (không lộ Passage 1/3); (b) kiểm tra cặp câu dùng chung `evidenceQuote` (`Q25` & `Q26` hoặc `Q19` & `Q24`) đều có `<button>` badge riêng (`evidence-badge-25`, `evidence-badge-26` không lồng nhau) và bấm từng badge cuộn đúng tới `#review-question-25` / `#review-question-26`; (c) khi đang ở `/result/[attemptId]?view=review`, bấm **`page.reload()` (`F5`)** -> trang mở thẳng chế độ `"Giải thích & Dẫn chứng (2 cột)"` (`result-tab-review` `aria-selected="true"`), giữ nguyên toàn bộ highlight cá nhân, `explanation` và tự cuộn dẫn chứng từ SQLite. | Cô lập đúng phạm vi `?passage=2`, tách biệt badge khi trùng trích dẫn, F5 trên `?view=review` bền vững 100%. |
| **TC-07** | E2E Playwright (`390x844` Mobile) — Tab Bài đọc/Câu hỏi, Bảo toàn Cuộn, `0px` Tràn ngang & Tự cuộn Hai chiều | Mở `/result/[attemptId]` trên Mobile `390x844`: (a) ở tab Tổng quan, kiểm tra bảng/thẻ câu trả lời có nút `overview-view-evidence-N` không đè badge trạng thái và `scrollWidth <= clientWidth`; (b) chuyển sang `"Giải thích & Dẫn chứng (2 cột)"`: cuộn tab `"Câu hỏi"` xuống giữa, chuyển sang tab `"Bài đọc"`, cuộn bài đọc rồi quay lại `"Câu hỏi"` -> vị trí cuộn cũ được bảo toàn; (c) bấm `"Xem dẫn chứng"` ở một câu cuối bài -> tự động chuyển sang tab `"Bài đọc"` (`review-mobile-tab-passage` `aria-selected="true"`) và cuộn đưa `[Câu N]` vào tầm nhìn; (d) bấm `[Câu M]` trên tab `"Bài đọc"` -> tự động chuyển về tab `"Câu hỏi"` (`review-mobile-tab-questions` `aria-selected="true"`) và cuộn tới `#review-question-M`; (e) kiểm tra `scrollWidth <= clientWidth` (`0px` tràn ngang) trên cả 2 tab và `scrollHeight <= clientHeight` ở mức document. | Tự cuộn hai chiều & chuyển tab Mobile mượt mà, bảo toàn cuộn thủ công, `0px` tràn ngang. |
| **TC-08** | E2E Playwright — 3 Themes (`light`/`warm`/`dark`), Cỡ chữ (`S..XL`), Bảo toàn Cuộn khi Đổi Style & Tính duy nhất DOM | Trong chế độ Review, cuộn bài đọc xuống giữa rồi chuyển lần lượt 3 themes (`light`, `warm`, `dark`) và đổi cỡ chữ (`S` -> `XL`): xác nhận thuộc tính `data-review-theme` / style thay đổi đúng, vị trí cuộn không bị reset về `0`, cỡ chữ đoạn văn tăng tương ứng, chuyển qua lại Tổng quan <-> Review không bao giờ trùng `data-testid` (`result-tab-overview` và mọi card/badge đều `toHaveCount(1)`), và tải lại giữ preference theme/cỡ chữ từ `localStorage`. | Giao diện 3 themes rõ ràng, không mất cuộn khi đổi style, không trùng `data-testid`. |
| **TC-09** | E2E Playwright — Security & Zero Answer Leakage | Sau khi đã nộp nhiều `Attempt` `COMPLETED` (gồm cả `FULL_TEST` và `?passage=2`), kiểm tra `/practice/academic-full-test-01`, `GET /api/tests` và `GET /api/tests/academic-full-test-01` xác nhận 0 xuất hiện `acceptedAnswers`, `"explanation"`, `evidenceQuote`, `evidenceParagraphLabel`. | 100% Zero Answer Leakage trước khi nộp bài không hồi quy. |
| **TC-10** | Regression, Shared Helper & Console Health | Chạy `npx tsc --noEmit`, `npm run build`, `npm test`, `npm run test:e2e` (đầy đủ `sprint1..5.spec.ts`, xác minh helper `clearTestDbAttempts()` dùng chung giúp chạy `sprint5.spec.ts` -> `sprint1.spec.ts` đều PASS); `0` console error, `0` page error, `0` failed network request ngoài status chủ đích; và dọn sạch `prisma/dev.db` sau kiểm định `/browser` (`3` đề mẫu, `0` attempt thử nghiệm). | `0` lỗi TypeScript/Build, 100% test Sprint 1–5 PASS ở mọi thứ tự chạy, `dev.db` sạch sẽ. |

---

## 4. Ngưỡng Chất lượng & Chữ ký Đồng thuận

- **Quality Bar bắt buộc:** Mọi trục phải đạt `>= 8/10`:
  - `Product Depth >= 8/10`
  - `Functionality >= 8/10`
  - `Visual Design >= 8/10`
  - `Code Quality >= 8/10`
- **Chữ ký đồng thuận:**
  - `@generator`: [x] Đã cập nhật trọn vẹn **6 nhóm điểm phản biện** từ `@evaluator` vào `.harness/contract.md` cho **Sprint 5 (`Status: DRAFT`)**, giữ nguyên không chạm vào `src/`, sẵn sàng nhận ký duyệt `APPROVED`.
  - `@evaluator`: [x] Đã rà soát lần 2 và ký duyệt `APPROVED` cho `.harness/contract.md` của **Sprint 5** (đã xác minh đủ 6 nhóm điểm kỹ thuật, HTML/A11y, WCAG AA `>= 4.5:1` trên cả 3 themes, kiến trúc `StudioChrome` `100dvh`, đồng bộ `?view=review` & `TC-01..TC-10`).



