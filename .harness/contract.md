# SPRINT CONTRACT — Sprint 2: Phòng thi Mô phỏng Split-Screen, Công cụ Highlight, Đồng hồ & Thanh Điều hướng

- **Status:** APPROVED *(đã cập nhật đầy đủ 7 nhóm phản biện và được `@evaluator` ký duyệt trước khi code `src/`)*
- **Target Quality Bar:** `>= 8/10` trên cả 4 trục (`Product Depth`, `Functionality`, `Visual Design`, `Code Quality`)
- **Retry Budget:** Tối đa `3` vòng lặp sửa lỗi cho Sprint 2
- **File Scope (Phạm vi mã nguồn Sprint 2):**
  - Chỉ chỉnh sửa/bổ sung trong `src/` và `tests/` (không thay đổi schema Prisma ở Sprint 2 vì lưu nháp `Attempt` & nộp bài chấm điểm thuộc Sprint 3 & 4; giữ nguyên hoàn toàn `data/`, `prisma/`, `.harness/spec.md`, `.harness/progress.md`, `.harness/evaluation.md`).
  - Các file dự kiến tạo mới / cập nhật trong `src/`:
    - `src/lib/exam-workspace.ts` *(logic thuần có thể unit-test: `resolvePassageSelection`, `getInitialDurationSeconds`, `getInitialQuestionNumber`, `formatCountdown`, `getTimerSeverity`, highlight range engine `addOrUpdateHighlight`, `changeHighlightColor`, `removeHighlight`, `clearPassageHighlights`, `buildHighlightedSegments`, cấu hình typography & bảng token 3 themes `light` / `warm` / `dark`)*
    - `src/components/studio-chrome.tsx` *(sở hữu trọn `<StudioHeader /> + <main id="main-content" tabIndex={-1}> + <footer>` cho các route ngoài `/practice/*`; khi `pathname.startsWith("/practice/")` thì render `{children}` trực tiếp để tránh lồng 2 `<main>`)*
    - `src/app/layout.tsx` & `src/app/practice/[slug]/not-found.tsx` *(trang 404 tự render `<StudioHeader />`, `<main id="main-content">`, `<footer>` và giữ nguyên thông điệp `"Không tìm thấy đề thi yêu cầu"` + link `"Quay lại Kho đề"`)*
    - `src/app/practice/[slug]/page.tsx` *(Server Component đọc an toàn từ `getTestDetailBySlug` — giữ nguyên Zero Answer Leakage & `?passage=` fallback)*
    - `src/components/practice/practice-workspace.tsx` *(Client Shell `100dvh` sở hữu duy nhất `01 <header>`, `01 <main id="main-content" tabIndex={-1}>`, `01 <footer>`; dùng `useSyncExternalStore` với `matchMedia("(min-width: 1024px)")`, quản lý `pendingScrollQuestion`, bảo toàn `scrollTop` theo `(passageNumber, pane)`, đồng bộ theme & `localStorage`)*
    - `src/components/practice/exam-topbar.tsx` *(Topbar cố định: link `href="/"` có accessible name `"Quay lại Kho đề"`, tên đề `min-w-0 truncate`, nhãn chế độ luôn hiển thị trên cả `390x844`, cỡ chữ `S/M/L/XL`, 3 theme màu nền, đồng hồ đếm ngược `tabular-nums` + ẩn/hiện giây + trạng thái cảnh báo)*
    - `src/components/practice/passage-pane.tsx` *(Cột trái bài đọc học thuật, thanh chọn Passage 1/2/3 cho Full Test, nút `"Xóa tất cả highlight"` có xác nhận tại chỗ, engine bôi đen text xử lý backward/multi-paragraph/cross-boundary & popover chọn màu / đổi màu / xóa highlight)*
    - `src/components/practice/questions-pane.tsx` *(Cột phải hiển thị `QuestionGroup`, `instruction`, `wordLimitLabel`, `sharedOptions`, `groupBody` bảng bọc `overflow-x-auto max-w-full` dùng `data-slot-question="N"`, block câu hỏi mang `id="question-N"` duy nhất và nút Gắn cờ xem lại `Flag`)*
    - `src/components/practice/question-palette.tsx` *(Thanh điều hướng cố định dưới chân trang `<footer>`, phân nhóm theo từng Passage, 4 tổ hợp trạng thái Sprint 2: Mặc định / Active / Flagged / Vừa Active vừa Flagged, click tự chuyển Passage/Tab + cuộn mượt tới `#question-N`)*
  - Các file kiểm thử:
    - `tests/unit/exam-workspace.test.ts`
    - `tests/e2e/sprint2.spec.ts` *(chạy song song cùng `tests/e2e/sprint1.spec.ts` để đảm bảo không hồi quy Sprint 1)*

---

