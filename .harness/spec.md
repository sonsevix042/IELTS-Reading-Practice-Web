# ĐẶC TẢ SẢN PHẨM (PRODUCT SPECIFICATION)
## Ứng dụng Luyện đề IELTS Reading Mô phỏng Giao diện Máy tính (CD-IELTS)

---

## 1. Tổng quan Sản phẩm & Tiêu chuẩn Chất lượng

### 1.1. Tầm nhìn Sản phẩm
Xây dựng nền tảng web luyện đề **IELTS Reading** mô phỏng sát thực tế trải nghiệm thi trên máy tính (Computer-Delivered IELTS), kết hợp sự mạch lạc, trực quan và khả năng đối chiếu dẫn chứng học thuật lấy cảm hứng từ trải nghiệm của `tuhoc.dolenglish.vn/luyen-thi-ielts/ielts-reading-practice`.

Sản phẩm giải quyết trọn vẹn chu trình tự học Reading của thí sinh: **Chọn đề linh hoạt (Passage lẻ hoặc Full Test) → Làm bài tập trung với bộ công cụ đọc hiểu thật → Chấm điểm tự động chuẩn quy tắc khảo thí IELTS → Đối chiếu giải thích kèm định vị dẫn chứng trực tiếp trên bài đọc → Theo dõi lịch sử tiến bộ & mở rộng kho đề qua tệp JSON.**

### 1.2. Đối tượng Người dùng Mục tiêu
- **Người học giai đoạn rèn kỹ năng (Band 4.5 – 6.5):** Cần luyện từng **Passage lẻ (13–14 câu)** trong khoảng 20 phút để làm quen từng dạng câu hỏi, học từ đồng nghĩa (paraphrase) và đối chiếu dẫn chứng kỹ lưỡng mà không bị quá tải bởi đề 60 phút.
- **Thí sinh giai đoạn giải đề thực chiến (Band 6.5 – 8.5+):** Cần thi thử **Full Test (3 Passages, 40 câu, 60 phút)** dưới áp lực đồng hồ đếm ngược, giao diện chia đôi màn hình, công cụ highlight và thanh điều hướng câu hỏi y hệt phòng thi thật để rèn chiến thuật phân bổ thời gian.
- **Giáo viên / Người tự biên soạn kho đề:** Cần nạp nhanh các đề IELTS Reading thật từ tệp dữ liệu chuẩn hóa định dạng JSON vào ứng dụng mà không phải can thiệp mã nguồn.

### 1.3. Ràng buộc Nền tảng & Ngưỡng Chất lượng (`Harness Constraints`)
- **Tech Stack quy định:** Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui + react-resizable-panels + SQLite (Prisma ORM) + Vitest + Playwright.
- **Ngưỡng chất lượng bắt buộc (`QUALITY BAR`):** **Tối thiểu 8/10** trên toàn bộ 4 trục đánh giá ở mọi Sprint:
  1. **Product Depth (>= 8/10):** Nội dung bài đọc học thuật thực chất, bao phủ đầy đủ các dạng câu hỏi chuẩn IELTS, quy tắc chấm điểm và quy đổi Band Score sát thực tế, giải thích và dẫn chứng khớp chính xác từng câu trong văn bản.
  2. **Functionality (>= 8/10):** Tương tác phòng thi mượt mà, bảo mật tuyệt đối đáp án trước khi nộp, không mất dữ liệu đang làm khi tải lại trang, nạp đề JSON kiểm chứng chặt chẽ, lưu trữ lịch sử bền vững.
  3. **Visual Design (>= 8/10):** Thiết kế học thuật điềm tĩnh, tối ưu công thái học đọc dài (deep reading ergonomics), không dùng bố cục rập khuôn hay màu sắc lòe loẹt gây mỏi mắt, tương thích hoàn hảo cả màn hình rộng lẫn thiết bị di động.
  4. **Code Quality (>= 8/10):** Cấu trúc rõ ràng, nhất quán, không có lỗi giao diện hay lỗi truy vấn ngầm, được kiểm chứng tự động đầy đủ.

---

## 2. Câu chuyện Người dùng (User Stories)

