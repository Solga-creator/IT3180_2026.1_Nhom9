# BlueMoon SE09 — Sprint 2 Bug Fixes & Full UI/UX Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sửa triệt để toàn bộ 4 lỗi bàn giao (`S2-BUG-001`–`004`) cùng 3 vấn đề phát hiện từ `/ponytail-review` trên nhánh `feat/s2-fixes-and-ui`, đồng thời thiết kế lại toàn bộ 11 màn hình (Sprint 1 + Sprint 2) theo chuẩn `/unslop` và `/ui-ux-pro-max` (**Light Ink & Architectural Navy `#1E3A5F`**, `Be Vietnam Pro` + `JetBrains Mono`), và kiểm chứng bằng toàn bộ bộ test tự động gồm cả MySQL 8.4 thật.

**Architecture:** Giữ nguyên kiến trúc Client–Server (React 19 + Vite 8 / Express 5 + MySQL 8) và hợp đồng API `docs/api-contract-s2.md`, không thêm dependency mới vào `package.json`. Tách gọn thành 5 phần độc lập không đè file nhau để phân công subagent: (1) Sửa Backend + Unit/HTTP tests, (2) Sửa độ tin cậy Frontend (`billingRequests`, `useFinancialQuery`, `useDebouncedValue`), (3) Dựng Design System (`tokens.css`, `global.css`, `Icons`, `RoomBadge`, `StatusBadge`, `PasswordInput`, `AppLayout`), (4) Nâng cấp 6 màn Sprint 1/Tài khoản, (5) Nâng cấp 5 màn Sprint 2/Cư dân + nối UI cho `S2-BUG-001/002/004`, và (6) Kiểm thử tổng thể gồm MySQL 8.4 DB tests.

**Tech Stack:** Node.js, Express 5, MySQL 8 (`mysql2/promise`), React 19, React Router 7, Vite 8, Pure CSS Custom Properties, `node --test`, `oxlint`.

**Spec:** [2026-12-08-ponytail-review-s2.md](../reviews/2026-12-08-ponytail-review-s2.md), [sprint2-open-bugs.md](../../sprint2-open-bugs.md), [sprint2-decisions.md](../../sprint2-decisions.md), [api-contract-s2.md](../../api-contract-s2.md).

## Global Constraints

- Làm việc trên nhánh `feat/s2-fixes-and-ui` tách từ `integration/s2-all-on-s1`; giữ nguyên thư mục `outputs/` không untracked-xóa.
- Không sửa `frontend/package.json` hoặc `frontend/package-lock.json`; không cài thêm thư viện UI bên ngoài.
- Giao diện áp dụng 9 passes của `/unslop` + WCAG 2.2 AA của `/ui-ux-pro-max`: nền `#F5F7FA`, thẻ `#FFFFFF`, chữ `#111827` / `#4B5565` / `#647084` ($\ge 4.5:1$), màu nhấn duy nhất `#1E3A5F`, `Be Vietnam Pro` (`400/500/600`), `JetBrains Mono` (`tabular-nums`), SVG line icon `18px` `strokeWidth={1.5}`, không emoji, không gradient tím/glow, `@media (prefers-reduced-motion: reduce)`, `@media print` A5/A4 sắc nét.
- **Ràng buộc `residentsRefresh.test.mjs`:** Trong `ResidentsPage.jsx` và `ResidentForms.jsx`, mọi câu lệnh `import` phải nằm trên **1 dòng duy nhất**, thẻ gốc giữ nguyên `  return (\n    <section>`, không import component ngoài danh sách tham số của `residentsRefresh.test.mjs`.

## Review Focus

