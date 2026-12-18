# Kế Hoạch Triển Khai – FitSlot Booking Management System

## Phase 0: Khảo sát và chuẩn bị
- **Task 0.1 – Đọc toàn bộ source code và kiểm tra môi trường**
  - **Mục tiêu:** Nắm rõ kiến trúc, dữ liệu mẫu, lỗi hiện tại và trạng thái MySQL/Java/Node.
  - **File dự kiến:** Chỉ đọc (không sửa).
  - **Các bước:** Đọc Backend, Frontend, `init.sql`, `.env.example`, `submission.md`, `sample-agent.diff`, `build.gradle`, `package.json`.
  - **Điều kiện hoàn thành:** Lập báo cáo khảo sát và xác định 3 lỗi trong `sample-agent.diff`.
  - **Cách kiểm thử:** Kiểm tra `MySQL80`, `java -version`, `node -v`.
  - **Kết quả mong đợi:** Có baseline Git sạch và đủ thông tin triển khai.
- **Task 0.2 – Viết tài liệu dự án (`docs/`)**
  - **Mục tiêu:** Hoàn thiện `PROJECT_RULES.md`, `SPECIFICATION.md`, `IMPLEMENTATION_PLAN.md`.
  - **File dự kiến:** `docs/PROJECT_RULES.md`, `docs/SPECIFICATION.md`, `docs/IMPLEMENTATION_PLAN.md`.
  - **Các bước:** Viết chi tiết quy ước, đặc tả nghiệp vụ 4.1–4.3, quyết định vắng mặt và kế hoạch chia phase.
  - **Điều kiện hoàn thành:** Đủ cả 3 file theo đúng yêu cầu mục 4.
  - **Cách kiểm thử:** Rà soát đối chiếu từng mục 4.1, 4.2, 4.3 của đề bài.
  - **Kết quả mong đợi:** Tài liệu rõ ràng, có thể kiểm chứng trực tiếp.

## Phase 1: Sửa danh sách, lọc và check-in (Nghiệp vụ 4.1)
- **Task 1.1 – Sửa sắp xếp và thêm lọc `category`**
  - **Mục tiêu:** Sắp xếp `sessionDate ASC, startTime ASC, id ASC` và hỗ trợ `GET /api/bookings?status=...&category=...`.
  - **File dự kiến:** `BookingRepository.java`, `BookingService.java`, `BookingController.java`.
  - **Các bước:** Đổi method repository sang `findAllByOrderBySessionDateAscStartTimeAscIdAsc`; thêm validate `ClassCategory` (400 nếu sai) và lọc kết hợp.
  - **Điều kiện hoàn thành:** Sắp xếp đúng với mọi bộ lọc.
  - **Cách kiểm thử:** `GET /api/bookings`, `GET /api/bookings?category=YOGA`, `GET /api/bookings?status=BOOKED&category=YOGA`, `GET /api/bookings?category=INVALID`.
  - **Kết quả mong đợi:** HTTP 200 đúng thứ tự/dữ liệu, HTTP 400 với category sai.
- **Task 1.2 – API Check-in**
  - **Mục tiêu:** Triển khai `POST /api/bookings/{id}/check-in`.
  - **File dự kiến:** `BookingService.java`, `BookingController.java`.
  - **Các bước:** Tìm booking (`404` nếu không có), kiểm tra `BOOKED` (`409`), kiểm tra `sessionDate == TODAY` (`409`), cập nhật `CHECKED_IN`.
  - **Điều kiện hoàn thành:** Dữ liệu lưu vào MySQL.
  - **Cách kiểm thử:** Test ID không tồn tại (`404`), sai ngày (`409`), đã hủy (`409`), đúng ngày (`200`).
  - **Kết quả mong đợi:** Trạng thái chuyển `CHECKED_IN` và giữ nguyên sau khi query lại.

## Phase 2: Đổi lịch và lịch sử (Nghiệp vụ 4.2)
- **Task 2.1 – Entity, Repository và Schema `reschedule_logs`**
  - **Mục tiêu:** Tạo bảng/entity `RescheduleLog` và `RescheduleLogRepository`, cập nhật `init.sql`.
  - **File dự kiến:** `RescheduleLog.java`, `RescheduleLogRepository.java`, `database/init.sql`.
  - **Các bước:** Khai báo entity với `bookingId`, `oldDate`, `oldStartTime`, `newDate`, `newStartTime`, `fee`, `createdAt`.
  - **Điều kiện hoàn thành:** Hibernate/MySQL tạo bảng `reschedule_logs` không lỗi.
  - **Cách kiểm thử:** Khởi động Backend và kiểm tra bảng trong MySQL.
  - **Kết quả mong đợi:** Bảng `reschedule_logs` sẵn sàng lưu lịch sử.
