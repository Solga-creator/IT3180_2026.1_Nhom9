# Ponytail Review — `integration/s2-all-on-s1` (BlueMoon SE09)

Ngày kiểm tra: 08/12/2026  
Nhánh kiểm tra: `integration/s2-all-on-s1` (`fee8dd9`, so sánh với `main` `c9653d4`)  
Quy mô tải giả định (theo `docs/sprint2-decisions.md` DEC-10): 100 căn hộ, 400 nhân khẩu, 6 kỳ thu, 1.000 khoản thu, nhiều thành viên BQT thao tác đồng thời.

**What this change does:** Nhánh này tích hợp toàn bộ 11 User Stories của Sprint 2 (`US-006`–`US-014`, `US-018`–`US-019`) cùng cổng xem phí của cư dân lên nền Sprint 1 đã chuẩn hóa. Backend bổ sung 6 bảng tài chính, phân quyền 5 vai trò, thu phí/đóng góp có `idempotencyKey`, hủy/thay hóa đơn và nhật ký kiểm toán trong transaction; frontend bổ sung 5 màn hình tài chính/audit và nâng cấp cổng cư dân.

---

## Must fix

1. **Mất `idempotencyKey` khi hết phiên hoặc gặp 403 có thể thu trùng tiền (`S2-BUG-001`)** (`frontend/src/components/billing/FinancialUI.jsx:L299-306`, `frontend/src/components/billing/ContributionForm.jsx:L64-71`)
   - **What this is:** Hai form thu phí và ghi nhận đóng góp lưu `idempotencyKey` (UUID v4) + payload vào `sessionStorage` để nếu rớt mạng sau khi server đã ghi thì bấm thử lại sẽ nhận bản cũ thay vì tạo giao dịch mới.
   - **Problem:** Cả hai nhánh `catch` đều xóa `storageKey` và `intent` khi gặp mọi mã `4xx` (`err.status >= 400 && err.status < 500`), bao gồm cả `401` (hết phiên hoặc `token_version` đổi) và `403`. Khi server đã commit giao dịch 100.000 đ nhưng rớt mạng, rồi thủ quỹ bấm thử lại đúng lúc hết phiên (`401`), key bị xóa sạch; đăng nhập lại gửi tiếp sẽ sinh UUID mới và thu thành 200.000 đ.
   - **Fix:** Chỉ tự động xóa pending intent khi gặp lỗi validation chắc chắn chưa commit (`400`, `404`, `422`). Giữ nguyên key và payload qua `localStorage` (có fallback `sessionStorage`) khi gặp `0` (mạng), `401`, `403`, `409` hoặc `5xx`, đồng thời hiển thị thông báo đăng nhập lại để đối soát đúng mã cũ và chỉ cung cấp nút hủy yêu cầu treo có xác nhận cho trường hợp không phải `401`.
   - **If we skip it:** Cư dân bị ghi thu trùng tiền khi thủ quỹ hết phiên lúc mạng chập chờn, sai sổ quỹ và phải hủy biên lai thủ công.

2. **Bỏ sót hóa đơn của căn hộ còn người ở khi Chủ hộ đã Chuyển đi (`S2-BUG-002`)** (`backend/services/billingService.js:L112-133`)
   - **What this is:** Hàm `source()` lọc danh sách căn hộ đủ điều kiện (`eligible`) và căn hộ bỏ qua (`skipped`) khi xem trước và phát hành bảng thu hàng tháng.
   - **Problem:** Code loại bỏ nhân khẩu có trạng thái hiệu lực `"Chuyển đi"` trước khi tìm `head`, sau đó gộp chung điều kiện `if (!h || !head || !members.length)` để đẩy căn vào `skipped` (*"Căn trống hoặc chưa có chủ hộ đang cư trú"*). Nếu Chủ hộ chuyển đi nhưng các thành viên khác vẫn đang ở (`members.length > 0`), hệ thống âm thầm bỏ qua cả căn hộ như căn trống và làm mất toàn bộ khoản thu kỳ đó (ví dụ 810.000 đ/tháng).
   - **Fix:** Tách rõ căn thực sự trống (`!h || members.length === 0` $\to$ `skipped`) với căn còn người cư trú nhưng thiếu Chủ hộ (`members.length > 0 && !head` $\to$ đưa vào mảng `blocked` trong kết quả preview và chặn `generateBillingPeriod` / `replaceBill` bằng `HTTP 422` nêu rõ danh sách số phòng cần cập nhật Chủ hộ trước).
   - **If we skip it:** Ban quản trị thất thu phí định kỳ mà không hề biết có căn hộ đang có người ở bị bỏ sót.

