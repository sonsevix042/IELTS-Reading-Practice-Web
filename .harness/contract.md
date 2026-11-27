# SPRINT CONTRACT — Sprint 6: Lịch sử Làm bài, Phân tích Tiến độ Cá nhân & Luồng Luyện lại

- **Status:** APPROVED *(đã được `@evaluator` phản biện và phê duyệt — `@generator` được phép triển khai Sprint 6 trong `src/`)*
- **Target Quality Bar:** `>= 8/10` trên cả 4 trục (`Product Depth`, `Functionality`, `Visual Design`, `Code Quality`)
- **Retry Budget:** Tối đa `3` vòng lặp sửa lỗi cho Sprint 6
- **File Scope (Phạm vi mã nguồn & kiểm thử Sprint 6):**
  - `src/lib/ielts-types.ts` *(bổ sung `HISTORY_SORT_OPTIONS`, `HistorySortOption`, `HistoryAttemptSummaryDTO`, `BandTrendPointDTO`, `CumulativeQuestionTypeStatDTO`, `HistoryAnalyticsDTO`, `HistoryAttemptsResponseDTO`; mở rộng `TestSummaryDTO` với `completedAttemptsCount: number`, `bestScoreTotalQuestions: number | null`, `bestAccuracyPercent: number | null`, `bestBandIsEstimated: boolean`, `bestAttemptPassageNumber: number | null`)*
  - `src/lib/history-analytics.ts` *(module thuần 0 phụ thuộc Next.js/Prisma để unit-test độc lập: `computeHistoryAnalytics`, `filterAndSortHistoryAttempts`, helper `toTimestampMs` chống `NaN`, quy chuẩn tính Band TB/cao nhất, độ chính xác TB, chuỗi tiến bộ Band Score cũ -> mới phân tách chính thức vs ước lượng, bảng tổng hợp độ chính xác tích lũy & xếp hạng dạng câu yếu khi `accuracyPercent < 100`)*
  - `src/lib/attempt-service.ts` *(bổ sung `listAttemptsQuerySchema`, `parseListAttemptsSearchParams`, `listHistoryAttemptsFromDb` truy vấn các `Attempt` `COMPLETED` chỉ chọn metadata & `gradedDetailsJson` tóm tắt — tuyệt đối không query/trả toàn văn Passage hay `acceptedAnswers`/`explanation`/`evidenceQuote`; guard đầy đủ `score ?? 0`, `bandScore ?? 0`, `submittedAt ?? startedAt`, `Number.isFinite(accuracyPercent)` và lọc phần tử corrupt/`null`/sai `questionType`/`status` khi hồi phục bản ghi cũ)*
  - `src/app/api/attempts/route.ts` *(mở rộng handler `GET` bên cạnh `POST` hiện có: validate query params `mode`, `q`, `sort` bằng Zod -> `400 { error, details }` nếu sai enum/rỗng `mode=`/`sort=` hoặc `q` vượt `200` ký tự; `200` trả `HistoryAttemptsResponseDTO`)*
  - `src/lib/test-service.ts` *(mở rộng truy vấn `attempts` trong `listTestsFromDb` gồm `mode`, `passageNumber`, `score`, `totalQuestions`, `accuracyPercent`, `bandScore`, `isEstimatedBand`, `submittedAt`, `startedAt` để tính `completedAttemptsCount` và chọn duy nhất 01 `bestAttempt` theo chuẩn Full Test ưu tiên lượt chính thức -> `bandScore` -> `accuracyPercent` -> `score` -> `submittedAt`; lấy đồng nhất mọi trường `best*` từ cùng `bestAttempt` đó, giữ 100% Zero Answer Leakage)*
  - `src/components/test-library-client.tsx` & `src/components/test-detail-dialog.tsx` *(hiển thị đầy đủ huy hiệu `Đã làm` không phải `<button>`, số lần làm, điểm cao nhất `X/Y`, Band cao nhất kèm ghi chú ước lượng nếu `bestBandIsEstimated === true` trên đề `FULL_TEST` bằng `tabular-nums`; giữ nguyên `data-testid="test-card-<slug>"`, nhãn nút `Đã làm`/`Chưa làm` để tương thích 100% Sprint 1)*
  - `src/components/studio-header.tsx` *(bổ sung liên kết `Lịch sử` `/history` bên cạnh `Kho đề` `/` và `Nạp đề JSON` `/import`, `aria-current="page"`, `<nav>` dùng `flex flex-wrap items-center gap-1.5 sm:gap-2` và `<Link>` dùng `whitespace-nowrap px-2.5 py-1.5 text-xs sm:px-3 sm:py-2 sm:text-sm` đảm bảo `390x844` `scrollWidth <= clientWidth` và chữ không vỡ dòng)*
  - `src/app/history/page.tsx` & `src/components/history/*` *(gồm `history-dashboard-client.tsx`, `band-trend-chart.tsx`, `history-attempt-card.tsx` — trang `/history` `force-dynamic`, Empty State 1 khi 0 lượt, 4 thẻ KPI `tabular-nums`, biểu đồ SVG/HTML thuần thang tung cố định `0.0..9.0` kèm `padTop`/`padBottom >= 16` & giãn nhãn trục X khi `n >= 8`, lọc/sắp xếp client-side tức thì bằng `filterAndSortHistoryAttempts` trong khi `analytics` luôn tính trên toàn bộ `COMPLETED`)*
  - `src/app/practice/[slug]/page.tsx` & `src/components/practice/practice-workspace.tsx` *(truyền `key={`${test.slug}:${selectedPassageNumber ?? "full"}:${isRetake ? "retake" : "normal"}`}` cho `<PracticeWorkspace>`, chuẩn hóa `retake` cả trường hợp mảng query; trong `PracticeWorkspace` dùng `retakeHandledRef` + `useLayoutEffect`/`useEffect` dọn sạch đúng nháp `localStorage` của scope hiện tại trước khi khởi tạo, gỡ duy nhất `retake` khỏi URL bằng `window.history.replaceState` giữ nguyên `?passage=N` & `hash`, và khi `isRetake === true` không bao giờ fallback sang `loadExamDraft` dưới React 19 Strict Mode)*
  - `src/components/result/result-overview-client.tsx` *(cập nhật `retryHref` của `result-retry-link` trỏ tới `?retake=1` hoặc `?passage=N&retake=1`)*
  - `src/components/result/review-questions-pane.tsx` *(sửa ghi nhận nhỏ Sprint 5 tại dòng `203`: đổi `flex-nowrap overflow-x-auto sm:flex-wrap` sang `flex-wrap` để thanh pill lọc không bị cắt mép nút `"Gắn cờ"` ở `390x844`)*
  - Các file kiểm thử:
    - `tests/unit/history-analytics.test.ts` *(Unit tests Vitest cho `src/lib/history-analytics.ts`)*
    - `tests/integration/db-seed-and-api.test.ts` *(bổ sung `TC-07 (Sprint 6)` kiểm thử `GET /api/attempts` `200`/`400` gồm `q > 200`, `mode=`/`sort=` rỗng, `q="   "`, thống kê tích lũy, `bestAttempt` đồng nhất trên `/` sau `POST /api/attempts`, hồi phục bản ghi corrupt, Zero Answer Leakage)*
    - `tests/e2e/sprint3.spec.ts` & `tests/e2e/sprint4.spec.ts` *(rà soát tương thích `result-retry-link` tại `sprint3.spec.ts:655-659, 678` — giữ nguyên kịch bản nếu `replaceState` sớm khớp URL sạch ổn định — và cập nhật 2 assertion `toHaveAttribute("href", ...)` của `result-retry-link` tại `sprint4.spec.ts` `TC-04` sang `?retake=1` / `?passage=2&retake=1`)*
    - `tests/e2e/sprint6.spec.ts` *(E2E Playwright toàn diện trên `1440x900` & `390x844`, dùng `clearTestDbAttempts()` trong `beforeAll`/`afterAll`/`try-finally`, giữ nguyên 100% `tests/e2e/sprint1.spec.ts`)*

