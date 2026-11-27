---
name: web-harness
description: Chạy vòng lặp 3-agent harness (Planner -> Contract -> Generator -> Evaluator -> Thresholds -> Loop) để xây dựng web từ prompt 1-4 câu.
---
# Three-Agent Web Harness Execution Protocol

Khi người dùng cung cấp 3 tham số: `{APP}`, `{STACK}`, `{QUALITY BAR}`:

1. **Pha 01 (Planner):** Gọi `@planner` chuyển `{APP}` và `{STACK}` thành `.harness/spec.md` và `.harness/progress.md`. Dừng nhẹ 1 bước hiển thị danh sách sprint nếu người dùng yêu cầu duyệt, hoặc chuyển thẳng sang Sprint 1.
2. **Vòng lặp từng Sprint (cho đến khi hết sprint trong `progress.md`):**
   - **Bước 02 (Contract):** Gọi `@generator` viết `.harness/contract.md` cho sprint hiện tại -> gọi `@evaluator` review và phản biện đến khi ghi trạng thái `APPROVED`.
   - **Bước 03 (Generator):** Gọi `@generator` triển khai tính năng, tự chạy build và `git commit`.
   - **Bước 04 & 05 (Evaluator & Thresholds):** Gọi `@evaluator` chạy app thật, dùng `/browser` (hoặc Playwright MCP) bấm kiểm tra UI, API, DB và chấm 4 điểm so với `{QUALITY BAR}`.
   - **Bước 06 (Loop Decision):**
     - Nếu `PASS`: Ghi nhận vào `.harness/progress.md`, chuyển sang sprint tiếp theo với context mới sạch sẽ.
     - Nếu `FAIL`: Trả `.harness/evaluation.md` về `@generator` sửa lỗi (tối đa 3 vòng lặp/sprint).