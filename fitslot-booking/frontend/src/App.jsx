import { useEffect, useState } from "react";
import {
  cancelBooking,
  checkInBooking,
  createBooking,
  fetchBookingDetail,
  fetchBookings,
  fetchHealth,
  fetchMonthlyReport,
  fetchTrainers,
  markNoShowBooking,
  rescheduleBooking,
} from "./api/bookingsApi";

const INITIAL_FORM = {
  trainerId: "1",
  memberName: "",
  sessionDate: "2026-12-24",
  startTime: "09:00",
};

const STATUS_LABELS = {
  BOOKED: "Đã đặt",
  CHECKED_IN: "Đã đến tập",
  CANCELLED: "Đã huỷ",
};

const CATEGORY_LABELS = {
  YOGA: "Yoga",
  BOXING: "Boxing",
  FITNESS: "Thể hình",
};

const CANCELLED_BY_LABELS = {
  MEMBER: "Học viên",
  GYM: "Phòng tập",
};

const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")} VND`;

export default function App() {
  const [today, setToday] = useState("...");
  const [trainers, setTrainers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [filters, setFilters] = useState({ status: "", category: "" });
  const [banner, setBanner] = useState(null);
  const [loadingList, setLoadingList] = useState(false);

  // Modals state
  const [rescheduleModal, setRescheduleModal] = useState(null);
  const [historyModal, setHistoryModal] = useState(null);
  const [cancelModal, setCancelModal] = useState(null);
  const [noShowModal, setNoShowModal] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Monthly report state
  const [reportMonth, setReportMonth] = useState("2026-12");
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");

  async function refreshList(nextFilters = filters) {
    setLoadingList(true);
    try {
      const [healthData, bookingsData] = await Promise.all([
        fetchHealth(),
        fetchBookings(nextFilters),
      ]);
      setToday(healthData.today);
      setBookings(bookingsData.bookings);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setLoadingList(false);
    }
  }

  async function loadReport(targetMonth = reportMonth) {
    setReportLoading(true);
    setReportError("");
    try {
      const data = await fetchMonthlyReport(targetMonth);
      setReportData(data);
    } catch (err) {
      setReportData(null);
      setReportError(err.message);
    } finally {
      setReportLoading(false);
    }
  }

  useEffect(() => {
    refreshList();
    loadReport("2026-12");
    fetchTrainers()
      .then((data) => {
        setTrainers(data.trainers);
        if (data.trainers.length > 0) {
          setForm((prev) => ({ ...prev, trainerId: String(data.trainers[0].id) }));
        }
      })
      .catch((err) => setBanner({ type: "err", text: err.message }));
  }, []);

  async function refreshAll() {
    await refreshList();
    if (reportMonth) {
      await loadReport(reportMonth);
    }
  }

  async function handleCreate(event) {
    event.preventDefault();
    if (!form.memberName.trim()) {
      setBanner({ type: "err", text: "Vui lòng nhập tên học viên." });
      return;
    }
    if (!form.sessionDate || !form.startTime) {
      setBanner({ type: "err", text: "Vui lòng chọn ngày và giờ bắt đầu." });
      return;
    }
    setSubmitting(true);
    try {
      const data = await createBooking({
        ...form,
        memberName: form.memberName.trim(),
        trainerId: Number(form.trainerId),
      });
      setBanner({ type: "ok", text: `Đã đặt buổi #${data.booking.id} thành công.` });
      setForm((prev) => ({ ...INITIAL_FORM, trainerId: prev.trainerId }));
      await refreshAll();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  function changeFilter(field, value) {
    const next = { ...filters, [field]: value };
    setFilters(next);
    refreshList(next);
  }

  async function handleCheckIn(booking) {
    setSubmitting(true);
    try {
      const data = await checkInBooking(booking.id);
      setBanner({
        type: "ok",
        text: `Check-in thành công buổi #${data.booking.id} (${data.booking.memberName}).`,
      });
      await refreshAll();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  function openReschedule(booking) {
    setRescheduleModal({
      booking,
      newDate: booking.sessionDate,
      newStartTime: booking.startTime,
      error: "",
    });
  }

  async function submitReschedule(event) {
    event.preventDefault();
    if (!rescheduleModal) return;
    setSubmitting(true);
    setRescheduleModal((prev) => ({ ...prev, error: "" }));
    try {
      const data = await rescheduleBooking(rescheduleModal.booking.id, {
        newDate: rescheduleModal.newDate,
        newStartTime: rescheduleModal.newStartTime,
      });
      setBanner({
        type: "ok",
        text: `Đổi lịch buổi #${data.booking.id} thành công. Phí đổi lần này: ${money(data.fee)}.`,
      });
      setRescheduleModal(null);
      await refreshAll();
    } catch (err) {
      setRescheduleModal((prev) => ({ ...prev, error: err.message }));
    } finally {
      setSubmitting(false);
    }
  }

  async function openHistory(booking) {
    try {
      const data = await fetchBookingDetail(booking.id);
      setHistoryModal({
        booking: data.booking,
        history: data.history || [],
      });
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function openCancel(booking) {
    setCancelModal({
      booking,
      cancelledBy: "MEMBER",
      error: "",
    });
  }

  async function submitCancel() {
    if (!cancelModal) return;
    setSubmitting(true);
    setCancelModal((prev) => ({ ...prev, error: "" }));
    try {
      const data = await cancelBooking(cancelModal.booking.id, cancelModal.cancelledBy);
      setBanner({
        type: "ok",
        text: `Đã huỷ buổi #${data.booking.id} (${CANCELLED_BY_LABELS[data.booking.cancelledBy]}). Phí phạt: ${money(data.booking.cancelFee)}, Hoàn lại: ${money(data.booking.refundAmount)}.`,
      });
      setCancelModal(null);
      await refreshAll();
    } catch (err) {
      setCancelModal((prev) => ({ ...prev, error: err.message }));
    } finally {
      setSubmitting(false);
    }
  }

  async function submitNoShow() {
    if (!noShowModal) return;
    setSubmitting(true);
    try {
      const data = await markNoShowBooking(noShowModal.id);
      setBanner({
        type: "ok",
        text: `Đã xác nhận vắng mặt buổi #${data.booking.id}. Phí phạt: ${money(data.booking.cancelFee)}, Hoàn lại: ${money(data.booking.refundAmount)}.`,
      });
      setNoShowModal(null);
      await refreshAll();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
      setNoShowModal(null);
    } finally {
      setSubmitting(false);
    }
  }

  const bookedCount = bookings.filter((b) => b.status === "BOOKED").length;
  const checkedInCount = bookings.filter((b) => b.status === "CHECKED_IN").length;
  const cancelledCount = bookings.filter((b) => b.status === "CANCELLED").length;

  return (
    <div className="app-shell">
      <header className="page-header">
        <div>
          <h1>FitSlot</h1>
          <div className="meta">
            Hệ thống quản lý đặt buổi tập với huấn luyện viên · Ngày hệ thống:{" "}
            <strong>{today}</strong>
          </div>
        </div>
      </header>

      {banner && (
        <div className={`banner ${banner.type}`}>
          <span>{banner.text}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => setBanner(null)}
            aria-label="Đóng thông báo"
          >
            ×
          </button>
        </div>
      )}

      {/* Tổng quan */}
      <section className="stats-grid" aria-label="Tổng quan buổi tập">
        <div className="stat-card">
          <div className="stat-label">Tổng buổi hiển thị</div>
          <div className="stat-value">{bookings.length}</div>
        </div>
        <div className="stat-card stat-booked">
          <div className="stat-label">Đã đặt (BOOKED)</div>
          <div className="stat-value">{bookedCount}</div>
        </div>
        <div className="stat-card stat-checked">
          <div className="stat-label">Đã đến tập (CHECKED_IN)</div>
          <div className="stat-value">{checkedInCount}</div>
        </div>
        <div className="stat-card stat-cancelled">
          <div className="stat-label">Đã huỷ (CANCELLED)</div>
          <div className="stat-value">{cancelledCount}</div>
        </div>
      </section>

      {/* Đặt buổi tập */}
      <section className="card">
        <h3>Đặt buổi tập mới</h3>
        <form className="form-grid" onSubmit={handleCreate}>
          <label className="field">
            <span>Huấn luyện viên</span>
            <select
              value={form.trainerId}
              onChange={(e) => setForm({ ...form, trainerId: e.target.value })}
            >
              {trainers.map((trainer) => (
                <option key={trainer.id} value={trainer.id}>
                  {trainer.name} - {CATEGORY_LABELS[trainer.category]} (
                  {money(trainer.sessionPrice)}, {trainer.sessionMinutes} phút)
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Tên học viên</span>
            <input
              placeholder="Ví dụ: Nguyen Van A"
              value={form.memberName}
              onChange={(e) => setForm({ ...form, memberName: e.target.value })}
              required
            />
          </label>
          <label className="field">
            <span>Ngày tập</span>
            <input
              type="date"
              value={form.sessionDate}
              onChange={(e) => setForm({ ...form, sessionDate: e.target.value })}
              required
            />
          </label>
          <label className="field">
            <span>Giờ bắt đầu (06:00–21:00, :00 hoặc :30)</span>
            <input
              type="time"
              step="1800"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              required
            />
          </label>
          <div className="field field-action">
            <button type="submit" disabled={submitting}>
              {submitting ? "Đang xử lý..." : "Đặt buổi"}
            </button>
          </div>
        </form>
      </section>

      {/* Danh sách buổi tập + Bộ lọc */}
      <section className="card">
        <div className="section-head">
          <h3>Danh sách buổi tập</h3>
          <div className="filter-row">
            <select
              aria-label="Lọc theo trạng thái"
              value={filters.status}
              onChange={(e) => changeFilter("status", e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo loại lớp"
              value={filters.category}
              onChange={(e) => changeFilter("category", e.target.value)}
            >
              <option value="">Tất cả loại lớp</option>
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {(filters.status || filters.category) && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  const reset = { status: "", category: "" };
                  setFilters(reset);
                  refreshList(reset);
                }}
              >
                Xoá lọc
              </button>
            )}
          </div>
        </div>

        {loadingList ? (
          <div className="empty-state">Đang tải danh sách buổi tập...</div>
        ) : bookings.length === 0 ? (
          <div className="empty-state">Không có buổi tập nào phù hợp bộ lọc.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Huấn luyện viên</th>
                  <th>Loại</th>
                  <th>Học viên</th>
                  <th>Ngày</th>
                  <th>Giờ</th>
                  <th>Giá &amp; Phí</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => {
                  const isBooked = booking.status === "BOOKED";
                  const isToday = booking.sessionDate === today;
                  const isFuture = today !== "..." && booking.sessionDate > today;
                  const isPast = today !== "..." && booking.sessionDate < today;
                  const canReschedule = isBooked && isFuture && booking.rescheduleCount < 2;

                  return (
                    <tr key={booking.id}>
                      <td>#{booking.id}</td>
                      <td>{booking.trainer?.name}</td>
                      <td>
                        <span className={`cat-pill cat-${booking.trainer?.category}`}>
                          {CATEGORY_LABELS[booking.trainer?.category]}
                        </span>
                      </td>
                      <td>{booking.memberName}</td>
                      <td>{booking.sessionDate}</td>
                      <td>
                        {booking.startTime} - {booking.endTime}
                      </td>
                      <td>
                        <div>{money(booking.price)}</div>
                        {booking.rescheduleCount > 0 && (
                          <div className="sub-info">
                            Đổi {booking.rescheduleCount} lần · Phí {money(booking.rescheduleFee)}
                          </div>
                        )}
                        {booking.status === "CANCELLED" && (
                          <div className="sub-info">
                            Huỷ bởi {CANCELLED_BY_LABELS[booking.cancelledBy] || booking.cancelledBy} ·
                            Phạt {money(booking.cancelFee)} · Hoàn {money(booking.refundAmount)}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge status-${booking.status}`}>
                          {STATUS_LABELS[booking.status] || booking.status}
                        </span>
                      </td>
                      <td>
                        <div className="actions-cell">
                          {isBooked && isToday && (
                            <button
                              type="button"
                              className="btn-sm"
                              onClick={() => handleCheckIn(booking)}
                              disabled={submitting}
                            >
                              Check-in
                            </button>
                          )}
                          {canReschedule && (
                            <button
                              type="button"
                              className="btn-sm secondary"
                              onClick={() => openReschedule(booking)}
                            >
                              Đổi lịch
                            </button>
                          )}
                          {isBooked && isPast && (
                            <button
                              type="button"
                              className="btn-sm warning"
                              onClick={() => setNoShowModal(booking)}
                            >
                              Vắng mặt
                            </button>
                          )}
                          {isBooked && (
                            <button
                              type="button"
                              className="btn-sm danger"
                              onClick={() => openCancel(booking)}
                            >
                              Huỷ buổi
                            </button>
                          )}
                          {booking.rescheduleCount > 0 && (
                            <button
                              type="button"
                              className="btn-sm outline"
                              onClick={() => openHistory(booking)}
                            >
                              Lịch sử
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Báo cáo doanh thu tháng */}
      <section className="card">
        <div className="section-head">
          <h3>Báo cáo doanh thu tháng</h3>
          <form
            className="filter-row"
            onSubmit={(e) => {
              e.preventDefault();
              loadReport(reportMonth);
            }}
          >
            <input
              type="month"
              aria-label="Chọn tháng báo cáo"
              value={reportMonth}
              onChange={(e) => setReportMonth(e.target.value)}
            />
            <button type="submit" disabled={reportLoading}>
              {reportLoading ? "Đang tải..." : "Xem báo cáo"}
            </button>
          </form>
        </div>

        {reportError && <div className="banner err">{reportError}</div>}

        {reportLoading ? (
          <div className="empty-state">Đang tổng hợp báo cáo tháng {reportMonth}...</div>
        ) : !reportData ? (
          <div className="empty-state">Chọn tháng và nhấn "Xem báo cáo" để xem số liệu.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Loại lớp</th>
                  <th>Số buổi đã tập (CHECKED_IN)</th>
                  <th>Số buổi đã huỷ (CANCELLED)</th>
                  <th>Doanh thu</th>
                </tr>
              </thead>
              <tbody>
                {reportData.categories.map((row) => (
                  <tr key={row.category}>
                    <td>
                      <span className={`cat-pill cat-${row.category}`}>
                        {CATEGORY_LABELS[row.category] || row.category}
                      </span>
                    </td>
                    <td>{row.checkedInCount}</td>
                    <td>{row.cancelledCount}</td>
                    <td>{money(row.revenue)}</td>
                  </tr>
                ))}
                <tr className="total-row">
                  <td colSpan={3}>Tổng doanh thu toàn hệ thống ({reportData.month})</td>
                  <td>{money(reportData.totalRevenue)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Đổi lịch */}
      {rescheduleModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3>Đổi lịch buổi #{rescheduleModal.booking.id}</h3>
            <p className="modal-sub">
              Học viên: <strong>{rescheduleModal.booking.memberName}</strong> · HLV:{" "}
              <strong>{rescheduleModal.booking.trainer?.name}</strong> (
              {rescheduleModal.booking.trainer?.sessionMinutes} phút)
              <br />
              Lịch hiện tại: {rescheduleModal.booking.sessionDate} lúc{" "}
              {rescheduleModal.booking.startTime} (Đã đổi{" "}
              {rescheduleModal.booking.rescheduleCount}/2 lần)
            </p>
            {rescheduleModal.error && (
              <div className="banner err">{rescheduleModal.error}</div>
            )}
            <form onSubmit={submitReschedule} className="modal-form">
              <label className="field">
                <span>Ngày mới (sau {today}, tối đa +7 ngày)</span>
                <input
                  type="date"
                  value={rescheduleModal.newDate}
                  onChange={(e) =>
                    setRescheduleModal((prev) => ({ ...prev, newDate: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="field">
                <span>Giờ bắt đầu mới</span>
                <input
                  type="time"
                  step="1800"
                  value={rescheduleModal.newStartTime}
                  onChange={(e) =>
                    setRescheduleModal((prev) => ({ ...prev, newStartTime: e.target.value }))
                  }
                  required
                />
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setRescheduleModal(null)}
                >
                  Đóng
                </button>
                <button type="submit" disabled={submitting}>
                  {submitting ? "Đang lưu..." : "Xác nhận đổi lịch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lịch sử đổi lịch */}
      {historyModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box modal-wide">
            <h3>Lịch sử đổi lịch – Buổi #{historyModal.booking.id}</h3>
            <p className="modal-sub">
              Học viên: <strong>{historyModal.booking.memberName}</strong> · Tổng phí đổi:{" "}
              <strong>{money(historyModal.booking.rescheduleFee)}</strong>
            </p>
            {historyModal.history.length === 0 ? (
              <div className="empty-state">
                Chưa có bản ghi chi tiết trong lịch sử (dữ liệu mẫu ban đầu).
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Lần</th>
                      <th>Ngày giờ cũ</th>
                      <th>Ngày giờ mới</th>
                      <th>Phí đổi</th>
                      <th>Ngày thực hiện</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyModal.history.map((item, idx) => (
                      <tr key={item.id}>
                        <td>#{idx + 1}</td>
                        <td>
                          {item.oldDate} {item.oldStartTime}
                        </td>
                        <td>
                          {item.newDate} {item.newStartTime}
                        </td>
                        <td>{money(item.fee)}</td>
                        <td>{item.createdAt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="modal-actions">
              <button type="button" onClick={() => setHistoryModal(null)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Huỷ buổi */}
      {cancelModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3>Xác nhận huỷ buổi #{cancelModal.booking.id}</h3>
            <p className="modal-sub">
              Học viên: <strong>{cancelModal.booking.memberName}</strong> · Ngày tập:{" "}
              <strong>{cancelModal.booking.sessionDate}</strong> · Giá buổi:{" "}
              <strong>{money(cancelModal.booking.price)}</strong>
            </p>
            {cancelModal.error && <div className="banner err">{cancelModal.error}</div>}
            <div className="modal-form">
              <label className="field">
                <span>Bên yêu cầu huỷ</span>
                <select
                  value={cancelModal.cancelledBy}
                  onChange={(e) =>
                    setCancelModal((prev) => ({ ...prev, cancelledBy: e.target.value }))
                  }
                >
                  <option value="MEMBER">Học viên (MEMBER) – Phạt theo số ngày báo trước</option>
                  <option value="GYM">Phòng tập (GYM) – Hoàn 100% giá + phí đổi lịch</option>
                </select>
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setCancelModal(null)}
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={submitCancel}
                  disabled={submitting}
                >
                  {submitting ? "Đang huỷ..." : "Xác nhận huỷ"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác nhận vắng mặt */}
      {noShowModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3>Xác nhận học viên vắng mặt – Buổi #{noShowModal.id}</h3>
            <p className="modal-sub">
              Buổi tập ngày <strong>{noShowModal.sessionDate}</strong> đã quá ngày hệ thống (
              {today}) nhưng chưa check-in.
              <br />
              Xác nhận vắng mặt sẽ chuyển trạng thái sang <strong>CANCELLED</strong>, phạt 100%
              giá buổi ({money(noShowModal.price)}) và hoàn lại 0 VND.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setNoShowModal(null)}
              >
                Huỷ bỏ
              </button>
              <button
                type="button"
                className="warning"
                onClick={submitNoShow}
                disabled={submitting}
              >
                {submitting ? "Đang xử lý..." : "Xác nhận vắng mặt"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
