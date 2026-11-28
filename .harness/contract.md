# SPRINT CONTRACT — Sprint 7: Chế độ Thi thử — Tùy chọn Thời gian Làm bài cho từng Đề & Dual SQLite/PostgreSQL Tooling

- **Status:** APPROVED *(đã được `@evaluator` rà soát kỹ các edge cases, tương thích `11` đề seed & dual-provider SQLite/PostgreSQL — `@generator` được phép triển khai theo phạm vi hợp đồng)*
- **Target Quality Bar:** `>= 8/10` trên cả 4 trục (`Product Depth`, `Functionality`, `Visual Design`, `Code Quality`)
- **Retry Budget:** Tối đa `3` vòng lặp sửa lỗi cho Sprint 7
- **File Scope (Phạm vi mã nguồn, hạ tầng & kiểm thử Sprint 7):**
  - **Hạ tầng Dual-Provider (SQLite Local + PostgreSQL Vercel) & 11 đề Seed:**
    - `prisma/schema.prisma` *(**GIỮ NGUYÊN 100%** với `provider = "postgresql"` cho Vercel — tuyệt đối không sửa cột/model/enum/index gây vỡ migration production PostgreSQL)*
    - `prisma/schema.sqlite.prisma` *(tạo mới: bản sao đồng bộ 1-1 toàn bộ `generator`, `datasource`, `enum`, `model`, relation, `@@unique`, `@@index` của `prisma/schema.prisma`, chỉ khác duy nhất dòng `provider = "sqlite"`)*
    - `scripts/prisma-ensure-client.mjs` *(tạo mới: script Node ESM thuần tự đọc `DATABASE_URL` từ `process.env` hoặc `.env` chuẩn CRLF/quote/inline-comment/`export `, kiểm tra prefix `file:` không phân biệt hoa/thường để chọn `prisma/schema.sqlite.prisma` hoặc `prisma/schema.prisma`, ưu tiên gọi trực tiếp `node_modules/prisma/build/index.js` qua `process.execPath` an toàn trên Windows PowerShell & Linux/Vercel)*
    - `package.json` *(cập nhật `postinstall`, `dev`, `build`, `db:push`, `db:seed` (`"node scripts/prisma-ensure-client.mjs && prisma db seed"`), bổ sung `db:push:pg` và `"build:pg": "prisma generate --schema=prisma/schema.prisma && next build"`)*
    - `playwright.config.ts` *(cập nhật `webServer.command` dùng `--schema=prisma/schema.sqlite.prisma` khi generate & `db push --force-reset` trên `file:./test.db`)*
    - `tests/e2e/helpers/test-db.ts` *(bổ sung `SQLITE_SCHEMA_PATH = "prisma/schema.sqlite.prisma"`, `TEST_DB_URL = "file:./test.db"` và các helper SQLite test DB sạch sẽ)*
    - `tests/integration/db-seed-and-api.test.ts` *(cập nhật `beforeAll` dùng `--schema=prisma/schema.sqlite.prisma`, đặt timeout `>= 60_000`ms cho `beforeAll` & `TC-02` kiểm tra đủ `11` slug seed idempotent 2 lần, và bổ sung `TC-08 (Sprint 7)`)*
    - `tests/e2e/sprint1.spec.ts`..`sprint6.spec.ts` *(rà soát & đồng bộ cho `11` đề seed: thêm `test.setTimeout(90_000)` cho `TC-05` trong `tests/e2e/sprint1.spec.ts` khi xóa & seed lại `11` đề trên Windows; giữ nguyên 100% cường độ mọi assertion Sprint 1–6)*
  - **Tính năng Tùy chọn Thời lượng Làm bài (Mock Exam):**
    - `src/lib/exam-timer.ts` & `src/lib/exam-workspace.ts` *(hằng số presets & biên `5–180` phút, `getDefaultDurationSeconds`, `resolveDurationSelection`, `validateCustomDurationInput`, `getTimerSeverity` thích ứng tỷ lệ cho `< 20 phút`, `buildPracticeHref`)*
    - `src/lib/exam-draft.ts` *(bổ sung `configuredDurationSeconds?: number` vào `ExamDraftPayload`, tách scope key `:duration-X` khi chọn thời lượng tùy chỉnh, từ chối khôi phục nếu `configuredDurationSeconds` lệch `context.maxDurationSeconds`)*
    - `src/components/test-detail-dialog.tsx` & `src/components/test-library-client.tsx` *(tách `<TestDetailDialogContent key={test.id} />` render có điều kiện khi `test !== null`; input `type="text" inputMode="numeric"` có `aria-invalid`/`aria-describedby`; nút CTA giữ `data-testid` thống nhất `start-full-test-btn`/`start-passage-${n}-btn`/`start-single-test-btn` ở cả trạng thái `<Link>` lẫn `<button disabled>`; 2 bộ chọn Full Test & Passage độc lập hoàn toàn; bố cục cuộn thân `min-h-0 flex-1 overflow-y-auto` giữ header/footer `shrink-0` trên `390x844`; nút gọn `"Tùy chỉnh giờ"` trên thẻ đề)*
    - `src/app/practice/[slug]/page.tsx`, `src/components/practice/practice-workspace.tsx`, `src/components/practice/exam-topbar.tsx`, `src/components/practice/exam-dialogs.tsx` *(đọc `?passage=` & `?duration=`, hiển thị banner cảnh báo tách biệt `passage-warning-banner` & `duration-warning-banner`, gắn `initialDurationSeconds` vào `key` remount, badge `Mục tiêu: X phút` trên topbar khi custom, bảo toàn `?duration=` khi strip `?retake=1`, gửi `configuredDurationSeconds` khi `POST /api/attempts`)*
    - `src/lib/ielts-types.ts`, `src/lib/attempt-service.ts`, `src/app/api/attempts/route.ts` *(mở rộng DTOs gồm `defaultDurationSeconds`, `configuredDurationSeconds`, `isCustomDuration` trên cả `AttemptResultDTO` & `HistoryAttemptSummaryDTO`; validate `configuredDurationSeconds` `300..10800` trong `POST /api/attempts`; thêm helper `parseStoredGradedSnapshot` dùng chung hỗ trợ 3 định dạng `gradedDetailsJson` trên cả `getAttemptResultById` và `listHistoryAttemptsFromDb` với **0 migration cột DB**)*
    - `src/components/result/result-overview-client.tsx` & `src/components/history/history-attempt-card.tsx` *(hiển thị thời lượng mục tiêu cạnh thời gian làm bài thực tế và giữ nguyên `?duration=X` trên nút `"Làm lại đề này"` / `"Làm lại"` kể cả với đề JSON có thời lượng chuẩn khác `60`/`20`)*
  - **Kiểm thử mới / mở rộng:**
    - `tests/unit/schema-parity.test.ts` *(kiểm chứng 100% parity `prisma/schema.prisma` vs `prisma/schema.sqlite.prisma`)*
    - `tests/unit/history-analytics.test.ts` *(cập nhật `makeAttempt` bổ sung đủ `defaultDurationSeconds`, `configuredDurationSeconds`, `isCustomDuration` khớp `HistoryAttemptSummaryDTO` để không lỗi `tsc`)*
    - `tests/unit/exam-workspace.test.ts` & `tests/unit/exam-questions.test.ts` *(bổ sung test `resolveDurationSelection`, `validateCustomDurationInput`, proportional `getTimerSeverity`, `buildPracticeHref`, `ExamDraft` isolation)*
    - `tests/e2e/sprint7.spec.ts` *(E2E Playwright toàn diện `TC-03..TC-08` trên `1440x900` & `390x844` với `11` đề seed & `prisma/test.db`)*

