# FitSlot Booking Management System

Hệ thống quản lý đặt buổi tập cá nhân với huấn luyện viên (HLV) tại phòng tập FitSlot, hỗ trợ đặt lịch, lọc theo trạng thái và loại lớp, check-in, đổi lịch có tính phí và lưu lịch sử, huỷ buổi (học viên / phòng tập / vắng mặt) và báo cáo doanh thu tháng.

## Công nghệ sử dụng
- **Backend:** Java 17, Spring Boot 3.3.5, Spring Data JPA / Hibernate, Gradle Wrapper (`http://localhost:8080`)
- **Database:** MySQL 8 (`fitslot_db`)
- **Frontend:** React 18, Vite 5, JavaScript, CSS (`http://localhost:5173`)

## Cấu trúc chính
- `docs/PROJECT_RULES.md`: Quy ước kỹ thuật, xử lý lỗi, ngày nghiệp vụ (`FITSLOT_TODAY=2026-12-22`), làm tròn VND và bảo mật.
- `docs/SPECIFICATION.md`: Đặc tả đầy đủ nghiệp vụ 4.1, 4.2, 4.3 và quyết định xử lý học viên vắng mặt (Mục I).
- `docs/IMPLEMENTATION_PLAN.md`: Kế hoạch triển khai theo từng phase.
- `docs/AGENT_CODE_REVIEW.md`: Phân tích 3 lỗi nghiệp vụ trong `sample-agent.diff`.
- `submission.md`: Phiếu nộp bài kèm bằng chứng kiểm thử thực tế.
- `fitslot-booking/`: Mã nguồn `database/init.sql`, `backend/` và `frontend/`.

## Hướng dẫn chạy dự án

### 1. Khởi tạo Database
Chạy file `fitslot-booking/database/init.sql` trên MySQL 8 để tạo database `fitslot_db` và dữ liệu mẫu.

### 2. Cấu hình môi trường
Sao chép `fitslot-booking/.env.example` thành `fitslot-booking/.env` và cập nhật `DB_PASSWORD` theo MySQL local (giữ nguyên `FITSLOT_TODAY=2026-12-22`).

### 3. Chạy Backend (cổng `8080`)
```bash
cd fitslot-booking/backend
./gradlew bootRun    # Trên Windows dùng: .\gradlew.bat bootRun
```

### 4. Chạy Frontend (cổng `5173`)
```bash
cd fitslot-booking/frontend
npm install
npm run dev
```
Truy cập `http://localhost:5173` để sử dụng ứng dụng.
