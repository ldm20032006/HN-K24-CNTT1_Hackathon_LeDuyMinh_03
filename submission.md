# PHIẾU NỘP BÀI – HACKATHON 01

- **Mã đề:** 03
- **Họ và tên: Lê Duy Minh**
- **Lớp:CNTT1**
- **Link repository GitHub:https://github.com/ldm20032006/HN-K24-CNTT1_Hackathon_LeDuyMinh_03.git**
- **Hệ điều hành:** Windows
- **Phiên bản Java, Node.js:** Java 17 (JDK 17.0.12), Node.js v22.18.0, npm 10.9.3

---

## 1. Tài liệu chuẩn bị trước khi giao việc cho agent (mục 4.5)

Ghi đường dẫn các tệp quy ước dự án, đặc tả và kế hoạch trong repository (giảng viên chấm trực tiếp trên các tệp này). Ghi rõ tệp và mục chứa quyết định của bạn về trường hợp học viên vắng mặt (mục 4.3):

```text
- Quy ước dự án: docs/PROJECT_RULES.md
- Đặc tả nghiệp vụ: docs/SPECIFICATION.md
- Kế hoạch triển khai: docs/IMPLEMENTATION_PLAN.md
- Quyết định nghiệp vụ học viên vắng mặt (No-show): docs/SPECIFICATION.md – Mục I ("Quyết định nghiệp vụ học viên vắng mặt (No-show)")
```

---

## 2. Bằng chứng chạy thật – mục 4.1 (Thứ tự danh sách, lọc theo loại lớp, check-in)

Ghi đầu vào và kết quả chạy thật: ca thành công và ca lỗi (VD: thứ tự danh sách sau khi sửa, lọc loại lớp, loại sai, check-in đúng ngày, check-in khác ngày, check-in buổi không tồn tại).

```shell
GET http://localhost:8080/api/health
GET http://localhost:8080/api/bookings
GET http://localhost:8080/api/bookings?category=YOGA
GET http://localhost:8080/api/bookings?status=BOOKED&category=YOGA
GET http://localhost:8080/api/bookings?category=SWIMMING
POST http://localhost:8080/api/bookings/1/check-in
POST http://localhost:8080/api/bookings/2/check-in
POST http://localhost:8080/api/bookings/6/check-in
POST http://localhost:8080/api/bookings/9999/check-in
```

```text
[PASS] Health check -> 200 | {"today":"2026-12-22","ok":true}
[PASS] List bookings sorted (sessionDate ASC, startTime ASC, id ASC) -> 200 | first=#18 (2026-11-12 08:00), last=#21 (2026-12-30)
[PASS] Filter category=YOGA -> 200 | count=7
[PASS] Filter status=BOOKED&category=YOGA -> 200 | count=4
[PASS] Filter category=SWIMMING -> 400 | {"error":"Invalid category filter"}
[PASS] Check-in #1 (2026-12-22, BOOKED) -> 200 | status=CHECKED_IN
[PASS] Check-in #2 (2026-12-24, khác ngày) -> 409 | {"error":"Check-in is only allowed on the session date"}
[PASS] Check-in #6 (CANCELLED) -> 409 | {"error":"Only BOOKED sessions can be checked in"}
[PASS] Check-in #9999 (không tồn tại) -> 404 | {"error":"Booking not found"}
```

---

## 3. Bằng chứng chạy thật – mục 4.2 (Đổi lịch và lịch sử)

Ghi các ca: đổi sang từng khung giờ (có ca làm tròn phí), trùng giờ HLV, buổi nối tiếp đúng giờ kết thúc, đổi lần 3, ngày hoặc giờ mới sai, buổi hôm nay, xem lịch sử.

