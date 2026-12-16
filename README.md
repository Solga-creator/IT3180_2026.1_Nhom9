# BlueMoon SE09

> **Bản hoàn thiện cuối kỳ (14/12/2026 — nhánh `main` · commit `b5cc405`):** Đầy đủ **19/19 User Stories v1.0** (8 US Sprint 1 + 11 US Sprint 2) + **Cổng Cư dân** + **Sơ đồ tòa nhà (`BuildingVisualizer`, scale theo diện tích)** + **Dark Mode & In PDF chuẩn sáng** trên **11 bảng MySQL 8** & **14 Page components / 13 Routes**. Kiểm chứng mới nhất: Backend **89/89** unit + **14/14** HTTP e2e + **29/29** MySQL 8 DB suite (`npm run test:db`), Frontend **`oxlint` 0 lỗi / 0 cảnh báo** + **38/38** tests + Vite build sạch, CI gate trước khi deploy Vercel (`.github/workflows/ci.yml` → `deploy-vercel.yml`). Xem [Mục lục hồ sơ](docs/README.md), [Tài liệu tổng quan](docs/BlueMoon_SE09_Tai_lieu_tong_quan.md) và [Checklist nghiệm thu](docs/VALIDATION.md).

Ứng dụng web quản lý cư trú, tài khoản, phân quyền và thu phí chung cư BlueMoon (Nhóm SE09 — IT3180), xây dựng bằng JavaScript với React 19 / Vite 8, Express 5 và MySQL 8.

## Tổng hợp hồ sơ & tài liệu

- [Bắt đầu từ đây — mục lục hồ sơ theo vai trò](docs/README.md) · [Tài liệu tổng quan (.md)](docs/BlueMoon_SE09_Tai_lieu_tong_quan.md) · [Bản PDF](docs/BlueMoon_SE09_Tai_lieu_tong_quan.pdf)
- [Checklist nghiệm thu cuối kỳ (`VALIDATION.md`)](docs/VALIDATION.md) · [Báo cáo Sprint Review & ROLE CHECK](docs/SPRINT-REVIEW.md)
- [Hợp đồng API Sprint 2 (v1.0 Final)](docs/api-contract-s2.md) · [Kịch bản demo bảo vệ 25/12](docs/demo-script-25-12.md)
- [Hướng dẫn cài đặt](docs/huong-dan-cai-dat.md) · [Hướng dẫn sử dụng đầy đủ S1+S2](docs/huong-dan-su-dung.md) · [Quy trình làm việc nhóm](CONTRIBUTING.md)
- [Bộ Hồ sơ Kiến trúc 5 mức, Sơ đồ UML/ERD & Quản lý Dự án (v3 Final)](design/BlueMoon_Documents_v3_Final_2026-12-13/README.md)

## Phạm vi hệ thống v1.0 (19/19 User Stories + Cổng Cư dân)

- **Sprint 1 — Tài khoản, Căn hộ & Cư trú (`US-001`..`005`, `US-015`..`017`):** Quản lý căn hộ (`/apartments`, mặt cắt tòa nhà `BuildingVisualizer` tỷ lệ theo diện tích), hộ gia đình & nhân khẩu (kèm CCCD, đổi chủ hộ 1-click, cô lập `household_id` khi hộ cũ chuyển đi sang hộ mới), biến động cư trú 5 trạng thái theo ngày hiệu lực VN, xuất Excel nhân khẩu chống Formula Injection, tự đăng ký & duyệt tài khoản cư dân, đăng nhập JWT + khóa brute-force 5 phút + thu hồi `token_version`.
- **Sprint 2 — Tài chính, Quỹ, Báo cáo, Phân quyền & Kiểm toán (`US-006`..`014`, `US-018`..`019`):** Cấu hình đơn giá phí dịch vụ/quản lý (`/fees-campaigns`) có mô phỏng trực tiếp & diff lịch sử; xem trước (`previewToken` HMAC) & phát hành/hủy-thay bảng thu định kỳ (`/billing`, Heatmap + danh sách + in lô giấy báo A4/A5); thu một phần/đủ phân bổ DV trước → QL sau với `idempotencyKey` + khóa `FOR UPDATE` + hủy `VOID` có lý do (`/payments`); đợt quỹ tự nguyện tách công nợ; báo cáo tổng hợp theo kỳ/tháng thực thu & xuất Excel 3 sheet (`/reports`); phân quyền 5 vai trò (`ADMIN`, `BQT`, `ACCOUNTANT`, `TREASURER`, `RESIDENT`, `/accounts`); nhật ký kiểm toán nguyên tử (`/audit-logs`); Cổng Cư dân (`/`, `/my-bills`, 6 API `/api/me/*`).