---

## 1. Ranh giới Phạm vi & Bảo toàn Tính tương thích

### A. Trong Phạm vi Sprint 6 (`In Scope`)
1. **Tầng Analytics Thuần & API (`src/lib/history-analytics.ts`, `src/lib/attempt-service.ts`, `src/app/api/attempts/route.ts`):**
   - Cung cấp hàm thuần `computeHistoryAnalytics` tính toàn bộ chỉ số tổng hợp từ danh sách các lượt `COMPLETED`: số lượt theo chế độ (`FULL_TEST` vs `SINGLE_PASSAGE`), số lượt Band chính thức vs Band ước lượng, Band Score trung bình & cao nhất, độ chính xác trung bình `%`, chuỗi điểm tiến bộ Band Score theo thời gian (cũ -> mới), và bảng tổng hợp độ chính xác tích lũy theo từng dạng câu hỏi `QuestionType` (xếp hạng dạng yếu nhất lên đầu và gắn cờ nổi bật khi `accuracyPercent < 100`, tuyệt đối không gắn nhãn yếu khi đạt `100%`).
   - Cung cấp hàm thuần `filterAndSortHistoryAttempts` hỗ trợ lọc theo `mode`, tìm kiếm theo từ khóa `q` (tên đề/nguồn/chủ đề), và sắp xếp `newest | oldest | highest_band | highest_score`.
   - Mở rộng `GET /api/attempts` với Zod validation chặt chẽ (`400 { error, details }` khi tham số sai; `200` trả danh sách đã lọc + `analytics` tổng hợp toàn bộ lượt `COMPLETED`, chỉ gồm metadata & breakdown tóm tắt, không trả toàn văn Passage hay đáp án/dẫn chứng).
2. **Trang `/history` & Điều hướng `StudioHeader`:**
   - Bổ sung liên kết `Lịch sử` (`/history`) trên `StudioHeader` cùng `Kho đề` (`/`) và `Nạp đề JSON` (`/import`) với trạng thái active `aria-current="page"`, hiển thị gọn gàng trên cả Desktop (`1440x900`) và Mobile (`390x844`, `0px` tràn ngang).
   - Trang `/history` đọc trực tiếp từ SQLite (`force-dynamic`), hỗ trợ đầy đủ Empty State 1 (`0` lượt hoàn thành -> nút `"Khám phá Kho đề"` `href="/"`), 4 thẻ KPI tổng hợp (`tabular-nums`), biểu đồ SVG/HTML thuần xu hướng Band Score theo thời gian (xử lý tốt từ `1` điểm dữ liệu, phân tách Band chính thức vs ước lượng), bảng phân tích điểm mạnh – điểm yếu tích lũy theo dạng câu hỏi, và danh sách lịch sử có tìm kiếm, lọc chế độ, sắp xếp, Empty State 2 (`"Xóa bộ lọc"`), nút `"Xem lại giải thích & dẫn chứng"` (`/result/[attemptId]?view=review`) và `"Làm lại"` (`/practice/[slug]?retake=1` hoặc `?passage=N&retake=1`).
3. **Luồng Làm lại Thông minh (`?retake=1`) & Tích hợp Ngược lên Kho đề `/`:**
   - `/practice/[slug]` xử lý `?retake=1`: xóa nháp `localStorage` của đúng phạm vi đang mở (`full` hoặc `passage-N`) trước khi kiểm tra `loadExamDraft`, không hiện `ResumeDraftDialog` của nháp cũ, và gỡ tham số `retake` khỏi URL bằng `window.history.replaceState` ngay sau khi khởi tạo để người dùng tiếp tục làm bài rồi F5 vẫn lưu và khôi phục nháp bình thường.
   - Nút `"Làm lại đề này"` trên `/result/[attemptId]` trỏ về `?retake=1` (bảo toàn `?passage=N` khi luyện Passage lẻ từ Full Test).
   - Kho đề `/` hiển thị đầy đủ trên từng thẻ đề (và hộp thoại chi tiết đề): huy hiệu `Đã làm`, số lần làm (`N lần làm`), điểm cao nhất (`X/Y`) & Band cao nhất (`Band Z.Z`) bằng `tabular-nums`, bộ lọc trạng thái `Đã làm / Chưa làm` hoạt động chính xác.
4. **Sửa ghi nhận nhỏ từ Sprint 5 (`src/components/result/review-questions-pane.tsx:203`):**
   - Đổi container thanh pill lọc câu cột phải Review từ `flex-nowrap overflow-x-auto sm:flex-wrap` sang `flex-wrap` để hiển thị đủ 4 nút (`Tất cả`, `Chỉ câu sai`, `Bỏ trống`, `Gắn cờ`) mà không bị cắt mép phải nút `"Gắn cờ"` ở Mobile `390x844`.

### B. Ngoài Phạm vi Sprint 6 (`Out of Scope`)
- Đăng nhập / tài khoản đa người dùng / đồng bộ đám mây (toàn bộ ứng dụng chạy cục bộ trên SQLite single-user theo `spec.md`).
- Xóa/chỉnh sửa từng bản ghi `Attempt` từ UI (không thuộc `spec.md`).
- Thay đổi thuật toán chấm điểm (`src/lib/grader.ts`) hay định vị dẫn chứng (`src/lib/evidence-locator.ts`) đã ổn định ở Sprint 4–5.

---

## 2. Đặc tả Kỹ thuật & Trải nghiệm Sản phẩm (What gets built)

### A. Mở rộng DTOs & Module Thuần `src/lib/history-analytics.ts`

