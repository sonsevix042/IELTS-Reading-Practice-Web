# SPRINT CONTRACT — Sprint 3: Trải nghiệm Làm bài Đầy đủ các Dạng Câu hỏi IELTS, Lưu nháp & Nộp bài

- **Status:** APPROVED *(đã được `@evaluator` rà soát đầy đủ 11 điểm phản biện, xác nhận tương thích ngược Sprint 1–2 và ký duyệt trước khi triển khai `src/`)*
- **Target Quality Bar:** `>= 8/10` trên cả 4 trục (`Product Depth`, `Functionality`, `Visual Design`, `Code Quality`)
- **Retry Budget:** Tối đa `3` vòng lặp sửa lỗi cho Sprint 3
- **File Scope (Phạm vi mã nguồn Sprint 3):**
  - Chỉ chỉnh sửa/bổ sung trong `src/` và `tests/` (KHÔNG thay đổi `prisma/schema.prisma`, `data/`, `.harness/spec.md`, `.harness/progress.md`, `.harness/evaluation.md` ở Sprint 3 vì API chấm điểm `POST /api/attempts` và lưu SQLite thuộc Sprint 4).
  - Các file dự kiến tạo mới / cập nhật trong `src/`:
    - `src/lib/exam-questions.ts` *(logic thuần có thể unit-test: `countIeltsWords`, `checkWordLimit`, `getMcqMultiSelectedKeys`, `toggleMcqMultiSelection`, `isQuestionAnswered`, `countAnsweredQuestions`, `getPassageAnsweredCount`, `computeSubmissionSummary`, `getExamDraftStorageKey`, `serializeExamDraft`, `parseExamDraft`, `hasMeaningfulDraftProgress`, `saveExamDraft`, `clearExamDraft`)*
    - `src/lib/exam-workspace.ts` *(re-export `exam-questions.ts` cùng các module workspace hiện có)*
    - `src/lib/exam-theme.ts` *(bổ sung token màu trạng thái `answered`, `warning` (word limit), `activeRing` (sáng rõ trên `dark`), `inputBg` / `inputBorder` / `inputInk` đạt chuẩn WCAG AA `>= 4.5:1` trên cả 3 themes `light`, `warm`, `dark`)*
    - `src/components/practice/practice-workspace.tsx` *(quản lý state `answers`, `isSubmitted`, `submitReason`, đóng băng đồng hồ khi nộp bài thủ công hoặc khi `ResumeDraftDialog` mở, tính lại `endTimeMs = Date.now() + remainingSeconds * 1000` khi tiếp tục, cập nhật `highlightIdSeqRef` vượt max ID khôi phục, cơ chế auto-save/resume bọc `try/catch` chống `QuotaExceededError`, tự động khóa & thu bài khi `00:00`, tối ưu `useLayoutEffect` reset `scrollTop = saved.questions` khi đổi Passage kèm `pendingScrollQuestion`, tách các `<dialog>` sang file riêng)*
    - `src/components/practice/exam-topbar.tsx` *(bổ sung nút `"Nộp bài"` / trạng thái `"Đã nộp"` & `"Xem biên nhận"` gọn gàng trên cả `1440x900` và `390x844`)*
    - `src/components/practice/questions-pane.tsx` *(hoàn thiện tương tác nhập/chọn cho toàn bộ **13 dạng câu hỏi IELTS Reading**, ô nhập/chọn inline tại slot `{{qN}}` có số câu `N` & `data-active`, đồng bộ 2 chiều với `#question-N` kèm nút nhảy lên slot/cụm, cảnh báo nhẹ vượt `wordLimit` không chặn nhập ở cả `#question-N` và `groupBody`, khóa trần `MCQ_MULTI`, chỉ báo `data-option-used` không khóa trên cả 5 dạng Matching, chống tràn ngang `min-w-0 max-w-full` và đồng bộ màu `input`/`select`/`option` trên 3 themes, chỉ khóa control đáp án khi `isSubmitted === true`)*
    - `src/components/practice/question-palette.tsx` *(đồng bộ trạng thái `"Đã trả lời"` theo thời gian thực, hỗ trợ đầy đủ 4 trạng thái + các tổ hợp `Active` / `Answered` / `Flagged`, vòng `Active` sáng rõ trên theme `dark`, hiển thị tổng `Đã làm X/N câu` và tiến độ từng Passage; luôn mở khóa điều hướng ngay cả sau khi đã nộp bài)*
    - `src/components/practice/exam-dialogs.tsx` *(tách riêng `ResumeDraftDialog` với `closedby="none"` + chặn `cancel`/`Escape`, `SubmitConfirmDialog`, `SubmissionReceiptDialog` — tách biệt hoàn toàn `data-testid`: `expired-modal-restart` trên `timer-expired-dialog`, `receipt-restart-btn` trên `submission-receipt-dialog`, `banner-restart-btn` trên `submitted-status-banner` và chỉ mount/mở dialog khớp `submitReason`)*
  - Các file kiểm thử:
    - `tests/unit/exam-questions.test.ts` *(Unit tests Vitest cho `countIeltsWords`, `checkWordLimit`, `toggleMcqMultiSelection`, `parseExamDraft`, `hasMeaningfulDraftProgress`, `QuotaExceededError` handling & kiểm toán WCAG AA 3 themes)*
    - `tests/e2e/sprint3.spec.ts` *(E2E Playwright cho toàn bộ luồng Sprint 3 trên `1440x900` & `390x844`, chạy cùng `tests/e2e/sprint1.spec.ts` và `tests/e2e/sprint2.spec.ts` để đảm bảo 0 hồi quy)*

---

## 1. Ranh giới Phạm vi & Bảo toàn Tính tương thích

