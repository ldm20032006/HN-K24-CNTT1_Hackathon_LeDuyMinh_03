# Đặc Tả Nghiệp Vụ – FitSlot Booking Management System

## A. Tổng quan
- **Mục tiêu:** Xây dựng hệ thống quản lý đặt buổi tập với huấn luyện viên (HLV) tại phòng tập FitSlot, đảm bảo chính xác về lịch, trạng thái, phí đổi lịch, hoàn/phạt hủy buổi, xử lý vắng mặt và báo cáo doanh thu tháng.
- **Đối tượng sử dụng:** Nhân viên lễ tân / quản lý phòng tập vận hành đặt lịch, check-in, đổi lịch, hủy lịch, đánh dấu vắng mặt và xem báo cáo doanh thu.
- **Phạm vi hệ thống:** Quản lý danh sách HLV, danh sách booking, tạo booking, check-in, đổi lịch (lưu lịch sử), hủy buổi, đánh dấu vắng mặt, báo cáo doanh thu tháng.
- **Công nghệ:** Spring Boot 3 (Java 17), Spring Data JPA, MySQL 8, React 18 + Vite 5.

## B. Các chức năng hiện có
1. **Quản lý HLV (`GET /api/trainers`):** Trả về danh sách HLV sắp xếp theo `id ASC` gồm `id`, `name`, `category`, `sessionPrice`, `sessionMinutes`.
2. **Xem lịch (`GET /api/bookings`):** Trả về danh sách booking kèm thông tin HLV và `endTime`.
3. **Lọc lịch (`GET /api/bookings?status=...`):** Lọc theo `BookingStatus` (`BOOKED`, `CHECKED_IN`, `CANCELLED`). Giá trị sai trả `400`.
4. **Đặt lịch (`POST /api/bookings`):**
   - Kiểm tra `memberName` không rỗng, `trainerId` tồn tại (`404` nếu không thấy).
   - `sessionDate >= TODAY`, `startTime` đúng `HH:mm` (phút `00`/`30`), nằm trong `06:00` đến `22:00 - sessionMinutes`.
   - Kiểm tra trùng lịch với các buổi `BOOKED` hoặc `CHECKED_IN` của cùng HLV (`409` nếu trùng).
   - Lưu `price = trainer.sessionPrice`, `status = BOOKED`.

## C. Nghiệp vụ 4.1 – Sắp xếp, lọc loại lớp và Check-in
1. **Sắp xếp danh sách:**
   - Mặc định và khi lọc đều phải sắp xếp theo thứ tự: `sessionDate ASC`, `startTime ASC`, `id ASC`.
   - Sửa lỗi repository hiện tại (`findAllByOrderByStartTimeAscSessionDateAsc` → `findAllByOrderBySessionDateAscStartTimeAscIdAsc`).
2. **Lọc theo loại lớp (`GET /api/bookings?category=...`):**
   - Giá trị hợp lệ: `YOGA`, `BOXING`, `FITNESS`.
   - Không truyền `category`: không lọc theo loại lớp.
   - Truyền `category` không hợp lệ: trả `400` (`{ "error": "..." }`).
   - Hỗ trợ kết hợp đồng thời `status` và `category` (ví dụ `GET /api/bookings?status=BOOKED&category=YOGA`), giữ nguyên thứ tự sắp xếp.
3. **Check-in (`POST /api/bookings/{id}/check-in`):**
   - Điều kiện: Booking tồn tại (`404` nếu không thấy), `status == BOOKED` (`409` nếu `CHECKED_IN` hoặc `CANCELLED`), `sessionDate == TODAY` (`409` nếu khác ngày tập).
   - Kết quả: Cập nhật `status = CHECKED_IN`, lưu MySQL, trả về `{ "booking": ... }`.

## D. Nghiệp vụ 4.2 – Đổi lịch và Lịch sử đổi lịch
1. **API:**
   - `POST /api/bookings/{id}/reschedule` với body `{ "newDate": "YYYY-MM-DD", "newStartTime": "HH:mm" }`.
   - `GET /api/bookings/{id}` trả về `{ "booking": ..., "history": [...] }`.
2. **Điều kiện đổi lịch:**
   - Booking phải tồn tại (`404` nếu không thấy).
   - `status == BOOKED` (`409` nếu `CHECKED_IN` hoặc `CANCELLED`).
   - `booking.sessionDate > TODAY` (`409` nếu `sessionDate <= TODAY`).
   - `booking.rescheduleCount < 2` (`409` nếu đã đổi đủ 2 lần).
   - `newDate`: đúng `YYYY-MM-DD`, là ngày hợp lệ (`400`), `newDate > TODAY` (`400`), `newDate <= booking.sessionDate + 7 ngày` (`400`).
   - `newStartTime`: đúng `HH:mm`, phút `00` hoặc `30`, bắt đầu `>= 06:00`, kết thúc `<= 22:00` (`400`).
   - Không cho phép `newDate == booking.sessionDate && newStartTime == booking.startTime` (`400`).
