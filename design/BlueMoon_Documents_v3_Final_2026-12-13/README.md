# BlueMoon SE09 — Bộ Hồ sơ Nộp Cuối kỳ: Sản phẩm, Kiến trúc 5 mức, 25 Sơ đồ & Quản lý Dự án (Final v3 · 14/12/2026)

Bộ hồ sơ hoàn chỉnh **100%** cho **Sprint 1 + Sprint 2 + Cổng Cư dân + Đợt Hardening Bảo vệ** của đồ án **BlueMoon SE09**, đồng bộ trực tiếp với mã nguồn mới nhất trên nhánh **`main`** (commit mã nguồn **`b5cc405`**, kèm bằng chứng kiểm chứng `s2-final-verification-20261214.json`). Dự kiến báo cáo & nghiệm thu trên lớp: **25/12/2026**.

## Đọc từ đây — Các Đầu mục Chấm điểm Chính thức

| TT | Hạng mục | Đường dẫn chính thức trong gói này |
|---:|---|---|
| **1** | **Mục lục hồ sơ sản phẩm (Đọc từ đây)** | [`01_Tai_lieu/README.md`](01_Tai_lieu/README.md) · [`01_Tai_lieu/BlueMoon_SE09_Tai_lieu_tong_quan.pdf`](01_Tai_lieu/BlueMoon_SE09_Tai_lieu_tong_quan.pdf) |
| **2** | **Checklist nghiệm thu Sprint 2 chính thức (48 FTC)** | [`01_Tai_lieu/VALIDATION.md`](01_Tai_lieu/VALIDATION.md) |
| **3** | **Báo cáo Sprint Review, ROLE CHECK & Retrospective** | [`01_Tai_lieu/SPRINT-REVIEW.md`](01_Tai_lieu/SPRINT-REVIEW.md) |
| **4** | **Kịch bản Demo & Hỏi đáp Bảo vệ 25/12** | [`01_Tai_lieu/demo-script-25-12.md`](01_Tai_lieu/demo-script-25-12.md) |
| **5** | **Product Vision, Product Backlog & Sprint Backlog thực tế** | [`01_Tai_lieu/product-vision-and-backlog.md`](01_Tai_lieu/product-vision-and-backlog.md) · [`Quan_ly_du_an/SE_9-W02-Product backlog.xlsx`](Quan_ly_du_an/SE_9-W02-Product%20backlog.xlsx) |
| **6** | **Hồ sơ Yêu cầu W02 & Quản lý Dự án (18 bảng Excel)** | [`Quan_ly_du_an/`](Quan_ly_du_an/) *(10 workbook W02 + 8 bảng PM & CPM trên Drive)* |
| **7** | **Báo cáo Kiến trúc 5 mức & 25 Sơ đồ UML/ERD chính thức** | [`01_Kien_truc_5_Muc/Phan_tich_Kien_truc_5_muc_BlueMoon_SE09.docx`](01_Kien_truc_5_Muc/Phan_tich_Kien_truc_5_muc_BlueMoon_SE09.docx) · [`index.html`](index.html) (`So_do/`) |
| **8** | **Mã nguồn GitHub (nhánh `main` · `b5cc405`)** | [https://github.com/Solga-creator/IT3180_2026.1_Nhom9](https://github.com/Solga-creator/IT3180_2026.1_Nhom9) |

> **Lưu ý phân biệt bản chính thức:** Bộ **25 sơ đồ** trong `So_do/` là bản **chính thức** dùng để chấm (đã bổ sung `STATE_01_Bill_And_Account_Lifecycle`); các bản nháp cũ trong repo (`docs/bluemoon-class.puml`, `docs/bluemoon-usecase.drawio`) đã được gỡ khỏi thư mục nộp `01_Tai_lieu/` để tránh nhầm lẫn; các tab `ARCHIVE_20261124__*` là bản lưu trữ lịch sử Sprint 1.

## Phạm vi chuẩn hóa & Cập nhật 14/12/2026 (`main · b5cc405`)

- **Đầy đủ Báo cáo Phân tích Kiến trúc 5 mức + Bước 6 Kiểm chứng** trong `01_Kien_truc_5_Muc/` (`.docx` & `.md`), đã hiệu đính 100% tên file/route/schema và nhúng lại trọn bộ **18 hình PNG 2x** mới nhất.
- **Chốt đúng 11 bảng MySQL 8** theo `DEC-01`..`DEC-11`: `users`, `apartments`, `households`, `residents`, `residency_events` (Sprint 1) và `fee_rate_configs`, `apartment_bills`, `fee_payments`, `voluntary_campaigns`, `voluntary_contributions`, `audit_logs` (Sprint 2).
- **Đồng bộ trọn vẹn mã nguồn chốt cuối kỳ trên `main` (`b5cc405`)**:
  - Đầy đủ 19/19 US v1.0, Cổng Cư dân (`/`, `/my-bills`, 6 API `/api/me/*`), `GET /api/auth/building-map`, **14 Page components / 13 Routes**, `BuildingVisualizer` tỷ lệ diện tích, Dark Mode & in PDF chuẩn sáng, cô lập `household_id` & `replaceBill` khi đổi hộ, chặn gửi form khi lỗi lưu idempotency, đồng nhất form/đồng hồ đơn giá, chọn căn đa trang & lọc `unpaidOnly` gồm `PARTIAL`, nhật ký chênh lệch cả Phí dịch vụ & Phí quản lý, FK migration tự phục hồi.
  - Kết quả kiểm chứng trực tiếp trên `main (b5cc405)`: **89/89** Backend Unit PASS, **14/14** HTTP e2e PASS, **29/29** MySQL 8.0.46 DB PASS, **38/38** Frontend Tests PASS, `oxlint` **0 errors / 0 warnings**, Vite production build sạch.
- **Toàn bộ 25 Sơ đồ chuẩn UML 2.5 & Crow's Foot (0 lỗi chồng chữ)**: gồm 24 sơ đồ cốt lõi + `STATE_01_Bill_And_Account_Lifecycle`.

## Cấu trúc thư mục

- [`index.html`](index.html): Cổng tra cứu offline toàn bộ **25 sơ đồ** (lọc theo 9 nhóm, phóng to lightbox) cùng truy cập nhanh `01_Kien_truc_5_Muc`, `01_Tai_lieu`, `Quan_ly_du_an`.
- [`catalog.json`](catalog.json): Danh mục JSON đầy đủ **25 sơ đồ**.
- [`REPOSITORY-README.md`](REPOSITORY-README.md), [`CHANGELOG.md`](CHANGELOG.md), [`CONTRIBUTING.md`](CONTRIBUTING.md): Bản tham chiếu quản trị từ root repository.
- `01_Kien_truc_5_Muc/`: Báo cáo Word hoàn chỉnh ([`Phan_tich_Kien_truc_5_muc_BlueMoon_SE09.docx`](01_Kien_truc_5_Muc/Phan_tich_Kien_truc_5_muc_BlueMoon_SE09.docx)) và bản Markdown ([`.md`](01_Kien_truc_5_Muc/Phan_tich_Kien_truc_5_muc_BlueMoon_SE09.md)).
- `01_Tai_lieu/`: Toàn bộ tài liệu đặc tả/kiểm thử/nghiệm thu chuẩn hóa từ `docs/` (gồm [`README.md`](01_Tai_lieu/README.md), [`BlueMoon_SE09_Tai_lieu_tong_quan.pdf`](01_Tai_lieu/BlueMoon_SE09_Tai_lieu_tong_quan.pdf), [`VALIDATION.md`](01_Tai_lieu/VALIDATION.md), [`SPRINT-REVIEW.md`](01_Tai_lieu/SPRINT-REVIEW.md), [`demo-script-25-12.md`](01_Tai_lieu/demo-script-25-12.md), [`product-vision-and-backlog.md`](01_Tai_lieu/product-vision-and-backlog.md)) và **6 file bằng chứng JSON** trong `evidence/` (gồm [`s2-final-verification-20261214.json`](01_Tai_lieu/evidence/s2-final-verification-20261214.json)).
- *(Ghi chú: Các mockup/wireframe giao diện cũ và file log nháp nội bộ đã được gỡ khỏi bộ nộp.)*
- `So_do/`:
  - `Nguon_Drawio/`: **10 file nguồn `.drawio`** (gồm `State_Diagrams.drawio` và bảo toàn tab gốc `ARCHIVE_20261124__*`).
  - `SVG/`: **25 file vector `.svg`** (0 lỗi chồng chữ).
  - `PNG/`: **25 file ảnh `.png`** (đồng bộ 1–1 với SVG).
- `Quan_ly_du_an/`: Trọn bộ **18 file Excel** trên Drive gồm 10 workbook W02 (`Raw log`, `As is scenario`, `Client wish list`, `Visionary scenario`, `Epics`, `Features`, `NFR`, `User story`, `Traceability Matrix`, `Product backlog`) và 8 bảng quản lý dự án (Project Charter, WBS, Agile Plan, Gantt Chart + `CPM & Thực tế`, Timeline + CPM, Dashboard, Risk Matrix, Risk Tracker).

## Danh mục 25 Sơ đồ (`So_do/`)

| Mã trang | Nhóm | Tên sơ đồ | File nguồn Draw.io |
|---|---|---|---|
| `UML_00_BanDo_TongQuan_v3` | Tổng quan | Bản đồ Hệ thống Tài liệu Kiến trúc & Đặc tả UML 2.5 / ERD — BlueMoon SE09 (Final v3) | `UML_Overview.drawio` |
| `ARCH_01_System_Context` | Kiến trúc 5 mức | Kiến trúc Mức 1 (System Architecture) — The Image of New Systems BlueMoon SE09 | `Architecture_5Levels.drawio` |
| `ARCH_02_Subsystem_Architecture` | Kiến trúc 5 mức | Kiến trúc Mức 2 (Subsystem Architecture) — Phân rã 7 Phân hệ Nghiệp vụ & Trục Kiểm toán | `Architecture_5Levels.drawio` |
| `ERD_01_Full_11_Tables` | ERD | ERD Tổng thể — 11 Bảng MySQL Chính thức (Sprint 1 + Sprint 2) | `Database_ERD.drawio` |
| `ERD_02_Financial_Integrity` | ERD | ERD Trọng tâm — Toàn vẹn Tài chính, Bất biến Snapshot & Audit (Sprint 2) | `Database_ERD.drawio` |
| `UC_00_TongQuan_HeThong` | Use Case | UML Use Case Tổng quan — Hệ thống Quản trị Chung cư BlueMoon SE09 | `UseCase_Diagrams.drawio` |
| `UC_01_CuTru_TaiKhoan_S1` | Use Case | UML Use Case Chi tiết Sprint 1 — Căn hộ, Hộ/Nhân khẩu, Cư trú & Tài khoản | `UseCase_Diagrams.drawio` |
| `UC_02_ThuPhi_Quy_KiemToan_S2` | Use Case | UML Use Case Chi tiết Sprint 2 — Thu phí, Quỹ Tự nguyện, Báo cáo, Phân quyền & Kiểm toán | `UseCase_Diagrams.drawio` |
| `CLASS_01_Domain_Model` | Class Diagram | UML Class Diagram — Mô hình Thực thể Miền & Enumerations (11 Entities) | `Class_Diagram.drawio` |
| `CLASS_02_Backend_Layered` | Class Diagram | UML Module / Class Diagram — Kiến trúc Phân tầng Backend (Express 5 ESM) | `Class_Diagram.drawio` |
| `CLASS_03_Design_Patterns` | Class Diagram | UML Class Diagram — Mẫu Thiết kế Strategy & Observer (Trong Code Thực tế) | `Class_Diagram.drawio` |
| `SEQ_01_Auth_Security` | Sequence Diagram | UML Sequence Diagram — Xác thực, Khóa tạm 5 lần, Đổi Vai trò & Chặn Mật khẩu tạm | `Sequence_Diagrams.drawio` |
| `SEQ_02_Preview_Generate_Bills` | Sequence Diagram | UML Sequence Diagram — Xem trước (previewToken) & Phát hành Bảng thu Kỳ (US-008) | `Sequence_Diagrams.drawio` |
| `SEQ_03_Payment_Idempotent` | Sequence Diagram | UML Sequence Diagram — Thu phí Bắt buộc, Phân bổ DV→QL & Chống thu trùng (S2-BUG-001) | `Sequence_Diagrams.drawio` |
| `SEQ_04_Void_And_Replace_Bill` | Sequence Diagram | UML Sequence Diagram — Hủy khoản thu (VOID) & Hủy/Thay thế Hóa đơn (DEC-05) | `Sequence_Diagrams.drawio` |
| `SEQ_05_Resident_Portal_Report` | Sequence Diagram | UML Sequence Diagram — Cổng Cư dân (Chống IDOR) & Xuất Báo cáo Excel (US-014) | `Sequence_Diagrams.drawio` |
| `SEQ_06_Voluntary_Fund` | Sequence Diagram | UML Sequence Diagram — Quỹ Đóng góp Tự nguyện (US-007, US-011) & Hủy/Đóng Đợt (DEC-08) | `Sequence_Diagrams.drawio` |
| `ACT_01_Residency_And_Export` | Activity Diagram | Activity Diagram (Swimlane) — Biến động Cư trú theo Ngày VN, Thu hồi Phiên & Xuất Excel | `Activity_Diagrams.drawio` |
| `ACT_02_Billing_Generate_Replace` | Activity Diagram | Activity Diagram (Swimlane) — Preview, Phát hành Bảng thu & Hủy/Thay Hóa đơn (S2-BUG-002 Fix) | `Activity_Diagrams.drawio` |
| `ACT_03_Payment_Retry_Void` | Activity Diagram | Activity Diagram (Swimlane) — Thu phí, Phân bổ DV→QL, Giữ Idempotency Key & Hủy Thu (VOID) | `Activity_Diagrams.drawio` |
| `ACT_04_Voluntary_And_Resident` | Activity Diagram | Activity Diagram (Swimlane) — Quỹ Tự nguyện (US-007, US-011) & Cổng Tra cứu Cư dân | `Activity_Diagrams.drawio` |
| `ACT_05_Account_Auth_RBAC` | Activity Diagram | Activity Diagram (Swimlane) — Cấp Tài khoản, Đăng nhập Bảo mật & Phân quyền RBAC (US-015..018) | `Activity_Diagrams.drawio` |
| `COMP_01_System_Architecture` | Component | UML Component Diagram — Kiến trúc Thành phần Client–Server BlueMoon SE09 | `Component_Diagram.drawio` |
| `DEPLOY_01_Production_Local` | Deployment | UML Deployment Diagram — Hạ tầng Production (Vercel + Render + MySQL 8), CI/CD & Local | `Deployment_Diagram.drawio` |
| `STATE_01_Bill_And_Account_Lifecycle` | State Machine | UML State Diagram — Vòng đời Hóa đơn (`apartment_bills`) & Tài khoản Cư dân (`users`) | `State_Diagrams.drawio` |
