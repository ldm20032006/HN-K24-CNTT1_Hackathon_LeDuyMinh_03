# Quy Ước Dự Án – FitSlot Booking Management System

## 1. Tổng quan dự án
- **Tên hệ thống:** FitSlot Booking Management System.
- **Mục tiêu:** Quản lý đặt buổi tập cá nhân với huấn luyện viên (HLV), hỗ trợ check-in, đổi lịch có tính phí và lưu lịch sử, hủy buổi (học viên / phòng tập / vắng mặt), và báo cáo doanh thu theo tháng.
- **Phạm vi:** Hệ thống nội bộ chạy local (`localhost:8080` cho Backend, `localhost:5173` cho Frontend, MySQL `fitslot_db`).

## 2. Công nghệ sử dụng
- **Backend:** Java 17 (Gradle toolchain), Spring Boot 3.3.5, Spring Web, Spring Data JPA / Hibernate, MySQL Connector/J, Gradle Wrapper (`./gradlew`).
- **Database:** MySQL 8 (`fitslot_db`, charset `utf8mb4`, collation `utf8mb4_unicode_ci`).
- **Frontend:** React 18.3.1, Vite 5.4.10, JavaScript (ES Modules), CSS thuần.

## 3. Cấu trúc thư mục
```text
starter-kit/
├── docs/
│   ├── PROJECT_RULES.md
│   ├── SPECIFICATION.md
│   └── IMPLEMENTATION_PLAN.md
├── submission.md
├── sample-agent.diff          # Không được chỉnh sửa
└── fitslot-booking/
    ├── .env                   # Không commit lên Git
    ├── .env.example
    ├── .gitignore
    ├── database/
    │   └── init.sql
    ├── backend/
    │   ├── build.gradle
    │   ├── gradlew / gradlew.bat
    │   └── src/main/java/com/fitslot/
    │       ├── config/
    │       ├── controller/
    │       ├── dto/
    │       ├── exception/
    │       ├── model/
    │       ├── repository/
    │       └── service/
    └── frontend/
        ├── package.json
        └── src/
            ├── api/
            ├── App.jsx
            ├── main.jsx
            └── styles.css
```

## 4. Quy tắc kiến trúc Backend
- **Controller (`com.fitslot.controller`):** Chỉ nhận HTTP request, trích xuất tham số/body, gọi Service và trả về `ResponseEntity` hoặc `Map`. Tuyệt đối không chứa logic nghiệp vụ, không tính tiền, không gọi Repository trực tiếp.
- **Service (`com.fitslot.service`):** Chứa toàn bộ logic nghiệp vụ, kiểm tra ràng buộc dữ liệu, tính phí, kiểm tra trùng lịch. Các thao tác cập nhật nhiều bảng (ví dụ `reschedule` cập nhật `bookings` và ghi `reschedule_logs`) bắt buộc gắn `@Transactional`.
- **Repository (`com.fitslot.repository`):** Kế thừa `JpaRepository`, dùng derived query methods hoặc JPQL rõ ràng, không hardcode ID hoặc dữ liệu mẫu.
- **Model (`com.fitslot.model`):** Entity ánh xạ 1-1 với bảng MySQL, đặt tên tiếng Anh chuẩn (`Booking`, `Trainer`, `RescheduleLog`).
- **DTO (`com.fitslot.dto`):** Tách biệt request/response DTO khỏi Entity khi cần (`CreateBookingRequest`, `RescheduleBookingRequest`, `CancelBookingRequest`, `MonthlyReportCategoryDto`, `ApiErrorResponse`).

## 5. Quy tắc Frontend
- Giữ nguyên React 18 + Vite 5, không cài thêm UI framework nặng.
- Toàn bộ giao tiếp API đi qua `src/api/bookingsApi.js`, dùng `parseResponse` thống nhất để ném `Error(data.error)`.
- **Không tính phí hoặc quyết định trạng thái nghiệp vụ ở React:** Frontend chỉ hiển thị dữ liệu từ Backend trả về, kiểm tra định dạng cơ bản trên form, và dùng modal xác nhận cho thao tác quan trọng (đổi lịch, hủy buổi, đánh dấu vắng mặt).
- Sau mỗi thao tác thành công, tải lại dữ liệu qua API (`refreshList`, hoặc tải lại báo cáo nếu đang mở) — không reload toàn trang (`window.location.reload()`).
- Chỉ hiển thị nút thao tác phù hợp với trạng thái `BOOKED` (ẩn Check-in / Đổi lịch / Hủy / Vắng mặt trên `CHECKED_IN` và `CANCELLED`).

## 6. Quy tắc thiết kế Database
- Tên bảng, tên cột dùng `snake_case` tiếng Anh (`reschedule_logs`, `booking_id`, `old_date`, `old_start_time`, `new_date`, `new_start_time`, `fee`, `created_at`).
- Khóa chính `BIGINT AUTO_INCREMENT`, khóa ngoại có ràng buộc `FOREIGN KEY` (`fk_reschedule_logs_booking`).
- Giá tiền và phí lưu bằng kiểu `INT` (đơn vị VND, số nguyên).
- Hibernate `spring.jpa.hibernate.ddl-auto=update` giữ nguyên cấu trúc bảng và đồng bộ bảng mới `reschedule_logs`; đồng thời cập nhật `database/init.sql` có `CREATE TABLE reschedule_logs` để khi reset DB vẫn có bảng chuẩn.

