# Đọc từ đây — Mục lục Hồ sơ Sản phẩm BlueMoon SE09 (Bản Nộp Cuối kỳ)

> **Bản chính thức dùng để chấm & nghiệm thu cuối kỳ (cập nhật 14/12/2026)**
> - **Phiên bản mã nguồn:** Nhánh `main` ([https://github.com/Solga-creator/IT3180_2026.1_Nhom9](https://github.com/Solga-creator/IT3180_2026.1_Nhom9))
> - **Phạm vi bàn giao:** **19/19 User Stories v1.0** (8 US Sprint 1 + 11 US Sprint 2 — 0 Should bị cắt) + **Cổng Cư dân** (`/`, `/my-bills`, 6 API `/api/me/*`) + **Yêu cầu tài khoản cư dân** + **Sơ đồ tòa nhà (`BuildingVisualizer`, scale diện tích tầng)** + **Dark Mode & In PDF chuẩn sáng** trên **11 bảng MySQL 8** & **14 Page components / 13 Routes**.
> - **Trạng thái lỗi & kiểm chứng:** Đã sửa triệt để **4/4 lỗi** `S2-BUG-001`..`004` cùng toàn bộ đợt hardening bảo vệ ngày `14/12/2026` (commit `b5cc405`): **89/89** BE unit + **14/14** HTTP e2e + **29/29** MySQL 8.0.46 DB + **38/38** FE tests + `oxlint` **0 errors, 0 warnings** + Vite production build sạch + hiệu năng DEC-10 (`p95 = 8,01 ms`) + backup/restore (`430,85 ms`) + **6/6 kịch bản smoke-test trình duyệt Chrome CDP**.
> - **Dự kiến báo cáo & nghiệm thu trên lớp:** **25/12/2026** *(chưa ký xác nhận — chờ buổi demo thực tế)*.

---

## 1. Lộ trình Đọc Nhanh cho Giảng viên / Người Chấm (5 Tài liệu Chính thức)

| TT | Hạng mục chấm | Tài liệu chính thức | Tóm tắt nội dung |
|---:|---|---|---|
| **1** | **Checklist nghiệm thu Sprint 2** | [`VALIDATION.md`](VALIDATION.md) | Bảng nghiệm thu chuẩn theo 11 US S2 + Cổng Cư dân + 48 `FTC-S2`, số liệu test đa mốc (`10/12`, `13/12` & `14/12`) & checklist trước demo 25/12 |
| **2** | **Báo cáo Sprint Review & Retrospective** | [`SPRINT-REVIEW.md`](SPRINT-REVIEW.md) | Kế hoạch vs thực tế, 4 lỗi đã sửa, **ROLE CHECK** 4 thành viên, kịch bản demo 4 luồng chính, Retrospective & khung ký xác nhận 25/12 |
| **3** | **Product Vision, Product Backlog & Sprint Backlog** | [`product-vision-and-backlog.md`](product-vision-and-backlog.md) | 21 US (19 v1.0 + 2 v2.0), giữ nguyên cột kế hoạch gốc (`28/11`) và đối chiếu cột kết quả thực tế (`13/12 · fa4ddbf`) |
| **4** | **Kiến trúc 5 mức & 25 Sơ đồ chính thức** | Bộ đóng gói Drive (`01_Kien_truc_5_Muc/` & `So_do/`) | Báo cáo Word `.docx` + `.md` nhúng ảnh PNG 2x & trọn bộ 25 sơ đồ UML 2.5 / ERD 11 bảng (`.svg`, `.png`, 10 `.drawio`, gồm cả `STATE_01`) |
| **5** | **Hồ sơ Quản lý Dự án & W02 (18 bảng Excel)** | Bộ đóng gói Drive (`Quan_ly_du_an/`) | 10 file W02 (`Raw log`, `As-is`, `Wish list`, `Visionary`, `Epics`, `Features`, `NFR`, `User story`, `Traceability Matrix`, `Product backlog`) + 8 bảng PM (Charter, WBS, Agile Plan, Gantt + CPM, Timeline, Dashboard, Risk Matrix, Risk Tracker) |

---

## 2. Danh mục Đầy đủ Tài liệu trong Thư mục `docs/` (Hồ sơ Sản phẩm)

### A. Tầm nhìn, Tổng quan, Yêu cầu, Quyết định & Kiến trúc
- [`BlueMoon_SE09_Tai_lieu_tong_quan.md`](BlueMoon_SE09_Tai_lieu_tong_quan.md) & [`BlueMoon_SE09_Tai_lieu_tong_quan.pdf`](BlueMoon_SE09_Tai_lieu_tong_quan.pdf): Tài liệu tổng quan dự án (Bối cảnh — Vấn đề — Giải pháp — Kiến trúc — Kết quả).
- [`product-vision-and-backlog.md`](product-vision-and-backlog.md): Product Vision, ADR-001 (Web Client–Server), Product Backlog 21 US, Sprint 1–2 Backlog chốt thực tế.
- [`sprint2-decisions.md`](sprint2-decisions.md): Sổ 11 quyết định kiến trúc & phạm vi đã chốt (`DEC-01`..`DEC-11`).
- [`sprint2-technical-base.md`](sprint2-technical-base.md): Thiết kế kỹ thuật Sprint 2 (schema 6 bảng tài chính/audit, quy tắc phân bổ tiền, idempotency, VOID, ma trận 5 vai trò RBAC).
- [`api-contract-s2.md`](api-contract-s2.md): Hợp đồng REST API JSON, tham số truy vấn và mã lỗi Sprint 2.
- [`project-summary-and-roadmap.md`](project-summary-and-roadmap.md): Tổng hợp lộ trình và hiện trạng dự án.

### B. Nghiệm thu, Kiểm thử & Truy vết (QA & Verification)
- [`VALIDATION.md`](VALIDATION.md): **Checklist nghiệm thu chính thức** (bản dùng để chấm).
- [`SPRINT-REVIEW.md`](SPRINT-REVIEW.md): **Báo cáo Sprint Review, Bàn giao cuối kỳ, ROLE CHECK & Retrospective**.
- [`test-report-s2.md`](test-report-s2.md) & [`traceability-matrix-s2.md`](traceability-matrix-s2.md): Báo cáo kiểm thử chi tiết 48 `FTC-S2` và ma trận truy vết US → Code → API → Test.
- [`test-plan-and-cases-s2.md`](test-plan-and-cases-s2.md) & [`sprint2-test-data.md`](sprint2-test-data.md): Kế hoạch kiểm thử và dữ liệu mẫu chuẩn (`810.000đ` / `990.000đ`).
- [`sprint2-open-bugs.md`](sprint2-open-bugs.md): Hồ sơ 4 lỗi `S2-BUG-001`..`004` (đã **FIXED 4/4** ngày 10/12).
- [`test-plan-and-cases-s1.md`](test-plan-and-cases-s1.md), [`test-report-s1.md`](test-report-s1.md), [`traceability-matrix-s1.md`](traceability-matrix-s1.md), [`regression-checklist-s1.md`](regression-checklist-s1.md): Hồ sơ kiểm thử & hồi quy Sprint 1.
- `evidence/`: Bằng chứng JSON chạy thực tế MySQL 8.0.46 & Chrome CDP ([`s2-final-verification-20261214.json`](evidence/s2-final-verification-20261214.json) gắn commit `b5cc405`, [`s2-smoke-fa4ddbf-20261213.json`](evidence/s2-smoke-fa4ddbf-20261213.json), `s2-performance.json`, `s2-backup-restore.json`, `s2-completion-recheck.json`, `s2-validation.json`).

### C. Kế hoạch Triển khai, Giao diện, Demo & Vận hành
- [`huong-dan-cai-dat.md`](huong-dan-cai-dat.md) & [`huong-dan-su-dung.md`](huong-dan-su-dung.md): Cài đặt môi trường local (Vite `5174` / Express `3001` / MySQL 8) và hướng dẫn vận hành đầy đủ Sprint 1 + Sprint 2 theo 5 vai trò.
- [`demo-script-25-12.md`](demo-script-25-12.md): Kịch bản demo 4 luồng bảo vệ 25/12, tài khoản mẫu, quy trình reset DB và hỏi đáp Q&A.
- [`wireframes-and-ui-base-s1.md`](wireframes-and-ui-base-s1.md), [`wireframes-sprint2-uiux.md`](wireframes-sprint2-uiux.md) & [`floor-plan-area-scale.md`](floor-plan-area-scale.md): Đặc tả giao diện Sprint 1, Sprint 2 và quy tắc scale diện tích sơ đồ tầng (`BuildingVisualizer`).
- [`sprint2-implementation-plan.md`](sprint2-implementation-plan.md) & [`huong-dan-lam-sprint2.md`](huong-dan-lam-sprint2.md): Kế hoạch 12 task `T00`–`T11` và quy ước phát triển Sprint 2.
- [`sprint2-handover.md`](sprint2-handover.md): Nhật ký lịch sử tích hợp Sprint 2 (`08/12`) kèm banner cập nhật trạng thái cuối (`13/12`).
- Root repo: [`../README.md`](../../../README.md), [`../CHANGELOG.md`](../../../CHANGELOG.md), [`../CONTRIBUTING.md`](../../../CONTRIBUTING.md).

---

## 3. Lưu ý Bản Chính thức vs Bản Nháp / Lưu trữ Lịch sử

| Tài liệu / Thư mục | Vai trò trong bản nộp | Ghi chú |
|---|---|---|
| `So_do/` (25 sơ đồ SVG/PNG + 10 `.drawio`) & `01_Kien_truc_5_Muc/` trên Drive | **Bản sơ đồ & kiến trúc CHÍNH THỨC** | Đã hiệu đính 100% theo nhánh `main` (11 bảng, 14 Pages, 0 chồng chữ, gồm cả `STATE_01`) |
| `docs/bluemoon-class.puml` & `docs/bluemoon-usecase.drawio` | **Bản nháp tham khảo trong repo** | Giữ để đối chiếu lịch sử; chấm điểm sơ đồ theo bộ 25 sơ đồ chính thức ở `So_do/` |
| Các tab Draw.io tiền tố `ARCHIVE_20261124__*` | **Bản lưu trữ lịch sử Sprint 1** | Không dùng để chấm thiết kế v3 cuối kỳ |
| `sprint2-handover.md` (phần 08/12) & cột *Kế hoạch gốc (28/11)* | **Bản đối chiếu lịch sử** | Giữ nguyên để thấy rõ quá trình xử lý 4 lỗi và đối chiếu kế hoạch vs thực tế |

---

## 4. Quy ước Thuật ngữ Dùng Thống nhất

- **Căn hộ** là phòng vật lý (`apartments`, `area > 0`); **hộ gia đình** (`households`) gắn 1–1 với căn hộ theo mô hình v1.0 (`DEC-03`).
- **Kỳ hóa đơn** (`billing_month`) là tháng phát sinh nghĩa vụ; **tháng thực thu** (`paid_at` theo giờ VN) là tháng nhận tiền.
- **Trạng thái thanh toán**: `UNPAID` / `PARTIAL` / `PAID`; **vòng đời hóa đơn**: `ISSUED` / `CANCELLED`; **giao dịch**: `VALID` / `VOIDED`.
- **Snapshot**: Diện tích, đơn giá và tên chủ hộ được chốt bất biến trên hóa đơn lúc phát hành; sửa đơn giá mới không làm thay đổi hóa đơn cũ.
- **Idempotency Replay**: Gửi lại đúng `idempotencyKey` + payload sau lỗi mạng/`401` trả về giao dịch cũ, không tạo khoản thu trùng.