## 1. Ranh giới Phạm vi & Bảo toàn Tính tương thích

### A. Trong Phạm vi Sprint 2 (`In Scope`)
1. Nâng cấp `/practice/[slug]` từ Briefing Lobby (Sprint 1) thành **Phòng thi Mô phỏng CD-IELTS Split-Screen hoàn chỉnh**, hỗ trợ cả 3 chế độ truy cập:
   - `FULL_TEST` mặc định (`/practice/[full-slug]`): mở đủ 3 Passages (`1, 2, 3`), đồng hồ `60:00` (`3600s`), `activePassageNumber` khởi tạo `1` và `activeQuestionNumber` khởi tạo tại câu đầu tiên của Passage `1`.
   - `SINGLE_PASSAGE` (`/practice/[single-slug]`): mở 1 Passage duy nhất, đồng hồ `20:00` (`1200s`), `activePassageNumber` = `1`, `activeQuestionNumber` = câu đầu tiên của Passage `1`.
   - Luyện riêng 1 Passage từ đề Full Test (`/practice/[full-slug]?passage=1|2|3`): chỉ mở duy nhất Passage `N`, đồng hồ `20:00` (`1200s`), `activePassageNumber` khởi tạo đúng `N` và `activeQuestionNumber` khởi tạo đúng câu đầu tiên của Passage `N` (VD câu `14` với `?passage=2`, câu `27` với `?passage=3`).
2. **Bảo toàn 100% quy tắc an toàn & tương thích Sprint 1:**
   - **Kiến trúc `<main>` không lồng nhau & Trang 404 giữ Shell:**
     - `StudioChrome` sở hữu trọn bộ `<StudioHeader /> + <main id="main-content" tabIndex={-1}> + <footer>` cho mọi route ngoài `/practice/*`.
     - Khi `pathname.startsWith("/practice/")`, `StudioChrome` render `{children}` trực tiếp để `PracticeWorkspace` cung cấp duy nhất `01 <header>` (`ExamTopbar`), `01 <main id="main-content" tabIndex={-1}>` (vùng Split-Screen / Mobile Tab), và `01 <footer>` (`QuestionPalette`) — tuyệt đối không bao giờ lồng 2 thẻ `<main>`.
     - `src/app/practice/[slug]/not-found.tsx` tự render `<StudioHeader />`, `<main id="main-content" tabIndex={-1}>`, và `<footer>`, giữ nguyên text `"Không tìm thấy đề thi yêu cầu"` và nút `<Link href="/">Quay lại Kho đề</Link>` (bảo toàn `TC-06` Sprint 1).
   - **Tương thích ngược `ExamTopbar` & `passage-warning-banner` (`1440x900` & `390x844`):**
     - Giữ nguyên `resolvePassageSelection`: mọi tham số `?passage=` bất thường (`0`, `-1`, `99`, `abc`, `""`, tham số lặp `?passage=1&passage=2`, hoặc `?passage=2` trên đề `SINGLE_PASSAGE`) đều rơi an toàn về chế độ mặc định kèm banner cảnh báo tiếng Việt **`data-testid="passage-warning-banner"`**.
     - Đặt `data-testid="passage-warning-banner"` ngay dưới `<header>` Topbar (`shrink-0`), hiển thị đầy đủ trên cả Desktop & Mobile, có nút đóng gọn để thu hồi chiều cao, và không làm `<main>` hay `QuestionPalette` bị đẩy tràn khỏi `100dvh`.
     - `ExamTopbar` giữ link `href="/"` có accessible name `"Quay lại Kho đề"`; các nhãn chế độ (`"Luyện riêng Passage 2 (từ Full Test)"`, `"Full Test (3 Passages)"`, `"Passage lẻ"`) **luôn hiển thị (`toBeVisible()`, không ẩn bằng `hidden`)** trên cả `1440x900` và `390x844` với `flex-wrap` gọn gàng và `min-w-0 truncate` cho tiêu đề đề thi.
   - **Zero Answer Leakage:** Tiếp tục chỉ sử dụng `getTestDetailBySlug(slug)` với Prisma explicit select whitelist; **TUYỆT ĐỐI KHÔNG** đặt tên prop, thuộc tính DOM, hay bất kỳ JSON serialized field nào trong HTML/RSC payload hoặc Client Component chứa `"acceptedAnswers"`, `"acceptedAnswersJson"`, `"explanation"`, `"evidenceQuote"`, `"evidenceParagraphLabel"`.