---

## 1. Ranh giới Phạm vi & Bảo toàn Tính tương thích

### A. Trong Phạm vi Sprint 7 (`In Scope`)
1. **Hạ tầng Dual-Provider (`SQLite` Local + `PostgreSQL` Vercel) & Kho đề `11` bài Seed:**
   - Giữ nguyên tuyệt đối `prisma/schema.prisma` (`provider = "postgresql"`, 0 thay đổi cột DB) để Vercel deploy và migration production PostgreSQL hoạt động nguyên vẹn.
   - Đồng bộ 1-1 sang `prisma/schema.sqlite.prisma` (`provider = "sqlite"`), bảo chứng tự động bằng unit test Vitest `schema-parity.test.ts`.
   - Tự động hóa chọn schema sinh Prisma Client qua `scripts/prisma-ensure-client.mjs` khi chạy `postinstall`, `dev`, `build`, đồng thời cung cấp `npm run build:pg` để kiểm chứng build PostgreSQL của Vercel và `prisma/schema.sqlite.prisma` cho toàn bộ test DB (`file:./test.db`) lẫn local dev DB (`file:./dev.db`).
   - Đảm bảo toàn bộ kho `11` đề seed trong `data/tests/*.json` (`3` đề gốc + `8` đề Cambridge IELTS 19 & 21) chạy thông suốt qua `prisma/seed.ts`, Vitest integration tests và Playwright E2E `sprint1..7.spec.ts`.

2. **Tùy chọn Thời lượng Làm bài cho Chế độ Thi thử (`Mock Exam`):**
   - Áp dụng thống nhất cho **Full Test**, **Single Passage độc lập** và **luyện riêng từng Passage (`?passage=N`)** trong một đề Full Test.
   - **Trước khi vào phòng thi (`TestDetailDialog` & `TestLibraryClient`):**
     - Bộ chọn thời lượng nhanh + nhập số phút tùy chỉnh (`5–180` phút):
       - **Full Test:** Presets `45`, `60` (mặc định), `75`, `90` phút + input tùy chỉnh `5–180`.
       - **Passage lẻ / Single Passage:** Presets `15`, `20` (mặc định), `25`, `30` phút + input tùy chỉnh `5–180`.
     - Validate ngay trên UI, thông báo rõ bằng tiếng Việt và khóa nút bắt đầu tương ứng khi input sai/rỗng; cập nhật động `href` và nhãn nút (`"Thi Full Test (X phút)"`, `"Luyện Passage 1/2/3 (X phút)"`, `"Bắt đầu làm bài (X phút)"`).
     - URL sạch (`buildPracticeHref`): chỉ đính kèm `?duration=X` khi `X` **khác** thời lượng mặc định (`60` với Full Test; `20` với Passage lẻ/Single Passage), bảo toàn 100% URL chuẩn Sprint 1–6.
   - **Trong phòng thi (`/practice/[slug]`):**
     - Đọc & validate an toàn `?duration=`: giá trị sai (`0`, `4`, `181`, `-10`, `abc`, rỗng, mảng `?duration=30&duration=45`) fallback về mặc định kèm `duration-warning-banner`, không bao giờ lỗi 500.
     - Đếm ngược chính xác từ `initialDurationSeconds`, hiển thị badge `Mục tiêu: X phút` khi là thời lượng tùy chỉnh, áp dụng ngưỡng cảnh báo tỷ lệ hợp lý cho thời lượng ngắn `< 20 phút` (`5–19 phút`), cô lập nháp `localStorage` theo thời lượng tùy chỉnh, giữ nguyên `?duration=` khi `?retake=1` xóa `retake`, và tự động thu bài tại `00:00`.
   - **Lưu kết quả, Lịch sử & Làm lại:**
     - `POST /api/attempts` nhận thêm `configuredDurationSeconds` (optional integer `300..10800`), lưu trong JSON của `Attempt.gradedDetailsJson` (**0 migration cột DB mới**), và dùng làm giới hạn clamp `timeSpentSeconds` (không cắt nhầm lượt thi 75/90 phút về 60 phút!).
     - `/result/[attemptId]` và `/history` hiển thị thời lượng mục tiêu cạnh thời gian làm bài thực tế, đồng thời bảo toàn `?duration=X` trên liên kết `"Làm lại đề này"` / `"Làm lại"` khi lượt trước dùng thời lượng tùy chỉnh.

### B. Ngoài Phạm vi Sprint 7 (`Out of Scope`)
- Chế độ Luyện tập không giới hạn thời gian (count-up), trích lọc đoạn văn theo dạng đề & Custom Practice Builder (thuộc **Sprint 8**).
- Thêm cột DB mới vào bảng `Attempt` hoặc `Test` (tuyệt đối cấm để bảo toàn PostgreSQL production).
- Thay đổi thuật toán chấm điểm (`src/lib/grader.ts`) hay định vị dẫn chứng (`src/lib/evidence-locator.ts`).

---

## 2. Đặc tả Kỹ thuật & Trải nghiệm Sản phẩm (What gets built)

### A. Hạ tầng Dual-Provider & Tooling (`prisma/`, `scripts/`, `package.json`, `playwright.config.ts`, `tests/`)

1. **`prisma/schema.prisma` & `prisma/schema.sqlite.prisma`:**
   - `prisma/schema.prisma` giữ nguyên 100% trạng thái hiện tại (`provider = "postgresql"`).
   - `prisma/schema.sqlite.prisma` giống hệt `prisma/schema.prisma` trên từng dòng, chỉ khác duy nhất:
     ```prisma
     datasource db {
       provider = "sqlite"
       url      = env("DATABASE_URL")
     }
     ```
   - `tests/unit/schema-parity.test.ts`: đọc cả 2 file, chuẩn hóa `\r\n` thành `\n`, kiểm tra đúng dòng `provider` của từng file và khẳng định `sqliteText.replace('provider = "sqlite"', 'provider = "postgresql"') === pgText`.

2. **`scripts/prisma-ensure-client.mjs` (An toàn Windows PowerShell & Linux/Vercel):**
   - Đọc `DATABASE_URL` theo thứ tự ưu tiên:
     1. `process.env.DATABASE_URL` (chuẩn hóa khoảng trắng và tháo dấu ngoặc kép `"` hoặc ngoặc đơn `'` bao quanh nếu có).
     2. Tệp `.env` ở `process.cwd()` (nếu tồn tại): parser xử lý chuẩn **CRLF `\r\n`**, khoảng trắng quanh `=`, tùy chọn prefix `export `, inline `# comment` (ngoài dấu nháy), và tháo dấu ngoặc kép/đơn bao quanh giá trị.
   - Quy tắc chọn schema (kiểm tra prefix `file:` **không phân biệt hoa/thường** `databaseUrl.toLowerCase().startsWith("file:")`):
     - Nếu bắt đầu bằng `file:` -> `schemaPath = "prisma/schema.sqlite.prisma"`.
     - Ngược lại (VD `postgresql://...`, `postgres://...`, hoặc thiếu `DATABASE_URL` trên Vercel/CI) -> `schemaPath = "prisma/schema.prisma"`.
   - Cơ chế gọi Prisma CLI (tránh lỗi `EINVAL` khi spawn `.cmd` trên Windows):
     - Ưu tiên tìm `path.resolve(process.cwd(), "node_modules", "prisma", "build", "index.js")`; nếu tồn tại, thực thi trực tiếp bằng `execFileSync(process.execPath, [prismaCliPath, "generate", "--schema=" + schemaPath], { stdio: "inherit", env })` (đồng nhất Windows PowerShell & Linux/Vercel).
     - Chỉ fallback sang `npx prisma generate --schema=<schemaPath>` với `{ stdio: "inherit", shell: process.platform === "win32", env }` nếu thiếu file `index.js` nói trên.

