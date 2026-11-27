# SPRINT CONTRACT — Sprint 4: Chấm điểm Tự động Chuẩn IELTS, Quy đổi Band Score & Tổng quan Kết quả

- **Status:** APPROVED *(đã được `@evaluator` rà soát & ký duyệt; `@generator` được phép triển khai Sprint 4 trong phạm vi hợp đồng)*
- **Target Quality Bar:** `>= 8/10` trên cả 4 trục (`Product Depth`, `Functionality`, `Visual Design`, `Code Quality`)
- **Retry Budget:** Tối đa `3` vòng lặp sửa lỗi cho Sprint 4
- **File Scope (Phạm vi mã nguồn & CSDL Sprint 4):**
  - `prisma/schema.prisma` *(bổ sung enum `SubmitReason` và các cột lưu trữ đầy đủ lượt nộp bài cho model `Attempt`; chạy `npx prisma db push` đồng bộ cả `prisma/dev.db` và `prisma/test.db`)*
  - `src/lib/ielts-types.ts` *(bổ sung các kiểu dữ liệu dùng chung cho chấm điểm & kết quả: `SubmitReasonValue`, `QuestionGradingStatus`, `GradedQuestionDetail`, `PassageBreakdownItem`, `QuestionTypeBreakdownItem`, `GradedAttemptResult`, `AttemptResultDTO`, `SubmitAttemptRequestDTO`, `SubmitAttemptResponseDTO`, `MAX_ATTEMPT_PAYLOAD_BYTES`)*
  - `src/lib/grader.ts` *(module chấm điểm thuần phía server — 0 phụ thuộc Prisma/Next.js để unit-test độc lập: `normalizeIeltsAnswer`, đối chiếu đa biến thể `acceptedAnswers`, kiểm soát `wordLimit` bắt buộc, chấm điểm độc lập & chống trùng cho `MCQ_MULTI`, chỉ chấm các câu thuộc `visiblePassages`, bảng quy đổi Band Score `0.0–9.0` đủ `0..40`, quy đổi tỷ lệ minh bạch sang Band ước lượng cho Single Passage / luyện riêng 1 Passage, thống kê theo Passage & từng `QuestionType`)*
  - `src/lib/attempt-service.ts` *(Zod schema validate payload & cross-check `mode` <-> `passageNumber`, truy vấn đề + đáp án từ SQLite trên server, lọc/chuẩn hóa `flaggedQuestions` & `highlights`, gọi `grader.ts`, lưu `Attempt` `COMPLETED` xuống SQLite, và hàm `getAttemptResultById` phục vụ `GET /api/attempts/[attemptId]` & SSR `/result/[attemptId]`)*
  - `src/app/api/attempts/route.ts` *(`POST /api/attempts` trả `201`, `400`, `404`, `413`)*
  - `src/app/api/attempts/[attemptId]/route.ts` *(`GET /api/attempts/[attemptId]` trả `200`, `404`)*
  - `src/components/practice/exam-topbar.tsx` *(gỡ `view-receipt-btn` / `onOpenReceipt` placeholder của Sprint 3; hiển thị trạng thái khóa/đang chấm điểm trên nút nộp bài khi `isSubmitting || isSubmitted`)*
  - `src/components/practice/practice-workspace.tsx` & `src/components/practice/exam-dialogs.tsx` *(gỡ `SubmissionReceiptDialog` & `submitted-status-banner` placeholder Sprint 3; kết nối nộp bài thật qua `POST /api/attempts` cho cả nộp thủ công lẫn tự thu bài `00:00`; mutex chống race condition giữa manual submit & `00:00`; khóa `SubmitConfirmDialog` khi `isSubmitting === true`; biến `TimerExpiredDialog` thành modal cứng `closedby="none"` chỉ hiển thị đang tự thu bài hoặc nhánh lỗi `expired-retry-submit-btn`; chỉ gọi `clearExamDraft` sau khi `POST /api/attempts` trả `201`)*
  - `src/app/result/[attemptId]/page.tsx`, `src/app/result/[attemptId]/not-found.tsx` & `src/components/result/result-overview-client.tsx` *(trang Tổng quan Kết quả đọc từ SQLite bền vững sau F5, `404` lịch sự, Band Score `tabular-nums`, format `submittedAt` deterministic theo `Asia/Ho_Chi_Minh`, breakdown Passage & QuestionType chỉ gắn nhãn yếu nhất khi có dạng `accuracyPercent < 100`, bảng đối chiếu 1 DOM đáp ứng dùng `min-w-0 [overflow-wrap:anywhere]` kèm bộ lọc `Tất cả / Chỉ câu sai / Bỏ trống / Gắn cờ`)*
  - Các file kiểm thử:
    - `tests/unit/grader.test.ts` *(Unit tests Vitest toàn diện cho `src/lib/grader.ts`)*
    - `tests/integration/db-seed-and-api.test.ts` *(bổ sung Integration tests cho `POST /api/attempts` `201/400/404/413`, `GET /api/attempts/[attemptId]` `200/404`, dọn sạch `Attempt` tạo ra trên `test.db`, và xác nhận không hồi quy Zero Answer Leakage trên `/api/tests` & `/api/tests/[slug]`)*
    - `tests/e2e/sprint2.spec.ts` & `tests/e2e/sprint3.spec.ts` *(nâng cấp `TC-07` theo hành vi nộp bài & tự thu bài `00:00` thật của Sprint 4, đồng thời bổ sung dọn sạch bảng `Attempt` trên `prisma/test.db` để `sprint1..4.spec.ts` chạy độc lập theo mọi thứ tự)*
    - `tests/e2e/sprint4.spec.ts` *(E2E Playwright toàn diện trên `1440x900` & `390x844`, dọn sạch bảng `Attempt` trên `prisma/test.db` trước/sau khi chạy để bảo toàn tính độc lập thứ tự với `sprint1.spec.ts`)*

---

## 1. Ranh giới Phạm vi & Bảo toàn Tính tương thích