1. **Kiểu dữ liệu mới trong `src/lib/ielts-types.ts`:**
   - `HISTORY_SORT_OPTIONS = ["newest", "oldest", "highest_band", "highest_score"] as const;`
   - `HistorySortOption = (typeof HISTORY_SORT_OPTIONS)[number];`
   - `TestSummaryDTO` bổ sung:
     - `completedAttemptsCount: number;`
     - `bestScoreTotalQuestions: number | null;`
     - `bestAccuracyPercent: number | null;`
     - `bestBandIsEstimated: boolean;`
     - `bestAttemptPassageNumber: number | null;`
   - `HistoryAttemptSummaryDTO`:
     ```ts
     export interface HistoryAttemptSummaryDTO {
       attemptId: string;
       testId: string;
       testSlug: string;
       testTitle: string;
       testSource: string;
       testTopic: string;
       testMode: TestModeValue;
       attemptMode: TestModeValue;
       passageNumber: number | null;
       submitReason: SubmitReasonValue;
       score: number;
       totalQuestions: number;
       accuracyPercent: number;
       bandScore: number;
       isEstimatedBand: boolean;
       timeSpentSeconds: number;
       submittedAt: string;
       submittedAtFormatted: string;
       questionTypeBreakdown: QuestionTypeBreakdownItem[];
     }
     ```
   - `BandTrendPointDTO`:
     ```ts
     export interface BandTrendPointDTO {
       attemptId: string;
       index: number;
       testSlug: string;
       testTitle: string;
       attemptMode: TestModeValue;
       passageNumber: number | null;
       bandScore: number;
       isEstimatedBand: boolean;
       score: number;
       totalQuestions: number;
       accuracyPercent: number;
       submittedAt: string;
       submittedAtFormatted: string;
     }
     ```
   - `CumulativeQuestionTypeStatDTO`:
     ```ts
     export interface CumulativeQuestionTypeStatDTO extends QuestionTypeBreakdownItem {
       attemptsCount: number;
       isWeakest: boolean;
       needsImprovement: boolean;
     }
     ```
   - `HistoryAnalyticsDTO`:
     ```ts
     export interface HistoryAnalyticsDTO {
       totalCompletedCount: number;
       fullTestCount: number;
       singlePassageCount: number;
       officialBandCount: number;
       estimatedBandCount: number;
       averageBandScore: number | null;
       highestBandScore: number | null;
       highestOfficialBandScore: number | null;
       averageAccuracyPercent: number | null;
       weakestAccuracy: number | null;
       weakestQuestionTypes: QuestionTypeValue[];
       bandTrend: BandTrendPointDTO[];
       cumulativeQuestionTypeStats: CumulativeQuestionTypeStatDTO[];
     }
     ```
   - `HistoryAttemptsResponseDTO`:
     ```ts
     export interface HistoryAttemptsResponseDTO {
       attempts: HistoryAttemptSummaryDTO[];
       analytics: HistoryAnalyticsDTO;
       totalCompletedCount: number;
       filteredCount: number;
     }
     ```

2. **Quy tắc tính toán thuần trong `src/lib/history-analytics.ts`:**
   - **Trường hợp 0 lượt (`attempts.length === 0`):**
     - Mọi bộ đếm bằng `0`, `averageBandScore = null`, `highestBandScore = null`, `highestOfficialBandScore = null`, `averageAccuracyPercent = null`, `weakestAccuracy = null`, `weakestQuestionTypes = []`, `bandTrend = []`, `cumulativeQuestionTypeStats = []`.
   - **Trường hợp `>= 1` lượt:**
     - Không bỏ qua giá trị `0` (`score === 0`, `bandScore === 0`, `accuracyPercent === 0` đều được tính đầy đủ).
     - `averageBandScore = Math.round((sumBand / n) * 10) / 10`.
     - `highestBandScore = Math.max(...attempts.map((a) => a.bandScore))`.
     - `highestOfficialBandScore`: `Math.max(...)` trên nhóm `!a.isEstimatedBand`, hoặc `null` nếu chưa có lượt Full Test chính thức nào.
     - `averageAccuracyPercent = Math.round((sumAccuracy / n) * 10) / 10`.
     - `bandTrend`: sắp xếp **cũ -> mới** theo helper `toTimestampMs(submittedAt)` (trả `0` nếu `Number.isNaN(Date.parse(submittedAt))`) tăng dần (nếu bằng nhau, tie-break `attemptId` tăng dần `localeCompare`), gán `index = 1..n`. Mỗi phần tử giữ rõ `isEstimatedBand` và `attemptMode` để UI & SVG phân biệt trực quan Band chính thức và Band ước lượng.
     - `cumulativeQuestionTypeStats`:
       - Gom theo `questionType` từ `questionTypeBreakdown` của toàn bộ lượt `COMPLETED` (bỏ qua mục có `totalQuestions <= 0`).
       - Mỗi dạng cộng dồn `totalQuestions`, `correctCount`, `incorrectCount`, `unansweredCount`, `attemptsCount` (số lượt thi khác nhau có chứa dạng đó — dù 1 lượt có nhiều nhóm cùng dạng cũng chỉ tăng `attemptsCount` lên `1` cho lượt đó!), tính `accuracyPercent = Math.round((correctCount / totalQuestions) * 1000) / 10`, chuẩn hóa `label`, `shortLabel`, `categoryVi` từ `QUESTION_TYPE_META`.
       - Xếp hạng yếu -> mạnh: `accuracyPercent` tăng dần -> `(incorrectCount + unansweredCount)` giảm dần -> `totalQuestions` giảm dần -> `questionType` A–Z.
       - Tìm `imperfect = stats.filter((s) => s.accuracyPercent < 100)`:
         - Nếu `imperfect.length === 0`: `weakestAccuracy = null`, `weakestQuestionTypes = []`, mọi item có `isWeakest = false` và `needsImprovement = false`.
         - Nếu `imperfect.length > 0`: `weakestAccuracy = Math.min(...imperfect.map((s) => s.accuracyPercent))`; item có `isWeakest = s.accuracyPercent === weakestAccuracy` và `needsImprovement = s.accuracyPercent < 100`; `weakestQuestionTypes = stats.filter((s) => s.isWeakest).map((s) => s.questionType)`.
   - **`filterAndSortHistoryAttempts(attempts, { mode, q, sort })`:**
     - Sử dụng `toTimestampMs(a.submittedAt)` trả `0` nếu `Date.parse(...)` ra `NaN` để phép so sánh `.sort()` luôn xác định, không bao giờ phát sinh `NaN`.
     - Lọc `mode`: nếu `mode !== "ALL"`, giữ `a.attemptMode === mode`.
     - Lọc `q`: `const needle = q.trim().toLowerCase();` nếu khác rỗng thì khớp substring trong `${a.testTitle} ${a.testSource} ${a.testTopic}`.
     - Sắp xếp theo `sort`:
       - `"newest"`: `toTimestampMs(submittedAt)` giảm dần -> `attemptId` giảm dần.
       - `"oldest"`: `toTimestampMs(submittedAt)` tăng dần -> `attemptId` tăng dần.
       - `"highest_band"`: `bandScore` giảm dần -> `accuracyPercent` giảm dần -> `toTimestampMs(submittedAt)` giảm dần -> `attemptId` giảm dần.
       - `"highest_score"`: `score` giảm dần -> `accuracyPercent` giảm dần -> `bandScore` giảm dần -> `toTimestampMs(submittedAt)` giảm dần -> `attemptId` giảm dần.

