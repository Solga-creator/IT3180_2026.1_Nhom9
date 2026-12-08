# Hướng dẫn bàn giao & Tiếp tục phát triển Sprint 2 (`feature/sprint2-billing-and-audit`)

Tài liệu này tóm tắt toàn bộ những phần **đã hoàn thành** trong nhánh `feature/sprint2-billing-and-audit`, bản đồ file theo từng User Story và cách kéo code về chạy/chỉnh sửa để các thành viên trong nhóm nắm nhanh và tiếp tục làm việc không bị xung đột.

---

## 1. Cách pull nhánh & chạy nhanh trên máy thành viên

```bash
git fetch origin
git checkout feature/sprint2-billing-and-audit
```

1. **Cài dependencies** (nếu máy chưa cài mới):
   ```bash
   cd backend && npm ci
   cd ../frontend && npm ci
   ```
2. **Database MySQL (`backend/.env`):**
   - Dùng lại file `backend/.env` sẵn có của bạn (chưa có thì copy từ `backend/.env.example`).
   - **Không cần xóa DB cũ hay tạo bảng bằng tay.** Khi chạy `npm run seed` hoặc `npm run dev` / `npm start`, hàm `migrate()` trong `backend/config/database.js` sẽ **tự động** và **an toàn (idempotent)**:
     - Mở rộng `users.role` thành `ENUM('ADMIN', 'ACCOUNTANT', 'TREASURER', 'BQT', 'RESIDENT')`.
     - Tạo đủ **10 bảng mới của Sprint 2** (`fee_types`, `fee_rate_configs`, `billing_periods`, `apartment_bills`, `apartment_bill_items`, `fee_payments`, `payment_receipts`, `voluntary_campaigns`, `voluntary_contributions`, `audit_logs`) và seed sẵn 2 loại phí mặc định (`SERVICE_FEE`, `MANAGEMENT_FEE`).
3. **Chạy server local:**
   - Terminal 1: `cd backend && npm run dev` (`http://127.0.0.1:3001`)
   - Terminal 2: `cd frontend && npm run dev` (`http://localhost:5174`)
4. **Chạy bộ kiểm tra tự động:**
   ```bash
   # Backend: 55/55 unit & service tests + 9/9 HTTP API integration tests
   cd backend && npm test && npm run test:e2e

   # Frontend: 1/1 API test + oxlint (0 warnings, 0 errors) + vite build
   cd frontend && node --test tests/api.test.mjs && npm run lint && npm run build
   ```

---

## 2. Bản đồ file theo từng User Story (để thành viên vào sửa đúng chỗ)

Toàn bộ **11/11 User Stories của Sprint 2** đã được cài đặt đầy đủ Backend, Frontend, Database và Automated Tests:

