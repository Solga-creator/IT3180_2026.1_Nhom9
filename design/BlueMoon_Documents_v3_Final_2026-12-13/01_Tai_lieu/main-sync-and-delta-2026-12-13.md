# Đối soát Đồng bộ Nhánh `main` (`fa4ddbf`) & Cập nhật Bộ Tài liệu v3 (13/12/2026)

Tài liệu này ghi nhận đầy đủ mọi cập nhật từ mốc chốt Sprint 2 cũ (`fix/s2-audit-and-portal-sync`, commit `597d3ff`, ngày 10/12/2026 — merge vào `main` ngày 12/12/2026 qua `bd5a956`) đến trạng thái mới nhất trên nhánh **`main`** (commit **`fa4ddbf`**, ngày 13/12/2026), đảm bảo toàn bộ hồ sơ dự án khớp **100%** với mã nguồn hiện tại.

## 1. Lịch sử Commit mới nhất trên nhánh `main`

| Commit | Nhánh | Nội dung chính |
|---|---|---|
| `597d3ff` | `fix/s2-audit-and-portal-sync` | Hoàn tất audit toàn dự án, hardening, print CSS A4/A5 và CI GitHub Actions |
| `bd5a956` | `main` | Merge toàn bộ Sprint 1 + Sprint 2 (`fix/s2-audit-and-portal-sync`) vào `main` |
| `dae30f8` | `main` | `feat(ui): redesign BlueMoon SE09 with Lovable floating nav, building visualizer, and showcase landing` (+ endpoint `GET /api/auth/building-map`) |
| `fa4ddbf` | `main` (HEAD) | `Align the BlueMoon UI with the Lovable mockups and let residents request accounts` (36 files: +8609 / -5798 dòng; thêm `OverviewPage`, `ResidentBillsPage`, `/apartments`, `/my-bills`, `Visuals.jsx`, `navigation.js`, `occupancy.js`, 5 CSS modules, 8 Lovable mockups, `docs/bluemoon-class.puml`, `docs/bluemoon-usecase.drawio`) |

## 2. Bổ sung Hợp đồng API & Kiến trúc Frontend (Delta)

- **Backend API (từ `dae30f8`, giữ nguyên schema 11 bảng MySQL)**:
  - `GET /api/auth/building-map` (`requireAuth`, `requirePasswordChanged` trong `backend/api/routes/authRoutes.js`): trả `{ apartments: [{ id, roomNumber, area }] }` từ `apartmentRepository.listApartments()`.
- **Frontend SPA (cập nhật tới `fa4ddbf`)**:
  - **14 Page components / 13 Routes** (chi tiết trong `02_Giao_dien/UI-REDESIGN-MAIN-2026-12-13.md`):
    - Tách trang tổng quan nhân sự `/` (`OverviewPage.jsx`) và quản lý căn hộ `/apartments` (`HomePage.jsx`).
    - Tách cổng cư dân thành `/` (`ResidentHomePage.jsx`) và `/my-bills` (`ResidentBillsPage.jsx` với guard `RequireResident`).
  - Luồng tài khoản cư dân trên giao diện: cư dân tự gửi yêu cầu đăng ký tài khoản (`PENDING`) ở màn hình đăng nhập; Ban quản trị phê duyệt yêu cầu.
  - Bổ sung các module UI/CSS mới: `components/ui/BuildingVisualizer.jsx`, `components/ui/Visuals.jsx`, `layouts/navigation.js`, `utils/occupancy.js`, và 5 file CSS tách lớp (`tokens.css`, `global.css`, `layout.css`, `pages.css`, `visuals.css`).

## 3. Kết quả Kiểm chứng Tự động trên `main` (`fa4ddbf`) — 13/12/2026

| Bộ kiểm thử | Lệnh chạy | Kết quả thực tế |
|---|---|---|
| Backend Unit Tests | `npm --prefix backend test` | **83 / 83 PASS** (0 fail) |
| Frontend Unit & UI Tests | `npm --prefix frontend test` | **28 / 28 PASS** (0 fail) |
| Frontend Static Lint | `npm --prefix frontend run lint` (`oxlint`) | **0 errors**, **9 warnings** trên 45 files (helper exports tại `BuildingVisualizer.jsx` & `Visuals.jsx`, `voluntaryCol` chưa dùng tại `ReportsAndHistoryPage.jsx:131`, `useMemo` deps tại `AuditLogsPage.jsx:119`) |
| Frontend Transform | `vite build` | **65 modules transformed** không lỗi cú pháp (trên máy local cần quyền xóa `frontend/dist/assets` cũ nếu ghi đè) |

## 4. Danh mục Sửa lỗi & Chuẩn hóa Bộ Hồ sơ v3 (13/12/2026)

1. **Báo cáo Kiến trúc 5 mức (`01_Kien_truc_5_Muc/Phan_tich_Kien_truc_5_muc_BlueMoon_SE09.md` & `.docx`)**:
   - Sửa toàn bộ sai lệch tên file/route so với code thật (`AuthProvider.jsx`, `services/billingRequests.mjs`, `collectionReportExportStrategy.js`, bỏ `auditLogObserver.js` không tồn tại, cập nhật `/` + `/apartments` + `/my-bills` thay cho `/resident`).
   - Hiệu đính Bảng CSDL Mục 5.1 khớp 100% `database.js` & `sprint2Migration.js` (`DECIMAL(10,2)`, bỏ `UK cccd`/`is_head`/`ENUM` sai trên `residents`, sửa `recorded_by`, `apartment_bill_id`, `service_paid_amount`, `management_paid_amount`, `before_data`/`after_data`).
   - Nhúng lại đầy đủ **18/18 hình PNG 2x mới** đã sửa lỗi & đồng bộ `fa4ddbf` vào trong file `.docx`.
2. **Toàn bộ 24 Sơ đồ (`03_So_do/`: 9 `.drawio`, 24 `.svg`, 24 `.png` 2x)**:
   - Sửa `UC_00` (mũi tên `«include»` sai đích → `US-008 → US-006`, định tuyến hành lang 0 đè chữ, đủ toàn quyền `ADMIN`), `UC_01` (tách overlap `«include»`/`«extend»`, nắn dây `RESIDENT`), `UC_02` (tách 2 cặp nhãn chồng, chuẩn hóa `US-006`/`US-007`).
   - Sửa `ERD_01` (bổ sung `created_at/updated_at` cho `apartment_bills`, đánh dấu `[UK*]` composite key), `CLASS_02` (tách overlap `routes S1`/`calls`, thêm `/building-map`), `COMP_01` (14 Pages / 13 Routes, `OverviewPage`, `ResidentBillsPage`, `BuildingVisualizer`, `Visuals`, `navigation.js`, `occupancy.js`), `DEPLOY_01` (`main · fa4ddbf`, `3306/4000 TLS`, `oxlint 0 err`).
   - Sửa overlap trên `SEQ_03`, `SEQ_04`, `SEQ_05` và sơ đồ mới `SEQ_06_Voluntary_Fund` → quét tự động xác nhận **0 overlaps trên cả 24/24 SVG**.
