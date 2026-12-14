# PHÂN TÍCH KIẾN TRÚC 5 MỨC & KIỂM CHỨNG HỆ THỐNG BLUEMOON SE09

> **Môn học:** IT3180 — Nhập môn Công nghệ Phần mềm | **Nhóm:** SE09 | **Phiên bản:** Final v3 (`main` · commit `b5cc405` · `14/12/2026`)

| Thông số Hồ sơ Kiến trúc | Giá trị Chính thức (Baseline Final v3) |
|---|---|
| Tên hệ thống | Phần mềm Quản lý Thu phí Chung cư BlueMoon SE09 (Web Client–Server) |
| Phạm vi chức năng | 19 User Stories (8 US Sprint 1 + 11 US Sprint 2) + Cổng tra cứu tài chính Cư dân |
| Mô hình dữ liệu | MySQL 8 — 11 bảng chính thức (5 bảng S1 + 6 bảng S2), FK ON DELETE RESTRICT |
| Phân quyền RBAC | 5 vai trò: ADMIN, BQT, ACCOUNTANT, TREASURER, RESIDENT |
| Bộ hiện vật sơ đồ | 10 file nguồn .drawio (gồm State_Diagrams.drawio và tab ARCHIVE 24/11) · 25 sơ đồ SVG & PNG |
| Kiểm chứng kỹ thuật | 89/89 Unit BE · 14/14 HTTP e2e · 29/29 MySQL 8.0.46 DB · 38/38 FE · oxlint 0 errors / 0 warnings |


## 0. Tổng quan


### 0.1 Bộ hoạt động và phương pháp phân tích kiến trúc 5 mức

Tài liệu này áp dụng quy trình Phân tích & Khôi phục Kiến trúc 5 mức gồm 6 bước theo chuẩn môn học IT3180 nhằm bảo đảm sự nhất quán tuyệt đối giữa bài toán nghiệp vụ Ban Quản trị (BQT) chung cư BlueMoon, thiết kế UML 2.5 / ERD và mã nguồn triển khai thực tế trên nhánh main (commit b5cc405 · 14/12/2026).

- **Bước 0 — Tổng quan:** Chốt bộ quyết định kiến trúc DEC-01..DEC-11, phạm vi v1.0, hình 'The Image of New Systems', 19 User Stories + Cổng Cư dân và NFR nghiệm thu.
- **Bước 1 — Mức Hệ thống (System Architecture):** Xác định ranh giới hệ thống BlueMoon SE09, 4 nhóm tác nhân (ADMIN, BQT, Kế toán/Thủ quỹ, Cư dân) và các hệ thống ngoài (In PDF A4/A5, Excel, Cloud Vercel/Render/MySQL, CI/CD).
- **Bước 2 — Mức Phân hệ (Subsystem Architecture):** Phân rã hệ thống thành 7 phân hệ nghiệp vụ (SUB-01..SUB-07) cùng trục nền tảng dùng chung & kiểm toán (Cross-Cutting Spine), đối chiếu bằng 5 sơ đồ Activity Swimlane chuẩn 8 bước.
- **Bước 3 — Mức Thành phần (Component Architecture):** Mô hình hóa tầng Frontend React 19 SPA, Backend Express 5 ESM (routes, middlewares, 14 services, patterns, 4 repositories), shared/businessDate.mjs và các hợp đồng giao tiếp đồng thời (JWT, HMAC previewToken, Idempotency Key).
- **Bước 4 — Mức Nút triển khai (Node Architecture):** Khôi phục cấu hình triển khai Production (Browser -> Vercel Edge Rewrite -> Render Node.js 22 -> Managed MySQL 8 TLS), pipeline CI/CD GitHub Actions và môi trường kiểm thử DB cô lập (*_s2_test).
- **Bước 5 — Mức Chương trình (Program Architecture):** Trình bày 11 thực thể miền & enumerations, cấu trúc phân tầng hàm/module, hai mẫu thiết kế Strategy & Observer (GoF) và thiết kế CSDL 11 bảng chuẩn Crow's Foot với các bất biến tài chính.
- **Bước 6 — Kiểm chứng Kiến trúc (Architecture Review):** Tổng hợp kết quả kiểm thử tự động thực chứng, xử lý lỗi S2-BUG-001..004, rà soát các điểm tồn đọng nhỏ tồn đọng nhẹ trên main và đánh giá chất lượng theo ISO/IEC 25010.


### 0.2 Các quyết định kiến trúc (DEC-01..DEC-11 & đồng bộ Web Client–Server)

> **Quyết định nền tảng về kiến trúc triển khai (Web Client–Server thay cho Java Desktop):** Tài liệu đề bài gốc từng gợi ý khả năng làm ứng dụng desktop Java kết nối MySQL. Ngay từ giai đoạn khởi tạo dự án (W02 Agile Plan / WBS / 2026-11-04), nhóm SE09 đã thống nhất chuyển sang kiến trúc Web Client–Server (React 19 SPA + Express 5 ESM + MySQL 8) để vừa lưu trữ tập trung trên MySQL, vừa hỗ trợ BQT/Kế toán làm việc đa thiết bị, in ấn HTML/CSS A4/A5 tức thì và mở Cổng tra cứu cho Cư dân trên di động 390px.