## Kiến trúc và công nghệ

Dự án dùng kiến trúc **client–server**. Frontend React là client; backend Express là server cung cấp REST API và trao đổi dữ liệu JSON. Frontend không render từ template của Express.

```text
Trình duyệt (React/Vite)
        │ HTTP + JSON (/api)
        ▼
Server (Express)
  API routes → middlewares → handlers → services → repositories
                                      │
                                      ▼
                                 MySQL database
```

- **Client:** hiển thị trang, điều hướng và gửi request qua `frontend/src/services/api.js`.
- **Server:** nhận request tại API routes, xác thực/phân quyền bằng middleware, xử lý HTTP ở handlers, nghiệp vụ ở services và truy vấn dữ liệu qua repositories.
- **Database:** MySQL được truy cập từ backend; frontend không kết nối trực tiếp tới database.
- Khi chạy phát triển, Vite proxy `/api` sang Express. Khi triển khai, trình duyệt vẫn gọi API của server; hai phần có thể được host riêng.

Backend được chia theo luồng API và nghiệp vụ, không tổ chức theo MVC.

| Phần | Công nghệ | Vai trò |
|---|---|---|
| Frontend | JavaScript, React, React Router, Vite | Giao diện, điều hướng và gọi API |
| Backend | JavaScript, Node.js, Express | REST API, xác thực, nghiệp vụ |
| Database | MySQL, `mysql2` | Lưu tài khoản, hồ sơ người dùng và danh mục căn hộ |
| Bảo mật đăng nhập | JWT, `bcrypt` | Token phiên đăng nhập và băm mật khẩu |

## Cấu trúc

```text
backend/
  api/
    routes/       Khai báo REST API endpoints (S1 + S2)
    handlers/     Nhận request và trả response JSON / XLSX
  config/         Cấu hình MySQL pool (`database.js`) và migration 11 bảng (`sprint2Migration.js`)
  helpers/        Hàm dùng chung, `financial.js`, `AppError.js`
  middlewares/    Xác thực JWT, phân quyền 5 vai trò và `rateLimit.js`
  observers/      `domainEventBus.js` (Observer Pattern)
  repositories/   Truy vấn và ánh xạ dữ liệu MySQL
  services/       Nghiệp vụ S1 + S2 (căn hộ, cư dân, đơn giá, bảng thu, thu tiền, quỹ, báo cáo, audit)
  strategies/     Strategy tính phí & xuất báo cáo Excel (`feeCalculationStrategy.js`, `collectionReportExportStrategy.js`)
  validators/     Kiểm tra dữ liệu đầu vào
  scripts/        Script nạp bộ dữ liệu mở rộng phục vụ demo (`seedTestCases.mjs`)
  tests/          Unit tests (`*.test.js`), HTTP integration (`*.integration.js`), MySQL DB & perf (`db/`)
  app.js          Khởi tạo Express, security headers, CORS, `trust proxy`
  index.js        Migration có `GET_LOCK` và khởi động HTTP server
  seed.js         Khởi tạo tài khoản & dữ liệu mẫu nền
shared/
  businessDate.mjs  Ngày nghiệp vụ theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`)
frontend/
  public/         Tài nguyên tĩnh (`favicon.svg`)
  src/
    components/   UI dùng chung (`BuildingVisualizer`, `BillPanel`, `ResidentBillingPanel`, `ThemeToggle`...)
    contexts/     Trạng thái xác thực (`AuthContext`)
    hooks/        `useFinancialQuery`, `useDebouncedValue`
    layouts/      Khung ứng dụng & menu theo 5 vai trò
    pages/        14 trang nghiệp vụ (13 routes)
    services/     `api.js`, `billingRequests.mjs`
    styles/       Hệ token CSS (Light/Dark + `@media print`)
    utils/        Định dạng VND/ngày, helper tòa nhà & cư trú
    App.jsx       Khai báo route và guard theo vai trò / `mustChangePassword`
    main.jsx      Điểm khởi chạy React
  tests/          Unit & UI tests (`*.test.mjs`)
