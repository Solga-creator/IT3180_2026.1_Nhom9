# Lỗi SP2 cần sửa trước khi nghiệm thu

Cập nhật **10/12/2026**, nhánh `fix/s2-audit-and-portal-sync` (từ nền `integration/s2-all-on-s1` `5400f5d` / `fee8dd9`). **Cả 4 lỗi `S2-BUG-001`..`004` cùng toàn bộ đợt hardening dự án đã được sửa và kiểm chứng thực tế: 83/83 backend unit + 13/13 HTTP e2e + 27/27 MySQL 8.0.46 thật (`npm run test:db`) + 28/28 frontend tests + `oxlint` 0 lỗi + xuất PDF A4/A5 qua Google Chrome CDP (lô 10 giấy báo 10/10 trang, biên lai hủy, giấy báo hủy).**

| ID | Ưu tiên | Phần ảnh hưởng | Trạng thái | Nhánh xử lý |
|---|---|---|---|---|
| [S2-BUG-001](#s2-bug-001--mất-key-khi-hết-phiên-có-thể-ghi-nhận-thu-trùng) | P1 | US-010/011, T05/T08/T10 | FIXED — đã xử lý luôn case `401`/`404` trên banner treo, `readIntent` và `submittedOtherBill` | `fix/s2-audit-and-portal-sync` |
| [S2-BUG-002](#s2-bug-002--bỏ-sót-căn-còn-người-ở-khi-chủ-hộ-chuyển-đi) | P1 | US-008/012, nối cư trú SP1 | FIXED — đã chặn luôn `replaceBill` UI khi `blocked`/`skipped` và chặn thêm thành viên vào hộ mất Chủ hộ | `fix/s2-audit-and-portal-sync` |
| [S2-BUG-003](#s2-bug-003--đổi-quyền-bỏ-qua-yêu-cầu-đổi-mật-khẩu-tạm) | P2 | US-018, hardening SP1 | FIXED — đã chặn luôn lách đổi mật khẩu trùng mật khẩu tạm | `fix/s2-audit-and-portal-sync` |
| [S2-BUG-004](#s2-bug-004--đợt-quỹ-còn-mở-bị-ẩn-ngoài-100-bản-ghi-đầu) | P2 | US-011, T08/T10 | FIXED — đã sửa thêm tìm kiếm/phân trang ở `campaignPage > 1` và escape `LIKE` | `fix/s2-audit-and-portal-sync` |

P1: cần sửa trước khi dùng luồng thu phí/nghiệm thu tiền. P2: cần sửa trước khi đóng sprint. Không thay kiểm soát tiền/quyền bằng hướng dẫn người dùng tự tránh lỗi.

## S2-BUG-001 — Mất key khi hết phiên có thể ghi nhận thu trùng

**Vị trí:** [FinancialUI.jsx](https://github.com/Solga-creator/IT3180_2026.1_Nhom9/blob/main/frontend/src/components/billing/FinancialUI.jsx#L294), [ContributionForm.jsx](https://github.com/Solga-creator/IT3180_2026.1_Nhom9/blob/main/frontend/src/components/billing/ContributionForm.jsx#L67).

**Nguyên nhân:** hai form xóa pending intent khi gặp mọi HTTP 4xx, kể cả 401. Lỗi ở lần retry không chứng minh lần gửi trước chưa commit; lần gửi sau sinh UUID khác nên backend coi là giao dịch mới.

**Cách tái hiện:**

1. Hóa đơn còn đủ nợ để nhận hai khoản 100.000đ; ghi nhận khoản 100.000đ lần đầu.
2. Giả lập server đã commit nhưng client mất phản hồi, còn giữ pending key/payload.
3. Phiên hết hạn; retry đúng yêu cầu cũ nhận HTTP 401.
4. Form xóa key; sau khôi phục phiên, gửi lại cùng số tiền bằng yêu cầu mới.

**Thực tế đã kiểm:** handler React thực tế + MySQL riêng tạo **2 khoản, tổng 200.000đ**, thay vì 1 khoản 100.000đ. Probe form đóng góp cũng xác nhận pending key bị xóa khi 401. Chưa diễn tập cắt mạng trọn luồng bằng trình duyệt.

**Mong đợi:** hết phiên không làm mất định danh giao dịch chưa xác định kết quả. Đăng nhập lại rồi retry/tra cứu phải lấy giao dịch cũ, kể cả hóa đơn đã đủ hoặc giao dịch đã VOIDED.

**Hướng sửa:** giữ key/payload khi lỗi xác thực hoặc kết quả cũ còn chưa rõ; có đường đăng nhập lại/đối soát trước khi cho tạo khoản mới. Phân biệt lỗi validation đã biết chưa ghi với lỗi khi đang khôi phục yêu cầu cũ.

**Tiêu chí đóng lỗi:**

- [ ] Test thu phí: commit → mất phản hồi → 401 → đăng nhập lại → retry, chỉ 1 khoản và 1 biên lai, tổng 100.000đ.
- [ ] Test tương tự cho đóng góp; không mất key/payload khi reload hoặc hết phiên.
- [ ] Kiểm thêm đổi quyền/403 và yêu cầu cũ đã đủ/VOIDED; không tạo lại tiền hoặc khóa mất đường đối soát.
- [ ] Kiểm trên trình duyệt và lưu bằng chứng; đối chiếu FTC-S2-37.

## S2-BUG-002 — Bỏ sót căn còn người ở khi chủ hộ chuyển đi

**Vị trí:** [billingService.js](https://github.com/Solga-creator/IT3180_2026.1_Nhom9/blob/main/backend/services/billingService.js#L108), đặc biệt nhánh `if (!h || !head || !members.length)`.

**Nguyên nhân:** code loại nhân khẩu Chuyển đi trước khi tìm chủ hộ; không có chủ hộ trong tập còn cư trú thì đưa cả căn vào `skipped`, dù còn thành viên đang ở.

**Cách tái hiện:**

1. Tạo căn 60m² có chủ hộ và một thành viên Thường trú.
2. Qua luồng cư trú SP1, ghi chủ hộ Chuyển đi có hiệu lực hôm nay; thành viên vẫn ở, chưa đổi đại diện.
3. Kế toán preview rồi phát hành kỳ hiện tại với DV 6.000/QL 7.500.

**Thực tế đã kiểm:** căn vào `skipped`, không có hóa đơn; bỏ sót nghĩa vụ **810.000đ/kỳ** trong fixture.

**Mong đợi:** theo DEC-01/thiết kế mục 3.5, căn còn người cư trú không được coi là căn trống để bỏ phí. Nếu thiếu đại diện hợp lệ thì phải báo rõ và yêu cầu xử lý dữ liệu trước phát hành; không âm thầm bỏ nghĩa vụ.

**Hướng sửa:** tách kiểm tra căn còn người ở với kiểm tra đại diện chịu phí. Giữ snapshot bất biến, không tự đổi chủ hộ hoặc gán đại diện khác ngoài quy trình SP1.

**Tiêu chí đóng lỗi:**

- [ ] Chủ hộ chuyển đi nhưng còn thành viên: không bị bỏ phí như căn trống; dữ liệu chưa đủ phải được chặn/hướng dẫn xử lý rõ.
- [ ] Sau đổi đại diện cùng hộ qua SP1, preview/phát hành đúng 810.000đ, snapshot đúng đại diện lúc phát hành.
- [ ] Toàn bộ hộ chuyển đi/căn thực sự trống vẫn được bỏ qua; tạm vắng vẫn chịu phí.
- [ ] Hóa đơn cũ giữ snapshot; không nới quyền cư dân đã chuyển đi.

## S2-BUG-003 — Đổi quyền bỏ qua yêu cầu đổi mật khẩu tạm

**Vị trí:** [accountService.js](https://github.com/Solga-creator/IT3180_2026.1_Nhom9/blob/main/backend/services/accountService.js#L183), [financial.js](https://github.com/Solga-creator/IT3180_2026.1_Nhom9/blob/main/backend/helpers/financial.js#L12).

**Nguyên nhân:** `assignAccountRole` truyền dòng MySQL nguyên bản cho `allow`; DB có `must_change_password`, nhưng helper chỉ đọc `mustChangePassword`. Route `requireAdmin` không kiểm cờ này.

**Cách tái hiện:**

1. Dùng ADMIN tổng hợp có `must_change_password=1` và token hợp lệ.
2. Gọi `PATCH /api/accounts/:id/role`, body `{"role":"TREASURER"}`, đích là BQT thử.

**Thực tế đã kiểm:** HTTP **200**, vai trò đích được đổi khi actor chưa hoàn tất đổi mật khẩu tạm.

**Mong đợi:** bảo toàn bước buộc đổi mật khẩu trước thao tác nhạy cảm. Không bỏ kiểm tra token-version/ADMIN cuối để sửa lỗi này.

**Hướng sửa:** chuẩn hóa actor trước kiểm quyền hoặc kiểm cờ snake_case trực tiếp trong transaction, đồng bộ quy tắc ở route/service.

**Tiêu chí đóng lỗi:**

- [ ] Actor còn cờ đổi mật khẩu: yêu cầu bị từ chối, vai trò/token-version của đích không đổi, không có audit đổi quyền thành công.
- [ ] Actor đã đổi mật khẩu: đổi quyền đúng ma trận; token cũ của đích vô hiệu.
- [ ] Hồi quy bảo vệ ADMIN cuối cùng và hai ADMIN đổi quyền đồng thời.

## S2-BUG-004 — Đợt quỹ còn mở bị ẩn ngoài 100 bản ghi đầu

**Vị trí:** [PaymentsAndContributionsPage.jsx](https://github.com/Solga-creator/IT3180_2026.1_Nhom9/blob/main/frontend/src/pages/PaymentsAndContributionsPage.jsx#L35), [ContributionForm.jsx](https://github.com/Solga-creator/IT3180_2026.1_Nhom9/blob/main/frontend/src/components/billing/ContributionForm.jsx#L33).

**Nguyên nhân:** trang thu lấy `/api/campaigns?pageSize=100` mặc định trang 1, rồi lọc OPEN/ngày ở client. Bộ chọn không có tải thêm/tìm kiếm/phân trang.

**Cách tái hiện:**

1. Có một đợt cũ OPEN còn trong hạn nhận tiền.
2. Có 100 đợt mới hơn CLOSED, xếp trước đợt đang mở.
3. Mở trang Thu phí & Đóng góp.

**Thực tế đã kiểm:** DB còn 1 đợt OPEN nhưng 100 bản ghi trả về không có đợt nào nhận tiền; form không chọn được đợt hợp lệ.

**Mong đợi:** người thu tìm/chọn được mọi đợt còn nhận tiền, không phụ thuộc số đợt đã đóng.

**Hướng sửa:** lọc OPEN ở server và thêm tìm kiếm/phân trang/tải thêm cho bộ chọn; vẫn xử lý trên 100 đợt OPEN. Giữ kiểm ngày và trạng thái ở backend.

**Tiêu chí đóng lỗi:**

- [ ] Một đợt OPEN sau 100 đợt CLOSED vẫn chọn/ghi nhận được.
- [ ] Trên 100 đợt OPEN vẫn truy cập được các đợt ngoài trang đầu.
- [ ] CLOSED/chưa đến hạn/hết hạn không nhận khoản mới; replay và VOID cũ vẫn đúng.
- [ ] Tải thêm/đổi bộ lọc không làm mất draft hoặc pending intent chưa đối soát.

## Bằng chứng và trạng thái kiểm thử

[JSON probe](evidence/s2-completion-recheck.json) ghi 5 phép kiểm: bỏ sót căn, thu trùng sau 401, mất key đóng góp sau 401, đợt OPEN bị ẩn và đổi quyền khi còn cờ mật khẩu. `bugConfirmed: true` nghĩa là **đã tái hiện lỗi**, không phải PASS sản phẩm.

Môi trường probe: Node v24.21.0/MySQL 8.0.46 local, DB tổng hợp riêng `bluemoon_reaudit_20261208_s2_test`, không đọc `.env` và không dùng DB demo. Fixture/response chỉ chứa dữ liệu thử, không có token hoặc mật khẩu thật.

Các kết quả 64 backend + 10 HTTP + 9 frontend ở bản bàn giao `08/12/2026` đã được thay bằng kết quả kiểm thử mới ngày **10/12/2026** trên nhánh `fix/s2-audit-and-portal-sync` (**83/83** backend unit + **13/13** HTTP integration + **27/27** MySQL 8.0.46 thật + **28/28** frontend tests + `oxlint` 0 lỗi + xuất PDF A4/A5 qua Google Chrome CDP đạt 10/10 trang lô giấy báo và đầy đủ dấu `Đã hủy chứng từ`).

## Các việc nghiệm thu còn lại

- [x] PDF/print preview A4/A5, lô 10 giấy báo (10/10 trang trên cả A4 và A5) và dấu chứng từ hủy (`Đã hủy chứng từ` + lý do hủy trên biên lai VOIDED và giấy báo CANCELLED — đã kiểm chứng trực quan trên Google Chrome CDP ngày 10/12/2026).
- [ ] Review/demo nhóm, chốt merge vào `main` và đóng Sprint 2.

DB đã chạy schema 10 bảng của Nhật là trường hợp triển khai riêng: bản tích hợp chủ động dừng migration để giữ lịch sử, chưa có công cụ chuyển đổi 10→6 bảng. Không xóa DB để né kiểm tra.

## Cách nhận việc từ nhánh bàn giao

Chỉ chuyển nhánh khi working tree của người nhận an toàn; giữ thay đổi cá nhân trước khi chạy:

```bash
git fetch https://github.com/Solga-creator/IT3180_2026.1_Nhom9.git integration/s2-all-on-s1
git switch -c fix/s2-bug-001 FETCH_HEAD
```

Đổi tên nhánh theo bug nhận sửa. Mỗi PR ghi ID lỗi, nguyên nhân, thay đổi, test/bằng chứng thực tế và phần còn giới hạn. Thống nhất với nhóm nhánh đích `integration/s2-all-on-s1`; không đưa bản đang còn lỗi vào `main`. Không chạy reset/seed/migration thử vào DB dùng chung.
