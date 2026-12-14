# Checklist Nghiệm thu Chính thức & Nhật ký Kiểm chứng — BlueMoon SE09

> **Bản chính thức dùng để nghiệm thu cuối kỳ.**
> - **Phạm vi sản phẩm:** 8 US Sprint 1 (`US-001`..`005`, `US-015`..`017`) + 11 US Sprint 2 (`US-006`..`014`, `US-018`..`019`) + Cổng Cư dân (`/`, `/my-bills`, 6 API `/api/me/*`) + Trực quan hóa Tòa nhà (`BuildingVisualizer` scale theo diện tích, `GET /api/auth/building-map`) + Dark Mode & In PDF chuẩn sáng.
> - **Phiên bản mã nguồn mới nhất:** Nhánh `main` (cập nhật **14/12/2026** — hoàn thiện hardening bảo vệ sau `82c5375`).
> - **Dự kiến báo cáo & nghiệm thu trên lớp:** **25/12/2026** *(chưa ký xác nhận — chờ buổi demo thực tế)*.
> - **Nguyên tắc ghi nhận:** Tách rõ bằng chứng theo đúng ngày chạy thực tế (**08/12/2026** cho 2 log JSON ban đầu không gắn SHA, **10/12/2026** cho `597d3ff`, và **13/12/2026** cho lượt chạy lại trọn bộ MySQL DB + hiệu năng + backup/restore + 6 kịch bản smoke-test trình duyệt Chrome CDP trực tiếp trên `fa4ddbf`).

---

## 1. Bảng Tổng hợp Bằng chứng Tự động & Smoke-test theo Mốc Phiên bản