```

## API hiện tại

Các API dùng JSON, ngoại trừ phản hồi xuất Excel là dữ liệu nhị phân `.xlsx`. Các endpoint được proxy qua Vite trong môi trường phát triển.

| Method | Endpoint | Quyền | Dữ liệu gửi lên |
|---|---|---|---|
| `GET` | `/api/health` | Công khai | Không có; kiểm tra backend còn hoạt động |
| `POST` | `/api/auth/login` | Công khai | `username`, `password`; trả token và thông tin user (khóa tạm 5 phút nếu sai 5 lần) |
| `POST` | `/api/auth/register-resident` | Công khai (có rate-limit) | `roomNumber`, `fullName`, `birthDate`, `username`, `password`; cư dân tự gửi yêu cầu tạo tài khoản (`PENDING`) sau khi khớp hồ sơ đang cư trú |
| `GET` | `/api/auth/me` | Đã đăng nhập | Không có; trả user của token hiện tại |
| `GET` | `/api/auth/residence` | RESIDENT | Không có; trả thông tin căn hộ, danh sách thành viên đang cư trú (che bảo mật CCCD thành viên khác) và lịch sử cư trú; chặn `403` nếu cư dân đã `"Chuyển đi"` |
| `GET` | `/api/auth/building-map` | Đã đăng nhập | Danh sách sơ đồ căn hộ (`id`, `roomNumber`, `area`) cho `BuildingVisualizer` |
| `PATCH` | `/api/auth/profile` | Nhân sự | `fullName`, `phone` |
| `POST` | `/api/auth/password` | Đã đăng nhập | `currentPassword`, `newPassword`; đổi mật khẩu, thu hồi các token phiên cũ và cấp token mới |
| `POST` | `/api/accounts` | ADMIN | `username`, `fullName`, `password`, `role?` |
| `GET` | `/api/accounts` | ADMIN | Trả danh sách tài khoản nhân sự |
| `PATCH` | `/api/accounts/:id/role` | ADMIN | `role` (5 vai trò); đổi quyền & tăng `token_version` (US-018) |
| `POST` | `/api/accounts/:id/reset-password` | ADMIN | Cấp mật khẩu tạm thời ngẫu nhiên, thu hồi phiên cũ, mở khóa tạm và bật cờ yêu cầu đổi mật khẩu |
| `DELETE` | `/api/accounts/:id` | ADMIN | ID tài khoản nằm trên URL |
| `GET` | `/api/resident-accounts/candidates` | ADMIN / BQT | Danh sách nhân khẩu đang cư trú chưa có tài khoản cư dân |
| `GET` | `/api/resident-accounts` | ADMIN / BQT | Danh sách tài khoản cư dân (`PENDING` chờ duyệt & `ACTIVE` đang hoạt động) |
| `POST` | `/api/resident-accounts` | ADMIN / BQT | `residentId`, `username`, `password`; BQT chủ động cấp ngay tài khoản cư dân (`ACTIVE`) |
| `PATCH` | `/api/resident-accounts/:id/approve` | ADMIN / BQT | Duyệt yêu cầu đăng ký tài khoản cư dân (`PENDING` -> `ACTIVE`) |
| `POST` | `/api/resident-accounts/:id/reset-password` | ADMIN / BQT | Cấp mật khẩu tạm thời ngẫu nhiên cho tài khoản cư dân, thu hồi phiên cũ và yêu cầu đổi mật khẩu |
| `DELETE` | `/api/resident-accounts/:id` | ADMIN / BQT | Xóa hoặc từ chối tài khoản cư dân |
| `GET` | `/api/apartments` | ADMIN / BQT | Không có; trả danh mục căn hộ (US-001) |
| `POST` | `/api/apartments` | ADMIN / BQT | `roomNumber`, `area`; lưu căn hộ mới (US-001) |
| `PUT` | `/api/apartments/:id` | ADMIN / BQT | `roomNumber`, `area`; sửa nhanh số phòng hoặc diện tích căn hộ (US-001) |
| `DELETE` | `/api/apartments/:id` | ADMIN / BQT | Xóa căn hộ tạo nhầm khi căn hộ chưa có nhân khẩu nào (US-001) |
| `GET` | `/api/residents?search=` | ADMIN / BQT | Tùy chọn `search`; tìm theo số phòng hoặc họ tên (US-003), kèm CCCD và lịch sử cư trú |
| `GET` | `/api/residents/export?status=` | ADMIN / BQT | Bắt buộc `status` thuộc một trong năm trạng thái cư trú; trả file `.xlsx` (US-005) |
| `POST` | `/api/residents` | ADMIN / BQT | `apartmentId`, `fullName`, `birthDate`, `cccd`, `relationship`; lưu chủ hộ/nhân khẩu (US-002) |
| `PUT` | `/api/residents/:id` | ADMIN / BQT | `fullName`, `birthDate`, `cccd`, `relationship`; sửa thông tin nhân khẩu hoặc chuyển quyền Chủ hộ (US-002) |
| `DELETE` | `/api/residents/:id` | ADMIN / BQT | Xóa nhân khẩu nhập thừa (chặn xóa Chủ hộ nếu trong hộ vẫn còn thành viên khác) (US-002) |
| `POST` | `/api/residents/:id/residency-events` | ADMIN / BQT | `status`, `startDate`, `endDate`; cập nhật trạng thái và lưu lịch sử (US-004) |
| `GET` / `PUT` | `/api/fees/rates` | Nội bộ / ADMIN, ACCOUNTANT | Xem danh sách + `currentRate` / chốt phiên bản đơn giá mới (US-006) |
| `POST` | `/api/billing-periods/preview`, `/generate` | ADMIN, ACCOUNTANT | Xem trước có `previewToken` & phát hành bảng thu kỳ `YYYY-MM` (US-008) |
| `GET` | `/api/billing-periods/:period/bills`, `/notices`, `/api/bills/unpaid` | Nội bộ | Danh sách hóa đơn, tổng công nợ (`priorPeriodsDebt`) & in giấy báo lô (US-009, US-012) |
| `POST` | `/api/bills/:billId/cancel`, `/replace` | ADMIN, ACCOUNTANT | Hủy / phát hành hóa đơn thay thế có `revision` (US-008) |
| `POST` / `GET` | `/api/payments`, `/:id/void`, `/:id/receipt`, `/api/apartments/:id/payments` | ADMIN, TREASURER / Nội bộ | Thu phí có `idempotencyKey`, hủy `VOID`, biên lai & lịch sử căn (US-010, US-013) |
| `GET` / `POST` / `PATCH` | `/api/campaigns`, `/:id/status`, `/api/contributions`, `/:id/void` | Nội bộ (theo ma trận quyền) | Quản lý đợt quỹ tự nguyện & ghi nhận/hủy đóng góp (US-007, US-011) |
| `GET` | `/api/reports/collections`, `/export` | Nội bộ | Tổng hợp thu theo kỳ / tháng thực thu & xuất Excel 3 sheet (US-014) |
| `GET` | `/api/audit-logs` | ADMIN | Nhật ký kiểm toán toàn hệ thống (US-019) |
| `GET` | `/api/me/bills*`, `/api/me/payments/:id/receipt`, `/api/me/contributions*` | RESIDENT | Cổng Cư dân tra cứu chứng từ riêng hộ mình (chống IDOR) |

Chi tiết hợp đồng REST API Sprint 2 xem tại [docs/api-contract-s2.md](docs/api-contract-s2.md).

Frontend gửi JWT trong header `Authorization: Bearer <token>` cho API cần đăng nhập. Backend luôn tự kiểm tra token và role; ẩn route ở frontend chỉ nhằm điều hướng giao diện, không thay thế kiểm tra quyền phía server.

## Cài đặt và chạy local

Yêu cầu Node.js/npm, MySQL Server và quyền tạo database. MySQL phải đang chạy trước khi khởi động backend.

Các lệnh dưới đây giả định terminal bắt đầu tại thư mục gốc `IT3180_2026.1_Nhom9`. Chạy backend và frontend trong **hai terminal riêng** để cả hai server cùng hoạt động.

1. Tạo database trong MySQL:

   ```sql
   CREATE DATABASE IF NOT EXISTS bluemoon_se09 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Nếu chưa có file `backend/.env`, tạo file cấu hình cá nhân từ mẫu:

   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```

   Chỉnh các biến phù hợp trong `backend/.env`:

   | Biến | Ý nghĩa | Giá trị mẫu |
   |---|---|---|
   | `PORT` | Port backend | `3001` |
   | `DB_HOST` | Máy chạy MySQL | `127.0.0.1` |
   | `DB_PORT` | Port MySQL | `3306` |
   | `DB_USER` | User MySQL trên máy của thành viên | `root` |
   | `DB_PASSWORD` | Mật khẩu MySQL của thành viên | Điền mật khẩu đã đặt |
   | `DB_NAME` | Database project | `bluemoon_se09` |
   | `JWT_SECRET` | Khóa ký token local | Đổi thành chuỗi riêng, đủ khó đoán |
   | `DEBUG` | Bật/tắt log debug | `true` hoặc `false` |
   | `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME` | Thông tin ADMIN tạo bởi seed | `admin`, `admin123`, `Quản trị viên SE09` |

   Mỗi thành viên dùng file `.env` riêng vì thông tin MySQL có thể khác nhau. Không commit hoặc gửi mật khẩu lên Git. Khi backend khởi động, `migrate()` dùng khóa `GET_LOCK('bluemoon_migrate')` tự tạo/cập nhật đầy đủ **11 bảng** (5 bảng Sprint 1 + 6 bảng Sprint 2); không cần tự tạo bảng bằng tay.

3. Trong terminal thứ nhất, cài dependency, tạo tài khoản admin mẫu và chạy backend:

   ```powershell
   cd backend
   npm ci
   npm run seed
   node scripts/seedTestCases.mjs   # Tùy chọn: nạp bộ dữ liệu mở rộng để demo đầy đủ
   npm run dev
   ```

   API chạy tại `http://127.0.0.1:3001`; endpoint kiểm tra là `http://127.0.0.1:3001/api/health`. Giữ terminal này mở trong lúc sử dụng web.