### A. Trong Phạm vi Sprint 4 (`In Scope`)
1. **Mở rộng CSDL `Attempt` (`prisma/schema.prisma`)**: Lưu trữ đầy đủ trạng thái lượt thi (`COMPLETED`), `mode`, `passageNumber`, `submitReason`, `timeSpentSeconds`, `accuracyPercent`, `isEstimatedBand`, `answersJson`, `flaggedJson`, `highlightsJson`, `gradedDetailsJson`.
2. **Module Chấm điểm Chuẩn IELTS (`src/lib/grader.ts`)**: Thực thi thuần phía server mọi quy tắc chuẩn hóa, đa biến thể đáp án, ràng buộc `wordLimit`, chấm độc lập `MCQ_MULTI`, chỉ chấm câu thuộc `visiblePassages`, quy đổi Band Score `0.0–9.0` (Full Test) và Band ước lượng minh bạch (Single Passage / `?passage=N`), phân tích theo Passage và từng `QuestionType`.
3. **API Routes `POST /api/attempts` & `GET /api/attempts/[attemptId]`**: Kiểm duyệt giới hạn dung lượng (`413`), JSON/schema/cross-field `mode` <-> `passageNumber` chặt chẽ bằng Zod (`400`), kiểm tra tồn tại đề (`404`), chấm điểm hoàn toàn phía server (`201`), trả kết quả chi tiết (`200`/`404`). Bảo toàn tuyệt đối **Zero Answer Leakage** trên `GET /api/tests`, `GET /api/tests/[slug]` và `/practice/[slug]`.
4. **Kết nối Luồng Nộp bài thật tại `/practice/[slug]`**: Gỡ bỏ UI biên nhận tạm thời của Sprint 3; gọi `POST /api/attempts` ở cả hai nhánh nộp thủ công (`SubmitConfirmDialog`) và hết giờ `00:00` (`TimerExpiredDialog` cứng), mutex chống double-submit & race condition, chỉ gọi `clearExamDraft` sau khi API trả `201`, bảo toàn nháp `localStorage` & cho phép thử lại khi lỗi mạng/server, chuyển hướng `/result/[attemptId]` khi `201`.
5. **Trang Tổng quan Kết quả (`/result/[attemptId]`)**: SSR đọc trực tiếp từ SQLite (tồn tại bền vững sau F5), trang `404` lịch sự khi `attemptId` không tồn tại, hiển thị Band Score (`tabular-nums`, gắn nhãn minh bạch nếu là Band ước lượng), tổng điểm, `%` chính xác, thời gian làm bài thực tế (`mm:ss`), 2 khối phân tích theo Passage & Dạng câu hỏi, bảng đối chiếu toàn bộ câu trả lời kèm bộ lọc (`Tất cả`, `Chỉ câu sai`, `Bỏ trống`, `Gắn cờ`), nút `"Quay lại Kho đề"` và `"Làm lại đề này"`.

### B. Ngoài Phạm vi Sprint 4 (`Out of Scope` — dành cho Sprint 5 & Sprint 6)
- **Thuộc Sprint 5:** Giao diện Review 2 cột giữ highlight cá nhân trên văn bản bài đọc, hiển thị `explanation` chi tiết, nút **"Xem dẫn chứng"** tự chuyển Passage & cuộn mượt tới câu văn `evidenceQuote` được tô sáng đặc biệt.
- **Thuộc Sprint 6:** Trang `/history` liệt kê toàn bộ lịch sử làm bài, biểu đồ xu hướng Band Score tích lũy và thống kê tổng hợp điểm yếu theo dạng câu hỏi qua nhiều lần thi; gắn liên kết điều hướng Lịch sử trên `StudioHeader`. *(Lưu ý: `listTestsFromDb` ở trang chủ `/` từ Sprint 1 đã tự đọc các `Attempt` `COMPLETED` để hiển thị trạng thái `Đã làm · Band X.X`, không làm thay đổi hợp đồng Sprint 1).*

### C. Gỡ Placeholder Sprint 3, Nâng cấp `TC-07` (`sprint2.spec.ts` / `sprint3.spec.ts`) & Cô lập `Attempt`
1. **Gỡ bỏ hoàn toàn UI placeholder Sprint 3:**
   - Xóa `SubmissionReceiptDialog` khỏi `src/components/practice/exam-dialogs.tsx`.
   - Xóa `submitted-status-banner`, `receiptDialogDismissed`, `submittedElapsedSeconds` khỏi `src/components/practice/practice-workspace.tsx`.
   - Xóa `view-receipt-btn` và prop `onOpenReceipt` khỏi `src/components/practice/exam-topbar.tsx`; nút `submit-exam-btn` chuyển sang trạng thái khóa + `"Đang chấm điểm..."` khi `isSubmitting || isSubmitted`.
   - Chuyển `TimerExpiredDialog` (`data-testid="timer-expired-dialog"`) thành modal cứng (`closedby="none"`, `allowLightDismiss: false`, `preventCancel: true`, bỏ `expired-modal-dismiss` & `expired-modal-restart` để tránh kẹt trên màn hình khóa): chỉ hiển thị trạng thái `"Đang tự động thu bài & chấm điểm..."` khi request đang chạy, hoặc hiển thị `expired-submit-error`, `expired-retry-submit-btn` (`"Thử nộp lại"`) và `expired-modal-home` (`"Quay lại Kho đề"`) nếu request lỗi.
2. **Nâng cấp kiểm thử `TC-07` trên `sprint2.spec.ts` & `sprint3.spec.ts`:**
   - `tests/e2e/sprint2.spec.ts` (`TC-07`): Giữ nguyên kiểm tra `20:00`, ẩn/hiện giây (`20 phút`), mốc `<10m` (`warning`, `09:50`), `<2m` (`critical`, `01:40`, `2 phút`, `< 1 phút`), chạm `00:00` (`expired`) -> xác minh ô nhập bị khóa ngay lúc `00:00`, `POST /api/attempts` (`submitReason: "expired"`) được gọi **đúng 1 lần**, nháp `localStorage` bị xóa, điều hướng sang `/result/[attemptId]` hiển thị `result-expired-notice`, và nút `result-back-home-link` (`"Quay lại Kho đề"`) đưa về `/`.
   - `tests/e2e/sprint3.spec.ts` (`TC-07`): Giữ nguyên kiểm tra `submit-exam-btn` -> `submit-confirm-dialog` (`5/13 câu`, `8 câu`, `2 câu`) -> `submit-confirm-cancel` -> chọn thêm Q6 -> `submit-confirm-proceed` -> xác minh `POST /api/attempts` được gọi **đúng 1 lần** (`201`), xóa nháp `localStorage` (quay lại `/practice/ancient-obsidian-maritime-networks` không còn `resume-draft-dialog`), điều hướng sang `/result/[attemptId]` hiển thị `result-manual-notice`, `result-raw-score` = `6/13` câu đúng (`6 Đúng · 0 Sai · 7 Bỏ trống` vì `Q1..Q6` trên đề Obsidian là đáp án đúng), thời gian `01:00`, bấm `"Làm lại đề này"` mở lại phòng thi sạch (`20:00`, ô nhập mở khóa); sau đó kiểm tra tiếp nhánh `00:00` khóa input ngay lập tức, gửi **đúng 1** `POST /api/attempts`, xóa nháp `localStorage` và điều hướng sang `/result/[attemptId]`.