### A. Trong Phạm vi Sprint 3 (`In Scope`)
1. **Tương tác Đầy đủ 13 Dạng Câu hỏi IELTS Reading** trong `QuestionsPane` (xử lý chính xác dữ liệu thật từ `data/tests/*.json` và các đề nạp qua JSON):
   - Nhóm Điền từ: `FILL_BLANK` (cả biến thể có `groupBody` và biến thể câu đơn có `______` trong `prompt`), `SUMMARY_COMPLETION`, `TABLE_COMPLETION`, `SHORT_ANSWER`.
   - Nhóm Chọn đáp án: `TFNG`, `YNNG`, `MCQ_SINGLE`, `MCQ_MULTI`.
   - Nhóm Nối / Ghép: `MATCHING_HEADINGS`, `MATCHING_INFORMATION`, `MATCHING_FEATURES`, `MATCHING_SENTENCE_ENDINGS`, `SUMMARY_WORD_BANK`.
2. **Đồng bộ Trạng thái lên `QuestionPalette` theo thời gian thực:** cập nhật ngay lập tức khi nhập/xóa/chọn/bỏ chọn (kể cả cụm `MCQ_MULTI` theo đúng số lượng đáp án đã chọn), đếm tổng `Đã làm X/N câu`.
3. **Tự động Lưu nháp (`localStorage`) & Hộp thoại Khôi phục phiên làm bài:** lưu riêng theo phạm vi `(testSlug, scope)`, khôi phục toàn bộ đáp án, cờ xem lại, highlight, vị trí Passage/câu và thời gian còn lại khi tải lại trang; tạm dừng đồng hồ trong lúc hộp thoại khôi phục đang mở và bắt buộc người dùng chọn **Tiếp tục** hoặc **Làm lại từ đầu**.
4. **Luồng Nộp bài, Xác nhận Nộp bài, Tự thu bài khi `00:00` & Biên nhận Đã Nộp bài:** nút `"Nộp bài"` trên `ExamTopbar`, hộp thoại xác nhận hiển thị đúng thống kê câu đã làm/bỏ trống/gắn cờ, đóng băng đồng hồ khi nộp thủ công, tự động khóa & thu bài khi `00:00`, xóa nháp đang làm sau khi nộp và hiển thị Biên nhận Đã Nộp bài kèm các nút `"Quay lại Kho đề"`, `"Bắt đầu lượt mới"`, `"Đóng & xem lại đề"` (phân quyền rõ ràng: chỉ khóa control trả lời, giữ nguyên điều hướng & tùy chỉnh đọc sau khi nộp).
5. **Bảo mật Zero Answer Leakage tuyệt đối** ở HTML, RSC payload, DOM, Client state và `localStorage`.
6. **Khắc phục 2 ghi nhận từ `@evaluator` Sprint 2:**
   - Trong `useLayoutEffect` của `PracticeWorkspace`, khi `activePassageNumber` vừa đổi sang Passage khác (kể cả khi `pendingScrollQuestionRef.current !== null`), đặt lại `questionsScrollRef.current.scrollTop = saved.questions` trước khi `useEffect` gọi `scrollIntoView({ behavior: "smooth", block: "center" })` để tránh hoạt ảnh cuộn ngược từ vị trí Passage cũ.
   - Tách các `<dialog>` modal ra `src/components/practice/exam-dialogs.tsx` để giữ `practice-workspace.tsx` tinh gọn, rõ trách nhiệm.

### B. Ngoài Phạm vi Sprint 3 (`Out of Scope` — dành cho Sprint 4+)
- Chưa thực hiện chấm điểm Đúng/Sai phía server (`grader.ts`), quy đổi Band Score, API `POST /api/attempts` lưu xuống SQLite hay trang `/result/[attemptId]` và xem giải thích/dẫn chứng (`evidenceQuote`).
- Ở Sprint 3, sau khi thí sinh xác nhận nộp bài (hoặc khi đồng hồ về `00:00` tự thu bài), hệ thống khóa chỉnh sửa đáp án, xóa nháp `localStorage` của phiên vừa nộp và hiển thị **Biên nhận Đã Nộp bài** tóm tắt thống kê thực tế kèm thông báo chức năng chấm điểm & đối chiếu dẫn chứng sẽ kết nối ở Sprint 4.

### C. Bảo toàn Tương thích Ngược Sprint 1 & Sprint 2
- Giữ nguyên kiến trúc landmark duy nhất (`01 <header>`, `01 <main id="main-content">`, `01 <footer>` — các `<dialog>` tuyệt đối không chứa `<header>`, `<main>`, `<footer>`).
- Giữ nguyên thuộc tính `id="question-N"` **duy nhất** trên block câu hỏi `N` (các slot inline trong `groupBody` dùng `data-slot-question="N"`, không đặt trùng `id="question-N"`), bảo toàn `<p>` đầu tiên là prompt trong `#question-1`, giữ nguyên nút `flag-question-N`, bảng `TABLE_COMPLETION` bọc `overflow-x-auto max-w-full`, và các `data-testid` của `ExamTopbar`, `PassagePane`, `QuestionPalette`.
- Giữ nguyên `data-testid="timer-expired-dialog"`, `data-testid="expired-modal-dismiss"`, `data-testid="expired-modal-home"` cho kịch bản hết giờ `00:00` để `tests/e2e/sprint2.spec.ts` (`TC-07`) tiếp tục PASS 100%.

---

## 2. Đặc tả Kỹ thuật & Trải nghiệm Sản phẩm (What gets built)

### A. Tương tác Đầy đủ 13 Dạng Câu hỏi IELTS Reading (`QuestionsPane` + `src/lib/exam-questions.ts`)

1. **Quy ước Lưu trữ Đáp án Thí sinh (`answers: Record<number, string>`):**
   - Mọi câu hỏi đều ánh xạ về `answers[questionNumber]: string` (mặc định chưa làm là `""` hoặc không có key).
   - Một câu hỏi được tính là **"Đã trả lời" (`isQuestionAnswered`)** khi và chỉ khi `typeof value === "string" && value.trim().length > 0` (chuỗi chỉ gồm khoảng trắng như `"   "` vẫn tính là chưa trả lời).