```shell
POST /api/bookings (Trainer #1, 185000 VND, 2026-12-25 10:00) -> id=23
POST /api/bookings/23/reschedule {"newDate":"2026-12-26","newStartTime":"07:00"}
POST /api/bookings/23/reschedule {"newDate":"2026-12-27","newStartTime":"12:00"}
POST /api/bookings/23/reschedule {"newDate":"2026-12-28","newStartTime":"08:00"}
GET  /api/bookings/23
POST /api/bookings (Trainer #1, 185000 VND, 2026-12-28 10:00) -> id=24
POST /api/bookings/24/reschedule {"newDate":"2026-12-29","newStartTime":"16:30"}
POST /api/bookings/24/reschedule {"newDate":"2026-12-29","newStartTime":"17:00"}
POST /api/bookings (Trainer #4, 90 phút, 2026-12-28 09:00) -> id=25
POST /api/bookings (Trainer #4, 90 phút, 2026-12-28 15:00) -> id=26
POST /api/bookings/26/reschedule {"newDate":"2026-12-28","newStartTime":"10:00"}
POST /api/bookings/26/reschedule {"newDate":"2026-12-28","newStartTime":"10:30"}
POST /api/bookings/25/reschedule (các ca lỗi: 2026-02-30, 2026-12-22, 2027-01-05, 09:15, 21:00)
POST /api/bookings/3/reschedule {"newDate":"2026-12-25","newStartTime":"09:00"}
```

```text
[PASS] Đổi #23 sang 07:00 (10% * 185000 = 18500 -> làm tròn 19000) -> 200 | fee=19000, rescheduleCount=1
[PASS] Đổi #23 sang 12:00 (20% * 185000 = 37000, lần 2) -> 200 | fee=37000, rescheduleFee=56000, rescheduleCount=2
[PASS] Đổi #23 lần 3 -> 409 | {"error":"Maximum reschedule limit (2) reached"}
[PASS] GET /api/bookings/23 (lịch sử lưu MySQL) -> 200 | historyCount=2
[PASS] Đổi #24 sang 16:30 (20%) -> 200 | fee=37000
[PASS] Đổi #24 sang 17:00 (30% * 185000 = 55500 -> làm tròn 56000) -> 200 | fee=56000
[PASS] Đổi #26 sang 10:00 (trùng #25 09:00-10:30) -> 409 | {"error":"The trainer already has a session at the new time"}
[PASS] Đổi #26 sang 10:30 (nối tiếp ngay sau 09:00-10:30) -> 200 | startTime=10:30
[PASS] Ngày không có thật 2026-02-30 -> 400 | {"error":"newDate is not a valid calendar date"}
[PASS] newDate <= TODAY (2026-12-22) -> 400 | {"error":"newDate must be after today"}
[PASS] newDate > +7 ngày (2027-01-05) -> 400 | {"error":"newDate is at most 7 days after the current session date"}
[PASS] Phút khác 00/30 (09:15) -> 400 | {"error":"newStartTime must start on the hour or half hour"}
[PASS] Kết thúc sau 22:00 (HLV 90p lúc 21:00) -> 400 | {"error":"The session must start at 06:00 or later and end by 22:00"}
[PASS] Buổi hôm nay #3 (2026-12-22) -> 409 | {"error":"Reschedule at least 1 day before the session"}
```

---

## 4. Bằng chứng chạy thật – mục 4.3 (Huỷ buổi và báo cáo)

Ghi các ca: MEMBER huỷ báo trước 1–2 ngày, huỷ đúng ngày tập, báo trước từ 3 ngày, GYM huỷ buổi đã đổi lịch, bên huỷ sai, huỷ buổi đã check-in, học viên vắng mặt (theo quyết định của bạn), báo cáo một tháng, báo cáo sai tham số.

```shell
POST /api/bookings/{id}/cancel {"cancelledBy":"MEMBER"} (trước 3 ngày, 2 ngày, 1 ngày, đúng ngày)
POST /api/bookings/{id}/cancel {"cancelledBy":"GYM"} (buổi đã đổi lịch phí 19000)
POST /api/bookings/2/cancel {"cancelledBy":"TRAINER"}
POST /api/bookings/11/cancel {"cancelledBy":"MEMBER"}
POST /api/bookings/14/mark-no-show
POST /api/bookings/14/mark-no-show
GET  /api/reports/monthly?month=2026-11
GET  /api/reports/monthly?month=2025-01
GET  /api/reports/monthly?month=2026-13
GET  /api/reports/monthly
```