4. Trong terminal thứ hai, mở lại thư mục gốc project, cài dependency và chạy frontend:

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

   Vite chạy tại `http://localhost:5174` và proxy `/api` sang backend. Giữ terminal này mở và truy cập địa chỉ đó để dùng web.

Tài khoản & dữ liệu mẫu nền được tạo sẵn bởi `npm run seed`:
- **ADMIN:** `admin` / `admin123` (nếu dùng giá trị mặc định trong `.env.example`).
- **Thành viên BQT:** `bqt01` / `123456`, `bqt02` / `123456`.
- **Cư dân đã duyệt (`ACTIVE`):** `cudan050` / `123456` (Chủ hộ phòng `050`).
- **Cư dân chờ duyệt (`PENDING`):** `cudan102` / `123456` (Chủ hộ phòng `102` — dùng để demo BQT bấm duyệt 1-click).
- Kèm theo **6 căn hộ mẫu** (`050`, `101`, `102`, `201`, `202`, `301`) và **10 nhân khẩu mẫu** có sẵn số CCCD và lịch sử biến động cư trú (`Thường trú`, `Tạm trú`, `Tạm vắng`, `Chuyển đi`).

Bộ dữ liệu mở rộng phục vụ demo được nạp thêm bằng `node scripts/seedTestCases.mjs` (chạy sau `npm run seed`, an toàn khi chạy lại nhiều lần):
- Mở rộng tòa nhà lên **50 căn hộ** (từ tầng trệt `050` đến tầng `12A` — `12A01`, diện tích `44–110 m²`, gồm 1 căn trống `105`), **49 hộ gia đình** và **91 nhân khẩu** với đủ các trạng thái `Thường trú`, `Tạm trú`, `Tạm vắng`, `Chuyển đi`.
- Bổ sung **10 tài khoản nhân sự** (4 `BQT`: `bqt_lan`, `bqt_hoa`, `bqt_minh`, `bqt_khoa`; 3 `ACCOUNTANT`: `kt_nhi`, `kt_phuong`, `kt_dat`; 3 `TREASURER`: `tq_son`, `tq_ha`, `tq_long`) và **8 tài khoản cư dân `ACTIVE`** (`cudan101`, `cudan201`, `cudan301`, `cudan401`, `cudan701`, `cudan801`, `cudan1001`, `cudan1202`) — mật khẩu chung: `demo1234`.
- Chốt đơn giá mẫu (**10.000 đ/m²** phí dịch vụ + **7.000 đ/m²** phí quản lý), phát hành sẵn **2 kỳ bảng thu** (`2026-12` và `2027-01`, **46 hóa đơn/kỳ** — tổng **92 hóa đơn**, tự động bỏ qua căn trống và hộ đã chuyển đi), ghi nhận **10 giao dịch thu phí** (tiền mặt & chuyển khoản; nộp đủ & nộp một phần) cùng **3 đợt quỹ tự nguyện** (*Quỹ vì người nghèo*, *Quỹ khuyến học*, *Quỹ từ thiện*) và **6 khoản đóng góp**.

