# Báo cáo Sprint Review, Bàn giao Cuối kỳ & Sprint Retrospective — BlueMoon SE09

> **Thông tin chung bản bàn giao cuối kỳ**
> - **Dự án:** Phần mềm quản lý thu phí & cư dân chung cư **BlueMoon (Nhóm SE09 — IT3180)**.
> - **Phiên bản mã nguồn chốt báo cáo:** Nhánh `main` (cập nhật **14/12/2026** — hoàn thiện hardening bảo vệ cuối kỳ sau `82c5375`).
> - **Kho mã nguồn:** [https://github.com/Solga-creator/IT3180_2026.1_Nhom9](https://github.com/Solga-creator/IT3180_2026.1_Nhom9)
> - **Dự kiến báo cáo & nghiệm thu trên lớp:** **25/12/2026** *(chờ xác nhận thực tế của giảng viên / đại diện BQT)*.
> - **Tài liệu nghiệm thu đi kèm:** [Checklist nghiệm thu chính thức (`VALIDATION.md`)](VALIDATION.md) · [Product & Sprint Backlog chốt thực tế](product-vision-and-backlog.md) · [Ma trận truy vết S2](traceability-matrix-s2.md) · [Báo cáo kiểm thử S2](test-report-s2.md).

---

## 1. Mục tiêu Sprint & Kết quả Bàn giao (Kế hoạch vs Thực tế)

| Giai đoạn | Kế hoạch gốc | Thực tế hoàn thành | Phạm vi đã bàn giao | Kết quả kiểm chứng |
|---|---|---|---|---|
| **Sprint 1** (Tài khoản & Cư dân) | 04/11 – 08/11/2026 (8 Must US, 23 SP) | Đạt mốc **08/11/2026**, hồi quy lại 10/12 & 13/12 | 8/8 US (`US-001`..`005`, `US-015`..`017`), 5 bảng MySQL nền, xuất Excel nhân khẩu | **Done (100% Must)** — Đã hồi quy S1+S2, giữ nguyên bảo vệ `ON DELETE RESTRICT` |
| **Sprint 2** (Đơn giá, Thu phí, Quỹ, Báo cáo, Phân quyền, Audit) | 13/11 – 30/11/2026 (11 US: 8 Must + 3 Should, 38 SP gốc) | Tích hợp đầu **08/12**, sửa xong 4 lỗi **10/12** (`597d3ff`), hoàn thiện UI mới **13/12** (`fa4ddbf`), hoàn thiện hardening bảo vệ **14/12** (`b5cc405`) *(trễ so với hạn 30/11 do hợp nhất 16 file conflict, chuẩn hóa 10→6 bảng và sửa triệt để các lỗi P1/P2)* | 11/11 US (`US-006`..`014`, `US-018`..`019`), không phải cắt 3 Should US; 6 bảng tài chính/audit mới (tổng **11 bảng MySQL**), 5 vai trò RBAC | **89/89** BE unit, **14/14** HTTP e2e, **29/29** MySQL 8 DB suite, **38/38** FE unit, **0** lỗi/cảnh báo `oxlint`, hiệu năng DEC-10 **PASS** (`p95 = 8,01 ms`) |
| **Mở rộng & Hardening trên `main`** (`dae30f8` → `b5cc405`) | Ngoài khung tối thiểu ban đầu | Hoàn thiện & kiểm chứng **13–14/12/2026** | Cổng Cư dân (`/`, `/my-bills`, 6 API `/api/me/*`), cư dân tự gửi yêu cầu TK + BQT duyệt (`/resident-accounts`), sơ đồ tòa nhà (`BuildingVisualizer`, scale diện tích tầng), Dark Mode + in PDF chuẩn sáng, cô lập `household_id` & `replaceBill` khi đổi hộ, chặn gửi form khi lỗi lưu idempotency, đồng nhất form/đồng hồ đơn giá, chọn căn đa trang & lọc `unpaidOnly` gồm `PARTIAL`, nhật ký chênh lệch cả Phí dịch vụ & Phí quản lý, FK migration tự phục hồi, gate CI trước khi deploy Vercel | **89/89** BE unit + **14/14** HTTP e2e + **29/29** MySQL 8 DB + **38/38** FE tests + **0** lỗi/cảnh báo `oxlint` + **6/6** kịch bản smoke-test trình duyệt Chrome CDP |
| **Ngoài phạm vi v1.0** | Chuyển sang v2.0 từ đầu | Giữ nguyên quyết định (không scope creep) | `US-020` (Phí gửi xe), `US-021` (Điện/nước/Internet) | Đã khóa phạm vi v1.0 ngay từ đầu |

### Tổng hợp Sản phẩm Bàn giao (Deliverable Inventory)
- **Mã nguồn & Deploy:** Ứng dụng Web Client–Server (React 19 + React Router 7 + Vite 8 — **14 Page components / 13 Routes**; Express 5 + MySQL 8 — **11 bảng**, 12 nhóm route REST API), sẵn sàng triển khai Vercel (FE) + Render (BE) + MySQL.
- **Hồ sơ Sản phẩm (`docs/` & `01_Tai_lieu/`):** Tài liệu tổng quan (`.md`/`.pdf`), Tầm nhìn & Backlog, Thiết kế kỹ thuật S2 (`DEC-01..11`), Hợp đồng API v1.0, Kế hoạch & Báo cáo kiểm thử (`48 FTC`), Checklist nghiệm thu (`VALIDATION.md`), Kịch bản demo (`demo-script-25-12.md`), và Báo cáo Sprint Review này.
- **Kiến trúc & 25 Sơ đồ chính thức (`01_Kien_truc_5_Muc/` & `So_do/`):** Báo cáo phân tích kiến trúc 5 mức (`.md` + `.docx` kèm ảnh nhúng mới nhất) và trọn bộ **25 sơ đồ** (`.svg`, `.png @2x`, 10 nguồn `.drawio`: Context, Use Case, Activity, ERD 11 bảng, Class, Sequence, State, Component, Deployment).
- **Hồ sơ Quản lý Dự án & W02 (`Quan_ly_du_an/`):** Đầy đủ **18 file Excel** gồm trọn bộ 10 file yêu cầu W02 (`Raw log`, `As-is`, `Wish list`, `Visionary`, `Epics`, `Features`, `NFR`, `User story`, `Traceability Matrix`, `Product backlog`) và 8 bảng quản lý dự án (Project Charter, WBS, Agile Plan, Gantt Chart + CPM, Timeline, Dashboard, Risk Matrix, Risk Tracker).

---

## 2. Các Lỗi Đã Sửa & Việc Còn Mở Trước Demo 25/12/2026

### 2.1. 4 Lỗi Sprint 2 Đã Sửa Triệt Để (08/12 → 10/12 · giữ xanh tới `fa4ddbf`)
Bản tích hợp ngày `08/12/2026` từng ghi nhận 4 lỗi P1/P2 (`S2-BUG-001`..`004`). Tất cả **4/4 lỗi đã được sửa và kiểm thử hồi quy thành công** ở `597d3ff` (10/12) và giữ nguyên trong `main` (`fa4ddbf`):
1. **`S2-BUG-001` (P1 — FIXED):** Giữ nguyên `idempotencyKey` & payload khi hết phiên `401`/mất phản hồi mạng trên cả form thu phí và đóng góp, ngăn ghi nhận thu trùng khi người dùng đăng nhập lại và retry.
2. **`S2-BUG-002` (P1 — FIXED):** Tách kiểm tra căn trống với căn còn thành viên đang cư trú nhưng Chủ hộ đã `Chuyển đi` — trả trạng thái `blocked` (HTTP `422`) yêu cầu chỉ định Chủ hộ mới qua luồng S1, không âm thầm đưa vào `skipped` bỏ sót tiền phí.
3. **`S2-BUG-003` (P2 — FIXED):** Chuẩn hóa trường `must_change_password` khi kiểm quyền đổi vai trò (`PATCH /api/accounts/:id/role`) và chặn lách đổi mật khẩu trùng mật khẩu tạm.
4. **`S2-BUG-004` (P2 — FIXED):** Lọc đợt quỹ `OPEN` ngay ở server (`activeOnly=true`), bổ sung tìm kiếm/phân trang và `escapeLike` để đợt quỹ mở không bị ẩn sau 100 đợt đã đóng.

Chi tiết kỹ thuật và bằng chứng: [sprint2-open-bugs.md](sprint2-open-bugs.md) · [test-report-s2.md](test-report-s2.md).

### 2.2. Kết quả Smoke-test Ngày 13/12 & Các Hạng mục Hardening Nhẹ Trước 25/12/2026
- **Đã hoàn tất smoke-test trực tiếp trên `fa4ddbf` (`13/12/2026`, bằng chứng tại [evidence/s2-smoke-fa4ddbf-20261213.json](evidence/s2-smoke-fa4ddbf-20261213.json)):**
  - Chạy lại toàn bộ suite tự động trên MySQL 8.0.46 cô lập: **83/83** BE unit, **13/13** HTTP e2e, **27/27** DB suite, **28/28** FE tests, hiệu năng DEC-10 (`p95 = 8,01 ms`, sinh kỳ tối đa `52,20 ms`, Excel `28,57 ms`) và backup/restore 11 bảng (`430,85 ms`).
  - Chạy **6/6 kịch bản trình duyệt Chrome CDP** (`0` lỗi console, `0` lỗi JS): in PDF A4/A5 & biên lai hủy (`1/1` trang sạch trên CSS mới), cắt phản hồi mạng sau commit `FTC-S2-37` (retry giữ key không trùng tiền), lọc công nợ/báo cáo & xuất `.xlsx` (`FTC-S2-44`), `BuildingVisualizer` (`/apartments`) và trọn luồng cư dân tự đăng ký → duyệt → `/` (`GET /api/auth/building-map` `200`) → `/my-bills`.
- **Đã hoàn tất hardening trước bảo vệ (`13–14/12/2026`):**
  1. Đã dọn sạch `oxlint` (**0 errors, 0 warnings**), bổ sung cấu hình `TRUST_PROXY_HOPS` (`app.js`) và `escapeLike(q)` (`billingQueryService.js`), siết RBAC `/api/resident-accounts` & `requireAuth`, sửa Heatmap chọn ô chưa phát hành, sửa CSS `.page-header`/`.row-pick`/thanh Quỹ tự nguyện/in PDF Dark Mode, tách vòng đời `households` khi đổi chủ hộ và sửa tổng `priorPeriodsDebt`.
  2. Đã khóa workflow `deploy-vercel.yml` chỉ deploy sau khi CI pass trên `main`; việc duy nhất còn lại trước buổi bảo vệ `25/12` là xác nhận bản deploy live trên Vercel + Render sau khi push nhánh `main`.

### 2.3. Nhật ký Phản hồi Khách hàng / Giảng viên & Rà soát J+2
| Mốc rà soát | Bên phản hồi | Nội dung phản hồi / yêu cầu điều chỉnh | Cách nhóm xử lý & Bằng chứng |
|---|---|---|---|
| **W02 — Scenario & Backlog** (`02/11/2026`) | Giảng viên hướng dẫn / PO | Chuẩn hóa truy vết As-Is → Wish List → Epic → User Story → Acceptance Criteria; tách rõ phạm vi v1.0 vs v2.0 (`US-020/021`) | Hoàn thiện bộ 10 file `SE_9-W02-*.xlsx`, `product-vision-and-backlog.md` và khóa phạm vi `DEC-01..11` |
| **Sprint 1 Review** (`08/11/2026`) | Giảng viên / Đại diện BQT | Thống nhất chuyển kiến trúc sang Web Client–Server (`ADR-001`), giữ số `0` đầu số phòng khi xuất Excel và bảo vệ dữ liệu nhân khẩu | Đạt 8/8 Must US Sprint 1 (`test-report-s1.md`, `regression-checklist-s1.md`) |
| **Sprint 2 J+2 & Audit nội bộ** (`08/12 → 14/12/2026`) | QA nội bộ / Review toàn dự án | Xử lý 4 lỗi `S2-BUG-001..004`, khắc phục lỗi Heatmap đa trang/bộ lọc `unpaidOnly`, chênh lệch Phí quản lý ở nhật ký kiểm toán, CSS `.page-header`/`.row-pick`, in PDF Dark Mode, cô lập `household_id` & `replaceBill` hộ đóng, chặn gửi form khi lỗi lưu idempotency, đồng nhất đơn giá, tự phục hồi FK migration và chuẩn hóa bộ hồ sơ | Đã sửa toàn bộ và kiểm chứng xanh **89/89 BE unit, 14/14 e2e, 29/29 MySQL 8 DB, 38/38 FE, 0 oxlint** (`VALIDATION.md`) |

---

## 3. Kiểm tra Vai trò & Phân công (`ROLE CHECK` — 4 Thành viên SE09)

Đối chiếu phân công theo hướng dẫn môn học (`Huong_dan_kiem_tra_scenario_Agile_Scrum.docx`) giữa kế hoạch WBS ban đầu và đóng góp thực tế cho sản phẩm chung:

| Thành viên | Vai trò chính | Đầu mục phụ trách theo kế hoạch | Đóng góp thực tế & Tích hợp sản phẩm chung |
|---|---|---|---|
| **Phạm Minh Hiếu** | PM / Tích hợp & Auth/RBAC | Khởi tạo, Charter, WBS, Agile Plan, Gantt/Timeline, Dashboard, Risk, `US-015`, `US-016`, `US-018`, `US-019` | Điều phối tiến độ 2 sprint, chốt phạm vi v1.0 (`DEC-01..11`), quản trị tài khoản/phân quyền 5 vai trò, kiểm soát nhật ký hệ thống & hồ sơ nghiệm thu |
| **Nguyễn Quang Nhật** | Backend / Database & Deploy | `US-001`, `US-006`, `US-008`, `US-012`, thiết kế CSDL & triển khai Web | Xây dựng nền CSDL MySQL, API nghiệp vụ căn hộ, đơn giá, phát hành bảng thu, công nợ và nhánh tính năng Sprint 2 (`feature/sprint2-billing-and-audit`), cấu hình deploy |
| **Lê Tuấn Vĩ** | Frontend Web UI & Tích hợp nghiệp vụ | `US-017`, `US-002`, `US-003`, `US-004`, `US-007`, `US-010`, `US-011` | Xây dựng React SPA, hồ sơ cư dân/biến động, luồng thu phí/biên lai/quỹ tự nguyện, tích hợp nhánh SP2 lên nền SP1 (giải quyết 16 file conflict, chuẩn hóa 6 bảng tài chính/audit), sửa lỗi & đồng bộ giao diện Lovable + Cổng Cư dân |
| **Đặng Gia Bảo** | QA / Kiểm thử & Báo cáo | `US-005`, `US-009`, `US-013`, `US-014`, kiểm thử nghiệm thu toàn hệ thống | Xuất Excel nhân khẩu & báo cáo thu phí 3 sheet, giấy báo phí & lịch sử giao dịch, lập bộ `45 FTC` & thực thi kiểm thử nghiệm thu Sprint 1–2 |

### Các Điều chỉnh Phạm vi Kỹ thuật Đã Thống nhất (So với Bản Nháp Đầu Kỳ)
- **ADR-001 (Nền tảng):** Chuyển từ mô tả nháp `Java desktop + MySQL` sang **Web Client–Server (React 19 + Express 5 + MySQL 8)** để nhiều thành viên BQT truy cập đồng thời và tách bạch API.
- **DEC-01 / DEC-02 / DEC-03 (Chốt phạm vi v1.0 ngày 28/11):** Không sinh bù kỳ quá khứ và không xây bảng lịch sử diện tích (`apartment_area_versions`), thay bằng `area_snapshot` bất biến trên hóa đơn; giữ mô hình 1 hộ/căn của Sprint 1 (bỏ chuyển giao tách lịch sử hộ A → B); **giữ** nghiệp vụ hủy/thay thế hóa đơn sai có `revision`.
- **Chuẩn hóa 10 → 6 bảng Sprint 2:** Gộp gọn schema tài chính nháp (10 bảng) về **6 bảng chuẩn** (tổng **11 bảng** toàn hệ thống) có `ON DELETE RESTRICT`, `idempotency_key` duy nhất và `audit_logs` ghi nguyên tử trong cùng transaction.

---

## 4. Kịch bản Demo 4 Luồng Nghiệp vụ Chính (Buổi Báo cáo 25/12/2026)

| Luồng | Tài khoản / Vai trò demo | Kịch bản thao tác trực tiếp | Kết quả kỳ vọng (Đối chiếu đề bài) |
|---|---|---|---|
| **Luồng 1: Tài khoản, Phân quyền & Cư dân** (`US-015..018`, `US-001..005`) | `ADMIN` → `BQT` | Đăng nhập `ADMIN`, cấp tài khoản / gán 5 vai trò (`ACCOUNTANT`, `TREASURER`, `BQT`, `RESIDENT`), mở `/apartments` xem sơ đồ tòa nhà (`BuildingVisualizer`), tạo/sửa căn hộ (ví dụ `60 m²`), thêm Chủ hộ + nhân khẩu, ghi tạm trú/tạm vắng và xuất Excel danh sách cư trú. | Chỉ đúng vai trò truy cập được màn hình tương ứng; đổi vai trò thu hồi phiên cũ (`token_version`); file `.xlsx` giữ nguyên số phòng có số `0` đầu. |
| **Luồng 2: Đơn giá & Phát hành Bảng thu** (`US-006`, `US-008`, `US-009`) | `ACCOUNTANT` | Vào `/fees-campaigns` (mục Đơn giá phí) chốt đơn giá DV (`6.000 đ/m²`, kiểm tra chặn ngoài khung `2.500–16.500`) & QL (`7.500 đ/m²`, chặn `< 7.000`). Vào `/billing` bấm **Xem trước (Preview)** → **Phát hành** kỳ hiện tại (căn `60 m²` = `360.000` DV + `450.000` QL = `810.000 đ`). Mở xem/in giấy báo phí. | Không cho phát hành trùng kỳ; căn trống `skipped`; căn mất Chủ hộ báo `blocked` (`422`); sửa đơn giá sau phát hành không làm đổi hóa đơn cũ. |
| **Luồng 3: Thu tiền, Phân bổ, VOID & Quỹ tự nguyện** (`US-007`, `US-010`, `US-011`) | `TREASURER` → `BQT` → `TREASURER` | Đăng nhập bằng tài khoản thủ quỹ, vào `/payments` và thu một phần `500.000 đ` (Tiền mặt/Chuyển khoản) cho hóa đơn `810.000 đ` → kiểm tra phân bổ `360.000` DV + `140.000` QL, còn nợ `310.000 đ` và in biên lai. Thử **VOID** có lý do để thấy công nợ hoàn lại và biên lai mang dấu `Đã hủy chứng từ`. Chuyển sang tài khoản BQT, mở mục Đợt đóng góp tự nguyện tại `/fees-campaigns` và tạo đợt quỹ. Đăng nhập lại bằng tài khoản thủ quỹ, vào `/payments`, chọn đợt vừa tạo và ghi nhận đóng góp. | Tiền luôn nguyên đồng; phân bổ DV trước QL sau; không thu vượt nợ; đóng góp quỹ có mã `QY-...` không trừ vào công nợ bắt buộc. |
| **Luồng 4: Công nợ, Báo cáo Excel, Nhật ký & Cổng Cư dân** (`US-012..014`, `US-019`, Cổng Cư dân) | `ACCOUNTANT` → `ADMIN` → `RESIDENT` | Mở `/billing` lọc căn chưa nộp đủ (`total_paid < total_due`); vào `/reports` xem lịch sử căn hộ, thống kê theo kỳ/tháng thực thu và xuất Excel 3 sheet. Đăng nhập `ADMIN` mở `/audit-logs` kiểm tra toàn bộ vết thao tác. Đăng nhập `RESIDENT` (hoặc gửi yêu cầu TK mới → BQT duyệt) mở `/` & `/my-bills` xem riêng hóa đơn của hộ mình. | Tổng trên màn hình khớp 100% file Excel; nhật ký ghi đầy đủ người/hành động/thời gian; cư dân chỉ thấy hộ mình (chống IDOR `404`, hộ `'Chuyển đi'` bị chặn `403`). |

---

## 5. Sprint Retrospective (Đúc kết Thực tế Nhóm SE09)

### Điều nhóm làm tốt
- **Khóa phạm vi v1.0 & kiến trúc rõ ràng:** Quyết định `DEC-01..11` giúp không bị sa đà vào `US-020`/`021` (v2.0) hay các nghiệp vụ ngoài sức (tính phí theo ngày, cổng thanh toán online), hoàn thành đủ cả 16 Must + 3 Should US.
- **Đầu tư kiểm thử tự động thực chất:** Xây dựng được `83` unit tests BE, `13` HTTP e2e, `27` MySQL 8 DB concurrency/rollback tests, `28` FE tests cùng đo hiệu năng DEC-10 và diễn tập backup/restore trên DB cô lập — giúp phát hiện và sửa triệt để 4 lỗi tinh vi (`S2-BUG-001..004`) trước khi lên `main`.
- **Bộ tài liệu kỹ thuật & sơ đồ đồng bộ mã nguồn:** Duy trì 24 sơ đồ kiến trúc và báo cáo 5 mức khớp trực tiếp với schema 11 bảng và 14 trang giao diện mới nhất.

### Khó khăn & nguyên nhân gốc
- **Trễ hạn Sprint 2 (`30/11` → `10/12` code / `13/12` UI):** Do nhánh tính năng S2 ban đầu triển khai theo schema nháp 10 bảng lệch với bản thiết kế 6 bảng đã chốt, dẫn tới phải giải quyết **16 file conflict** và viết lại phần lõi tài chính + audit nguyên tử khi tích hợp.
- **Chênh lệch cập nhật tài liệu giữa các mốc:** Tài liệu bàn giao cũ (`08/12`) và các bảng Excel quản lý dự án (`01/11`) không được cập nhật song song ngay lúc fix bug (`10/12`) và redesign UI (`13/12`), khiến phải làm một đợt đồng bộ hồ sơ tổng thể trước khi nộp.

### Bài học rút kinh nghiệm & Hành động trước bảo vệ 25/12
- Chốt **Database schema & API contract bằng migration chạy được** trước khi chia nhánh code song song để tránh lệch cấu trúc bảng khi merge.
- Diễn tập 1 lượt kịch bản demo 4 luồng theo [demo-script-25-12.md](demo-script-25-12.md) trên môi trường production (Vercel + Render) trước buổi báo cáo **25/12/2026**.

---

## 6. Kết luận Nghiệm thu (Điền tại Buổi Báo cáo)

| Hạng mục | Nội dung |
|---|---|
| **Trạng thái sẵn sàng nội bộ (14/12/2026)** | Đạt chuẩn nộp hồ sơ kỹ thuật & mã nguồn nhánh `main` (**87/87** BE unit, **14/14** e2e, **32/32** FE, **0** `oxlint`, 6/6 Chrome CDP smoke-test) |
| **Ngày báo cáo / nghiệm thu trên lớp** | **25/12/2026** |
| **Đại diện nhóm bàn giao** | Phạm Minh Hiếu (PM — Nhóm SE09) |
| **Giảng viên / Client xác nhận** | `[Chờ xác nhận buổi báo cáo 25/12/2026]` |
| **Kết luận nghiệm thu chính thức** | `[Chờ kết quả buổi báo cáo 25/12/2026]` |
