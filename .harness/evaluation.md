# BÁO CÁO ĐÁNH GIÁ ĐỘC LẬP — SPRINT 6
**Tính năng:** Lịch sử Làm bài, Phân tích Tiến độ Cá nhân & Luồng Luyện lại  
**Commit kiểm định:** `7767501` (`sprint-6: attempt history, skill analytics and retake flow`)  
**Ngưỡng chất lượng bắt buộc (`QUALITY BAR`):** `>= 8/10` trên cả 4 trục  

---

## 1. Chấm điểm Hard Thresholds (Sprint 6)

- **Product Depth**: `9/10`
- **Functionality**: `9/10`
- **Visual Design**: `9/10`
- **Code Quality**: `9/10`
- **Kết luận**: `PASS`

---

## 2. Bằng chứng Kiểm thử Thực tế Độc lập (`TC-01..TC-10`)

### A. Kiểm tra Build, Typecheck & Bộ test tự động
1. **TypeScript (`npx tsc --noEmit`):** `0` lỗi.
2. **Production Build (`npm run build`):** Next.js `16.4.6` (Turbopack) biên dịch thành công toàn bộ routes (`/`, `/_not-found`, `/history`, `/import`, `/practice/[slug]`, `/result/[attemptId]`, `/api/attempts`, `/api/attempts/[attemptId]`, `/api/tests`, `/api/tests/[slug]`, `/api/tests/import`, `/api/tests/template`) — `/history` và `/api/attempts` build sạch ở chế độ `Dynamic`.
3. **Unit & Integration (`npm test` — Vitest):** **7/7 files, 50/50 tests PASS (`3.38s`)**:
   - `tests/unit/history-analytics.test.ts`: **5/5 PASS** (`TC-01` — `0` lượt hoàn thành, `1` lượt biên `score = 0 / bandScore = 0.0`, hỗn hợp `FULL_TEST` vs `SINGLE_PASSAGE` sắp xếp `bandTrend` cũ -> mới & cộng dồn `cumulativeQuestionTypeStats` không đếm trùng `attemptsCount`, toàn bộ `100%` -> `weakestAccuracy = null` & `0` dạng yếu, lọc `mode`/`q` & 4 kiểu sắp xếp kèm `toTimestampMs` xử lý invalid date).
   - `tests/integration/db-seed-and-api.test.ts`: **6/6 PASS** (`TC-02` — gồm `TC-07 (Sprint 6)` kiểm chứng `GET /api/attempts` `200` khi `0` attempt, `400 { error, details }` khi `?mode=INVALID`, `?sort=random`, `?mode=`, `?sort=`, `?q` > 200 ký tự, `200` khi `q="   "`; `GET /api/tests` chọn đúng 01 `bestAttempt` duy nhất ưu tiên `FULL_TEST` chính thức hơn `?passage=2` ước lượng và đồng bộ `bestScore`/`bestScoreTotalQuestions`/`bestBandScore`/`bestBandIsEstimated`/`bestAttemptPassageNumber`; hồi phục an toàn bản ghi `Attempt` cũ/corrupt có `score: null`, `bandScore: null`, `submittedAt: null`, `questionTypeBreakdown` lỗi và `questions` chứa `null`/sai `status`; bảo toàn Zero Answer Leakage).
   - Không hồi quy toàn bộ unit test Sprint 1–5 (`test-import-validator.test.ts` 15/15, `grader.test.ts` 8/8, `exam-workspace.test.ts` 6/6, `exam-questions.test.ts` 5/5, `evidence-locator.test.ts` 5/5).