| Bộ kiểm thử / Kiểm chứng | Lệnh / Phương thức thực thi | Mốc trước đó (`08/12` & `10/12 · 597d3ff`) | Mốc `main · fa4ddbf` (**13/12/2026 — chạy trực tiếp**) | Bằng chứng / Ghi chú |
|---|---|---|---|---|
| **Backend Unit Tests** | `npm --prefix backend test` | **83 / 83 PASS** (`597d3ff`, `fa4ddbf`) | **89 / 89 PASS** (**14/12/2026**) | Thêm test `currentRate`/audit diff, `rateLimit` cap, `requireAuth` unlinked RESIDENT, reset password validation, cô lập `household_id`, tổng `priorPeriodsDebt`, DDL `ON DELETE RESTRICT` + chặn biến động hộ `CLOSED` |
| **Backend HTTP Integration (e2e)** | `npm --prefix backend run test:e2e` | **13 / 13 PASS** (`597d3ff`, `fa4ddbf`) | **14 / 14 PASS** (**14/12/2026**) | Bổ sung kiểm RBAC `/api/resident-accounts*` & thứ tự middleware `/api/auth/password` |
| **Backend MySQL 8.0.46 DB Suite** | `npm --prefix backend run test:db` | **27 / 27 PASS** (`597d3ff`, `fa4ddbf`) | **29 / 29 PASS** (**14/12/2026 · `b5cc405`**) | [s2-final-verification-20261214.json](evidence/s2-final-verification-20261214.json) — MySQL 8.0.46 cô lập `bluemoon_verify_s2_test` (`8,69 s`): xác minh `ON DELETE RESTRICT` + `active_apartment_id STORED`, cô lập chuyển giao hộ & chặn `replaceBill` hộ `CLOSED` (`409`), tự phục hồi FK khi migration gián đoạn, tổng `priorPeriodsDebt` & xóa căn trống |
| **Hiệu năng DEC-10 (100 căn, 1.000 thu)** | `npm --prefix backend run test:perf` | **PASS — 08/12** (`p95 13,29 ms`, sinh kỳ `73,41 ms`, Excel `37,29 ms`) | **PASS — 13/12 (`fa4ddbf`)** (`p95 = 8,01 ms`, sinh kỳ tối đa `52,20 ms`, Excel `28,57 ms`) | [s2-performance.json](evidence/s2-performance.json) (`08/12`) · [s2-smoke-fa4ddbf-20261213.json](evidence/s2-smoke-fa4ddbf-20261213.json) (`13/12`) |
| **Backup & Restore 11 bảng** | `node backend/tests/db/backupRestore.mjs` | **PASS — 08/12** (`634,93 ms`, khớp 11 bảng & `486.000.000đ`) | **PASS — 13/12 (`fa4ddbf`)** (`430,85 ms`, khớp 11/11 bảng & `486.000.000đ`, login đủ 3 vai trò) | [s2-backup-restore.json](evidence/s2-backup-restore.json) (`08/12`) · [s2-smoke-fa4ddbf-20261213.json](evidence/s2-smoke-fa4ddbf-20261213.json) (`13/12`) |
| **Frontend Unit & UI Tests** | `npm --prefix frontend test` | **28 / 28 PASS** (`597d3ff`, `fa4ddbf`) | **38 / 38 PASS** (**14/12/2026 · `b5cc405`**) | Bổ sung test CSS/Dark-Mode print, `resolveBillingFocus` đa trang & bộ lọc, thẻ Tổng quan `/billing?unpaidOnly=true` gồm `UNPAID+PARTIAL`, `extractFeeRateDiffs` hiển thị riêng Phí dịch vụ & Phí quản lý, chặn gửi form khi hỏng lưu idempotency key, `resolveFeeRateDraft` đồng nhất mô phỏng & `PUT`, thẻ `VOIDED` Cư dân, modal errors & `HomePage` rename sync |
| **Frontend Lint (`oxlint`)** | `npm --prefix frontend run lint` | **0 errors, 0 warnings** (`597d3ff`) | **0 errors, 0 warnings** (**14/12/2026**, 47 files) | Chạy sạch toàn bộ 104 rules trên 47 file |
| **Frontend Build (Vite 8)** | `npm --prefix frontend run build` | **PASS** (56–65 modules) | **67 modules transformed** (**14/12/2026**) | Đóng gói sạch (`vite build --outDir` 187ms; không lỗi cú pháp/import) |
| **Xuất PDF A4/A5 trên CSS mới (`fa4ddbf`)** | Chrome Headless CDP (`Page.printToPDF`) | **PASS** trên `597d3ff` (lô 10 giấy báo A4/A5 `10/10` trang) | **PASS — 13/12 (`fa4ddbf`)**: Giấy báo A4 (`1/1` trang), A5 (`1/1` trang), Biên lai hủy A5 (`1/1` trang có dấu `Đã hủy chứng từ` + lý do hủy) | Đã đối chiếu trực quan từng trang PDF: nền trắng sạch, không dính navbar/modal, đủ số phòng `050`/`102` và dấu tiếng Việt |
| **Smoke-test Trình duyệt E2E (6 kịch bản)** | Chrome CDP + Express 5 + Vite 8 + MySQL 8 cô lập | *(Chưa có UI Lovable & `/my-bills`)* | **6 / 6 PASS (`0` consoleErrors, `0` pageErrors)** | Bao gồm: `BuildingVisualizer`, `/fees-campaigns`, in PDF A4/A5, cắt mạng sau commit `FTC-S2-37`, lọc báo cáo/Excel `FTC-S2-44`, Cổng Cư dân E2E |
| **4 lỗi P1/P2 Sprint 2 (`S2-BUG-001..004`)** | Regression suite | **4 / 4 FIXED** (`597d3ff`) | **4 / 4 FIXED** (hồi quy DB suite `29/29 PASS`) | Chi tiết [sprint2-open-bugs.md](sprint2-open-bugs.md) |

---

## 2. Checklist Nghiệm thu theo User Story (Sprint 2 — 11 US + Cổng Cư dân + Bổ sung UI)