- **Task 2.2 – API Đổi lịch và Chi tiết lịch sử**
  - **Mục tiêu:** Triển khai `POST /api/bookings/{id}/reschedule` và `GET /api/bookings/{id}`.
  - **File dự kiến:** `RescheduleBookingRequest.java`, `BookingRepository.java`, `BookingService.java`, `BookingController.java`.
  - **Các bước:** Validate toàn bộ điều kiện ngày/giờ/trùng lịch `BOOKED`+`CHECKED_IN`/giới hạn 2 lần; tính phí bằng số thực rồi làm tròn nghìn đồng; lưu trong `@Transactional`.
  - **Điều kiện hoàn thành:** Trả `{ booking, fee, history }` và lưu log nhất quán.
  - **Cách kiểm thử:** Test đủ các mốc `07:00`, `11:30`, `12:00`, `16:30`, `17:00`, `19:00`, làm tròn `18500 -> 19000`, trùng lịch, nối tiếp, đổi lần 3, lỗi 400/404/409.
  - **Kết quả mong đợi:** Đúng phí, đúng lịch sử, rollback nếu lỗi.

## Phase 3: Hủy buổi, vắng mặt và báo cáo (Nghiệp vụ 4.3)
- **Task 3.1 – API Hủy buổi và Xác nhận vắng mặt**
  - **Mục tiêu:** Triển khai `POST /api/bookings/{id}/cancel` và `POST /api/bookings/{id}/mark-no-show`.
  - **File dự kiến:** `CancelBookingRequest.java`, `BookingService.java`, `BookingController.java`.
  - **Các bước:** Xử lý `MEMBER` (0%/30%/50% theo `daysBefore`) và `GYM` (hoàn `price + rescheduleFee`), và `mark-no-show` (`sessionDate < TODAY`, phạt 100%).
  - **Điều kiện hoàn thành:** Cập nhật đúng `status`, `cancelledBy`, `cancelledDate`, `cancelFee`, `refundAmount`.
  - **Cách kiểm thử:** Test đủ mốc 3+ ngày, 1–2 ngày, đúng ngày, GYM hủy buổi đã đổi lịch, vắng mặt #14 và gọi lại lần 2 (`409`).
  - **Kết quả mong đợi:** Tính tiền hoàn/phạt chính xác, không cho thao tác lại sau khi hủy.
- **Task 3.2 – API Báo cáo doanh thu tháng**
  - **Mục tiêu:** Triển khai `GET /api/reports/monthly?month=YYYY-MM`.
  - **File dự kiến:** `MonthlyReportCategoryDto.java`, `BookingRepository.java`, `BookingService.java`, `ReportController.java`.
  - **Các bước:** Validate `month` (`400` nếu thiếu/sai), lọc booking có `sessionDate` trong tháng và trạng thái `CHECKED_IN`/`CANCELLED`, gom nhóm đủ 3 loại `YOGA`/`BOXING`/`FITNESS`, tính `SUM(price + rescheduleFee - refundAmount)`.
  - **Điều kiện hoàn thành:** Luôn trả đủ 3 loại kể cả khi không có dữ liệu.
  - **Cách kiểm thử:** Test `month=2026-12`, `month=2026-11`, `month=2025-01`, `month=invalid`, thiếu `month`.
  - **Kết quả mong đợi:** Số liệu khớp chính xác công thức trên dữ liệu MySQL.

## Phase 4: Hoàn thiện Frontend
- **Task 4.1 – Mở rộng API client (`bookingsApi.js`)**
  - **Mục tiêu:** Bổ sung hàm gọi `category` filter, `checkInBooking`, `rescheduleBooking`, `fetchBookingDetail`, `cancelBooking`, `markNoShowBooking`, `fetchMonthlyReport`.
  - **File dự kiến:** `frontend/src/api/bookingsApi.js`.
  - **Điều kiện hoàn thành:** Tất cả API đều đi qua `parseResponse`.
- **Task 4.2 – Giao diện quản lý đầy đủ & responsive (`App.jsx`, `styles.css`)**
  - **Mục tiêu:** Hoàn thiện khu vực Tổng quan, Đặt buổi, Bộ lọc (trạng thái + loại lớp), Bảng danh sách với nút Check-in / Đổi lịch / Lịch sử / Hủy / Vắng mặt phù hợp trạng thái, Modal xác nhận/nhập liệu, và Khu vực Báo cáo doanh thu tháng.
  - **File dự kiến:** `frontend/src/App.jsx`, `frontend/src/styles.css`.
  - **Điều kiện hoàn thành:** Không reload toàn trang, có thông báo thành công/lỗi rõ ràng, responsive laptop/mobile.

## Phase 5: Kiểm thử tích hợp
- **Task 5.1 – Chạy Backend + MySQL và kiểm thử toàn bộ ca 4.1, 4.2, 4.3**
  - **Mục tiêu:** Chạy request thật xác nhận toàn bộ ca thành công & thất bại, kiểm tra DB và frontend build.
  - **Các bước:** Start Backend (`gradlew.bat bootRun`), chạy bộ script kiểm thử API thật, chạy `npm run build`, kiểm tra console không lỗi.
  - **Điều kiện hoàn thành:** 100% test case đạt, `npm run build` thành công.

## Phase 6: Tài liệu, bằng chứng và Git
- **Task 6.1 – Phân tích `sample-agent.diff` và hoàn thiện `submission.md`**
  - **Mục tiêu:** Ghi đầy đủ bằng chứng chạy thật, bảng 3 lỗi `sample-agent.diff`, kết quả git & build vào `submission.md`.
  - **File dự kiến:** `submission.md`.
  - **Điều kiện hoàn thành:** Git sạch, không chứa `.env` hay artifact build, lịch sử commit rõ ràng.