2. **Nhóm 1 — Điền từ (`FILL_BLANK`, `SUMMARY_COMPLETION`, `TABLE_COMPLETION`, `SHORT_ANSWER`):**
   - **Render ô nhập liệu đúng ngữ cảnh & Ràng buộc 2 chiều với `#question-N`:**
     - Với nhóm có `groupBody` (`SUMMARY_COMPLETION`, `TABLE_COMPLETION`, và biến thể `FILL_BLANK` có `groupBody` như Q25–26): mỗi placeholder `{{qN}}` trong đoạn văn hoặc ô bảng `<td>` render thành cụm inline **`[data-slot-question="N"]`** có `data-active={activeQuestionNumber === N ? "true" : "false"}`, hiển thị rõ **nhãn số câu `N`** ngay cạnh `<input type="text" data-testid="slot-input-N" aria-label="Đáp án câu N">` (áp dụng `min-w-[100px] max-w-full`).
     - Ô `<input data-testid="question-input-N">` trong thẻ `#question-N` bên dưới **đồng bộ 2 chiều tức thì** với `slot-input-N` theo cùng `answers[N]`. Mỗi `#question-N` thuộc nhóm có `groupBody` hiển thị chú thích rõ ràng *"Đồng bộ trực tiếp với ô Câu N phía trên"* kèm nút nhảy nhanh **`data-testid="jump-to-slot-N"`** cuộn mượt tới `[data-slot-question="N"]` (và focus vào ô nhập nếu chưa nộp). Khi focus vào `slot-input-N` hoặc `question-input-N`, cập nhật `activeQuestionNumber = N`.
     - Bấm ô số `N` trên `QuestionPalette` vẫn luôn cuộn mượt tới `#question-N` vào trong viewport (bảo toàn 100% cơ chế nhảy câu Sprint 2).
     - Với `FILL_BLANK` không có `groupBody`: nếu `prompt` chứa chỗ trống gạch dưới (`_{3,}`), thay thế chỗ trống đầu tiên bằng `<input data-testid="question-input-N">` ngay trong mạch câu với `min-w-[110px] max-w-full`; nếu không có gạch dưới, đặt `<input data-testid="question-input-N">` ngay bên dưới `prompt` với `w-full min-w-0 max-w-full`.
     - Với `SHORT_ANSWER`: đặt `<input data-testid="question-input-N">` (`w-full min-w-0 max-w-full`) ngay bên dưới câu hỏi `prompt` trong `#question-N`.
   - **Chống tràn ngang & Đồng bộ màu Theme cho `<input>` / `<select>`:**
     - Mọi `<input>` và `<select>` bắt buộc có `min-w-0 max-w-full`, không gây tràn ngang trang trên `390x844` ở mọi cỡ chữ `S..XL`.
     - Màu nền (`inputBg`), viền (`inputBorder`), chữ (`inputInk`), và `colorScheme` trên `<input>`, `<select>`, `<option>` lấy trực tiếp từ `themeTokens` để đảm bảo độ tương phản WCAG AA `>= 4.5:1` trên cả `light`, `warm` và `dark`.
   - **Chuẩn hóa `countIeltsWords` & Cảnh báo Word Limit (Non-blocking Soft Warning):**
     - Hàm thuần **`countIeltsWords(input: string): number`** trong `src/lib/exam-questions.ts`:
       1. Chuẩn hóa khoảng trắng, smart quotes và en/em-dash qua `normalizeWhitespaceAndQuotes(input)`.
       2. Nếu chuỗi rỗng -> trả `0`.
       3. Tách theo khoảng trắng `" "` và **chỉ đếm những token có chứa ít nhất 1 ký tự chữ hoặc số Unicode (`/[\p{L}\p{N}]/u`)** — đảm bảo `"   "` -> `0`, `"..."` / `"---"` -> `0`, `"bacteria ,"` -> `1`, `"1990s"` / `"25%"` / `"3.5"` / `"well-known"` / `"counter-illumination"` -> `1`, `"double-hulled outrigger"` -> `2`.
     - Phần đầu nhóm hiển thị nổi bật `wordLimitLabel` (VD: `NO MORE THAN TWO WORDS AND/OR A NUMBER`) kèm chú thích quy tắc đếm từ chuẩn IELTS: *"Tách từ theo khoảng trắng; từ nối gạch ngang như well-known tính 1 từ"*.
     - Khi `wordLimit !== null && wordCount > wordLimit`:
       - Tuyệt đối **không chặn gõ, không cắt bớt ký tự** (non-blocking).
       - Hiển thị cảnh báo nhẹ `role="status"` (`data-testid="word-limit-warning-N"`) tại `#question-N`: `"Đã nhập ${wordCount}/${wordLimit} từ — vượt giới hạn ${wordLimit} từ (từ nối gạch ngang như well-known tính 1 từ)"`.
       - Nếu câu thuộc `groupBody`, hiển thị thêm cảnh báo tương ứng **`data-testid="slot-word-limit-warning-N"`** ngay cạnh/dưới `groupBody` (và đổi viền cảnh báo nhẹ cho ô slot) để thí sinh thấy tức thì ngay cả khi đang thao tác trên `groupBody`.
       - Khi xóa input về rỗng (`""`) hoặc rút ngắn về `<= wordLimit`, các cảnh báo `word-limit-warning-N` / `slot-word-limit-warning-N` tự động biến mất, và nếu rỗng thì `palette-question-N` trở về `data-answered="false"`.

