# SPRINT CONTRACT — Sprint 1: Kho đề IELTS Reading & Cơ chế Nạp đề thật qua tệp JSON

- **Status:** APPROVED *(đã được `@evaluator` phản biện và ký duyệt)*
- **Target Quality Bar:** `>= 8/10` trên cả 4 trục (`Product Depth`, `Functionality`, `Visual Design`, `Code Quality`)
- **Retry Budget:** Tối đa `3` vòng lặp sửa lỗi cho Sprint 1
- **Git & File Scope:**
  - Khởi tạo Git repository (`git init`) với `.gitignore` chuẩn (loại trừ `node_modules/`, `.next/`, `prisma/*.db*`, `*.db`, `*.db-journal`, `.env`, `coverage/`, `playwright-report/`, `test-results/`).
  - Chỉ tạo/sửa file mã nguồn & cấu hình thuộc phạm vi dự án (`package.json`, `tsconfig.json`, `next.config.*`, `components.json`, `vitest.config.*`, `playwright.config.*`, `.env.example`, `.gitignore`, `prisma/`, `data/`, `src/`, `tests/`). Tuyệt đối không sửa `.harness/spec.md` hoặc `.harness/progress.md` từ phía `@generator`.

---

## 1. Nền tảng Dự án & Kiến trúc Dữ liệu (Foundation)

### A. Tech Stack & Phiên bản Bắt buộc
- **Framework:** Next.js (App Router) + TypeScript (`strict: true`).
- **Styling & UI:** Tailwind CSS + shadcn/ui (New York / clean academic primitives) + `lucide-react`.
- **Layout Package (chuẩn bị cho Sprint 2):** Cài đặt sẵn `react-resizable-panels` và kiểm tra tương thích với phiên bản React/Next.js trong dự án.
- **Database & ORM:** SQLite (`DATABASE_URL="file:./dev.db"`) với **Prisma 6** (`prisma@^6.6.0`, `@prisma/client@^6.6.0`) — **TUYỆT ĐỐI KHÔNG dùng Prisma 7**.
- **Validation & Testing:** `zod`, `vitest`, `@playwright/test`.

### B. Schema SQLite (`prisma/schema.prisma`)
Thiết kế sẵn sàng đáp ứng trọn vẹn Sprint 1 và 5 Sprint tiếp theo (`Test`, `Passage`, `QuestionGroup`, `Question`, `Attempt`):

1. **`Test`**
   - `id`: `String @id @default(cuid())`
   - `slug`: `String @unique`
   - `title`: `String`
   - `source`: `String` *(VD: `"IELTS Studio Academic Bank"`, `"Cambridge Style Practice"`, `"Custom JSON"`)*
   - `topic`: `String` *(chủ đề học thuật, VD: `"Marine Biology"`, `"Urban Planning"`, `"Cognitive Science"`)*
   - `mode`: `TestMode` (`SINGLE_PASSAGE` | `FULL_TEST`)
   - `durationSeconds`: `Int` *(mặc định `1200` cho `SINGLE_PASSAGE`, `3600` cho `FULL_TEST`)*
   - `description`: `String?`
   - `isSeeded`: `Boolean @default(false)`
   - `createdAt`, `updatedAt`: `DateTime`
   - Quan hệ: `passages Passage[]`, `attempts Attempt[]`

2. **`Passage`**
   - `id`: `String @id @default(cuid())`
   - `testId`: `String` (`onDelete: Cascade`)
   - `passageNumber`: `Int` *(1 cho Single Passage; 1, 2, 3 cho Full Test)*
   - `title`: `String`
   - `subtitle`: `String?`
   - `paragraphsJson`: `String` *(JSON mảng `Array<{ label?: string; content: string }>` — hỗ trợ đánh nhãn đoạn `A`, `B`, `C`... và văn bản nguyên văn từng đoạn)*
   - `@@unique([testId, passageNumber])`
   - Quan hệ: `test Test`, `questionGroups QuestionGroup[]`, `questions Question[]`