### B. Ngoài Phạm vi Sprint 2 (`Out of Scope` — dành cho Sprint 3 & 4)
- Chưa xây dựng ô nhập liệu tương tác / chấm điểm cho 13 dạng câu hỏi IELTS, chưa lưu nháp tiến độ `Attempt` xuống SQLite (`IN_PROGRESS`), và chưa tạo nút "Nộp bài" giả/chết trên giao diện phòng thi.
- Cột câu hỏi ở Sprint 2 tập trung trình bày cấu trúc đề thi chuẩn mực IELTS (`QuestionGroup`, `instruction`, `wordLimitLabel`, `sharedOptions`, `groupBody`, `options`, prompt từng câu `#question-N` và nút **Gắn cờ xem lại**) để kiểm chứng trọn vẹn bố cục Split-Screen, cuộn độc lập, gắn cờ và điều hướng Question Palette.

---

## 2. Đặc tả Kỹ thuật & Trải nghiệm Sản phẩm (What gets built)

### A. Khung Phòng thi `100dvh`, Hydration An toàn & Split-Screen (`react-resizable-panels` v4)
1. **Hydration & Responsive Detection (`useSyncExternalStore` + `localStorage`):**
   - Dùng `useSyncExternalStore` đăng ký `window.matchMedia("(min-width: 1024px)")` với **`getServerSnapshot = () => true`** để SSR và bước hydrate đầu tiên khớp 100% không sinh React hydration mismatch trên `390x844`, sau đó React tự đồng bộ sang giao diện Mobile ngay khi mount.
   - Đọc các tùy chọn người dùng (`fontSize`, `theme`, `showSeconds`) từ `localStorage` bên trong `useEffect` (bọc `try/catch` + validate enum, fallback về mặc định `"M"`, `"light"`, `true`) để tránh hydration mismatch và lỗi dữ liệu hỏng.
2. **Shell `100dvh` & Split-Screen với `react-resizable-panels@4.25.0` (`Group`, `Panel`, `Separator`):**
   - Shell ngoài dùng `h-dvh overflow-hidden flex flex-col`. Trên desktop (`>= 1024px`, `1440x900`), tài liệu gốc không có thanh cuộn ngoài (`document.documentElement.scrollHeight <= window.innerHeight` và `scrollWidth <= clientWidth`).
   - Sử dụng đúng API `react-resizable-panels` v4:
     - `<Group orientation="horizontal" resizeTargetMinimumSize={{ coarse: 20, fine: 10 }} className="min-h-0 flex-1">` *(chú ý: `resizeTargetMinimumSize` đặt trên `<Group>`, KHÔNG đặt trên `<Separator>`)*
     - `<Panel id="passage-panel" defaultSize="50%" minSize="28%" maxSize="72%">`
     - `<Separator id="exam-divider">` *(tay nắm kéo trực quan `GripVertical`, hover/active styling qua `data-separator`, hỗ trợ bàn phím `role="separator"`, `aria-orientation="vertical"`)*
     - `<Panel id="questions-panel" defaultSize="50%" minSize="28%" maxSize="72%">`
   - Bên trong mỗi `Panel` là container cuộn dọc độc lập (`h-full overflow-y-auto overscroll-contain`), đảm bảo cuộn Bài đọc không ảnh hưởng vị trí cuộn Câu hỏi và ngược lại.
3. **Chế độ Mobile / Tablet dọc (`< 1024px`, kiểm thử tại `390x844`) & Bảo toàn `scrollTop`:**
   - Khi `isDesktop === false`, chuyển sang bố cục 1 cột kèm thanh tab cố định (`role="tablist"`): **"Bài đọc"** (`"passage"`) và **"Câu hỏi"** (`"questions"`).
   - **Tuyệt đối không dùng `display: none` (`hidden`)** để ẩn tab không hoạt động vì trình duyệt sẽ reset `scrollTop` về `0`. Hai vùng cuộn nằm trong khung `relative min-h-0 flex-1 overflow-hidden`; tab ẩn dùng `invisible pointer-events-none absolute inset-0 z-0` kèm `aria-hidden="true"` / `inert`.
   - **Cơ chế bảo toàn `scrollTop` qua `onScroll` + `useLayoutEffect`:** Mỗi vùng cuộn cập nhật `scrollTop` liên tục qua `onScroll` vào `scrollPositionsRef` theo `(passageNumber, pane)`. Mỗi khi `isDesktop`, `activePassageNumber` hoặc `mobileTab` thay đổi, `useLayoutEffect` đóng mọi popover highlight đang mở và khôi phục `scrollTop` cho cột tương ứng (trừ khi `pendingScrollQuestion !== null` — ưu tiên cuộn tới `#question-N`).
   - Chỉ render duy nhất một bộ DOM câu hỏi (`#question-N`) tại một thời điểm (không trùng ID khi chuyển giữa Desktop và Mobile).