3. **Nhóm 2 — Chọn đáp án (`TFNG`, `YNNG`, `MCQ_SINGLE`, `MCQ_MULTI`):**
   - **`TFNG` (`TRUE` / `FALSE` / `NOT GIVEN`) & `YNNG` (`YES` / `NO` / `NOT GIVEN`):**
     - Render 3 nút lựa chọn rõ ràng giữ đúng nguyên văn thuật ngữ (`TRUE`/`FALSE`/`NOT GIVEN` cho `TFNG`, `YES`/`NO`/`NOT GIVEN` cho `YNNG`), `data-testid="choice-${qNum}-${optionValue}"`, `aria-pressed={selected === optionValue}`.
     - Cho phép chọn, đổi đáp án, hoặc **click lại nút đang chọn để bỏ chọn** (trả về chưa làm).
   - **`MCQ_SINGLE`:**
     - Render từng phương án trong `q.options` (`A`, `B`, `C`, `D`...) thành thẻ nút bấm (`data-testid="choice-${qNum}-${opt.key}"`, `aria-pressed={selected === opt.key}`).
     - Cho phép đổi phương án hoặc click lại phương án đang chọn để bỏ chọn.
   - **`MCQ_MULTI` (cụm câu gộp `startQuestion..endQuestion`, `multiSelectCount >= 2`):**
     - Render danh sách checkbox dùng chung từ `group.sharedOptions` (hoặc fallback `group.questions[0].options`), mỗi checkbox có `data-testid="mcq-multi-${group.startQuestion}-${opt.key}"` và khối chứa `id={`mcq-multi-group-${group.startQuestion}`}`.
     - **Chữ ký & quy tắc hàm thuần siết chặt:**
       - `getMcqMultiSelectedKeys(group, answers): string[]`: đọc các giá trị đang gán trong `answers` cho dải `group.questions`, lọc chỉ giữ các khóa tồn tại trong `sharedOptions` (hoặc fallback), loại trùng và giữ tối đa `limit = group.multiSelectCount ?? group.questions.length`, sắp theo thứ tự xuất hiện trong danh sách lựa chọn.
       - `toggleMcqMultiSelection(group, answers, toggledKey, isSubmitted = false): Record<number, string>`:
         - Tự tính tập đã chọn hiện tại từ `answers` (nén sang trái nếu nháp cũ bị khuyết giữa các câu trong nhóm).
         - **Bỏ qua** (trả về nguyên `answers`) nếu: `isSubmitted === true`, hoặc `toggledKey` không thuộc danh sách options của nhóm, hoặc đang thêm mới mà số lượng đã chọn `>= limit`.
         - Chuẩn hóa tập khóa kết quả **theo thứ tự xuất hiện trong `sharedOptions`** (nên chọn `C` trước rồi `A` vẫn cho `["A", "C"]`) và gán tuần tự từ `group.startQuestion` đến `group.endQuestion` (các câu dư phía sau gán `""`).
     - **Đồng bộ giao diện & Palette:**
       - Khi đã chọn đủ `limit` phương án, toàn bộ các checkbox chưa tick chuyển sang `disabled` (kèm trạng thái `"Đã chọn ${selected.length}/${limit} đáp án — bỏ chọn 1 phương án để đổi"`).
       - Chọn `1` đáp án -> chỉ `palette-question-${startQuestion}` sáng `data-answered="true"`; chọn đủ `2` -> cả `2` ô sáng; bỏ chọn hết -> cả `2` ô quay về `data-answered="false"`.
       - Mỗi card `#question-N` bên dưới giữ `id="question-N"` duy nhất, hiển thị badge phương án đang gán, nút gắn cờ `flag-question-N`, và nút nhảy nhanh lên cụm checkbox dùng chung (`data-testid="jump-to-mcq-multi-${q.questionNumber}"`, `"Lên cụm chọn đáp án ${group.startQuestion}–${group.endQuestion}"`).

4. **Nhóm 3 — Nối / Ghép (`MATCHING_HEADINGS`, `MATCHING_INFORMATION`, `MATCHING_FEATURES`, `MATCHING_SENTENCE_ENDINGS`, `SUMMARY_WORD_BANK`):**
   - **Áp dụng thống nhất chỉ báo không khóa cho CẢ 5 dạng Matching:**
     - Khung danh sách `sharedOptions` ở đầu nhóm hiển thị đầy đủ mọi lựa chọn (`key` + `text`) cho **tất cả 5 dạng Matching**, gắn thuộc tính **`data-option-used={usedByQuestions.length > 0 ? "true" : "false"}`** và huy hiệu nhẹ (VD `Đã dùng: Câu 14` hoặc `Đã dùng: Câu 1, 3`) khi lựa chọn đó đang được gán ở >= 1 câu trong nhóm.
     - **Tuyệt đối không khóa** các phương án đã dùng: thí sinh vẫn có thể chọn lại tiêu đề ở `MATCHING_HEADINGS`, tái sử dụng nhãn đoạn (`A..F`) ở `MATCHING_INFORMATION`, hoặc chọn lại từ ở `SUMMARY_WORD_BANK` / `MATCHING_FEATURES` / `MATCHING_SENTENCE_ENDINGS` nếu muốn đổi ý.
   - **`MATCHING_HEADINGS`:** `<select data-testid="question-select-N" className="w-full min-w-0 max-w-full">` với option trống `""` (`"-- Chọn tiêu đề --"`) và từng mục `${opt.key} — ${opt.text}` (kèm `(đã dùng: Câu ...)` nếu đã gán ở câu khác).
   - **`MATCHING_INFORMATION`:** Ngoài khung tham chiếu `sharedOptions` có `data-option-used` ở đầu nhóm, render hàng nút chọn nhanh nhãn đoạn (`A`, `B`, `C`...) tại từng `#question-N` (`data-testid="choice-${qNum}-${opt.key}"`, `aria-pressed`), click để chọn hoặc **click lại để bỏ chọn về `""`**.
   - **`MATCHING_FEATURES` & `MATCHING_SENTENCE_ENDINGS`:** Khung danh sách `sharedOptions` có `data-option-used` ở đầu nhóm + `<select data-testid="question-select-N" className="w-full min-w-0 max-w-full">` có option trống `""` (`"-- Chọn phương án --"`) để chọn hoặc xóa về rỗng.
   - **`SUMMARY_WORD_BANK`:** Hộp Word Bank (`A..I`) dạng lưới có `data-option-used` ở đầu nhóm + `<select data-testid="slot-select-N" className="min-w-0 max-w-[160px] sm:max-w-[230px]">` đặt ngay trong `[data-slot-question="N"]` (kèm nhãn số câu `N` & `data-active`), **đồng bộ 2 chiều tức thì** với `<select data-testid="question-select-N">` trong `#question-N` bên dưới (cả hai đều có option trống `""` để bỏ chọn, cùng chú thích đồng bộ và nút `jump-to-slot-N`).

---