## Một số lỗi thường gặp

- **`Cannot find path ...\backend\backend`**: terminal đang ở trong `backend` rồi. Chạy `npm run seed` hoặc `npm run dev` ngay tại đó; nếu muốn về project root thì chạy `cd ..`.
- **`Cannot find path ...\backend\frontend`**: tương tự, terminal còn đứng trong `backend`; để sang frontend chạy `cd ..\frontend`, hoặc mở terminal mới tại project root rồi chạy `cd frontend`.
- **`ECONNREFUSED 127.0.0.1:3306`**: MySQL Server chưa chạy, sai `DB_PORT`, hoặc `DB_HOST` không trỏ tới máy MySQL.
- **Lỗi xác thực MySQL (`Access denied`)**: kiểm tra `DB_USER` và `DB_PASSWORD` trong `backend/.env`.
- **Frontend mở được nhưng API lỗi**: kiểm tra backend vẫn đang chạy, `/api/health` trả `{"ok":true}`, và MySQL kết nối được.
- **Port 5174 đang được dùng**: đóng Vite cũ trước khi chạy `npm run dev` lần nữa. Chỉ chạy một frontend dev server trên port này.

## Lệnh kiểm tra code

Kiểm tra backend unit (validation, service và handler):

```powershell
cd backend
npm test
```