3. **Cô lập tuyệt đối bảng `Attempt` trên `prisma/test.db` và `prisma/dev.db`:**
   - Giữ nguyên **100% không sửa đổi** `tests/e2e/sprint1.spec.ts` (nơi `TC-05` yêu cầu 0 `Attempt` `COMPLETED` trên `prisma/test.db` khi kiểm tra bộ lọc `"Đã làm"`).
   - Chốt cơ chế dọn sạch bảng `Attempt` trên `prisma/test.db` bằng `beforeAll` + `afterAll` (và `try/finally` ở các test tạo `Attempt`) trong **cả** `tests/e2e/sprint2.spec.ts`, `tests/e2e/sprint3.spec.ts`, `tests/e2e/sprint4.spec.ts` và các test tạo `Attempt` trong `tests/integration/db-seed-and-api.test.ts` (chạy `prisma.attempt.deleteMany()` với `DATABASE_URL="file:./test.db"`). Nhờ đó `sprint1..4.spec.ts` chạy độc lập theo **bất kỳ thứ tự nào** đều PASS 100%.
   - **Tách biệt & làm sạch `prisma/dev.db`:** Vitest và Playwright luôn chạy cô lập trên `prisma/test.db`. Sau khi hoàn thành mọi kiểm định trực tiếp `/browser` trên `prisma/dev.db`, toàn bộ bản ghi `Attempt` thử nghiệm (và mọi đề import thử nếu có) phải được dọn sạch để `prisma/dev.db` giữ nguyên trạng thái gốc sạch sẽ (`3` đề mẫu `isSeeded = true`, `0` bản ghi `Attempt` thử nghiệm).

---

## 2. Đặc tả Kỹ thuật & Trải nghiệm Sản phẩm (What gets built)

### A. Mở rộng Schema `Attempt` (`prisma/schema.prisma`)
Bổ sung enum và các trường sau vào `model Attempt`:
```prisma
enum SubmitReason {
  MANUAL
  EXPIRED
}

model Attempt {
  id                String        @id @default(cuid())
  testId            String
  mode              TestMode
  passageNumber     Int?
  status            AttemptStatus @default(IN_PROGRESS)
  submitReason      SubmitReason  @default(MANUAL)
  score             Int?
  totalQuestions    Int
  accuracyPercent   Float         @default(0)
  bandScore         Float?
  isEstimatedBand   Boolean       @default(false)
  timeSpentSeconds  Int           @default(0)
  answersJson       String        @default("{}")
  flaggedJson       String        @default("[]")
  highlightsJson    String        @default("[]")
  gradedDetailsJson String        @default("[]")
  startedAt         DateTime      @default(now())
  submittedAt       DateTime?

  test Test @relation(fields: [testId], references: [id], onDelete: Cascade)

  @@index([testId, submittedAt])
  @@index([status, submittedAt])
}
```
- Sau khi sửa `prisma/schema.prisma`, chạy `npx prisma generate`, `npx prisma db push` cho cả `DATABASE_URL="file:./dev.db"` và `DATABASE_URL="file:./test.db"`, đảm bảo cả 2 file DB đều giữ nguyên 3 đề mẫu sạch (`isSeeded = true`).

---

### B. Module Chấm điểm Thuần Phía Server (`src/lib/grader.ts`)

1. **Chuẩn hóa chuỗi đáp án (`normalizeIeltsAnswer(input: string): string`):**
   - Áp dụng `normalizeWhitespaceAndQuotes(input)` (quy đổi `\r\n\t\u00A0` và khoảng trắng kép thành 1 dấu cách, trim 2 đầu, chuẩn hóa smart double quotes `“”„‟` -> `"`, smart single quotes/apostrophes `‘’‚‛` -> `'`, en/em-dash `–—` -> `-`), sau đó chuyển `.toLowerCase()`.
   - **Bảo toàn ký tự học thuật:** Không strip nhầm `%`, `.`, `-`, `'` để giữ nguyên chính xác giá trị như `"25%"`, `"3.5"`, `"well-known"`, `"counter-illumination"`, `"bacteria's"` (đồng nhất 100% với `countIeltsWords` & `wordLimit`).
   - Đảm bảo `"  Space Junk "` === `"space junk"`, `"counter–illumination"` === `"counter-illumination"`, `"Bacteria’s"` === `"bacteria's"`.

