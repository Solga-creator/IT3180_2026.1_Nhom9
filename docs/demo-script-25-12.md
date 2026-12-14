# Kịch bản Demo Bảo vệ Cuối kỳ & Hỏi đáp (Q&A) — BlueMoon SE09

- **Ngày bảo vệ dự kiến:** `25/12/2026`
- **Phạm vi trình diễn:** 19/19 User Stories v1.0 (Sprint 1 + Sprint 2) + Cổng Cư dân + `BuildingVisualizer` + Dark Mode & In PDF A5.
- **Thời lượng đề xuất:** 8–10 phút demo trực tiếp + 5 phút Q&A.

---

## 1. Tài khoản Mẫu & Chuẩn bị Trước Buổi Demo

### Tài khoản seed mặc định (`npm --prefix backend run seed`)
| Vai trò | Username | Mật khẩu | Mục đích demo |
|---|---|---|---|
| `ADMIN` | `admin` | `admin123` | Quản trị toàn hệ thống, phân quyền 5 vai trò, xem `/audit-logs` |
| `BQT` | `bqt01` | `123456` | Quản lý căn hộ, nhân khẩu, duyệt tài khoản cư dân, tạo đợt quỹ |
| `BQT` (dự phòng) | `bqt02` | `123456` | Đổi sang `ACCOUNTANT` / `TREASURER` để demo RBAC |
| `RESIDENT` (`ACTIVE`) | `cudan050` | `123456` | Demo Cổng Cư dân phòng `050` (`/` & `/my-bills`) |
| `RESIDENT` (`PENDING`) | `cudan102` | `123456` | Demo luồng BQT duyệt 1-click trên `/resident-accounts` |

### Checklist 15 phút trước khi lên bảo vệ
- [ ] Kiểm tra kết nối URL Production (Vercel + Render) hoặc bật sẵn bộ local (`backend` cổng `3001` + `frontend` cổng `5174`) làm phương án dự phòng khi mất mạng / Render cold-start.
- [ ] Gọi `GET /api/health` để đánh thức Render trước khi bắt đầu trình bày.
- [ ] Mở sẵn 2 cửa sổ trình duyệt: Cửa sổ thường cho **BQT/ADMIN** và Cửa sổ ẩn danh (Incognito) cho **Cư dân (`cudan050`)** để không phải đăng xuất/đăng nhập lại nhiều lần.
- [ ] Chuẩn bị sẵn 1 tài khoản `ACCOUNTANT` và 1 tài khoản `TREASURER` (cấp trước bằng `admin` trên `/accounts` và đổi mật khẩu tạm xong).
- [ ] Có sẵn video quay màn hình dự phòng 4 luồng chính trên máy cá nhân.

---

## 2. Kịch bản Thao tác Trực tiếp (4 Luồng Chính — ~8 Phút)

### Luồng 1 — Căn hộ, Mặt cắt Tòa nhà, Nhân khẩu & Xuất Excel (2 phút)
1. Đăng nhập `admin` / `admin123` → lướt nhanh trang **Tổng quan** (`/`).
2. Mở **Căn hộ** (`/apartments`): chỉ **Sơ đồ tòa nhà (`BuildingVisualizer`)** tỷ lệ theo diện tích thực tế; bấm **Thêm căn hộ** tạo phòng mới (ví dụ `305`, `60 m²`) → modal tự đóng, phòng hiện ngay trên mặt cắt tầng 3. Thử nhập trùng `305` → hệ thống chặn `409`.
3. Mở **Hộ và nhân khẩu** (`/residents`): tìm phòng `050`, mở xem lịch sử cư trú, ghi nhanh 1 biến động `Tạm vắng`, sau đó chọn trạng thái `Thường trú` → bấm **Xuất Excel** (`danh-sach-nhan-khau.xlsx`) cho giảng viên thấy số phòng `050` giữ nguyên số `0` đầu và không lỗi font tiếng Việt.

### Luồng 2 — Đơn giá, Phát hành Bảng thu & In Giấy báo A5 (2 phút)
1. Mở **Đơn giá & Quỹ** (`/fees-campaigns`): gõ thử giá dịch vụ `6.000` / quản lý `7.500` để thấy đồng hồ ước tính mô phỏng trực tiếp; thử nhập giá dịch vụ `1.000` để chứng minh chặn khung pháp lý `2.500–16.500 đ/m²`; chốt đơn giá hiệu lực hôm nay.
2. Mở **Thu phí & Công nợ** (`/billing`): bấm **Xem trước (Preview)** kỳ hiện tại → chỉ rõ 3 nhóm `eligible` (căn `60 m²` = `360.000` DV + `450.000` QL = `810.000 đ`), `skipped` (căn trống), `blocked` (căn mất chủ hộ nếu có) → bấm **Phát hành**.
3. Nhấp 1 ô căn hộ đã phát hành trên **Heatmap** → bấm **In giấy báo A5** (nhấn mạnh bật thử **Dark Mode** ở góc trên và bấm In/Lưu PDF vẫn giữ nền trắng chữ đen sạch sẽ). Nhấp 1 ô căn hộ **chưa phát hành** trên Heatmap để chứng minh panel bên phải báo đúng trạng thái trống của phòng đó.