Chạy API integration tests:

```powershell
npm run test:e2e
```

Bộ kiểm thử tự động (chốt ngày `14/12/2026` trên nhánh `main`) đạt:
- **Backend Unit (`npm test`):** **89/89 PASS**
- **Backend HTTP Integration (`npm run test:e2e`):** **14/14 PASS**
- **Backend MySQL 8 DB Suite (`npm run test:db`):** **29/29 PASS** (chạy trên MySQL 8.0.46 cô lập; cần `TEST_DB_*`)
- **Frontend Lint & Tests (`npm run lint` & `npm test`):** **`oxlint` 0 errors / 0 warnings**, **38/38 PASS**, `vite build` sạch.

Xem chi tiết kết quả kiểm thử và kịch bản demo đầy đủ Sprint 1 + Sprint 2 tại [docs/VALIDATION.md](docs/VALIDATION.md) và [docs/demo-script-25-12.md](docs/demo-script-25-12.md).

Kiểm tra frontend:

```powershell
cd frontend
npm run lint
npm test
npm run build
```

`npm run build` tạo output production trong `frontend/dist/`; đây là file sinh tự động, không chỉnh sửa thủ công.

## Kịch bản kiểm thử Demo Sprint 1 (US-001: Lưu căn hộ và diện tích)

1. **Khởi động hệ thống:**
   - Đảm bảo MySQL đang chạy và database `bluemoon_se09` đã được tạo.
   - Chạy `npm run dev` ở backend (`http://127.0.0.1:3001`). Migration tự động tạo bảng `apartments` nếu chưa có.
   - Chạy `npm run dev` ở frontend (`http://localhost:5174`).
2. **Đăng nhập:**
   - Mở trình duyệt tại `http://localhost:5174/login`.
   - Đăng nhập bằng tài khoản `admin` / `admin123` (hoặc tài khoản BQT đã được cấp).
   - Hệ thống tự chuyển vào **Màn hình chính**.