| Mã US | Tiêu chí chấp nhận cốt lõi | Ca kiểm thử liên quan | Kết quả thực tế | Trạng thái | Ngày & Phiên bản đã kiểm | Bằng chứng |
|---|---|---|---|---|---|---|
| **US-006** | Cấu hình đơn giá DV (`2.500–16.500`) & QL (`>= 7.000`), áp giá đầu kỳ, sửa giá không đổi hóa đơn cũ, ghi audit | `FTC-S2-01..03`, `23` | Đạt đủ unit, HTTP e2e, DB suite & smoke-test `/fees-campaigns` | **PASS** | 13/12 (`fa4ddbf`) | `feeRateService.js`, `s2-smoke-fa4ddbf-20261213.json` |
| **US-007** | Tạo/đóng đợt quỹ tự nguyện tách công nợ; đóng một chiều; lọc `activeOnly=true` + phân trang (`S2-BUG-004`) | `FTC-S2-04..05`, `40..42` | Đạt đủ unit, DB suite, sửa `S2-BUG-004` & smoke-test `/fees-campaigns` | **PASS** | 13/12 (`fa4ddbf`) | `campaignService.js`, `s2-smoke-fa4ddbf-20261213.json` |
| **US-008** | Preview ký HMAC 10 phút, sinh bảng thu kỳ hiện tại/tương lai, bỏ căn trống (`skipped`), chặn căn thiếu Chủ hộ (`blocked` 422 — `S2-BUG-002`), hủy/thay thế `revision` | `FTC-S2-06..07`, `28..29`, `31..33`, `38..39` | Đạt đủ unit, DB concurrency, sửa `S2-BUG-002` & smoke-test phát hành kỳ `2026-12` | **PASS** | 13/12 (`fa4ddbf`) | `billingService.js`, `sprint2.db.test.js` |
| **US-009** | Xem & in giấy báo phí đơn lẻ/lô A4/A5, bản hủy có dấu `Đã hủy chứng từ` | `FTC-S2-08`, `35`, `45` | Đã kiểm trực quan Chrome CDP trên 5 file CSS mới `fa4ddbf`: giấy báo A4 (`1/1` trang), A5 (`1/1` trang), biên lai hủy A5 (`1/1` trang rõ dấu `Đã hủy chứng từ` & lý do hủy); lô 10 trang đã kiểm trên `597d3ff` | **PASS** | 10/12 (`597d3ff`) · 13/12 (`fa4ddbf`) | `s2-smoke-fa4ddbf-20261213.json`, `test-report-s2.md` |
| **US-010** | Thu một phần/đủ phân bổ DV trước → QL sau (`500k -> 360k/140k`), giữ `idempotencyKey` qua 401/mất mạng (`S2-BUG-001`), VOID có lý do hoàn công nợ | `FTC-S2-09..11`, `20..22`, `34..37` | Đạt đủ unit, FE retry, DB replay **và đã diễn tập trực tiếp cắt phản hồi mạng sau commit trên trình duyệt Chrome CDP (`FTC-S2-37`)**: backend commit `100.000đ` (`201`) → cắt response (`ConnectionReset`) → UI giữ `bluemoon.pending.1.payment` → bấm `Thử lại đúng yêu cầu đang chờ` → tổng thu giữ đúng `600.000đ` (không trùng) | **PASS** | 13/12 (`fa4ddbf`) | `paymentService.js`, `s2-smoke-fa4ddbf-20261213.json` |
| **US-011** | Ghi nhận & VOID đóng góp quỹ (`QY-...`), idempotency, tách hoàn toàn công nợ bắt buộc | `FTC-S2-12`, `36`, `40..41` | Đạt đủ unit, DB suite `27/27` & UI | **PASS** | 13/12 (`fa4ddbf`) | `contributionService.js`, `sprint2.db.test.js` |
| **US-012** | Danh sách công nợ theo kỳ + nợ lũy kế kỳ trước, `totals` tính toàn tập lọc trước phân trang, không cộng bản hủy | `FTC-S2-13`, `34`, `44` | Đạt đủ DB suite & đã kiểm lọc `UNPAID`, `PARTIAL`, `PAID`, `search=050` trên giao diện `/billing` `fa4ddbf` | **PASS** | 13/12 (`fa4ddbf`) | `billingQueryService.js`, `s2-smoke-fa4ddbf-20261213.json` |
| **US-013** | Lịch sử giao dịch theo căn hộ gồm phí bắt buộc + đóng góp quỹ, giữ bản hủy & phiên bản v1/v2 | `FTC-S2-14`, `42`, `45` | Đạt đủ API, DB & smoke-test mở lịch sử + in lại biên lai hủy phòng `102` trên `/reports` | **PASS** | 13/12 (`fa4ddbf`) | `paymentService.js`, `ReportsAndHistoryPage.jsx` |
| **US-014** | Thống kê theo kỳ hóa đơn / tháng thực thu VN, xuất Excel 3 sheet + `sanitizeExcelCell()` chống Formula Injection | `FTC-S2-15`, `24`, `43..44` | Đạt đủ unit, DB suite, kiểm 2 chế độ `mode=period` & `mode=collection_month`, tải `.xlsx` hợp lệ (`8.781` bytes, `28,57 ms`) | **PASS** | 13/12 (`fa4ddbf`) | `reportService.js`, `s2-smoke-fa4ddbf-20261213.json` |
| **US-018** | Đổi vai trò 5 role (chỉ `ADMIN`), tăng `token_version` thu hồi phiên, bảo vệ `ADMIN` cuối, chặn đổi quyền khi `must_change_password = 1` (`S2-BUG-003`) | `FTC-S2-16..17`, `41` | Đạt đủ HTTP matrix `13/13`, DB concurrency `27/27` & sửa `S2-BUG-003` | **PASS** | 13/12 (`fa4ddbf`) | `accountService.js`, `sprint2-open-bugs.md` |
| **US-019** | Ghi `audit_logs` trong cùng transaction (lỗi audit rollback giao dịch), lọc theo `entityType`/thời gian, chỉ `ADMIN` xem | `FTC-S2-18..19`, `26` | Đạt đủ trigger rollback MySQL thật (`27/27`), audit S1 & S2 | **PASS** | 13/12 (`fa4ddbf`) | `auditLogService.js`, `billingRepository.js` |
| **Cổng Cư dân** | Suy hộ từ JWT → DB (chống IDOR `404`), chặn `403` khi hiệu lực `'Chuyển đi'`, tự đăng ký → BQT duyệt → xem `/` & `/my-bills` | `FTC-S2-25`, `42`, `45` | Đã kiểm E2E trình duyệt Chrome trên `fa4ddbf`: `cudan201` (phòng `201`) tự đăng ký tại `/login` → `ADMIN` duyệt tại `/resident-accounts` → đăng nhập mở `/` (`GET /api/auth/building-map` `200`, hiện căn `201 · 82 m² · 1.107.000đ`) và `/my-bills` (cô lập tuyệt đối, không thấy hộ khác) | **PASS** | 13/12 (`fa4ddbf`) | `residentBillingService.js`, `s2-smoke-fa4ddbf-20261213.json` |
| **Bổ sung UI (`dae30f8`/`fa4ddbf`)** | Trang tổng quan `/`, `/apartments`, `BuildingVisualizer`, `/fees-campaigns`, 5 file CSS Lovable | FE tests `28/28`, Chrome CDP 6/6 | Đạt đủ 6 kịch bản trình duyệt (`0` `consoleErrors`, `0` `pageErrors`, `28` SVG trên `/apartments`, chuyển chế độ Mặt cắt / Danh sách sạch) | **PASS** | 13/12 (`fa4ddbf`) | `s2-smoke-fa4ddbf-20261213.json` |