2. **Phạm vi chấm & Quy tắc kiểm tra theo từng nhóm câu hỏi:**
   - **Giới hạn phạm vi (`visiblePassages`):** `gradeTestAttempt` **chỉ** duyệt và chấm các câu hỏi thuộc `visiblePassages` (VD: nếu `passageNumber = 2`, chỉ chấm Câu `14–26`, bỏ qua hoàn toàn mọi key ngoài phạm vi trong `answers` / `flaggedQuestions`).
   - **Trạng thái Bỏ trống (`UNANSWERED`):** Khi `typeof userAnswer !== "string"` hoặc `normalizeWhitespaceAndQuotes(userAnswer).length === 0`. Luôn chấm `isCorrect: false`, `status: "UNANSWERED"`.
   - **Nhóm Điền từ (`FILL_BLANK`, `SUMMARY_COMPLETION`, `TABLE_COMPLETION`, `SHORT_ANSWER`):**
     - Tính `wordCount = countIeltsWords(userAnswer)` (từ nối gạch ngang như `"well-known"` tính 1 từ).
     - Kiểm tra **Word Limit**: nếu `group.wordLimit !== null && group.wordLimit >= 1 && wordCount > group.wordLimit`, đánh dấu `exceededWordLimit = true` và **bắt buộc chấm `isCorrect: false`, `status: "INCORRECT"`** (không cần xét khớp chuỗi).
     - Nếu `wordCount <= wordLimit` (hoặc không có `wordLimit`): so sánh `normalizeIeltsAnswer(userAnswer)` với từng phần tử trong `question.acceptedAnswers` sau khi chuẩn hóa qua `normalizeIeltsAnswer`. Khớp bất kỳ biến thể nào (`["colour", "color", "the colour"]`, `["ten minutes", "10 minutes"]`, `["luminous bacteria", "bacteria"]`) -> `isCorrect: true`, `status: "CORRECT"`.
   - **Nhóm Chọn đáp án đơn & Nối thông tin (`TFNG`, `YNNG`, `MCQ_SINGLE`, `MATCHING_HEADINGS`, `MATCHING_INFORMATION`, `MATCHING_FEATURES`, `MATCHING_SENTENCE_ENDINGS`, `SUMMARY_WORD_BANK`):**
     - So sánh `normalizeIeltsAnswer(userAnswer)` với từng biến thể trong `question.acceptedAnswers` (không phân biệt hoa/thường, phân biệt rành mạch `TRUE/FALSE` với `YES/NO`).
   - **Nhóm Chọn nhiều đáp án (`MCQ_MULTI`, cụm `startQuestion..endQuestion`):**
     - Tập đáp án chuẩn của cụm (`groupAcceptedAnswers`): thu thập các khóa đáp án chuẩn duy nhất từ toàn bộ câu trong nhóm theo thứ tự ưu tiên `sharedOptions` (hoặc thứ tự câu hỏi), VD: `Q23: ["A"], Q24: ["C"]` -> pool `["A", "C"]`.
     - Duyệt tuần tự từng câu `q` trong nhóm (từ `startQuestion` đến `endQuestion`), giới hạn tối đa `limit = group.multiSelectCount ?? group.questions.length` ý được tính điểm, dùng `creditedKeys = new Set<string>()` để chống chấm đúp nếu API nhận đáp án trùng nhau (VD `{ 23: "C", 24: "C" }`):
       - Nếu `userAnswer` rỗng -> `status: "UNANSWERED"`, `isCorrect: false`.
       - Nếu `normKey = normalizeIeltsAnswer(userAnswer)` nằm trong pool đáp án chuẩn của nhóm **và** chưa nằm trong `creditedKeys` **và** `creditedKeys.size < limit`:
         - Thêm `normKey` vào `creditedKeys`, chấm `isCorrect: true`, `status: "CORRECT"`.
       - Ngược lại (chọn phương án nhiễu như `"E"`, hoặc chọn lặp lại khóa đã được cộng điểm ở câu trước) -> `isCorrect: false`, `status: "INCORRECT"`.
     - Đảm bảo chọn đúng `1/2` phương án hợp lệ được `1` điểm, chọn `2/2` được `2` điểm **hoàn toàn không phụ thuộc thứ tự** (`C, E` hay `E, C` hay `C, A` đều chấm đúng công bằng).
     - Gắn `groupAcceptedAnswers` (VD `["A", "C"]`) lên `GradedQuestionDetail` của từng câu thuộc nhóm `MCQ_MULTI` để bảng kết quả hiển thị minh bạch lý do Đúng/Sai.

3. **Bảng Quy đổi Band Score IELTS Academic Reading (`0.0` – `9.0`):**
   - Hàm `scoreToIeltsBand(rawScore40: number): number` (clamp `0..40`):
     - `39–40` -> `9.0`, `37–38` -> `8.5`, `35–36` -> `8.0`, `33–34` -> `7.5`, `30–32` -> `7.0`, `27–29` -> `6.5`, `23–26` -> `6.0`, `19–22` -> `5.5`, `15–18` -> `5.0`, `13–14` -> `4.5`, `10–12` -> `4.0`, `8–9` -> `3.5`, `6–7` -> `3.0`, `4–5` -> `2.5`, `3` -> `2.0`, `2` -> `1.5`, `1` -> `1.0`, `0` -> `0.0`.
   - **Full Test (`mode === "FULL_TEST" && passageNumber === null && totalQuestions === 40`):**
     - `isEstimatedBand = false`, `equivalentScore40 = score`, `bandScore = scoreToIeltsBand(score)`.
   - **Single Passage / Luyện riêng 1 Passage (`SINGLE_PASSAGE` hoặc `passageNumber !== null`, `totalQuestions` thường `13–14`):**
     - `isEstimatedBand = true`
     - `equivalentScore40 = totalQuestions > 0 ? Math.max(0, Math.min(40, Math.round((score / totalQuestions) * 40))) : 0`
     - `bandScore = scoreToIeltsBand(equivalentScore40)`.
   - **Tỷ lệ chính xác (`accuracyPercent`):**
     - `totalQuestions > 0 ? Math.round((score / totalQuestions) * 1000) / 10 : 0` (làm tròn 1 chữ số thập phân, VD `69.2`, `100`, `0`).

4. **Thống kê chi tiết:**
   - `passageBreakdown`: tổng hợp `totalQuestions`, `correctCount`, `incorrectCount`, `unansweredCount`, `accuracyPercent` cho từng Passage trong `visiblePassages`.
   - `questionTypeBreakdown`: tổng hợp `questionType`, `label`, `shortLabel`, `categoryVi`, `totalQuestions`, `correctCount`, `incorrectCount`, `unansweredCount`, `accuracyPercent` cho từng dạng câu hỏi xuất hiện trong `visiblePassages` (sắp theo thứ tự xuất hiện đầu tiên trong đề).

---

### C. Service & API Routes (`POST /api/attempts`, `GET /api/attempts/[attemptId]`) & Bảo mật