- **US-01 (Chọn chế độ luyện tập):** Là người học, tôi muốn duyệt kho đề và lọc nhanh giữa chế độ **Passage lẻ (13–14 câu)** hoặc **Full Test (3 Passages, 40 câu, 60 phút)** cũng như lọc theo dạng câu hỏi xuất hiện trong bài để chọn đúng bài tập phù hợp với quỹ thời gian và kỹ năng cần rèn.
- **US-02 (Nạp đề qua tệp JSON):** Là người dùng muốn luyện bộ đề riêng, tôi muốn tải tệp đề định dạng JSON lên hệ thống (kèm tệp mẫu hướng dẫn quy cách), được hệ thống kiểm tra tính đầy đủ của bài đọc – câu hỏi – đáp án – dẫn chứng và báo lỗi rõ ràng trước khi lưu vào kho đề.
- **US-03 (Đọc hiểu trên màn hình chia đôi):** Là thí sinh thi trên máy tính, tôi muốn đọc văn bản ở cột trái và làm câu hỏi ở cột phải với hai thanh cuộn hoàn toàn độc lập, có thể kéo thay đổi tỷ lệ độ rộng hai cột và điều chỉnh cỡ chữ hoặc màu nền đọc để không bị mỏi mắt suốt 60 phút.
- **US-04 (Bôi đen Highlight bài đọc):** Là thí sinh đang tìm từ khóa, tôi muốn quét chọn bất kỳ cụm từ hay câu văn nào trong bài đọc để tô sáng (highlight) hoặc xóa highlight đã tô, và các vùng tô sáng đó phải được giữ nguyên khi tôi chuyển qua lại giữa các Passage.
- **US-05 (Quản lý thời gian & Điều hướng câu hỏi):** Là thí sinh đang làm bài, tôi muốn theo dõi đồng hồ đếm ngược trên thanh đỉnh, gắn cờ (Flag) những câu phân vân và nhìn vào thanh điều hướng dưới chân trang để biết ngay câu nào đã làm, câu nào còn trống, bấm vào số câu là cuộn ngay tới câu hỏi đó.
- **US-06 (Trả lời đầy đủ các dạng câu hỏi IELTS):** Là thí sinh, tôi muốn thao tác trực quan với mọi dạng câu hỏi chuẩn IELTS Reading (điền từ trực tiếp vào chỗ trống có nhắc giới hạn số từ, chọn True/False/Not Given, Yes/No/Not Given, trắc nghiệm một hoặc nhiều đáp án, nối tiêu đề/thông tin/đặc điểm) và được tự động lưu nháp để không mất bài nếu lỡ tải lại trang.
- **US-07 (Chấm điểm chuẩn IELTS & Xem Band Score):** Là người học vừa nộp bài, tôi muốn nhận ngay kết quả chấm tự động công bằng theo quy tắc khảo thí IELTS (không phân biệt hoa/thường, chấp nhận biến thể chính tả và phương án tương đương hợp lệ), biết Band Score quy đổi và tỷ lệ đúng của từng dạng câu hỏi.
- **US-08 (Xem giải thích & Tự cuộn tới câu dẫn chứng):** Là người học đang sửa bài sai, tôi muốn xem lời giải thích chi tiết cạnh đáp án đúng và bấm nút **"Xem dẫn chứng"** để cột bài đọc tự động chuyển tới đúng Passage, cuộn mượt đến ngay câu văn chứa bằng chứng và tô sáng câu đó trên bài đọc.
- **US-09 (Theo dõi lịch sử làm bài):** Là người tự học dài hạn, tôi muốn xem lại danh sách toàn bộ các lần làm bài trước đây, theo dõi xu hướng tiến bộ Band Score, nhận diện dạng câu hỏi mình hay sai nhất, mở lại bài giải chi tiết của lần thi cũ hoặc chọn làm lại đề.

---

## 3. Đặc tả Tính năng ở Tầng Sản phẩm

### 3.1. Kho đề Luyện tập & Hai Chế độ Thi linh hoạt
- **Hai chế độ luyện tập cốt lõi:**
  1. **Single Passage (Luyện từng bài lẻ):** Gồm 1 bài đọc học thuật dài chuẩn IELTS kèm 13–14 câu hỏi, đồng hồ tiêu chuẩn 20 phút. Ngoài các bài lẻ độc lập, người dùng cũng có thể chọn luyện riêng lẻ từng Passage (Passage 1, 2 hoặc 3) nằm trong một đề Full Test.
  2. **Full Test (Thi thử toàn diện):** Gồm trọn bộ 3 Passages với độ khó tăng dần, tổng cộng đúng 40 câu hỏi, đồng hồ đếm ngược 60 phút.
- **Tổ chức & Tra cứu Kho đề:**
  - Bộ lọc trực quan theo chế độ (`Tất cả`, `Passage lẻ`, `Full Test`), theo nhóm dạng câu hỏi (ví dụ: muốn luyện riêng các bài có *Matching Headings* hoặc *True/False/Not Given*), theo chủ đề học thuật và theo trạng thái hoàn thành (`Chưa làm`, `Đã làm`).
  - Ô tìm kiếm nhanh theo tiêu đề bài đọc hoặc nguồn bộ đề.
  - Mỗi thẻ đề trình bày rõ: Tiêu đề, nhãn chế độ, số lượng Passage, tổng số câu hỏi, thời lượng tiêu chuẩn, các nhãn dạng câu hỏi xuất hiện trong đề, cùng điểm số/Band tốt nhất nếu người dùng đã từng hoàn thành đề đó.