---

## 3. Đối chiếu Đầy đủ 48 Ca Kiểm thử Chức năng (`FTC-S2-01`..`48`)

| Nhóm / Mã TC | Trạng thái chốt | Cập nhật từ mốc `08/12` → `10/12` → `13/12 (fa4ddbf)` |
|---|---|---|
| `FTC-S2-01`..`07` | **PASS** (7/7) | Đạt hoàn toàn ở unit, HTTP e2e `13/13`, MySQL 8.0.46 DB suite `27/27` và smoke-test `/fees-campaigns` |
| `FTC-S2-08`, `35`, `45` (In giấy báo / biên lai / A4-A5 / dấu hủy) | **PASS** (3/3) | Đã kiểm lô 10 trang A4/A5 trên `597d3ff` (10/12) và kiểm trực quan lại trên 5 file CSS mới `fa4ddbf` (13/12): giấy báo A4 (`1/1`), A5 (`1/1`), biên lai hủy A5 (`1/1` có dấu `Đã hủy chứng từ` + lý do hủy) |
| `FTC-S2-09`..`26`, `28`..`29`, `31`..`34`, `36`, `38`..`43` | **PASS** (31/31) | Đạt hoàn toàn; sửa triệt để `S2-BUG-001`..`004` và chạy xanh toàn bộ suite trực tiếp trên `fa4ddbf` ngày 13/12 |
| `FTC-S2-37` (Mất mạng sau commit trên trình duyệt thật) | **PASS** (1/1) | Đã diễn tập trực tiếp trên trình duyệt Chrome CDP ngày `13/12` (`fa4ddbf`): cắt response bằng `Fetch.failRequest(ConnectionReset)` sau khi server commit `100.000đ` (`201`) → UI giữ `bluemoon.pending.1.payment` → bấm `Thử lại đúng yêu cầu đang chờ` → tổng thu đúng `600.000đ`, không sinh giao dịch trùng |
| `FTC-S2-44` (Lọc công nợ / báo cáo / Excel cùng nguồn) | **PASS** (1/1) | Đã kiểm DB suite `27/27` và kiểm trực tiếp lọc `UNPAID`/`PARTIAL`/`PAID`/`search=050` trên `/billing`, 2 chế độ báo cáo (`period` & `collection_month`) và tải `.xlsx` (`8.781` bytes) trên `/reports` `fa4ddbf` |
| `FTC-S2-27` (Chuyển giao hộ A → B tách lịch sử & nợ) | **PASS (14/12)** | Đã nâng cấp `households.status` (`ACTIVE`/`CLOSED`), `active_apartment_id` & FK tự phục hồi — tách `household_id` khi đổi hộ, chặn `409` ghi biến động/thay hóa đơn trên hộ `CLOSED` (cô lập tuyệt đối nợ theo DEC-03) |
| `FTC-S2-30` (Lịch sử diện tích & sinh bù kỳ quá khứ) | **Ngoài phạm vi v1.0** | Chủ động bỏ theo `DEC-02` & `DEC-01` (dùng `area_snapshot` bất biến) |
| `FTC-S2-46` (Dark Mode + In PDF chuẩn sáng) | **PASS (14/12)** | `@media print` reset toàn bộ token tối về `#ffffff`/`#000000` (`printAndRouting.test.mjs`) |
| `FTC-S2-47` (Scale diện tích tầng & Heatmap ô chưa phát hành) | **PASS (14/12)** | `resolveBillingFocus` giữ `focusBill = null` khi click ô chưa phát hành, tự mở bộ lọc deep-link (`billingRequests.test.mjs`) |
| `FTC-S2-48` (`currentRate`, mô phỏng trực tiếp & diff đơn giá) | **PASS (14/12)** | `GET /api/fees/rates` trả `currentRate`, `PUT` ghi `beforeData`, UI mô phỏng trực tiếp và bỏ mục tiêu quỹ tự sinh (`sprint2Services.test.js`, `reviewHardening.test.mjs`) |