### B. Chuyển đổi Passage & Bảo toàn Ngữ cảnh (`FULL_TEST`)
- Khi `mode === "FULL_TEST"` và không có `?passage=N`, hiển thị thanh chuyển nhanh **`Passage 1`**, **`Passage 2`**, **`Passage 3`** kèm dải câu tương ứng (VD: `Passage 1 · 1–13`, `Passage 2 · 14–26`, `Passage 3 · 27–40`).
- Khi chuyển qua lại giữa Passage 1 / 2 / 3: bảo toàn `scrollTop` của từng Passage qua `scrollPositionsRef` + `useLayoutEffect`, đóng popover highlight đang mở, và giữ nguyên toàn bộ highlight đã tô trên mỗi Passage.

### C. Công cụ Bôi đen Highlight Bài đọc (Text Highlighting Engine)
1. **Mô hình Dữ liệu & Thuật toán Thuần (`src/lib/exam-workspace.ts`):**
   - Văn bản gốc của đoạn văn không bị biến đổi; mọi highlight lưu theo tọa độ ký tự trên `paragraph.content`:
     ```ts
     export type HighlightColor = "yellow" | "mint" | "rose";
     export interface TextHighlight {
       id: string;
       passageNumber: number;
       paragraphIndex: number;
       startOffset: number;
       endOffset: number;
       color: HighlightColor;
     }
     ```
   - **Xử lý vùng chọn DOM phức tạp (Backward, Cross-Boundary, Multi-Paragraph, Whitespace-only):**
     - Chuẩn hóa `Range` từ `window.getSelection()` để xử lý đúng cả **backward selection** (kéo từ phải sang trái hoặc từ dưới lên trên) và các trường hợp `range.startContainer` / `range.endContainer` là `Element` node thay vì `Text` node (kể cả khi đoạn văn đã tách thành nhiều `<mark>` và text node xen kẽ).
     - Dùng `TreeWalker` (`NodeFilter.SHOW_TEXT`) duyệt toàn bộ text node bên trong từng phần tử `[data-paragraph-text="true"]` để tính chính xác `startOffset` / `endOffset` theo chuỗi gốc `paragraph.content`.
     - Nhãn đoạn văn (`A`, `B`, `C`...) đặt ngoài `[data-paragraph-text="true"]` với `select-none` để không bao giờ bị tính nhầm vào offset.
     - **Điều kiện bật popover nghiêm ngặt:** Chỉ bật popover khi **cả đầu và cuối vùng chọn đều nằm trong `[data-passage-body="true"]`**; cắt giao vùng chọn với từng `[data-paragraph-text="true"]` hỗ trợ cả chọn nhiều đoạn văn (`multi-paragraph`), và bỏ qua hoàn toàn nếu chuỗi giao hợp lệ toàn khoảng trắng (`trim().length === 0`) hoặc nằm ngoài cột Bài đọc.
   - **Chuẩn hóa chồng lấn & hợp nhất liền kề (`addOrUpdateHighlight`):**
     - Khi thêm vùng highlight mới trên `(passageNumber, paragraphIndex)`:
       - Nếu giao hoặc chạm biên (`adjacent`: `h.endOffset === newStart || newEnd === h.startOffset`) với highlight **cùng màu**, **hợp nhất (merge)** thành một khoảng liên tục duy nhất.
       - Nếu giao với highlight **khác màu**, cắt phần bị đè (tối đa **3 mảnh** nếu vùng chọn mới cắt ngang giữa một highlight cũ: trái màu cũ — giữa màu mới — phải màu cũ).
     - `buildHighlightedSegments(paragraph.content, highlights)` luôn sắp xếp tăng dần không giao nhau và tái tạo lại **100% nguyên văn** `paragraph.content` (`segments.map(s => s.text).join("") === paragraph.content`).
2. **Giao diện Popover Highlight & Tự đóng An toàn:**
   - **Khi bôi đen text hợp lệ:** Hiện popover nổi gọn gàng (tạo mới highlight với nút mặc định **Vàng chuẩn CD-IELTS** + **Xanh bạc hà (`mint`)** + **Hồng phấn (`rose`)**).
   - **Khi click trực tiếp vào `<mark>`:** Chỉ mở popover sửa/xóa khi `!selection || selection.isCollapsed` (tránh xung đột khi đang kéo bôi đen xuyên qua `<mark>`). Cho phép **Đổi màu** (`Vàng` / `Mint` / `Rose`) hoặc **Xóa highlight** đó (`removeHighlight`).
   - **Chống mất selection & Định vị:** Mọi nút trong popover dùng `onMouseDown={(e) => e.preventDefault()}` và gọi `window.getSelection()?.removeAllRanges()` sau khi thao tác. Tọa độ popover tự **lật xuống dưới `rect.bottom`** nếu sát mép trên viewport/Topbar và **clamp an toàn** trong chiều rộng/cao màn hình ở cả `1440x900` lẫn `390x844`.
   - **Tự động đóng popover** khi: cuộn cột Bài đọc, đổi Passage, chuyển tab Mobile, resize màn hình, nhấn `Escape`, hoặc click (`pointerdown`) ra ngoài popover & `<mark>`.
   - **Nút `"Xóa tất cả highlight"` trên thanh công cụ Bài đọc:** Chỉ xóa toàn bộ highlight của Passage hiện tại (`clearPassageHighlights`), disable khi Passage chưa có highlight, có thanh/popover xác nhận tại chỗ (*"Xóa toàn bộ X vùng tô sáng ở Passage này?"* -> **"Xác nhận xóa"** / **"Hủy"**, không dùng `window.confirm`).