3. **`package.json`, `playwright.config.ts`, `tests/integration/db-seed-and-api.test.ts`, `tests/e2e/helpers/test-db.ts`:**
   - `package.json`:
     - `"postinstall": "node scripts/prisma-ensure-client.mjs"`
     - `"dev": "node scripts/prisma-ensure-client.mjs && next dev"`
     - `"build": "node scripts/prisma-ensure-client.mjs && next build"`
     - `"build:pg": "prisma generate --schema=prisma/schema.prisma && next build"`
     - `"db:push": "prisma db push --schema=prisma/schema.sqlite.prisma"`
     - `"db:push:pg": "prisma db push --schema=prisma/schema.prisma"`
     - `"db:seed": "node scripts/prisma-ensure-client.mjs && prisma db seed"`
   - `playwright.config.ts`:
     - `webServer.command`: `"npx prisma generate --schema=prisma/schema.sqlite.prisma && npx prisma db push --schema=prisma/schema.sqlite.prisma --force-reset --skip-generate && npx tsx prisma/seed.ts && npx next dev -p 3100 -H 127.0.0.1"` với `env: { ...process.env, DATABASE_URL: "file:./test.db" }`.
   - `tests/integration/db-seed-and-api.test.ts`:
     - `beforeAll` chạy `npx prisma generate --schema=prisma/schema.sqlite.prisma && npx prisma db push --schema=prisma/schema.sqlite.prisma --skip-generate --accept-data-loss` với `DATABASE_URL: "file:./test.db"`, đặt timeout `>= 60_000`ms (`60_000`).
     - `TC-02` đặt timeout `>= 60_000`ms (`60_000`) và kiểm tra idempotent đủ `11` slug seed (`3` đề gốc + `8` đề Cambridge 19 & 21) sau 2 lần `runSeed()`.
   - `tests/e2e/helpers/test-db.ts`:
     - Export `SQLITE_SCHEMA_PATH = "prisma/schema.sqlite.prisma"`, `TEST_DB_URL = "file:./test.db"`, `TEST_DB_ENV`, `clearTestDbAttempts()`, `clearTestDbTests()`, `seedTestDb()`.
   - Rà soát toàn bộ `tests/e2e/sprint1.spec.ts`..`sprint6.spec.ts` khi chạy với **11 đề seed** (`3` đề gốc + `8` Cambridge 19 & 21):
     - Tại `tests/e2e/sprint1.spec.ts` (`TC-05` dòng `173-192` xóa & seed lại `11` đề ~400 câu): bổ sung `test.setTimeout(90_000)` để tránh timeout chập chờn `45_000`ms trên Windows; tuyệt đối giữ nguyên 100% các assertion của Sprint 1–6.

---

### B. Module Thuần Timer, Validation, Severity & URL Builder (`src/lib/exam-timer.ts`, `src/lib/exam-workspace.ts`)

1. **Hằng số & Presets (`src/lib/exam-timer.ts`, re-export qua `src/lib/exam-workspace.ts`):**
   - `export const MIN_CUSTOM_MINUTES = 5;`
   - `export const MAX_CUSTOM_MINUTES = 180;`
   - `export const DEFAULT_FULL_TEST_MINUTES = 60;`
   - `export const DEFAULT_SINGLE_PASSAGE_MINUTES = 20;`
   - `export const FULL_TEST_DURATION_PRESETS = [45, 60, 75, 90] as const;`
   - `export const SINGLE_PASSAGE_DURATION_PRESETS = [15, 20, 25, 30] as const;`

2. **`getDefaultDurationSeconds` & `getInitialDurationSeconds`:**
   - `getDefaultDurationSeconds(testDurationSeconds, mode, selectedPassageNumber)`:
     - Giữ đúng quy chuẩn hiện hành của `getInitialDurationSeconds`: nếu `mode === "SINGLE_PASSAGE" || selectedPassageNumber !== null` -> `Math.min(testDurationSeconds, DEFAULT_SINGLE_PASSAGE_MINUTES * 60)` (`1200`s với đề chuẩn); ngược lại -> `testDurationSeconds` (`3600`s với Full Test chuẩn).
   - Giữ `getInitialDurationSeconds(testDurationSeconds, mode, selectedPassageNumber, customDurationSeconds?)` tương thích ngược 100% với lời gọi 3 tham số ở Sprint 2 (`tests/unit/exam-workspace.test.ts:126-128`): nếu truyền `customDurationSeconds` hợp lệ thì trả `customDurationSeconds`, ngược lại trả `getDefaultDurationSeconds(...)`.

3. **`resolveDurationSelection(rawDuration, defaultDurationSeconds)`:**
   - Kiểu trả về:
     ```ts
     export interface DurationSelectionResult {
       durationSeconds: number;
       durationMinutes: number;
       isCustomDuration: boolean;
       warning: string | null;
     }
     ```
   - Quy tắc deterministic (không bao giờ throw):
     - `defaultMinutes = Math.max(1, Math.round(defaultDurationSeconds / 60))`.
     - `rawDuration === undefined`: trả `{ durationSeconds: defaultDurationSeconds, durationMinutes: defaultMinutes, isCustomDuration: false, warning: null }`.
     - `Array.isArray(rawDuration)` (VD `?duration=30&duration=45`): fallback `defaultDurationSeconds`, `isCustomDuration: false`, `warning: "Tham số ?duration bị lặp nhiều lần; hệ thống đã áp dụng thời lượng mặc định (${defaultMinutes} phút)."`.
     - `typeof rawDuration === "string"`:
       - `const trimmed = rawDuration.trim();`
       - Nếu `trimmed === ""`: fallback `defaultDurationSeconds`, `warning: "Tham số thời lượng (?duration) đang để trống; hệ thống đã áp dụng mặc định (${defaultMinutes} phút)."`.
       - Nếu `!/^-?\d+$/.test(trimmed)` (VD `"abc"`, `"30.5"`, `"15m"`): fallback `defaultDurationSeconds`, `warning: "Thời lượng \"${rawDuration}\" không hợp lệ (chỉ chấp nhận số nguyên từ ${MIN_CUSTOM_MINUTES} đến ${MAX_CUSTOM_MINUTES} phút); hệ thống đã áp dụng mặc định (${defaultMinutes} phút)."`.
       - `const parsed = Number(trimmed);`
       - Nếu `!Number.isSafeInteger(parsed) || parsed < MIN_CUSTOM_MINUTES || parsed > MAX_CUSTOM_MINUTES` (VD `0`, `4`, `181`, `-10`): fallback `defaultDurationSeconds`, `warning: "Thời lượng ${trimmed} phút nằm ngoài giới hạn cho phép (${MIN_CUSTOM_MINUTES}–${MAX_CUSTOM_MINUTES} phút); hệ thống đã áp dụng mặc định (${defaultMinutes} phút)."`.
       - Hợp lệ (`5 <= parsed <= 180`):
         - `durationSeconds = parsed * 60`
         - `isCustomDuration = durationSeconds !== defaultDurationSeconds`
         - `warning = null`