- **Tổng kết 48 FTC:** **47/47** ca trong phạm vi đã kiểm **PASS**; **1** ca ngoài phạm vi v1.0 theo `DEC-02` (`FTC-S2-30`).

### 3.1. Ma trận Kiểm tra 14 Trang Giao diện (`UX-S2-01`)
| Route | Trang | Điểm kiểm tra đã chốt (14/12) | Trạng thái |
|---|---|---|---|
| `/login` | `LoginPage.jsx` | Đăng nhập, khóa 5 lần sai, tự đăng ký cư dân (`PENDING`) | **PASS** |
| `/` (Staff) | `OverviewPage.jsx` | KPI tổng quan, liên kết nhanh sang `/billing`, `/apartments`, `/fees-campaigns` | **PASS** |
| `/` (Resident) | `ResidentHomePage.jsx` | Sơ đồ tòa nhà, thẻ đóng góp `VOIDED` hiện `Đã hủy`, nút CTA `.btn secondary` chuẩn | **PASS** |
| `/apartments` | `HomePage.jsx` | `BuildingVisualizer` tỷ lệ diện tích, modal thêm đóng ngay khi lưu, đổi tên phòng sync `residentsList` & tầng | **PASS** |
| `/residents` | `ResidentsPage.jsx` | CRUD nhân khẩu, đổi chủ hộ 1-click, lọc trạng thái VN, xuất Excel `danh-sach-nhan-khau.xlsx` | **PASS** |
| `/resident-accounts` | `IssueResidentAccountPage.jsx` | Header `.page-header` thẳng hàng, duyệt 1-click, cấp/reset MK, chỉ `ADMIN`/`BQT` | **PASS** |
| `/fees-campaigns` | `FeeRatesAndCampaignsPage.jsx` | Header `.page-header`, `currentRate` chuẩn ngày VN, mô phỏng trực tiếp, không có mục tiêu quỹ giả | **PASS** |
| `/billing` | `BillingAndDebtPage.jsx` | Heatmap ô trống không fallback sai phòng, `.row-pick` bảng hóa đơn sạch, đếm `UNPAID+PARTIAL`, in A4/A5 Dark Mode sạch | **PASS** |
| `/payments` | `PaymentsAndContributionsPage.jsx` | Header `.page-header`, thu phí/quỹ giữ `idempotencyKey` qua `401`/mất mạng, `VOID` hoàn nợ | **PASS** |
| `/reports` | `ReportsAndHistoryPage.jsx` | Header `.page-header`, thanh tỷ trọng Quỹ tự nguyện flex không bị cắt, xuất Excel 3 sheet | **PASS** |
| `/my-bills` | `ResidentBillsPage.jsx` | Cô lập theo hộ, giấy báo/biên lai in PDF chuẩn sáng cả khi bật Dark Mode | **PASS** |
| `/profile` | `ProfilePage.jsx` | Header `.page-header`, ép đổi mật khẩu tạm (`mustChangePassword`) | **PASS** |
| `/accounts` | `IssueAccountPage.jsx` | Header `.page-header`, hiển thị lỗi trong modal cấp tài khoản, đổi 5 vai trò | **PASS** |
| `/audit-logs` | `AuditLogsPage.jsx` | Header `.page-header`, hiển thị diff giá `beforeData → afterData` khi cập nhật đơn giá | **PASS** |