### 3.2. Cơ chế Nạp đề thật qua Tệp JSON & Bộ đề mẫu ban đầu
- **Trình nạp đề JSON thân thiện:**
  - Cung cấp giao diện tải tệp JSON từ máy tính (kéo thả hoặc chọn tệp) kèm khả năng tải xuống tệp JSON mẫu chuẩn quy cách để người dùng dễ dàng biên tập đề mới.
  - **Quy chuẩn nội dung của tệp đề JSON (tầng dữ liệu sản phẩm):** Bao gồm thông tin định danh đề (tiêu đề, chế độ Single Passage hoặc Full Test, thời lượng, nguồn/chủ đề), danh sách các Passage (tiêu đề phụ, nội dung chia theo từng đoạn văn có đánh nhãn đoạn nếu cần), danh sách các nhóm câu hỏi theo thứ tự (loại câu hỏi, hướng dẫn làm bài như giới hạn số từ, danh sách lựa chọn chung nếu là bài Matching/Word Bank) và danh sách từng câu hỏi thành phần (số thứ tự câu, nội dung câu hỏi/ngữ cảnh, tập hợp các phương án đáp án đúng được chấp nhận, lời giải thích chi tiết và trích đoạn câu dẫn chứng khớp với văn bản trong Passage).
  - **Kiểm duyệt tính hợp lệ trước khi lưu:** Hệ thống tự động rà soát tính toàn vẹn (số thứ tự câu hỏi liên tục không trùng hoặc khuyết, đủ 40 câu đối với Full Test hoặc 13–14 câu đối với Passage lẻ, mọi câu hỏi đều có đáp án hợp lệ, đoạn dẫn chứng khai báo thực sự tồn tại trong nội dung Passage tương ứng). Nếu phát hiện sai sót, thông báo rõ vị trí lỗi bằng tiếng Việt dễ hiểu; nếu hợp lệ, cho xem trước bản tóm tắt đề trước khi xác nhận đưa vào Kho đề.
- **Bộ dữ liệu đề mẫu khởi tạo sẵn:**
  - Ngay từ lần khởi chạy đầu tiên, kho đề phải có sẵn tối thiểu **01 đề Full Test hoàn chỉnh (3 Passages, 40 câu, 60 phút)** và tối thiểu **02 bài Single Passage độc lập (13–14 câu/bài)** với nội dung bài đọc tiếng Anh học thuật hoàn chỉnh, bao phủ trọn vẹn tất cả các nhóm dạng câu hỏi nêu tại Mục 3.4 kèm đầy đủ đáp án, giải thích và câu dẫn chứng.

### 3.3. Phòng thi Mô phỏng Máy tính (CD-IELTS Exam Workspace)
- **Giao diện Chia 2 cột Cuộn độc lập (Split-Screen):**
  - Chiếm trọn khung nhìn trình duyệt trên máy tính, cố định thanh đỉnh và thanh đáy để không bị trôi công cụ điều khiển.
  - **Cột trái (Bài đọc):** Trình bày văn bản học thuật rõ ràng theo từng đoạn văn, đánh nhãn đoạn (`A`, `B`, `C`...) rõ nét đối với các bài có dạng Matching, cuộn dọc độc lập hoàn toàn với cột câu hỏi.
  - **Cột phải (Câu hỏi):** Hiển thị tuần tự các nhóm câu hỏi của Passage đang mở kèm khung hướng dẫn làm bài nổi bật của từng nhóm, cuộn dọc độc lập.
  - **Vách ngăn kéo giãn (Resizable Divider):** Người dùng kéo thanh ngăn giữa để mở rộng vùng đọc hoặc vùng câu hỏi mượt mà trong giới hạn hợp lý (đảm bảo không cột nào bị ép quá hẹp gây vỡ chữ).
  - **Thích ứng màn hình nhỏ (Tablet dọc / Mobile):** Tự động chuyển sang chế độ thanh chuyển đổi nhanh cố định giữa hai chế độ xem **"Bài đọc"** và **"Câu hỏi"**, bảo toàn nguyên vẹn vị trí đang cuộn của từng bên khi chuyển qua lại.
- **Công cụ Bôi đen Highlight & Tiện ích Đọc hiểu:**
  - Khi người dùng bôi đen một cụm từ hoặc câu văn trong cột Bài đọc, thanh nổi nhỏ gọn xuất hiện ngay cạnh vùng chọn cho phép **Tô sáng (Highlight)** (hỗ trợ màu vàng tiêu chuẩn phòng thi và thêm 1–2 sắc độ phân loại nhẹ nhàng) hoặc **Xóa highlight** khi nhấp vào vùng đã tô (kèm tùy chọn xóa toàn bộ highlight của Passage hiện tại).
  - Các vùng đã highlight được giữ nguyên vẹn khi chuyển đổi giữa Passage 1, 2, 3 trong suốt thời gian làm bài cũng như khi chuyển sang màn hình xem kết quả.
  - Hỗ trợ nút tăng/giảm cỡ chữ hiển thị (`Nhỏ / Vừa / Lớn / Rất lớn`) và chuyển đổi chế độ màu nền phòng thi (`Sáng tiêu chuẩn / Kem ấm dịu mắt / Tối tương phản`) để cá nhân hóa trải nghiệm đọc dài.
- **Đồng hồ Đếm ngược & Bảo toàn Phiên làm bài:**
  - Đếm ngược chính xác theo thời lượng của đề (`60:00` cho Full Test, `20:00` cho Single Passage).
  - Cho phép ẩn/hiện phần giây hoặc thu gọn đồng hồ nếu thí sinh muốn giảm áp lực, tự động chuyển trạng thái cảnh báo trực quan khi thời gian còn lại dưới 10 phút và dưới 2 phút.
  - Tự động lưu nháp tiến độ trả lời, trạng thái gắn cờ, highlight và thời gian còn lại của phiên đang làm để nếu người dùng vô tình tải lại trang thì vẫn khôi phục tiếp tục làm bài ngay tại chỗ.
  - Khi hết giờ (`00:00`), tự động khóa ô nhập liệu và tiến hành nộp bài chấm điểm kèm thông báo rõ ràng. Khi nộp bài sớm, hiển thị hộp thoại xác nhận tóm tắt số câu đã làm, số câu còn bỏ trống và số câu đang gắn cờ xem lại.