```text
[PASS] MEMBER huỷ trước >=3 ngày (185000, 0%) -> 200 | cancelFee=0, refundAmount=185000
[PASS] MEMBER huỷ trước 2 ngày (185000, 30%=55500->56000) -> 200 | cancelFee=56000, refundAmount=129000
[PASS] MEMBER huỷ trước 1 ngày (185000, 30%) -> 200 | cancelFee=56000, refundAmount=129000
[PASS] MEMBER huỷ đúng ngày (185000, 50%=92500->93000) -> 200 | cancelFee=93000, refundAmount=92000
[PASS] GYM huỷ buổi đã đổi lịch (185000 + 19000) -> 200 | cancelFee=0, refundAmount=204000
[PASS] Bên huỷ sai ("TRAINER") -> 400 | {"error":"cancelledBy must be MEMBER or GYM"}
[PASS] Huỷ buổi CHECKED_IN #11 -> 409 | {"error":"Only BOOKED sessions can be cancelled"}
[PASS] Xác nhận vắng mặt #14 -> 200 | status=CANCELLED, cancelFee=250000, refundAmount=0, cancelledBy=MEMBER, cancelledDate=2026-12-22
[PASS] Xác nhận vắng mặt #14 lần 2 -> 409 | {"error":"Only BOOKED sessions can be marked as no-show"}
[PASS] Báo cáo tháng 2026-11 -> 200 | {"month":"2026-11","totalRevenue":520000,"categories":[{"category":"YOGA","checkedInCount":1,"cancelledCount":0,"revenue":150000},{"category":"BOXING","checkedInCount":1,"cancelledCount":0,"revenue":220000},{"category":"FITNESS","checkedInCount":0,"cancelledCount":1,"revenue":150000}]}
[PASS] Báo cáo tháng trống 2025-01 -> 200 | đủ 3 loại YOGA/BOXING/FITNESS với số liệu 0, totalRevenue=0
[PASS] Báo cáo tháng sai (2026-13) -> 400 | {"error":"month is not a valid calendar month"}
[PASS] Báo cáo thiếu tham số month -> 400 | {"error":"month must be a valid YYYY-MM value"}
```

---

## 5. Phản biện mã agent – mục 4.4 (`sample-agent.diff`)

Chi tiết phân tích xem thêm tại [`docs/AGENT_CODE_REVIEW.md`](docs/AGENT_CODE_REVIEW.md).

| STT | Đoạn mã lỗi | Hậu quả khi chạy thật (ví dụ bằng dữ liệu mẫu) | Cách sửa đúng |
|---|---|---|---|
| 1 | `sample-agent.diff` dòng 279–283 (`BookingService.checkInBooking`): `Booking booking = bookingRepository.findById(bookingId).orElse(null); if (booking == null \|\| booking.getStatus() != BookingStatus.BOOKED) { throw new ApiException(HttpStatus.CONFLICT, ...); }` | Khi gọi `POST /api/bookings/9999/check-in` (ID không tồn tại), API trả nhầm **HTTP 409 Conflict** thay vì **HTTP 404 Not Found** theo đúng quy tắc lỗi. | Dùng `findBooking(bookingId)` (ném `404` khi không tìm thấy) trước khi kiểm tra trạng thái `BOOKED` (`409`). |
| 2 | `sample-agent.diff` dòng 148 & 317–319 (`BookingService.rescheduleBooking`): dùng `bookingRepository.findByTrainerIdAndSessionDate(trainer.getId(), newDate)` để kiểm tra trùng lịch HLV mà không lọc theo `ACTIVE_STATUSES`. | Tính cả các buổi đã `CANCELLED` là đang giữ lịch HLV. Ví dụ HLV #6 có buổi #6 (`2026-12-26 18:00`) đã `CANCELLED` — nếu đổi buổi khác sang giờ này sẽ bị báo trùng lịch `409` sai nghiệp vụ. | Dùng `findByTrainerIdAndSessionDateAndStatusIn(trainer.getId(), newDate, ACTIVE_STATUSES)` (chỉ xét `BOOKED` và `CHECKED_IN`), loại trừ chính `booking.getId()`. |
| 3 | `sample-agent.diff` dòng 325 (`BookingService.rescheduleBooking`): `int fee = Math.round(booking.getPrice() * percent / 100 / 1000) * 1000;` | Phép chia số nguyên (`/ 100 / 1000`) cắt bỏ phần lẻ trước khi `Math.round` nhận giá trị. Ví dụ buổi Yoga HLV #1 giá `185000` VND đổi sang `07:00` (`10%`): `18500 / 1000 = 18` → ra **`18000` VND** thay vì **`19000` VND** (sai làm tròn `>= 500` lên nghìn). | Dùng số thực trước khi làm tròn: `(int) (Math.round((booking.getPrice() * (percent / 100.0)) / 1000.0) * 1000L)`. |