3. **Thêm căn hộ mẫu Sprint 1:**
   - Tại form "Lưu căn hộ và diện tích":
     + Số phòng: nhập `050`
     + Diện tích (m²): nhập `60`
     + Bấm nút **Lưu**.
   - **Kết quả nghiệm thu:**
     + Xuất hiện thông báo: `Đã lưu căn hộ 050 (60 m²).`
     + Căn hộ `050` với diện tích `60 m²` xuất hiện ngay lập tức trong bảng "Danh mục căn hộ" phía dưới.
     + Form nhập được reset về trạng thái trống.
     + Dữ liệu được lưu bền vững vào bảng `apartments` trong MySQL.
4. **Kiểm tra chống trùng lặp (Validation Unique):**
   - Tiếp tục nhập lại Số phòng `050` với diện tích `60` và bấm **Lưu**.
   - **Kết quả nghiệm thu:** Hệ thống báo lỗi `Số phòng "050" đã tồn tại trong danh mục.` và không cho phép ghi đè.
5. **Kiểm tra ràng buộc diện tích:**
   - Nhập Số phòng `101` với diện tích `0` hoặc `-10` -> Báo lỗi `Diện tích căn hộ bắt buộc phải là số lớn hơn 0 m².` (không dùng diện tích 450 m² của toàn khu đất).

## Kịch bản demo hộ và nhân khẩu (US-002–US-004)

1. Đăng nhập bằng tài khoản BQT và mở mục **Hộ và nhân khẩu**.
2. Chọn căn hộ đã được lưu ở US-001, nhập họ tên/ngày sinh và chọn quan hệ **Chủ hộ** để tạo hồ sơ hộ.
3. Thêm một hoặc nhiều nhân khẩu vào cùng căn hộ bằng quan hệ với chủ hộ. Mỗi căn hộ chỉ có một chủ hộ; cần tạo chủ hộ trước nhân khẩu khác.
4. Tìm theo số phòng hoặc họ tên; danh sách chỉ hiện các nhân khẩu có thông tin khớp. Mỗi dòng hiển thị căn hộ, họ tên, ngày sinh, quan hệ và trạng thái hiện tại.
5. Chọn **Cập nhật trạng thái**, chọn một trong các trạng thái thường trú/tạm trú/tạm vắng/chuyển đến/chuyển đi, nhập ngày bắt đầu và ngày kết thúc rồi xác nhận.
6. Kiểm tra trạng thái hiện tại đã đổi và phần **Lịch sử** lưu lại trạng thái cùng khoảng ngày vừa nhập.

## Kịch bản xuất Excel nhân khẩu (US-005 / WBS 3.1.8)

1. Chạy `npm ci` trong `backend` sau khi lấy nhánh này để cài thêm ExcelJS, rồi khởi động lại backend.
2. Đăng nhập, mở **Hộ và nhân khẩu**. Chuẩn bị nhân khẩu thuộc ít nhất hai trạng thái khác nhau.
3. Trong **Xuất danh sách nhân khẩu**, chọn trạng thái rồi bấm **Xuất Excel**.
4. Mở file `.xlsx`: kiểm tra STT, căn hộ, họ tên, ngày sinh, quan hệ với chủ hộ và trạng thái. Chỉ những người có trạng thái hiện tại khớp lựa chọn được xuất, mỗi người một dòng; lịch sử không tạo thêm dòng.
5. Số phòng như `050` giữ nguyên số 0 đầu, ngày sinh hiển thị `dd/mm/yyyy`, tên tiếng Việt không lỗi dấu.
6. Đổi trạng thái của một nhân khẩu bằng US-004 rồi xuất lại: người đó chỉ xuất hiện trong danh sách trạng thái mới.
7. Chọn trạng thái không có người: giao diện báo không có nhân khẩu phù hợp, không tải file rỗng. Khi đang lọc theo số phòng hoặc từ khóa tìm kiếm trên bảng, file Excel xuất ra sẽ đồng bộ theo bộ lọc đang xem (hoặc xuất toàn bộ theo trạng thái nếu không nhập bộ lọc).

API yêu cầu đăng nhập, trả `400` nếu trạng thái thiếu/sai và `404` nếu không có kết quả. Căn hộ được lấy từ liên kết hồ sơ hiện có, kể cả người có trạng thái **Chuyển đi**; US-005 không thay đổi cách lưu căn hộ của US-004.
