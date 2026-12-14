# Tầm nhìn Sản phẩm, Product Backlog, Sprint Backlog & Kiến trúc (BlueMoon SE09)

> **Cập nhật 13/12/2026 (nhánh `main` · commit `fa4ddbf`):** Đã hoàn thiện, hợp nhất lên `main` và kiểm chứng toàn bộ **8 US Sprint 1 + 11 US Sprint 2 (19/19 US v1.0)** cùng Cổng Cư dân (`/`, `/my-bills`) và sơ đồ tòa nhà (`BuildingVisualizer`). Các bảng bên dưới **giữ nguyên cột trạng thái kế hoạch gốc** (mốc 28/11) và **bổ sung cột kết quả thực tế (13/12)** đối chiếu trực tiếp với [Checklist nghiệm thu chính thức (`VALIDATION.md`)](VALIDATION.md), [Báo cáo Sprint Review (`SPRINT-REVIEW.md`)](SPRINT-REVIEW.md), [Ma trận truy vết S2](traceability-matrix-s2.md) và [Báo cáo kiểm thử S2](test-report-s2.md). Dự kiến báo cáo & nghiệm thu trên lớp: **25/12/2026**.

Tài liệu này chính thức hóa trên GitHub các đầu mục: **Product Vision (Mục 1)**, **Product Backlog (Mục 2)**, **Sprint Backlogs (Mục 3)**, **User Stories (Mục 4)** và **Kiến trúc & Design Patterns (Mục 10)**.

---

## 1. Tầm nhìn sản phẩm (Product Vision — Mục 1)

### 1.1. Vấn đề hiện tại (As-Is Problem)
Ban quản trị (BQT) chung cư BlueMoon đang quản lý căn hộ, nhân khẩu, biến động cư trú và thu phí hoàn toàn thủ công trên sổ giấy và các file Excel rời rạc (`ASIS-01` đến `ASIS-12`). Cách làm này dẫn đến:
- Nhầm lẫn giữa diện tích khu đất ($450\text{ m}^2$) với diện tích từng căn hộ khi tính phí.
- Hồ sơ chủ hộ, nhân khẩu và lịch sử tạm trú/tạm vắng/chuyển đi nằm phân tán, mất 1–2 ngày lọc thủ công mỗi khi cơ quan chức năng yêu cầu danh sách cư trú.
- Không có cơ chế phân quyền tài khoản riêng cho từng thành viên BQT.

### 1.2. Mục tiêu & Tầm nhìn v1.0
Xây dựng hệ thống phần mềm quản lý chung cư **BlueMoon SE09** sử dụng cơ sở dữ liệu **MySQL tập trung**, giúp BQT quản lý xuyên suốt từ tài khoản nội bộ, danh mục căn hộ, hồ sơ hộ/nhân khẩu, lịch sử cư trú đến đơn giá, bảng thu định kỳ, quỹ đóng góp tự nguyện và báo cáo công nợ.

### 1.3. Quyết định kiến trúc công nghệ (Architecture Decision Record — ADR-001)
- **Bối cảnh:** Bản Project Charter ban đầu ghi định hướng `Java desktop + MySQL`. Tuy nhiên, để đảm bảo khả năng truy cập đồng thời cho nhiều thành viên BQT (Quản trị viên, Kế toán, Thủ quỹ), tách biệt rõ tầng giao diện và tầng nghiệp vụ REST API, nhóm SE09 thống nhất triển khai trên nền tảng **Web Client–Server**:
  - **Frontend (Client):** React 19, React Router 7, Vite 8 (chạy tại cổng `5174`, đóng gói tĩnh ra `frontend/dist`).
  - **Backend (Server):** Node.js, Express 5 REST API (chạy tại cổng `3001`), xác thực JWT và băm mật khẩu `bcrypt`.
  - **Cơ sở dữ liệu:** MySQL 8 tập trung (`bluemoon_se09`), kết nối qua Connection Pool `mysql2/promise` với Transaction ACID và khóa dòng `SELECT ... FOR UPDATE`.

---

## 2. Product Backlog toàn dự án (Mục 2 — 21 User Stories)

Tổng cộng **21 User Stories**: **19 US thuộc phạm vi v1.0** (16 Must + 3 Should) và **2 US ngoài phạm vi v1.0** (dành cho v2.0).