3. **`QuestionGroup`**
   - `id`: `String @id @default(cuid())`
   - `passageId`: `String` (`onDelete: Cascade`)
   - `orderIndex`: `Int`
   - `questionType`: `QuestionType` (enum bao phủ đầy đủ chuẩn IELTS Reading):
     - `FILL_BLANK`
     - `SUMMARY_COMPLETION`
     - `TABLE_COMPLETION`
     - `SHORT_ANSWER`
     - `TFNG`
     - `YNNG`
     - `MCQ_SINGLE`
     - `MCQ_MULTI`
     - `MATCHING_HEADINGS`
     - `MATCHING_INFORMATION`
     - `MATCHING_FEATURES`
     - `MATCHING_SENTENCE_ENDINGS`
     - `SUMMARY_WORD_BANK`
   - `startQuestion`: `Int`
   - `endQuestion`: `Int`
   - `instruction`: `String` *(hướng dẫn chính thức của nhóm câu hỏi)*
   - `wordLimit`: `Int?` *(VD: `1`, `2`, `3`)*
   - `wordLimitLabel`: `String?` *(VD: `"ONE WORD ONLY"`, `"NO MORE THAN TWO WORDS AND/OR A NUMBER"`)*
   - `sharedOptionsJson`: `String?` *(JSON mảng `Array<{ key: string; text: string }>` — chuẩn thống nhất lưu lựa chọn chung cho `MCQ_MULTI` (VD `A–E`), `MATCHING_HEADINGS`, `MATCHING_INFORMATION`, `MATCHING_FEATURES`, `MATCHING_SENTENCE_ENDINGS`, `SUMMARY_WORD_BANK`)*
   - `groupBodyJson`: `String?` *(JSON định dạng chuẩn cho khung văn bản/bảng có placeholder `{{qN}}`: `{ kind: "paragraphs", title?: string, blocks: string[] }` cho `SUMMARY_COMPLETION`, `SUMMARY_WORD_BANK`, `FILL_BLANK` (tùy chọn); `{ kind: "table", title?: string, headers: string[], rows: string[][] }` cho `TABLE_COMPLETION`)*
   - `multiSelectCount`: `Int?` *(số phương án cần chọn cho `MCQ_MULTI`, VD: `2` cho cụm 2 câu)*
   - Quan hệ: `passage Passage`, `questions Question[]`

4. **`Question`**
   - `id`: `String @id @default(cuid())`
   - `groupId`: `String` (`onDelete: Cascade`)
   - `passageId`: `String` (`onDelete: Cascade`)
   - `questionNumber`: `Int`
   - `prompt`: `String`
   - `optionsJson`: `String?` *(JSON mảng `Array<{ key: string; text: string }>` cho `MCQ_SINGLE`; với `MCQ_MULTI`, danh sách lựa chọn chung được chuẩn hóa lưu tại `QuestionGroup.sharedOptionsJson`)*
   - `acceptedAnswersJson`: `String` *(JSON mảng `string[]` chứa tất cả biến thể đáp án hợp lệ, VD `["colour", "color"]` hoặc `["TRUE"]`)*
   - `explanation`: `String` *(giải thích chi tiết từ khóa/paraphrase)*
   - `evidenceQuote`: `String` *(trích đoạn câu văn nguyên văn trong Passage)*
   - `evidenceParagraphLabel`: `String?` *(nhãn đoạn chứa dẫn chứng, VD `"B"`)*
   - `@@unique([passageId, questionNumber])`

5. **`Attempt`** *(chuẩn bị sẵn cho bộ lọc trạng thái hoàn thành trên `/` và lưu lượt làm bài ở Sprint 2–6)*
   - `id`: `String @id @default(cuid())`
   - `testId`: `String` (`onDelete: Cascade`)
   - `mode`: `TestMode`
   - `passageNumber`: `Int?`
   - `status`: `AttemptStatus` (`IN_PROGRESS` | `COMPLETED`)
   - `score`: `Int?`
   - `totalQuestions`: `Int`
   - `bandScore`: `Float?`
   - `startedAt`: `DateTime @default(now())`
   - `submittedAt`: `DateTime?`

### C. Bộ Dữ liệu Đề mẫu Học thuật, Seed Idempotent & Cô lập DB Test
- Tạo các tệp đề JSON thật trong `data/tests/` (được xác thực trực tiếp qua cùng bộ validator với luồng Import JSON) và nạp bằng `prisma/seed.ts`.
- **Tính Idempotent & Bảo vệ dữ liệu người dùng:**
  - `prisma/seed.ts` chỉ thực hiện `upsert` theo `slug` đối với các đề mẫu hệ thống (`isSeeded: true`), **TUYỆT ĐỐI KHÔNG xóa hoặc ghi đè các đề do người dùng tự nạp (`isSeeded: false`)**. Chạy lại nhiều lần không sinh bản ghi trùng và không lỗi.
- **Cô lập Database Kiểm thử (Test Isolation):**
  - Toàn bộ Vitest integration tests và Playwright E2E chạy trên cơ sở dữ liệu SQLite riêng (`prisma/test.db` qua `DATABASE_URL="file:./test.db"` được reset + seed sạch trước khi chạy suite), **không làm bẩn `prisma/dev.db`**.
  - Các kịch bản kiểm thử tạo đề mới đều dọn dẹp fixture tự động (hoặc sử dụng slug duy nhất + reset `prisma/test.db` / `DELETE /api/tests/[slug]` cho đề `isSeeded === false`) để đảm bảo chạy test lặp lại nhiều lần không bị `409`.