4. **End-to-End Browser (`npm run test:e2e` — Playwright trên `http://127.0.0.1:3100` & `prisma/test.db`):** **39/39 PASS (`1.7m`)**:
   - **Sprint 1 (`sprint1.spec.ts` — 5/5 PASS):** Giữ nguyên 100% không chỉnh sửa (`git diff 55b7786..7767501 -- tests/e2e/sprint1.spec.ts` rỗng).
   - **Sprint 2 (`sprint2.spec.ts` — 7/7 PASS)**, **Sprint 3 (`sprint3.spec.ts` — 7/7 PASS — nguyên vẹn không phải sửa kể cả `result-retry-link` nhờ `useLayoutEffect` strip `?retake=1` sớm)**, **Sprint 4 (`sprint4.spec.ts` — 6/6 PASS — cập nhật 2 assertion `href` của `result-retry-link` sang `?retake=1` & `?passage=2&retake=1`)**, **Sprint 5 (`sprint5.spec.ts` — 7/7 PASS)**.
   - **Sprint 6 (`sprint6.spec.ts` — 7/7 PASS):**
     - `TC-03`: `StudioHeader` 3 liên kết (`Kho đề`, `Lịch sử`, `Nạp đề JSON`), `aria-current="page"`, landmarks `1 header / 1 main / 1 footer`, Empty State 1 (`history-empty-state`) & CTA quay lại `/`.
     - `TC-04`: Tích hợp ngược lên Kho đề `/` sau khi nộp Single Passage và `?passage=2` (hiển thị `Ước lượng P2`, `11/13 câu`) rồi nộp tiếp `FULL_TEST` chính thức (chuyển sang ưu tiên `bestAttempt` chính thức `2/40 câu`, `Band 1.5`, `2 lần làm`, badge là `<span>` không xung đột nút lọc `Đã làm`), cùng lọc `Đã làm` / `Chưa làm`.
     - `TC-05`: `/history` ở case `1` lượt `bandScore = 0.0` (SVG finite, không cắt mép), sau `6` lượt hỗn hợp (4 KPIs `tabular-nums`, `BandTrendChart` phân tách `official` vs `estimated`, bảng `QuestionType` xếp yếu nhất lên đầu kèm `history-weakest-badge-*`, bền vững F5), và case `100%` hiện `"Hoàn thành xuất sắc mọi dạng bài"` (`0` badge yếu).
     - `TC-06`: Lọc chế độ (`FULL_TEST` / `SINGLE_PASSAGE` / `ALL`), tìm kiếm `q`, 4 kiểu sắp xếp (`oldest`, `highest_band`, `highest_score`, `newest`) đổi thứ tự chuẩn xác, Empty State 2 (`history-filter-empty`) + nút xóa bộ lọc.
     - `TC-07`: Mở thẳng Split-Screen Review 2 cột (`?view=review`) từ `/history` giữ nguyên highlight & tự cuộn dẫn chứng; luồng `?passage=2&retake=1` xóa đúng nháp `:passage-2` mà giữ nguyên nháp `:full`, gỡ `retake=1` giữ nguyên `?passage=2`, bấm F5 khi chưa làm câu nào không bật `ResumeDraftDialog`, làm tiếp Q14 rồi F5 lần 2 bật `ResumeDraftDialog` khôi phục đúng đáp án.
     - `TC-08`: Mobile `390x844` kiểm tra `StudioHeader` 3 nút `height <= 46` không vỡ dòng, `/history` với `8` lượt làm bài giãn nhãn trục X (`<= 7` nhãn, giữ `#1` & `#8`), `0px` tràn ngang trên `/`, `/history`, `/import`, và xác minh fix `flex-wrap` trên thanh pill lọc Review (`review-questions-pane.tsx:203`) giúp nút `Gắn cờ` hiển thị trọn vẹn trong `390px`.
     - `TC-09`: Zero Answer Leakage trên `/`, `/history`, `/practice/academic-full-test-01`, `/api/tests`, `/api/tests/academic-full-test-01`, `/api/attempts`.
   - **Kiểm tra chạy phối hợp & cô lập `prisma/test.db`:** Chạy `npx playwright test tests/e2e/sprint6.spec.ts tests/e2e/sprint1.spec.ts` đạt **12/12 PASS (`33.7s`)**; kiểm tra trực tiếp `prisma/test.db` sau đó còn `3` đề mẫu và `0` bản ghi `Attempt`.

### B. Kiểm chứng Live `/browser`, Ảnh chụp Thị giác (`next start -p 3107`) & Dọn `prisma/dev.db`
1. **Xác thực 2 bản ghi `/browser` trên `prisma/dev.db` & Live Production Server (`http://127.0.0.1:3107`):**
   - `cmwzftqex0001orcsfn9gd7j7` (`ancient-obsidian-maritime-networks`, `2/13`, `15.4%`, Band `3.0` ước lượng).
   - `cmwzfu0bl0003orcs5k5ssmzh` (`academic-full-test-01`, `passageNumber = 2`, `3/13`, `23.1%`, Band `3.5` ước lượng).
   - Kiểm tra live `GET /api/attempts` (`200`, `totalCompletedCount = 2`, `avgBand = 3.3`, `highBand = 3.5`, `avgAcc = 19.3`, `0` leakage), `GET /api/attempts?mode=INVALID` (`400 { error, details }`), `GET /api/tests` (xác nhận `academic-full-test-01` trả `bestScore: 3, bestScoreTotalQuestions: 13, bestBandScore: 3.5, bestBandIsEstimated: true, bestAttemptPassageNumber: 2`).
   - Kiểm tra trực tiếp trên Chromium headless ở Desktop `1440x900` (`/` & `/history`: `sw=1440/cw=1440`, `1 header / 1 main / 1 footer`, `fontVariantNumeric: "tabular-nums"`) và Mobile `390x844` (`sw=390/cw=390`, 3 nút header `right = 96, 186, 311 <= 390`, `height = 36px`), `0` console/page/HTTP errors; đối chiếu trực quan ảnh `/browser` (`final_step_40.png`) cùng ảnh chụp `/` và `/history` trên Desktop & Mobile.
2. **Dọn sạch `prisma/dev.db` (`TC-10`):** Đã xóa `2` bản ghi `Attempt` thử nghiệm khỏi `prisma/dev.db`; xác nhận `deletedCount: 2, remainingAttempts: 0, remainingTests: 3, totalTests: 3`.

### C. Rà soát Mã nguồn (`src/`)
- `src/lib/ielts-types.ts` (`526` dòng) & `src/lib/history-analytics.ts` (`302` dòng): Module thuần 0 phụ thuộc Next.js/Prisma, xử lý an toàn `0` lượt, biên `0.0`, `toTimestampMs` chống `NaN`, tie-break deterministic cho cả 4 kiểu sort.
- `src/lib/attempt-service.ts` (`1215` dòng) & `src/app/api/attempts/route.ts` (`136` dòng): Validate query Zod chặt (`400 { error, details }`), chỉ truy vấn metadata + breakdown tóm tắt, hồi phục an toàn dữ liệu cũ/corrupt, Zero Answer Leakage 100%.
- `src/lib/test-service.ts` (`601` dòng), `src/components/test-library-client.tsx` (`562` dòng), `src/components/test-detail-dialog.tsx` (`254` dòng): Chọn đúng 01 `bestAttempt` duy nhất (ưu tiên `FULL_TEST` chính thức), đồng bộ hiển thị giữa thẻ đề và dialog chi tiết.
- `src/components/studio-header.tsx` (`87` dòng), `src/app/history/page.tsx` (`58` dòng), `src/components/history/*`: Layout sạch đẹp, biểu đồ SVG/HTML thuần chống chia `0` và tự giãn nhãn trục X khi `n >= 8`.
- `src/app/practice/[slug]/page.tsx` (`64` dòng), `src/components/practice/practice-workspace.tsx` (`1132` dòng), `src/components/practice/questions-pane.tsx` (`isReady={draftChecked}`), `src/components/result/result-overview-client.tsx` (`?retake=1`), `src/components/result/review-questions-pane.tsx` (`flex-wrap`), `src/components/result/review-split-workspace.tsx` (cải thiện `scrollIntoView` cho block cao): Xử lý `?retake=1` an toàn dưới React 19 Strict Mode và sửa triệt để pill lọc Review ở `390px`.