- **Thanh Điều hướng Câu hỏi (Question Palette / Navigator):**
  - Cố định ở cạnh dưới màn hình, chia khu vực rõ ràng theo từng Passage (ví dụ: *Passage 1 (1–13)*, *Passage 2 (14–26)*, *Passage 3 (27–40)*) kèm chỉ số câu đã hoàn thành trên mỗi phần.
  - Thể hiện rành mạch 4 trạng thái thị giác của từng ô số câu: **Chưa làm**, **Đã trả lời**, **Đang xem hiện tại**, và **Đánh dấu xem lại (Flag/Review)**.
  - Bấm vào bất kỳ ô số nào sẽ tự động mở đúng Passage chứa câu đó và cuộn mượt cột phải tới ngay câu hỏi mục tiêu.

### 3.4. Hệ thống Đầy đủ các Dạng Câu hỏi IELTS Reading
Ứng dụng hỗ trợ đầy đủ trải nghiệm làm bài của cả 3 nhóm dạng câu hỏi chuẩn IELTS Reading:

1. **Nhóm Điền từ (Completion & Short Answer):**
   - **Sentence Completion** (điền từ hoàn thành câu đơn lẻ).
   - **Note / Summary / Table / Flow-chart Completion** (ô điền từ gắn số thứ tự câu nằm trực tiếp ngay trong mạch đoạn tóm tắt, ghi chú hoặc ô bảng biểu).
   - **Short-answer Questions** (trả lời ngắn cho câu hỏi trực tiếp).
   - *Trải nghiệm bắt buộc:* Hiển thị nổi bật quy định giới hạn từ/số ở đầu nhóm câu (ví dụ: *ONE WORD ONLY*, *NO MORE THAN TWO WORDS AND/OR A NUMBER*) và hiển thị cảnh báo nhẹ tức thời ngay tại ô nhập nếu câu trả lời người dùng gõ vượt quá số từ quy định.

2. **Nhóm Chọn đáp án (Selection & Identification):**
   - **True / False / Not Given** và **Yes / No / Not Given:** Lựa chọn rõ ràng 1 trong 3 trạng thái, giữ đúng nhãn thuật ngữ của đề bài (*TRUE/FALSE* khác biệt rõ với *YES/NO*).
   - **Multiple Choice — Chọn 1 đáp án (Single Choice):** Chọn 1 phương án đúng (A, B, C hoặc D), cho phép đổi hoặc bỏ chọn dễ dàng.
   - **Multiple Choice — Chọn nhiều đáp án (Multiple Selection):** Dành cho cụm câu hỏi gộp (ví dụ: *Questions 21–22: Choose TWO letters, A–E*). Giới hạn không cho phép tích vượt quá số lượng yêu cầu; đồng bộ chính xác với thanh điều hướng câu hỏi (ví dụ tích 1 đáp án thì sáng câu 21, tích đủ 2 đáp án thì sáng cả câu 21 và 22).

3. **Nhóm Nối / Ghép thông tin (Matching):**
   - **Matching Headings:** Chọn tiêu đề La Mã (`i, ii, iii...`) từ danh sách tiêu đề cho sẵn tương ứng với từng đoạn văn; làm nổi bật/gợi ý nhẹ những tiêu đề đã được gán ở câu khác để người làm dễ theo dõi (vẫn cho phép chọn lại nếu muốn đổi ý).
   - **Matching Information (Paragraph Identification):** Chọn đoạn văn (`A, B, C...`) chứa thông tin được mô tả.
   - **Matching Features & Matching Sentence Endings:** Hiển thị bảng danh sách đối tượng/nhân vật/niên đại hoặc danh sách vế kết câu trong khung tham chiếu cố định rõ ràng ở đầu nhóm câu, kết hợp bộ chọn đáp án gọn gàng cho từng câu hỏi.
   - **Summary Completion with Word Bank:** Đoạn tóm tắt kèm hộp ngân hàng từ được đánh chữ cái (`A, B, C...`) để thí sinh chọn chữ cái phù hợp cho từng chỗ trống.