4. **`validateCustomDurationInput(rawValue: string)` (cho UI `TestDetailDialog`):**
   - Trả `{ valid: true; minutes: number } | { valid: false; message: string }`:
     - Rỗng sau `.trim()` -> `{ valid: false, message: "Vui lòng nhập số phút từ 5 đến 180." }`
     - `!/^-?\d+$/.test(trimmed)` -> `{ valid: false, message: "Chỉ nhập số nguyên từ 5 đến 180 phút." }`
     - Ngoài `[5, 180]` -> `{ valid: false, message: "Thời lượng hợp lệ từ 5 đến 180 phút." }`
     - Hợp lệ -> `{ valid: true, minutes }`.

5. **Ngưỡng Cảnh báo Thích ứng `getTimerSeverity(remainingSeconds, initialDurationSeconds?)`:**
   - `if (remainingSeconds <= 0) return "expired";`
   - Khi `initialDurationSeconds === undefined || !Number.isFinite(initialDurationSeconds) || initialDurationSeconds >= 1200` (từ `20 phút` trở lên):
     - Giữ nguyên tuyệt đối ngưỡng Sprint 2:
       - `if (remainingSeconds < 120) return "critical";`
       - `if (remainingSeconds < 600) return "warning";`
       - `return "normal";`
   - Khi `initialDurationSeconds < 1200` (thời lượng ngắn `5..19 phút`, tức `300..1140` giây):
     - `const safeInitial = Math.max(1, Math.floor(initialDurationSeconds));`
     - `const warningThreshold = Math.min(safeInitial - 1, Math.floor(safeInitial * 0.25));`
     - `const criticalThreshold = Math.min(safeInitial - 1, Math.max(30, Math.floor(safeInitial * 0.1)));`
     - `if (remainingSeconds <= criticalThreshold) return "critical";`
     - `if (remainingSeconds <= warningThreshold) return "warning";`
     - `return "normal";`
   - Kiểm chứng mẫu với `5 phút` (`300s`): vào phòng (`300s` / `05:00`) -> `"normal"`; `<= 75s` (`01:15`) -> `"warning"`; `<= 30s` (`00:30`) -> `"critical"`; `0s` (`00:00`) -> `"expired"`.
   - Kiểm chứng `formatCountdown`: hiển thị chuẩn `05:00` đến `180:00` khi `showSeconds = true`, và `"5 phút"`..`"180 phút"` khi `showSeconds = false`.

6. **`buildPracticeHref(slug, options)`:**
   - Signature:
     ```ts
     export interface BuildPracticeHrefOptions {
       mode?: TestModeValue;
       passageNumber?: number | null;
       durationMinutes?: number | null;
       defaultDurationMinutes?: number;
       retake?: boolean;
     }
     ```
   - Xác định `resolvedDefaultMinutes`:
     - Nếu có `defaultDurationMinutes > 0`: dùng `Math.round(defaultDurationMinutes)`.
     - Ngược lại, nếu `mode === "SINGLE_PASSAGE"` hoặc `(passageNumber != null && passageNumber >= 1)`: dùng `20` (`DEFAULT_SINGLE_PASSAGE_MINUTES`); ngược lại dùng `60` (`DEFAULT_FULL_TEST_MINUTES`).
   - Dựng `URLSearchParams` theo thứ tự chuẩn:
     1. Nếu `passageNumber` là số nguyên `>= 1`: `params.set("passage", String(passageNumber))`.
     2. Nếu `durationMinutes` là số nguyên trong `[5, 180]` **VÀ** `durationMinutes !== resolvedDefaultMinutes`: `params.set("duration", String(durationMinutes))`.
     3. Nếu `retake === true`: `params.set("retake", "1")`.
   - Trả `/practice/${slug}?${qs}` hoặc `/practice/${slug}` nếu rỗng.
   - Đảm bảo mọi URL mặc định Sprint 1–6 (`/practice/slug`, `/practice/slug?passage=2`, `/practice/slug?retake=1`, `/practice/slug?passage=2&retake=1`) không bao giờ bị gắn thừa `?duration=60` hay `&duration=20`.

---

### C. UI Chọn Thời gian trước khi vào Phòng thi (`TestDetailDialog` & `TestLibraryClient`)

1. **`TestLibraryClient` (`src/components/test-library-client.tsx`):**
   - Trên footer mỗi thẻ đề (`CardFooter className="flex-wrap gap-2"`):
     - Giữ nguyên nút `"Chi tiết đề"` (`variant="outline"`, `size="sm"`) và link `"Thi Full Test"` / `"Luyện Passage"` (`href="/practice/${test.slug}"`).
     - Bổ sung nút gọn `"Tùy chỉnh giờ"` (`data-testid="test-duration-btn-${test.slug}"`, `variant="outline"`, `size="sm"`, bấm mở `TestDetailDialog` cho đề đó).
     - Không đặt nhãn hay button nào có chữ `"Đã làm"` để tránh trùng selector `sprint1.spec.ts:159`.
     - Hiển thị gợi ý gọn dưới khối thông số hoặc giữ layout thẻ sạch đẹp, không tràn ngang ở `390x844`.