### D. Công thái học Đọc hiểu (4 Cỡ chữ & 3 Chủ đề Màu nền chuẩn WCAG AA)
1. **4 mức cỡ chữ (`S`, `M`, `L`, `XL` — mặc định `M`):**
   - Áp dụng đồng bộ kích thước chữ & `line-height` thoáng (`1.75`) cho bài đọc (`S: 15px`, `M: 17px`, `L: 19px`, `XL: 21px`), không gây tràn ngang ở cả `390x844` khi chọn `XL`.
2. **3 chủ đề màu nền đồng bộ toàn Workspace (`light`, `warm`, `dark` — mặc định `light`):**
   - Token màu theo chủ đề áp dụng **đồng bộ cho toàn bộ** `ExamTopbar`, `PassagePane`, `QuestionsPane`, `QuestionPalette`, Popover highlight và Modal `<dialog>` (tuyệt đối không để chữ tối trên nền tối):
     - **`light` (`Sáng tiêu chuẩn`):** nền shell `#F4F3EE`, bề mặt bài đọc/câu hỏi `#FCFBF8`, thẻ/topbar `#FFFFFF`, viền `#E4E2DC`, chữ chính `#1A2230`, chữ phụ `#4B5565`.
     - **`warm` (`Kem ấm dịu mắt`):** nền shell `#EDE4D0`, bề mặt `#F6EFE0`, thẻ/topbar `#FAF4E6`, viền `#DDD2BA`, chữ chính `#2B241B`, chữ phụ `#5E5242`.
     - **`dark` (`Tối tương phản dịu`):** nền shell `#0F141B`, bề mặt `#161B22`, thẻ/topbar `#1C232D`, viền `#303846`, chữ chính `#E6EDF3`, chữ phụ `#9FB0C3`.
   - **Cặp màu Highlight (`background` + `color`) đạt chuẩn WCAG AA (`>= 4.5:1`) trên cả 3 themes:**
     - Trên `light` & `warm`:
       - `yellow`: nền `#FEF08A`, chữ `#1A2230`
       - `mint`: nền `#CCFBF1`, chữ `#134E4A`
       - `rose`: nền `#FFE4E6`, chữ `#881337`
     - Trên `dark`:
       - `yellow`: nền `#6B5300`, chữ `#FEF9C3` *(tương phản `> 6.5:1`, dịu mắt không chói)*
       - `mint`: nền `#134E4A`, chữ `#CCFBF1` *(tương phản `> 7.5:1`)*
       - `rose`: nền `#701A34`, chữ `#FFE4E6` *(tương phản `> 8.5:1`)*

### E. Đồng hồ Đếm ngược (Countdown Timer — `Date.now()` Anti-Drift)
- **Thời lượng khởi tạo (`getInitialDurationSeconds`):** `3600` giây (`FULL_TEST` không có `?passage=N`), `1200` giây (`SINGLE_PASSAGE` hoặc `?passage=1|2|3`).
- **Cơ chế Anti-Drift & Testability:**
  - SSR render đúng thời gian khởi tạo (`60:00` / `20:00`) với `.tabular-nums`.
  - Trong `useEffect`, neo `endTimeMs = Date.now() + initialDurationSeconds * 1000`, dùng `setInterval` ngắn (`250ms`) tính `remainingSeconds = Math.max(0, Math.ceil((endTimeMs - Date.now()) / 1000))` kết hợp lắng nghe `visibilitychange` — chống trôi giờ khi chuyển tab trình duyệt và tương thích hoàn toàn với Playwright `page.clock.install()` + `fastForward()`.
- **Hiển thị Ẩn/Hiện giây (`formatCountdown(seconds, showSeconds)`):**
  - `showSeconds = true`: `MM:SS` (VD `"60:00"`, `"09:59"`, `"00:00"`).
  - `showSeconds = false`: nếu `seconds === 0` trả `"00:00"`; nếu `1 <= seconds < 60` trả `"< 1 phút"`; nếu `seconds >= 60` trả `"${Math.ceil(seconds / 60)} phút"`.