3. **Khóa mật khẩu tạm (`must_change_password`) bị lọt ở đổi vai trò và các API ghi của Admin/BQT (`S2-BUG-003` + lỗ hổng kết nối)** (`backend/helpers/financial.js:L12`, `backend/services/accountService.js:L110,189`, `backend/middlewares/auth.js:L84-117`)
   - **What this is:** Tài khoản mới được đặt lại mật khẩu tạm (`must_change_password = 1`) phải bị chặn thực hiện thao tác nghiệp vụ nhạy cảm cho đến khi đổi sang mật khẩu mới.
   - **Problem:** `accountService.js` lấy dòng MySQL thô (`SELECT * FROM users ... FOR UPDATE`) có cột snake_case `must_change_password` rồi truyền thẳng vào `allow(actor, ["ADMIN"])`, nhưng `allow()` chỉ kiểm tra `actor.mustChangePassword` (camelCase nên luôn `undefined`). Ngoài ra `requireAdmin`, `requireStaff`, `requireRoles` trong `middlewares/auth.js` không kiểm tra `req.user.mustChangePassword`, nên một `ADMIN` chưa đổi mật khẩu tạm vẫn có thể gọi `PATCH /api/accounts/:id/role`, `POST /api/accounts` (tạo thêm `ADMIN` mới để lách khóa), hoặc `POST /api/accounts/:id/reset-password`.
   - **Fix:** Trong `financial.js:allow()`, kiểm tra `Boolean(actor.mustChangePassword || actor.must_change_password)`. Trong `middlewares/auth.js`, chặn mọi request ghi (`req.method !== "GET"`) bằng `403` khi `req.user.mustChangePassword` đang bật (vẫn cho phép `/api/auth/me` và `POST /api/auth/password` để người dùng đổi mật khẩu).
   - **If we skip it:** Yêu cầu bảo mật bắt buộc đổi mật khẩu tạm bị vô hiệu hóa hoàn toàn trên các thao tác phân quyền và quản trị tài khoản.

4. **Đợt đóng góp tự nguyện đang mở bị ẩn khi có hơn 100 đợt đã đóng (`S2-BUG-004`)** (`frontend/src/pages/PaymentsAndContributionsPage.jsx:L35`, `frontend/src/components/billing/ContributionForm.jsx:L33-38`, `backend/services/campaignService.js:L16-31`)
   - **What this is:** Màn hình Thu phí & Ủng hộ tải danh sách đợt vận động để thủ quỹ chọn khi ghi nhận khoản ủng hộ.
   - **Problem:** Client gọi `/api/campaigns?pageSize=100` (mặc định trang 1, trộn cả `OPEN` và `CLOSED`, xếp mới nhất trước) rồi lọc `OPEN` + trong hạn ở trình duyệt. Nếu có 100 đợt mới hơn đã đóng (`CLOSED`), đợt cũ vẫn đang mở bị đẩy sang trang 2 và biến mất khỏi dropdown; ngay cả khi có hơn 100 đợt `OPEN`, form cũng không có tìm kiếm hay tải thêm trang.
   - **Fix:** Bổ sung bộ lọc server `activeOnly=true` (`status='OPEN' AND start_date <= today() AND end_date >= today()`) và `search` trong `campaignService.js:getCampaigns`, đồng thời thêm ô tìm kiếm + nút tải thêm trang trong `ContributionForm.jsx` mà không làm mất dữ liệu đang nhập hay pending intent.
   - **If we skip it:** Sau một thời gian vận hành hoặc khi tạo nhiều đợt quỹ, thủ quỹ không thể chọn các đợt đang mở để ghi nhận ủng hộ.

---

## Should fix

5. **Lọc lịch sử đóng tiền căn hộ theo `period` bị lẫn đóng góp tự nguyện của mọi tháng khác** (`backend/services/paymentService.js:L170-247`)
   - **What this is:** Endpoint `GET /api/apartments/:id/payments?period=YYYY-MM` trả về hóa đơn, lần nộp phí bắt buộc và lần ủng hộ tự nguyện của một căn hộ trong kỳ.
   - **Problem:** Khi có `query.period`, code chỉ thêm điều kiện `period_code = ?` cho `payments` và `bills`, quên lọc `contributed_at` cho bảng `voluntary_contributions`. Kết quả là mọi khoản đóng góp từ các tháng/năm khác vẫn chui vào danh sách và cộng dồn vào `totals.voluntaryCollected` của kỳ đang lọc.
   - **Fix:** Tách hàm dùng chung `monthRangeVn(p)` trong `backend/helpers/financial.js` (dùng lại cho cả `reportService.js`) và lọc `contributed_at >= ? AND contributed_at < ?` trong `getApartmentPaymentHistory` khi có `query.period`.
   - **If we skip it:** Số tổng đóng góp tự nguyện theo kỳ trên lịch sử căn hộ bị cộng thừa từ các tháng khác.

