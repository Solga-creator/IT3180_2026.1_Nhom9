# Ma trận Truy vết Sprint 2 — Đồng bộ `main` (`14/12/2026`)

> **Cập nhật 14/12/2026:** Đồng bộ toàn bộ kết quả sau đợt hardening bảo vệ trên nhánh **`main`**. Chi tiết trạng thái nghiệm thu, bằng chứng chạy và checklist kiểm tra production xem tại bản chính thức **[VALIDATION.md](VALIDATION.md)**.

Tất cả API tài chính Sprint 2 đi qua `backend/api/routes/sprint2Routes.js`; endpoint bản đồ tòa nhà `GET /api/auth/building-map` nằm ở `backend/api/routes/authRoutes.js`; phần quyền/audit Sprint 1 mở rộng trên các route và repository cũ.

| US | Nghiệp vụ / Backend | Giao diện (`main · fa4ddbf`) | Bằng chứng chính | Trạng thái chốt ([VALIDATION.md](VALIDATION.md)) |
|---|---|---|---|---|
| **US-006** | `feeRateService.js`, `feeCalculationStrategy.js` | `FeeRatesAndCampaignsPage.jsx` (`/fees-campaigns`) | Giá đầu kỳ, biên DV/QL, 810.000, lịch sử giá trong unit/DB suite | **PASS** |
| **US-007** | `campaignService.js` | `FeeRatesAndCampaignsPage.jsx` (`/fees-campaigns`) | Tạo/đóng đợt một chiều, `activeOnly=true` + phân trang (`S2-BUG-004` fixed) | **PASS** |
| **US-008** | `billingService.js`, `sprint2Migration.js` | `BillingAndDebtPage.jsx` (`/billing`), `BillPanel.jsx` | `previewToken` 10p, chặn thiếu Chủ hộ `blocked[]` 422 (`S2-BUG-002` fixed), `cancel/replace` `revision` | **PASS** |
| **US-009** | `getBillNotice`, `getNotices`, snapshot trên bill | `FinancialUI.jsx` (`PrintDialog`, `DocumentView`) | Snapshot/lô 10 giấy báo A4 & A5 + bản hủy có dấu đã kiểm Chrome CDP (`597d3ff` & `fa4ddbf`) + reset Dark Mode print (`14/12`) | **PASS** |
| **US-010** | `paymentService.js`, transaction/recompute | `CollectionForm`, `BillPanel`, `PaymentsAndContributionsPage.jsx` (`/payments`) | `500.000 → 360.000/140.000`, giữ `idempotencyKey` qua 401 (`S2-BUG-001` fixed), diễn tập cắt mạng Chrome CDP `FTC-37`, VOID hoàn nợ | **PASS** |
| **US-011** | `contributionService.js` | `ContributionForm.jsx`, `PaymentsAndContributionsPage.jsx` (`/payments`) | Quỹ tách rời công nợ, biên nhận `QY-...`, idempotency, VOID | **PASS** |
| **US-012** | `billingQueryService.js` | `BillingAndDebtPage.jsx` (`/billing`) | `totals` trước phân trang, tổng `priorPeriodsDebt` độc lập bộ lọc trạng thái kỳ này, Heatmap ô trống không fallback nhầm (`14/12`) | **PASS** |
| **US-013** | `getApartmentPaymentHistory` | `ReportsAndHistoryPage.jsx` (`/reports`) | Lịch sử 2 nhóm phí/quỹ, bộ lọc, giữ bản hủy & revision v1/v2 | **PASS** |
| **US-014** | `reportService.js`, `collectionReportExportStrategy.js` | `ReportsAndHistoryPage.jsx` (`/reports`) | Đọc lại ExcelJS đối chiếu ô tiền; kỳ/tháng thực thu VN; `sanitizeExcelCell`; thanh tỷ trọng flex (`14/12`); Excel `28,57 ms` | **PASS** |
| **US-018** | `auth.js`, `accountService.js`, `accountValidation.js` | `IssueAccountPage.jsx` (`/accounts`), `StaffRoleEditor.jsx`, `navigation.js` | HTTP role matrix 5 vai trò, siết `/api/resident-accounts`, tăng `token_version`, bảo vệ `ADMIN` cuối, chặn MK tạm (`S2-BUG-003` fixed) | **PASS** |
| **US-019** | `recordAuditInTransaction`, `auditLogService.js`, `feeRateService.js`, S1 repositories | `AuditLogsPage.jsx` (`/audit-logs`) | Trigger lỗi audit rollback tiền/sinh kỳ trên MySQL thật; ghi `beforeData` khi đổi đơn giá (`14/12`); lọc nhật ký; audit S1 CRUD | **PASS** |
| **Cổng Cư dân** | `residentBillingService.js`, `residentRepository.js` (tách `household_id`) | `ResidentHomePage.jsx` (`/`), `ResidentBillsPage.jsx` (`/my-bills`), `ResidentBillingPanel.jsx` | Suy hộ từ JWT → DB, chống IDOR `404`, chặn `403` khi chuyển đi/chưa gắn `resident_id`, cô lập hộ cũ/mới, badge `VOIDED` chuẩn (`14/12`) | **PASS** |
| **Tổng quan & Tòa nhà** | `authRoutes.js` (`GET /api/auth/building-map`) | `OverviewPage.jsx` (`/`), `HomePage.jsx` (`/apartments`), `BuildingVisualizer.jsx`, `ThemeToggle.jsx` | Scale diện tích tầng, Dark Mode, thẻ “Còn nợ kỳ này” lọc `unpaidOnly=true` (`UNPAID+PARTIAL`), 6/6 Chrome CDP smoke-test + `38/38` FE tests + `oxlint` 0 lỗi/0 cảnh báo | **PASS** |

## Tham chiếu Bộ Kiểm thử Tự động
- `backend/tests/db/sprint2.db.test.js`: **29/29 PASS** trên MySQL 8.0.46 thật (concurrency, deadlock, rollback audit, VOID, replaceBill cô lập hộ `CLOSED`, tự phục hồi FK migration).
- `backend/tests/*.test.js`: **89/89 PASS** (unit S1 + S2 + hardening 14/12).
- `backend/tests/*.integration.js`: **14/14 PASS** (HTTP API e2e + RBAC `resident-accounts`).
- `frontend/tests/*.test.mjs`: **38/38 PASS** (guard lưu `idempotencyKey`, Heatmap đa trang & bộ lọc `unpaidOnly`, chênh lệch Phí dịch vụ/Phí quản lý ở `AuditLogsPage`, đồng nhất đơn giá `resolveFeeRateDraft`, routing `mustChangePassword`, CSS/Dark-Mode print, S1 refresh).
- Bằng chứng kiểm chứng tự động & hiệu năng: [evidence/s2-final-verification-20261214.json](evidence/s2-final-verification-20261214.json) (commit `b5cc405`), [evidence/s2-smoke-fa4ddbf-20261213.json](evidence/s2-smoke-fa4ddbf-20261213.json), [evidence/s2-performance.json](evidence/s2-performance.json) và [evidence/s2-backup-restore.json](evidence/s2-backup-restore.json).