3. **Kiểm tra trùng lịch:**
   - Chỉ xét các booking khác (`other.id != booking.id`) của cùng HLV vào `newDate` có `status` thuộc `{BOOKED, CHECKED_IN}` (không tính `CANCELLED`).
   - Công thức: `startA < endB && startB < endA`. Nếu trùng trả `409`.
4. **Tính phí đổi lịch:**
   - Tính trên `booking.price` theo `newStartTime`:
     - Trước `12:00`: `10%`
     - Từ `12:00` đến trước `17:00`: `20%`
     - Từ `17:00` trở đi: `30%`
   - Làm tròn đến nghìn đồng (`>= 500` lên, `< 500` xuống). Ví dụ `185000 * 10% = 18500 -> 19000`.
5. **Lưu lịch sử (`reschedule_logs`) & Transaction:**
   - Bảng `reschedule_logs`: `id`, `booking_id`, `old_date`, `old_start_time`, `new_date`, `new_start_time`, `fee`, `created_at`.
   - Trong cùng `@Transactional`: cập nhật `sessionDate`, `startTime`, `rescheduleCount + 1`, `rescheduleFee + fee` trên `bookings`, và insert 1 dòng vào `reschedule_logs` với `createdAt = TODAY`.
   - Response: `{ "booking": ..., "fee": <phí lần này>, "history": [...] }`.

## E. Nghiệp vụ 4.3 – Hủy buổi, Học viên vắng mặt và Báo cáo tháng
1. **API hủy buổi (`POST /api/bookings/{id}/cancel`):**
   - Body: `{ "cancelledBy": "MEMBER" | "GYM" }`. Thiếu hoặc sai giá trị trả `400`.
   - Booking không tồn tại: `404`. `status != BOOKED`: `409`.
2. **Hủy bởi `MEMBER`:**
   - `daysBefore = ChronoUnit.DAYS.between(TODAY, sessionDate)`.
   - `daysBefore >= 3`: phạt `0%`.
   - `1 <= daysBefore <= 2`: phạt `30%`.
   - `daysBefore <= 0` (đúng ngày tập hoặc quá ngày): phạt `50%`.
   - `cancelFee = roundToThousand(price * percentage)`, `refundAmount = price - cancelFee`.
   - `rescheduleFee` đã trả không được hoàn.
3. **Hủy bởi `GYM`:**
   - `cancelFee = 0`, `refundAmount = price + rescheduleFee` (hoàn toàn bộ giá buổi + phí đổi lịch đã trả).
4. **Cập nhật khi hủy:** `status = CANCELLED`, `cancelledBy`, `cancelledDate = TODAY`, `cancelFee`, `refundAmount`.
5. **Xử lý học viên vắng mặt (`POST /api/bookings/{id}/mark-no-show`):**
   - Điều kiện: Booking tồn tại (`404`), `status == BOOKED` (`409` nếu `CHECKED_IN`/`CANCELLED`), `sessionDate < TODAY` (`409` nếu `sessionDate >= TODAY`).
   - Kết quả: `status = CANCELLED`, `cancelledBy = MEMBER`, `cancelledDate = TODAY`, `cancelFee = price`, `refundAmount = 0`, giữ nguyên `rescheduleFee`.
6. **Báo cáo doanh thu tháng (`GET /api/reports/monthly?month=YYYY-MM`):**
   - Tham số `month` bắt buộc, đúng `YYYY-MM` (`400` nếu thiếu hoặc sai).
   - Nhóm theo đủ 3 loại `YOGA`, `BOXING`, `FITNESS` (kể cả khi giá trị bằng `0`).
   - Chỉ tính booking có `sessionDate` thuộc tháng `month` và `status` là `CHECKED_IN` hoặc `CANCELLED` (không tính `BOOKED`).
   - Mỗi loại trả về: `category`, `checkedInCount`, `cancelledCount`, `revenue`.
   - Công thức: `revenue = SUM(price + rescheduleFee - refundAmount)`.
   - Kèm `totalRevenue` (tổng doanh thu 3 loại) và `month`.