### Luồng 3 — Thu một phần (Phân bổ DV→QL), Hủy `VOID` & Quỹ Tự nguyện (2 phút)
1. Mở **Thu phí & Đóng góp** (`/payments`): chọn hóa đơn `810.000 đ` phòng `050`, nhập số tiền thu `500.000 đ` (`Chuyển khoản`) → chỉ rõ tự động phân bổ **360.000 đ Dịch vụ + 140.000 đ Quản lý**, còn nợ **310.000 đ**, xuất hiện biên lai.
2. Thử bấm **Hủy giao dịch (`VOID`)** kèm lý do *"Thu nhầm số tiền"* → công nợ hoàn về đúng `810.000 đ`, mở lại biên lai thấy rõ dấu **`Đã hủy chứng từ`** và lý do hủy (không xóa bản ghi).
3. Chuyển sang tab/khối **Đóng góp quỹ tự nguyện**: ghi nhận phòng `050` đóng `200.000 đ` vào 1 đợt quỹ đang mở → sinh biên nhận mã `QY-...` và chứng minh **không làm giảm công nợ phí bắt buộc**.

### Luồng 4 — Báo cáo Excel 3 Sheet, Phân quyền RBAC, Nhật ký & Cổng Cư dân (2 phút)
1. Mở **Báo cáo & Lịch sử** (`/reports`): chuyển đổi giữa **Theo kỳ hóa đơn** và **Theo tháng thực thu**, chỉ thanh tỷ trọng Phí bắt buộc vs Quỹ tự nguyện và bấm **Xuất Excel 3 sheet**.
2. Mở **Phân quyền BQT** (`/accounts`) & **Nhật ký hệ thống** (`/audit-logs`): chỉ lịch sử vết thao tác có cả chênh lệch đơn giá cũ → mới (`beforeData → afterData`).
3. Chuyển sang cửa sổ Incognito đăng nhập `cudan050` / `123456`: mở **Căn hộ của tôi** (`/`) và **Hóa đơn & Quỹ** (`/my-bills`) → chỉ thấy riêng chứng từ hộ `050` (cô lập tuyệt đối theo JWT → DB, chống IDOR).

---

## 3. Các Câu hỏi Thường gặp của Hội đồng & Điểm Trả lời Nhanh

1. **Làm sao chống thu tiền trùng khi bấm đúp hoặc mất mạng sau khi server đã ghi?**
   - Mỗi yêu cầu thu phí/đóng góp tạo 1 `idempotencyKey` (UUID v4) lưu tại `localStorage` (fallback `sessionStorage`). Backend dùng `UNIQUE(idempotency_key)` + SHA-256 payload fingerprint trong transaction; gửi lại cùng key/payload trả về đúng biên lai cũ (`replayed: true`), khác payload trả `409`.
2. **Hai thủ quỹ cùng bấm thu cho 1 hóa đơn cùng lúc thì xử lý thế nào?**
   - Backend dùng `SELECT ... FOR UPDATE` theo thứ tự khóa chuẩn (`apartments → households → residents → apartment_bills`) kèm retry deadlock; chỉ 1 request commit, request thứ 2 đọc lại nợ còn lại và bị chặn `409` nếu vượt nợ.
3. **Nếu hộ cũ chuyển đi còn nợ, hộ mới chuyển vào cùng căn hộ thì có bị dính nợ và lộ biên lai của hộ cũ không?**
   - Không. Bảng `households` có `status` (`ACTIVE`/`CLOSED`) và cột sinh `active_apartment_id UNIQUE`. Khi toàn bộ hộ cũ `Chuyển đi` và BQT thêm `Chủ hộ` mới, hệ thống tự đóng hộ cũ và cấp `household_id` mới nên hóa đơn, biên lai và công nợ hai hộ hoàn toàn tách biệt.
4. **Sửa đơn giá hoặc diện tích căn hộ có làm sai hóa đơn các tháng trước không?**
   - Không. Mỗi hóa đơn chốt `room_number_snapshot`, `payer_name_snapshot`, `area_snapshot`, `service_unit_price`, `management_unit_price` bất biến tại thời điểm phát hành.
5. **Làm sao đảm bảo Nhật ký kiểm toán (`audit_logs`) không bị thiếu vết khi giao dịch đã lưu?**
   - `recordAuditInTransaction(c, ...)` chạy chung connection/transaction với giao dịch nghiệp vụ; đã có test MySQL trigger chứng minh nếu ghi `audit_logs` lỗi thì toàn bộ giao dịch thu tiền/phát hành tự `ROLLBACK`.
6. **Vì sao chọn Web Client–Server (React + Express + MySQL) thay vì Desktop Java trong Charter ban đầu?**
   - Ghi nhận tại `ADR-001` (`product-vision-and-backlog.md`): cho phép nhiều thành viên BQT và cư dân truy cập đồng thời trên cả máy tính lẫn điện thoại (`390px`), tách bạch REST API và dễ triển khai Cloud (Vercel + Render).