1. **`POST /api/attempts` (`src/app/api/attempts/route.ts`):**
   - **Kiểm soát kích thước & cú pháp JSON trước khi parse:**
     - Giới hạn dung lượng tối đa `MAX_ATTEMPT_PAYLOAD_BYTES = 1024 * 1024` (1 MB): kiểm tra cả `Content-Length` header lẫn `rawBytes.byteLength` thực tế; vượt ngưỡng -> **`413 Payload Too Large`**.
     - Body rỗng, JSON sai cú pháp, hoặc giá trị gốc không phải plain JSON object (`[]`, `null`, chuỗi, số, boolean) -> **`400 Bad Request`** (`{ error, errors }`), tuyệt đối **không `500`**.
   - **Zod Schema kiểm duyệt chặt chẽ từng trường:**
     - `testSlug`: string trim `min(1).max(120)`.
     - `mode`: `z.enum(TEST_MODES).optional()` (`"FULL_TEST"` | `"SINGLE_PASSAGE"`).
     - `passageNumber`: `z.number().int().positive().nullable().optional().default(null)`.
     - `submitReason`: `z.enum(["manual", "expired", "MANUAL", "EXPIRED"]).optional().default("manual")`.
     - `timeSpentSeconds`: `z.number().int().min(0).max(86400)`.
     - `answers`: `z.record(z.string(), z.string().max(1000))` với tối đa **`<= 100` keys** (vượt quá 100 keys hoặc giá trị > 1000 ký tự hoặc không phải string -> **`400`**).
     - `flaggedQuestions`: `z.array(z.number().int().positive()).max(100).optional().default([])`.
     - `highlights`: `z.array(...)` độ dài **`<= 500`**, mỗi item bắt buộc có `id` string `1..120`, `passageNumber` int >= 1, `paragraphIndex` int >= 0, `startOffset` int >= 0, `endOffset` int > `startOffset`, `color` thuộc `"yellow" | "mint" | "rose"` (vi phạm -> **`400`**).
   - **Kiểm tra tồn tại đề & Cross-check `mode` <-> `passageNumber`:**
     - Không tìm thấy `Test` theo `testSlug` -> **`404 Not Found`**.
     - Quy tắc ánh xạ 3 trường hợp hợp lệ & từ chối sai phạm (`400`):
       1. **`test.mode === "FULL_TEST"` & làm cả đề (`passageNumber === null`):**
          - Nếu client gửi `mode === "SINGLE_PASSAGE"` mà thiếu `passageNumber` (`null`) -> **`400`**.
          - Lưu SQLite: `Attempt.mode = "FULL_TEST"`, `Attempt.passageNumber = null`, `isEstimatedBand = false`.
       2. **`test.mode === "FULL_TEST"` & luyện riêng 1 Passage (`passageNumber = N`):**
          - Nếu client gửi `mode === "FULL_TEST"` kèm `passageNumber !== null` -> **`400`**.
          - Nếu `passageNumber` không khớp bất kỳ passage nào trong `1..test.passages.length` -> **`400`**.
          - Lưu SQLite: `Attempt.mode = "SINGLE_PASSAGE"`, `Attempt.passageNumber = N`, `isEstimatedBand = true`.
       3. **`test.mode === "SINGLE_PASSAGE"` (đề Passage lẻ độc lập):**
          - Nếu client gửi `mode === "FULL_TEST"` -> **`400`**.
          - Nếu `passageNumber !== null && passageNumber !== 1` (VD `2`, `99`) -> **`400`**.
          - Lưu SQLite: `Attempt.mode = "SINGLE_PASSAGE"`, `Attempt.passageNumber = null`, `isEstimatedBand = true`.
   - Clamp `timeSpentSeconds` về `[0, effectiveMaxDurationSeconds]`.
   - Lọc `flaggedQuestions` chỉ giữ câu thuộc `visiblePassages`; lọc `highlights` chỉ giữ passage/paragraph hợp lệ trong `visiblePassages`.
   - Chấm điểm hoàn toàn phía server bằng `gradeTestAttempt(...)`, lưu `Attempt` (`status: "COMPLETED"`, `submittedAt: now`) vào SQLite và trả **`201 Created`**: `{ attemptId, result }`.

2. **`GET /api/attempts/[attemptId]` (`src/app/api/attempts/[attemptId]/route.ts`):**
   - Tìm `Attempt` theo `id = attemptId` (kèm thông tin `Test`: `slug`, `title`, `source`, `topic`, `mode`, `durationSeconds`).
   - Không tìm thấy hoặc `status !== "COMPLETED"` -> **`404 Not Found`** (`{ error }`).
   - Trả **`200 OK`** với `{ result: AttemptResultDTO }`.

3. **Zero Answer Leakage:**
   - Tuyệt đối không sửa đổi `GET /api/tests`, `GET /api/tests/[slug]` hay SSR `/practice/[slug]`. Đáp án chuẩn, giải thích và `evidenceQuote` tiếp tục chỉ nằm phía server trong suốt thời gian làm bài.

---

### D. Kết nối Luồng Nộp bài thật tại `/practice/[slug]` (`PracticeWorkspace`, `ExamTopbar`, `ExamDialogs`)

1. **Mutex Chống Race Condition & Double-Submit:**
   - Dùng `submitLockRef` (ref đồng bộ) chặn mọi lời gọi song song vào `submitAttemptToServer` (kể cả khi người dùng bấm nộp đúng tích tắc `00:00`, hoặc double-click `submit-confirm-proceed`).
   - Dùng `autoSubmitTriggeredRef` đảm bảo interval `250ms` / `visibilitychange` tại `00:00` chỉ tự kích hoạt `submitAttemptToServer("expired", initialDurationSeconds)` **đúng 1 lần**.
   - `isTimerPaused` bao gồm `isSubmitting` (`pendingResumeDraft !== null || isSubmitted || isSubmitting || (submitConfirmOpen && submitError !== null)`), tạm dừng đồng hồ tức thì trong lúc gửi request.
   - `clearExamDraft(window.localStorage, draftStorageKey)` **CHỈ được gọi bên trong nhánh `res.ok` (`201`)** ngay trước `router.push(\`/result/\${attemptId}\`)`. Khi API lỗi hoặc mạng đứt, **tuyệt đối không xóa nháp `localStorage`**, giữ nguyên đáp án & cho phép thử lại.
   - Khi API trả `201`, giữ nguyên trạng thái khóa/loading (`submitLockRef.current = true`, `isSubmitted = true`) cho tới khi `router.push` chuyển trang xong.

2. **Luồng Nộp thủ công (`SubmitConfirmDialog`):**
   - Bấm `"Nộp bài"` (`submit-exam-btn`) -> mở `SubmitConfirmDialog`.
   - Khi `isSubmitting === true`:
     - Đặt `allowLightDismiss: false`, `preventCancel: true`, `closedby="none"` và chặn `onCancel` để `Escape` / click nền ngoài **không thể đóng** hộp thoại trong lúc API đang chấm điểm.
     - Nút `submit-confirm-proceed` bị `disabled` và hiển thị `"Đang chấm điểm..."`; nút `submit-confirm-cancel` cũng bị `disabled`.
   - Gửi `POST /api/attempts` kèm `mode: selectedPassageNumber !== null || test.mode === "SINGLE_PASSAGE" ? "SINGLE_PASSAGE" : "FULL_TEST"`, `passageNumber: selectedPassageNumber` (với đề `SINGLE_PASSAGE` có thể gửi `null` hoặc `1`), `submitReason: "manual"`, `timeSpentSeconds`.
   - **Nếu API lỗi:** mở khóa `submitLockRef`, đặt `isSubmitting = false`, giữ `SubmitConfirmDialog` mở với cảnh báo `data-testid="submit-error-alert"` và nút `"Thử nộp lại"` (`submit-confirm-proceed`), giữ nguyên đáp án & nháp `localStorage`; nếu người dùng bấm `"Quay lại làm tiếp"` (`submit-confirm-cancel`), xóa `submitError`, đóng dialog và cho tiếp tục làm bài.