---

### B. Mở rộng API `GET /api/attempts` & Service (`src/lib/attempt-service.ts`, `src/app/api/attempts/route.ts`)

1. **Zod Query Validation (`src/lib/attempt-service.ts`):**
   - `listAttemptsQuerySchema = z.object({ mode: z.enum(["ALL", ...TEST_MODES], ...), q: z.string().trim().max(200, ...).optional().default(""), sort: z.enum(HISTORY_SORT_OPTIONS, ...) })`.
   - `parseListAttemptsSearchParams(searchParams: URLSearchParams)` đọc `mode: searchParams.get("mode") ?? "ALL"`, `q: searchParams.get("q") ?? ""`, `sort: searchParams.get("sort") ?? "newest"` (cùng quy ước `{ ok: true; query } | { ok: false; errors: ValidationIssue[] }` như `parseListTestsSearchParams`). Nhờ vậy, khi tham số bị thiếu sẽ nhận mặc định (`ALL`, `newest`), còn khi gửi rỗng `?mode=` hay `?sort=` (`""`) hoặc sai enum hoặc `q` vượt `200` ký tự sẽ trả **HTTP `400`** `{ error: "Tham số truy vấn lịch sử không hợp lệ.", details: parsed.errors }`, trong khi `q="   "` được trim về `""` trả HTTP `200`.
