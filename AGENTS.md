# Three-Agent Web Harness Constitution

Mọi tác vụ tạo web trong workspace này bắt buộc tuân theo quy trình 6 bước:
1. PLANNER: Mở rộng yêu cầu 1-4 câu thành `.harness/spec.md` ở mức sản phẩm (không viết chi tiết implementation). Chia thành các sprint nhỏ (1 tính năng/sprint).
2. CONTRACT: Trước khi viết bất kỳ dòng code nào của sprint, `@generator` và `@evaluator` phải thống nhất `.harness/contract.md` (xây gì + test thế nào để đạt "done").
3. GENERATOR: Chỉ code đúng 1 tính năng của sprint hiện tại trong `src/`, commit Git sạch sẽ, tự kiểm tra build rồi bàn giao. TUYỆT ĐỐI KHÔNG tự ký duyệt (sign off) công việc của mình.
4. EVALUATOR: Khởi chạy app thật, dùng trình duyệt tích hợp (`/browser`) hoặc Playwright MCP click tương tác như người dùng cuối để test UI, API và database. Ghi mọi lỗi kèm vị trí `file:line` vào `.harness/evaluation.md`.
5. HARD THRESHOLDS: Chấm điểm thang 10 cho 4 trục: Product Depth, Functionality, Visual Design, Code Quality. Bất kỳ trục nào dưới ngưỡng `{QUALITY BAR}` đều lập tức FAIL sprint và trả về `@generator`.
6. LOOP & BUDGET: Cập nhật `.harness/progress.md` sau mỗi vòng. Giới hạn tối đa 3 lần sửa (retry) cho mỗi sprint; nếu quá 3 lần vẫn FAIL, dừng lại báo cáo cho người dùng để tránh đốt token.

## Phân quyền ghi file cứng
- `@planner`: Chỉ ghi `.harness/spec.md` và khởi tạo `.harness/progress.md`.
- `@generator`: Chỉ ghi `src/`, tests đơn vị và đề xuất `.harness/contract.md`.
- `@evaluator`: Chỉ ghi `.harness/evaluation.md`, phê duyệt `.harness/contract.md` và cập nhật trạng thái PASS/FAIL vào `.harness/progress.md`. Không sửa code trong `src/`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