2. **`TestDetailDialog` (`src/components/test-detail-dialog.tsx`):**
   - **Tách `<TestDetailDialogContent key={test.id} test={test} onClose={...} />` render có điều kiện khi `test !== null`:** bảo đảm đóng rồi mở lại cùng 1 đề hoặc mở đề khác luôn reset state thời lượng sạch về mặc định ban đầu.
   - **Kiểu input & Truy cập đồng nhất:**
     - Ô nhập số phút tùy chỉnh dùng `type="text" inputMode="numeric"` (thay vì `type="number"`) kèm `aria-invalid={!validation.valid}` và `aria-describedby` trỏ tới ID thẻ lỗi tương ứng khi lỗi, cho phép nhập và kiểm chứng trực tiếp mọi chuỗi biên (`""`, `"0"`, `"4"`, `"181"`, `"abc"`, `"45.5"`).
     - Các nút hành động bắt đầu thi sử dụng **`data-testid` đồng nhất** (`start-full-test-btn`, `start-passage-${passage.passageNumber}-btn`, `start-single-test-btn`) cho **cả hai trạng thái**: `<Link>` khi hợp lệ và `<button type="button" disabled>` khi không hợp lệ.
     - Khi người dùng bấm vào một nút preset trong lúc ô nhập custom đang có giá trị lỗi/rỗng: tự động cập nhật giá trị ô nhập thành `String(preset)`, xóa thông báo lỗi tức thì và mở khóa nút CTA tương ứng.
   - **Với `test.mode === "FULL_TEST"` (hai bộ chọn độc lập hoàn toàn):**
     - **Khối 1 — Thời lượng Thi Full Test (`data-testid="duration-picker-full"`):**
       - 4 nút mốc gợi ý nhanh (`role="group"`): `45 phút`, `60 phút` (Mặc định), `75 phút`, `90 phút` (`data-testid="duration-preset-full-${m}"`, `aria-pressed`).
       - Ô nhập số phút tùy chỉnh (`#custom-duration-full`, `data-testid="duration-custom-input-full"`, `type="text" inputMode="numeric"`).
       - Thông báo lỗi (`#duration-error-full`, `data-testid="duration-error-full"`, `role="alert"`) khi rỗng hoặc ngoài `[5, 180]` hoặc không phải số nguyên.
       - Lỗi ở bộ chọn Full Test **chỉ** vô hiệu hóa `start-full-test-btn` (các nút `start-passage-1/2/3-btn` vẫn hoạt động độc lập bình thường).
       - Nút chính ở footer dialog (`data-testid="start-full-test-btn"`):
         - Khi hợp lệ: `<Link href={buildPracticeHref(test.slug, { mode: "FULL_TEST", durationMinutes: fullMinutes, defaultDurationMinutes: defaultFullMinutes })}>Thi Full Test (${fullMinutes} phút)</Link>` (vẫn khớp `/Thi Full Test/` ở `sprint1.spec.ts:218`!).
         - Khi không hợp lệ: `<button type="button" disabled data-testid="start-full-test-btn">Thi Full Test (Chọn 5–180 phút)</button>`.
     - **Khối 2 — Thời lượng Luyện Passage lẻ (`data-testid="duration-picker-passage"`):**
       - 4 nút mốc gợi ý nhanh (`role="group"`): `15 phút`, `20 phút` (Mặc định), `25 phút`, `30 phút` (`data-testid="duration-preset-passage-${m}"`, `aria-pressed`).
       - Ô nhập số phút tùy chỉnh (`#custom-duration-passage`, `data-testid="duration-custom-input-passage"`, `type="text" inputMode="numeric"`), kèm `#duration-error-passage` (`data-testid="duration-error-passage"`, `role="alert"`) khi không hợp lệ.
       - Lỗi ở bộ chọn Passage **chỉ** vô hiệu hóa 3 nút `start-passage-1/2/3-btn` (`start-full-test-btn` vẫn hoạt động độc lập bình thường).
       - Cập nhật động cả **3 nút Passage** (`passage.passageNumber = 1, 2, 3`, `data-testid="start-passage-${passage.passageNumber}-btn"`):
         - Khi hợp lệ: `<Link href={buildPracticeHref(test.slug, { mode: "FULL_TEST", passageNumber: passage.passageNumber, durationMinutes: passageMinutes, defaultDurationMinutes: defaultPassageMinutes })}>Luyện Passage ${passage.passageNumber} (${passageMinutes} phút)</Link>` (khớp `/Luyện Passage 2/` ở `sprint1.spec.ts:229`, và mặc định `20 phút` cho `/practice/...?passage=2` khớp `sprint1.spec.ts:231`!).
         - Khi không hợp lệ: `<button type="button" disabled data-testid="start-passage-${passage.passageNumber}-btn">...</button>`.
   - **Với `test.mode === "SINGLE_PASSAGE"`:**
     - **Khối Thời lượng Passage lẻ (`data-testid="duration-picker-passage"`):**
       - 4 nút preset `15`, `20` (Mặc định), `25`, `30` phút + ô nhập tùy chỉnh `5–180` phút (`type="text" inputMode="numeric"`, `data-testid="duration-custom-input-passage"`, `data-testid="duration-error-passage"`).
       - Nút chính ở footer dialog (`data-testid="start-single-test-btn"`):
         - Khi hợp lệ: `<Link href={buildPracticeHref(test.slug, { mode: "SINGLE_PASSAGE", durationMinutes: passageMinutes, defaultDurationMinutes: defaultPassageMinutes })}>Bắt đầu làm bài (${passageMinutes} phút)</Link>`.
         - Khi không hợp lệ: `<button type="button" disabled data-testid="start-single-test-btn">Bắt đầu làm bài (Chọn 5–180 phút)</button>`.
   - **Bố cục Responsive `390x844` trong `<dialog>` (`max-h-[88dvh]`):**
     - Đặt cả 2 bộ chọn thời lượng vào vùng thân cuộn (`min-h-0 flex-1 overflow-y-auto overscroll-contain`), giữ phần header (chứa nút `X`) và footer (chứa nút `"Đóng"` + nút CTA chính) **`shrink-0`** cố định trong khung nhìn `max-h-[88dvh]`, mọi pill/input/button dùng `flex-wrap`, `min-w-0` để `scrollWidth <= clientWidth` (`0px` tràn ngang) và nút `X`, `"Đóng"`, CTA luôn nằm trọn trong `0..844px` x `<= 390px`.

---

### D. Phòng thi `/practice/[slug]`, `ExamTopbar` & Cô lập Draft (`src/app/practice/[slug]/page.tsx`, `src/components/practice/*`, `src/lib/exam-draft.ts`)

1. **`src/app/practice/[slug]/page.tsx`:**
   - Mở rộng `searchParams`: `passage`, `duration`, `retake`.
   - Gọi `resolvePassageSelection(...)` và `getDefaultDurationSeconds(test.durationSeconds, test.mode, selectedPassageNumber)` -> `resolveDurationSelection(resolvedSearchParams.duration, defaultDurationSeconds)`.
   - Truyền xuống `<PracticeWorkspace>` kèm `key={`${test.slug}:${selectedPassageNumber ?? "full"}:${initialDurationSeconds}:${isRetake ? "retake" : "normal"}`}`:
     - `warning` (`passageWarning`)
     - `durationWarning`
     - `initialDurationSeconds`
     - `configuredDurationMinutes`
     - `isCustomDuration`
     - `isRetake`

2. **`PracticeWorkspace` & `ExamTopbar`:**
   - **Banners cảnh báo:**
     - `passageWarning` -> `data-testid="passage-warning-banner"` (giữ nguyên Sprint 1–2).
     - `durationWarning` -> `data-testid="duration-warning-banner"` (nút đóng `aria-label="Đóng thông báo thời lượng"`).
   - **`ExamTopbar`:**
     - Khi `isCustomDuration === true`, hiển thị badge mục tiêu `data-testid="exam-target-duration-badge"` (`"Mục tiêu: ${configuredDurationMinutes} phút"`, `tabular-nums`, tương phản đạt WCAG AA trên cả 3 themes `light`, `warm`, `dark`).
     - Truyền `initialDurationSeconds` vào `getTimerSeverity(remainingSeconds, initialDurationSeconds)`.
   - **Xử lý `?retake=1`:**
     - Dùng `url.searchParams.delete("retake")` + `window.history.replaceState(...)` giữ nguyên cả `?passage=N` lẫn `?duration=X`.
   - **Tự thu bài `00:00` & Nộp bài:**
     - Khi hết giờ `00:00`, nộp với `timeSpentSeconds = initialDurationSeconds` và `configuredDurationSeconds = initialDurationSeconds`.

3. **Cô lập & Bảo toàn Draft (`src/lib/exam-draft.ts`):**
   - `ExamDraftPayload` bổ sung trường optional `configuredDurationSeconds?: number;` (tương thích ngược 100% với fixture Sprint 3 & 6).
   - `getExamDraftScopeKey(selectedPassageNumber, customDurationMinutes?)`:
     - Base scope: `selectedPassageNumber !== null ? "passage-" + selectedPassageNumber : "full"`.
     - Nếu `typeof customDurationMinutes === "number" && customDurationMinutes > 0`: trả `${baseScope}:duration-${customDurationMinutes}` (trong `PracticeWorkspace`, chỉ truyền `customDurationMinutes = configuredDurationMinutes` khi `isCustomDuration === true`, ngược lại truyền `null` -> giữ nguyên key `:full` và `:passage-N` của Sprint 3–6!).
   - `getExamDraftStorageKey(testSlug, selectedPassageNumber, customDurationMinutes?)` dùng `getExamDraftScopeKey` tương ứng.
   - `parseExamDraft(raw, context)`:
     - Nếu `parsed.configuredDurationSeconds !== undefined`: bắt buộc phải là số nguyên bằng `context.maxDurationSeconds`; nếu sai kiểu hoặc lệch `context.maxDurationSeconds`, trả `null` để xóa nháp lệch thời lượng, tuyệt đối không khôi phục nhầm `remainingSeconds`.
     - Nếu `parsed.configuredDurationSeconds === undefined` (bản nháp legacy/unit test cũ): giữ hành vi clamp `Math.min(context.maxDurationSeconds, Math.floor(parsed.remainingSeconds))`.
   - `ResumeDraftDialog`: nếu `isCustomDuration` (hoặc `configuredDurationMinutes`), hiển thị kèm thông tin mục tiêu (VD `Mục tiêu: ${configuredDurationMinutes} phút`) bên cạnh `Thời gian còn lại`.