## 7. Quy tắc xử lý lỗi HTTP
- Mọi lỗi API trả về JSON thống nhất: `{ "error": "<thông báo rõ ràng>" }` thông qua `ApiException` và `GlobalExceptionHandler`.
- **HTTP 400 (Bad Request):** Thiếu trường bắt buộc, sai định dạng ngày (`YYYY-MM-DD`), ngày không có thật (vd `2026-02-30`), sai định dạng giờ (`HH:mm`), phút khác `00`/`30`, ngoài khung giờ `06:00`–`22:00`, `newDate <= TODAY`, `newDate > sessionDate + 7 ngày`, đổi sang đúng ngày giờ hiện tại, `status`/`category`/`cancelledBy`/`month` không hợp lệ hoặc thiếu.
- **HTTP 404 (Not Found):** `bookingId` hoặc `trainerId` không tồn tại trong DB.
- **HTTP 409 (Conflict):** Vi phạm trạng thái hoặc quy tắc nghiệp vụ: check-in buổi khác `BOOKED` hoặc khác `TODAY`; đổi lịch buổi khác `BOOKED` hoặc `sessionDate <= TODAY` hoặc đã đổi đủ 2 lần hoặc trùng lịch HLV; hủy buổi khác `BOOKED`; đánh dấu vắng mặt buổi khác `BOOKED` hoặc `sessionDate >= TODAY`.

## 8. Quy tắc validation
- Ngày: regex `^\d{4}-\d{2}-\d{2}$` kết hợp `LocalDate.parse` (strict calendar date).
- Giờ: regex `^\d{2}:\d{2}$` kết hợp `LocalTime.parse`, `minute == 0 || minute == 30`, `startTime >= 06:00` và `startTime + sessionMinutes <= 22:00`.
- Tháng báo cáo: regex `^\d{4}-\d{2}$` kết hợp `YearMonth.parse`.
- Không chấp nhận chuỗi rỗng/khoảng trắng cho các trường bắt buộc (`memberName`, `cancelledBy`, `month`).

## 9. Quy tắc xử lý ngày và giờ
- **Tuyệt đối không dùng `LocalDate.now()` hay ngày hệ thống thực tế.**
- Ngày nghiệp vụ `TODAY` đọc từ biến môi trường `FITSLOT_TODAY` (inject qua `${fitslot.today:2026-12-22}`), mặc định `2026-12-22`.
- Giờ kết thúc buổi tập được tính động: `endTime = startTime.plusMinutes(trainer.getSessionMinutes())`.
- Công thức kiểm tra trùng lịch: `overlap = startA.isBefore(endB) && startB.isBefore(endA)`. Hai buổi nối tiếp nhau (ví dụ `09:00–10:30` và `10:30–11:30`) **không** trùng.
- Chỉ các booking có trạng thái `BOOKED` hoặc `CHECKED_IN` giữ lịch HLV; `CANCELLED` không giữ lịch.

## 10. Quy tắc tính toán tiền VND
- Đơn vị tiền tệ: VND (số nguyên `int`).
- Làm tròn đến nghìn đồng gần nhất theo quy tắc: phần lẻ `>= 500` làm tròn lên, `< 500` làm tròn xuống.
- Công thức bắt buộc dùng số thực hoặc số học nguyên chính xác **trước** khi làm tròn:
  `roundToThousand(amount) = (int) Math.round(amount / 1000.0) * 1000`, với `amount = price * percentage / 100.0` (hoặc `Math.round(price * percentage / 100000.0) * 1000`).
- **Cấm** chia số nguyên `price * percent / 100 / 1000` trước khi làm tròn.

## 11. Quy tắc bảo mật
- Không in mật khẩu DB hoặc nội dung `.env` ra terminal, log hoặc báo cáo.
- Không commit `.env`, `build/`, `.gradle/`, `node_modules/`, `dist/` lên Git.
- Không hardcode thông tin đăng nhập DB trong source code Java/JS.

## 12. Quy trình kiểm thử
- Mọi thay đổi nghiệp vụ phải được kiểm chứng bằng cách chạy thật Backend (Gradle Wrapper) kết nối MySQL 8 và thực hiện HTTP request thật (cả ca thành công lẫn ca lỗi 400/404/409).
- Frontend phải kiểm chứng `npm run build` thành công không lỗi và kiểm tra luồng tích hợp trên trình duyệt / API thật, không có lỗi Console.

## 13. Quy tắc Git
- Commit chia nhỏ theo từng giai đoạn hợp lý, message rõ ràng (`docs:`, `feat:`, `fix:`, `test:`).
- Không commit file rác, file build hoặc `.env`.

## 14. Phạm vi Agent không được tự ý thay đổi
- **Không sửa `sample-agent.diff`** dưới bất kỳ hình thức nào.
- **Không sửa giá trị `FITSLOT_TODAY=2026-12-22`** trong `.env`, `.env.example`, hay `application.properties`.
- **Không thay đổi cấu trúc bảng `trainers` và các cột hiện có của `bookings`**, không xóa/reset dữ liệu mẫu trái quy định.
- **Không tự ý mở rộng** thêm đăng nhập, phân quyền, thanh toán online, gói hội viên, lương HLV, email hay tích hợp bên thứ ba.