---

## 4. Giới hạn, Điểm Khuyến nghị & Checklist Trước Demo 25/12/2026

Các hạng mục smoke-test UI & in ấn đã hoàn tất ngày `13/12/2026`. Các điểm hardening nhẹ & vận hành còn lại trước buổi báo cáo **25/12/2026**:
1. **Đã hoàn thành smoke-test trên `fa4ddbf` (13/12/2026):**
   - [x] Chạy thử in PDF A4/A5 & biên lai hủy trên bộ CSS 5 file mới (`1/1` trang sạch, không dính navbar/modal).
   - [x] Diễn tập trọn luồng Cư dân tự đăng ký (`/login`) → BQT duyệt (`/resident-accounts`) → Cư dân đăng nhập xem `/` (`GET /api/auth/building-map` `200`) & `/my-bills`.
   - [x] Kiểm `BuildingVisualizer` (`/apartments`), lọc `/billing` & `/reports` (`FTC-S2-44`), và cắt phản hồi mạng sau commit (`FTC-S2-37`).
2. **Dọn cảnh báo & hardening nhẹ (đã hoàn tất ngày 13/12/2026):**
   - [x] Dọn sạch 9 cảnh báo `oxlint` (`0 errors, 0 warnings` trên 46 file: tách `utils/buildingHelpers.js`, nội bộ hóa `getInitials`, bọc `useMemo` ở `AuditLogsPage.jsx`, bỏ biến thừa `voluntaryCol` ở `ReportsAndHistoryPage.jsx`).
   - [x] Bổ sung `app.set("trust proxy", 1)` tại `backend/app.js` và bọc `escapeLike(q)` trong `backend/services/billingQueryService.js`.
3. **Môi trường Cloud Production (`CLOUD-S2-01`) & Chốt nộp:**
   - [ ] Sau khi push bản hardening 14/12 lên `main`, xác nhận CI pass và Render/Vercel auto-deploy đúng commit mới nhất; kiểm biến `CORS_ORIGIN`, `NODE_ENV=production`, `TRUST_PROXY_HOPS=2` (Render sau Vercel Edge).
   - [ ] Các số liệu hiệu năng (`p95 = 8,01 ms`) và backup/restore (`430,85 ms`) là kết quả đo trên MySQL 8.0.46 local (không dùng để cam kết độ trễ mạng Cloud).
   - [x] Đồng bộ toàn bộ thư mục `docs/` và thư mục Google Drive `BlueMoon_Documents_v3_Final_2026-12-13` (đã dọn file thừa và bổ sung tài liệu tổng quan; chờ owner hạ quyền link công khai từ `writer` → `reader` và chia sẻ cho `vthgiang@gmail.com`).

---

## 5. Xác nhận Nghiệm thu (Điền khi Demo trên lớp)

| Hạng mục | Thông tin |
|---|---|
| Ngày báo cáo / nghiệm thu dự kiến | `25/12/2026` |
| Phiên bản chốt kiểm chứng | Nhánh `main` — commit mã nguồn `b5cc405` (`14/12/2026`, bằng chứng [s2-final-verification-20261214.json](evidence/s2-final-verification-20261214.json)) + kế thừa smoke-test Chrome CDP `fa4ddbf` (`13/12/2026`) |
| Giảng viên / Client xác nhận | `[Chờ xác nhận buổi báo cáo 25/12/2026]` |
| Kết luận nghiệm thu | `[Chờ kết quả buổi báo cáo 25/12/2026]` |