| US ID | Phụ trách gốc | Chức năng | API Endpoint | Backend Files (Route / Handler / Service / Validator / Repo) | Frontend Files | Test Files |
|---|---|---|---|---|---|---|
| **US-006** | Nguyễn Quang Nhật | Chốt đơn giá phí dịch vụ (`2.500–16.500`) & quản lý (`≥ 7.000`) | `GET /api/fees/rates`<br/>`PUT /api/fees/rates` | `feeRoutes.js`, `feeRateHandlers.js`, `feeRateService.js`, `feeValidation.js`, `feeTypeRepository.js`, `feeRateRepository.js`, `strategies/feeCalculationStrategy.js` | `pages/FeeRatesAndCampaignsPage.jsx` (`/fees-campaigns`) | `sprint2Validation.test.js`, `sprint2Services.test.js`, `sprint2Api.integration.js` |
| **US-007** | Lê Tuấn Vĩ | Tạo & đóng/mở đợt đóng góp tự nguyện tách khỏi phí bắt buộc | `GET /api/campaigns`<br/>`POST /api/campaigns`<br/>`PATCH /api/campaigns/:id/status`<br/>`GET /api/campaigns/:id/contributions` | `campaignRoutes.js`, `campaignHandlers.js`, `campaignService.js`, `campaignValidation.js`, `campaignRepository.js` | `pages/FeeRatesAndCampaignsPage.jsx` (`/fees-campaigns`) | `sprint2Validation.test.js`, `sprint2Services.test.js` |
| **US-008** | Nguyễn Quang Nhật | Sinh bảng thu đầu tháng (`Phí = diện tích × đơn giá`), chặn sinh trùng | `GET /api/billing-periods`<br/>`POST /api/billing-periods/generate`<br/>`GET /api/billing-periods/:period/bills` | `billingPeriodRoutes.js`, `billingHandlers.js`, `billingService.js`, `billingValidation.js`, `billingPeriodRepository.js`, `apartmentBillRepository.js`, `billItemRepository.js` | `pages/BillingAndDebtPage.jsx` (`/billing`) | `sprint2Validation.test.js`, `sprint2Services.test.js` |
| **US-009** | Đặng Gia Bảo | Xem & in Giấy báo phí theo căn hộ (A5/A4) | `GET /api/bills/:billId/notice` | `billRoutes.js`, `billingHandlers.js`, `billingService.js`, `receiptRepository.js` | `pages/BillingAndDebtPage.jsx` (Modal + `@media print` trong `global.css`) | `sprint2Services.test.js` |
| **US-010** | Lê Tuấn Vĩ | Ghi nhận thu phí bắt buộc (`CASH` / `BANK_TRANSFER`) & in biên lai | `POST /api/payments` | `paymentRoutes.js`, `paymentHandlers.js`, `paymentService.js`, `paymentValidation.js`, `feePaymentRepository.js`, `receiptRepository.js`, `observers/billDebtStatusObserver.js` | `pages/PaymentsAndContributionsPage.jsx` (`/payments`) | `sprint2Validation.test.js`, `sprint2Services.test.js`, `sprint2Api.integration.js` |
| **US-011** | Lê Tuấn Vĩ | Ghi nhận hộ ủng hộ theo đợt & quỹ tự nguyện (tách khỏi công nợ) | `GET /api/contributions`<br/>`POST /api/contributions` | `contributionRoutes.js`, `contributionHandlers.js`, `contributionService.js`, `contributionValidation.js`, `contributionRepository.js` | `pages/PaymentsAndContributionsPage.jsx` (`/payments`) | `sprint2Validation.test.js`, `sprint2Services.test.js` |
| **US-012** | Nguyễn Quang Nhật | Lọc căn hộ chưa nộp đủ / công nợ trong kỳ | `GET /api/bills/unpaid?period=` | `billRoutes.js` *(đặt `/unpaid` trước `/:billId/notice`)*, `billingHandlers.js`, `billingService.js`, `apartmentBillRepository.js` | `pages/BillingAndDebtPage.jsx` (`/billing`) | `sprint2Services.test.js`, `sprint2Api.integration.js` |
| **US-013** | Đặng Gia Bảo | Tra cứu lịch sử đóng tiền của một căn (cả bắt buộc & tự nguyện) | `GET /api/apartments/:id/payments` | `apartmentRoutes.js`, `paymentHandlers.js`, `paymentService.js`, `feePaymentRepository.js`, `contributionRepository.js` | `pages/ReportsAndHistoryPage.jsx` (`/reports`) | `sprint2Services.test.js` |
| **US-014** | Đặng Gia Bảo | Tổng hợp & xuất báo cáo Excel `.xlsx` theo loại phí và quỹ | `GET /api/reports/collections`<br/>`GET /api/reports/collections/export` | `reportRoutes.js`, `reportHandlers.js`, `reportService.js`, `strategies/collectionReportExportStrategy.js` | `pages/ReportsAndHistoryPage.jsx` (`/reports`) | `sprint2Services.test.js`, `sprint2Api.integration.js` |
| **US-018** | Phạm Minh Hiếu | Gán vai trò chi tiết cho tài khoản BQT & kiểm tra quyền RBAC | `PATCH /api/accounts/:id/role` | `accountRoutes.js`, `accountHandlers.js`, `accountService.js`, `accountValidation.js`, `userRepository.js`, `middlewares/auth.js` | `pages/IssueAccountPage.jsx` (`/accounts`), `layouts/AppLayout.jsx`, `App.jsx` | `sprint2Validation.test.js`, `sprint2Services.test.js`, `sprint2Api.integration.js` |
| **US-019** | Phạm Minh Hiếu | Tự động ghi nhận & tra cứu Nhật ký kiểm toán (Audit Log) | `GET /api/audit-logs?entity=&action=` | `auditLogRoutes.js`, `auditLogHandlers.js`, `auditLogService.js`, `auditLogRepository.js`, `observers/auditLogObserver.js`, `observers/domainEventBus.js`, `observers/index.js` *(gắn tại `app.js`)* | `pages/AuditLogsPage.jsx` (`/audit-logs`) | `sprint2Services.test.js`, `sprint2Api.integration.js` |