- **Quy mô tối thiểu bắt buộc:**
  1. **01 đề Full Test hoàn chỉnh (`FULL_TEST`, 3 Passages, đúng 40 câu hỏi liên tục `1..40`, thời lượng `3600s` / 60 phút):**
     - Nội dung 3 bài đọc tiếng Anh học thuật thực chất (~650–900 từ/passage, chia đoạn rõ ràng có nhãn `A, B, C...` khi dùng Matching). Không dùng văn bản giả (Lorem Ipsum).
  2. **02 đề Single Passage độc lập (`SINGLE_PASSAGE`, mỗi đề 1 Passage với `13–14` câu hỏi liên tục `1..13` hoặc `1..14`, thời lượng `1200s` / 20 phút).**
- **Độ phủ Dạng Câu hỏi & Toàn vẹn Dẫn chứng:**
  - Tổng hợp các đề seed phải bao phủ **ĐẦY ĐỦ 100% cả 13 nhóm/dạng câu hỏi IELTS Reading**:
    `FILL_BLANK`, `SUMMARY_COMPLETION`, `TABLE_COMPLETION`, `SHORT_ANSWER`, `TFNG`, `YNNG`, `MCQ_SINGLE`, `MCQ_MULTI`, `MATCHING_HEADINGS`, `MATCHING_INFORMATION`, `MATCHING_FEATURES`, `MATCHING_SENTENCE_ENDINGS`, `SUMMARY_WORD_BANK`.
  - **100% `evidenceQuote`** của toàn bộ câu hỏi trong bộ đề seed phải **tồn tại nguyên văn** (sau khi chuẩn hóa qua `normalizeWhitespaceAndQuotes`) trong văn bản các đoạn của Passage tương ứng, và khớp đúng `evidenceParagraphLabel` nếu được khai báo.

---

## 2. Phạm vi Tính năng Xây dựng trong Sprint 1 (What gets built)

### A. Trang Kho đề Luyện tập (`/`)
- **Thiết kế thị giác (`spec.md` Mục 5 — "Focused Academic Studio & Authentic CD-IELTS Desk"):**
  - Nền trang ấm trung tính (`#F7F6F2`), thẻ trắng tinh gọn (`#FFFFFF`) có viền mảnh (`#E4E2DC`), chữ mực than đậm (`#1A2230`), màu nhấn học thuật trầm tĩnh (Xanh cổ vịt đậm `#0F5C5C` / Đỏ đô IELTS `#8C2D38`), không dùng gradient tím/hồng lòe loẹt hay bóng đổ dày nặng.
  - Phông chữ sans-serif sắc nét cho UI và `tabular-nums` cho toàn bộ thông số câu hỏi/thời lượng/điểm số.
  - Thanh điều hướng đỉnh (Top Header) gọn gàng với liên kết **Kho đề** (`/`) và nút/mục **Nạp đề JSON** (`/import`).
- **Tra cứu, Lọc & Hiển thị Danh sách Đề (đọc từ SQLite):**
  - Thanh thống kê tóm tắt số liệu thật từ SQLite (Tổng số đề, số Full Test, số Passage lẻ, số đề đã hoàn thành).
  - Ô **Tìm kiếm nhanh** theo tiêu đề bài đọc hoặc nguồn bộ đề (`title`, `source`).
  - Bộ lọc **Chế độ thi**: `Tất cả`, `Passage lẻ` (`SINGLE_PASSAGE`), `Full Test` (`FULL_TEST`).
  - Bộ lọc **Nhóm dạng câu hỏi**: cho phép lọc các đề có chứa dạng câu hỏi mục tiêu (đủ cả 13 `QuestionType`).
  - Bộ lọc **Chủ đề (`topic`)**: lọc theo chủ đề học thuật lấy động từ danh sách đề hiện có trong SQLite.
  - Bộ lọc **Trạng thái hoàn thành**: `Tất cả`, `Chưa làm`, `Đã làm`.
    - Quy tắc tính trạng thái: chỉ tính **`Đã làm` (`COMPLETED`)** và tính **`bestScore` / `bestBandScore`** dựa trên các bản ghi `Attempt` có **`status === "COMPLETED"`** (các lượt `IN_PROGRESS` không được tính vào `Đã làm` hay `bestScore`).
  - **Đầy đủ 2 Empty States:**
    1. **Kho đề chưa có dữ liệu (`0` đề trong DB):** hiển thị thông báo thân thiện kèm nút **"Nạp đề JSON"** (`/import`).
    2. **Không có đề khớp bộ lọc/tìm kiếm** (bao gồm khi lọc `Đã làm` lúc chưa có lượt `COMPLETED` nào): hiển thị thông báo rõ nguyên nhân kèm nút **"Xóa bộ lọc"** để đặt lại ngay.