6. **Gõ phím tìm kiếm bắn truy vấn SQL liên tục và gọi thừa API `/api/contributions` khi chưa chọn căn hộ** (`frontend/src/hooks/useFinancialQuery.js:L3-29`, `frontend/src/pages/BillingAndDebtPage.jsx:L109-115`, `frontend/src/pages/ReportsAndHistoryPage.jsx:L37-41,133-139`)
   - **What this is:** Hai trang Bảng thu & Công nợ và Báo cáo & Lịch sử dùng `useFinancialQuery` để truy vấn theo bộ lọc trên URL.
   - **Problem:** (a) Ô tìm kiếm cập nhật URL ngay trong `onChange` mà không debounce, nên gõ một họ tên tiếng Việt có dấu 10 ký tự sẽ bắn 15–20 lượt truy vấn SQL có subquery `IN (SELECT ...)` liên tiếp. (b) Khi `apartmentId` rỗng (trạng thái mặc định của trang Báo cáo), `ReportsAndHistoryPage` vẫn ép gọi `/api/contributions?page=1` rồi bỏ qua kết quả.
   - **Fix:** Cho phép `useFinancialQuery(null)` bỏ qua fetch, truyền `null` khi `!apartmentId` ở `ReportsAndHistoryPage`, và thêm hook `useDebouncedValue(value, 250)` cho các ô tìm kiếm tài chính.
   - **If we skip it:** Giao diện giật khi gõ tiếng Việt và tăng tải SQL vô ích khi nhiều kế toán/thủ quỹ tra cứu cùng lúc.

7. **CSS trùng lặp xung đột giữa Sprint 1 & Sprint 2 và các dấu hiệu UI chưa chuẩn hóa** (`frontend/src/styles/global.css:L145-659`, `frontend/public/favicon.svg`, toàn bộ 11 trang Frontend)
   - **What this is:** Bộ style chung điều khiển toàn bộ giao diện ứng dụng và bản in chứng từ A5/A4.
   - **Problem:** `global.css` dán chồng 2 khối CSS khác bảng màu (`.top button.link` khai báo 3 lần, `.modal-backdrop` 2 lần, `.kpi-card` vừa có viền trái xanh `#1e6f93` của S1 vừa có chữ xanh ngọc `#116a73` của S2); `favicon.svg` vẫn là tia sét tím glow mặc định của Vite; cột số liệu tài chính chưa bật `tabular-nums` căn phải; trạng thái vẫn lẫn chữ thô chưa đồng bộ badge ngữ nghĩa; các trang vẫn dùng câu chào *"Xin chào..."*.
   - **Fix:** Quy hoạch lại thành `tokens.css` + `global.css` sạch không trùng lặp theo đúng hệ thống **Light Ink & Architectural Navy (`#1E3A5F`, `Be Vietnam Pro` + `JetBrains Mono`)**, thay mới `favicon.svg` phẳng và đồng bộ toàn bộ 11 màn hình S1 + S2.
   - **If we skip it:** Giao diện rối màu, khó đối chiếu số liệu kế toán và dễ lỗi hiển thị khi in ấn hoặc dùng trên màn hình nhỏ.

---

**Verdict:** fix 1, 2, 3 and 4 first (và xử lý gọn 5, 6, 7 trong cùng đợt nâng cấp trên nhánh `feat/s2-fixes-and-ui`).  
**Lean:** ~140 dòng CSS trùng lặp trong `global.css` có thể xóa bỏ khi chuẩn hóa sang `tokens.css`, và gộp trùng hàm tính khoảng tháng VN giữa `reportService.js` và `paymentService.js`.  
**Not checked:** Chưa chạy hiệu năng `npm run test:perf` và script backup/restore trên môi trường Cloud Render/Vercel; sẽ kiểm tra toàn bộ `npm run test:db` trên MySQL 8.4 cô lập local trong bước nghiệm thu.