3. **Luồng Tự động thu bài khi hết giờ (`00:00` — `TimerExpiredDialog`):**
   - Khi chạm `00:00` (`!autoSubmitTriggeredRef.current && !submitLockRef.current`):
     - Đặt `autoSubmitTriggeredRef.current = true`, đóng `SubmitConfirmDialog` nếu đang mở, khóa ngay toàn bộ ô nhập/chọn/gắn cờ (`isSubmitted = true`, `submitReason = "expired"`), mở `TimerExpiredDialog` (`data-testid="timer-expired-dialog"`).
   - `TimerExpiredDialog` cấu hình cứng (`closedby="none"`, `allowLightDismiss: false`, `preventCancel: true`), không có nút dismiss gây kẹt màn hình khóa:
     - Đang gửi: hiển thị `"Đã hết thời gian làm bài (00:00)"` + `"Hệ thống đang tự động thu bài và chấm điểm..."`.
     - `201` thành công: xóa nháp `localStorage` và điều hướng ngay sang `/result/[attemptId]`.
     - API lỗi: giữ `TimerExpiredDialog` mở, hiển thị `data-testid="expired-submit-error"`, giữ nguyên nháp `localStorage`, hiển thị nút **`data-testid="expired-retry-submit-btn"`** (`"Thử nộp lại"`) cho phép người dùng bấm thử lại thủ công (trong khi timer interval không bắn lặp) và link `data-testid="expired-modal-home"` (`"Quay lại Kho đề"`).

---

### E. Trang Tổng quan Kết quả (`/result/[attemptId]`)

1. **Route & Xử lý lỗi `404`:**
   - Server Component `src/app/result/[attemptId]/page.tsx` (`force-dynamic`) truy vấn trực tiếp SQLite qua `getAttemptResultById(attemptId)`.
   - Nếu không tồn tại `attemptId` hoặc chưa hoàn thành -> gọi `notFound()` hiển thị `src/app/result/[attemptId]/not-found.tsx` (HTTP `404`, giữ `StudioHeader` & `StudioFooter`, thông báo tiếng Việt lịch sự kèm nút `"Quay lại Kho đề"` -> `/`).

2. **Bố cục & Thành phần Hiển thị (Focused Academic Studio, `0px` tràn ngang `1440x900` & `390x844`):**
   - **Header ngữ cảnh & Điều hướng:**
     - Tên đề thi, nguồn & chủ đề, huy hiệu chế độ (`Full Test` / `Passage lẻ` / `Passage N · từ Full Test`), thời điểm nộp bài format deterministic theo `Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", ... })` (tránh lệch timezone SSR/Client hydration mismatch).
     - Thông báo phương thức nộp: `data-testid="result-manual-notice"` hoặc `data-testid="result-expired-notice"`.
     - Hai nút hành động chính: **`"Quay lại Kho đề"`** (`data-testid="result-back-home-link"`, `<Link href="/">`) và **`"Làm lại đề này"`** (`data-testid="result-retry-link"`, `<Link href="/practice/...">` giữ đúng `?passage=N` nếu `testMode === "FULL_TEST" && passageNumber !== null`).
   - **Dải Thẻ Chỉ số Tổng quan (`tabular-nums`):**
     - **Band Score (`data-testid="result-band-score"`):** hiển thị `X.X` (`toFixed(1)`); nhãn `data-testid="result-band-type-label"` ghi rõ `"Band Score IELTS Academic"` (Full Test) hoặc `"Band ước lượng tương đương"` (Single Passage, kèm chú thích `≈ Y/40 câu`).
     - **Điểm số (`data-testid="result-raw-score"`):** `X/40` (hoặc `X/13` / `X/14`) kèm tổng hợp `X Đúng · Y Sai · Z Bỏ trống`.
     - **Độ chính xác (`data-testid="result-accuracy"`):** `XX.X%` (`toFixed(1)` hoặc số nguyên gọn, VD `10.0%` / `46.2%` / `100%`).
     - **Thời gian làm bài (`data-testid="result-time-spent"`):** `mm:ss` (`font-mono tabular-nums`), đối chiếu thời lượng chuẩn.
   - **Hai Khối Phân tích Trực quan (`lg:grid-cols-2`):**
     - **Theo từng Passage (`data-testid="result-passage-breakdown"`):** chỉ hiển thị các Passage thuộc phạm vi đã làm (`Passage 1 (1–13)`... hoặc duy nhất `Passage 2 (14–26)` khi làm `?passage=2`), số câu đúng/tổng, tỷ lệ `%` và thanh tiến độ trực quan.
     - **Theo từng Dạng Câu hỏi (`data-testid="result-question-type-breakdown"`):** hiển thị tên dạng bài chuẩn IELTS, số câu đúng/tổng, tỷ lệ `%`, thanh tiến độ theo ngưỡng màu ngữ nghĩa; **chỉ gắn nhãn `"Cần ôn luyện thêm"`** cho dạng câu hỏi yếu nhất khi tồn tại ít nhất 1 dạng có `accuracyPercent < 100` (nếu đạt 100% tất cả các dạng thì hiển thị tích cực `"Hoàn thành xuất sắc mọi dạng bài"`, không gắn nhãn yếu).
   - **Bảng Đối chiếu Toàn bộ Câu trả lời (`data-testid="result-answers-section"`):**
     - **Bộ lọc nhanh:** `result-filter-all`, `result-filter-incorrect`, `result-filter-unanswered`, `result-filter-flagged` (cập nhật tức thì kèm số đếm; hiển thị thông báo rỗng lịch sự khi không có câu nào khớp).
     - **Mỗi dòng/thẻ câu hỏi (`data-testid="result-question-row-N"`, `data-status="CORRECT|INCORRECT|UNANSWERED"`, `data-flagged="true|false"`):**
       - Dùng **1 cấu trúc DOM duy nhất** đáp ứng cả Desktop & Mobile (`min-w-0`), tuyệt đối không trùng `data-testid`.
       - Cột/vùng hiển thị đáp án của thí sinh (`data-testid="result-user-answer-N"`) bắt buộc gắn `min-w-0 [overflow-wrap:anywhere]` để chuỗi dài không khoảng trắng không bao giờ gây tràn ngang trên `390x844`.
       - Hiển thị đầy đủ: Số câu (`Câu N`), Passage (`P1/P2/P3`), Dạng bài, Đáp án của bạn (+ `result-word-limit-badge-N` nếu `exceededWordLimit`), Đáp án đúng (`result-accepted-answers-N`, gồm cả `groupAcceptedAnswers` cho `MCQ_MULTI`), Huy hiệu Gắn cờ (`result-flag-badge-N`), và Huy hiệu Trạng thái `Đúng` / `Sai` / `Bỏ trống` (`result-status-badge-N`).