### 3.5. Chấm điểm Chuẩn Quy tắc IELTS, Quy đổi Band Score & Xem lại Dẫn chứng
- **Nguyên tắc Bảo mật Phòng thi:** Toàn bộ đáp án đúng, giải thích và vị trí dẫn chứng tuyệt đối không được xuất hiện ở phía người dùng trong suốt thời gian đang làm bài; việc chấm điểm chỉ diễn ra sau khi nộp bài.
- **Quy tắc Chấm điểm Tự động Chuẩn IELTS:**
  - Chuẩn hóa khoảng trắng đầu, cuối và khoảng trắng kép giữa các từ; hoàn toàn không phân biệt chữ hoa hay chữ thường.
  - Hỗ trợ đối chiếu danh sách nhiều đáp án chấp nhận hợp lệ của đề thi thật: chính tả Anh–Anh và Anh–Mỹ (ví dụ `colour` / `color`), phương án có hoặc không có từ tùy chọn theo đáp án gốc (ví dụ `space junk` / `the space junk`), dạng số và chữ tương đương khi đề cho phép.
  - Tuân thủ nghiêm ngặt quy định giới hạn số từ (Word Limit) của từng nhóm câu hỏi điền từ.
  - Đối với cụm câu chọn nhiều đáp án (ví dụ Câu 21–22 chọn 2 chữ cái): chấm điểm độc lập cho từng lựa chọn đúng mà người dùng đã chọn, không phụ thuộc thứ tự để quy ra số câu đúng chính xác trên thang 40 câu.
- **Quy đổi Band Score & Phân tích Điểm số:**
  - **Chế độ Full Test (40 câu):** Quy đổi sang thang **Band Score `0.0` – `9.0`** chuẩn IELTS Academic Reading (`39–40: 9.0`, `37–38: 8.5`, `35–36: 8.0`, `33–34: 7.5`, `30–32: 7.0`, `27–29: 6.5`, `23–26: 6.0`, `19–22: 5.5`, `15–18: 5.0`, `13–14: 4.5`, `10–12: 4.0`, `8–9: 3.5`, `6–7: 3.0`, `4–5: 2.5`, dưới `4` quy đổi tương ứng).
  - **Chế độ Single Passage (13–14 câu):** Hiển thị rõ số câu đúng trên tổng số câu, tỷ lệ chính xác (`%`), thời gian hoàn thành và **Band ước lượng tương đương (Estimated Band)** kèm chú thích minh bạch đây là mức quy đổi tham khảo trên 1 bài đọc lẻ.
  - Hiển thị bảng phân tích kết quả theo từng Passage và theo từng dạng câu hỏi (ví dụ: *True/False/Not Given: 5/6 đúng*, *Matching Headings: 2/5 đúng*) để người học nắm bắt ngay kỹ năng cần cải thiện.
- **Màn hình Giải thích Chi tiết & Tự cuộn tới Câu Dẫn chứng (Smart Evidence Auto-Scroll):**
  - Cung cấp chế độ đối chiếu trực tiếp 2 cột giống phòng thi: giữ lại các vùng highlight cá nhân của người dùng để tự rút kinh nghiệm.
  - Ở cột phải: Bộ lọc xem nhanh (`Tất cả câu`, `Chỉ câu sai`, `Câu bỏ trống`, `Câu gắn cờ`). Mỗi câu hiển thị rõ câu trả lời của thí sinh, trạng thái Đúng / Sai / Bỏ trống, đáp án chuẩn và khung **Giải thích chi tiết** (phân tích từ khóa tương đương / lý do chọn đáp án).
  - **Tự động cuộn định vị dẫn chứng:** Khi bấm nút **"Xem dẫn chứng"** ở bất kỳ câu hỏi nào, ứng dụng tự động chuyển sang đúng Passage chứa câu đó, **cuộn mượt cột Bài đọc bên trái đưa đúng câu/đoạn văn dẫn chứng vào vùng nhìn trung tâm**, tô sáng nổi bật câu dẫn chứng bằng màu nhận diện riêng (tách biệt với highlight vàng cá nhân) kèm nhãn số câu hỏi (ví dụ `[Dẫn chứng Câu 14]`). Cho phép nhấp vào nhãn dẫn chứng trên bài đọc để chiếu ngược sang câu hỏi tương ứng ở cột phải.

### 3.6. Lưu Lịch sử Làm bài & Thống kê Tiến độ Học tập
- Lưu trữ bền vững toàn bộ các lần nộp bài: thông tin đề thi, chế độ làm bài (`Single Passage` / `Full Test`), số câu đúng, Band Score, thời gian làm bài thực tế, thời điểm nộp bài và toàn bộ chi tiết câu trả lời của lần thi đó.
- **Trang Lịch sử & Thống kê cá nhân:**
  - Danh sách lịch sử các lần thi có bộ lọc theo chế độ thi và tìm kiếm theo tên đề.
  - Khu vực tổng hợp tiến độ: tổng số đề/Passage đã hoàn thành, Band Score trung bình & cao nhất, xu hướng điểm số qua các lần làm bài gần nhất và bảng tổng hợp độ chính xác tích lũy theo từng dạng câu hỏi IELTS Reading.
  - Từ bất kỳ dòng lịch sử nào, người dùng có thể bấm **"Xem lại bài giải & dẫn chứng"** để mở lại nguyên trạng màn hình Review của lần thi đó, hoặc bấm **"Làm lại đề này"** để bắt đầu lượt thi mới sạch sẽ.

---

## 4. Luồng Trải nghiệm Người dùng Chính (Core User Flows)