| Mã | Quyết định kiến trúc & quy tắc nghiệp vụ đã chốt | Trạng thái | Ảnh hưởng sơ đồ & mã nguồn |
|---|---|---|---|
| DEC-01 | Tính phí trọn tháng theo hộ đang ở/diện tích hiện tại đầu kỳ và đơn giá hiệu lực; không prorata; bỏ căn trống; không sinh bù kỳ quá khứ. | Đã chốt | billingService.js, SEQ_02, ACT_02 |
| DEC-02 | Loại bỏ bảng apartment_area_versions trong v1.0; chốt bất biến area_snapshot trên apartment_bills khi phát hành. | Thay thế | ERD_01/02 (11 bảng), apartment_bills |
| DEC-03 | Không tách lịch sử chuyển hộ A->B trong v1.0; giữ mô hình 1 hộ/căn (UNIQUE apartment_id), chỉ đổi đại diện trong cùng hộ. | Không chọn v1.0 | households, bỏ flow Transfer cũ |
| DEC-04 | Tiền VND nguyên; phân bổ tự động Phí Dịch vụ trước -> Phí Quản lý sau; thu 1 phần/đủ cho từng hóa đơn; cấm thu vượt nợ. | Đã chốt | paymentService.js, ERD_02, SEQ_03 |
| DEC-05 | Hủy thu nhầm bằng VOID có lý do bắt buộc; hủy & thay thế hóa đơn bằng revision + replaces_bill_id (chặn nếu còn payment VALID). | Đã chốt | SEQ_04, ACT_02, ACT_03, active_apartment_id |
| DEC-06 | 5 vai trò RBAC (ADMIN, BQT, ACCOUNTANT, TREASURER, RESIDENT); audit cùng transaction; đổi quyền tăng token_version; bảo vệ ADMIN cuối. | Đã chốt | financial.js allow(), SEQ_01, ACT_05 |
| DEC-07 | Cư dân chỉ xem hóa đơn/biên lai/quỹ của chính hộ mình suy từ JWT -> DB (chống IDOR); chuyển đi bị chặn 403 toàn bộ /api/me/*. | Đã chốt | residentBillingService.js, SEQ_05 |
| DEC-08 | Quỹ tự nguyện tách rời công nợ bắt buộc; chỉ thu khi OPEN & trong [start, end] VN & căn hộ còn cư dân; đóng một chiều; VOID có lý do. | Đã chốt | campaignService/contributionService, SEQ_06 |
| DEC-09 | Chuẩn hóa api-contract-s2.md: camelCase JSON, tiền số nguyên, ngày YYYY-MM-DD, totals toàn tập lọc trước phân trang, Cache-Control: no-store. | Đã chốt | sprint2Routes.js, billingRepository.js |
| DEC-10 | Nghiệm thu hiệu năng gọn (100 căn, 400 NK, 6 kỳ, 1.000 khoản thu, 3 phiên): p95 API < 2s, sinh kỳ/Excel < 10s, kiểm 2 người thu đồng thời & restore. | Đã chốt | s2-performance.json, s2-backup-restore.json |
| DEC-11 | Bộ dữ liệu chuẩn đối chiếu: Bộ A 90m²×(4.000+7.000)=990.000đ; Bộ B 60m²×(6.000+7.500)=810.000đ, thu 500.000đ -> 360.000 DV / 140.000 QL. | Đã chốt | test-report-s2.md, unit/DB tests |


### 0.3 Phạm vi, giả định và giới hạn (v1.0 vs ngoài phạm vi)

- **Trong phạm vi v1.0 (đã hoàn thiện):** Toàn bộ 8 US Sprint 1 (US-001..005, US-015..017), 11 US Sprint 2 (US-006..014, US-018..019) và Cổng tài chính Cư dân (6 endpoint /api/me/*).
- **Ngoài phạm vi v1.0 (dành cho v2.0):** Phí gửi xe theo phương tiện (70.000đ xe máy, 1.200.000đ ô tô), phí tiện ích điện/nước/internet bên thứ 3 (US-020, US-021), bảng apartment_area_versions (DEC-02), chuyển giao hộ A->B tách nợ (DEC-03) và thanh toán cổng trực tuyến tự động.
- **Giả định vận hành:** Mọi mốc ngày nghiệp vụ (hiệu lực tạm trú/tạm vắng/chuyển đi, tháng hóa đơn, phạm vi mở đợt quỹ, biên tháng thực thu) tính nhất quán theo múi giờ Việt Nam Asia/Ho_Chi_Minh (UTC+7) qua shared/businessDate.mjs, trong khi MySQL connection lưu TIMESTAMP UTC (+00:00).


### 0.4 Đầu vào: The Image of New Systems, User Stories & NFR

Hình tổng cảnh hệ thống dưới đây ('The Image of New Systems' của BlueMoon SE09) mô tả trực quan ranh giới giữa 4 nhóm người dùng, cổng bảo mật HTTPS/JWT, lõi phần mềm Web Client–Server + MySQL 8 và các hệ thống tương tác bên ngoài.

![Hình 1 — The Image of New Systems — Kiến trúc Mức 1 BlueMoon SE09 (ARCH_01_System_Context)](../So_do/PNG/ARCH_01_System_Context.png)
*Hình 1 — The Image of New Systems — Kiến trúc Mức 1 BlueMoon SE09 (ARCH_01_System_Context) (`So_do/PNG/ARCH_01_System_Context.png`)*

| Nhóm chức năng / Phi chức năng | Mã US / NFR | Nội dung cốt lõi & Tiêu chí chấp nhận |
|---|---|---|
| Sprint 1 — Tài khoản & Xác thực | US-015, US-016, US-017 | ADMIN cấp tài khoản BQT/Cư dân; đăng nhập JWT có khóa 5 lần sai (423); cập nhật hồ sơ & đổi mật khẩu (chặn nếu chưa đổi MK tạm). |
| Sprint 1 — Căn hộ & Cư trú | US-001..US-005 | Quản lý căn hộ/diện tích, hộ gia đình, nhân khẩu, tìm kiếm nhanh, biến động Tạm trú/Tạm vắng/Chuyển đi theo ngày VN & xuất Excel có lọc. |
| Sprint 2 — Đơn giá & Phát hành phí | US-006, US-008, US-009 | Cấu hình đơn giá DV (2.500–16.500 đ/m²) & QL (>= 7.000 đ/m²); xem trước previewToken 10p; phát hành lô hóa đơn & in giấy báo A4/A5. |
| Sprint 2 — Thu phí, Công nợ & Hủy/Thay | US-010, US-012, US-013 | Thu 1 phần/đủ phân bổ DV->QL; idempotencyKey chống thu trùng; tra cứu công nợ & lịch sử; VOID khoản thu & cancel/replace hóa đơn. |
| Sprint 2 — Quỹ tự nguyện & Báo cáo | US-007, US-011, US-014 | Tạo/đóng đợt vận động; ghi/hủy ủng hộ QY tách công nợ; thống kê theo kỳ hóa đơn / tháng thực thu & xuất XLSX 3 sheet an toàn. |
| Sprint 2 — Phân quyền, Audit & Portal | US-018, US-019, DEC-07 | Đổi vai trò 5 role thu hồi phiên; nhật ký audit_logs cùng TX; cổng Cư dân /api/me/* chống IDOR và thu hồi 403 khi Chuyển đi. |
| Yêu cầu phi chức năng (NFR) | DEC-10, Bảo mật, In ấn | p95 < 2s, sinh kỳ/Excel < 10s (100 căn/400 NK/1.000 khoản); rate-limit login; mask CCCD; chống Formula Injection Excel; in A4/A5 sạch sẽ. |


## 1. Bước 1 — Kiến trúc Mức Hệ thống (System Architecture)


### 1.1 Kiến trúc mức hệ thống và ngữ cảnh tương tác

Ở Mức 1 (System Architecture), BlueMoon SE09 vận hành theo mô hình Client–Server 3 tầng qua giao thức HTTPS. Tác nhân bên ngoài tương tác duy nhất qua trình duyệt React SPA; mọi luồng nghiệp vụ từ 4 luồng đề bài gốc (Đăng ký/Cấp tài khoản, Tạo khoản thu, Thu phí, Thống kê) đến 19 User Stories và Cổng Cư dân đều đi qua cổng API thống nhất /api/* được bảo vệ bởi JWT, kiểm tra token_version và kiểm soát mật khẩu tạm.

![Hình 2 — Use Case Tổng quan Hệ thống — 5 Tác nhân & Toàn bộ Phạm vi 19 US + Cổng Cư dân](../So_do/PNG/UC_00_TongQuan_HeThong.png)
*Hình 2 — Use Case Tổng quan Hệ thống — 5 Tác nhân & Toàn bộ Phạm vi 19 US + Cổng Cư dân (`So_do/PNG/UC_00_TongQuan_HeThong.png`)*


### 1.2 Khôi phục và đối chiếu mức hệ thống với mã nguồn thực tế

| Thành phần Mức 1 | Hiện vật mã nguồn thực tế đối chiếu | Vai trò & Ranh giới trách nhiệm |
|---|---|---|
| Cổng định tuyến HTTPS /api/* | vercel.json (rewrites), frontend/src/services/api.js | Điều hướng mọi request /api/(.*) từ domain Vercel về backend Render (it3180-2026-1-nhom9.onrender.com) và phục vụ SPA fallback /(.*)->/index.html. |
| Ứng dụng Client (Web SPA) | frontend/src/App.jsx, layouts/, contexts/AuthProvider.jsx (authContext.js, useAuth.js) | Phân tuyến riêng biệt màn hình nhân sự BQT/Kế toán/Thủ quỹ/ADMIN với OverviewPage (/) / HomePage (/apartments) với ResidentHomePage (/) & ResidentBillsPage (/my-bills) dựa theo vai trò trong JWT. |
| Cổng bảo mật Express & Middleware | backend/app.js, middlewares/auth.js, rateLimit.js | Thiết lập header an toàn (X-Frame-Options: DENY, nosniff), CORS allowlist, loginRateLimit (20 req/5p), xác thực JWT HS256 & token_version. |
| Lõi CSDL Tập trung | backend/config/database.js, sprint2Migration.js | Quản trị pool MySQL 8 (UTC +00:00), tự chạy DDL idempotent khi khởi động và chặn ghi đè trên schema cũ không tương thích. |


## 2. Bước 2 — Kiến trúc Mức Phân hệ (Subsystem Architecture)


### 2.1 Kiến trúc phân rã 7 phân hệ nghiệp vụ và trục kiểm toán

Từ kiến trúc hệ thống ở Bước 1, hệ thống được phân rã thành 7 phân hệ nghiệp vụ có ranh giới sở hữu bảng dữ liệu rành mạch, kết hợp cùng 1 trục nền tảng dùng chung & kiểm toán (Cross-Cutting Spine) bảo đảm mọi phân hệ tuân thủ chung chuẩn quyền, ngày nghiệp vụ VN, giao dịch khóa dòng và audit_logs.

![Hình 3 — Kiến trúc Mức 2 — Phân rã 7 Phân hệ Nghiệp vụ & Trục Kiểm toán Dùng chung](../So_do/PNG/ARCH_02_Subsystem_Architecture.png)
*Hình 3 — Kiến trúc Mức 2 — Phân rã 7 Phân hệ Nghiệp vụ & Trục Kiểm toán Dùng chung (`So_do/PNG/ARCH_02_Subsystem_Architecture.png`)*

| Mã phân hệ | Tên phân hệ & Services đại diện | Bảng DB sở hữu | Quy tắc ranh giới cốt lõi |
|---|---|---|---|
| SUB-01 | Xác thực, Tài khoản & RBAC (authService, accountService, residentAccountService) | users | Cấp TK nhân sự/cư dân (mask CCCD), khóa 423 sau 5 lần sai, tăng token_version khi đổi vai trò/đổi MK, bảo vệ ADMIN cuối. |
| SUB-02 | Căn hộ, Hộ/Nhân khẩu & Cư trú (apartmentService, residentService) | apartments, households, residents, residency_events | Giữ mô hình 1 hộ/căn (DEC-03); tính hiệu lực cư trú theo ngày VN; khi Chủ hộ/cư dân 'Chuyển đi' tự thu hồi JWT cư dân. |
| SUB-03 | Đơn giá & Phát hành Bảng thu (feeRateService, billingService, billingQueryService) | fee_rate_configs, apartment_bills | Phát hành bằng previewToken HMAC 10p; phân tách skipped[] (trống) với blocked[] (thiếu Chủ hộ -> 422); hỗ trợ cancel/replace v(n+1). |
| SUB-04 | Thu phí Bắt buộc & Hủy thu VOID (paymentService) | fee_payments (+ cập nhật apartment_bills) | Phân bổ DV trước -> QL sau (DEC-04); idempotencyKey + request_fingerprint; cấm thu vượt nợ; VOID bắt buộc lý do & tính lại công nợ. |
| SUB-05 | Quỹ Đóng góp Tự nguyện (campaignService, contributionService) | voluntary_campaigns, voluntary_contributions | Tách công nợ bắt buộc 100% (DEC-08); chỉ thu khi OPEN trong khoảng ngày VN & căn còn cư dân; đóng một chiều; hỗ trợ VOID sau đóng. |
| SUB-06 | Báo cáo, Thống kê, In ấn & Excel (reportService, exportCollectionReport) | Đọc tổng hợp S1/S2 | Phân tách chế độ kỳ hóa đơn vs tháng thực thu VN; xuất XLSX 3 sheet + sanitizeExcelCell; in A4/A5 kèm dấu ĐÃ HỦY. |
| SUB-07 | Cổng Tra cứu Tài chính Cư dân (residentBillingService) | Đọc theo resident_id -> household_id | Chống IDOR tuyệt đối: suy hộ từ JWT->DB, sai hộ trả 404, cư dân 'Chuyển đi' trả 403, ẩn danh sách đóng quỹ hộ khác. |
| Cross-Cutting | Audit Observer, Bảo mật & Shared Date (auditLogService, financial.js, businessDate.mjs) | audit_logs | Mọi đột biến tài chính/vai trò ghi audit_logs trong cùng transaction; lỗi audit tự rollback toàn bộ nghiệp vụ. |


### 2.2 Khôi phục luồng nghiệp vụ liên phân hệ (Activity Diagram chuẩn 8 bước)

Để minh họa luồng xử lý xuyên suốt giữa các tác nhân và các phân hệ theo đúng 8 bước thiết kế Activity Diagram (Actor -> Hành động -> Phân rã -> Nút quyết định [guard] -> Swimlane -> Start/End -> Kết nối -> Review), bộ v3 bổ sung đầy đủ cả 4 luồng nghiệp vụ trọng tâm của đề bài.

![Hình 4 — Activity Swimlane Luồng 1 — Cấp Tài khoản, Đăng nhập Bảo mật & Phân quyền RBAC (US-015..018)](../So_do/PNG/ACT_05_Account_Auth_RBAC.png)
*Hình 4 — Activity Swimlane Luồng 1 — Cấp Tài khoản, Đăng nhập Bảo mật & Phân quyền RBAC (US-015..018) (`So_do/PNG/ACT_05_Account_Auth_RBAC.png`)*

![Hình 5 — Activity Swimlane Luồng 2 — Xem trước, Phát hành Bảng thu & Hủy/Thay Hóa đơn (S2-BUG-002 Fix)](../So_do/PNG/ACT_02_Billing_Generate_Replace.png)
*Hình 5 — Activity Swimlane Luồng 2 — Xem trước, Phát hành Bảng thu & Hủy/Thay Hóa đơn (S2-BUG-002 Fix) (`So_do/PNG/ACT_02_Billing_Generate_Replace.png`)*

![Hình 6 — Activity Swimlane Luồng 3 — Thu phí, Phân bổ DV->QL, Giữ Idempotency Key (S2-BUG-001) & Hủy Thu (VOID)](../So_do/PNG/ACT_03_Payment_Retry_Void.png)
*Hình 6 — Activity Swimlane Luồng 3 — Thu phí, Phân bổ DV->QL, Giữ Idempotency Key (S2-BUG-001) & Hủy Thu (VOID) (`So_do/PNG/ACT_03_Payment_Retry_Void.png`)*

![Hình 7 — Activity Swimlane Luồng 4 — Quỹ Tự nguyện (US-007, US-011) & Cổng Tra cứu Cư dân (DEC-07/08)](../So_do/PNG/ACT_04_Voluntary_And_Resident.png)
*Hình 7 — Activity Swimlane Luồng 4 — Quỹ Tự nguyện (US-007, US-011) & Cổng Tra cứu Cư dân (DEC-07/08) (`So_do/PNG/ACT_04_Voluntary_And_Resident.png`)*


### 2.3 Đối chiếu phân hệ với User Stories và nguyên tắc tách bạch

| Phân hệ | User Stories bao phủ | Nguyên tắc tách bạch & kiểm chứng kiến trúc |
|---|---|---|
| SUB-01 | US-015, US-016, US-017, US-018 | Độc lập hoàn toàn với công nợ; thay đổi vai trò/mật khẩu thu hồi token ngay trong transaction (S2-BUG-003 đã vá). |
| SUB-02 | US-001, US-002, US-003, US-004 | Là nguồn chân lý duy nhất về trạng thái cư trú; phát sự kiện qua domainEventBus thay vì nhúng logic audit vào repository. |
| SUB-03 & SUB-04 | US-006, US-008, US-009, US-010, US-012, US-013 | Không sửa trực tiếp diện tích/cư dân (chỉ snapshot bất biến khi phát hành); chặn mọi thao tác xóa bản ghi tài chính bằng RESTRICT. |
| SUB-05 | US-007, US-011 | Không chạm bảng apartment_bills hay fee_payments; chứng từ dùng prefix QY- tách biệt hoàn toàn với BL- của SUB-04. |
| SUB-06 & SUB-07 | US-005, US-014, Cổng Cư dân | Read-only đối với nghiệp vụ tài chính; tổng hợp totals trên toàn tập dữ liệu lọc trước phân trang (DEC-09). |


## 3. Bước 3 — Kiến trúc Mức Thành phần (Component Architecture)


### 3.1 Kiến trúc thành phần Client–Server phân tầng

Ở Mức 3, mỗi phân hệ được hiện thực hóa thành các thành phần phần mềm cụ thể trên Frontend (React 19, Vite 8, React Router 7) và Backend (Node.js 22, Express 5 ESM) theo nguyên tắc phụ thuộc một chiều: Presentation -> Security/Routing -> Services/Strategies/Observers -> Repositories -> MySQL 8 Pool, cùng module shared/businessDate.mjs dùng chung giữa trình duyệt và máy chủ.

![Hình 8 — UML Component Diagram — Kiến trúc Thành phần Client–Server BlueMoon SE09](../So_do/PNG/COMP_01_System_Architecture.png)
*Hình 8 — UML Component Diagram — Kiến trúc Thành phần Client–Server BlueMoon SE09 (`So_do/PNG/COMP_01_System_Architecture.png`)*


### 3.2 Khôi phục kiến trúc thành phần từ mã nguồn thực tế

| Tầng thành phần | Thư mục & Module thực tế trong repository | Trách nhiệm kỹ thuật |
|---|---|---|
| Frontend Pages & Components | frontend/src/pages/ (14 Page components / 13 Routes, gồm OverviewPage & ResidentBillsPage), components/billing/ (BillPanel, CollectionForm, ContributionForm, PrintDialog...) | Hiển thị danh sách lọc trung tâm, giữ ngữ cảnh dòng thao tác, hỗ trợ responsive Mobile 390px và mẫu in @media print A4/A5. |
| Frontend State & Retry Helper | frontend/src/contexts/AuthProvider.jsx (authContext.js, useAuth.js), hooks/useFinancialQuery.js, services/billingRequests.mjs, services/api.js | Lưu JWT trong sessionStorage, lắng nghe 401 toàn cục, giữ pendingIntent idempotencyKey qua reload/401/mất mạng (S2-BUG-001). |
| Shared Domain Utility | shared/businessDate.mjs (nhúng tại cả Frontend & Backend) | Tính ngày và kỳ hiện tại theo Asia/Ho_Chi_Minh (UTC+7), loại bỏ hoàn toàn sai lệch múi giờ giữa client và server. |
| Backend Routes & Middlewares | backend/api/routes/ (6 cụm route files (+ GET /api/auth/building-map)), middlewares/ (auth.js, rateLimit.js), validators/ (4 files) | Định tuyến /api/*, xác minh JWT + token_version, rate limit đăng nhập, gán Cache-Control: no-store cho toàn bộ endpoint S2. |
| Backend Services & Helpers | backend/services/ (14 service files) & helpers/ (financial.js, AppError.js, debug.js) | Thực thi nghiệp vụ, kiểm quyền allow(actor, roles) trên mọi điểm vào, tính toán BigInt areaFee, SHA-256 fingerprint, sanitizeExcelCell. |
| GoF Patterns & EventBus | backend/strategies/ (feeCalculationStrategy.js, collectionReportExportStrategy.js), observers/domainEventBus.js | Tách công thức tính phí & định dạng sheet báo cáo theo Strategy Pattern; ghi nhận audit biến động S1 theo Observer Pattern. |
| Repositories & DB Config | backend/repositories/ (user, apartment, resident, billing Repository), config/database.js, sprint2Migration.js | Truy vấn parameterized mysql2, cung cấp resolveEffectiveResidencyStatus(), paginated() kèm totals trước LIMIT/OFFSET, recordAuditInTransaction(). |


### 3.3 Đối chiếu trách nhiệm thành phần và kiểm soát phụ thuộc

- **Kiểm soát quyền phòng thủ theo chiều sâu:** Không chỉ chặn ở router middleware (requireAuth, requireAdmin, requirePasswordChanged), mọi hàm trong tầng service đều gọi tường minh allow(actor, allowedRoles) cho cả thao tác ghi, đọc và nhánh replay idempotency.
- **Cô lập dữ liệu tầng Repository:** Không có truy vấn SQL trực tiếp trong component UI hoặc validator; mọi giao dịch tài chính chạy trong transaction(async (c) => ...) và tuân thủ thứ tự khóa FOR UPDATE nhất quán để tránh deadlock.
- **Tách biệt hoàn toàn Sprint 1 & Sprint 2 routes:** 5 cụm route S1 giữ nguyên tính ổn định regression; toàn bộ endpoint S2 gom vào sprint2Routes.js sử dụng adapter json(run, status) tự trả HTTP 200 khi result.replayed === true.


### 3.4 Cơ chế giao tiếp, hợp đồng API và bảo toàn giao dịch

Các sơ đồ Sequence dưới đây đối chiếu cơ chế giao tiếp giữa thành phần ở mức từng thông điệp HTTP/SQL thực tế cho 3 luồng giao dịch phức tạp nhất: Preview/Phát hành hóa đơn, Thu phí chống trùng lặp và Quỹ tự nguyện.

![Hình 9 — UML Sequence — Cơ chế Preview Token HMAC 10 phút & Phát hành Bảng thu Nguyên tử](../So_do/PNG/SEQ_02_Preview_Generate_Bills.png)
*Hình 9 — UML Sequence — Cơ chế Preview Token HMAC 10 phút & Phát hành Bảng thu Nguyên tử (`So_do/PNG/SEQ_02_Preview_Generate_Bills.png`)*

![Hình 10 — UML Sequence — Phân bổ DV->QL, Khóa FOR UPDATE & Giữ Idempotency Key qua 401/Mất mạng](../So_do/PNG/SEQ_03_Payment_Idempotent.png)
*Hình 10 — UML Sequence — Phân bổ DV->QL, Khóa FOR UPDATE & Giữ Idempotency Key qua 401/Mất mạng (`So_do/PNG/SEQ_03_Payment_Idempotent.png`)*

![Hình 11 — UML Sequence — Tạo Đợt Quỹ, Ghi Đóng góp Idempotent, VOID & Đóng Đợt Một Chiều](../So_do/PNG/SEQ_06_Voluntary_Fund.png)
*Hình 11 — UML Sequence — Tạo Đợt Quỹ, Ghi Đóng góp Idempotent, VOID & Đóng Đợt Một Chiều (`So_do/PNG/SEQ_06_Voluntary_Fund.png`)*


## 4. Bước 4 — Kiến trúc Mức Nút triển khai (Node Architecture)


### 4.1 Kiến trúc hạ tầng Production, CI/CD và Môi trường kiểm thử cô lập

Ở Mức 4 (Node Architecture), hệ thống vận hành trên 3 nhóm nút vật lý/đám mây: nút trình duyệt người dùng đầu cuối, cụm cloud Production (Vercel Edge + Render Web Service Node 22 + Managed MySQL 8 TLS) và cụm Local Dev + Database Test cô lập kết hợp GitHub Actions CI/CD.

![Hình 12 — UML Deployment Diagram — Hạ tầng Production (Vercel + Render + MySQL 8), CI/CD & Local Dev](../So_do/PNG/DEPLOY_01_Production_Local.png)
*Hình 12 — UML Deployment Diagram — Hạ tầng Production (Vercel + Render + MySQL 8), CI/CD & Local Dev (`So_do/PNG/DEPLOY_01_Production_Local.png`)*

| Nút triển khai (Node) | Loại môi trường & Công nghệ | Artifact triển khai & Cấu hình kết nối |
|---|---|---|
| Trình duyệt Client | «device» Desktop & Mobile 390px (Chrome / Safari) | BlueMoon SPA; lưu JWT ở sessionStorage, pendingIntent ở localStorage; hỗ trợ CSS @media print xuất PDF A4/A5. |
| Vercel Edge Network | «cloud hosting» Static CDN + Proxy Rewrite | Phục vụ frontend/dist; cấu hình vercel.json rewrite /api/(.*) sang Render backend (ẩn CORS phức tạp trên domain chính). |
| Render Web Service | «executionEnvironment» Node.js 22 LTS (Express 5 ESM) | bluemoon-se09-backend; đọc env JWT_SECRET, CORS_ORIGIN, DB_HOST, DB_SSL; tự chạy migrate() + migrateSprint2() khi boot; graceful shutdown SIGTERM. |
| Managed MySQL 8 / TiDB | «database server» Cloud MySQL 8 (TCP 3306 + TLS) | Schema bluemoon_se09 (11 bảng); ép connection timezone '+00:00', dateStrings: ['DATE'], xác minh chứng chỉ DB_SSL_CA. |
| GitHub Actions CI/CD | «CI/CD platform» ubuntu-latest · Node 22 | ci.yml chạy 83 Unit + 13 HTTP e2e + oxlint + 28 FE tests + Vite build trên push/PR; deploy-vercel.yml triển khai tự động nhánh main. |
| Môi trường Local & Test DB | «workstation» macOS/Windows + MySQL 8.0.46 | Vite dev (:5174 proxy /api -> :3001); các DB *_s2_test cô lập kèm guard ALLOW_TEST_DB_RESET=yes chống reset nhầm DB demo. |


### 4.2 Khôi phục cấu hình triển khai từ tệp hạ tầng thực tế

- **Proxy thống nhất tại vercel.json:** Frontend trên Vercel gọi đường dẫn tương đối /api/* và được Edge Network chuyển tiếp về https://it3180-2026-1-nhom9.onrender.com/api/$1, đồng thời rewrite /(.*) về /index.html cho React Router.
- **Cấu hình CORS & Security Headers tại backend/app.js:** Cho phép defaultOrigin https://bluemoon-pied.vercel.app cùng danh sách mở rộng từ biến môi trường CORS_ORIGIN; tắt x-powered-by; giới hạn payload JSON 1MB.
- **Bảo vệ dữ liệu khi kiểm thử tại backend/tests/:** Các bộ kiểm thử DB thật (test:db, test:perf, backupRestore.mjs) chỉ chạy trên tên DB kết thúc bằng _s2_test hoặc biến ALLOW_TEST_DB_RESET=yes để bảo vệ tuyệt đối DB demo và Cloud.


### 4.3 Đối chiếu NFR vận hành, hiệu năng và phục hồi (DEC-10)

Theo bằng chứng thực đo trong docs/evidence/s2-performance.json và docs/evidence/s2-backup-restore.json trên MySQL 8.0.46 (quy mô fixture DEC-10: 100 căn hộ, 400 nhân khẩu, 6 kỳ, 600 hóa đơn, 1.000 khoản thu, 3 phiên làm việc đồng thời), toàn bộ chỉ tiêu hiệu năng và sao lưu/khôi phục đều vượt xa ngưỡng mục tiêu:

| Chỉ tiêu NFR (DEC-10) | Ngưỡng mục tiêu | Kết quả đo thực tế (s2-performance / s2-backup-restore) | Đánh giá |
|---|---|---|---|
| Độ trễ API tổng hợp (p95) | < 2.000 ms | 13,29 ms (120 req sau 9 warm-up: 80 đọc + 40 thu thật) | Đạt (nhanh hơn > 150×) |
| Độ trễ API đọc (read p95) | < 2.000 ms | 10,24 ms | Đạt |
| Độ trễ giao dịch thu phí (payment p95) | < 2.000 ms | 15,87 ms (kèm FOR UPDATE + audit TX) | Đạt |
| Sinh lô hóa đơn toàn chung cư (100 căn) | < 10.000 ms | Tối đa 73,41 ms (trung bình ~55,7 ms qua 6 kỳ) | Đạt |
| Xuất báo cáo tổng thu Excel (.xlsx) | < 10.000 ms | 37,29 ms (file 8.727 bytes) | Đạt |
| Sao lưu & Khôi phục DB (11 bảng) | Khớp 100% sau restore | 634,93 ms; đối soát khớp 600 bill / 1.000 payment / 1.007 audit (486.000.000đ phải thu) | Đạt |


## 5. Bước 5 — Thiết kế Mức Chương trình (Program Architecture)


### 5.1 Thiết kế mô hình miền, phân tầng mã nguồn, Design Patterns & CSDL 11 bảng

Ở Mức 5 (Program Architecture), cấu trúc lớp thực thể miền, kiến trúc module phân tầng của Express 5 ESM, 2 mẫu thiết kế GoF được cài đặt thật trong mã nguồn (Strategy & Observer) và lược đồ quan hệ 11 bảng MySQL 8 được chuẩn hóa và ánh xạ 1-1 với codebase.

![Hình 13 — UML Class Diagram — Mô hình Thực thể Miền & Enumerations (11 Entities)](../So_do/PNG/CLASS_01_Domain_Model.png)
*Hình 13 — UML Class Diagram — Mô hình Thực thể Miền & Enumerations (11 Entities) (`So_do/PNG/CLASS_01_Domain_Model.png`)*

![Hình 14 — UML Module / Class Diagram — Kiến trúc Phân tầng Backend (Express 5 ESM)](../So_do/PNG/CLASS_02_Backend_Layered.png)
*Hình 14 — UML Module / Class Diagram — Kiến trúc Phân tầng Backend (Express 5 ESM) (`So_do/PNG/CLASS_02_Backend_Layered.png`)*

![Hình 15 — UML Class Diagram — Mẫu Thiết kế Strategy & Observer trong Mã nguồn Thực tế](../So_do/PNG/CLASS_03_Design_Patterns.png)
*Hình 15 — UML Class Diagram — Mẫu Thiết kế Strategy & Observer trong Mã nguồn Thực tế (`So_do/PNG/CLASS_03_Design_Patterns.png`)*

![Hình 16 — Database ERD Tổng thể — 11 Bảng MySQL 8 Chính thức (Sprint 1 + Sprint 2)](../So_do/PNG/ERD_01_Full_11_Tables.png)
*Hình 16 — Database ERD Tổng thể — 11 Bảng MySQL 8 Chính thức (Sprint 1 + Sprint 2) (`So_do/PNG/ERD_01_Full_11_Tables.png`)*

![Hình 17 — Database ERD Trọng tâm — Toàn vẹn Tài chính, Bất biến Snapshot & Audit Log](../So_do/PNG/ERD_02_Financial_Integrity.png)
*Hình 17 — Database ERD Trọng tâm — Toàn vẹn Tài chính, Bất biến Snapshot & Audit Log (`So_do/PNG/ERD_02_Financial_Integrity.png`)*

| Nhóm bảng | Tên bảng MySQL 8 | Khóa & Ràng buộc kiến trúc tiêu biểu |
|---|---|---|
| Sprint 1 (5 bảng) | users | PK id, UK username, FK resident_id -> residents, role ENUM 5 vai trò, failed_login_attempts, locked_until, token_version, must_change_password. |
| Sprint 1 | apartments | PK id, UK room_number, area DECIMAL(10,2) NOT NULL; đóng vai trò khóa tham chiếu gốc cho cả hộ gia đình và hóa đơn. |
| Sprint 1 | households | PK id, UK apartment_id -> apartments (ràng buộc cứng 1 căn hộ tối đa 1 hộ đang hoạt động theo DEC-03). |
| Sprint 1 | residents | PK id, FK household_id -> households, cccd VARCHAR(20) NULL, relationship_to_head VARCHAR(30), current_status VARCHAR(30) DEFAULT 'Thường trú' (5 trạng thái gồm cả 'Chuyển đến'). |
| Sprint 1 | residency_events | PK id, FK resident_id -> residents, status, start_date, end_date, recorded_by -> users; đầu vào cho resolveEffectiveResidencyStatus(). |
| Sprint 2 (6 bảng) | fee_rate_configs | PK id, service_unit_price, management_unit_price, effective_from DATE, updated_by -> users (chỉ thêm phiên bản mới, giữ lịch sử). |
| Sprint 2 | apartment_bills | PK id, period_code, revision, replaces_bill_id, active_apartment_id (GENERATED column cho UNIQUE ISSUED), các cột *_snapshot bất biến, ON DELETE RESTRICT. |
| Sprint 2 | fee_payments | PK id, FK apartment_bill_id, apartment_id, UK idempotency_key, request_fingerprint, receipt_number, service_paid_amount, management_paid_amount, status VALID/VOIDED. |
| Sprint 2 | voluntary_campaigns | PK id, fund_code, start_date, end_date, status ENUM('OPEN','CLOSED'), created_by -> users. |
| Sprint 2 | voluntary_contributions | PK id, FK campaign_id, apartment_id, household_id, UK idempotency_key, receipt_number (QY-...), status VALID/VOIDED, void_reason, voided_by. |
| Sprint 2 | audit_logs | PK id, actor_id -> users, action, entity_type, entity_id, before_data JSON, after_data JSON, reason, summary, created_at TIMESTAMP. |


### 5.2 Khôi phục thiết kế mức chương trình từ mã nguồn thực tế

- **Strategy Pattern #1 (backend/strategies/feeCalculationStrategy.js):** Interface FeeCalculationStrategy được hiện thực bởi ServiceFeePerSqmStrategy và ManagementFeePerSqmStrategy, điều phối qua FeeCalculationContext.calculateFee(area, rateConfig) dùng BigInt nguyên đồng.
- **Strategy Pattern #2 (backend/strategies/collectionReportExportStrategy.js):** CollectionReportExportStrategy tách dựng bảng báo cáo ExcelJS thành MandatoryFeeSummaryStrategy (tổng hợp DV/QL + billCount) và VoluntaryFundSummaryStrategy (tách quỹ tự nguyện).
- **Observer Pattern (backend/observers/domainEventBus.js):** Phát sự kiện RESIDENT_CREATED và RESIDENCY_STATUS_CHANGED qua DomainEventBus tới các subscriber đăng ký động (hiện để sẵn hook mở rộng); trong khi các đột biến tài chính và đổi vai trò dùng recordAuditInTransaction(conn, ...) để bảo đảm tính nguyên tử AC/ID.
- **Sinh hóa đơn & Bảo vệ thiếu Chủ hộ (backend/services/billingService.js):** Hàm previewBills() ký HMAC-SHA256 previewToken (hạn 10 phút, gắn actor + period + fingerprint); generateBillingPeriod() khóa dữ liệu FOR UPDATE, kiểm lại token và chặn HTTP 422 nếu còn căn có nhân khẩu đang ở nhưng thiếu Chủ hộ (blocked > 0).
- **Thu phí & Phân bổ công nợ (backend/services/paymentService.js):** Hàm recordFeePayment() kiểm tra idempotencyKey + request_fingerprint; tự phân bổ phần nợ dịch vụ trước rồi mới đến quản lý (DEC-04); cập nhật trạng thái UNPAID/PARTIAL/PAID trên apartment_bills.


### 5.3 Đối chiếu tính toàn vẹn dữ liệu, bất biến chứng từ & chống IDOR

![Hình 18 — UML Sequence — Cổng Cư dân Chống IDOR (DEC-07) & Xuất Báo cáo Excel Strategy (US-014)](../So_do/PNG/SEQ_05_Resident_Portal_Report.png)
*Hình 18 — UML Sequence — Cổng Cư dân Chống IDOR (DEC-07) & Xuất Báo cáo Excel Strategy (US-014) (`So_do/PNG/SEQ_05_Resident_Portal_Report.png`)*

| Bất biến chương trình | Cơ chế cài đặt trong code & DDL | Tác dụng bảo vệ thực tế |
|---|---|---|
| 1. Chỉ có 1 bản hóa đơn ISSUED/căn/kỳ | Cột sinh tự động active_apartment_id + UNIQUE(period_code, active_apartment_id) | Cho phép giữ lịch sử nhiều bản v1 CANCELLED nhưng ngăn race condition sinh 2 bản ISSUED cùng lúc. |
| 2. Bất biến thông tin chứng từ (Snapshot) | room_number_snapshot, payer_name_snapshot, area_snapshot, unit_price_*_snapshot | Khi đổi diện tích căn hộ hoặc đổi đại diện hộ ở các tháng sau, hóa đơn và biên lai cũ giữ nguyên số liệu gốc. |
| 3. Idempotency đa tầng (FE + BE) | billingRequests.mjs giữ key khi 401/lỗi mạng + UNIQUE(idempotency_key) & request_fingerprint | Người dùng bấm thử lại sau mất mạng/hết phiên luôn nhận đúng kết quả giao dịch cũ (HTTP 200 replayed), không bao giờ trừ tiền 2 lần. |
| 4. Ngăn xóa chứng từ & ghi đè Audit | FK ON DELETE RESTRICT trên mọi bảng tài chính + recordAuditInTransaction(c, ...) | Cấm xóa cứng căn hộ/hộ/hóa đơn đã phát sinh giao dịch; nếu ghi audit_logs lỗi, toàn bộ TX thu tiền/phát hành tự rollback. |
| 5. Chống IDOR & thu hồi phiên tức thì | residentHousehold(actor) suy từ JWT->DB + token_version kiểm ở requireAuth | Cư dân gửi ID hóa đơn/biên lai hộ khác nhận 404; cư dân bị ghi 'Chuyển đi' hoặc user bị đổi vai trò bị thu hồi token ngay. |
| 6. An toàn Excel & Tìm kiếm | sanitizeExcelCell() chặn tiền tố =,+,-,@; escapeLike() thoát ký tự %, _ | Ngăn tấn công CSV/Excel Formula Injection khi mở file .xlsx báo cáo thu phí. |


## 6. Bước 6 — Kiểm chứng & Đánh giá Kiến trúc (Architecture Review)


### 6.1 Kiểm chứng kiến trúc theo User Stories, NFR và bộ kiểm thử tự động

Kiến trúc hệ thống trên nhánh main (`b5cc405` · 14/12/2026) đã được kiểm chứng đồng thời ở cấp Unit, HTTP End-to-End, MySQL 8.0.46 thực tế cô lập, Frontend unit/lint/build và in PDF Google Chrome CDP (bằng chứng `docs/evidence/s2-final-verification-20261214.json` & `s2-smoke-fa4ddbf-20261213.json`):

| Bộ kiểm thử / Lệnh kiểm chứng | Kết quả xác thực | Phạm vi kiểm chứng kiến trúc |
|---|---|---|
| Backend Unit (backend: npm test) | 89/89 PASS (đã chạy trực tiếp) | Business rules DV/QL, rounding, phân bổ nợ, previewToken, ngày VN UTC+7, auth lockout, role allow(), cô lập hộ, audit diff. |
| Backend HTTP e2e (backend: npm run test:e2e) | 14/14 PASS (đã chạy trực tiếp) | Routing Express 5, HTTP status 200/201/400/401/403/404/409/422/423, RBAC `/api/resident-accounts`, header no-store, end-to-end API contract. |
| Backend MySQL 8.0.46 DB (npm run test:db) | 29/29 PASS (đã chạy trực tiếp) | Deadlock/concurrency 2 thu ngân cùng thu, idempotency replay, rollback khi lỗi audit, VOID, cancel/replace cô lập hộ CLOSED, tự phục hồi FK ON DELETE RESTRICT, CRUD S1. |
| Frontend Tests (node --test tests/*.test.mjs) | 38/38 PASS (đã chạy trực tiếp) | AuthProvider, guard lưu idempotencyKey, pendingIntent retry qua 401/reload (S2-BUG-001), chọn căn đa trang & lọc `unpaidOnly`, đồng nhất đơn giá & nhật ký phí quản lý, chống stale response. |
| Frontend Lint & Build (oxlint + Vite) | 0 lỗi / 0 cảnh báo · 67 modules PASS | Kiểm soát chất lượng mã tĩnh ESM/JSX và đóng gói production bundle frontend/dist sạch sẽ. |
| Xuất PDF Thực tế (Chrome CDP Print) | 10/10 trang A4 & A5 PASS (theo test-report-s2.md) | Lô 10 giấy báo A4/A5, biên lai hủy & giấy báo hủy hiển thị rõ dấu 'Đã hủy chứng từ', lý do hủy và 'Bản v2'. |


### 6.2 Các vi phạm / rủi ro kiến trúc đã phát hiện, đã khắc phục & tồn đọng nhẹ trên main

| Mã / Hạng mục | Bản chất vi phạm hoặc rủi ro | Trạng thái & Hướng xử lý |
|---|---|---|
| S2-BUG-001 (P1) | Frontend xóa idempotencyKey khi gặp HTTP 401 khiến retry sau hết phiên có nguy cơ ghi nhận thu trùng. | ĐÃ SỬA (fa4ddbf): Phân biệt lỗi 401/5xx/mạng với validation 400/422, giữ nguyên pendingIntent qua reload/đăng nhập lại. |
| S2-BUG-002 (P1) | Căn hộ còn nhân khẩu nhưng Chủ hộ đã 'Chuyển đi' bị xếp nhầm vào skipped[] như căn trống khi phát hành bảng thu. | ĐÃ SỬA (fa4ddbf): Tách thành mảng blocked[] -> chặn phát hành HTTP 422 và hướng dẫn BQT cập nhật Chủ hộ trước. |
| S2-BUG-003 (P2) | assignAccountRole() đọc camelCase thay vì snake_case must_change_password từ DB nên không chặn tài khoản MK tạm. | ĐÃ SỬA (fa4ddbf): Đồng bộ kiểm tra must_change_password ở cả middleware lẫn allow() và chặn đổi trùng MK tạm. |
| S2-BUG-004 (P2) | Trang Thu tiền chỉ gọi 100 bản ghi đầu tiên của /api/campaigns nên bỏ sót đợt quỹ OPEN nằm sau 100 đợt CLOSED. | ĐÃ SỬA (fa4ddbf): Hỗ trợ lọc server activeOnly=true, tìm kiếm escapeLike và phân trang tải thêm. |
| Tồn đọng 1 (Nhẹ — Pre-merge) | backend/app.js chưa bật app.set('trust proxy', 1) nên req.ip trong rateLimit.js nhận IP proxy khi chạy trên Render; cần kiểm CORS_ORIGIN cho domain it-3180-2026-1-nhom9.vercel.app. | ĐỀ XUẤT HARDENING TIẾP THEO (TRÊN MAIN): Thêm app.set('trust proxy', 1) trong backend/app.js và rà lại biến env CORS_ORIGIN trên Render. |
| Tồn đọng 2 (Nhẹ — Pre-merge) | backend/services/billingQueryService.js ở hàm billFilters() chưa bọc escapeLike(q) cho truy vấn LIKE (khác với residentRepository & campaignService). | ĐỀ XUẤT HARDENING TIẾP THEO (TRÊN MAIN): Bổ sung escapeLike(q) để tránh người dùng gõ % hoặc _ làm lệch kết quả lọc. |
| Tồn đọng 3 (Tài liệu quản lý) | Các file Excel quản lý trong Tai_lieu_Excel_W02_va_Quan_ly/ còn giữ trạng thái Overdue từ mốc tháng 11; docs/ có 1 vài mốc ngày cũ 08/12. | NHÓM TỰ CẬP NHẬT KHI CHỐT NỘP: Đồng bộ trạng thái Complete trên Excel và đối soát lại 2 file docs cho bản phát hành tiếp theo trên main. |


### 6.3 Đánh giá tổng thể theo thuộc tính chất lượng ISO/IEC 25010

| Thuộc tính chất lượng | Đánh giá kiến trúc BlueMoon SE09 | Mức độ đáp ứng |
|---|---|---|
| Tính đúng đắn chức năng (Functional Suitability) | Phủ 100% 19 US đã chốt (DEC-01..11) + Cổng Cư dân; xử lý triệt để các ca biên tài chính (phân bổ DV->QL, VOID, cancel/replace, quỹ tách nợ). | Đạt mức xuất sắc |
| Toàn vẹn tài chính & Dữ liệu (Reliability & Integrity) | Áp dụng Transaction + FOR UPDATE theo thứ tự chuẩn, active_apartment_id, snapshot bất biến, idempotencyKey và AuditLog cùng TX. | Rất cao |
| Bảo mật (Security) | JWT HS256 kèm token_version, brute-force lock 5 lần (423), chặn MK tạm đồng bộ, chống IDOR ở mọi endpoint /api/me/*, chống Formula Injection. | Cao (sau khi thêm trust proxy) |
| Khả năng bảo trì & Kiểm thử (Maintainability & Testability) | Phân tầng rõ Route/Service/Pattern/Repository; Strategy & Observer tách biến động khỏi lõi; 151 bài test tự động + lint 0 lỗi. | Cao |
| Hiệu năng (Performance Efficiency) | p95 API ~13,3 ms, sinh kỳ 73,4 ms, xuất XLSX 37,3 ms trên fixture 100 căn/1.000 khoản thu (vượt chuẩn DEC-10 rất xa). | Đạt |
| Khả năng mở rộng (Extensibility v2.0) | Nhờ Strategy Pattern (FeeCalculationStrategy, CollectionReportExportStrategy) và thiết kế modular, việc thêm phí gửi xe/tiện ích (US-020/021) ở v2.0 không phá vỡ bảng hiện tại. | Tốt |


### 6.4 Kế hoạch hoàn thiện trước nghiệm thu và định hướng mở rộng v2.0

- **Bước 1 (Chốt code tồn đọng nhẹ trên main):** Bổ sung app.set('trust proxy', 1) tại backend/app.js và escapeLike(q) tại backend/services/billingQueryService.js; kiểm tra CORS_ORIGIN trên Render cho domain Vercel chính thức; giữ nguyên protection guard khi migrate legacy schema.
- **Bước 2 (Chốt hồ sơ Drive & Báo cáo):** Cập nhật trạng thái hoàn thành trong các biểu mẫu Excel quản lý; dùng bộ 24 ảnh PNG 2x trong So_do/PNG/ và nội dung Bước 0..6 từ báo cáo này để ghép vào báo cáo tổng hợp cuối kỳ.
- **Bước 3 (Định hướng v2.0 sau khi bảo vệ):** Khi mở rộng sang US-020/US-021 (phí gửi xe & điện/nước/internet), bổ sung chiến lược mới cài đặt FeeCalculationStrategy, thêm bảng đăng ký phương tiện & chỉ số tiện ích liên kết apartment_id/household_id mà giữ nguyên lõi apartment_bills và fee_payments.