- **Thẻ Đề & Xem Chi tiết Cấu trúc Đề:**
  - Mỗi thẻ đề hiển thị: Tiêu đề, Nguồn (`source`) & Chủ đề (`topic`), Nhãn chế độ (`Full Test` / `Passage lẻ`), Số lượng Passage, Tổng số câu hỏi (`13` / `14` / `40 câu`), Thời lượng (`20 phút` / `60 phút`), Huy hiệu trạng thái (`Chưa làm` hoặc `Đã làm — Điểm/Band tốt nhất`), Danh sách nhãn dạng câu hỏi xuất hiện trong đề.
  - Tính năng **Xem chi tiết cấu trúc đề** (Modal/Drawer responsive trên cả `1440x900` lẫn `390x844`): hiển thị từng Passage (`Passage 1`, `Passage 2`, `Passage 3`), tiêu đề mỗi Passage, dải câu hỏi (`Câu 1–13`, ...), các dạng bài xuất hiện trong từng Passage kèm nút hành động:
    - Với `SINGLE_PASSAGE`: nút **"Bắt đầu làm bài"** -> `/practice/[slug]`.
    - Với `FULL_TEST`: nút **"Thi Full Test (60 phút)"** -> `/practice/[slug]` VÀ các nút chọn luyện riêng từng Passage (**"Luyện Passage 1"**, **"Luyện Passage 2"**, **"Luyện Passage 3"**) -> `/practice/[slug]?passage=1|2|3`.
- **Trang Chuẩn bị Phòng thi (`/practice/[slug]`):**
  - Giao diện phòng thi Split-Screen thuộc Sprint 2; ở Sprint 1 route `/practice/[slug]` được triển khai như **Trang Chuẩn bị Vào phòng thi (Exam Briefing Lobby)** đọc an toàn từ SQLite (không rò rỉ đáp án): hiển thị tên đề, chế độ, danh sách Passage & phân bổ câu hỏi, thời lượng tiêu chuẩn, quy chế CD-IELTS, chỉ báo rõ lộ trình mở phòng thi Split-Screen ở Sprint 2 và nút quay lại Kho đề `/`.
  - **Xử lý deterministic cho query `?passage=`:**
    - Nếu `?passage=` không hợp lệ (không phải số nguyên dương `1..passages.length` như `0`, `-1`, `99`, `abc`, `""`, tham số lặp `?passage=1&passage=2`, hoặc `?passage=2` trên đề `SINGLE_PASSAGE`), **tuyệt đối không trả `500` hay render rỗng**: trang rơi an toàn về chế độ mặc định (Full Test hoặc Passage 1) kèm **banner cảnh báo tiếng Việt rõ ràng**.
  - Slug không tồn tại trả trang Not Found chuẩn mực (`404`).

### B. Cơ chế Nạp đề thật qua Tệp JSON (`/import` + API)
- **Trang `/import`:**
  - Nút **Tải xuống tệp JSON mẫu chuẩn quy cách** gọi `GET /api/tests/template` (tệp JSON mẫu 100% hợp lệ theo đúng validator hiện hành).
  - Bảng tóm tắt quy cách JSON (các trường bắt buộc, regex `slug`, quy tắc 13–14 câu cho Single Passage / 40 câu cho Full Test, quy định 13 loại câu hỏi, `groupBody` & `evidenceQuote`).
  - Vùng **Kéo thả (Drag & Drop) hoặc Chọn tệp `.json`** từ máy tính:
    - **Chặn ngay ở client** nếu: tệp không có đuôi `.json`, tệp rỗng (`0 bytes` hoặc chuỗi trắng), tệp vượt quá **`2 MB`** (`2 * 1024 * 1024` bytes), JSON hỏng cú pháp, hoặc JSON sau parse không phải plain object (`null`, `[]`, string, number, boolean).
    - Khi phát hiện lỗi client hoặc lỗi API, hiển thị thông báo tiếng Việt rõ ràng và **reset ngay toàn bộ Preview / trạng thái lỗi cũ** trước đó.
  - **Quy trình Kiểm duyệt -> Xem trước -> Xử lý trùng `slug` -> Lưu:**
    1. Sau khi chọn tệp JSON hợp lệ về cú pháp ở client, UI gửi payload tới `POST /api/tests/import?dryRun=true` để kiểm định schema Zod + business rules + kiểm tra trùng `slug` trên server mà chưa ghi DB.
    2. **Nếu có lỗi nghiệp vụ/schema:** Server trả HTTP `400` kèm danh sách lỗi tiếng Việt cụ thể vị trí (`path`, `message`); UI hiển thị danh sách lỗi trực quan và không ghi DB.
    3. **Nếu hợp lệ:** Server trả HTTP `200` kèm dữ liệu **Preview** (tiêu đề, `slug` chuẩn hóa, nguồn, chủ đề, chế độ, thời lượng, số Passage, tổng câu hỏi, phân bố từng Passage & dạng câu hỏi, dấu xác nhận `100% dẫn chứng hợp lệ`), đồng thời gắn cờ **`slugConflict: boolean`** và **`suggestedSlug?: string`** nếu `slug` đã tồn tại trong SQLite.
    4. Trên **Thẻ Xem trước (Preview Card)**, người dùng luôn thấy ô chỉnh sửa **`slug`**; nếu `slugConflict === true` (hoặc khi nhận HTTP `409` lúc bấm lưu), UI hiện cảnh báo trùng `slug` kèm nút **"Dùng slug gợi ý"** (`suggestedSlug`) hoặc cho phép sửa `slug` trực tiếp ngay trên UI **mà không phải sửa lại tệp JSON gốc**.
    5. Người dùng bấm **"Xác nhận lưu vào Kho đề"** -> gọi `POST /api/tests/import` (với `slug` đã chỉnh nếu có) -> trả HTTP `201` -> hiển thị màn hình/trạng thái thành công kèm **2 nút hành động**: **"Làm thử ngay"** (`/practice/[new-slug]`) và **"Xem trong Kho đề"** (`/`) — đề mới hiển thị ngay trên `/` và bền vững sau F5 reload.