### Các file dùng chung mới / đã sửa
- **Frontend helper:** `frontend/src/utils/format.js` (format VNĐ, ngày giờ, tên vai trò, trạng thái hóa đơn).
- **CSS toàn cục:** `frontend/src/styles/global.css` (KPI cards, badges, modal, `@media print` cho giấy báo & biên lai, sửa độ tương phản `button.link`).

---

## 3. Các lỗi Sprint 1 đã sửa kèm trong nhánh này

- `frontend/src/services/api.js`: đổi `import.meta.env.VITE_API_URL` thành `import.meta.env?.VITE_API_URL` để test `frontend/tests/api.test.mjs` chạy xanh trong Node.js.
- `backend/tests/authAndAccount.test.js`: cập nhật regex mock SQL khớp với `userRepository.listUsers()` (`WHERE role <> 'RESIDENT'`).
- `backend/strategies/feeCalculationStrategy.js`: sửa import sai `../utils/errors.js` thành `../helpers/AppError.js`.
- `frontend/src/styles/global.css`: sửa chữ nút `button.link` bị trắng trên nền trắng.
- Đồng bộ lại `README.md`, `docs/test-report-s1.md`, `docs/traceability-matrix-s1.md`, `docs/product-vision-and-backlog.md`, `docs/sprint2-technical-base.md`, `docs/test-plan-and-cases-s2.md`.

---

## 4. Quy tắc phân quyền RBAC hiện tại (`US-018`)

| Vai trò | Quyền chính |
|---|---|
| `ADMIN` | Toàn quyền: cấp/xóa tài khoản, gán vai trò (`US-018`), xem Audit Log (`US-019`), và dùng được toàn bộ chức năng kế toán/thủ quỹ/BQT. |
| `ACCOUNTANT` (Kế toán BQT) | Chốt đơn giá (`US-006`), sinh bảng thu (`US-008`), xuất báo cáo Excel (`US-014`), cộng các màn hình quản lý căn hộ/cư dân/xem công nợ/giấy báo/lịch sử. |
| `TREASURER` (Thủ quỹ BQT) | Ghi nhận thu phí bắt buộc & in biên lai (`US-010`), ghi nhận ủng hộ tự nguyện (`US-011`), cộng các màn hình quản lý căn hộ/cư dân/xem bảng thu/lịch sử. |
| `BQT` (Thành viên BQT) | Quản lý căn hộ/nhân khẩu/tài khoản cư dân, tạo đợt đóng góp (`US-007`), xem đơn giá/bảng thu/giấy báo/công nợ/lịch sử (không được chốt giá, sinh bảng thu, ghi thu tiền, xuất báo cáo hay đổi vai trò). |
| `RESIDENT` (Cư dân) | Chỉ xem thông tin căn hộ của mình (`/api/auth/residence`) và đổi mật khẩu (`/api/auth/password`). |

> **Lưu ý kiến trúc quan trọng cho dev:** `registerDomainObservers()` chỉ được gọi tại `backend/app.js` (không gọi ở top-level của từng service) để tránh ảnh hưởng tới các unit test có mock DB đơn giản. Khi thêm sự kiện mới cần ghi log, chỉ cần thêm tên sự kiện vào `DOMAIN_EVENTS` trong `backend/observers/auditLogObserver.js` và gọi `domainEventBus.publish(...)` sau khi transaction commit.

---

## 5. Những việc nhóm có thể làm tiếp / tinh chỉnh

1. **Review & Merge PR:** Kiểm tra code trên nhánh `feature/sprint2-billing-and-audit`, mở Pull Request gộp vào `main` khi nhóm thống nhất.
2. **Tài liệu hướng dẫn sử dụng:** Bổ sung hướng dẫn thao tác 5 màn hình Sprint 2 vào `docs/huong-dan-su-dung.md` và lập báo cáo nghiệm thu `docs/test-report-s2.md` / `docs/traceability-matrix-s2.md` nếu cần nộp hồ sơ cuối kỳ.
3. **Tinh chỉnh giao diện & mẫu in (nếu muốn):** Tùy chỉnh bố cục bản in A5/A4 của Giấy báo phí (`BillingAndDebtPage.jsx`) và Biên lai thu tiền (`PaymentsAndContributionsPage.jsx`) theo mẫu chung cư mong muốn.
4. **Mở rộng test (tùy chọn):** Viết thêm automated test cho phần tài khoản cư dân (`/api/resident-accounts/*`, `/api/auth/residence`) được thêm từ cuối Sprint 1.
5. **Phạm vi v2.0 (nếu mở rộng sau v1.0):** `US-020` (quản lý xe & phí gửi xe) và `US-021` (nhập tiền điện, nước, Internet).
