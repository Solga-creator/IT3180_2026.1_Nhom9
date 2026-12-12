# Truy vết SP2 — bản tích hợp 08/12/2026

Nền Vĩ `7ae122f`, nguồn Nhật `a14b2d4`; phạm vi cả nhóm. Tất cả API SP2 qua `backend/api/routes/sprint2Routes.js`; phần quyền/audit SP1 mở rộng trên các route/repository cũ. Trạng thái nghiệm thu ở [test-report-s2.md](test-report-s2.md), không coi có code là đã đóng US.

| US | Nghiệp vụ / backend | Giao diện | Bằng chứng chính |
|---|---|---|---|
| US-006 | `feeRateService.js`, `feeCalculationStrategy.js` | `FeeRatesAndCampaignsPage.jsx` | Giá đầu kỳ, validation tiền, 810.000, lịch sử giá trong DB suite/UI |
| US-007 | `campaignService.js` | `FeeRatesAndCampaignsPage.jsx` | Ngày/đóng đợt, khóa thu đồng thời, UI tạo quỹ |
| US-008 | `billingService.js`, `sprint2Migration.js` | `BillingAndDebtPage.jsx`, `BillPanel.jsx` | Preview/expiry/stale/purpose; sinh đồng thời; cancel/replace/revision, UI hủy→thay |
| US-009 | `getBillNotice/getNotices`, snapshot trên bill | `FinancialUI.jsx` | Snapshot/phạm vi/lô sai kỳ đã kiểm; PDF A4/A5 còn nghiệm thu |
| US-010 | `paymentService.js`, transaction/recompute | `CollectionForm`, `BillPanel` | 500.000→360.000/140.000, thu đồng thời/replay/VOID/rollback |
| US-011 | `contributionService.js` | `ContributionForm.jsx`, trang thu | Quỹ độc lập nợ; idempotency, VOID; UI ủng hộ 200.000 |
| US-012 | `billingQueryService.js` | `BillingAndDebtPage.jsx` | Totals trước phân trang, nợ nhiều kỳ, không cộng bản hủy |
| US-013 | `getApartmentPaymentHistory` | `ReportsAndHistoryPage.jsx` | History có hai nhóm, bộ lọc và bản hủy; UI revision v1/v2 |
| US-014 | `reportService.js`, `collectionReportExportStrategy.js` | `ReportsAndHistoryPage.jsx` | Đọc lại ExcelJS đối chiếu ô tiền; kỳ/tháng thu, biên tháng VN; PERF |
| US-018 | `auth.js`, `accountService.js`, `accountValidation.js` | `StaffRoleEditor.jsx`, menu và nút theo role | HTTP matrix, thu hồi token, 2 ADMIN hạ quyền đồng thời, hồi quy S1 |
| US-019 | `recordAuditInTransaction`, `auditLogService.js`, S1 resident repositories | `AuditLogsPage.jsx` | Trigger lỗi audit rollback tiền/sinh kỳ; lọc nhật ký; audit S1 CRUD thật |
| Cư dân | `residentBillingService.js`, check từng receipt | `ResidentHomePage.jsx`, `ResidentBillingPanel.jsx` | Chính hộ, IDOR, chuyển đi hiệu lực, UI cư dân |

`backend/tests/db/sprint2.db.test.js` chứa hành trình MySQL thật và hồi quy rủi ro. `backend/tests/sprint2*.test.js` kiểm phép tính/validation, `sprint2Api.integration.js` kiểm HTTP. `frontend/tests/billingRequests.test.mjs` kiểm tiền/query/retry; `residentsRefresh.test.mjs` giữ các ca SP1. `performance.mjs` và `backupRestore.mjs` là phép đo/restore có guard riêng.