### C. Bộ Validator JSON & Quy tắc Nghiệp vụ (`src/lib/test-import-validator.ts`)
1. **Zod Schema & Định dạng `slug`:**
   - Kiểm tra đầy đủ kiểu dữ liệu `Test`, `Passage`, `QuestionGroup`, `Question`.
   - `slug` (truyền vào hoặc tự sinh từ `title`): chuẩn regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`, độ dài `3..80` ký tự, **cấm các reserved slugs**: `template`, `import`, `new`, `api`, `admin`, `tests`, `practice`.
2. **Quy tắc số Passage & tổng câu hỏi:**
   - `SINGLE_PASSAGE`: đúng `1` Passage (`passageNumber === 1`), tổng số câu hỏi trong `[13, 14]`.
   - `FULL_TEST`: đúng `3` Passages (`passageNumber` lần lượt `1, 2, 3`), tổng số câu hỏi `=== 40`.
3. **Quy tắc `paragraphs` & Nhãn đoạn:**
   - Mỗi `paragraph.content` sau khi `normalizeWhitespaceAndQuotes` phải khác rỗng.
   - Trong cùng 1 Passage, các `paragraphs[].label` (khi có, chuẩn hóa trim/uppercase) **không được trùng lặp**.
   - Nếu Passage chứa `MATCHING_HEADINGS` hoặc `MATCHING_INFORMATION`, bắt buộc mọi `paragraph` trong Passage đó phải có `label` không rỗng; với `MATCHING_INFORMATION`, các `key` trong `sharedOptions` phải tương ứng các `label` hợp lệ của Passage.
4. **Quy tắc liên tục số thứ tự câu hỏi:**
   - Toàn bộ câu hỏi trong đề phải đánh số liên tục `1..N`, không trùng lặp, không thiếu số, tăng dần xuyên suốt các Passage/nhóm câu.
   - `startQuestion <= endQuestion` và tập `questionNumber` trong mỗi `QuestionGroup` khớp đúng `[startQuestion..endQuestion]`.
5. **Quy tắc cấu trúc `MCQ_MULTI`, `groupBody` & `acceptedAnswers`:**
   - **Cấm trùng `key`** (không phân biệt hoa/thường sau trim) trong mọi mảng `options` và `sharedOptions`.
   - **`TFNG`:** `acceptedAnswers` có đúng **1 phần tử (`length === 1`)**, chỉ nhận `"TRUE"`, `"FALSE"`, `"NOT GIVEN"`.
   - **`YNNG`:** `acceptedAnswers` có đúng **1 phần tử (`length === 1`)**, chỉ nhận `"YES"`, `"NO"`, `"NOT GIVEN"`.
   - **`MCQ_SINGLE`:** có `options` (>= 2 lựa chọn, không trùng `key`), `acceptedAnswers` có đúng **1 phần tử (`length === 1`)** khớp `key` trong `options`.
   - **`MCQ_MULTI`:** `multiSelectCount` phải bằng `endQuestion - startQuestion + 1` (`>= 2`). Danh sách lựa chọn chung lưu ở `group.sharedOptions` (>= `multiSelectCount + 1` lựa chọn, không trùng `key`; nếu JSON input đặt `options` ở từng câu trong nhóm thì phải đồng nhất hoàn toàn và được chuẩn hóa về `sharedOptionsJson`). Mỗi câu trong nhóm có `acceptedAnswers` dài **`=== 1`** khớp một `key` trong `sharedOptions`, và **các câu trong cùng nhóm `MCQ_MULTI` không được trùng đáp án**.
   - **`MATCHING_HEADINGS`, `MATCHING_INFORMATION`, `MATCHING_FEATURES`, `MATCHING_SENTENCE_ENDINGS`, `SUMMARY_WORD_BANK`:** bắt buộc có `sharedOptions` không rỗng (không trùng `key`) và mỗi câu có `acceptedAnswers` dài **`=== 1`** khớp `key` trong `sharedOptions`.
   - **`FILL_BLANK`, `SUMMARY_COMPLETION`, `TABLE_COMPLETION`, `SHORT_ANSWER`:**
     - Bắt buộc có `wordLimit` (số nguyên `>= 1`).
     - `acceptedAnswers` có ít nhất 1 biến thể không rỗng; **kiểm tra số từ của từng phần tử trong `acceptedAnswers` không được vượt quá `wordLimit`** (đếm từ tách theo khoảng trắng sau normalize).
   - **Quy chuẩn `groupBody` (`groupBodyJson`):**
     - `SUMMARY_COMPLETION` & `SUMMARY_WORD_BANK`: bắt buộc có `groupBody` định dạng `{ kind: "paragraphs", title?: string, blocks: string[] }`, các `blocks` chứa đầy đủ toàn bộ placeholder `{{qN}}` với `N` từ `startQuestion..endQuestion` (mỗi placeholder xuất hiện đúng 1 lần, không chứa placeholder ngoài dải).
     - `TABLE_COMPLETION`: bắt buộc có `groupBody` định dạng `{ kind: "table", title?: string, headers: string[], rows: string[][] }`, các ô trong `rows` chứa đầy đủ toàn bộ placeholder `{{qN}}` với `N` từ `startQuestion..endQuestion` (mỗi placeholder xuất hiện đúng 1 lần, không chứa placeholder ngoài dải).
     - `FILL_BLANK`: hỗ trợ tùy chọn `groupBody` dạng `"paragraphs"` (cho Note/Flow-chart Completion) với cùng quy tắc placeholder nếu được khai báo.
6. **Quy tắc `normalizeWhitespaceAndQuotes` & Toàn vẹn Dẫn chứng (`Evidence Integrity`):**
   - Định nghĩa chuẩn `normalizeWhitespaceAndQuotes(text)`: chuẩn hóa `\r\n`/`\r`/`\n`/`\t`/`\u00A0` và `\s+` -> 1 dấu cách `" "`, `.trim()`, quy đổi smart quotes (`“”` -> `"`, `‘’‚‛` -> `'`) và dấu gạch nối (`–—` -> `-`).
   - Kiểm tra độ dài tối thiểu sau chuẩn hóa/trim: **`evidenceQuote` >= 8 ký tự** và **`explanation` >= 10 ký tự**.
   - Sau `normalizeWhitespaceAndQuotes`, `evidenceQuote` **bắt buộc tồn tại** trong văn bản Passage tương ứng.
   - Nếu có `evidenceParagraphLabel`, phải tồn tại đoạn mang `label` đó trong Passage và `evidenceQuote` phải nằm trong chính đoạn văn đó; nếu sai, trả lỗi tiếng Việt chỉ rõ `Passage X, Câu Y`.

