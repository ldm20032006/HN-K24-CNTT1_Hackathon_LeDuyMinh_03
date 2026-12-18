# Phản Biện Mã Agent (`sample-agent.diff`)

Tài liệu phân tích 3 lỗi nghiệp vụ trong `sample-agent.diff` (tuyệt đối không chỉnh sửa file `sample-agent.diff`).

---

## Lỗi 1: Xử lý ID không tồn tại khi Check-in

- **STT:** 1
- **Vị trí trong `sample-agent.diff`:** Dòng `279–283` (`backend/src/main/java/com/fitslot/service/BookingService.java`, method `checkInBooking(Long bookingId)`).
- **Đoạn code lỗi:**
```java
Booking booking = bookingRepository.findById(bookingId).orElse(null);
if (booking == null || booking.getStatus() != BookingStatus.BOOKED) {
  throw new ApiException(HttpStatus.CONFLICT, "Only BOOKED sessions can be checked in");
}
```
- **Vì sao sai:** Gộp chung trường hợp `booking == null` (tài nguyên không tồn tại) với `booking.getStatus() != BookingStatus.BOOKED` (vi phạm trạng thái) và ném cùng `HttpStatus.CONFLICT` (`409`). Theo quy tắc HTTP của hệ thống, không tìm thấy booking theo ID phải trả về `404 Not Found`.
- **Hậu quả:** API `POST /api/bookings/{id}/check-in` trả nhầm mã `409 Conflict` thay vì `404 Not Found` khi truyền ID không tồn tại; thông báo lỗi `"Only BOOKED sessions can be checked in"` gây hiểu nhầm cho client và người dùng.
- **Ví dụ:** Gọi `POST /api/bookings/9999/check-in` (ID `9999` không có trong bảng `bookings`) → trả về `409 Conflict` thay vì `404 Not Found`.
- **Cách sửa:** Tách riêng bước tìm booking bằng `findBooking(bookingId)` (ném `404` nếu không tồn tại), sau đó mới kiểm tra trạng thái `BOOKED` (`409`):
```java
Booking booking = findBooking(bookingId);
if (booking.getStatus() != BookingStatus.BOOKED) {
  throw new ApiException(HttpStatus.CONFLICT, "Only BOOKED sessions can be checked in");
}
```

---

## Lỗi 2: Kiểm tra trùng lịch HLV tính cả booking đã `CANCELLED`

- **STT:** 2
- **Vị trí trong `sample-agent.diff`:** Dòng `148` (`BookingRepository.java`) và dòng `317–319` (`BookingService.java`, method `rescheduleBooking`).
- **Đoạn code lỗi:**
```java
boolean trainerBusy = bookingRepository.findByTrainerIdAndSessionDate(trainer.getId(), newDate).stream()
    .filter(other -> !other.getId().equals(booking.getId()))
    .anyMatch(other -> timesOverlap(newStartTime, newEndTime, other.getStartTime(), other.getEndTime()));
```
- **Vì sao sai:** Gọi `findByTrainerIdAndSessionDate(...)` để lấy toàn bộ booking trong ngày của HLV mà không lọc theo trạng thái hoạt động (`ACTIVE_STATUSES = [BOOKED, CHECKED_IN]`). Theo đặc tả, buổi đã `CANCELLED` không còn giữ lịch của HLV.
- **Hậu quả:** Khi học viên đổi lịch sang khung giờ trước đó từng có một buổi đã bị hủy (`CANCELLED`), hệ thống vẫn báo trùng lịch `409 Conflict` và chặn không cho đặt/đổi vào khung giờ trống hợp lệ.
- **Ví dụ:** Trong dữ liệu mẫu `init.sql`:
  - Buổi `#12` của HLV `#2` (`Le Minh Chau`, 90 phút) ngày `2026-12-23` lúc `06:00` đang có trạng thái `CANCELLED`.
  - Buổi `#6` của HLV `#6` (`Dang Mai Linh`, 60 phút) ngày `2026-12-26` lúc `18:00` đang có trạng thái `CANCELLED`.
  - Nếu một buổi khác của HLV `#6` muốn đổi sang `2026-12-26` lúc `18:00`, mã lỗi sẽ chặn với `409` dù thực tế HLV `#6` đang rảnh.
- **Cách sửa:** Dùng `findByTrainerIdAndSessionDateAndStatusIn(trainer.getId(), newDate, ACTIVE_STATUSES)` (chỉ xét `BOOKED` và `CHECKED_IN`):
```java
boolean trainerBusy = bookingRepository
    .findByTrainerIdAndSessionDateAndStatusIn(trainer.getId(), newDate, ACTIVE_STATUSES).stream()
    .filter(other -> !other.getId().equals(booking.getId()))
    .anyMatch(other -> timesOverlap(newStartTime, newEndTime, other.getStartTime(), other.getEndTime()));
```

---

## Lỗi 3: Chia số nguyên trước khi làm tròn phí đổi lịch

- **STT:** 3
- **Vị trí trong `sample-agent.diff`:** Dòng `325` (`backend/src/main/java/com/fitslot/service/BookingService.java`, method `rescheduleBooking`).
- **Đoạn code lỗi:**
```java
int percent = reschedulePercent(newStartTime);
int fee = Math.round(booking.getPrice() * percent / 100 / 1000) * 1000;
```
- **Vì sao sai:** Toàn bộ toán hạng (`booking.getPrice()`, `percent`, `100`, `1000`) đều là kiểu `int`. Biểu thức `booking.getPrice() * percent / 100 / 1000` thực hiện **chia số nguyên** (cắt bỏ phần thập phân) trước khi truyền vào `Math.round(float)` — khiến `Math.round` nhận một số nguyên và không còn tác dụng làm tròn phần lẻ `>= 500` lên nghìn đồng.
- **Hậu quả:** Mọi mức phí có phần lẻ từ `500` đến `999` đồng đều bị làm tròn xuống sai quy tắc, gây thất thoát doanh thu và sai số liệu `reschedule_fee`, `reschedule_logs.fee` và báo cáo tháng.
- **Ví dụ:**
  - Buổi `#1` hoặc `#8` (HLV `#1` `Nguyen Thu Ha`, `price = 185000` VND) đổi sang `07:00` (`percent = 10%`):
    - Đúng: `185000 * 10% = 18500` → phần lẻ `500` làm tròn lên **`19000` VND**.
    - Mã lỗi: `185000 * 10 / 100 / 1000 = 18500 / 1000 = 18` (chia nguyên) → `18 * 1000 = 18000` VND (sai `1000` VND).
  - Tương tự với `185000` đổi sang `17:00` (`30% = 55500`): đúng là **`56000`**, mã lỗi ra **`55000`**.
- **Cách sửa:** Chuyển phép tính sang số thực (`double`) trước khi gọi `Math.round`:
```java
int fee = (int) (Math.round((booking.getPrice() * (percent / 100.0)) / 1000.0) * 1000L);
```