2. **Truy vấn Gọn nhẹ, Guard Dữ liệu Cũ & Bảo toàn Zero Answer Leakage (`listHistoryAttemptsFromDb`):**
   - Truy vấn `prisma.attempt.findMany({ where: { status: "COMPLETED" }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], select: { id, testId, mode, passageNumber, submitReason, score, totalQuestions, accuracyPercent, bandScore, isEstimatedBand, timeSpentSeconds, gradedDetailsJson, startedAt, submittedAt, test: { select: { id, slug, title, source, topic, mode } } } })`.
   - **Tuyệt đối không** truy vấn/đưa vào response toàn văn Passage (`paragraphsJson`), `acceptedAnswers`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel`.
   - **Guard tường minh các trường số/ngày & hồi phục `gradedDetailsJson`:**
     - `const safeSubmittedAt = record.submittedAt ?? record.startedAt;`
     - `const safeAccuracy = Number.isFinite(record.accuracyPercent) ? record.accuracyPercent : 0;`
     - `const safeBandScore = typeof record.bandScore === "number" && Number.isFinite(record.bandScore) ? record.bandScore : 0;`
     - Đọc `snapshot = safeJsonObject(record.gradedDetailsJson)`:
       - Khi đọc `snapshot.questionTypeBreakdown`: bắt buộc kiểm tra `Array.isArray(...)`, lọc bỏ mọi phần tử `null`/không phải object, xác thực `questionType` thuộc `QUESTION_TYPES`, và chuẩn hóa các bộ đếm `totalQuestions`/`correctCount`/`incorrectCount`/`unansweredCount` là số hữu hạn `>= 0`.
       - Fallback cho bản ghi `Attempt` cũ thiếu hoặc rỗng `questionTypeBreakdown` khi có `Array.isArray(snapshot.questions)`: lọc từng phần tử không phải `null`/object, chỉ nhận phần tử có `questionType` thuộc `QUESTION_TYPES` và `status` thuộc `["CORRECT", "INCORRECT", "UNANSWERED"]`, tự tổng hợp lại `questionTypeBreakdown` (không đụng DB Passage); nếu cả hai đều khuyết/corrupt -> trả `[]` an toàn, không `TypeError`.
       - `const safeScore = typeof record.score === "number" && Number.isFinite(record.score) ? record.score : fallbackCorrectCountFromQuestionsOrZero;`
   - Tính `analytics = computeHistoryAnalytics(allMapped)` trên **toàn bộ** `allMapped` (`COMPLETED`), và `attempts = filterAndSortHistoryAttempts(allMapped, query)`.
   - Trả **HTTP `200`** `{ attempts, analytics, totalCompletedCount: allMapped.length, filteredCount: attempts.length }`.

---

### C. Điều hướng `StudioHeader` & Giao diện `/history` (`src/components/studio-header.tsx`, `src/app/history/page.tsx`, `src/components/history/*`)

1. **Điều hướng `StudioHeader` (`src/components/studio-header.tsx`):**
   - Gồm 3 liên kết rõ ràng trong `<nav aria-label="Điều hướng chính" className="flex flex-wrap items-center gap-1.5 sm:gap-2">`:
     1. `Kho đề` (`href="/"`, active khi `pathname === "/" || pathname.startsWith("/practice")`)
     2. `Lịch sử` (`href="/history"`, active khi `pathname === "/history" || pathname.startsWith("/history/")`)
     3. `Nạp đề JSON` (`href="/import"`, active khi `pathname === "/import"`)
   - Các `<Link>` dùng `whitespace-nowrap px-2.5 py-1.5 text-xs sm:px-3 sm:py-2 sm:text-sm` (giữ nguyên accessible names `"Kho đề"`, `"Lịch sử"`, `"Nạp đề JSON"`, chữ không vỡ dòng 2 hàng, `390x844` `scrollWidth <= clientWidth`).

2. **Trang `/history` (`src/app/history/page.tsx` + `HistoryDashboardClient`):**
   - `export const dynamic = "force-dynamic";` — SSR lấy trực tiếp `listHistoryAttemptsFromDb({ mode: "ALL", q: "", sort: "newest" })` từ SQLite (đọc an toàn query `mode`/`q`/`sort` nếu có trên URL, fallback mặc định nếu tham số URL sai để không lỗi SSR).
   - `HistoryDashboardClient` thực hiện lọc/tìm kiếm/sắp xếp client-side tức thì bằng `filterAndSortHistoryAttempts(initialAttempts, { mode, q, sort })`, trong khi khối `analytics` (4 thẻ KPI, biểu đồ xu hướng Band, bảng điểm mạnh – điểm yếu theo dạng câu hỏi) **luôn** tính trên toàn bộ lượt `COMPLETED`.
   - **Empty State 1 (`totalCompletedCount === 0`, `data-testid="history-empty-state"`):**
     - Trình bày lịch sự theo phong cách Focused Academic Studio, giải thích ngắn gọn và nút CTA `"Khám phá Kho đề"` (`href="/"`, `data-testid="history-empty-cta"`).
   - **Khi `totalCompletedCount > 0`:**
     - **4 Thẻ Chỉ số Tổng hợp (`data-testid="history-kpi-grid"`):**
       1. `history-kpi-total`: Tổng lượt hoàn thành (`analytics.totalCompletedCount`), kèm subtext `{fullTestCount} Full Test · {singlePassageCount} Passage lẻ`.
       2. `history-kpi-avg-band`: Band Score trung bình (`averageBandScore.toFixed(1)`), kèm subtext `{officialBandCount} chính thức · {estimatedBandCount} ước lượng`.
       3. `history-kpi-best-band`: Band Score cao nhất (`highestBandScore.toFixed(1)`), kèm subtext nêu rõ `highestOfficialBandScore` (nếu có) hoặc ghi chú ước lượng nếu toàn bộ là Passage lẻ.
       4. `history-kpi-avg-accuracy`: Độ chính xác trung bình (`averageAccuracyPercent.toFixed(1)%`) kèm thanh progress bar.
       *(Mọi con số dùng `tabular-nums`.)*
     - **Biểu đồ Xu hướng Band Score (`BandTrendChart`, `data-testid="history-band-trend-card"`):**
       - Dựng bằng **SVG + HTML thuần** (không dùng thư viện biểu đồ ngoài, đảm bảo deterministic SSR/hydration trên Next.js 16).
       - Thang tung cố định **`0.0 .. 9.0`** (vạch tham chiếu `0.0`, `3.0`, `5.0`, `7.0`, `9.0`) kèm **`padTop >= 16` và `padBottom >= 16`** trong `viewBox` (VD `padTop = 20`, `padBottom = 32` trong `viewBox="0 0 640 240"`) để điểm tại `bandScore = 0.0` hoặc `9.0` không bao giờ bị cắt mép.
       - Xử lý mượt **từ `1` điểm dữ liệu trở lên** (khi `n === 1`, đặt tại tâm `padLeft + plotWidth / 2` tuyệt đối không chia `n - 1 = 0` hay phát sinh `NaN`).
       - Khi `n >= 8`, tự giãn bước nhảy nhãn trục X (`step = Math.ceil(n / 6)`, hiển thị tối đa ~6–7 nhãn, **luôn giữ điểm đầu `#1` và điểm cuối `#N`**, bỏ qua nhãn kề ngay trước `#N` nếu quá sát) để không chồng chữ trên Mobile `390x844`.
       - Phân tách trực quan **Band chính thức (Full Test)** (nút tròn đặc Teal `#0F5C5C`, `data-band-type="official"`) và **Band ước lượng (Passage lẻ)** (nút tròn viền Hổ phách `#B45309` nền `#FFFBEB`, `data-band-type="estimated"`), kèm chú thích legend rõ ràng.
       - Hỗ trợ trợ năng: `<svg role="img" aria-label="...">` kèm `<title>` trên từng điểm + danh sách thẻ/pill điểm dữ liệu tương tác (`data-testid="history-trend-point-N"`) hiển thị thông tin lượt thi đang chọn/hover. Đảm bảo `0px` tràn ngang cả ở `390x844`.
     - **Bảng Phân tích Điểm mạnh – Điểm yếu theo Dạng câu hỏi (`data-testid="history-question-type-stats"`):**
       - Hiển thị toàn bộ các dạng câu hỏi đã từng làm qua các lượt `COMPLETED`, sắp xếp theo độ chính xác tăng dần (hay sai nhất lên đầu).
       - Mỗi hàng (`data-testid="history-type-stat-${stat.questionType}"`) gồm: tên dạng bài, nhóm kỹ năng (`categoryVi`), số lượt xuất hiện (`{attemptsCount} lượt`), `{correctCount}/{totalQuestions} câu đúng`, tỷ lệ `%` (`tabular-nums`), thanh tiến độ màu ngữ nghĩa, và huy hiệu:
         - `isWeakest === true` (`< 100%` thấp nhất): huy hiệu Burgundy (`data-testid="history-weakest-badge-${stat.questionType}"`) `"Hay sai nhất"` / `"Ưu tiên cải thiện"`.
         - `needsImprovement === true && !isWeakest`: huy hiệu Amber `"Cần cải thiện"`.
         - `accuracyPercent === 100`: huy hiệu Emerald `"Vững vàng"` (khi tất cả `100%`, hiển thị huy hiệu tổng `"Hoàn thành xuất sắc mọi dạng bài"` và **0** badge yếu).
     - **Danh sách Lịch sử Làm bài (`data-testid="history-attempts-section"`):**
       - Thanh tìm kiếm & lọc (`<search aria-label="Tìm kiếm và lọc lịch sử làm bài">`):
         - Input tìm kiếm `#history-search-input` (`data-testid="history-search-input"`): tìm theo tên đề hoặc nguồn.
         - 3 nút lọc chế độ (`data-testid="history-filter-mode-ALL|FULL_TEST|SINGLE_PASSAGE"`): `Tất cả`, `Full Test`, `Passage lẻ`.
         - Select sắp xếp (`#history-sort-select`, `data-testid="history-sort-select"`): `Mới nhất` (`newest`), `Cũ nhất` (`oldest`), `Band cao nhất` (`highest_band`), `Điểm cao nhất` (`highest_score`).
         - Bộ đếm `Hiển thị X / Y lượt làm bài` và nút `"Xóa bộ lọc"` (`data-testid="history-reset-filters"`).
       - **Empty State 2 (`filteredAttempts.length === 0`, `data-testid="history-filter-empty"`):** thông báo lịch sự + nút `"Xóa bộ lọc"` (`data-testid="history-empty-reset-filters"`).
       - **Thẻ/dòng lịch sử (`data-testid="history-attempt-card-${attemptId}"`):**
         - Tên đề, nguồn & chủ đề, nhãn chế độ (`Full Test` / `Passage lẻ` / `Passage N · Từ Full Test`), trạng thái `Hết giờ (00:00)` nếu `EXPIRED`.
         - Điểm thô `X/N` (`tabular-nums`), tỷ lệ `%`, Band Score (`Band X.X`) kèm nhãn rõ `Ước lượng` nếu `isEstimatedBand` (hoặc `Chính thức`), thời gian làm bài `mm:ss`, thời điểm nộp `Asia/Ho_Chi_Minh`.
         - Nút **"Xem lại giải thích & dẫn chứng"** (`data-testid="history-review-link-${attemptId}"`, `href="/result/${attemptId}?view=review"`).
         - Nút **"Làm lại"** (`data-testid="history-retake-link-${attemptId}"`, `href` trỏ `/practice/${testSlug}?retake=1` hoặc `/practice/${testSlug}?passage=${passageNumber}&retake=1`).

---

### D. Luồng Làm lại Thông minh (`?retake=1`), Tích hợp Ngược lên Kho đề `/` & Sửa Ghi nhận Nhỏ Sprint 5

1. **Xử lý `?retake=1` trên `/practice/[slug]` (`src/app/practice/[slug]/page.tsx` & `PracticeWorkspace`):**
   - `page.tsx` đọc `searchParams.retake` (lấy phần tử đầu nếu là mảng), xác định `isRetake = rawRetake === "1" || rawRetake === "true"`, và truyền `key={`${test.slug}:${selectedPassageNumber ?? "full"}:${isRetake ? "retake" : "normal"}`}` + prop `isRetake` xuống `<PracticeWorkspace>` để đảm bảo remount sạch cả khi điều hướng client-side.
   - Trong `PracticeWorkspace`:
     - Dùng `retakeHandledRef = useRef(false)`. Dùng `useLayoutEffect` (hoặc đồng bộ đầu `useEffect` — chạy an toàn chỉ trên client, không hydration mismatch) để khi `isRetake === true`:
       - Nếu `!retakeHandledRef.current`:
         1. `retakeHandledRef.current = true;`
         2. `clearExamDraft(window.localStorage, draftStorageKey);` (chỉ xóa nháp đúng scope `full` hoặc `passage-N`, tuyệt đối không xóa nháp scope khác).
         3. `pauseForResumeRef.current = false;` và `setPendingResumeDraft(null);`
         4. Gỡ duy nhất tham số `retake` khỏi URL bằng `window.history.replaceState` (**giữ nguyên `?passage=N`** và `hash`):
            ```ts
            const url = new URL(window.location.href);
            if (url.searchParams.has("retake")) {
              url.searchParams.delete("retake");
              window.history.replaceState(
                null,
                "",
                `${url.pathname}${url.search}${url.hash}`,
              );
            }
            ```
       - Ở mọi lần re-invoke của **React 19 Strict Mode** khi `isRetake` vẫn `true`: chỉ đảm bảo `pauseForResumeRef.current = false`, `setDraftChecked(true)` và **`return` ngay**, tuyệt đối **không bao giờ** rơi xuống nhánh `loadExamDraft` bật `ResumeDraftDialog`.
     - Cập nhật `retryHref` trên `/result/[attemptId]` (`src/components/result/result-overview-client.tsx`):
       - Nếu `result.testMode === "FULL_TEST" && result.passageNumber !== null`: `/practice/${result.testSlug}?passage=${result.passageNumber}&retake=1`.
       - Ngược lại: `/practice/${result.testSlug}?retake=1`.
     - Kiểm tra & bảo toàn tương thích `tests/e2e/sprint3.spec.ts:655-659, 678` (nhờ gỡ `?retake=1` sớm bằng `useLayoutEffect` + `replaceState`) và cập nhật 2 assertion `toHaveAttribute("href", ...)` tại `tests/e2e/sprint4.spec.ts` `TC-04` sang `?retake=1` / `?passage=2&retake=1` (tuyệt đối giữ nguyên `tests/e2e/sprint1.spec.ts`).

2. **Hoàn thiện Hiển thị Tiến độ & Chọn 01 `bestAttempt` Duy nhất trên Kho đề `/` (`src/lib/test-service.ts`, `src/components/test-library-client.tsx`, `src/components/test-detail-dialog.tsx`):**
   - Trong `listTestsFromDb`: truy vấn `attempts` (`where: { status: "COMPLETED" }`) bổ sung đầy đủ `mode`, `passageNumber`, `score`, `totalQuestions`, `accuracyPercent`, `bandScore`, `isEstimatedBand`, `submittedAt`, `startedAt`.
   - **Quy chuẩn chọn duy nhất 01 `bestAttempt`:**
     - `completedAttemptsCount = completedAttempts.length`.
     - Với đề `FULL_TEST`: nếu có ít nhất 1 lượt chính thức (`att.mode === "FULL_TEST" && !att.isEstimatedBand`), chọn `bestAttempt` trong nhóm đó; nếu mới chỉ có lượt luyện lẻ `?passage=N`, mới chọn trong nhóm `SINGLE_PASSAGE` (hoặc toàn bộ `completedAttempts`).
     - Với đề `SINGLE_PASSAGE`: chọn `bestAttempt` trong toàn bộ `completedAttempts`.
     - Tiêu chí xếp hạng trong nhóm ứng viên: **`bandScore` giảm dần -> `accuracyPercent` giảm dần -> `score` giảm dần -> `(submittedAt ?? startedAt)` mới nhất**.
     - Toàn bộ `bestBandScore`, `bestScore`, `bestScoreTotalQuestions`, `bestAccuracyPercent`, `bestBandIsEstimated`, `bestAttemptPassageNumber` phải lấy từ **cùng 01 `bestAttempt` đó**, tuyệt đối không ghép chéo dữ liệu giữa 2 lượt khác nhau (`0` attempts -> các giá trị `null` và `bestBandIsEstimated = false`).
   - Trên mỗi thẻ đề ở `TestLibraryClient` (và trong `TestDetailDialog`):
     - Giữ huy hiệu `Đã làm · Band X.X` / `Chưa làm` là thẻ `<Badge>` (`<span>`, **không** phải `<button>` để không va chạm `sprint1.spec.ts:159` `getByRole("button", { name: "Đã làm", exact: true })`).
     - Khi `completionStatus === "COMPLETED"`, hiển thị thêm khối tóm tắt thành tích (`data-testid="test-completion-summary-${test.slug}"`) với `tabular-nums`: **Số lần làm** (`{completedAttemptsCount} lần làm`), **Điểm cao nhất** (`{bestScore}/{bestScoreTotalQuestions} câu`), **Band cao nhất** (`Band {bestBandScore.toFixed(1)}`), và nếu `test.mode === "FULL_TEST" && test.bestBandIsEstimated === true` hiển thị rõ ghi chú ước lượng (VD `Ước lượng${test.bestAttemptPassageNumber !== null ? ` P${test.bestAttemptPassageNumber}` : ""}`) trên cả thẻ đề lẫn `TestDetailDialog`.
     - Bộ lọc `Trạng thái: Tất cả / Chưa làm / Đã làm` hoạt động mượt với dữ liệu thật từ SQLite.

3. **Sửa ghi nhận nhỏ từ Sprint 5 (`src/components/result/review-questions-pane.tsx:203`):**
   - Đổi container pill lọc (`role="group"`) từ `flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap` thành `flex min-w-0 flex-1 flex-wrap items-center gap-1.5` (và container cha dòng `199` dùng `flex flex-wrap items-start justify-between gap-2`) để cả 4 nút lọc (`Tất cả`, `Chỉ câu sai`, `Bỏ trống`, `Gắn cờ`) hiển thị trọn vẹn ở `390x844` không bị cắt mép phải nút `"Gắn cờ"`.

---

## 3. Tiêu chí Nghiệm thu Bắt buộc cho `@evaluator` (How it is tested)

| ID | Nhóm Kiểm thử | Kịch bản Kiểm thử | Kết quả Mong đợi (Bắt buộc PASS) |
| :--- | :--- | :--- | :--- |
| **TC-01** | Unit Test (`Vitest`) — `src/lib/history-analytics.ts` | Kiểm thử toàn diện trong `tests/unit/history-analytics.test.ts`: (a) `0` lượt hoàn thành -> trả `totalCompletedCount = 0`, các chỉ số trung bình/cao nhất = `null`, `bandTrend = []`, `cumulativeQuestionTypeStats = []`; (b) `1` lượt hoàn thành (kể cả biên `score = 0, bandScore = 0`) -> tính chính xác `averageBandScore`, `highestBandScore`, `bandTrend` dài `1`; (c) nhiều lượt hỗn hợp `FULL_TEST` (`isEstimatedBand: false`) và `SINGLE_PASSAGE` (`isEstimatedBand: true`) -> tính chính xác `fullTestCount`, `singlePassageCount`, `officialBandCount`, `estimatedBandCount`, Band TB/cao nhất, độ chính xác TB, `bandTrend` sắp xếp cũ -> mới, bảng tổng hợp `QuestionType` cộng dồn đúng `attemptsCount`/`correctCount`/`totalQuestions` & xếp dạng hay sai nhất (`accuracyPercent < 100`) lên đầu kèm `isWeakest`; (d) trường hợp mọi dạng đạt `100%` -> `weakestAccuracy = null`, `weakestQuestionTypes = []`, toàn bộ `isWeakest = false` & `needsImprovement = false`; (e) `filterAndSortHistoryAttempts` kiểm tra lọc `mode`, tìm kiếm `q` theo tên đề/nguồn/chủ đề, và đủ 4 kiểu sắp xếp `newest`, `oldest`, `highest_band`, `highest_score`. | 100% unit tests Vitest PASS (cùng toàn bộ unit tests Sprint 1–5). |
| **TC-02** | Integration Test (`Vitest`) — `GET /api/attempts`, `/` Library Stats & Zero Answer Leakage | Mở rộng `tests/integration/db-seed-and-api.test.ts` (trên `prisma/test.db`, tự dọn `Attempt` sau khi chạy): (a) khi `0` Attempt -> `GET /api/attempts` trả `200` với `attempts: []`, `totalCompletedCount: 0`; (b) kiểm tra validation `GET /api/attempts` -> HTTP `400` (`{ error, details }`) khi `?mode=INVALID`, `?sort=bad`, `?mode=` rỗng, `?sort=` rỗng, hoặc `q` vượt `200` ký tự; và HTTP `200` khi `q="   "` (khoảng trắng thuần); (c) sau khi `POST /api/attempts` nộp cả `FULL_TEST` và `SINGLE_PASSAGE` (`?passage=2` & standalone): kiểm tra `GET /api/attempts` trả `200` đầy đủ danh sách + `analytics` tích lũy, kiểm tra lọc `?mode=FULL_TEST`, `?mode=SINGLE_PASSAGE`, `?q=...`, `?sort=highest_band|highest_score|oldest|newest`; kiểm tra payload `GET /api/attempts` không phình bởi `paragraphsJson` và **Zero Answer Leakage** (0 chứa `acceptedAnswers`, `"explanation"`, `evidenceQuote`, `evidenceParagraphLabel`); (d) kiểm tra `GET /api/tests` chọn đúng `bestAttempt` duy nhất (ưu tiên lượt `FULL_TEST` chính thức hơn `?passage=2` ước lượng trên đề Full Test, và đồng bộ mọi trường `bestScore`, `bestScoreTotalQuestions`, `bestAccuracyPercent`, `bestBandScore`, `bestBandIsEstimated`, `bestAttemptPassageNumber` từ cùng `bestAttempt` đó + đúng `completedAttemptsCount`) và vẫn 100% Zero Answer Leakage; (e) giả lập bản ghi `Attempt` cũ/corrupt (`gradedDetailsJson` thiếu `questionTypeBreakdown`, chứa phần tử `null`/sai `questionType`/sai `status`, `score: null`, `bandScore: null`, `submittedAt: null`) vẫn đọc an toàn không `TypeError`. | Toàn bộ API integration tests PASS, `test.db` sạch `Attempt`. |
| **TC-03** | E2E Playwright (`1440x900`) — Header 3 Liên kết & Empty State 1 trên `/history` | Khi `test.db` có `0` Attempt: mở `/` kiểm tra `StudioHeader` có đủ 3 link `Kho đề` (`/`), `Lịch sử` (`/history`), `Nạp đề JSON` (`/import`); bấm `Lịch sử` -> mở `/history` với `aria-current="page"`, landmarks `1 header / 1 main / 1 footer`, hiển thị Empty State 1 (`history-empty-state`) kèm nút CTA `"Khám phá Kho đề"` (`href="/"`) và bấm CTA quay lại `/`. | Điều hướng sạch, Empty State 1 hiển thị lịch sự với CTA chuẩn xác. |
| **TC-04** | E2E Playwright (`1440x900`) — Làm nhiều lượt bài, Tích hợp Ngược lên Kho đề `/` & Bộ lọc Trạng thái | Làm & nộp các lượt bài: (1) `ancient-obsidian-maritime-networks` (Single Passage), (2) `academic-full-test-01?passage=2` (Single Passage từ Full Test -> trên `/` hiện `bestBandIsEstimated` kèm ghi chú ước lượng P2), và (3) `academic-full-test-01` (Full Test chính thức -> trên `/` ưu tiên `bestAttempt` chính thức). Quay lại Kho đề `/` (và F5 reload): (a) các thẻ đề đã làm hiển thị huy hiệu `Đã làm` (không phải `<button>`), đúng `completedAttemptsCount`, điểm & Band của cùng `bestAttempt` (`tabular-nums`); (b) bấm bộ lọc trạng thái `Đã làm` -> chỉ hiện các đề đã hoàn thành; bấm `Chưa làm` -> chỉ hiện đề chưa hoàn thành (VD `mycorrhizal-forest-communication`). | Kho đề `/` phản ánh chính xác `bestAttempt` duy nhất từ SQLite và lọc trạng thái hoạt động thực tế. |
| **TC-05** | E2E Playwright (`1440x900`) — Dashboard `/history`: 4 KPIs, Biểu đồ Xu hướng Band (`1` điểm, `0.0`, `>= 6–10` điểm), Bảng Điểm mạnh/Yếu & F5 Persistence | Kiểm chứng trên `/history`: (a) trường hợp chỉ có `1` lượt làm bài (kể cả biên `bandScore = 0.0`) biểu đồ `history-band-trend-card` render SVG hợp lệ không `NaN`, không cắt mép tại `0.0`/`9.0`; (b) sau nhiều lượt (`>= 6` lượt hỗn hợp `FULL_TEST` chính thức và `SINGLE_PASSAGE` ước lượng, có câu đúng & sai tạo dạng câu yếu `< 100%`): 4 thẻ KPI hiển thị đúng tổng lượt, Band TB/cao nhất, độ chính xác TB (`tabular-nums`); biểu đồ SVG sắp xếp cũ -> mới và phân biệt rõ điểm chính thức vs ước lượng; bảng `history-question-type-stats` xếp dạng hay sai nhất lên đầu kèm badge yếu (`history-weakest-badge-*`); (c) bấm `page.reload()` (`F5`) -> toàn bộ số liệu giữ nguyên 100% từ SQLite. | Thống kê, biểu đồ (từ `1` điểm, biên `0.0`, nhiều điểm) & phân tích dạng câu yếu khớp tuyệt đối dữ liệu thật SQLite và bền vững sau F5. |
| **TC-06** | E2E Playwright (`1440x900`) — Tìm kiếm, Lọc Chế độ, Sắp xếp & Empty State 2 trên `/history` | Trên `/history` với nhiều lượt thuộc cả `FULL_TEST` và `SINGLE_PASSAGE`: kiểm tra lọc `Full Test` / `Passage lẻ` / `Tất cả`, tìm kiếm theo tên đề/nguồn (`history-search-input`), đổi sắp xếp (`Mới nhất`, `Cũ nhất`, `Band cao nhất`, `Điểm cao nhất`) xác nhận thứ tự thẻ đổi đúng; nhập từ khóa không khớp -> hiển thị Empty State 2 (`history-filter-empty`) -> bấm `"Xóa bộ lọc"` khôi phục đầy đủ danh sách. | Tìm kiếm, lọc chế độ, sắp xếp & Empty State 2 hoạt động chính xác. |
| **TC-07** | E2E Playwright (`1440x900`) — Mở lại Review Dẫn chứng & Luồng Làm lại Thông minh (`?retake=1`) | Từ 1 dòng lịch sử trên `/history`: (a) bấm **"Xem lại giải thích & dẫn chứng"** -> mở thẳng `/result/[attemptId]?view=review` ở chế độ Split-Screen Review 2 cột, giữ nguyên highlight & giải thích + tự cuộn dẫn chứng hoạt động bình thường; (b) tạo trước một nháp dở dang trong `localStorage` cho `academic-full-test-01?passage=2` (và 1 nháp khác scope `:full` để kiểm tra cô lập), rồi từ `/history` (hoặc `/result/[attemptId]`) bấm **"Làm lại"** trỏ `?passage=2&retake=1` -> phòng thi mở mới sạch sẽ (`0/13` câu, `20:00`, **không** hiện `ResumeDraftDialog` của nháp `?passage=2` cũ, nháp `:full` không bị xóa nhầm), URL tự gỡ `retake=1` về `/practice/academic-full-test-01?passage=2` (giữ nguyên `?passage=2`); (c) bấm **F5 ngay khi chưa làm câu nào** -> **không** hiện `ResumeDraftDialog`; (d) trả lời 1 câu (VD `question-select-14` = `"ii"`) rồi bấm **F5 lần 2** -> **có** hiện `ResumeDraftDialog` khôi phục đúng câu vừa làm! | Mở lại Review 2 cột nguyên vẹn; `?retake=1` xóa đúng nháp scope cũ, giữ `?passage=N`, không bật dialog khi F5 rỗng và khôi phục bình thường khi làm tiếp rồi F5. |
| **TC-08** | E2E Playwright (`390x844` Mobile) — Responsive `/history`, `StudioHeader` 3 Links, Biểu đồ `>= 6–10` điểm & Sửa Pill Lọc Review (`review-questions-pane.tsx:203`) | Trên viewport `390x844`: (a) mở `/`, `/history` (với `>= 6–10` lượt làm bài), `/import` kiểm tra `StudioHeader` hiện đủ 3 link (`Kho đề`, `Lịch sử`, `Nạp đề JSON`) không vỡ chữ xuống dòng trong từng nút (`whitespace-nowrap`), nhãn trục X biểu đồ `BandTrendChart` tự giãn không chồng đè nhau, bảng/thẻ `/history` rõ ràng, `scrollWidth <= clientWidth` (`0px` tràn ngang); (b) mở `/result/[attemptId]?view=review` -> chuyển sang tab `"Câu hỏi"` -> kiểm tra 4 nút lọc (`review-filter-all`, `review-filter-incorrect`, `review-filter-unanswered`, `review-filter-flagged`) dùng `flex-wrap`, nút `"Gắn cờ"` hiển thị trọn vẹn trong `role="group"` (`box.x + box.width <= 390`, `group.scrollWidth <= group.clientWidth`), `0px` tràn ngang toàn trang. | Giao diện Mobile `390x844` sạch đẹp `0px` tràn ngang, header & biểu đồ nhiều điểm gọn gàng, nút `"Gắn cờ"` trong Review hết bị cắt mép. |
| **TC-09** | Security & Zero Answer Leakage | Sau khi đã hoàn thành nhiều `Attempt` ở cả `FULL_TEST` và `SINGLE_PASSAGE`, kiểm tra SSR `/`, `/history`, `/practice/academic-full-test-01`, API `GET /api/tests`, `GET /api/tests/academic-full-test-01`, `GET /api/attempts` xác nhận `0` xuất hiện `acceptedAnswers`, `"explanation"`, `evidenceQuote`, `evidenceParagraphLabel`. | 100% Zero Answer Leakage trước khi nộp bài và trên API lịch sử/kho đề. |
| **TC-10** | Regression, Thứ tự Chạy E2E, Build & Hygiene | Chạy `npx tsc --noEmit`, `npm run build`, `npm test`, `npm run test:e2e` (đầy đủ `sprint1..6.spec.ts`; giữ nguyên 100% `tests/e2e/sprint1.spec.ts`); kiểm tra riêng thứ tự `npx playwright test tests/e2e/sprint6.spec.ts tests/e2e/sprint1.spec.ts` đều PASS và `prisma/test.db` còn `0` `Attempt`; `0` console error, `0` page error, `0` failed network request ngoài status chủ đích; và dọn sạch `prisma/dev.db` sau kiểm định `/browser` (`3` đề mẫu, `0` attempt thử nghiệm). | `0` lỗi TypeScript/Build, 100% test Sprint 1–6 PASS ở mọi thứ tự chạy, `test.db` & `dev.db` sạch sẽ. |

---

## 4. Ngưỡng Chất lượng & Chữ ký Đồng thuận

- **Quality Bar bắt buộc:** Mọi trục phải đạt `>= 8/10`:
  - `Product Depth >= 8/10`
  - `Functionality >= 8/10`
  - `Visual Design >= 8/10`
  - `Code Quality >= 8/10`
- **Chữ ký đồng thuận:**
  - `@generator`: [x] Đã cập nhật trọn vẹn **5 nhóm điểm phản biện** từ `@evaluator` vào `.harness/contract.md` cho **Sprint 6 (`Status: DRAFT`)**, giữ nguyên không chạm vào `src/`, chờ `@evaluator` rà soát và ký duyệt `APPROVED`.
  - `@evaluator`: [x] Đã rà soát lần 2 toàn bộ 5 nhóm điểm phản biện (Edge cases `?retake=1` dưới React 19 Strict Mode, quy chuẩn 01 `bestAttempt` duy nhất trên Kho đề `/`, tương thích `sprint1..5.spec.ts` kể cả `sprint3.spec.ts:655-659, 678`, `StudioHeader`/`BandTrendChart` trên `390x844`, guard `GET /api/attempts` & dữ liệu cũ) và ký duyệt `APPROVED`.