### Luồng 1: Luyện đề & Đối chiếu Dẫn chứng (Happy Path)
1. Người dùng vào **Kho đề**, chọn lọc chế độ `Single Passage` hoặc `Full Test`, xem thông tin tóm tắt của đề và bấm **"Bắt đầu làm bài"** (có thể chọn luyện riêng 1 Passage cụ thể hoặc làm trọn bộ đề).
2. Bước vào **Phòng thi Split-Screen**: đồng hồ bắt đầu đếm ngược; người dùng đọc bài ở cột trái, bôi đen tô sáng các ý chính, trả lời các dạng câu hỏi ở cột phải, gắn cờ câu khó và dùng thanh điều hướng dưới đáy để kiểm tra toàn bộ các câu từ đầu đến cuối.
3. Người dùng bấm **"Nộp bài"**, xem hộp thoại rà soát số câu đã trả lời / câu còn trống / câu gắn cờ rồi xác nhận nộp.
4. Hệ thống chấm điểm tự động và mở **Màn hình Kết quả**: người dùng xem tổng điểm, Band Score, thống kê dạng bài yếu, sau đó chuyển sang xem **Giải thích chi tiết** từng câu sai và bấm **"Xem dẫn chứng"** để tự cuộn bài đọc tới ngay câu văn gốc đối chiếu từ vựng.

### Luồng 2: Nạp đề mới từ Tệp JSON
1. Từ thanh điều hướng chính hoặc Kho đề, người dùng mở mục **"Nạp đề JSON"**.
2. Người dùng tải tệp mẫu tham khảo (nếu cần) hoặc chọn tệp JSON đề thi thật từ máy tính.
3. Hệ thống kiểm tra cấu trúc đề, số lượng câu hỏi, đáp án và sự tồn tại của các đoạn dẫn chứng trong văn bản bài đọc:
   - Nếu tệp có sai sót: hiển thị danh sách lỗi cụ thể để người dùng chỉnh sửa tệp và tải lại.
   - Nếu tệp hợp lệ: hiển thị thẻ xem trước thông tin đề (tên đề, số Passage, tổng câu hỏi, danh sách dạng bài).
4. Người dùng bấm **"Lưu vào Kho đề"** và có thể bấm **"Làm thử ngay"** bài vừa nạp.

### Luồng 3: Xử lý Gián đoạn & Xem lại Lịch sử
1. Khi đang làm bài dở dang mà lỡ đóng trình duyệt hoặc tải lại trang, khi mở lại đề đó hệ thống phát hiện phiên làm nháp và hỏi người dùng muốn **"Tiếp tục phiên đang làm"** (khôi phục đáp án, highlight và thời gian còn lại) hay **"Làm lại từ đầu"**.
2. Người dùng truy cập trang **"Lịch sử làm bài"**, xem xu hướng Band Score và tỷ lệ đúng của từng dạng câu hỏi, sau đó nhấp vào một lần thi tuần trước để mở lại chế độ xem dẫn chứng chi tiết.

---

## 5. Định hướng Thiết kế Thị giác (Visual Design Direction)

- **Tinh thần thẩm mỹ (Aesthetic Direction):** Phong cách **"Focused Academic Studio & Authentic CD-IELTS Desk"** — Điềm tĩnh, sắc sảo, chuẩn mực học thuật như sự giao thoa giữa phòng thi máy tính Cambridge/IDP hiện đại và giao diện học tập biên tập tinh gọn của DOL English. Tuyệt đối tránh các mảng chuyển màu tím/hồng lòe loẹt, bóng đổ dày nặng hay các khối trang trí sáo rỗng gây phân tán sự tập trung.
- **Bảng màu & Độ tương phản:**
  - **Ngoài phòng thi (Kho đề, Lịch sử, Nạp đề):** Nền sáng trung tính ấm áp, bề mặt thẻ trắng sạch có viền mảnh tinh tế, chữ màu mực than đậm sắc nét, màu nhấn thương hiệu học thuật trầm tĩnh (Xanh cổ vịt đậm hoặc Đỏ đô học thuật chuẩn IELTS) dành riêng cho các nút hành động chính.
  - **Trong phòng thi & Màn hình Xem lại:** Khung bài đọc dùng nền giấy sáng dịu mắt (tránh trắng chói gắt `#FFFFFF` thuần túy khi đọc lâu), hỗ trợ chuyển đổi sang nền Kem ấm hoặc nền Tối dịu. Hệ màu ngữ nghĩa phân biệt rõ ràng: **Vàng dịu** cho Highlight cá nhân của thí sinh, **Cam hổ phách** cho cờ xem lại (Flag), **Xanh lục ngọc** cho câu Đúng / Đã hoàn thành, **Đỏ san hô trầm** cho câu Sai / Cảnh báo sắp hết giờ, và **Xanh lam nhạt kèm viền/nhãn rõ nét** cho vùng Dẫn chứng (Evidence) để không bao giờ bị lẫn với highlight cá nhân.
- **Kiểu chữ & Công thái học Đọc (Typography):**
  - Giao diện điều khiển, câu hỏi và bảng thống kê dùng phông chữ không chân (Sans-serif) hiện đại, rõ ràng; các con số đồng hồ đếm ngược, điểm số và số câu hỏi dùng kiểu chữ số đồng rộng (tabular numbers) để khung giao diện không bao giờ bị rung giật khi đồng hồ chạy.
  - Nội dung bài đọc học thuật dùng kiểu chữ tối ưu cho văn bản dài (chữ có chân học thuật thanh lịch hoặc chữ không chân biên tập cao cấp) với khoảng cách dòng thoáng (`1.7 – 1.8`), khoảng cách đoạn rõ ràng và độ rộng dòng dễ theo dõi mắt khi kéo vách ngăn 2 cột.
