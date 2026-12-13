# Ma trận Truy vết Sprint 2 — Đồng bộ `main` (`fa4ddbf` · 13/12/2026)

> **Cập nhật 13/12/2026:** Đồng bộ từ bản tích hợp `08/12/2026` (`7ae122f` + `a14b2d4`) qua mốc chốt `597d3ff` (`10/12`) lên nhánh **`main`** commit **`fa4ddbf`**. Chi tiết trạng thái nghiệm thu, bằng chứng chạy và các giới hạn còn mở xem tại bản chính thức **[VALIDATION.md](VALIDATION.md)**.

Tất cả API tài chính Sprint 2 đi qua `backend/api/routes/sprint2Routes.js`; endpoint bản đồ tòa nhà `GET /api/auth/building-map` nằm ở `backend/api/routes/authRoutes.js`; phần quyền/audit Sprint 1 mở rộng trên các route và repository cũ.

| US | Nghiệp vụ / Backend | Giao diện (`main · fa4ddbf`) | Bằng chứng chính | Trạng thái chốt ([VALIDATION.md](VALIDATION.md)) |
|---|---|---|---|---|
| **US-006** | `feeRateService.js`, `feeCalculationStrategy.js` | `FeeRatesAndCampaignsPage.jsx` (`/fees-campaigns`) | Giá đầu kỳ, biên DV/QL, 810.000, lịch sử giá trong unit/DB suite | **PASS** |
| **US-007** | `campaignService.js` | `FeeRatesAndCampaignsPage.jsx` (`/fees-campaigns`) | Tạo/đóng đợt một chiều, `activeOnly=true` + phân trang (`S2-BUG-004` fixed) | **PASS** |
| **US-008** | `billingService.js`, `sprint2Migration.js` | `BillingAndDebtPage.jsx` (`/billing`), `BillPanel.jsx` | `previewToken` 10p, chặn thiếu Chủ hộ `blocked[]` 422 (`S2-BUG-002` fixed), `cancel/replace` `revision` | **PASS** |
| **US-009** | `getBillNotice`, `getNotices`, snapshot trên bill | `FinancialUI.jsx` (`PrintDialog`, `DocumentView`) | Snapshot/lô 10 giấy báo A4 & A5 + bản hủy có dấu đã kiểm Chrome CDP (`597d3ff`) | **PASS** *(smoke-test lại CSS `fa4ddbf`)* |
| **US-010** | `paymentService.js`, transaction/recompute | `CollectionForm`, `BillPanel`, `PaymentsAndContributionsPage.jsx` (`/payments`) | `500.000 → 360.000/140.000`, giữ `idempotencyKey` qua 401 (`S2-BUG-001` fixed), VOID hoàn nợ | **PASS** *(FTC-37 một phần trên trình duyệt)* |
| **US-011** | `contributionService.js` | `ContributionForm.jsx`, `PaymentsAndContributionsPage.jsx` (`/payments`) | Quỹ tách rời công nợ, biên nhận `QY-...`, idempotency, VOID | **PASS** |
| **US-012** | `billingQueryService.js` | `BillingAndDebtPage.jsx` (`/billing`) | `totals` trước phân trang, nợ lũy kế nhiều kỳ, loại bản hủy | **PASS** *(kiểm thêm lọc UI `fa4ddbf`)* |
| **US-013** | `getApartmentPaymentHistory` | `ReportsAndHistoryPage.jsx` (`/reports`) | Lịch sử 2 nhóm phí/quỹ, bộ lọc, giữ bản hủy & revision v1/v2 | **PASS** |
| **US-014** | `reportService.js`, `collectionReportExportStrategy.js` | `ReportsAndHistoryPage.jsx` (`/reports`) | Đọc lại ExcelJS đối chiếu ô tiền; kỳ/tháng thực thu VN; `sanitizeExcelCell`; p95/Excel `37,29 ms` | **PASS** |
| **US-018** | `auth.js`, `accountService.js`, `accountValidation.js` | `IssueAccountPage.jsx` (`/accounts`), `StaffRoleEditor.jsx`, `navigation.js` | HTTP role matrix 5 vai trò, tăng `token_version`, bảo vệ `ADMIN` cuối, chặn MK tạm (`S2-BUG-003` fixed) | **PASS** |
| **US-019** | `recordAuditInTransaction`, `auditLogService.js`, S1 repositories | `AuditLogsPage.jsx` (`/audit-logs`) | Trigger lỗi audit rollback tiền/sinh kỳ trên MySQL thật; lọc nhật ký; audit S1 CRUD | **PASS** |
| **Cổng Cư dân** | `residentBillingService.js`, kiểm từng chứng từ | `ResidentHomePage.jsx` (`/`), `ResidentBillsPage.jsx` (`/my-bills`), `ResidentBillingPanel.jsx` | Suy hộ từ JWT → DB, chống IDOR `404`, chặn `403` khi chuyển đi | **PASS** *(smoke-test `/my-bills` `fa4ddbf`)* |
| **Tổng quan & Tòa nhà** | `authRoutes.js` (`GET /api/auth/building-map`) | `OverviewPage.jsx` (`/`), `HomePage.jsx` (`/apartments`), `BuildingVisualizer.jsx`, `Visuals.jsx` | Unit/FE test `28/28` PASS, `oxlint` 0 errors | **Chờ diễn tập demo UI (25/12)** |

## Tham chiếu Bộ Kiểm thử Tự động
- `backend/tests/db/sprint2.db.test.js`: 27 ca MySQL 8.0.46 thật (concurrency, deadlock, rollback audit, VOID, replace).
- `backend/tests/*.test.js`: **83/83 PASS** (unit S1 + S2, chạy lại ngày 13/12 trên `fa4ddbf`).
- `backend/tests/*.integration.js`: **13/13 PASS** (HTTP API e2e).
- `frontend/tests/*.test.mjs`: **28/28 PASS** (retry `idempotencyKey`, routing `mustChangePassword`, print CSS, S1 refresh — chạy lại ngày 13/12 trên `fa4ddbf`).
- `backend/tests/db/performance.mjs` & `backupRestore.mjs`: bằng chứng tại [evidence/s2-performance.json](evidence/s2-performance.json) và [evidence/s2-backup-restore.json](evidence/s2-backup-restore.json).