- **4 Trạng thái (`getTimerSeverity`) & Modal Hết giờ (`<dialog>`):**
  - `normal` (`>= 600s`): màu trung tính / xanh cổ vịt.
  - `warning` (`120s..599s`, `< 10 phút`): màu vàng hổ phách (`data-timer-state="warning"`).
  - `critical` (`1s..119s`, `< 2 phút`): màu đỏ san hô trầm (`data-timer-state="critical"`).
  - `expired` (`0s`, `00:00`): dừng đếm ngược (`data-timer-state="expired"`), đồng hồ giữ nguyên `00:00`. Modal `<dialog>` thông báo *"Đã hết thời gian làm bài (00:00)"* chỉ tự mở **một lần** (quản lý bằng cờ `expiredModalDismissed` để khi người dùng bấm **"Đóng & xem lại đề"** hoặc `Escape` thì modal đóng dứt điểm không tự mở lại ở các tick sau); nút **"Quay lại Kho đề"** trong modal là `<Link href="/">` điều hướng thật về `/`.

### F. Hiển thị Đề bài, `id="question-N"` duy nhất & Thanh Điều hướng `QuestionPalette`
1. **Cột phải (`QuestionsPane`):**
   - Hiển thị tuần tự từng `QuestionGroup` của Passage đang mở: dải câu, huy hiệu dạng bài, `instruction`, `wordLimitLabel`, `sharedOptions`, và `groupBody`.
   - Bảng `TABLE_COMPLETION` trong `groupBody` bắt buộc bọc trong container **`overflow-x-auto max-w-full`** để không gây tràn ngang trên `390x844` ngay cả ở cỡ chữ `XL`.
   - Placeholder `{{qN}}` bên trong `groupBody` dùng thuộc tính **`data-slot-question="N"`** (KHÔNG gắn `id="question-N"`). Thuộc tính **`id="question-N"`** được gắn **duy nhất 1 lần** trên block câu hỏi `N` bên dưới kèm nút **Gắn cờ xem lại (Flag)**, `prompt` và `options` (nếu có).
2. **Thanh Điều hướng (`QuestionPalette`) cố định dưới chân trang (`<footer>`):**
   - Chia khu vực rõ ràng theo từng Passage (`Passage 1 (1–13)`, `Passage 2 (14–26)`, `Passage 3 (27–40)` hoặc Passage đơn lẻ). Khi mở `/practice/[slug]?passage=N`, `activePassageNumber` và `activeQuestionNumber` khởi tạo đúng tại Passage `N` và câu đầu của Passage `N`.
   - Hiển thị rành mạch **4 tổ hợp trạng thái thị giác**:
     1. **Mặc định** (`data-active="false"`, `data-flagged="false"`)
     2. **Đang chọn (Active)** (`data-active="true"`, `data-flagged="false"`): viền & nền màu nhấn `#0F5C5C`
     3. **Đánh dấu xem lại (Flagged)** (`data-active="false"`, `data-flagged="true"`): viền & chấm/huy hiệu cam hổ phách `#D97706`
     4. **Vừa Active vừa Flagged** (`data-active="true"`, `data-flagged="true"`): hiển thị **đồng thời** cả 2 dấu hiệu (nền/viền Active kết hợp chấm/huy hiệu Flag cam hổ phách nổi bật ở góc ô số)
   - **Cơ chế nhảy câu xuyên Passage / xuyên Tab (`pendingScrollQuestion` + `useEffect`):**
     - Khi bấm ô số `N`: cập nhật `activeQuestionNumber = N`, đặt `pendingScrollQuestion = N`, chuyển `activePassageNumber` (nếu `N` thuộc Passage khác) và chuyển `mobileTab = "questions"` (nếu ở Mobile tab `"Bài đọc"`).
     - Trong `useLayoutEffect` khôi phục `scrollTop`: nếu `pendingScrollQuestion !== null`, bỏ qua bước khôi phục `scrollTop` cũ của cột Câu hỏi.
     - Trong `useEffect` sau khi React render xong DOM mới của Passage / tab `"Câu hỏi"`: tìm phần tử `#question-${pendingScrollQuestion}`, gọi `scrollIntoView({ behavior: "smooth", block: "center" })`, bật hiệu ứng nháy viền nhấn ~1.5s, rồi xóa `pendingScrollQuestion`.

---

## 3. Tiêu chí Nghiệm thu Bắt buộc cho `@evaluator` (How it is tested)