- **Bố cục & Chuyển động Vi mô (Layout & Micro-interactions):**
  - Các trang danh sách tuân thủ lề trái – phải cân đối, thông tin trên thẻ súc tích và giàu dữ liệu thật, không nhồi chữ thừa.
  - Phản hồi tương tác tức thì và êm ái: thẻ đề nâng nhẹ tinh tế khi rê chuột, cuộn mượt có điểm dừng chuẩn xác khi bấm Thanh điều hướng câu hỏi hoặc khi tự cuộn tới câu dẫn chứng (kèm hiệu ứng sáng dịu trong 1–2 giây để thu hút ánh nhìn vào đúng câu văn bằng chứng).

---

## 6. Danh sách Sprint Triển khai (Mỗi Sprint trọn vẹn 1 tính năng chạy được)

Toàn bộ sản phẩm được chia thành **06 Sprint độc lập**, tuân thủ nguyên tắc mỗi Sprint bàn giao trọn vẹn **01 tính năng hoàn chỉnh từ giao diện đến dữ liệu**, có thể chạy thật trên trình duyệt và kiểm thử độc lập đạt ngưỡng `>= 8/10`:

### Sprint 1: Kho đề IELTS Reading & Cơ chế Nạp đề thật qua tệp JSON
- **Mục tiêu sản phẩm:** Thiết lập nền tảng dữ liệu đề thi bền vững kèm bộ đề mẫu chuẩn IELTS thực tế ngay từ đầu, xây dựng hoàn chỉnh trang **Kho đề luyện tập** (tìm kiếm, lọc theo chế độ `Passage lẻ` / `Full Test`, lọc theo dạng câu hỏi, xem chi tiết cấu trúc đề) và trang/hộp thoại **Nạp đề qua tệp JSON** (tải tệp mẫu, kiểm duyệt chặt chẽ cấu trúc bài đọc – câu hỏi – đáp án – dẫn chứng, báo lỗi trực quan và lưu đề mới vào kho đề).
- **Trạng thái nghiệm thu sản phẩm:** Người dùng duyệt được danh sách đề mẫu phong phú (cả Full Test 40 câu và Single Passage 13–14 câu), lọc/tìm kiếm mượt mà, tải lên một tệp đề JSON hợp lệ thấy đề xuất hiện ngay trong Kho đề (hoặc nhận thông báo lỗi rõ ràng khi tải tệp JSON sai quy cách).

### Sprint 2: Phòng thi Mô phỏng Split-Screen, Công cụ Highlight, Đồng hồ & Thanh Điều hướng
- **Mục tiêu sản phẩm:** Xây dựng trọn vẹn không gian **Phòng thi CD-IELTS** cho cả hai chế độ làm lẻ từng Passage và làm Full Test 3 Passages: bố cục chia 2 cột kéo giãn linh hoạt với 2 khung cuộn độc lập (và chế độ chuyển tab gọn gàng trên màn hình di động), chuyển đổi giữa các Passage, đồng hồ đếm ngược có cảnh báo thời gian & ẩn/hiện giây, tùy chỉnh cỡ chữ / màu nền đọc, công cụ **bôi đen văn bản để Highlight / Xóa highlight** giữ nguyên xuyên suốt bài thi, và **Thanh điều hướng câu hỏi (Question Palette)** dưới chân trang hỗ trợ nhảy mượt tới từng câu hỏi cũng như gắn cờ xem lại (Flag).
- **Trạng thái nghiệm thu sản phẩm:** Người dùng vào phòng thi từ Kho đề, kéo thay đổi độ rộng 2 cột mượt mà, cuộn độc lập bài đọc và câu hỏi, bôi đen tô sáng / xóa tô sáng nhiều đoạn văn bản không làm hỏng nội dung, đổi cỡ chữ/nền đọc, gắn cờ câu hỏi và bấm số câu dưới thanh chân trang để chuyển đúng Passage & cuộn tới đúng vị trí câu hỏi.

### Sprint 3: Trải nghiệm Làm bài Đầy đủ các Dạng Câu hỏi IELTS, Lưu nháp & Nộp bài
- **Mục tiêu sản phẩm:** Hoàn thiện toàn bộ tương tác trả lời cho **tất cả các dạng câu hỏi IELTS Reading** ở cột phải: nhóm Điền từ (Sentence / Note / Summary / Table Completion có ô nhập ngay trong mạch văn & Short Answer kèm cảnh báo vượt giới hạn số từ), nhóm Chọn đáp án (True/False/Not Given, Yes/No/Not Given, trắc nghiệm đơn và trắc nghiệm chọn nhiều đáp án cho cụm câu liên tiếp có khóa trần số lựa chọn), và nhóm Matching (Matching Headings, Matching Information, Matching Features, Matching Sentence Endings, Summary Word Bank). Tích hợp đồng bộ trạng thái "Đã trả lời" thời gian thực lên Thanh điều hướng, cơ chế tự lưu nháp phiên đang làm khi tải lại trang, đảm bảo không lộ đáp án ở phía trình duyệt và hộp thoại xác nhận nộp bài / tự thu bài khi hết giờ.
- **Trạng thái nghiệm thu sản phẩm:** Người dùng điền/chọn trơn tru mọi dạng câu hỏi, thấy cảnh báo ngay khi gõ quá số từ quy định, thấy thanh điều hướng cập nhật chính xác số câu đã làm (kể cả câu gộp chọn nhiều đáp án), tải lại trang vẫn còn nguyên đáp án & highlight đang làm dở, không thể dò thấy đáp án đúng trước khi nộp bài.