---

## 6. Git, phạm vi sửa và build (mục 4.5)

Dán kết quả `git log --oneline`, `git diff --stat <commit đầu> HEAD`, `git status` và `npm run build` (trong `frontend/`). Ghi 1–2 câu nhận xét: có tệp nào bị sửa ngoài phạm vi không.

```text
$ git log --oneline
77f8e25 docs: add AGENT_CODE_REVIEW.md and update sample-agent.diff line refs in submission.md
3305708 docs: complete submission.md with real test evidence and sample-agent.diff analysis
8cde7b1 feat: complete FitSlot React UI with filters, modals, and monthly report
b6e4bc1 feat: implement 4.1, 4.2, and 4.3 backend APIs with reschedule_logs
833cfad docs: add PROJECT_RULES, SPECIFICATION, and IMPLEMENTATION_PLAN
ab6aba9 chore: initial starter-kit baseline

$ git diff --stat ab6aba9 HEAD
 docs/AGENT_CODE_REVIEW.md                          |  76 ++
 docs/IMPLEMENTATION_PLAN.md                        |  87 +++
 docs/PROJECT_RULES.md                              | 111 +++
 docs/SPECIFICATION.md                              | 124 ++++
 .../com/fitslot/controller/BookingController.java  |  40 +-
 .../com/fitslot/controller/ReportController.java   |  23 +
 .../java/com/fitslot/dto/CancelBookingRequest.java |  13 +
 .../com/fitslot/dto/MonthlyReportCategoryDto.java  |  34 +
 .../com/fitslot/dto/RescheduleBookingRequest.java  |  22 +
 .../main/java/com/fitslot/model/RescheduleLog.java | 101 +++
 .../com/fitslot/repository/BookingRepository.java  |   4 +-
 .../repository/RescheduleLogRepository.java        |   9 +
 .../java/com/fitslot/service/BookingService.java   | 275 +++++++-
 fitslot-booking/database/init.sql                  |  12 +
 fitslot-booking/frontend/src/App.jsx               | 768 +++++++++++++++++++--
 fitslot-booking/frontend/src/api/bookingsApi.js    |  49 +-
 fitslot-booking/frontend/src/styles.css            | 337 ++++++++-
 submission.md                                      | 133 +++-
 18 files changed, 2102 insertions(+), 116 deletions(-)

$ git status
On branch master
nothing to commit, working tree clean

$ npm run build (trong fitslot-booking/frontend/)
vite v5.4.21 building for production...
✓ 32 modules transformed.
dist/index.html                   0.41 kB │ gzip:  0.28 kB
dist/assets/index-DULEldbF.css    3.95 kB │ gzip:  1.44 kB
dist/assets/index-BQ1o5hCD.js   159.10 kB │ gzip: 50.25 kB
✓ built in 667ms

Nhận xét phạm vi sửa: Không có tệp nào bị sửa ngoài phạm vi. Tệp `sample-agent.diff`, `.env`, `.env.example`, `application.properties` (giữ nguyên `FITSLOT_TODAY=2026-12-22`) đều không bị chỉnh sửa; `.env`, `build/`, `.gradle/`, `node_modules/`, `dist/` đều được `.gitignore` loại trừ khỏi Git.
```