### D. Endpoints API & Bảo mật Đáp án (Zero Answer Leakage)
1. **`GET /api/tests`**
   - Validate query params bằng Zod: `q` (optional string), `mode` (`ALL` | `SINGLE_PASSAGE` | `FULL_TEST`), `questionType` (`ALL` | 1 trong 13 `QuestionType`), `status` (`ALL` | `NOT_STARTED` | `COMPLETED`), `topic` (optional string). Nếu enum sai -> **trả HTTP `400`** `{ error, details }`, tuyệt đối không gây `500`.
   - Trả HTTP `200`: danh sách đề kèm tóm tắt các Passages, danh sách `topics` hiện có, trạng thái hoàn thành (`COMPLETED` dựa trên `Attempt.status === "COMPLETED"`), `bestScore`, `bestBandScore`.
   - **Zero Answer Leakage:** Explicit Prisma `select`; không trả `questions` chi tiết, `acceptedAnswers`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel`.
2. **`GET /api/tests/[slug]`**
   - Trả HTTP `200` chi tiết đề thi (`Test`, `Passages` kèm `paragraphs`, `QuestionGroups` kèm `sharedOptions` & `groupBody`, `Questions` chỉ gồm `id`, `questionNumber`, `prompt`, `options`). Trả HTTP `404` nếu `slug` không tồn tại.
   - **Zero Answer Leakage:** Explicit Prisma `select` whitelist; **TUYỆT ĐỐI KHÔNG** select/serialize `acceptedAnswersJson`, `acceptedAnswers`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel`.
3. **`DELETE /api/tests/[slug]`** *(phục vụ quản lý đề import & cleanup test fixture an toàn)*
   - Chỉ cho phép xóa đề có `isSeeded === false` (trả `200`). Trả `403` nếu cố xóa đề mẫu hệ thống (`isSeeded === true`), `404` nếu `slug` không tồn tại.
4. **`GET /api/tests/template`**
   - Trả HTTP `200` (`Content-Type: application/json`, `Content-Disposition: attachment; filename="ielts-reading-template.json"`): tệp JSON mẫu chuẩn quy cách, đạt 100% pass khi đưa ngược lại vào `POST /api/tests/import`.