---

## 3. Tiêu chí Nghiệm thu Bắt buộc cho `@evaluator` (How it is tested)

| ID | Nhóm Kiểm thử | Kịch bản Kiểm thử | Kết quả Mong đợi (Bắt buộc PASS) |
| :--- | :--- | :--- | :--- |
| **TC-01** | Unit Test (`Vitest`) — `src/lib/grader.ts` | Kiểm thử toàn diện hàm thuần trong `tests/unit/grader.test.ts`: (a) `normalizeIeltsAnswer`: trim khoảng trắng đầu/cuối/kép, smart quotes/en-dash, case-insensitive (`"  Space Junk "` === `"space junk"`), đồng thời test `"25%"`, `"3.5"`, `"well-known"`, `"counter–illumination"`, `"Bacteria’s"` khẳng định không strip nhầm `%`, `.`, `-`, `'` và đồng nhất với `countIeltsWords` + `wordLimit`; (b) đối chiếu đa biến thể `acceptedAnswers` (`["colour", "color", "the colour"]`, `["ten minutes", "10 minutes"]`); (c) **Word Limit**: nhập vượt `wordLimit` (VD 3 từ khi `wordLimit = 2`) trên `FILL_BLANK`/`SUMMARY_COMPLETION`/`TABLE_COMPLETION`/`SHORT_ANSWER` -> chấm **SAI** (`exceededWordLimit: true`, `isCorrect: false`), từ nối `"counter-illumination"` tính 1 từ hợp lệ; (d) `TFNG` vs `YNNG` không nhận nhầm nhãn; (e) `MCQ_MULTI` (Q23–24 `["A", "C"]`): chọn `["A", "C"]` -> 2/2, đảo thứ tự `["C", "A"]` -> 2/2, đúng 1/2 `["C", "E"]` hoặc `["E", "C"]` -> 1/2, chọn chỉ 1 câu `["C", ""]` -> 1/2, chọn trùng `["C", "C"]` -> chỉ được 1/2 (anti-duplicate), sai hết `["B", "D"]` -> 0/2; (f) `scoreToIeltsBand` toàn dải `0..40` (`0->0.0`, `1->1.0`, `2->1.5`, `3->2.0`, `4..5->2.5`, ..., `37..38->8.5`, `39..40->9.0`); (g) Single Passage `0..13` và `0..14` trả `isEstimatedBand: true` cùng tỷ lệ `%`; (h) chỉ chấm câu thuộc `visiblePassages` và tính chính xác `passageBreakdown` + `questionTypeBreakdown`. | 100% unit tests Vitest PASS (cùng toàn bộ test Sprint 1, 2, 3). |
| **TC-02** | Integration Test (`Vitest`) — API Routes & Zero Answer Leakage | Kiểm thử cô lập trên `prisma/test.db` (dọn sạch `Attempt` sau khi test) trong `tests/integration/db-seed-and-api.test.ts`: (a) `POST /api/attempts` với body > 1MB -> **`413`**; (b) `POST /api/attempts` với JSON hỏng / `[]` / `null` / chuỗi > 1000 ký tự / > 100 keys `answers` / > 500 `highlights` / `startOffset >= endOffset` / `color` lạ / `timeSpentSeconds = -1` / sai cross-check `mode` <-> `passageNumber` (`FULL_TEST` + `passageNumber: 2`, `SINGLE_PASSAGE` trên Full Test không `passageNumber`, `passageNumber: 99`, `passageNumber: 2` trên `SINGLE_PASSAGE`) -> **`400`**, không bao giờ `500`; (c) `POST /api/attempts` với `testSlug` không tồn tại -> **`404`**; (d) `POST /api/attempts` hợp lệ cho Full Test (`mode: FULL_TEST, passageNumber: null`), Single Passage trích từ Full Test (`mode: SINGLE_PASSAGE, passageNumber: 2`), và Passage lẻ độc lập -> **`201`** khớp SQLite; (e) `GET /api/attempts/[attemptId]` tồn tại -> **`200`**, không tồn tại -> **`404`**; (f) `GET /api/tests` & `GET /api/tests/[slug]` sau khi đã có `Attempt` vẫn bảo toàn **Zero Answer Leakage**. | Toàn bộ API integration tests PASS, `test.db` dọn sạch `Attempt`. |
| **TC-03** | E2E Playwright (`1440x900`) — Nộp bài thật & Chấm điểm chuẩn IELTS trên Full Test | Mở `/practice/academic-full-test-01`: điền hỗn hợp có chủ đích gồm đáp án đúng chuẩn (`Q1: TRUE`), đáp án có khoảng trắng thừa + sai hoa/thường (`Q7: "  lUminous  bActeria  "` -> **ĐÚNG**), biến thể chấp nhận (`Q12: "10 minutes"` -> **ĐÚNG**), câu điền từ **vượt Word Limit** (`Q8: "very bright counter-illumination light"` -> **SAI** dù chứa cụm đúng), `MCQ_MULTI` chọn 1 đúng 1 sai ngược thứ tự (`Q23–24`: chọn `C` và `E` -> **1/2 điểm**), câu sai (`Q2: TRUE`), gắn cờ (`Q2`, `Q4`), để trống các câu còn lại -> bấm `submit-exam-btn` -> `submit-confirm-proceed` -> điều hướng sang `/result/[attemptId]`. | Điểm tổng = `4/40`, Band Score hiển thị `2.5`, nhãn `Band Score IELTS Academic`, `10.0%`, bảng đối chiếu & 2 breakdown hiển thị chính xác từng trạng thái. |
| **TC-04** | E2E Playwright — Single Passage (`ancient-obsidian` & `?passage=2`), Band ước lượng, Bộ lọc & F5 | Kiểm chứng **cả 2 kịch bản**: (a) `/practice/ancient-obsidian-maritime-networks` (`13` câu): trả lời đúng vài câu, sai vài câu, bỏ trống vài câu, gắn cờ 2 câu -> nộp bài -> `/result/[attemptId]` hiển thị `isEstimatedBand` (`"Band ước lượng tương đương"`), `%`, `mm:ss`; kiểm tra cả 4 bộ lọc (`Tất cả`, `Chỉ câu sai`, `Bỏ trống`, `Gắn cờ`), bấm **`page.reload()` (F5)** xác nhận dữ liệu giữ nguyên 100% từ SQLite; bấm `"Làm lại đề này"` về đúng `/practice/ancient-obsidian-maritime-networks` (`20:00`, `0/13`) và `"Quay lại Kho đề"` về `/`; (b) `/practice/academic-full-test-01?passage=2` (`14–26`, `13` câu): nộp bài -> `/result/[attemptId]` hiển thị `isEstimatedBand = true`, `result-passage-breakdown` **chỉ** có `Passage 2 (14–26)`, bảng câu trả lời **chỉ** có Câu `14–26`, và nút `"Làm lại đề này"` trỏ đúng `/practice/academic-full-test-01?passage=2`. | Cả 2 kịch bản Single Passage, bộ lọc, bền vững F5 và điều hướng làm lại hoạt động chuẩn xác 100%. |
| **TC-05** | E2E Playwright — Xử lý Lỗi API Giữ nháp, Khóa Dialog & Chống Double-Submit | (a) Intercept `POST /api/attempts` bằng `page.route` trả `500` ở lần gọi đầu tiên trên `/practice/ancient-obsidian-maritime-networks`: trả lời 3 câu, bấm nộp -> xác nhận -> hiện cảnh báo `submit-error-alert`, đáp án trên UI & nháp `localStorage` **vẫn còn nguyên**; gỡ route lỗi và bấm `"Thử nộp lại"` -> `201`, xóa nháp `localStorage`, điều hướng `/result/[attemptId]`; (b) Intercept làm chậm `POST /api/attempts` (`400ms`): bấm `submit-confirm-proceed` -> xác minh nút chuyển `"Đang chấm điểm..."` & `disabled`, nhấn `Escape` & click nền ngoài **không** đóng được `submit-confirm-dialog`, bấm tiếp không gửi request thứ 2 (chỉ có đúng **1** request `POST /api/attempts`). | Bảo toàn dữ liệu & nháp khi lỗi, khóa cứng dialog lúc đang chấm điểm, chống double-submit tuyệt đối. |
| **TC-06** | E2E Playwright (`page.clock`) — Tự thu bài `00:00` & Khôi phục Lỗi `00:00` | (a) Dùng `page.clock` trên `/practice/ancient-obsidian-maritime-networks`: trả lời 2 câu (`Q1: C`, `Q10: neutron activation`), tua đồng hồ tới `00:00` -> khóa ngay input, gửi **đúng 1** `POST /api/attempts` (`submitReason: "expired"`), xóa nháp `localStorage`, điều hướng `/result/[attemptId]` hiển thị `result-expired-notice` và thời gian `20:00`; (b) Dùng `page.route` giả lập `POST /api/attempts` trả `500` khi chạm `00:00` -> `timer-expired-dialog` mở cứng (`Escape`/click ngoài không đóng), hiển thị `expired-submit-error` & giữ nháp `localStorage` -> gỡ lỗi và bấm `expired-retry-submit-btn` -> `201` -> xóa nháp -> `/result/[attemptId]`. | Tự thu bài `00:00` ổn định, đúng 1 request, khôi phục an toàn khi API lỗi. |
| **TC-07** | E2E Playwright — `404` Kết quả Không tồn tại & Zero Answer Leakage | (a) Truy cập `/result/attempt-khong-ton-tai-xyz` -> trả HTTP `404`, giao diện lịch sự giữ `StudioHeader`/`StudioFooter` và link `"Quay lại Kho đề"` về `/`; (b) Quét HTML & network của `/practice/academic-full-test-01` xác nhận vẫn **Zero Answer Leakage** (`acceptedAnswers`, `explanation`, `evidenceQuote` = 0). | `404` chuẩn HTTP & UX, bảo mật phòng thi không hồi quy. |
| **TC-08** | E2E Playwright (`1440x900` & `390x844`) — Responsive, Chuỗi dài & Thiết kế Thị giác | Nộp một bài có chứa chuỗi đáp án rất dài không khoảng trắng (VD 80 ký tự `"superlongunbrokenanswer..."` ở `Q10` + câu trả lời 100% đúng ở test khác để xác nhận không gắn nhãn yếu khi all 100%) -> mở `/result/[attemptId]` trên Desktop `1440x900` và Mobile `390x844`: kiểm tra `scrollWidth <= clientWidth` (`0px` tràn ngang), `tabular-nums`, không trùng `data-testid`, không hydration error. | `0px` tràn ngang trên cả Desktop & Mobile kể cả với chuỗi dài không khoảng trắng, không lỗi hydration. |
| **TC-09** | Regression, Độc lập Thứ tự & Console Health | Chạy `npx tsc --noEmit`, `npm run build`, `npm test`, `npm run test:e2e` (đủ `sprint1..4.spec.ts`, kiểm chứng chạy đảo thứ tự `sprint4.spec.ts` rồi `sprint1.spec.ts` trên cùng `test.db` vẫn PASS); xác nhận `0` console error, `0` page error, `0` failed requests ngoài status chủ đích (`404`/`500` mock), và dọn sạch `prisma/dev.db` sau kiểm định `/browser` (`3` đề mẫu, `0` attempt thử nghiệm). | `0` lỗi TypeScript/Build, 100% test Sprint 1–4 PASS ở mọi thứ tự chạy, `dev.db` sạch sẽ. |