## F. Quy tắc nghiệp vụ chung
- `TODAY` đọc từ `FITSLOT_TODAY` (mặc định `2026-12-22`).
- Giờ mở cửa `06:00`, đóng cửa `22:00`. Thời lượng buổi tập lấy từ `trainer.sessionMinutes` (60 hoặc 90 phút).
- Quy tắc trùng giờ: nửa khoảng `[start, end)` — `startA < endB && startB < endA`.
- Quy tắc làm tròn: đến `1000` VND (`>= 500` lên, `< 500` xuống).
- Vòng đời trạng thái: `BOOKED` → `CHECKED_IN` hoặc `BOOKED` → `CANCELLED`. `CHECKED_IN` và `CANCELLED` là trạng thái cuối.

## G. Phạm vi không thực hiện
- Không làm đăng nhập/phân quyền, thanh toán trực tuyến, quản lý gói thành viên, tính lương HLV, gửi email thông báo, tích hợp bên thứ ba.

## H. Các trường hợp biên
| Nghiệp vụ | Đầu vào / Điều kiện | Kết quả mong đợi | HTTP |
|---|---|---|---|
| Lọc loại lớp | `category=SWIMMING` | `{ "error": "Invalid category filter" }` | 400 |
| Check-in | `id=9999` | `{ "error": "Booking not found" }` | 404 |
| Check-in | Buổi `BOOKED` nhưng `sessionDate != TODAY` | `{ "error": ... }` | 409 |
| Check-in | Buổi `CANCELLED` hoặc `CHECKED_IN` | `{ "error": ... }` | 409 |
| Đổi lịch | `newDate = 2026-02-30` hoặc `2026-12-22` | `{ "error": ... }` | 400 |
| Đổi lịch | `newDate > sessionDate + 7 ngày` | `{ "error": ... }` | 400 |
| Đổi lịch | `newStartTime = 21:30` cho HLV 60 phút | Kết thúc 22:30 > 22:00 | 400 |
| Đổi lịch | Đổi lần thứ 3 (`rescheduleCount == 2`) | `{ "error": ... }` | 409 |
| Đổi lịch | Trùng HLV `BOOKED`/`CHECKED_IN` | `{ "error": ... }` | 409 |
| Đổi lịch | Nối tiếp `09:00–10:30` và `10:30–11:30` | Thành công, không trùng | 200 |
| Hủy buổi | `cancelledBy` thiếu hoặc `"TRAINER"` | `{ "error": ... }` | 400 |
| Hủy buổi | Hủy buổi `CHECKED_IN` hoặc `CANCELLED` | `{ "error": ... }` | 409 |
| Báo cáo | Thiếu `month` hoặc `month=2026-13` | `{ "error": ... }` | 400 |
| Báo cáo | Tháng không có dữ liệu (vd `2025-01`) | Trả đủ 3 loại với số liệu `0` | 200 |

## I. Quyết định nghiệp vụ học viên vắng mặt (No-show)
- **Câu hỏi:** Điều gì xảy ra khi một buổi tập đã qua ngày tập nhưng vẫn ở trạng thái `BOOKED` và chưa check-in?
- **Quyết định:**
  - Xem đây là trường hợp học viên vắng mặt.
  - Phạt `100%` giá buổi (`cancelFee = price`), tiền hoàn `refundAmount = 0`.
  - Chuyển trạng thái sang `CANCELLED`, `cancelledBy = MEMBER`, `cancelledDate = TODAY`.
  - Phí đổi lịch đã trả (`rescheduleFee`) được giữ nguyên.
  - Xử lý thông qua API riêng `POST /api/bookings/{id}/mark-no-show`.
  - Chỉ cho phép khi `sessionDate < TODAY` và `status == BOOKED`. Không cho phép xử lý lại buổi đã `CANCELLED` hoặc `CHECKED_IN` (trả `409`).
- **Lý do:** Xác định trách nhiệm rõ ràng, tránh để các buổi quá hạn tồn tại vô thời hạn ở trạng thái `BOOKED` và phù hợp với cấu trúc thống kê hiện có.
- **Ca kiểm chứng mẫu:**
  - Với `TODAY = 2026-12-22`, buổi `#14` có `sessionDate = 2026-12-19`, `price = 250000`, `status = BOOKED`.
  - Gọi `POST /api/bookings/14/mark-no-show` → `200 OK`: `status = CANCELLED`, `cancelFee = 250000`, `refundAmount = 0`, `cancelledBy = MEMBER`, `cancelledDate = 2026-12-22`.
  - Gọi lại `POST /api/bookings/14/mark-no-show` lần nữa → `409 Conflict`.