1. **Hết phiên `401` hoặc đổi quyền `403` ngay khi retry thu phí/ủng hộ:** Không xóa pending `idempotencyKey`; đăng nhập lại và retry trả về `replayed: true` (chỉ 1 giao dịch, 1 biên lai).
2. **Chủ hộ `Chuyển đi` trong khi vẫn còn thành viên khác ở trong căn:** Không đưa vào `skipped`; hiện rõ trong `preview.blocked` và chặn `generateBillingPeriod` / `replaceBill` với `HTTP 422`.
3. **Actor có `must_change_password = 1` (cả snake_case từ MySQL lẫn camelCase từ `toPublicUser`):** Bị chặn `403` trên `assignAccountRole`, `removeAccount`, `POST /api/accounts`, `reset-password`, và mọi API ghi của staff, trong khi vẫn gọi được `/api/auth/me` và `POST /api/auth/password`.
4. **Trên 100 đợt đóng góp `CLOSED` nằm trước 1 đợt `OPEN` và trên 100 đợt `OPEN`:** `GET /api/campaigns?activeOnly=true&search=...&page=...` trả đúng đợt đang mở và cho phép tìm kiếm/tải thêm mà không mất form draft hay pending intent.
5. **Lọc lịch sử thanh toán căn hộ theo `period=YYYY-MM`:** Chỉ tính các khoản đóng góp tự nguyện thuộc đúng tháng VN đó (`monthRangeVn`), không cộng lẫn các tháng khác.

---

### Task 1 (Part 1): Sửa Backend (`S2-BUG-002`, `S2-BUG-003`, `S2-BUG-004` server, Finding 5) + Unit/HTTP Tests

**Files:**
- Modify: `backend/helpers/financial.js`
- Modify: `backend/middlewares/auth.js`
- Modify: `backend/services/billingService.js`
- Modify: `backend/services/campaignService.js`
- Modify: `backend/services/paymentService.js`
- Modify: `backend/services/reportService.js`
- Test: `backend/tests/authAndAccount.test.js`, `backend/tests/sprint2Services.test.js`, `backend/tests/sprint2Api.integration.js`

**Interfaces:**
- Produces:
  - `monthRangeVn(p: string) -> [Date, Date]` in `backend/helpers/financial.js`
  - `allow(actor, roles)` checking `Boolean(actor.mustChangePassword || actor.must_change_password)`
  - `previewBills` returning `{ eligible, skipped, blocked, totals: { eligibleCount, skippedCount, blockedCount, totalDue }, period, expiresAt, previewToken }`
  - `getCampaigns({ status, activeOnly, search, page, pageSize }, actor)`

- [ ] **Step 1:** Cập nhật `backend/helpers/financial.js` (`allow` kiểm cả `must_change_password`, export `monthRangeVn`).
- [ ] **Step 2:** Cập nhật `backend/middlewares/auth.js` chặn request không phải `GET` bằng `403` khi `req.user.mustChangePassword` là `true`.
- [ ] **Step 3:** Cập nhật `backend/services/billingService.js` tách `blocked` (còn thành viên cư trú nhưng thiếu Chủ hộ) khỏi `skipped` (căn trống), đưa `blocked` vào `fingerprint` & `totals.blockedCount`, chặn `generateBillingPeriod` và `replaceBill` với `422` khi `data.blocked.length > 0`.
- [ ] **Step 4:** Cập nhật `backend/services/campaignService.js` hỗ trợ `activeOnly` và `search` trên server.
- [ ] **Step 5:** Dùng `monthRangeVn` trong `reportService.js` và lọc `voluntary_contributions` theo `monthRangeVn(p)` trong `paymentService.js:getApartmentPaymentHistory` khi có `query.period`.
- [ ] **Step 6:** Thêm unit & HTTP integration tests trong `sprint2Services.test.js`, `authAndAccount.test.js`, `sprint2Api.integration.js`, chạy `cd backend; npm test; npm run test:e2e` xác nhận PASS 100%.

---

### Task 2 (Part 2): Sửa Độ tin cậy Frontend (`S2-BUG-001`, `S2-BUG-004` nền tảng, Finding 6)

**Files:**
- Modify: `frontend/src/services/billingRequests.mjs`
- Modify: `frontend/src/hooks/useFinancialQuery.js`
- Create: `frontend/src/hooks/useDebouncedValue.js`
- Test: `frontend/tests/billingRequests.test.mjs`

**Interfaces:**
- Produces:
  - `shouldClearPendingIntent(status) -> boolean` (`true` chỉ với `400`, `404`, `422`)
  - `defaultIntentStorage()`, `saveIntent(storage, key, intent)`, `clearIntent(storage, key)`
  - `useFinancialQuery(url | null, refresh)` bỏ qua fetch khi `!url`
  - `useDebouncedValue(value, delayMs = 250)`