5. **`POST /api/tests/import`**
   - Hỗ trợ `?dryRun=true` để kiểm định & trả Preview (`200`, kèm `slugConflict` và `suggestedSlug` nếu trùng) mà không ghi DB.
   - Payload vượt quá `2 MB` -> trả **HTTP `413`** `{ error, details }`.
   - Body rỗng, JSON hỏng cú pháp, hoặc JSON không phải plain object (`null`, `[]`, primitive) -> trả **HTTP `400`** `{ error, details }`, không bao giờ `500`.
   - Vi phạm Zod hoặc business rules -> HTTP `400` kèm mảng `details` tiếng Việt chi tiết vị trí lỗi.
   - Lưu thật (không `dryRun`) mà `slug` đã tồn tại trong SQLite -> **HTTP `409`** (`{ error, slugConflict: true, suggestedSlug, details }`).
   - Hợp lệ (không `dryRun`) -> lưu trong 1 `prisma.$transaction(...)` và trả **HTTP `201`** chỉ chứa metadata tóm tắt đề vừa tạo (tuyệt đối không echo lại `acceptedAnswers`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel`).

---

## 3. Tiêu chí Nghiệm thu Bắt buộc cho `@evaluator` (How it is tested)

| ID | Nhóm Kiểm thử | Kịch bản Kiểm thử | Kết quả Mong đợi (Bắt buộc PASS) |
| :--- | :--- | :--- | :--- |
| **TC-01** | Unit Test (`Vitest`) — JSON Validator, Slug, GroupBody & Evidence Integrity | Test `test-import-validator.ts`: (a) input hợp lệ (Single 13–14 câu, Full 40 câu, `groupBody` Summary/Table, `MCQ_MULTI` chuẩn); (b) input sai: non-object/rỗng, `slug` sai regex hoặc reserved (`import`, `template`), Full Test 39 câu, Single 12 câu, Single có 2 passages, trùng/khuyết số câu `1..N`, `paragraphs[].label` trùng hoặc thiếu khi có `MATCHING_HEADINGS`, trùng `key` trong `options`/`sharedOptions`, `MCQ_MULTI` trùng đáp án trong nhóm, `SUMMARY_COMPLETION`/`TABLE_COMPLETION` thiếu placeholder `{{qN}}`, đáp án điền từ vượt `wordLimit`, `TFNG` dùng `"YES"` hoặc >1 đáp án, `evidenceQuote` < 8 ký tự hoặc sai sau `normalizeWhitespaceAndQuotes`, `evidenceParagraphLabel` sai đoạn. | Toàn bộ input hợp lệ PASS; mọi input sai đều bị từ chối kèm thông báo lỗi tiếng Việt chỉ rõ vị trí (`Passage/Nhóm/Câu/Field`). |
| **TC-02** | Unit/Integration Test (`Vitest`) — Seed & Integrity | Kiểm tra toàn bộ tệp JSON đề mẫu trong `data/tests/` (tối thiểu 1 Full Test 40 câu + 2 Single Passages 13–14 câu) và chạy `prisma/seed.ts` 2 lần liên tiếp trên `prisma/test.db` (có kèm 1 đề `isSeeded: false`). | 100% đề seed pass validator; bao phủ đủ cả 13 `QuestionType`; **100% `evidenceQuote` tồn tại nguyên văn** trong Passage tương ứng; seed chạy lần 2 idempotent và **không xóa/ghi đè đề `isSeeded: false`**. |
| **TC-03** | API Integration Tests (trên `prisma/test.db`) | Gửi request tới: `GET /api/tests` (hợp lệ + query sai enum `?mode=INVALID`, `?questionType=XYZ`, `?status=WRONG`), `GET /api/tests/template`, `GET /api/tests/[valid-slug]`, `GET /api/tests/khong-ton-tai`, `POST /api/tests/import` (body rỗng, JSON syntax error, JSON array `[]`, payload > 2MB, sai rule nghiệp vụ, `?dryRun=true` trùng slug, import hợp lệ `201`, import trùng slug `409`), dọn fixture qua `DELETE /api/tests/[slug]`. | Trả đúng status code: `200` (`GET` hợp lệ, template, `dryRun`), `201` (import mới), `400` (`GET` query enum sai & `POST` rỗng/non-object/syntax/rule sai), `413` (>2MB), `409` (trùng `slug` khi lưu thật), `404` (`GET` slug không tồn tại), `0` lỗi `500`. |
| **TC-04** | Security — Zero Answer Leakage | Quét toàn bộ payload JSON của `GET /api/tests`, `GET /api/tests/[slug]`, `POST /api/tests/import` (`201`) **VÀ** quét toàn bộ HTML + RSC payload (`__next_f`) của `/`, `/practice/[slug]`, `/practice/[slug]?passage=1`. | Tuyệt đối không chứa `acceptedAnswers`, `acceptedAnswersJson`, `explanation`, `evidenceQuote`, `evidenceParagraphLabel` hay nội dung chuỗi `explanation` mẫu dưới bất kỳ dạng serialized field nào. |
| **TC-05** | UI & E2E Playwright (`1440x900`) — Kho đề, Lọc (`topic`/`status`) & 2 Empty States | Mở `/` trên `1440x900`: xác minh đủ đề mẫu; kiểm tra bộ lọc chế độ (`Passage lẻ`, `Full Test`), bộ lọc dạng câu hỏi, bộ lọc `topic`, tìm kiếm từ khóa; lọc trạng thái `Đã làm` (khi chưa có `Attempt` `COMPLETED`) và tìm từ khóa không khớp (`khong-co-ket-qua-xyz`); kiểm tra trạng thái DB rỗng (0 đề) trên môi trường test rỗng. | Danh sách lọc chính xác; khi không khớp hoặc lọc `Đã làm` khi chưa có lượt `COMPLETED` -> hiện Empty State kèm nút `"Xóa bộ lọc"` hoạt động mượt; khi DB 0 đề -> hiện Empty State kèm nút `"Nạp đề JSON"` (`-> /import`). |
| **TC-06** | UI & E2E Playwright (`1440x900` & `390x844`) — Chi tiết Đề & `?passage=` bất thường | Mở Modal/Drawer Chi tiết Cấu trúc Đề của Full Test trên **cả `1440x900` và `390x844`**: kiểm tra đủ 3 Passages, nút "Thi Full Test", nút "Luyện Passage 1/2/3", nút không bị che khuất/tràn; điều hướng vào `/practice/[slug]`, `/practice/[slug]?passage=2`; test các URL bất thường `/practice/[full-slug]?passage=99`, `?passage=abc`, `?passage=1&passage=2`, `/practice/[single-slug]?passage=2`, và `/practice/slug-khong-ton-tai`. | Modal/Drawer thao tác mượt và không overflow ở cả `1440x900` lẫn `390x844`; các query `?passage=` không hợp lệ rơi an toàn về chế độ mặc định kèm **banner cảnh báo tiếng Việt rõ ràng** (không 500/rỗng); slug không tồn tại trả `404` lịch sự. |
| **TC-07** | UI & E2E Playwright — Luồng `/import`, File lỗi, Trùng `slug` & Bền vững F5 | Trên `/import`: (a) test nút tải JSON mẫu; (b) upload file không phải `.json` / file rỗng / JSON lỗi cú pháp -> hiện lỗi tiếng Việt và reset Preview cũ; (c) upload JSON sai rule (`evidenceQuote` không khớp) -> hiện lỗi chi tiết vị trí; (d) upload JSON hợp lệ có `slug` đã tồn tại -> Preview báo `slugConflict` -> bấm dùng `suggestedSlug` hoặc sửa `slug` trực tiếp trên UI -> bấm Lưu (`201`) -> thấy 2 nút `"Làm thử ngay"` và `"Xem trong Kho đề"` -> về `/` thấy đề mới và **F5 reload** vẫn còn (cleanup sau test). | Mọi ca file lỗi đều chặn đúng và reset Preview; ca trùng slug sửa trực tiếp trên UI và lưu thành công `201` mà không phải sửa file gốc; đề mới xuất hiện trên `/` và bền vững sau F5. |
| **TC-08** | Responsive, Layout & Console Health (`1440x900` & `390x844`) | Chạy Playwright trên cả `1440x900` và `390x844` qua `/`, `/` khi mở Modal/Drawer chi tiết đề, `/import`, `/practice/[slug]`: đo `scrollWidth <= clientWidth`, kiểm tra console logs và network responses. | `0` console errors, `0` uncaught page errors, `0` unexpected failed HTTP requests, `scrollWidth <= clientWidth` trên mọi màn hình (kể cả khi mở Modal/Drawer chi tiết đề ở `390x844`); thẩm mỹ chuẩn "Focused Academic Studio". |

---

## 4. Ngưỡng Chất lượng & Chữ ký Đồng thuận

- **Quality Bar bắt buộc:** Mọi trục phải đạt `>= 8/10`:
  - `Product Depth >= 8/10`
  - `Functionality >= 8/10`
  - `Visual Design >= 8/10`
  - `Code Quality >= 8/10`
- **Chữ ký đồng thuận:**
  - `@generator`: [x] Đã rà soát kỹ `spec.md`, `AGENTS.md` & phản biện của `@evaluator`, cam kết triển khai đúng và đủ 100% phạm vi hợp đồng khi được phê duyệt.
  - `@evaluator`: [x] Đã rà soát phạm vi, độ chặt schema, tiêu chí kiểm thử `TC-01..TC-08` và các edge cases.