### B. Đồng bộ `QuestionPalette` & Hệ 4 Trạng thái + Vòng `Active` Tương phản Cao (`QuestionPalette` + `exam-theme.ts`)
- Thêm `data-answered={isAnswered ? "true" : "false"}` cho mỗi nút `palette-question-N`.
- Token màu mới trong `src/lib/exam-theme.ts` được kiểm toán **WCAG AA (`>= 4.5:1`)** trên cả 3 themes (`light`, `warm`, `dark`):
  - `answeredBg` / `answeredBorder` / `answeredInk` (xanh lục ngọc dịu mắt).
  - `warningBg` / `warningBorder` / `warningInk` (cảnh báo vượt word limit).
  - `activeRing`: trên `light`/`warm` dùng `#0F5C5C`; trên `dark` dùng **`#7ADFD6`** sáng nổi bật (không dùng `#146660` tối chìm trên nền `#1C232D`).
  - `inputBg` / `inputBorder` / `inputInk`: đồng bộ nền/viền/chữ `<input>`, `<select>`, `<option>` ở cả `light`, `warm`, `dark`.
- Hiển thị rành mạch 4 trạng thái & các tổ hợp trên `QuestionPalette`:
  1. **Chưa làm:** nền `surfaceBg`, viền `border`, chữ `ink`.
  2. **Đã trả lời (`data-answered="true"`):** nền `answeredBg`, viền `answeredBorder`, chữ `answeredInk`.
  3. **Đang xem (`data-active="true"`):** vòng `ring-2` & viền nổi bật dùng `activeRing` (trên `dark` là `#7ADFD6`), nếu chưa làm dùng nền `accent` + chữ `accentInk`; nếu đã trả lời giữ nền `answeredBg` + viền/ring `activeRing` + dấu nhận diện đã làm rõ ràng.
  4. **Gắn cờ (`data-flagged="true"`):** luôn hiển thị chấm cam hổ phách `palette-flag-dot-N` ở góc trên phải bất kể câu đang Chưa làm, Đã trả lời hay Đang xem.
- Bộ đếm tổng **`Đã làm X/N câu`** (`data-testid="palette-answered-summary"`) ở chân trang và tiến độ từng Passage (`P1 (1–13) · a/13`).

---

### C. Cơ chế Tự động Lưu nháp (`localStorage`) & Hộp thoại Khôi phục (`ResumeDraftDialog`)
- **Khóa lưu trữ cô lập theo phạm vi (`getExamDraftStorageKey`):**
  - `ielts-studio-exam-draft-v1:${test.slug}:${selectedPassageNumber !== null ? `passage-${selectedPassageNumber}` : "full"}`
  - Hoàn toàn tách biệt với `ielts-studio-exam-prefs-v1`.
- **Dữ liệu lưu nháp (`ExamDraftPayload`):**
  - `version: 1`, `testSlug`, `scopeKey`, `answers`, `flaggedQuestions`, `highlights`, `remainingSeconds`, `activePassageNumber`, `activeQuestionNumber`, `updatedAt`.
  - Tuyệt đối không chứa đáp án đúng hay giải thích.
- **Bảo vệ Lưu trữ & Lọc dữ liệu khi Đọc (`parseExamDraft` & `saveExamDraft`):**
  - Toàn bộ thao tác `localStorage.getItem` / `setItem` / `removeItem` bọc trong `try/catch` an toàn (không sập trang khi gặp `QuotaExceededError`, private mode, hoặc storage bị vô hiệu hóa).
  - `parseExamDraft(raw, context)` kiểm tra cấu trúc nghiêm ngặt: khớp `version === 1`, `testSlug`, `scopeKey`; lọc `answers` chỉ giữ key nằm trong `validQuestionNumbers` (của `visiblePassages` hiện tại) & value là string; lọc `flaggedQuestions` trong `validQuestionNumbers`; lọc `highlights` chỉ giữ `passageNumber` thuộc `validPassageNumbers`, `paragraphIndex` hợp lệ trong `paragraphCountsByPassage`, `startOffset >= 0`, `endOffset > startOffset`, `color` hợp lệ; `remainingSeconds` trong `[0, initialDurationSeconds]`; `activePassageNumber` & `activeQuestionNumber` hợp lệ theo `visiblePassages`. JSON hỏng trả `null` và dọn sạch key hỏng.
- **Điều kiện bật Hộp thoại Khôi phục (`hasMeaningfulDraftProgress`):**
  - Trả `true` **CHỈ KHI**: `draft.remainingSeconds > 0` **VÀ** `(answeredCount > 0 || draft.flaggedQuestions.length > 0 || draft.highlights.length > 0)` (với `answeredCount` chỉ đếm câu trả lời có `trim().length > 0`).
  - **Không** tính riêng thời gian trôi mà chưa có bất kỳ tương tác nào (vào trang ngồi chờ > 5s chưa làm/gắn cờ/highlight rồi reload -> KHÔNG hiện popup khôi phục).
- **An toàn Đồng hồ, `highlightIdSeqRef` & Dialog Cứng (`ResumeDraftDialog`):**
  - `ResumeDraftDialog` (`data-testid="resume-draft-dialog"`) đặt **`closedby="none"`** và chặn sự kiện `cancel` (`Escape`) để bắt buộc thí sinh chọn một trong 2 hành động rõ ràng (không cho vô tình đóng bằng `Escape` hoặc click nền):
    - **"Tiếp tục phiên đang làm"** (`data-testid="resume-draft-continue"`): khôi phục `answers`, `flaggedQuestions`, `highlights`, `remainingSeconds`, `activePassageNumber`, `activeQuestionNumber`; cập nhật `highlightIdSeqRef.current` lớn hơn mọi số ID `hl-(\d+)` đã khôi phục để tránh đụng ID khi tô mới; đóng dialog và **tính lại `endTimeMs = Date.now() + resumedRemainingSeconds * 1000`** để chạy tiếp đồng hồ.
    - **"Làm lại từ đầu"** (`data-testid="resume-draft-restart"`): xóa nháp trong `localStorage`, reset toàn bộ state về mặc định sạch sẽ (`answers = {}`, `flaggedQuestions = new Set()`, `highlights = []`, `remainingSeconds = initialDurationSeconds`, `activePassageNumber = initialPassageNumber`, `activeQuestionNumber = initialQuestionNumber`) và bắt đầu đếm ngược mới từ `Date.now() + initialDurationSeconds * 1000`.
  - Trong toàn bộ thời gian `ResumeDraftDialog` đang mở, `isTimerPaused = true` — đồng hồ **tạm dừng hoàn toàn**, không bị mất giây nào.