- [ ] **Step 1:** Bổ sung `shouldClearPendingIntent`, `defaultIntentStorage`, `saveIntent`, `clearIntent` vào `frontend/src/services/billingRequests.mjs`.
- [ ] **Step 2:** Cập nhật `useFinancialQuery.js` hỗ trợ `url === null` và tạo `useDebouncedValue.js`.
- [ ] **Step 3:** Bổ sung unit test vào `frontend/tests/billingRequests.test.mjs` kiểm chứng `401/403/409/500/0` giữ nguyên key, `400/404/422` xóa key, chạy `cd frontend; node --test tests/*.test.mjs` PASS.

---

### Task 3 (Part 3): Hệ thống Design Tokens, Thương hiệu Phẳng, Component UI & Sidebar `AppLayout`

**Files:**
- Modify: `frontend/public/favicon.svg`, `frontend/index.html`, `frontend/src/main.jsx`
- Create: `frontend/src/styles/tokens.css`
- Modify: `frontend/src/styles/global.css`, `frontend/src/utils/format.js`
- Create: `frontend/src/components/ui/Icons.jsx`, `RoomBadge.jsx`, `StatusBadge.jsx`, `PasswordInput.jsx`
- Modify: `frontend/src/layouts/AppLayout.jsx`

- [ ] **Step 1:** Thay `favicon.svg` phẳng `#1E3A5F`, nạp `Be Vietnam Pro` + `JetBrains Mono` trong `index.html`.
- [ ] **Step 2:** Tạo `tokens.css` và viết lại `global.css` sạch không trùng lặp theo chuẩn Light Ink & Architectural Navy (`#1E3A5F`), hỗ trợ `@media print` A5/A4 và `prefers-reduced-motion`.
- [ ] **Step 3:** Tạo `Icons.jsx`, `RoomBadge.jsx`, `StatusBadge.jsx`, `PasswordInput.jsx` và nâng cấp `AppLayout.jsx` (Sidebar `256px` phân nhóm + Mobile Drawer `44x44px` + banner nhắc đổi mật khẩu tạm).
- [ ] **Step 4:** Chạy `cd frontend; npm run lint; npm run build` xác nhận 0 lỗi/cảnh báo.

---

### Task 4 (Part 4): Nâng cấp Giao diện 6 Màn hình Sprint 1 & Tài khoản

**Files:**
- Modify: `frontend/src/pages/LoginPage.jsx`
- Modify: `frontend/src/pages/HomePage.jsx`
- Modify: `frontend/src/pages/ResidentsPage.jsx`
- Modify: `frontend/src/pages/ResidentForms.jsx`
- Modify: `frontend/src/pages/IssueAccountPage.jsx`
- Modify: `frontend/src/components/billing/StaffRoleEditor.jsx`
- Modify: `frontend/src/pages/IssueResidentAccountPage.jsx`
- Modify: `frontend/src/pages/ProfilePage.jsx`

- [ ] **Step 1:** Thiết kế lại `LoginPage.jsx` (Split 2 cột: bảng sổ cái BlueMoon + form đăng nhập/đăng ký dùng `PasswordInput`).
- [ ] **Step 2:** Thiết kế lại `HomePage.jsx` (bỏ câu chào *"Xin chào..."*, thêm 3 KPI căn hộ mono tabular, `<RoomBadge />`, bảng gọn).
- [ ] **Step 3:** Nâng cấp UI `ResidentsPage.jsx` & `ResidentForms.jsx` (tuân thủ nghiêm ngặt ràng buộc 1-dòng import và `  return (\n    <section>` cho `residentsRefresh.test.mjs`).
- [ ] **Step 4:** Nâng cấp `IssueAccountPage.jsx`, `StaffRoleEditor.jsx`, `IssueResidentAccountPage.jsx`, `ProfilePage.jsx` (dùng `PasswordInput`, `<StatusBadge />`, `<RoomBadge />`, empty states).
- [ ] **Step 5:** Chạy `cd frontend; node --test tests/*.test.mjs; npm run lint; npm run build` xác nhận PASS 100%.

---

### Task 5 (Part 5): Nâng cấp 5 Màn hình Sprint 2 + Nối UI cho `S2-BUG-001`, `S2-BUG-002`, `S2-BUG-004`