| ID | Nhóm Kiểm thử | Kịch bản Kiểm thử | Kết quả Mong đợi (Bắt buộc PASS) |
| :--- | :--- | :--- | :--- |
| **TC-01** | Unit Test (`Vitest`) — Workspace, Highlight Engine & Timer | Test `src/lib/exam-workspace.ts`: (a) `resolvePassageSelection`, `getInitialQuestionNumber`; (b) `addOrUpdateHighlight`, `changeHighlightColor`, `removeHighlight`, `clearPassageHighlights`, `buildHighlightedSegments` (bôi thường, bôi đè khác màu tách tối đa 3 mảnh, bôi đè hoặc chạm biên **cùng màu** tự **merge** thành 1 khoảng liên tục, xóa đơn lẻ, xóa theo Passage); (c) `getInitialDurationSeconds`, `formatCountdown` (kể cả `formatCountdown(0, false) === "00:00"` và `1..59s` -> `"< 1 phút"`), `getTimerSeverity` (`3600`, `600`, `599`, `120`, `119`, `1`, `0`). | 100% test cases PASS; `buildHighlightedSegments` ghép lại khớp nguyên văn 100% chuỗi gốc; các ngưỡng `<10m`, `<2m`, `00:00` chuẩn xác. |
| **TC-02** | E2E Playwright (`1440x900`) — Shell `100dvh`, Resizable Split-Screen, Landmark & Cuộn độc lập | Mở `/practice/academic-full-test-01` ở `1440x900`: kiểm tra đúng duy nhất `1 <main>`, `1 <header>`, `1 <footer>`, không thanh cuộn ngoài (`scrollHeight <= innerHeight`, `scrollWidth <= clientWidth`), Topbar và Question Palette cố định; kéo `Separator` sang trái/phải đo độ rộng 2 panel thay đổi thực sự; cuộn cột Bài đọc xuống rồi kiểm tra `scrollTop` cột Câu hỏi vẫn bằng `0` và ngược lại. | 2 cột kéo giãn mượt trong `minSize`; cuộn độc lập hoàn toàn; 0 lồng `<main>` và không tràn trang. |
| **TC-03** | E2E Playwright (`390x844`) — Mobile Tab Switcher, Bảo toàn `scrollTop` & Resize qua `1024px` | Mở `/practice/academic-full-test-01` ở `390x844`: xác minh thanh tab `"Bài đọc"` / `"Câu hỏi"`, nhãn chế độ & `"Quay lại Kho đề"` hiển thị rõ không tràn ngang (`scrollWidth <= clientWidth`), `0` hydration error; cuộn `"Bài đọc"` (> 200px) -> sang `"Câu hỏi"` -> cuộn `"Câu hỏi"` (> 200px) -> quay lại `"Bài đọc"` -> xác minh `scrollTop` giữ nguyên -> sang `"Câu hỏi"` -> xác minh `scrollTop` giữ nguyên; kéo viewport lên `1280x900` rồi về `390x844` kiểm tra giữ nguyên vị trí cuộn & state. | Tab chuyển mượt; `scrollTop` bảo toàn qua cả chuyển tab lẫn resize vượt ngưỡng `1024px`. |
| **TC-04** | E2E Playwright — Chuyển Passage, `?passage=` & Thời lượng các chế độ + Zero Leakage | (a) Trên Full Test chuyển `Passage 1` -> `Passage 2` -> `Passage 3` -> `Passage 1`: nội dung khớp Passage và giữ `scrollTop` Passage 1; (b) `/practice/academic-full-test-01?passage=2` mở riêng Passage 2 (Câu 14–26), active ban đầu `14`, badge `"Luyện riêng Passage 2 (từ Full Test)"`, timer `20:00`; (c) `/practice/ancient-obsidian-maritime-networks` timer `20:00`; (d) `?passage=99` hiện `passage-warning-banner` dưới Topbar và nút đóng hoạt động; slug sai trả `404` kèm `<StudioHeader />` & `"Quay lại Kho đề"`; (e) Quét HTML/RSC payload, tên prop/thuộc tính DOM & JSON serialized không chứa `"acceptedAnswers"`, `"explanation"`, `"evidenceQuote"`, `"evidenceParagraphLabel"`. | Mọi chế độ, fallback, trang 404 và bảo mật Zero Answer Leakage đạt 100%, tương thích trọn vẹn Sprint 1. |
| **TC-05** | E2E Playwright — Công cụ Bôi đen Highlight & Edge Cases | Trên `/practice/academic-full-test-01`: (a) Bôi đen thường, **bôi đen ngược (backward)**, **bôi đen xuyên nhiều đoạn văn**, **bôi đen xuyên ranh giới `<mark>` đã có** -> tô **Vàng** / **Xanh bạc hà** -> xác minh không mất/lặp chữ và nhãn đoạn `A`/`B` không bị tô; (b) Bôi đen khoảng trắng thuần hoặc bôi đen bên cột Câu hỏi -> popover **KHÔNG** hiện; (c) Bôi đen đè cùng màu (merge) & khác màu (tách mảnh); (d) Click `<mark>` -> đổi **Hồng phấn** hoặc xóa 1 highlight; (e) Đổi Passage -> quay lại vẫn còn; (f) Mở popover rồi cuộn Bài đọc / nhấn `Escape` / click ngoài -> popover **tự đóng**, sát mép trên vẫn hiển thị trọn vẹn trong viewport; (g) `"Xóa tất cả highlight"` -> xác nhận tại chỗ -> sạch `<mark>`. | Popover định vị an toàn, tự đóng đúng lúc; mọi ca backward, multi-paragraph, cross-boundary, merge/split hoạt động không lỗi chữ. |
| **TC-06** | E2E Playwright (`1440x900` & `390x844`) — 4 Cỡ chữ, Bảng Mobile & 3 Theme WCAG AA | Đổi cỡ chữ `S -> M -> L -> XL` -> `fontSize` tăng đúng, bảng `TABLE_COMPLETION` trên `390x844` ở mức `XL` không gây tràn trang (`scrollWidth <= clientWidth`); chuyển 3 themes **`Sáng tiêu chuẩn`**, **`Kem ấm dịu mắt`**, **`Tối tương phản dịu`** -> kiểm tra màu nền/chữ trên Topbar, Passage, Questions, Palette, Popover & Modal đồng bộ và tính toán kiểm chứng độ tương phản highlight cả 3 màu trên theme `dark` đạt WCAG AA (`>= 4.5:1`). | Không vỡ layout hay overflow ngang ở mọi cỡ chữ/theme; theme `dark` + highlight đọc sắc nét chuẩn WCAG AA. |
| **TC-07** | E2E Playwright — Đồng hồ Đếm ngược, Ẩn/Hiện Giây & Ngưỡng `<10m`, `<2m`, `00:00` | Dùng `page.clock.install()` mở `/practice/ancient-obsidian-maritime-networks` (`20:00`): (a) `tabular-nums`, ẩn/hiện giây chuyển giữa `MM:SS` và `"XX phút"` / `"< 1 phút"`; (b) Tua đến `< 10 phút` -> `data-timer-state="warning"`; (c) Tua đến `< 2 phút` -> `data-timer-state="critical"`; (d) Tua về `00:00` -> `data-timer-state="expired"`, hiển thị `"00:00"` (kể cả khi ẩn giây), Modal hết giờ tự mở **1 lần**, bấm **"Đóng & xem lại đề"** đóng hẳn không bật lại ở các giây sau, nút **"Quay lại Kho đề"** điều hướng về `/`. | Đồng hồ chống drift, đủ 4 trạng thái, modal hết giờ hoạt động dứt điểm một lần, link quay lại Kho đề hoạt động thật. |
| **TC-08** | E2E Playwright (`1440x900` & `390x844`) — Gắn cờ, `id` duy nhất & Nhảy câu Question Palette | Kiểm tra không có `id="question-N"` trùng lặp trong DOM; bấm Flag Câu 3 -> ô `3` có `data-flagged="true"`, khi chọn Active hiển thị **đồng thời** Active + Flagged; từ Passage 1 Desktop bấm ô **`32`** (Passage 3) -> chuyển Passage 3, ô `32` Active, `#question-32` cuộn vào vùng nhìn thấy; trên Mobile `390x844` từ tab `"Bài đọc"` bấm ô `32` -> tự chuyển sang tab `"Câu hỏi"` và `#question-32` nằm trong vùng nhìn thấy. | `id` duy nhất 100%; trạng thái kép Active+Flagged rõ nét; nhảy câu xuyên Passage/Tab mượt và chính xác. |
| **TC-09** | Security, Console Health & Regression Suite | Chạy toàn bộ `npm test`, `tests/e2e/sprint1.spec.ts`, `tests/e2e/sprint2.spec.ts`, `npx tsc --noEmit`, `npm run build`; xác minh `0` console error, `0` page error, `0` unexpected failed HTTP requests, Zero Answer Leakage toàn trang. | `0` lỗi build/typecheck, `100%` Vitest & Playwright (Sprint 1 + Sprint 2) PASS, `0` lỗi trình duyệt. |

---

## 4. Ngưỡng Chất lượng & Chữ ký Đồng thuận

- **Quality Bar bắt buộc:** Mọi trục phải đạt `>= 8/10`:
  - `Product Depth >= 8/10`
  - `Functionality >= 8/10`
  - `Visual Design >= 8/10`
  - `Code Quality >= 8/10`
- **Chữ ký đồng thuận:**
  - `@generator`: [x] Đã rà soát kỹ `spec.md`, `AGENTS.md`, `react-resizable-panels` v4 và cập nhật đầy đủ 7 nhóm điểm kỹ thuật & edge cases theo phản biện của `@evaluator` (`DRAFT`), sẵn sàng nhận ký duyệt.
  - `@evaluator`: [x] Đã rà soát toàn bộ 7 nhóm điểm kỹ thuật, edge cases, tương thích ngược Sprint 1 và tiêu chí `TC-01..TC-09`; chính thức ký duyệt **APPROVED** cho Sprint 2.