| TT | US ID | Epic | Feature | Nội dung User Story | Ưu tiên | Phiên bản | Sprint | SP | Phụ trách | Kế hoạch gốc (28/11) | Kết quả thực tế (13/12 · `fa4ddbf`) | Bằng chứng |
|---:|---|---|---|---|---|---|---|---:|---|---|---|---|
| 1 | **US-015** | EP-05 | FE-051 | Là quản trị viên, tôi muốn cấp tài khoản cho thành viên BQT để mỗi người có tài khoản riêng | Must | v1.0 | Sprint 1 | 3 | Phạm Minh Hiếu | **Done (S1)** | **Done (S1 + hồi quy S2)** *(+ duyệt yêu cầu TK cư dân `fa4ddbf`)* | [VALIDATION.md](VALIDATION.md) · `accountService.js` |
| 2 | **US-016** | EP-05 | FE-051 | Là thành viên BQT, tôi muốn đăng nhập bằng tài khoản được cấp để chỉ người trong ban mới vào phần mềm | Must | v1.0 | Sprint 1 | 2 | Phạm Minh Hiếu | **Done (S1)** | **Done (S1 + hồi quy S2)** *(JWT + `token_version` + khóa 5 lần sai)* | [VALIDATION.md](VALIDATION.md) · `authService.js` |
| 3 | **US-017** | EP-05 | FE-052 | Là thành viên BQT, tôi muốn sửa thông tin của mình và đổi mật khẩu để tự quản lý tài khoản đang dùng | Must | v1.0 | Sprint 1 | 2 | Lê Tuấn Vĩ | **Done (S1)** | **Done (S1 + hồi quy S2)** *(+ ép đổi MK tạm ở lần đầu)* | [VALIDATION.md](VALIDATION.md) · `ProfilePage.jsx` |
| 4 | **US-001** | EP-01 | FE-011 | Là thành viên BQT, tôi muốn lưu căn hộ và diện tích để lấy đó làm căn cứ tính phí | Must | v1.0 | Sprint 1 | 3 | Nguyễn Quang Nhật | **Done (S1)** | **Done (S1 + mở rộng S2)** *(chặn xóa `RESTRICT` + sơ đồ tòa nhà)* | [VALIDATION.md](VALIDATION.md) · `apartmentService.js` |
| 5 | **US-002** | EP-01 | FE-012 | Là thành viên BQT, tôi muốn lưu chủ hộ và nhân khẩu của từng căn để hồ sơ cư dân nằm ở một chỗ | Must | v1.0 | Sprint 1 | 5 | Lê Tuấn Vĩ | **Done (S1)** | **Done (S1 + hồi quy S2)** | [VALIDATION.md](VALIDATION.md) · `residentService.js` |
| 6 | **US-003** | EP-01 | FE-012 | Là thành viên BQT, tôi muốn tìm hộ hoặc nhân khẩu theo số phòng hoặc họ tên để không cần lọc trên Excel | Must | v1.0 | Sprint 1 | 2 | Lê Tuấn Vĩ | **Done (S1)** | **Done (S1 + hồi quy S2)** *(p95 `8,01 ms` < 2s)* | [VALIDATION.md](VALIDATION.md) · `evidence/s2-smoke-fa4ddbf-20261213.json` |
| 7 | **US-004** | EP-01 | FE-013 | Là thành viên BQT, tôi muốn ghi tạm trú, tạm vắng, chuyển đi và chuyển đến để hồ sơ cư trú đúng với giấy tờ vừa nộp | Must | v1.0 | Sprint 1 | 3 | Lê Tuấn Vĩ | **Done (S1)** | **Done (S1 + nối S2)** *(chặn cư dân `'Chuyển đi'` xem hóa đơn `403`)* | [VALIDATION.md](VALIDATION.md) · `residentService.js` |
| 8 | **US-005** | EP-01 | FE-014 | Là thành viên BQT, tôi muốn xuất danh sách nhân khẩu theo trạng thái cư trú để nộp cho cơ quan khi được yêu cầu | Must | v1.0 | Sprint 1 | 3 | Đặng Gia Bảo | **Done (S1)** | **Done (S1 + hồi quy S2)** *(ExcelJS `.xlsx`)* | [VALIDATION.md](VALIDATION.md) · `residentService.js` |
| 9 | **US-006** | EP-02 | FE-021 | Là kế toán BQT, tôi muốn chốt giá phí dịch vụ (2.500–16.500 đ/m²) và phí quản lý ($\ge 7.000$ đ/m²) | Must | v1.0 | Sprint 2 | 3 | Nguyễn Quang Nhật | Planned (S2) | **PASS** *(unit, HTTP, DB suite)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 10 | **US-007** | EP-02 | FE-022 | Là thành viên BQT, tôi muốn tạo đợt đóng góp tự nguyện tách khỏi phí bắt buộc | Must | v1.0 | Sprint 2 | 2 | Lê Tuấn Vĩ | Planned (S2) | **PASS** *(sửa xong `S2-BUG-004`)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 11 | **US-008** | EP-03 | FE-031 | Là kế toán BQT, tôi muốn hệ thống sinh bảng thu đầu tháng cho mọi căn (Phí = diện tích × đơn giá) | Must | v1.0 | Sprint 2 | 5 | Nguyễn Quang Nhật | Planned (S2) | **PASS** *(preview HMAC, `revision`, sửa `S2-BUG-002`)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 12 | **US-009** | EP-03 | FE-032 | Là kế toán BQT, tôi muốn in giấy báo theo từng căn | Should | v1.0 | Sprint 2 | 3 | Đặng Gia Bảo | Planned (S2) | **PASS** *(Chrome CDP A4/A5 1/1 trang trên CSS `fa4ddbf` + lô 10 trang `597d3ff`)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 13 | **US-010** | EP-03 | FE-033 | Là thủ quỹ BQT, tôi muốn ghi tiền cư dân nộp (Tiền mặt / Chuyển khoản) và in biên lai | Must | v1.0 | Sprint 2 | 5 | Lê Tuấn Vĩ | Planned (S2) | **PASS** *(sửa `S2-BUG-001` + diễn tập Chrome CDP cắt mạng sau commit `FTC-37`)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 14 | **US-011** | EP-03 | FE-034 | Là thủ quỹ BQT, tôi muốn ghi số tiền một hộ ủng hộ theo đợt và theo quỹ | Must | v1.0 | Sprint 2 | 3 | Lê Tuấn Vĩ | Planned (S2) | **PASS** *(biên nhận `QY-...`, VOID có lý do)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 15 | **US-012** | EP-03 | FE-035 | Là kế toán BQT, tôi muốn xem các căn chưa nộp đủ trong kỳ | Must | v1.0 | Sprint 2 | 3 | Nguyễn Quang Nhật | Planned (S2) | **PASS** *(đã kiểm đủ lọc `UNPAID/PARTIAL/PAID/search` trên UI `fa4ddbf`)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 16 | **US-013** | EP-04 | FE-041 | Là thành viên BQT, tôi muốn xem lịch sử đóng tiền của một căn | Must | v1.0 | Sprint 2 | 3 | Đặng Gia Bảo | Planned (S2) | **PASS** *(bao gồm bản hủy & v1/v2)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 17 | **US-014** | EP-04 | FE-042 | Là kế toán BQT, tôi muốn xuất tổng số đã thu theo loại phí và theo quỹ | Must | v1.0 | Sprint 2 | 5 | Đặng Gia Bảo | Planned (S2) | **PASS** *(Excel 3 sheet `28,57 ms`, chống Formula Injection)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 18 | **US-018** | EP-05 | FE-051 | Là quản trị viên, tôi muốn gán vai trò chi tiết cho từng tài khoản | Should | v1.0 | Sprint 2 | 3 | Phạm Minh Hiếu | Planned (S2) | **PASS** *(5 vai trò, `token_version`, sửa `S2-BUG-003`)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 19 | **US-019** | EP-05 | FE-053 | Là quản trị viên, tôi muốn xem nhật ký thêm, sửa, xóa hồ sơ cư dân và giao dịch thu | Should | v1.0 | Sprint 2 | 3 | Phạm Minh Hiếu | Planned (S2) | **PASS** *(audit atomic trong transaction, trigger rollback DB)* | [VALIDATION.md §2](VALIDATION.md#2-checklist-nghiệm-thu-theo-user-story-sprint-2--11-us--cổng-cư-dân--bổ-sung-ui) |
| 20 | **US-020** | EP-06 | FE-061 | Khai báo xe và tính phí gửi xe tháng theo loại xe (xe máy 70.000 đ, ô tô 1.200.000 đ) | Could | v2.0 | Ngoài v1.0 | 5 | Nhóm v2.0 | Won't Have v1.0 | **Ngoài phạm vi v1.0 (chuyển v2.0)** | — |
| 21 | **US-021** | EP-06 | FE-062 | Nhập tiền điện, nước, Internet theo thông báo của nhà cung cấp | Could | v2.0 | Ngoài v1.0 | 3 | Nhóm v2.0 | Won't Have v1.0 | **Ngoài phạm vi v1.0 (chuyển v2.0)** | — |

> **Hạng mục mở rộng đã bàn giao & smoke-test trên `main` (`dae30f8` → `fa4ddbf`):** (1) **Cổng Cư dân** (`/` `ResidentHomePage`, `/my-bills` `ResidentBillsPage`, 6 API `/api/me/*`, chống IDOR `404` & chặn `'Chuyển đi'` `403`); (2) **Đăng ký yêu cầu tài khoản cư dân** (`/login` → `/resident-accounts` duyệt 1-click); (3) **Trực quan hóa Tòa nhà (`BuildingVisualizer`)** qua `GET /api/auth/building-map`. Cả 3 hạng mục đã vượt qua smoke-test trình duyệt Chrome CDP ngày `13/12/2026` (`0` lỗi console/JS) — xem [VALIDATION.md](VALIDATION.md) và [s2-smoke-fa4ddbf-20261213.json](evidence/s2-smoke-fa4ddbf-20261213.json).

---

## 3. Sprint 1 Backlog & Chi tiết 8 User Stories (Mục 3 & Mục 4)

- **Mục tiêu Sprint 1 (04/11 – 08/11/2026):** Hoàn thành luồng quản trị tài khoản BQT và quản lý căn hộ, hộ gia đình, nhân khẩu, lịch sử cư trú, tìm kiếm và xuất danh sách Excel (8 Must US — 23 Story Points).

| WBS | US ID | Chủ sở hữu | Lịch thực hiện | SP | Phụ thuộc | Tiêu chí chấp nhận (Acceptance Criteria) |
|---|---|---|---|---:|---|---|
| `3.1.1` | **US-015** | Phạm Minh Hiếu | 04/11/2026 | 3 | — | *Given* đăng nhập bằng tài khoản ADMIN, *When* nhập tên đăng nhập chưa trùng, họ tên và mật khẩu khởi tạo rồi bấm Cấp (hoặc BQT duyệt 1-click yêu cầu cư dân tự đăng ký / đặt lại mật khẩu 1-click), *Then* người đó đăng nhập được. Tài khoản chưa cấp/chưa duyệt không vào được màn hình nghiệp vụ. |
| `3.1.2` | **US-016** | Phạm Minh Hiếu | 04/11/2026 | 2 | 3.1.1 | *Given* ở màn hình đăng nhập, *When* nhập đúng tài khoản và mật khẩu, *Then* vào màn hình chính. *When* nhập sai (khóa tạm 5 phút sau 5 lần sai liên tiếp), *Then* ở lại màn hình đăng nhập và thấy báo lỗi. *When* chưa đăng nhập, *Then* không mở được màn hình căn hộ/cư dân. |
| `3.1.3` | **US-017** | Lê Tuấn Vĩ | 05/11/2026 | 2 | 3.1.2 | *Given* đã đăng nhập, *When* sửa họ tên hoặc số điện thoại và bấm Lưu, *Then* hồ sơ của tôi đổi. *When* nhập đúng mật khẩu hiện tại và mật khẩu mới rồi bấm Đổi mật khẩu, *Then* lần đăng nhập sau dùng mật khẩu mới. Không sửa được hồ sơ người khác. |
| `3.1.4` | **US-001** | Nguyễn Quang Nhật | 26/10 – 03/11 | 3 | 2.2 | *Given* đang ở màn hình chính, *When* nhập hoặc sửa nhanh tại chỗ số phòng và diện tích $> 0$ rồi bấm Lưu, *Then* căn đó xuất hiện/cập nhật trong danh mục và dùng cho các kỳ thu sau (không dùng diện tích $450\text{ m}^2$ khu đất). |
| `3.1.5` | **US-002** | Lê Tuấn Vĩ | 05/11 – 06/11 | 5 | 3.1.4 | *Given* đã chọn một căn, *When* nhập hoặc sửa nhanh họ tên, ngày sinh, CCCD, quan hệ với chủ hộ (hoặc bấm Đặt chủ hộ 1-click), *Then* người đó gắn với căn hộ và hiện trong danh sách nhân khẩu của căn (bắt buộc tạo Chủ hộ trước, mỗi căn 1 Chủ hộ). |
| `3.1.6` | **US-003** | Lê Tuấn Vĩ | 06/11/2026 | 2 | 3.1.5 | *Given* đang ở màn hình nhân khẩu, *When* nhập số phòng hoặc họ tên và bấm Tìm, *Then* danh sách chỉ còn hồ sơ khớp, phản hồi $< 2$ giây theo NFR-01. |
| `3.1.7` | **US-004** | Lê Tuấn Vĩ | 06/11 – 07/11 | 3 | 3.1.5 | *Given* nhân khẩu đã có trong hệ thống, *When* chọn trạng thái, nhập ngày bắt đầu và ngày kết thúc rồi bấm Xác nhận, *Then* trạng thái hiện tại đổi và lần đổi này còn lưu trong lịch sử. |
| `3.1.8` | **US-005** | Đặng Gia Bảo | 07/11 – 08/11 | 3 | 3.1.7 | *Given* đã có nhân khẩu và biến động, *When* chọn trạng thái và bấm Xuất, *Then* nhận được file Excel `.xlsx` gồm những người đang ở trạng thái đó kèm số phòng giữ nguyên số `0` đầu. |

---

## 3.2. Sprint 2 Backlog — Kế hoạch gốc (28/11) & Đối chiếu kết quả thực tế (13/12 · `fa4ddbf`)

Kế hoạch thực hiện gốc nằm tại [Sprint 2 Implementation Plan](./sprint2-implementation-plan.md). Kết quả kiểm chứng và nghiệm thu chính thức nằm tại [VALIDATION.md](./VALIDATION.md) và [Báo cáo Sprint Review](./SPRINT-REVIEW.md).

> **Lịch sử đối chiếu kế hoạch vs thực tế:**
> - **Mốc kế hoạch gốc (`13/11 – 30/11/2026`, rà soát `28/11`):** 11 US (8 Must + 3 Should — 38 SP ước lượng gốc), giữ nguyên cột `Kế hoạch gốc (28/11)` bên dưới để thấy tiến trình theo thời gian.
> - **Mốc tích hợp đầu (`08/12/2026`):** Hợp nhất code 11 US Sprint 2 lên nền SP1, phát hiện 4 lỗi `S2-BUG-001..004`.
> - **Mốc chốt kiểm thử S2 (`10/12/2026` · `597d3ff`):** Sửa xong 4/4 lỗi, chạy xanh `83/83` BE unit, `13/13` HTTP e2e, `27/27` MySQL DB suite, `28/28` FE unit, hiệu năng DEC-10 (`p95 = 13,29 ms`) và backup/restore 11 bảng (`634,93 ms`).
> - **Mốc hiện tại (`13/12/2026` · `main · fa4ddbf`):** Đồng bộ giao diện Lovable mới + yêu cầu tài khoản cư dân + `BuildingVisualizer`, đã chạy lại trọn bộ `83/83` BE unit + `13/13` HTTP e2e + `27/27` MySQL DB + `28/28` FE + hiệu năng DEC-10 (`p95 = 8,01 ms`) + backup/restore (`430,85 ms`) + **6/6 kịch bản smoke-test trình duyệt Chrome CDP PASS** (`0` lỗi console/JS, `43/43` FTC trong phạm vi PASS). Dự kiến báo cáo trên lớp **25/12/2026**.

| WBS | US ID | Chủ sở hữu | Lịch dự kiến | SP | Phụ thuộc | Tiêu chí chấp nhận (Acceptance Criteria) | Kế hoạch gốc (28/11) | Kết quả thực tế (13/12 · `fa4ddbf`) |
|---|---|---|---|---:|---|---|---|---|
| `3.3.1` | **US-006** | Nguyễn Quang Nhật | 13/11/2026 | 3 | 3.1.4 (`US-001`) | *Given* đăng nhập vai trò Kế toán/BQT, *When* nhập đơn giá phí dịch vụ trong khung $2.500\text{–}16.500\text{ đ/m}^2$ và phí quản lý $\ge 7.000\text{ đ/m}^2$ rồi bấm Lưu, *Then* hệ thống lưu cấu hình đơn giá áp dụng cho kỳ thu. *When* nhập ngoài khung quy định, *Then* từ chối lưu và báo lỗi. | Planned (0%) | **PASS** — Đã kiểm `FTC-S2-01..03, 23` ([VALIDATION](VALIDATION.md)) |
| `3.3.2` | **US-007** | Lê Tuấn Vĩ | 13/11 – 14/11 | 2 | 3.1.2 (`US-016`) | *Given* thành viên BQT đăng nhập, *When* tạo đợt đóng góp tự nguyện (tên quỹ, đợt vận động, ngày bắt đầu/kết thúc), *Then* đợt đóng góp được lưu tách biệt hoàn toàn với các khoản phí bắt buộc. | Planned (0%) | **PASS** — Đã kiểm `FTC-S2-04..05, 40..42`, sửa `S2-BUG-004` ([VALIDATION](VALIDATION.md)) |
| `3.3.3` | **US-008** | Nguyễn Quang Nhật | 16/11 – 18/11 | 5 | 3.1.4, 3.3.1 | *Given* đã có danh mục căn hộ kèm diện tích (`apartments.area`) và đơn giá phí, *When* kế toán chọn tháng/năm và bấm Sinh bảng thu đầu tháng, *Then* hệ thống tự động tạo hóa đơn cho mọi căn hộ theo công thức $\text{Phí} = \text{Diện tích} \times \text{Đơn giá}$. Không cho phép sinh trùng kỳ thu. | Planned (0%) | **PASS** — Đã kiểm `FTC-S2-06..07, 28..29, 31..33, 38..39`, sửa `S2-BUG-002` ([VALIDATION](VALIDATION.md)) |
| `3.3.4` | **US-009** | Đặng Gia Bảo | 19/11 – 20/11 | 3 | 3.3.3 (`US-008`) | *Given* bảng thu kỳ hiện tại đã được sinh, *When* chọn một căn hộ và bấm Xem/In giấy báo phí, *Then* hiển thị đúng số phòng, chủ hộ, diện tích, chi tiết từng khoản phí và tổng số tiền phải nộp. | Planned (0%) | **PASS** — Chrome CDP A4/A5 `1/1` trang trên CSS mới `fa4ddbf` + biên lai hủy `Đã hủy chứng từ` ([VALIDATION](VALIDATION.md)) |
| `3.3.5` | **US-010** | Lê Tuấn Vĩ | 19/11 – 23/11 | 5 | 3.3.3 (`US-008`) | *Given* căn hộ có khoản phải thu trong kỳ, *When* thủ quỹ nhập số tiền cư dân nộp, chọn hình thức (`Tiền mặt` / `Chuyển khoản`) và bấm Ghi nhận, *Then* giao dịch được lưu, cập nhật số đã nộp/còn nợ của căn hộ và xuất mẫu biên lai thu tiền. | Planned (0%) | **PASS** — Sửa `S2-BUG-001`, đã diễn tập Chrome CDP cắt mạng sau commit `FTC-37` không trùng tiền ([VALIDATION](VALIDATION.md)) |
| `3.3.6` | **US-011** | Lê Tuấn Vĩ | 16/11 – 18/11 | 3 | 3.3.2, 3.1.4 | *Given* đợt đóng góp tự nguyện đang mở, *When* thủ quỹ chọn căn hộ/hộ gia đình, chọn quỹ và nhập số tiền ủng hộ, *Then* hệ thống lưu khoản ủng hộ theo đúng đợt và quỹ mà không cộng lẫn vào công nợ phí bắt buộc. | Planned (0%) | **PASS** — Đã kiểm `FTC-S2-12, 36, 40..41` ([VALIDATION](VALIDATION.md)) |
| `3.3.7` | **US-012** | Nguyễn Quang Nhật | 24/11 – 25/11 | 3 | 3.3.5 (`US-010`) | *Given* đang trong hoặc sau kỳ thu, *When* kế toán mở danh sách công nợ theo kỳ, *Then* hệ thống lọc chính xác các căn hộ chưa nộp hoặc nộp chưa đủ (`total_paid < total_due`) kèm số tiền còn thiếu. | Planned (0%) | **PASS** — Đã kiểm DB suite `27/27` và lọc `UNPAID/PARTIAL/PAID/search` trên `/billing` `fa4ddbf` ([VALIDATION](VALIDATION.md)) |
| `3.3.8` | **US-013** | Đặng Gia Bảo | 24/11 – 26/11 | 3 | 3.3.5 (`US-010`) | *Given* chọn một căn hộ bất kỳ, *When* mở Lịch sử đóng tiền, *Then* hiển thị đầy đủ các lần nộp phí bắt buộc và ủng hộ tự nguyện theo thứ tự thời gian kèm người thu và phương thức thanh toán. | Planned (0%) | **PASS** — Đã kiểm `FTC-S2-14, 42, 45` ([VALIDATION](VALIDATION.md)) |
| `3.3.9` | **US-014** | Đặng Gia Bảo | 27/11 – 29/11 | 5 | 3.3.5, 3.3.6 | *Given* đã có dữ liệu thu phí và ủng hộ, *When* kế toán chọn kỳ thu và bấm Xuất báo cáo Excel, *Then* tải về file `.xlsx` tổng hợp chính xác tổng số tiền đã thu theo từng loại phí bắt buộc và theo từng quỹ tự nguyện. | Planned (0%) | **PASS** — Đã kiểm `FTC-S2-15, 24, 43..44`, xuất Excel `37,29 ms` ([VALIDATION](VALIDATION.md)) |
| `3.3.10` | **US-018** | Phạm Minh Hiếu | 16/11 – 18/11 | 3 | 3.1.2 (`US-016`) | *Given* đăng nhập bằng `ADMIN`, *When* gán vai trò chi tiết cho tài khoản BQT (`ADMIN`, `ACCOUNTANT`, `TREASURER`, `BQT`) ngay trên dòng tài khoản, *Then* hệ thống phân quyền truy cập API và menu tương ứng với vai trò được gán. | Planned (0%) | **PASS** — Đã kiểm `FTC-S2-16..17, 41`, sửa `S2-BUG-003` ([VALIDATION](VALIDATION.md)) |
| `3.3.11` | **US-019** | Phạm Minh Hiếu | 19/11 – 20/11 | 3 | 3.1.2 (`US-016`) | *Given* có thao tác thêm/sửa/xóa hồ sơ cư dân hoặc ghi nhận giao dịch thu phí, *When* `ADMIN` mở bảng Nhật ký hệ thống, *Then* hiển thị lịch sử thao tác (người thực hiện, hành động, đối tượng, thời gian). | Planned (0%) | **PASS** — Đã kiểm `FTC-S2-18..19, 26` + trigger rollback audit MySQL ([VALIDATION](VALIDATION.md)) |

---

## 3.3. Tiêu chí bổ sung nghiệm thu Sprint 2 và nối Sprint 1–2

Nguồn quy tắc chi tiết: [Thiết kế Sprint 2, mục 3.5–3.11](./sprint2-technical-base.md); nguồn ca kiểm thử: [Test Plan S2, mục 3–4](./test-plan-and-cases-s2.md). Đây là đề xuất làm rõ phạm vi ngày 28/11/2026 để nhóm chốt trước triển khai.

| US / phần liên quan | Tiêu chí chấp nhận bổ sung | Kiểm chứng |
|---|---|---|
| `US-001`, `002`, `004` (mở rộng nền S1) | Bảo toàn dữ liệu tài chính: chặn xóa căn/hộ/nhân khẩu/tài khoản đã có chứng từ (`ON DELETE RESTRICT`); giữ mô hình 1 hộ/căn của S1 *(bỏ chuyển giao hộ A → B và lịch sử diện tích quá khứ trong v1.0 theo DEC-02/03)* | `FTC-S2-33`, `42` |
| `US-006` | Chọn giá hiệu lực tại đầu kỳ; sửa giá không đổi hóa đơn cũ; audit ghi cùng transaction | `FTC-S2-01`–`03`, `23` |
| `US-007` | Tạo/đóng đợt có quyền riêng; đóng rồi không nhận thu mới; cư dân không thấy chi tiết tiền hộ khác | `FTC-S2-40`, `41`, `42` |
| `US-008` | Chỉ phát hành kỳ hiện tại/tương lai theo hộ hiện hữu, `apartments.area` và giá hiệu lực (chốt snapshot bất biến); preview thay đổi trả 409; phát hành atomic; **giữ hủy/thay hóa đơn sai với revision** và chặn khi còn khoản thu hợp lệ | `FTC-S2-28`, `29`, `31`, `32`, `38`, `39` |
| `US-009` | In lại không đổi dữ liệu, in nhiều giấy báo một lượt, bản hủy có dấu; A4/A5 không mất số phòng/dấu tiếng Việt | `FTC-S2-35`, `45` |
| `US-010` | Thu liên tiếp nhiều kỳ trong cùng panel nhưng mỗi xác nhận vẫn một hóa đơn; cùng key cùng payload trả giao dịch cũ, khác payload trả 409; rớt phản hồi sau commit không thu lần hai | `FTC-S2-34`–`37` |
| `US-011` | Đóng góp có biên nhận, idempotency và hủy có lý do; tổng quỹ khớp giao dịch hợp lệ; không trừ công nợ bắt buộc | `FTC-S2-36`, `40`, `41` |
| `US-012` | Tổng công nợ gồm nợ kỳ hiện tại và nợ lũy kế kỳ trước; số tổng và danh sách dùng cùng bộ lọc; không cộng hóa đơn hủy | `FTC-S2-34`, `44` |
| `US-013` | Nhân sự xem lịch sử của căn; cư dân chỉ xem phần của hộ mình (chống IDOR, chặn khi đã chuyển đi); chứng từ hủy vẫn có trong lịch sử | `FTC-S2-14`, `42`, `45` |
| `US-014` | Báo cáo theo kỳ/tháng thực thu Việt Nam khớp bảng và thẻ tổng; cùng quy tắc làm tròn; ghi thời điểm xuất và loại bản hủy khỏi tổng hợp | `FTC-S2-24`, `43`, `44` |
| `US-018`, `019` | Middleware quyền và audit tài chính là điều kiện bắt buộc của từng API ghi tiền ngay từ đầu; phân quyền quỹ tách tạo đợt/ghi tiền. Nhãn Should trong backlog gốc không cho phép bỏ các kiểm soát này khi triển khai thu phí | `FTC-S2-16`–`19`, `26`, `41` |
| Phi chức năng / Done toàn sản phẩm | E2E trên DB thật, hồi quy S1, backup/restore riêng, đo p95 trên dữ liệu quy định, in và giao diện hẹp có bằng chứng | `E2E-S2-01`, `OPS-S2-01`, `PERF-S2-01`, `UX-S2-01` |

**Thứ tự công việc đã cập nhật:**
1. Nền 6 bảng tài chính/audit, bảo toàn FK (`ON DELETE RESTRICT`) và hồi quy chức năng xóa S1; quyền và hàm audit trong transaction.
2. Đơn giá → preview/phát hành/hủy-thay hóa đơn → giấy báo.
3. Thu tiền/hủy thu/idempotency → công nợ theo kỳ → quyền tra cứu cư dân.
4. Quỹ tự nguyện → lịch sử/báo cáo → in theo lô và hoàn thiện UX.
5. E2E DB thật, kiểm thử đồng thời, backup/restore và hiệu năng; ghi kết quả trước khi đánh dấu Done.

**Giới hạn đã chốt cho v1.0 (28/11/2026 — DEC-01–DEC-11):** Chỉ phát hành bảng thu cho kỳ hiện tại hoặc tương lai (**bỏ sinh bù kỳ cũ** và bảng lịch sử diện tích `apartment_area_versions`); không chia phí theo ngày; căn trống bỏ qua; **bỏ chuyển giao hộ A → B tách lịch sử & nợ** (giữ 1 hộ/căn của S1, chỉ đổi đại diện trong cùng hộ); **giữ hủy & phát hành thay thế hóa đơn sai** (`cancel/replace` + `revision`); không thu gộp nhiều hóa đơn trong một giao dịch; không làm cổng thanh toán, hoàn tiền tự động hoặc khóa sổ kế toán.

## 4. Kiến trúc Phân tầng Client–Server & Design Patterns (Mục 10)

### 4.1. Kiến trúc Client–Server + Layered REST API (Khác biệt với Monolithic MVC)
Dự án **không sử dụng Monolithic MVC truyền thống** mà tách hẳn thành 2 ứng dụng độc lập giao tiếp qua giao thức HTTP REST API + JSON:
- **Client (`frontend/`):** Ứng dụng Single Page Application (React 19 + React Router 7 + Vite 8, **14 Page components / 13 Routes**), quản lý giao diện, trạng thái (`useState`, `AuthContext`) và gọi REST API qua `frontend/src/services/api.js` & `billingRequests.mjs`.
- **Server (`backend/`):** Ứng dụng Express 5 cung cấp REST API (**11 bảng MySQL**: 5 bảng S1 + 6 bảng S2), tổ chức theo **Kiến trúc phân tầng (Layered Architecture)** gồm 5 tầng tách biệt:
  1. **Routing Layer (`backend/api/routes/`):** Các nhóm route chính (`/api/auth`, `/api/accounts`, `/api/resident-accounts`, `/api/apartments`, `/api/residents`, `/api/fees/rates`, `/api/billing-periods`, `/api/bills`, `/api/payments`, `/api/campaigns`, `/api/contributions`, `/api/reports`, `/api/audit-logs`, `/api/me`).
  2. **Middleware Layer (`backend/middlewares/auth.js`):** Xác thực JWT token (`requireAuth` kiểm tra `token_version` trong DB) và kiểm tra 5 vai trò RBAC (`requireRoles`: `ADMIN`, `BQT`, `ACCOUNTANT`, `TREASURER`, `RESIDENT`).
  3. **Handler Layer (`backend/api/handlers/`):** Nhận HTTP request (`req.params`, `req.query`, `req.body`, `req.user`), gọi tầng Service và trả HTTP response (`JSON` hoặc `.xlsx` buffer).
  4. **Service & Validator Layer (`backend/services/`, `backend/validators/`):** Thực thi quy tắc nghiệp vụ, kiểm tra dữ liệu đầu vào và ném lỗi chuẩn `AppError(statusCode, message)`.
  5. **Repository Layer (`backend/repositories/`):** Chứa toàn bộ truy vấn SQL tham số hóa (`?`) trên 11 bảng (`userRepository.js`, `apartmentRepository.js`, `residentRepository.js`, `billingRepository.js`, ...) và quản lý Transaction ACID (`beginTransaction`, `SELECT ... FOR UPDATE`, `commit`, `rollback`).

### 4.2. Các Design Patterns áp dụng trong mã nguồn
- **Singleton Pattern (Module-level Shared Instance — `backend/config/database.js`):** Khởi tạo duy nhất một đối tượng MySQL Connection Pool (`export const pool = mysql.createPool(...)`) ở cấp ES Module và tái sử dụng xuyên suốt toàn bộ ứng dụng, tránh tạo kết nối tràn lan.
- **Repository Pattern (`backend/repositories/`):** Che giấu chi tiết câu lệnh SQL và ánh xạ dòng dữ liệu snake_case của MySQL sang object camelCase cho tầng Service, đồng thời tách biệt truy vấn nền Sprint 1 với truy vấn tài chính & kiểm toán Sprint 2 (`billingRepository.js`).
- **Strategy & Observer Patterns (`backend/strategies/`, `backend/observers/`):** Tách riêng quy tắc tính phí (`feeCalculationStrategy.js`) & xuất báo cáo Excel (`collectionReportExportStrategy.js`), thông báo sự kiện miền (`domainEventBus.js`), xác thực `idempotencyKey` (SHA-256 hash payload) và ghi `audit_logs` trong cùng transaction ACID.


**Xác nhận bổ sung trong chat ngày 28/11/2026:** DEC-04/06/08/09/10/11 đã chốt: phân bổ DV trước QL, không thu vượt nợ; giữ 5 vai trò/audit atomic; quỹ OPEN trong hạn VN, đóng rồi không mở lại, vẫn được VOID có lý do; hợp đồng API/phân trang hiện có; bộ A demo 990.000 và bộ B test 810.000. Nghiệm thu gọn 100 căn/400 nhân khẩu/6 kỳ/1.000 khoản thu/3 phiên và >=100 request, p95 API <2s, sinh kỳ/Excel <10s; backup trước migration/nghiệm thu và restore một lần DB riêng. Chưa làm backup tự động/RPO/RTO. 43 FTC trong phạm vi + 2 FTC ngoài phạm vi + 4 ca nghiệm thu; chưa có kết quả thực thi. Lịch và ước lượng lại vẫn cần nhóm xác nhận.