**Files:**
- Modify: `frontend/src/components/billing/FinancialUI.jsx`
- Modify: `frontend/src/components/billing/BillPanel.jsx`
- Modify: `frontend/src/components/billing/ContributionForm.jsx`
- Modify: `frontend/src/components/billing/ResidentBillingPanel.jsx`
- Modify: `frontend/src/pages/FeeRatesAndCampaignsPage.jsx`
- Modify: `frontend/src/pages/BillingAndDebtPage.jsx`
- Modify: `frontend/src/pages/PaymentsAndContributionsPage.jsx`
- Modify: `frontend/src/pages/ReportsAndHistoryPage.jsx`
- Modify: `frontend/src/pages/AuditLogsPage.jsx`
- Modify: `frontend/src/pages/ResidentHomePage.jsx`

- [ ] **Step 1:** Nối `S2-BUG-001` trong `FinancialUI.jsx` (`CollectionForm`) & `ContributionForm.jsx`: giữ nguyên `idempotencyKey` khi `401/403/409/5xx/0`, lưu qua `defaultIntentStorage()`, hiện cảnh báo đăng nhập lại rõ ràng khi `401` và nút hủy yêu cầu treo có xác nhận cho trường hợp không phải `401`.
- [ ] **Step 2:** Nối `S2-BUG-004` trong `ContributionForm.jsx` & `PaymentsAndContributionsPage.jsx`: tải đợt qua `/api/campaigns?activeOnly=true&pageSize=100`, hỗ trợ tìm kiếm & nút tải thêm trang mà không làm mất form draft hoặc pending intent.
- [ ] **Step 3:** Nối `S2-BUG-002` & debounce trong `BillingAndDebtPage.jsx` + `BillPanel.jsx`: hiện danh sách phòng `preview.blocked` kèm link tới `/residents?apartmentId=...`, khóa nút phát hành khi `blocked.length > 0`, debounce ô tìm kiếm 250ms.
- [ ] **Step 4:** Nâng cấp `FeeRatesAndCampaignsPage.jsx`, `ReportsAndHistoryPage.jsx` (bỏ gọi thừa `/api/contributions` khi `!apartmentId`, debounce search), `AuditLogsPage.jsx`, `ResidentHomePage.jsx` & `ResidentBillingPanel.jsx` theo chuẩn Light Ink & Architectural Navy.
- [ ] **Step 5:** Chạy `cd frontend; node --test tests/*.test.mjs; npm run lint; npm run build` xác nhận PASS 100%.

---

### Task 6 (Part 6): Kiểm thử MySQL 8.4 Thật (`test:db`), Regression Tests cho 4 Bug & Cập nhật Tài liệu

**Files:**
- Modify: `backend/tests/db/sprint2.db.test.js`
- Modify: `docs/sprint2-open-bugs.md`

- [ ] **Step 1:** Bổ sung 5 ca test hồi quy MySQL thật vào `backend/tests/db/sprint2.db.test.js` cho `S2-BUG-001` (401 -> re-login -> retry = 1 khoản), `S2-BUG-002` (chủ hộ chuyển đi còn thành viên -> blocked + 422 -> đổi chủ hộ -> 810.000đ), `S2-BUG-003` (`must_change_password=1` -> 403, không đổi token_version/audit), `S2-BUG-004` (105 đợt CLOSED + 1 đợt OPEN + >100 đợt OPEN phân trang/tìm kiếm), và Finding 5 (lọc `period` tách đúng đóng góp tháng VN).
- [ ] **Step 2:** Khởi chạy MySQL 8.4 cô lập từ `.local/mysql-8.4.13-winx64` trên cổng `3367` với DB riêng `bluemoon_verify_s2_test` và chạy `npm run test:db` (xác nhận toàn bộ PASS), sau đó tắt sạch tiến trình `mysqld` tạm.
- [ ] **Step 3:** Chạy lại toàn bộ `backend` (`npm test`, `npm run test:e2e`) và `frontend` (`node --test tests/*.test.mjs`, `npm run lint`, `npm run build`), cập nhật `docs/sprint2-open-bugs.md` và commit sạch trên nhánh `feat/s2-fixes-and-ui`.