---

## 3. Nhận xét Chi tiết & Điểm Ghi nhận Nhỏ (Không chặn PASS)
1. **Khoảng lề trái của điểm `#1` trên `BandTrendChart` (`src/components/history/band-trend-chart.tsx:16`):** Với `PAD_LEFT = 42`, nhãn trục tung `3.0` (`x = 34`, `textAnchor="end"`) nằm rất sát viền halo của điểm dữ liệu đầu tiên `#1` (`cx = 42`, `r = 10` khi chọn) nếu `#1` rơi đúng vùng `3.0`; tăng `PAD_LEFT` lên `48–52` trong đợt tinh chỉnh sau sẽ giúp nhãn trục tung tách thoáng hơn.
2. **Độ rộng cụm metric trên `HistoryAttemptCard` Desktop (`src/components/history/history-attempt-card.tsx:87-107`):** Khi tiêu đề đề dài xuống 2 dòng (VD `Academic Full Test 01...`), hộp `"Điểm số"` / `"Band ước lượng"` bên phải co lại làm nhãn `"Điểm số"` và `"Band ước lượng"` xuống 2 dòng và cụm nút hành động tự xuống hàng; thêm `whitespace-nowrap` cho tiêu đề metric và `shrink-0` sẽ giúp các thẻ đồng đều tuyệt đối.

## 4. Danh sách lỗi bắt buộc sửa
- Không có lỗi bắt buộc sửa (`0` lỗi blocking). **Sprint 6 đạt `PASS` ngay ở vòng 0/3.**

---

<details>
<summary>Lưu trữ Báo cáo Đánh giá Độc lập — Sprint 5 (Commit 55b7786 — PASS 9/9/9/9)</summary>

# BÁO CÁO ĐÁNH GIÁ ĐỘC LẬP — SPRINT 5
**Tính năng:** Giải thích Chi tiết & Tính năng Tự cuộn Định vị Câu Dẫn chứng trên Bài đọc  
**Commit kiểm định:** `55b7786` (`sprint-5: split-screen review, explanations and evidence auto-scroll`)  
**Ngưỡng chất lượng bắt buộc (`QUALITY BAR`):** `>= 8/10` trên cả 4 trục  

---

## 1. Chấm điểm Hard Thresholds (Sprint 5)

- **Product Depth**: `9/10`
- **Functionality**: `9/10`
- **Visual Design**: `9/10`
- **Code Quality**: `9/10`
- **Kết luận**: `PASS`

---

## 2. Bằng chứng Kiểm thử Thực tế Độc lập (`TC-01..TC-10`)