---

## 4. Ngưỡng Chất lượng & Chữ ký Đồng thuận

- **Quality Bar bắt buộc:** Mọi trục phải đạt `>= 8/10`:
  - `Product Depth >= 8/10`
  - `Functionality >= 8/10`
  - `Visual Design >= 8/10`
  - `Code Quality >= 8/10`
- **Chữ ký đồng thuận:**
  - `@generator`: [x] Đã cập nhật trọn vẹn **5 nhóm điểm phản biện** từ `@evaluator` vào bản Hợp đồng **Sprint 4 (`Status: DRAFT`)**, giữ nguyên không chạm vào `src/` hay `prisma/`, sẵn sàng nhận ký duyệt `APPROVED`.
  - `@evaluator`: [x] Đã rà soát lần 2 toàn bộ `.harness/contract.md` cho **Sprint 4** (xác minh đầy đủ 5 nhóm điểm phản biện: cô lập bảng `Attempt` trên `test.db` & `dev.db`, nâng cấp có kiểm soát `TC-07` & gỡ placeholder Sprint 3, validation chéo `mode` <-> `passageNumber` & giới hạn payload, mutex chống race condition + khóa dialog khi `isSubmitting`, responsive chuỗi dài `390x844` & test cả Single Passage lẫn `?passage=2`) — Ký duyệt **`APPROVED`**.