---

### E. API & Hiển thị Kết quả / Lịch sử / Làm lại (`src/lib/ielts-types.ts`, `src/lib/attempt-service.ts`, `ResultOverviewClient`, `HistoryAttemptCard`)

1. **`POST /api/attempts` & `StoredGradedSnapshot` (`src/lib/attempt-service.ts`):**
   - Thêm vào `submitAttemptSchema`:
     ```ts
     configuredDurationSeconds: z
       .number({ error: "configuredDurationSeconds phải là số nguyên." })
       .int("configuredDurationSeconds phải là số nguyên.")
       .min(MIN_CUSTOM_MINUTES * 60, ...)
       .max(MAX_CUSTOM_MINUTES * 60, ...)
       .nullable()
       .optional()
     ```
     *(Áp dụng thống nhất cho cả `FULL_TEST` lẫn `SINGLE_PASSAGE`; trả HTTP `400` nếu ngoài biên `300..10800`, số thực, hoặc sai kiểu.)*
   - Tính:
     - `const defaultDurationSeconds = getDefaultDurationSeconds(test.durationSeconds, test.mode as TestModeValue, storedPassageNumber);`
     - `const configuredDurationSeconds = payload.configuredDurationSeconds ?? defaultDurationSeconds;`
     - `const effectiveDurationSeconds = configuredDurationSeconds;`
     - `const isCustomDuration = configuredDurationSeconds !== defaultDurationSeconds;`
     - `const clampedTimeSpent = Math.max(0, Math.min(effectiveDurationSeconds, payload.timeSpentSeconds));` *(áp dụng cho cả nộp sớm thủ công lẫn tự động thu bài khi hết `00:00`)*.
   - Lưu `configuredDurationSeconds` trong `StoredGradedSnapshot` (`Attempt.gradedDetailsJson`):
     - **0 migration cột DB mới** (`prisma/schema.prisma` không đổi).
     - Không làm hỏng các reader hiện có của `gradedDetailsJson`.

2. **Đọc ngược Thống nhất `Attempt.gradedDetailsJson` (3 định dạng) & Đồng bộ `getAttemptResultById` / `listHistoryAttemptsFromDb`:**
   - Bổ sung helper **`parseStoredGradedSnapshot(rawJson: string | null | undefined)`** trong `src/lib/attempt-service.ts`, dùng chung cho **cả** `getAttemptResultById` và `listHistoryAttemptsFromDb` (`extractQuestionTypeBreakdownFromSnapshot`):
     - **Dạng (i) Object Sprint 7:** `{ configuredDurationSeconds, equivalentScore40, questions, passageBreakdown, questionTypeBreakdown }` (cũng hỗ trợ fallback đọc key `details` nếu `questions` khuyết trong khi `Array.isArray(parsed.details)`).
     - **Dạng (ii) Object Sprint 4–6:** object thiếu `configuredDurationSeconds` (cũng hỗ trợ fallback `details`) -> `extractConfiguredDurationSeconds` fallback về `defaultDurationSeconds`, `isCustomDuration = false`.
     - **Dạng (iii) Mảng `GradedQuestionDetail[]` / `[]`:** nếu JSON gốc parse ra `Array.isArray(parsed)` -> chuẩn hóa thành `{ questions: parsed as GradedQuestionDetail[] }` để `getAttemptResultById` khôi phục danh sách câu đầy đủ, **và** `listHistoryAttemptsFromDb` (`extractQuestionTypeBreakdownFromSnapshot`) vẫn tính đúng `questionTypeBreakdown` & `derivedCorrectCount` trên `/history` không bao giờ `TypeError` (với `configuredDurationSeconds = defaultDurationSeconds`, `isCustomDuration = false`).
   - Helper `extractConfiguredDurationSeconds(snapshot, defaultDurationSeconds)`:
     - Kiểm tra `snapshot.configuredDurationSeconds` là số nguyên hợp lệ trong `[300, 10800]`; nếu có -> dùng giá trị đó; nếu thiếu/lỗi -> fallback `defaultDurationSeconds`.
   - Trong `getAttemptResultById`:
     - Tính đầy đủ `defaultDurationSeconds`, `configuredDurationSeconds = extractConfiguredDurationSeconds(snapshot, defaultDurationSeconds)`, `effectiveDurationSeconds = configuredDurationSeconds`, `isCustomDuration = configuredDurationSeconds !== defaultDurationSeconds` để khi F5 tải lại `/result/[attemptId]` luôn khớp 100%.
   - Trong `src/lib/ielts-types.ts`:
     - `AttemptResultDTO` bổ sung: `configuredDurationSeconds: number;` và `isCustomDuration: boolean;` (giữ `durationSeconds` & `effectiveDurationSeconds`).
     - `HistoryAttemptSummaryDTO` bổ sung: `defaultDurationSeconds: number;`, `configuredDurationSeconds: number;`, `isCustomDuration: boolean;`.
   - `listHistoryAttemptsFromDb` chọn thêm `test.durationSeconds` (metadata hoàn toàn an toàn, Zero Answer Leakage) để tính `defaultDurationSeconds` chính xác cho từng attempt cũ lẫn mới (kể cả đề nhập JSON tùy biến có thời lượng mặc định khác `60`/`20`).

3. **`ResultOverviewClient` (`src/components/result/result-overview-client.tsx`):**
   - Thẻ `"Thời gian làm bài"`:
     - Giữ `data-testid="result-time-spent"` hiển thị `formatCountdown(result.timeSpentSeconds, true)` (tương thích 100% Sprint 2–4).
     - Dòng mục tiêu (`data-testid="result-target-duration"`):
       - Nếu `result.isCustomDuration`: hiển thị `Mục tiêu tùy chỉnh: ${formatCountdown(result.configuredDurationSeconds, true)} (${Math.round(result.configuredDurationSeconds / 60)} phút)`.
       - Nếu mặc định: hiển thị `Thời lượng quy chuẩn: ${formatCountdown(result.effectiveDurationSeconds, true)}`.
   - `retryHref` (cho cả `result-retry-link` trên Overview lẫn Review bar): dùng `buildPracticeHref(result.testSlug, { mode: result.testMode, passageNumber: result.testMode === "FULL_TEST" ? result.passageNumber : null, durationMinutes: result.isCustomDuration ? Math.round(result.configuredDurationSeconds / 60) : null, defaultDurationMinutes: Math.round(defaultDurationSeconds / 60), retake: true })`.
     - Mặc định -> `/practice/${slug}?retake=1` hoặc `?passage=2&retake=1` (100% tương thích Sprint 3, 4, 6).
     - Tùy chỉnh -> `/practice/${slug}?duration=45&retake=1` hoặc `?passage=2&duration=15&retake=1`.