---

### D. Nút `"Nộp bài"`, Đóng băng Đồng hồ, Phân quyền Sau khi Nộp & Tách biệt `data-testid`
- **Nút `"Nộp bài"` trên `ExamTopbar`:**
  - Khi chưa nộp (`!isSubmitted`): hiển thị nút **`data-testid="submit-exam-btn"`** (`"Nộp bài"`).
  - Khi đã nộp (`isSubmitted`): chuyển thành nút **`data-testid="view-receipt-btn"`** (`"Đã nộp · Biên nhận"`) để mở lại Biên nhận Đã Nộp bài bất kỳ lúc nào.
- **Hộp thoại Xác nhận Nộp bài (`SubmitConfirmDialog` — `data-testid="submit-confirm-dialog"`):**
  - Hiển thị chính xác: số câu đã làm (`submit-summary-answered`), số câu bỏ trống (`submit-summary-unanswered`), số câu gắn cờ (`submit-summary-flagged`) và thời gian còn lại.
  - Nút **"Quay lại làm tiếp"** (`data-testid="submit-confirm-cancel"`) đóng hộp thoại để làm tiếp; nút **"Xác nhận nộp bài"** (`data-testid="submit-confirm-proceed"`) xác nhận nộp.
- **Đóng băng Đồng hồ & Phân quyền Sau khi Nộp (`isSubmitted = true`):**
  - **Nộp thủ công (`submitReason = "manual"`):** dừng hẳn `interval` đồng hồ ngay tức thì (`isTimerPaused = true`), **đóng băng `remainingSeconds`** tại đúng giá trị lúc nộp (tính `elapsedSeconds = initialDurationSeconds - remainingSeconds`) — đồng hồ tuyệt đối không đếm tiếp về `0` và không tự bật `timer-expired-dialog` về sau.
  - **Hết giờ (`00:00`, `submitReason = "expired"`):** tự đóng `SubmitConfirmDialog` (nếu đang mở), dừng đồng hồ ở `00:00`, đánh dấu `isSubmitted = true`, `submitReason = "expired"`.
  - Ở cả hai trường hợp: xóa nháp đang làm khỏi `localStorage` (`clearExamDraft`).
  - **Phân quyền tương tác sau khi nộp bài (`isSubmitted === true`):**
    - **KHÓA:** toàn bộ `<input>`, `<select>`, nút chọn `TFNG/YNNG/MCQ_SINGLE/MATCHING_INFORMATION`, checkbox `MCQ_MULTI`, nút gắn cờ `flag-question-N` (để giữ nguyên số liệu Biên nhận).
    - **KHÔNG KHÓA:** `QuestionPalette` (nhảy tới bất kỳ câu nào để rà soát), thanh chuyển `Passage 1/2/3`, tab Mobile `"Bài đọc"` / `"Câu hỏi"`, nút jump-to-slot, cỡ chữ `S/M/L/XL`, 3 themes (`light`/`warm`/`dark`), và đọc bài ở `PassagePane`.
- **Tách biệt `data-testid` giữa các Dialog & Banner (0 trùng ID/testid):**
  - Chỉ render dialog tương ứng với `submitReason` đang hoạt động, đồng thời tách biệt hoàn toàn mọi `data-testid`:
    1. **`timer-expired-dialog`** (khi `submitReason === "expired"`):
       - Nút đóng xem lại đề: `data-testid="expired-modal-dismiss"` (*"Đóng & xem lại đề"*)
       - Nút bắt đầu lượt mới: `data-testid="expired-modal-restart"` (*"Bắt đầu lượt mới"*)
       - Link về Kho đề: `data-testid="expired-modal-home"` (*"Quay lại Kho đề"* -> `<Link href="/">`)
    2. **`submission-receipt-dialog`** (khi `submitReason === "manual"`):
       - Nút đóng xem lại đề: `data-testid="receipt-dismiss-btn"` (*"Đóng & xem lại đề"*)
       - Nút bắt đầu lượt mới: `data-testid="receipt-restart-btn"` (*"Bắt đầu lượt mới"*)
       - Link về Kho đề: `data-testid="receipt-home-link"` (*"Quay lại Kho đề"* -> `<Link href="/">`)
    3. **`submitted-status-banner`** (hiện dưới Topbar khi đã nộp và người dùng đóng modal để xem lại đề):
       - Nút mở lại biên nhận: `data-testid="banner-view-receipt-btn"`
       - Nút bắt đầu lượt mới: `data-testid="banner-restart-btn"`

---

## 3. Tiêu chí Nghiệm thu Bắt buộc cho `@evaluator` (How it is tested)