### Sprint 4: Chấm điểm Tự động Chuẩn IELTS, Quy đổi Band Score & Tổng quan Kết quả
- **Mục tiêu sản phẩm:** Xây dựng luồng nộp bài chính thức, lưu phiên thi vào cơ sở dữ liệu và thực thi bộ quy tắc **Chấm điểm tự động chuẩn khảo thí IELTS** (chuẩn hóa khoảng trắng, không phân biệt hoa/thường, đối chiếu danh sách biến thể đáp án hợp lệ Anh–Anh / Anh–Mỹ / từ tùy chọn, kiểm tra giới hạn từ, chấm điểm từng ý độc lập cho câu hỏi chọn nhiều đáp án). Hoàn thiện **Màn hình Tổng quan Kết quả** sau nộp bài: hiển thị tổng câu đúng, **Band Score** quy đổi chuẩn Academic Reading (hoặc Band ước lượng minh bạch cho Passage lẻ), thời gian hoàn thành, bảng tổng hợp đối chiếu toàn bộ đáp án và thống kê độ chính xác theo từng Passage lẫn từng dạng câu hỏi.
- **Trạng thái nghiệm thu sản phẩm:** Khi nộp bài (hoặc hết giờ), hệ thống chấm chính xác mọi trường hợp biên của đáp án chuẩn IELTS, lưu kết quả bền vững (tải lại trang kết quả vẫn giữ nguyên dữ liệu), hiển thị Band Score chuẩn xác cùng bảng phân tích tỷ lệ đúng/sai rõ ràng theo từng nhóm dạng bài.

### Sprint 5: Giải thích Chi tiết & Tính năng Tự cuộn Định vị Câu Dẫn chứng trên Bài đọc
- **Mục tiêu sản phẩm:** Xây dựng chế độ **Xem lại & Giải thích Chi tiết (Interactive Split-Screen Review)** ngay trên trang kết quả: hiển thị song song bài đọc (giữ lại cả highlight cá nhân của người làm) và danh sách câu hỏi kèm đáp án đã điền, đáp án đúng, phân tích từ đồng nghĩa và lời giải thích chi tiết; bộ lọc câu thông minh (`Tất cả`, `Chỉ câu sai`, `Câu bỏ trống`, `Câu gắn cờ`); và đặc biệt là tính năng **"Xem dẫn chứng"**: bấm vào một câu hỏi sẽ tự động chuyển sang đúng Passage, **cuộn mượt cột bài đọc bên trái tới đúng câu văn dẫn chứng** và làm nổi bật câu dẫn chứng kèm nhãn số câu hỏi, hỗ trợ đối chiếu hai chiều giữa bài đọc và câu hỏi.
- **Trạng thái nghiệm thu sản phẩm:** Người dùng lọc xem các câu làm sai, đọc giải thích chi tiết, bấm "Xem dẫn chứng" thấy cột bài đọc tự chuyển Passage và cuộn chính xác tới câu văn bằng chứng được tô sáng nổi bật trong vùng nhìn thấy mà không xung đột với highlight cá nhân.

### Sprint 6: Lịch sử Làm bài, Phân tích Tiến độ Cá nhân & Luồng Luyện lại
- **Mục tiêu sản phẩm:** Hoàn thiện trang **Lịch sử làm bài & Thống kê năng lực cá nhân** cùng sự liên kết trạng thái xuyên suốt với Kho đề (hiển thị huy hiệu đã làm / điểm cao nhất trên từng thẻ đề ở trang chủ). Cho phép người dùng tra cứu toàn bộ các lần làm bài trong quá khứ (lọc theo chế độ thi, tìm theo tên đề), xem biểu đồ/chỉ số tiến bộ Band Score theo thời gian, xem bảng tổng hợp điểm mạnh – điểm yếu tích lũy theo từng dạng câu hỏi IELTS Reading, mở lại màn hình giải thích dẫn chứng của bất kỳ lần thi cũ nào hoặc khởi động lượt **"Làm lại đề"** mới.
- **Trạng thái nghiệm thu sản phẩm:** Sau nhiều lần nộp bài ở cả Single Passage và Full Test, người dùng xem được đầy đủ lịch sử và biểu đồ tiến bộ thực tế từ cơ sở dữ liệu, nhận diện chính xác dạng câu hỏi có tỷ lệ đúng thấp nhất, mở lại được chi tiết bài làm cũ kèm dẫn chứng và bắt đầu lượt thi lại mượt mà không lẫn dữ liệu cũ.