### A. Kiểm tra Build, Typecheck & Bộ test tự động
1. **TypeScript (`npx tsc --noEmit`):** `0` lỗi.
2. **Production Build (`npm run build`):** Next.js `16.4.6` (Turbopack) biên dịch thành công toàn bộ routes (`/`, `/_not-found`, `/import`, `/practice/[slug]`, `/result/[attemptId]`, `/api/attempts`, `/api/attempts/[attemptId]`, `/api/tests`, `/api/tests/[slug]`, `/api/tests/import`, `/api/tests/template`) — không lỗi `<Suspense>`/`useSearchParams()`.
3. **Unit & Integration (`npm test` — Vitest):** **6/6 files, 44/44 tests PASS (`3.22s`)**:
   - `tests/unit/evidence-locator.test.ts`: **5/5 PASS** (`TC-01` — `normalizeWithIndexMap` + `toLengthPreservingLowercase` giữ bất biến độ dài 1-1 kể cả `\u0130`, chuẩn hóa smart quotes/dashes/`\u00A0` và bảo toàn nguyên văn gốc `content.slice(start, end)`; `locateAllEvidenceInPassage` ưu tiên `evidenceParagraphLabel`, fallback quét Passage, khớp `100%` toàn bộ `evidenceQuote` trong `data/tests/*.json`, trả `found: false` an toàn khi khuyết/lệch quote; `buildEvidenceOverlaySegments` chia nguyên tử cả khi highlight cá nhân cắt đầu/giữa/cuối/bao trùm và nhiều câu trùng/giao quote không mất/không lặp ký tự, mỗi `questionNumber` chỉ xuất hiện 1 lần trong `startingEvidenceQuestionNumbers`; kiểm toán WCAG AA `>= 4.5:1` cho toàn bộ cặp màu `evidence` & `underline` trên `surfaceBg` lẫn cả 3 màu `highlights` trên `light`, `warm`, `dark`).
   - `tests/integration/db-seed-and-api.test.ts`: **5/5 PASS** (`TC-02` — gồm `TC-06 (Sprint 5)` kiểm chứng `POST /api/attempts` & `GET /api/attempts/[id]` trả đủ `passages`, `highlights`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel` đúng phạm vi Full Test vs `?passage=2` không rò rỉ Passage 1/3; giả lập bản ghi `Attempt` cũ định dạng Sprint 4 với `highlightsJson: "null"`, `flaggedJson: ""`, `gradedDetailsJson` tối giản hoặc `"null"` đều hồi phục an toàn từ SQLite không `TypeError`; tái khẳng định Zero Answer Leakage trên `/api/tests` & `/api/tests/[slug]` sau khi có `Attempt` `COMPLETED`).
   - Không hồi quy các bộ unit test Sprint 1–4 (`test-import-validator.test.ts` 15/15, `grader.test.ts` 8/8, `exam-workspace.test.ts` 6/6, `exam-questions.test.ts` 5/5).
4. **End-to-End Browser (`npm run test:e2e` — Playwright trên `http://127.0.0.1:3100` & `prisma/test.db`):** **32/32 PASS (`1.3m`)**:
   - **Sprint 1 (`sprint1.spec.ts` — 5/5 PASS):** Giữ nguyên 100% không chỉnh sửa (`git diff 869ce33..55b7786 -- tests/e2e/sprint1.spec.ts` rỗng).
   - **Sprint 2 (`sprint2.spec.ts` — 7/7 PASS)**, **Sprint 3 (`sprint3.spec.ts` — 7/7 PASS)**, **Sprint 4 (`sprint4.spec.ts` — 6/6 PASS):** Dùng helper dùng chung `clearTestDbAttempts()` tại `tests/e2e/helpers/test-db.ts` và PASS toàn bộ không hồi quy.
   - **Sprint 5 (`sprint5.spec.ts` — 7/7 PASS):**
     - `TC-03`: Tổng quan <-> Review 2 cột qua `overview-view-evidence-27`, URL đồng bộ `?view=review` / xóa khi về Tổng quan, khóa `100dvh` (`mainCount: 1`, `footerCount: 0` khi Review & hiện lại khi Tổng quan, `scrollHeight <= clientHeight`), 2 cột cuộn độc lập, tự cuộn chiều thuận xuyên 3 Passages (`Q27 -> Q14 -> Q1`).
     - `TC-04`: Highlight vàng cắt biên đầu `"kilometres wide. Crucially, these crossings took place"` & mint cắt giữa `"millennia before the advent"` trên Paragraph C giữ nguyên chồng lớp với `[Câu 1]`, ghép `[data-passage-segment="true"]` khớp 100% văn bản gốc, `btnInBtn: 0`, `btnInMark: 0`, `markInBtn: 0`, kéo `review-resizer` thay đổi chiều rộng mượt, `0px` tràn ngang.
     - `TC-05`: Đủ 4 bộ lọc Review, empty state `review-filter-empty` + `review-filter-reset-all`, diễn giải `KEY — text` cho `MATCHING_HEADINGS` & `groupAcceptedAnswers` cho `MCQ_MULTI`, bấm `[Câu 1]` khi đang bật `"Chỉ câu sai"` tự reset bộ lọc về `"Tất cả"` và cuộn tới `#review-question-1`.
     - `TC-06`: Cô lập `?passage=2` (chỉ Q14–26), cặp trùng quote `Q25`/`Q26` tách riêng badge không lồng nhau và nhảy đúng thẻ câu, F5 reload trên `?view=review` giữ nguyên Review + highlights + explanations từ SQLite.
     - `TC-07`: Mobile `390x844` bảo toàn cuộn thủ công khi chuyển `"Câu hỏi"` <-> `"Bài đọc"`, tự cuộn 2 chiều kèm tự chuyển tab, `0px` tràn ngang (`scrollWidth <= clientWidth`).
     - `TC-08`: 3 themes `light`/`warm`/`dark`, cỡ chữ `S` -> `XL` không mất `scrollTop`, không trùng `data-testid` (`toHaveCount(1)`), reload giữ preferences từ `localStorage`.
     - `TC-09`: Zero Answer Leakage tuyệt đối trên `/practice/academic-full-test-01`, `/api/tests`, `/api/tests/academic-full-test-01` sau khi đã có `Attempt` `COMPLETED`.
   - **Kiểm tra thứ tự chạy & cô lập `prisma/test.db`:** Chạy `npx playwright test tests/e2e/sprint5.spec.ts tests/e2e/sprint1.spec.ts` đạt **12/12 PASS (`36.9s`)**; xác nhận `prisma/test.db` còn `0` bản ghi `Attempt` sau khi kết thúc.

### B. Kiểm chứng Live `/browser`, Ảnh chụp Thị giác (`next start -p 3106`) & Dọn `prisma/dev.db`
1. **Xác thực 2 bản ghi `/browser` trên `prisma/dev.db` & Live Production Server (`http://127.0.0.1:3106`):**
   - `cmwze9q9d0001or3okw3h8z4y` (`ancient-obsidian-maritime-networks`): `score = 1/13`, `bandScore = 2.0`, `flaggedJson = "[2]"`, `highlightsJson` chứa highlight vàng `[610, 664)` cắt biên dẫn chứng Q1 Paragraph C.
   - `cmwzebzs10003or3o3uufa9jg` (`academic-full-test-01`): `FULL_TEST`, `score = 2/40`, `bandScore = 1.5`, nhảy xuyên Passage 1 -> Passage 3 Q27 và cặp trùng quote `Q4`/`Q7` ở Passage 1 Đoạn C.
   - Kiểm tra trực tiếp trên trình duyệt headless với `next start`: Desktop `1440x900` (`sw=1440/cw=1440`, `sh=900/ch=900`, `mains=1`, `footers=0`, `btnInBtn=0`, `btnInMark=0`) ở đủ 3 themes `light`, `warm`, `dark`; Mobile `390x844` (`sw=390/cw=390`, `sh=844/ch=844`) ở cả tab `"Bài đọc"` & `"Câu hỏi"`, `0` console/page/network errors; đối chiếu trực quan ảnh `/browser` (`final_step_46.png`) cùng 5 ảnh chụp kiểm chứng độc lập trên Desktop/Mobile.
2. **Dọn sạch `prisma/dev.db` (`TC-10`):** Đã xóa `2` bản ghi `Attempt` thử nghiệm khỏi `prisma/dev.db`; xác nhận `REMAINING_ATTEMPTS: 0` và còn đúng `3` đề mẫu `isSeeded: true`.

### C. Rà soát Mã nguồn (`src/`)
- `src/lib/evidence-locator.ts` (`347` dòng): Thuần 0 phụ thuộc ngoài, ánh xạ UTF-16 1-1 chuẩn xác và chia đoạn nguyên tử sạch sẽ.
- `src/lib/exam-theme.ts` (`240` dòng): Bổ sung bảng màu `evidence` trên `light`/`warm`/`dark` (với `dark.evidence.underline = "#BFDBFE"`, `light/warm.evidence.border = "#2563EB"`) đạt chuẩn WCAG AA `>= 4.5:1`.
- `src/lib/attempt-service.ts` (`937` dòng): Guard `safeJsonArray`/`safeJsonObject`/`sanitizeHighlightsForPassages` xử lý an toàn mọi `Attempt` Sprint 4 cũ, lọc đúng `visibleDbPassages` khi `?passage=N`, không đụng `src/lib/test-service.ts`.
- `src/components/studio-chrome.tsx` (`93` dòng) & `src/app/result/[attemptId]/page.tsx` (`51` dòng): Context `StudioChromeLayoutContext` khóa `100dvh` sạch không lỗi `<Suspense>`, tự reset khi chuyển route, đồng bộ `?view=review`.
- `src/components/result/result-overview-client.tsx` (`975` dòng), `review-split-workspace.tsx` (`805` dòng), `review-passage-pane.tsx` (`445` dòng), `review-questions-pane.tsx` (`694` dòng): Không lồng `<main>`, không lồng `<button>`, giữ đúng 1 `role="tablist"`, chặn click nhảy khi đang quét copy text (`!sel.isCollapsed`), tự cuộn hai chiều mượt mà kèm `nonce` chống race condition.

---

## 3. Nhận xét Chi tiết & Điểm Ghi nhận Nhỏ (Không chặn PASS)
1. **Thanh pill bộ lọc trên Mobile `390x844` (`src/components/result/review-questions-pane.tsx:203`):** Vùng chứa 4 nút lọc (`Tất cả`, `Chỉ câu sai`, `Bỏ trống`, `Gắn cờ`) hiện dùng `flex-nowrap overflow-x-auto sm:flex-wrap`, nên ở bề rộng `390px` nút cuối (`Gắn cờ`) bị cắt nhẹ mép phải trong vùng cuộn nội bộ của thanh lọc (trong khi `documentElement.scrollWidth === 390` vẫn đạt `0px` tràn trang). Có thể cân nhắc đổi sang `flex-wrap` cả trên Mobile ở Sprint 6 để hiện đủ 4 nút không cần kéo ngang thanh lọc.

## 4. Danh sách lỗi bắt buộc sửa
- Không có lỗi bắt buộc sửa (`0` lỗi blocking). **Sprint 5 đạt `PASS` ngay ở vòng 0/3.**

</details>

---

<details>
<summary>Lưu trữ Báo cáo Đánh giá Độc lập — Sprint 4 (Commit 869ce33 — PASS 9/9/9/9)</summary>

# BÁO CÁO ĐÁNH GIÁ ĐỘC LẬP — SPRINT 4
**Tính năng:** Chấm điểm Tự động Chuẩn IELTS, Quy đổi Band Score & Tổng quan Kết quả  
**Commit kiểm định:** `869ce33` (`sprint-4: ielts auto-grading, band score and result analytics`)  
**Ngưỡng chất lượng bắt buộc (`QUALITY BAR`):** `>= 8/10` trên cả 4 trục  

---

## 1. Chấm điểm Hard Thresholds (Sprint 4)

- **Product Depth**: `9/10`
- **Functionality**: `9/10`
- **Visual Design**: `9/10`
- **Code Quality**: `9/10`
- **Kết luận**: `PASS`

---

## 2. Bằng chứng Kiểm thử Thực tế Độc lập (`TC-01..TC-09`)

### A. Kiểm tra Build, Typecheck & Bộ test tự động
1. **TypeScript (`npx tsc --noEmit`):** `0` lỗi.
2. **Production Build (`npm run build`):** Next.js `16.4.6` (Turbopack) biên dịch thành công toàn bộ routes (`/`, `/import`, `/practice/[slug]`, `/result/[attemptId]`, `/api/attempts`, `/api/attempts/[attemptId]`, `/api/tests`, `/api/tests/[slug]`, `/api/tests/import`, `/api/tests/template`).
3. **Unit & Integration (`npm test` — Vitest):** **5/5 files, 38/38 tests PASS (`2.97s`)**:
   - `tests/unit/grader.test.ts`: **8/8 PASS** (`TC-01` — `normalizeIeltsAnswer` bảo toàn `%`, `.`, `-`, `'` trên `"25%"`, `"3.5"`, `"well-known"`, `"counter–illumination"`, `"Bacteria’s"` đồng nhất `countIeltsWords` & `wordLimit`; đối chiếu đa biến thể Anh–Anh/Anh–Mỹ, mạo từ tùy chọn, số/chữ; phạt vượt `wordLimit` trên cả 4 dạng điền từ; phân tách chặt `TFNG` vs `YNNG`; chấm độc lập không phụ thuộc thứ tự & chống trùng `MCQ_MULTI` qua `Set` + `groupAcceptedAnswers`; bảng `scoreToIeltsBand` đủ `0..40` & biên `NaN`/`<0`/`>40`; `calculateEstimatedBand` cho đề `13` & `14` câu; chỉ chấm câu thuộc `visiblePassages` và tính đúng `passageBreakdown` + `questionTypeBreakdown`).
   - `tests/integration/db-seed-and-api.test.ts`: **4/4 PASS** (`TC-02` — gồm `TC-05 (Sprint 4)` kiểm chứng `POST /api/attempts` `413` >1MB, `400` với JSON hỏng/rỗng/non-object/`[]`/`null`/primitive, vượt giới hạn keys/chars/highlights, cross-check `mode` <-> `passageNumber`; `404` đề không tồn tại; `201` cho Full Test, `?passage=2` từ Full Test & Passage lẻ độc lập; `GET /api/attempts/[attemptId]` `200`/`404`; Zero Answer Leakage trên `/api/tests` & `/api/tests/[slug]` ngay cả khi đã có `Attempt` `COMPLETED`; tự dọn `createdAttemptIds`).
   - Không hồi quy các bộ unit test Sprint 1–3 (`test-import-validator.test.ts` 15/15, `exam-workspace.test.ts` 6/6, `exam-questions.test.ts` 5/5).
4. **End-to-End Browser (`npm run test:e2e` — Playwright trên `http://127.0.0.1:3100` & `prisma/test.db`):** **25/25 PASS (`59.8s`)**:
   - **Sprint 1 (`sprint1.spec.ts` — 5/5 PASS):** `TC-04..TC-08` giữ nguyên 100% không chỉnh sửa và PASS hoàn toàn.
   - **Sprint 2 (`sprint2.spec.ts` — 7/7 PASS):** `TC-02..TC-08` PASS (gồm `TC-07` nâng cấp tự thu bài `00:00` gửi đúng 1 `POST /api/attempts`, thêm ticks vẫn không bắn lặp, điều hướng `/result/[attemptId]` & quay lại `/`).
   - **Sprint 3 (`sprint3.spec.ts` — 7/7 PASS):** `TC-02..TC-08` PASS (gồm `TC-07` nộp thủ công `6/13` câu đúng, `6 Đúng · 0 Sai · 7 Bỏ trống`, `01:00`, xóa nháp `localStorage`, làm lại sạch & nhánh `00:00`).
   - **Sprint 4 (`sprint4.spec.ts` — 6/6 PASS):**
     - `TC-03`: Full Test `academic-full-test-01` chấm chuẩn `4/40`, Band `2.5`, `10.0%`, badge phạt vượt word-limit `4/2 từ`, `MCQ_MULTI` chọn ngược `E` + `C` được `1/2`, gắn cờ Q2/Q4, 3 passage breakdowns & type breakdowns khớp tuyệt đối.
     - `TC-04`: Kiểm chứng cả 2 kịch bản Single Passage (`ancient-obsidian-maritime-networks` `2/13` + 4 bộ lọc + bền vững F5 từ SQLite + `"Làm lại đề này"` về đúng URL, và `academic-full-test-01?passage=2` chỉ hiện `Passage 2 (14–26)` + link làm lại giữ nguyên `?passage=2`).
     - `TC-05`: Lỗi `500` giữ nguyên đáp án & nháp `localStorage`, hiển thị `submit-error-alert` & `"Thử nộp lại"`; khi request chậm `450ms` nút đổi `"Đang chấm điểm..."` & disabled, khóa `Escape`/click ngoài trên `submit-confirm-dialog`, chống double-submit tuyệt đối (`1` request), xóa nháp chỉ sau `201`.
     - `TC-06`: Tự thu bài `00:00` gửi đúng 1 request (`20:00`, `result-expired-notice`); khi `00:00` gặp `500`, `timer-expired-dialog` khóa cứng (`Escape`/click ngoài không đóng), giữ nháp `localStorage`, bấm `expired-retry-submit-btn` khôi phục `201` thành công.
     - `TC-07`: `/result/attempt-khong-ton-tai-xyz` trả HTTP `404` với `1 header / 1 main / 1 footer` & link về `/`; `/practice/academic-full-test-01` bảo toàn Zero Answer Leakage.
     - `TC-08`: Chuỗi 85 ký tự không khoảng trắng hiển thị `0px` tràn ngang trên `1440x900` & `390x844`, `result-status-badge-10` duy nhất 1 phần tử DOM; bài `100%` (`Band 9.0`, `100.0%`) hiển thị `"Hoàn thành xuất sắc mọi dạng bài"` và `0` badge yếu.
   - **Cô lập bảng `Attempt` trên `prisma/test.db`:** Xác nhận sau khi chạy `sprint4.spec.ts` + `sprint1.spec.ts` (`11/11 PASS`), bảng `Attempt` trong `prisma/test.db` sạch sẽ còn `0` bản ghi dư thừa.

### B. Kiểm chứng Live `/browser`, Ảnh chụp Thị giác & Dọn `prisma/dev.db`
1. **Xác thực 2 bản ghi `/browser` trên `prisma/dev.db` & Giao diện Thực tế (`next start -p 3105`):**
   - `cmwz9yd3u0001orwg5psp6rm9` (`ancient-obsidian-maritime-networks`): `score = 3/13`, `accuracyPercent = 23.1`, `bandScore = 3.5` (`isEstimatedBand = true`), Q10 `"  Neutron   activation "` chấm `CORRECT` (`wordCount = 2`), Q11 chuỗi dài không khoảng trắng `INCORRECT` xuống dòng gọn trên Mobile `390x844` (`scrollWidth = 390 === clientWidth`), Q2 gắn cờ, `8` câu bỏ trống.
   - `cmwz9z8nz0003orwg49zg9o3c` (`academic-full-test-01?passage=2`): `mode = SINGLE_PASSAGE`, `passageNumber = 2`, `score = 3/13`, `bandScore = 3.5`, Q23–24 `MCQ_MULTI` chọn `C` rồi `A` chấm `2/2` (`groupAcceptedAnswers = ["A", "C"]`), chỉ có `result-passage-row-2` (`Passage 2 (Câu 14–26)`), `result-retry-link` trỏ đúng `/practice/academic-full-test-01?passage=2`, Desktop `1440x900` `scrollWidth = 1440 === clientWidth`, `font-variant-numeric: tabular-nums`, `0` lỗi page/hydration.
   - Đối chiếu trực tiếp ảnh chụp `/browser` (`final_step_19.png`) và ảnh chụp kiểm chứng độc lập trên Desktop & Mobile: bố cục Focused Academic Studio cân đối, màu ngữ nghĩa rõ ràng, Zero Answer Leakage đạt 100% ngay cả khi đã có `Attempt` `COMPLETED`.
2. **Dọn sạch `prisma/dev.db` (`TC-09`):** Đã xóa `2` bản ghi `Attempt` thử nghiệm khỏi `prisma/dev.db`; xác nhận còn lại đúng `3` đề mẫu `isSeeded = true` và `0` bản ghi `Attempt`.

### C. Rà soát Mã nguồn (`src/`)
- `prisma/schema.prisma` (`135` dòng): Bổ sung `SubmitReason` và đầy đủ cột lưu snapshot kết quả kèm index truy vấn.
- `src/lib/grader.ts` (`482` dòng): Thuần logic server, 0 phụ thuộc Prisma/Next, xử lý đầy đủ mọi quy tắc chuẩn hóa & biên IELTS.
- `src/lib/attempt-service.ts` (`568` dòng): Validate Zod chặt chẽ, cross-check `mode` <-> `passageNumber`, format `submittedAtFormatted` deterministic theo `Asia/Ho_Chi_Minh`, tách riêng snapshot khỏi route trả về.
- `src/app/api/attempts/route.ts` (`116` dòng) & `[attemptId]/route.ts` (`21` dòng): Kiểm soát dung lượng `1MB` (`413`), xử lý lỗi JSON an toàn (`400`, không `500`).
- `src/components/practice/practice-workspace.tsx` (`1086` dòng), `exam-dialogs.tsx` (`650` dòng), `exam-topbar.tsx` (`269` dòng): Gỡ hoàn toàn placeholder Sprint 3, dùng `submitLockRef` + `autoSubmitTriggeredRef` chống race condition và chỉ xóa nháp sau `201`.
- `src/components/result/result-overview-client.tsx` (`766` dòng), `src/app/result/[attemptId]/page.tsx` (`34` dòng), `not-found.tsx` (`32` dòng): Cấu trúc 1 DOM duy nhất đáp ứng Desktop & Mobile.

---

## 3. Nhận xét Chi tiết & Điểm Ghi nhận Nhỏ (Không chặn PASS)
1. **Tái sử dụng helper dọn `test.db` trong E2E (`tests/e2e/sprint2.spec.ts:9-17`, `sprint3.spec.ts:9-17`, `sprint4.spec.ts:9-17`):** Hàm `clearTestDbAttempts()` hiện được khai báo lặp lại ở 3 file E2E; có thể rút về một helper dùng chung ở thư mục `tests/e2e/helpers/` trong các sprint sau cho gọn hơn (không ảnh hưởng `src/` hay độ ổn định test).

## 4. Danh sách lỗi bắt buộc sửa
- Không có lỗi bắt buộc sửa (`0` lỗi blocking). **Sprint 4 đạt `PASS` ngay ở vòng 0/3.**

</details>

---

<details>
<summary>Lưu trữ Báo cáo Đánh giá Độc lập — Sprint 3 (Commit ec02d63 — PASS 9/9/9/9)</summary>

# BÁO CÁO ĐÁNH GIÁ ĐỘC LẬP — SPRINT 3
**Tính năng:** Trải nghiệm Làm bài Đầy đủ các Dạng Câu hỏi IELTS, Lưu nháp & Nộp bài  
**Commit kiểm định:** `ec02d63` (`sprint-3: interactive question types, draft auto-save and submit flow`)  
**Ngưỡng chất lượng bắt buộc (`QUALITY BAR`):** `>= 8/10` trên cả 4 trục  

---

## 1. Chấm điểm Hard Thresholds (Sprint 3)

- **Product Depth**: `9/10`
- **Functionality**: `9/10`
- **Visual Design**: `9/10`
- **Code Quality**: `9/10`
- **Kết luận**: `PASS`

---

## 2. Bằng chứng Kiểm thử Thực tế Độc lập (`TC-01..TC-09`)

### A. Kiểm tra Build, Typecheck & Bộ test tự động
1. **TypeScript (`npx tsc --noEmit`):** `0` lỗi.
2. **Production Build (`npm run build`):** Next.js `16.4.6` (Turbopack) biên dịch thành công toàn bộ routes (`/`, `/import`, `/practice/[slug]`, `/api/tests`, `/api/tests/[slug]`, `/api/tests/import`, `/api/tests/template`).
3. **Unit & Integration (`npm test` — Vitest):** **4/4 files, 29/29 tests PASS (`2.77s`)**:
   - `tests/unit/exam-questions.test.ts`: **5/5 PASS** (`TC-01` — `countIeltsWords` & `checkWordLimit` với `"   "`, `"..."`, `"---"`, `"bacteria ,"`, `"1990s"`, `"25%"`, `"3.5"`, `"well-known"`, `"counter-illumination"`, `"double-hulled outrigger"`; `toggleMcqMultiSelection` chọn ngược thứ tự, khóa trần, nén khuyết giữa, bỏ qua khóa lạ & `isSubmitted`; `isQuestionAnswered` & `computeSubmissionSummary`; `getExamDraftStorageKey` cô lập scope, `parseExamDraft` lọc theo `visiblePassages`, `hasMeaningfulDraftProgress` bỏ qua idle/hết giờ, `saveExamDraft` xử lý `QuotaExceededError`; kiểm toán WCAG AA `>= 4.5:1` cho `answered`, `warning`, `flag`, `input` và `activeRing >= 3:1` trên cả 3 themes `light`, `warm`, `dark`).
   - `tests/unit/exam-workspace.test.ts`: **6/6 PASS** (không hồi quy Sprint 2).
   - `tests/unit/test-import-validator.test.ts`: **15/15 PASS** (không hồi quy Sprint 1).
   - `tests/integration/db-seed-and-api.test.ts`: **3/3 PASS** (không hồi quy Sprint 1).
4. **End-to-End Browser (`npm run test:e2e` — Playwright trên `http://127.0.0.1:3100` & `prisma/test.db`):** **19/19 PASS (`37.9s`)**:
   - **Sprint 1 (`sprint1.spec.ts` — 5/5 PASS):** `TC-04..TC-08` bảo toàn 100% tương thích ngược.
   - **Sprint 2 (`sprint2.spec.ts` — 7/7 PASS):** `TC-02..TC-08` bảo toàn 100% tương thích ngược (bao gồm `TC-07` hết giờ `00:00` với `timer-expired-dialog`, `expired-modal-dismiss`, `expired-modal-home`).
   - **Sprint 3 (`sprint3.spec.ts` — 7/7 PASS):** `TC-02..TC-08` PASS hoàn toàn.

### B. Kiểm chứng Mã nguồn & Thị giác Độc lập
- Đã kiểm tra Desktop `1440x900` theme `dark`, Mobile `390x844` theme `warm` (`scrollWidth = 390 === clientWidth`), và xác nhận `prisma/dev.db` sạch 3 đề mẫu.

## 3. Nhận xét Chi tiết & Điểm Ghi nhận Nhỏ (Không chặn PASS)
1. **Bố cục nút trong `SubmissionReceiptDialog` (`src/components/practice/exam-dialogs.tsx:466, 576`):** Trên Desktop (`1440x900`), khung `max-w-lg` khiến 3 nút hành động tự xuống 2 hàng (`sm:flex-wrap`); không tràn và dễ đọc.

## 4. Danh sách lỗi bắt buộc sửa
- Không có lỗi bắt buộc sửa (`0` lỗi blocking). **Sprint 3 đạt `PASS` ngay ở vòng 0/3.**

</details>

---

<details>
<summary>Lưu trữ Báo cáo Đánh giá Độc lập — Sprint 2 (Commit 218a098 — PASS 9/9/9/9)</summary>

# BÁO CÁO ĐÁNH GIÁ ĐỘC LẬP — SPRINT 2
**Tính năng:** Phòng thi Mô phỏng Split-Screen, Công cụ Highlight, Đồng hồ & Thanh Điều hướng  
**Commit kiểm định:** `218a098` (`sprint-2: cd-ielts split-screen exam workspace`)  
**Ngưỡng chất lượng bắt buộc (`QUALITY BAR`):** `>= 8/10` trên cả 4 trục  

- **Product Depth**: `9/10` | **Functionality**: `9/10` | **Visual Design**: `9/10` | **Code Quality**: `9/10` | **Kết luận**: `PASS`
- `npx tsc --noEmit`: 0 lỗi; `npm run build`: PASS; Vitest: 24/24 PASS; Playwright: 12/12 PASS; `0` lỗi blocking.

</details>

<details>
<summary>Lưu trữ Báo cáo Đánh giá Độc lập — Sprint 1 (Commit bc82d5f — PASS 9/9/9/9)</summary>

# BÁO CÁO ĐÁNH GIÁ ĐỘC LẬP — SPRINT 1
**Tính năng:** Kho đề IELTS Reading & Cơ chế Nạp đề thật qua tệp JSON  
**Commit kiểm định:** `bc82d5f` (`sprint-1: test library and json test importer`)  
**Ngưỡng chất lượng bắt buộc (`QUALITY BAR`):** `>= 8/10` trên cả 4 trục  

- **Product Depth**: `9/10` | **Functionality**: `9/10` | **Visual Design**: `9/10` | **Code Quality**: `9/10` | **Kết luận**: `PASS`
- `npx tsc --noEmit`: 0 lỗi; `npm run build`: PASS; Vitest: 18/18 PASS; Playwright: 5/5 PASS; `prisma/dev.db` sạch 3 đề mẫu.

</details>