4. **`HistoryAttemptCard` (`src/components/history/history-attempt-card.tsx`):**
   - Hiển thị thời lượng mục tiêu bên cạnh thời gian làm bài thực tế (`data-testid="history-attempt-target-duration-${attempt.attemptId}"`):
     - `Thời gian làm: <strong>00:35</strong> / Mục tiêu 45:00` (kèm badge gọn `"Mục tiêu ${minutes} phút"` hoặc `"Tùy chỉnh"` nếu `attempt.isCustomDuration === true`).
   - `retakeHref` (`data-testid="history-retake-link-${attempt.attemptId}"`): dùng `buildPracticeHref(attempt.testSlug, { mode: attempt.testMode, passageNumber: isPassageFromFullTest ? attempt.passageNumber : null, durationMinutes: attempt.isCustomDuration ? Math.round(attempt.configuredDurationSeconds / 60) : null, defaultDurationMinutes: Math.round(attempt.defaultDurationSeconds / 60), retake: true })`, bảo toàn `?duration=X` mọi khi `attempt.isCustomDuration === true` kể cả với đề nhập JSON có `defaultDurationSeconds` khác `60`/`20`.

---

## 3. Tiêu chí Nghiệm thu Bắt buộc cho `@evaluator` (How it is tested)

| ID | Nhóm Kiểm thử | Kịch bản Kiểm thử | Kết quả Mong đợi (Bắt buộc PASS) |
| :--- | :--- | :--- | :--- |
| **TC-01** | Unit Test (`Vitest`) — Parity Schema, Duration, Severity, URL, Draft & History Types | (a) `tests/unit/schema-parity.test.ts`: xác nhận `prisma/schema.prisma` (`postgresql`) và `prisma/schema.sqlite.prisma` (`sqlite`) đồng bộ 100% mọi model/enum/index; (b) `tests/unit/exam-workspace.test.ts`: kiểm thử `resolveDurationSelection` (`undefined`, `"5"`, `"45"`, `"180"`, `"60"` khớp default -> `isCustomDuration: false`, và các input lỗi `"0"`, `"4"`, `"181"`, `"-10"`, `"abc"`, `"30.5"`, `""`, `["30","45"]` -> fallback mặc định + warning tiếng Việt), `validateCustomDurationInput`, `getTimerSeverity` tỷ lệ cho `5 phút` (`300s` normal, `75s` warning, `30s` critical, `0s` expired) vs `15 phút` vs chuẩn `20 phút` (`1200s`) & `60 phút` (`3600s`), `buildPracticeHref` (giữ URL sạch khi mặc định, gắn `?duration=` khi custom, hỗ trợ `passage` & `retake`); (c) `tests/unit/exam-questions.test.ts`: `getExamDraftStorageKey` tách scope `:duration-X` khi custom & `parseExamDraft` từ chối khôi phục khi `configuredDurationSeconds` lệch `maxDurationSeconds` trong khi vẫn tương thích nháp cũ; (d) `tests/unit/history-analytics.test.ts`: đồng bộ `makeAttempt` với `defaultDurationSeconds`, `configuredDurationSeconds`, `isCustomDuration` đảm bảo `0` lỗi TypeScript. | 100% unit tests Vitest PASS (cùng toàn bộ unit tests Sprint 1–6). |
| **TC-02** | Integration Test (`Vitest`) — Seed 11 Đề, SQLite Schema & API `configuredDurationSeconds` + 3 dạng `gradedDetailsJson` | Trong `tests/integration/db-seed-and-api.test.ts` (trên `prisma/test.db` pushed từ `prisma/schema.sqlite.prisma`, timeout `>= 60_000`ms cho `beforeAll` & `TC-02`): (a) `runSeed()` seed idempotent 2 lần đủ `11` slug (`3` đề gốc + `8` đề Cambridge 19 & 21); (b) `TC-08 (Sprint 7)`: `POST /api/attempts` kiểm tra cả `FULL_TEST` lẫn `SINGLE_PASSAGE` trả `400` khi `configuredDurationSeconds` là `299`, `10801`, `450.5`, `"45"`; trả `201` với `2700` (45m), `5400` (90m), `300` (5m), `10800` (180m); kiểm chứng `timeSpentSeconds` cả nộp sớm (`120s`) lẫn hết giờ (`2700s`) và `4500` trên cấu hình `5400` không bị cắt về `3600`; kiểm chứng `GET /api/attempts/[id]` và `GET /api/attempts` trả đúng `configuredDurationSeconds`, `defaultDurationSeconds`, `isCustomDuration` cho cả (i) bản ghi Sprint 7, (ii) bản ghi object Sprint 4–6 thiếu `configuredDurationSeconds`, và (iii) bản ghi `gradedDetailsJson` dạng **mảng `GradedQuestionDetail[]`**; tái khẳng định Zero Answer Leakage 100%. | Toàn bộ integration tests PASS, `test.db` sạch `Attempt`. |
| **TC-03** | E2E Playwright (`1440x900`) — Kho đề `11` Đề & Bộ chọn Thời lượng Full Test | Trên `/` có đủ `11` đề seed: mở `TestDetailDialog` từ nút `"Tùy chỉnh giờ"` (`test-duration-btn-academic-full-test-01`) hoặc `"Chi tiết đề"`; kiểm tra 4 preset Full Test (`45`, `60`, `75`, `90` phút) & ô nhập `type="text" inputMode="numeric"`; chọn `45 phút` -> `start-full-test-btn` có `href="/practice/academic-full-test-01?duration=45"`; nhập custom `75` -> nút đổi `"Thi Full Test (75 phút)"` (`?duration=75`); nhập lần lượt chuỗi lỗi `""`, `"0"`, `"4"`, `"181"`, `"abc"`, `"45.5"` -> hiện `duration-error-full` (`aria-invalid="true"`) & `start-full-test-btn` bị disabled trong khi 3 nút `start-passage-1/2/3-btn` vẫn độc lập bấm được; bấm lại preset `60 phút` khi đang lỗi -> ô nhập đổi về `"60"`, xóa lỗi tức thì, mở khóa `start-full-test-btn` với URL sạch `/practice/academic-full-test-01`; đóng rồi mở lại chính đề đó -> reset về mặc định `60 phút`. | Chọn preset, nhập custom, validate chuỗi biên, độc lập 2 picker, reset khi mở lại & cập nhật link Full Test hoạt động chính xác. |
| **TC-04** | E2E Playwright (`1440x900`) — Bộ chọn Thời lượng Single Passage & Passage lẻ trong Full Test | (a) Mở dialog của `ancient-obsidian-maritime-networks` -> chọn preset `15 phút` / nhập custom `12` -> `start-single-test-btn` có `href="/practice/ancient-obsidian-maritime-networks?duration=12"`, nhập sai `"4"` / `"abc"` -> hiện `duration-error-passage` & khóa `start-single-test-btn`, bấm lại preset `20 phút` -> xóa lỗi & mở khóa; (b) mở dialog của `academic-full-test-01` -> chọn Passage preset `25 phút` -> cả 3 nút `start-passage-1/2/3-btn` cập nhật `"Luyện Passage N (25 phút)"` trỏ `?passage=N&duration=25`; nhập sai `"181"` vào picker Passage -> chỉ khóa 3 nút `start-passage-1/2/3-btn` (`start-full-test-btn` vẫn bật); chọn lại mặc định `20 phút` -> trỏ URL sạch `?passage=N`. | Chọn thời lượng cho Single Passage và Passage 1/2/3 hoạt động chuẩn xác, độc lập với Full Test, URL mặc định giữ nguyên sạch sẽ. |
| **TC-05** | E2E Playwright (`1440x900`) — Phòng thi Thời lượng Tùy chỉnh, Chuẩn hóa Mặc định, Ngưỡng Tỷ lệ, F5 Draft & URL Lỗi | (a) Vào `/practice/ancient-obsidian-maritime-networks?duration=5` (dùng `page.clock`): đồng hồ bắt đầu `05:00`, badge `exam-target-duration-badge` hiện `Mục tiêu: 5 phút`, `data-timer-state="normal"` (không báo vàng/đỏ ngay lúc vào); trả lời Q1 và bấm F5 -> `ResumeDraftDialog` mở ra -> bấm Tiếp tục khôi phục `5 phút` & đáp án; tua đồng hồ tới `01:15` -> `warning`, tới `00:30` -> `critical`, tới `00:00` -> tự nộp `timeSpentSeconds = 05:00`; (b) chuẩn hóa mặc định: mở `/practice/academic-full-test-01?duration=60` và `/practice/academic-full-test-01?passage=2&duration=20` -> `isCustomDuration = false`, **không** hiện `exam-target-duration-badge`, dùng chung draft scope `:full` / `:passage-2`; (c) cô lập nháp: tạo nháp tại `/practice/academic-full-test-01` (`60 phút`), mở `/practice/academic-full-test-01?duration=45` -> bắt đầu sạch `45:00` không dính thời gian/đáp án nháp `60 phút`; (d) mở URL lỗi `?duration=abc`, `?duration=2`, `?duration=181`, `?duration=30&duration=45`, `?duration=` -> HTTP `200`, hiện `duration-warning-banner`, đồng hồ fallback `60:00`, 0 lỗi 500. | Đồng hồ, badge, chuẩn hóa ?duration=60/20, cảnh báo tỷ lệ, F5 draft, cô lập thời lượng & fallback URL lỗi hoạt động chuẩn xác. |
| **TC-06** | E2E Playwright (`1440x900`) — Kết quả, F5 Persistence, Lịch sử & Làm lại giữ nguyên `?duration=` | (a) Hoàn thành & nộp sớm `academic-full-test-01?duration=45` -> `/result/[id]` hiện `result-target-duration` (`45:00`), F5 reload vẫn giữ nguyên `45:00` từ SQLite (`getAttemptResultById`), nút `result-retry-link` trỏ `/practice/academic-full-test-01?duration=45&retake=1`; bấm Làm lại -> mở `/practice/academic-full-test-01?duration=45` (gỡ `retake=1`, giữ `?duration=45`), đồng hồ `45:00`, không hiện `ResumeDraftDialog`; (b) hoàn thành & nộp `academic-full-test-01?passage=2&duration=15` -> mở `/history` thấy thẻ hiển thị mục tiêu `15:00` cạnh thời gian làm thực tế, `history-retake-link-...` trỏ `/practice/academic-full-test-01?passage=2&duration=15&retake=1` -> bấm Làm lại mở phòng thi `Passage 2` đồng hồ `15:00`. | Kết quả (kể cả sau F5) & Lịch sử hiển thị đúng mục tiêu thời gian; Làm lại giữ nguyên `?duration=` & `?passage=`. |
| **TC-07** | E2E Playwright (`390x844` Mobile) — Responsive Dialog `max-h-[88dvh]`, `ExamTopbar` 3 Themes, Kết quả & Lịch sử | Trên viewport `390x844`: (a) mở `/` (`11` đề & nút `"Tùy chỉnh giờ"`), kiểm tra `TestDetailDialog` cho `FULL_TEST` và `SINGLE_PASSAGE` -> thân dialog cuộn độc lập, nút đóng `X`, nút `"Đóng"` và nút CTA chính nằm trọn trong khung nhìn `0..844px` x `<= 390px` (`scrollWidth <= clientWidth`); (b) vào `/practice/academic-full-test-01?duration=45` kiểm tra `exam-target-duration-badge` trên `ExamTopbar` trên cả 3 themes `light`, `warm`, `dark` (`scrollWidth <= 390`, tương phản rõ nét); (c) kiểm tra `/result/[id]` và `/history` đều đạt `scrollWidth <= clientWidth` (`0px` tràn ngang). | Giao diện Mobile `390x844` cân đối `0px` tràn ngang trên toàn bộ luồng Sprint 7, nút dialog không bao giờ bị đẩy khỏi màn hình. |
| **TC-08** | Security & Zero Answer Leakage | Sau khi đã hoàn thành các `Attempt` tùy chỉnh thời lượng, kiểm tra `/`, `/history`, `/practice/academic-full-test-01?duration=45`, `GET /api/tests`, `GET /api/tests/academic-full-test-01`, `GET /api/attempts` xác nhận `0` xuất hiện `acceptedAnswers`, `"explanation"`, `evidenceQuote`, `evidenceParagraphLabel`. | 100% Zero Answer Leakage trên mọi route & API. |
| **TC-09** | Dual-Provider Script & Build Check (`SQLite` + `PostgreSQL`) | Kiểm chứng trực tiếp `node scripts/prisma-ensure-client.mjs` trong cả 2 ngữ cảnh: (1) local `.env` (`DATABASE_URL="file:./dev.db"`) -> generate `prisma/schema.sqlite.prisma` thành công không lỗi Windows `EINVAL`; (2) `DATABASE_URL="postgresql://..."` với `NODE_ENV=production` -> generate `prisma/schema.prisma` thành công; sau đó chạy tuần tự `npx tsc --noEmit`, `npm run build` (SQLite), `npm run build:pg` (PostgreSQL Vercel), rồi chạy lại `node scripts/prisma-ensure-client.mjs` trả local `@prisma/client` về SQLite sạch sẽ. | `0` lỗi TypeScript; script `prisma-ensure-client.mjs` chạy chuẩn cả 2 môi trường; cả `build` SQLite lẫn `build:pg` PostgreSQL thành công; local client khôi phục về SQLite. |
| **TC-10** | Full Regression (`11` Đề Seed) & Hygiene | Chạy `npm test` (toàn bộ Vitest unit + integration tests) và `npm run test:e2e` (trọn bộ `sprint1.spec.ts`..`sprint7.spec.ts` trên `11` đề seed & `prisma/test.db`, với `sprint1.spec.ts` `TC-05` có `test.setTimeout(90_000)` cho bước xóa & re-seed 11 đề, giữ nguyên 100% assertions); xác nhận `prisma/test.db` còn `0` `Attempt`, `prisma/dev.db` (nếu dùng test `/browser`) sạch `0` `Attempt` thử nghiệm, `0` console error, `0` page error, `0` failed network request ngoài status chủ đích. | 100% bộ test Sprint 1–7 PASS trên 11 đề seed, DB sạch sẽ. |

---

## 4. Ngưỡng Chất lượng & Chữ ký Đồng thuận

- **Quality Bar bắt buộc:** Mọi trục phải đạt `>= 8/10`:
  - `Product Depth >= 8/10`
  - `Functionality >= 8/10`
  - `Visual Design >= 8/10`
  - `Code Quality >= 8/10`
- **Chữ ký đồng thuận:**
  - `@generator`: [x] Đã cập nhật đầy đủ **5 nhóm điểm phản biện** từ `@evaluator` vào `.harness/contract.md` cho **Sprint 7 (`Status: DRAFT`)**, tuyệt đối chưa chỉnh sửa `src/` hay `prisma/`, chờ `@evaluator` rà soát và phê duyệt `APPROVED`.
  - `@evaluator`: [x] Đã rà soát đầy đủ và ký duyệt **`APPROVED`** cho hợp đồng **Sprint 7** (bao gồm đối chiếu `11` đề seed, dual-provider `SQLite`/`PostgreSQL`, `parseStoredGradedSnapshot` 3 định dạng, `TestDetailDialog` `inputMode="numeric"` & `390x844`, `HistoryAttemptSummaryDTO` retake và `scripts/prisma-ensure-client.mjs` trên Windows PowerShell).