| ID | Nhóm Kiểm thử | Kịch bản Kiểm thử | Kết quả Mong đợi (Bắt buộc PASS) |
| :--- | :--- | :--- | :--- |
| **TC-01** | Unit Test (`Vitest`) — Logic 13 Dạng bài, `countIeltsWords`, `MCQ_MULTI`, Draft & WCAG AA | Test `src/lib/exam-questions.ts` & `src/lib/exam-theme.ts`: (a) `countIeltsWords` & `checkWordLimit`: `"   "` -> `0`, `"..."` -> `0`, `"---"` -> `0`, `"bacteria ,"` -> `1`, `"1990s"` / `"25%"` / `"3.5"` / `"well-known"` / `"counter-illumination"` -> `1`, `"double-hulled outrigger"` -> `2`, và vượt ngưỡng `wordLimit`; (b) `toggleMcqMultiSelection(group, answers, toggledKey)` gồm chọn ngược thứ tự (`C` rồi `A` -> `["A", "C"]`), nén mảng khuyết giữa, khóa trần `limit` (fallback `questions.length`), bỏ qua khóa lạ & `isSubmitted === true`, bỏ chọn hết về rỗng; (c) `isQuestionAnswered` (`"   "` -> `false`), `computeSubmissionSummary`; (d) `getExamDraftStorageKey` (`full` vs `passage-2`), `parseExamDraft` (chống JSON hỏng, lọc câu/passage ngoài `visiblePassages`), `hasMeaningfulDraftProgress` (chỉ trôi thời gian với 0 tương tác -> `false`, `remainingSeconds === 0` -> `false`), `saveExamDraft` giả lập `QuotaExceededError` không ném lỗi; (e) kiểm toán WCAG AA `>= 4.5:1` cho `answeredInk`/`answeredBg`, `warningInk`/`warningBg`, `inputInk`/`inputBg` trên cả 3 themes. | 100% unit tests Vitest PASS (gồm cả test Sprint 1 & Sprint 2). |
| **TC-02** | E2E Playwright (`1440x900`) — Nhóm Điền từ & Cảnh báo Word Limit | Mở lần lượt đúng các đề thật: (a) `/practice/academic-full-test-01` cho `TABLE_COMPLETION` (`Q7` via `slot-input-7`), `SHORT_ANSWER` (`Q11` via `question-input-11`), và Passage 2 `FILL_BLANK` có `groupBody` (`Q25` via `slot-input-25`); (b) `/practice/ancient-obsidian-maritime-networks` cho `SUMMARY_COMPLETION` (`Q10` via `slot-input-10`); (c) `/practice/mycorrhizal-forest-communication` cho `FILL_BLANK` không `groupBody` (`Q11` via `question-input-11`); (d) Xác minh đồng bộ 2 chiều giữa `slot-input-N` và `question-input-N`, `data-active` trên `[data-slot-question="N"]`, nút `jump-to-slot-N`; (e) Nhập `"well-known bacteria"` (`2` từ, `wordLimit = 2`) -> **không** hiện cảnh báo; gõ thêm thành `"very luminous bacteria"` -> hiện cả `word-limit-warning-7` lẫn `slot-word-limit-warning-7` và **không** cắt chữ; xóa rỗng `""` -> cảnh báo biến mất và `palette-question-7` quay về `data-answered="false"`; nhập `"   "` -> vẫn `data-answered="false"`. | Cả 4 dạng điền từ nhập mượt trên đúng các đề thật, đồng bộ 2 chiều + nhảy slot chuẩn, `countIeltsWords` & xóa rỗng hoạt động chính xác. |
| **TC-03** | E2E Playwright — Nhóm Chọn đáp án & Khóa trần `MCQ_MULTI` | Trên `/practice/academic-full-test-01`: (a) `TFNG` (Q1–6) chọn, đổi và click lại để bỏ chọn; (b) `YNNG` (Q31–35) chọn, đổi, bỏ chọn và giữ đúng nhãn `YES/NO/NOT GIVEN`; (c) `MCQ_SINGLE` (Q27–30) chọn & bỏ chọn; (d) `MCQ_MULTI` (Q23–24, chọn 2 từ A–E): chọn ngược thứ tự **`C` trước rồi `A` sau** -> khi chỉ chọn `C` thì `palette-question-23` `data-answered="true"`, `24` `"false"`; chọn thêm `A` -> cả `23` & `24` `"true"`, `#question-23` nhận `A` & `#question-24` nhận `C`, các checkbox `B/D/E` bị `disabled`; kiểm tra nút `jump-to-mcq-multi-23`; bỏ chọn hết cả `A` và `C` -> `B/D/E` mở lại và cả `23` & `24` về `data-answered="false"`. | Cả 4 dạng chọn đáp án hoạt động mượt; `MCQ_MULTI` sắp thứ tự chuẩn `["A", "C"]`, khóa trần, bỏ chọn hết & đồng bộ Palette chuẩn xác. |
| **TC-04** | E2E Playwright — Nhóm Nối / Ghép (Cả 5 dạng) | Test trên `/practice/academic-full-test-01` (`MATCHING_HEADINGS` Q14–19, `MATCHING_FEATURES` Q20–22, `SUMMARY_WORD_BANK` Q36–40) và `/practice/ancient-obsidian-maritime-networks` (`MATCHING_INFORMATION` Q1–5, `MATCHING_SENTENCE_ENDINGS` Q6–9): (a) Cả 5 dạng hiển thị đầy đủ danh sách `sharedOptions` kèm chỉ báo `data-option-used="true"` + nhãn `Đã dùng: Câu ...` khi chọn (vẫn cho phép chọn lại tiêu đề ở `MATCHING_HEADINGS` hoặc tái sử dụng nhãn đoạn ở `MATCHING_INFORMATION`); (b) `SUMMARY_WORD_BANK` đồng bộ 2 chiều `slot-select-36` <-> `question-select-36` và nút `jump-to-slot-36`; (c) Xác minh **bỏ chọn về rỗng (`""`)** trên cả 5 dạng khiến `palette-question-N` quay về `data-answered="false"` và tắt chỉ báo `data-option-used` nếu không còn câu nào dùng. | Toàn bộ 5 dạng Matching thao tác mượt, đồng bộ chỉ báo dùng chung và bỏ chọn về rỗng hoạt động chuẩn trên cả 5 dạng. |
| **TC-05** | E2E Playwright — Đồng bộ 4 Trạng thái Question Palette & Tối ưu Scroll | Trả lời, gắn cờ (gồm tổ hợp **Active + Answered + Flagged**): kiểm tra `data-answered`, `data-active`, `data-flagged`, `palette-flag-dot-N`, bộ đếm `Đã làm X/N câu`. Đồng thời trên Mobile `390x844` cuộn cột Câu hỏi Passage 1 xuống `1000` -> sang tab `"Bài đọc"` -> bấm `palette-question-14` (Passage 2): kiểm tra `scrollTop` được reset về đầu Passage 2 trước khi cuộn mượt tới `#question-14` vào trong viewport. | 4 trạng thái & tổ hợp hiển thị rành mạch, đếm tổng chính xác, nhảy câu xuyên Passage/Tab không bị giật ngược từ `scrollTop` cũ. |
| **TC-06** | E2E Playwright — Lưu nháp (`localStorage`), Cô lập Scope & `ResumeDraftDialog` | (a) Mở `/practice/academic-full-test-01` dùng `page.clock`, chờ trôi `10s` với 0 tương tác (và thử nhập `"   "` trắng thuần) rồi `reload()` -> `resume-draft-dialog` **KHÔNG** xuất hiện; (b) Tô 1 highlight (chỉ highlight) -> `reload()` -> `resume-draft-dialog` **CÓ** xuất hiện; chọn Làm lại, sau đó trả lời 2 câu + gắn cờ 1 câu + tô highlight + tua `page.clock` 90s rồi `reload()`; (c) Khi `resume-draft-dialog` mở: nhấn `Escape` & click nền ngoài **không** đóng được (`closedby="none"`), đồng thời tua `page.clock.fastForward(30_000)` đồng hồ **không bị trừ giây**; (d) Bấm `resume-draft-continue`: khôi phục nguyên vẹn đáp án, flag, highlight, `activePassageNumber` và đồng hồ chạy tiếp từ giây đã lưu; tô thêm 1 highlight mới để kiểm tra `highlightIdSeqRef` không đụng ID cũ; (e) Mở `/practice/academic-full-test-01?passage=2` xác nhận không lẫn nháp Full Test; (f) Quay lại Full Test, reload -> bấm `resume-draft-restart` reset sạch; (g) Bơm JSON hỏng vào key draft -> reload không lỗi console/page. | Cô lập scope, điều kiện meaningful draft, dialog cứng + pause timer, tiếp tục không đụng ID highlight và fallback JSON hỏng đạt 100%. |
| **TC-07** | E2E Playwright — Nộp bài Thủ công, Đóng băng Đồng hồ, Phân quyền & Tự thu bài `00:00` | (a) Trên `ancient-obsidian-maritime-networks` dùng `page.clock`, trả lời 5 câu + gắn cờ 2 câu -> bấm `submit-exam-btn` -> `submit-confirm-dialog` hiện `5` đã làm / `8` bỏ trống / `2` gắn cờ -> bấm `submit-confirm-cancel` trả lời thêm 1 câu -> bấm `submit-exam-btn` -> `submit-confirm-proceed`: `submission-receipt-dialog` hiện `6` đã làm / `7` bỏ trống, tua thêm `page.clock.fastForward(1_300_000)` kiểm tra đồng hồ **đóng băng** ở thời điểm nộp & `timer-expired-dialog` **KHÔNG** bật lên; (b) Bấm `receipt-dismiss-btn`: ô nhập/chọn bị khóa (`disabled`), nhưng `QuestionPalette`, tab Mobile, cỡ chữ và 3 themes vẫn hoạt động bình thường; reload trang không hiện popup khôi phục; bấm `banner-restart-btn` để làm lượt mới sạch sẽ; (c) Tua `page.clock` về `00:00` khi đã trả lời 2 câu -> `timer-expired-dialog` mở đúng 1 lần (chứa `expired-modal-restart`, `expired-modal-dismiss`, `expired-modal-home`, **không** trùng `receipt-restart-btn`), input khóa, nháp xóa sạch, bấm `expired-modal-dismiss` đóng hẳn không mở lại, hoặc bấm `expired-modal-home` về `/`. | Cả 2 luồng nộp thủ công & `00:00` đóng băng đồng hồ, phân quyền chuẩn, `data-testid` tách biệt và tương thích 100% Sprint 2 `TC-07`. |
| **TC-08** | E2E Playwright (`1440x900` & `390x844`) — Responsive, 3 Themes WCAG AA & Zero Answer Leakage | Kiểm tra toàn bộ workspace, bảng `TABLE_COMPLETION`, `<input>`/`<select>` (`min-w-0 max-w-full`), `ExamTopbar` có nút `"Nộp bài"`, các modal (`ResumeDraft`, `SubmitConfirm`, `SubmissionReceipt`) trên cả `1440x900` và `390x844` ở 3 themes (`light`, `warm`, `dark`): `0` tràn ngang (`scrollWidth <= clientWidth`), đo contrast thực tế trong trình duyệt đạt `>= 4.5:1` cho `answered` / `wordLimitWarning` / `input` & vòng `Active` sáng rõ trên `dark`; quét HTML, RSC payload, DOM và `localStorage` xác nhận **Zero Answer Leakage**. | Responsive hoàn hảo Desktop & Mobile, 3 themes WCAG AA sắc nét, bảo mật phòng thi tuyệt đối 100%. |
| **TC-09** | Regression, Build & Console Health | Chạy `npx tsc --noEmit`, `npm run build`, `npm test`, `npm run test:e2e` (bao gồm `sprint1.spec.ts`, `sprint2.spec.ts`, `sprint3.spec.ts`); kiểm tra `0` console error, `0` page error, `0` failed requests. | `0` lỗi TypeScript/Build, `100%` test Sprint 1 + 2 + 3 PASS, `0` lỗi trình duyệt. |

---

## 4. Ngưỡng Chất lượng & Chữ ký Đồng thuận

- **Quality Bar bắt buộc:** Mọi trục phải đạt `>= 8/10`:
  - `Product Depth >= 8/10`
  - `Functionality >= 8/10`
  - `Visual Design >= 8/10`
  - `Code Quality >= 8/10`
- **Chữ ký đồng thuận:**
  - `@generator`: [x] Đã rà soát đầy đủ `spec.md`, `AGENTS.md`, cấu trúc 13 dạng câu hỏi trong `data/tests/*.json`, 2 ghi nhận Sprint 2 và cập nhật trọn vẹn **11 điểm phản biện** từ `@evaluator` (`Status: DRAFT`), sẵn sàng nhận ký duyệt `APPROVED`.
  - `@evaluator`: [x] Đã kiểm tra lại đầy đủ 11 điểm phản biện, tính tương thích `data/tests/*.json`, `sprint1.spec.ts`, `sprint2.spec.ts` và ký duyệt **APPROVED**.


