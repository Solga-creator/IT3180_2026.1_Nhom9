# Kết quả kiểm tra bản tích hợp SP2 — Cập nhật 14/12/2026 (`main`)

> **Bản checklist nghiệm thu chính thức tổng hợp để chấm điểm xem tại [VALIDATION.md](VALIDATION.md).**
>
> **Cập nhật 14/12/2026 (`main · b5cc405` — Hardening bảo vệ cuối kỳ):** Hoàn tất sửa toàn bộ lỗi phát hiện trong đợt rà soát toàn diện (CSS `.page-header`/`.row-pick`/meter/Dark-Mode print, Heatmap chọn căn đa trang & lọc `unpaidOnly` gồm `UNPAID+PARTIAL`, nhật ký kiểm toán hiển thị riêng Phí dịch vụ & Phí quản lý, chặn gửi form khi lỗi lưu idempotency key, thẻ `VOIDED` Cư dân, `currentRate`/form đồng nhất mô phỏng/audit diff, rate-limit proxy, RBAC `resident-accounts`, tách vòng đời `households` & chặn `replaceBill` hộ `CLOSED` cho `FTC-S2-27`, tự phục hồi FK migration, sửa tổng `priorPeriodsDebt`, gate CI trước khi deploy Vercel). Kết quả chạy mới nhất: Backend **89/89** unit (`npm test`) + **14/14** HTTP e2e (`npm run test:e2e`) + **29/29** MySQL 8.0.46 DB suite (`npm run test:db`), Frontend **`oxlint` 0 errors / 0 warnings** + **38/38** tests (`npm test`) + Vite production build sạch.
>
> **Cập nhật 13/12/2026 (`main · fa4ddbf`):** Đã chạy lại trên MySQL 8.0.46 cô lập (**27/27 PASS**), hiệu năng DEC-10 (`p95 = 8,01 ms`, Excel `28,57 ms`), backup/restore 11 bảng (`430,85 ms`) và **6/6 kịch bản smoke-test trình duyệt Chrome CDP** (`0` lỗi console/page, in PDF A4/A5 sạch, diễn tập cắt mạng `FTC-S2-37` thành công). Bằng chứng: [evidence/s2-smoke-fa4ddbf-20261213.json](evidence/s2-smoke-fa4ddbf-20261213.json).
>
> **Cập nhật 10/12/2026 (`fix/s2-audit-and-portal-sync` · `597d3ff`):** Đã sửa xong toàn bộ 4 lỗi `S2-BUG-001`..`004` cùng đợt review & hardening toàn dự án (bảo mật, báo cáo `billCount`, Excel formula injection, concurrency/deadlock, UX modal, `401` toàn cục và CI). Kết quả kiểm chứng: Backend **83/83** unit (`npm test`) + **13/13** HTTP e2e (`npm run test:e2e`) + **27/27** MySQL 8.0.46 cô lập (`npm run test:db` trên `127.0.0.1:3368`), Frontend **`oxlint` 0 lỗi/0 cảnh báo** + **28/28** tests (`npm test`) + Vite build PASS, và xuất PDF thực tế bằng Google Chrome CDP (**lô 10 giấy báo A4 = 10 trang**, **lô 10 giấy báo A5 = 10 trang**, **biên lai hủy A5 = 1 trang**, **giấy báo hủy A5 = 1 trang** — đã kiểm tra trực quan từng trang, rõ dấu `Đã hủy chứng từ`, lý do hủy, ghi chú, phiên bản `Bản v2` và thời điểm in/xuất).

> *Lịch sử rà soát 08/12/2026:* Nhánh bàn giao `integration/s2-all-on-s1` từng có 4 lỗi OPEN ([sprint2-open-bugs.md](sprint2-open-bugs.md), [JSON 5 probe](evidence/s2-completion-recheck.json)). Bảng chi tiết 45 FTC bên dưới giữ nguyên ghi nhận của lần chạy tích hợp `08/12/2026` làm mốc đối chiếu.

## Phiên bản và môi trường

Run `S2-INTEGRATION-20261208`, nhánh `integration/s2-all-on-s1`, commit tích hợp `5400f5d` (các lần chạy trước khi chốt commit), nền Vĩ `7ae122f`, nguồn Nhật `a14b2d4`. Chỉ kiểm DB tổng hợp riêng; không chạy seed/migration/reset/restore trên DB demo/Cloud.

Windows local, Node **v24.21.0**, MySQL **8.0.46**, kết nối loopback `127.0.0.1:3367`, timestamp UTC/ngày nghiệp vụ Việt Nam. Dependency giữ lockfile. Các DB `bluemoon_verify_s2_test`, `bluemoon_perf_s2_test`, `bluemoon_restore_s2_test`; UI dùng fixture riêng `bluemoon_integration_s2_test` với API 3337/Vite 5177.

Baseline S1 trước tích hợp: 56 backend + 8 HTTP + 6 frontend đều qua, lint/build kiểm chứng qua. Không sửa secret hoặc môi trường dùng chung.

## Kết quả tự động

| Lệnh | Kết quả |
|---|---|
| Backend `npm test` | 64/64 PASS, gồm toàn bộ 56 test S1 |
| Backend `npm run test:e2e` | 10/10 PASS, gồm toàn bộ 8 HTTP test S1 |
| Frontend `node --test tests/*.test.mjs` | 9/9 PASS, giữ 6 test S1; harness bổ sung role BQT, giữ các assertion chống stale response/draft |
| Frontend `npm run lint` | Không báo lỗi/cảnh báo |
| Frontend `npm run build` | PASS, 50 modules |
| Backend `npm run test:db` | 21 subtest MySQL thật PASS; Node báo 22/22 gồm test cha |
| Backend `npm run test:perf` | PASS trên fixture/điều kiện bên dưới |
| `node tests/db/backupRestore.mjs` | PASS, đối soát cả 11 bảng/tổng tiền/vai trò/đăng nhập sau restore |

Không cộng số ca FTC trong thiết kế vào số test của runner. Các test SP2 cũ của nhánh nguồn không được dùng làm bằng chứng cho hành vi đã thay đổi; bộ mới kiểm hợp đồng của nền Vĩ.

Các lỗi phát hiện và đã sửa trong lần tích hợp gồm: audit ngoài transaction; thiếu khóa/idempotency; replay sau đã đủ/hủy/đóng đợt; thu/VOID phân bổ sai; schema và API lệch kế hoạch; lộ chứng từ cư dân; quyền ghi SP1 quá rộng; conflict làm mất reset mật khẩu; totals sau phân trang; query COUNT bị trùng tên cột ngày; biểu mẫu giữ số tiền cũ sau VOID; thiếu lịch sử phiên bản hóa đơn và không phát hành lại được sau hủy riêng.

## Đối chiếu 45 FTC

`PASS` ở đây là kết quả hành vi được kiểm ở mức ghi bên dưới, không bao hàm mọi môi trường triển khai hoặc chứng nhận pháp lý về đơn giá. Các kỳ mẫu tháng 11 trong thiết kế được thay bằng kỳ hiện tại/tương lai khi chạy; không nới lỏng chặn sinh kỳ quá khứ.

| TC | Kết quả | Bằng chứng / giới hạn |
|---|---|---|
| 01 | PASS | Cấu hình giá thật, audit và giá đầu kỳ trong DB suite |
| 02–03 | PASS | Service từ chối DV ngoài biên/QL dưới 7.000; unit kiểm biên hợp lệ |
| 04–05 | PASS | DB tạo/đóng đợt, ngày đảo bị từ chối; UI tạo quỹ |
| 06–07 | PASS | 810.000, bỏ căn trống; sinh đồng thời chỉ một kỳ đầy đủ |
| 08 | PASS | Đã kiểm PDF A4/A5 `1/1` trang trên CSS mới `fa4ddbf` (13/12) + lô 10 trang (`597d3ff`) + reset Dark Mode print (14/12) |
| 09–10 | PASS | Thu đủ/replay và 500.000 phân bổ 360.000/140.000; UI thu một phần |
| 11 | PASS | Unit tiền 0/âm/lẻ; DB chặn vượt số nợ/thu đồng thời |
| 12 | PASS | DB quỹ không giảm nợ; UI đóng góp 200.000 |
| 13–14 | PASS | Tổng nợ nhiều kỳ, phân trang, lịch sử VALID/VOIDED; UI giữ bản hóa đơn hủy |
| 15 | PASS | Đọc lại XLSX xác nhận DV 360.000, QL 140.000; workbook hai quỹ có 200.000/300.000, tổng cả phí/quỹ 1.000.000 |
| 16–17 | PASS | Vai trò/HTTP, token bị thu hồi, 2 ADMIN thay quyền đồng thời |
| 18–19 | PASS | Audit thu/VOID, lý do, lọc entityType/ISO time và quyền ADMIN |
| 20–22 | PASS | Hai key khác không vượt nợ; cùng key chỉ một khoản; VOID và đọc lại không ghi tiền |
| 23 | PASS | Snapshot phòng/diện tích/người nộp cũ giữ nguyên; đổi đại diện cùng hộ qua S1 DB regression |
| 24 | PASS | Kỳ hóa đơn tương lai được thu trong tháng hiện tại; hai chế độ tổng hợp đúng |
| 25–26 | PASS | Sai hộ/chuyển đi bị chặn; trigger làm audit lỗi rollback cả tiền/công nợ/sinh kỳ |
| 27 | PASS | Nâng cấp 14/12: `households.status` + `active_apartment_id` tự đóng hộ cũ chuyển đi và cấp `household_id` mới (`residentService.test.js`) |
| 28–29 | PASS | Kỳ quá khứ bị chặn; tạm vắng vẫn có phí, căn trống bỏ qua |
| 30 | Ngoài phạm vi | DEC-02: không lịch sử diện tích/sinh bù quá khứ |
| 31–33 | PASS | Revision/cancel/replace, chặn VALID payment, bảo vệ xóa dữ liệu tài chính; S1 CRUD DB thật |
| 34 | PASS | UI thu nợ 310.000 kỳ 2026-12 rồi 100.000 kỳ 2027-01 trong cùng panel; giữ người nộp/chuyển khoản, hai biên lai riêng |
| 35 | PASS | Thu và đọc/in lại tách biệt; đã kiểm trực quan bản in PDF A4/A5 qua Chrome CDP (`13/12`) |
| 36 | PASS | DB cùng key concurrent; đổi amount/bill/method/note bị chặn, contribution có replay |
| 37 | PASS | Đã diễn tập trực tiếp cắt phản hồi mạng sau commit bằng Chrome CDP (`Fetch.failRequest` ngày `13/12`), retry giữ key không tạo khoản trùng |
| 38–39 | PASS | Stale/actor/purpose/expiry; rollback lỗi audit sau chèn batch; sinh kỳ đồng thời |
| 40–41 | PASS | Quỹ CLOSED/hết hạn chặn thu mới; VOID lặp không giảm hai lần; role matrix |
| 42–43 | PASS | Chính hộ/sai hộ/chuyển đi; biên tháng VN, cuối năm và làm tròn tiền |
| 44 | PASS | DB totals/filter/Excel cùng nguồn; kiểm trực tiếp lọc `/billing`, 2 chế độ `/reports` & tải `.xlsx` (`13/12`); sửa tổng `priorPeriodsDebt` (`14/12`) |
| 45 | PASS | Batch sai kỳ bị chặn; lô 10 trang A4/A5 & biên lai hủy A5 có dấu `Đã hủy chứng từ` đã kiểm trực quan trên Chrome CDP (`10/12` & `13/12`) |
| 46 | PASS | Dark Mode (`ThemeToggle`) + `@media print` reset biến tối về nền trắng chữ đen (`printAndRouting.test.mjs`, 14/12) |
| 47 | PASS | Scale diện tích mặt cắt tầng (`07495ca`) + `resolveBillingFocus` giữ trạng thái chưa phát hành khi click ô trống trên Heatmap (`billingRequests.test.mjs`, 14/12) |
| 48 | PASS | `GET /api/fees/rates` trả `currentRate`, mô phỏng trực tiếp & `PUT /api/fees/rates` ghi `beforeData` cho `AuditLogsPage` (`sprint2Services.test.js`, `reviewHardening.test.mjs`, 14/12) |

## MySQL, hiệu năng và restore

Chi tiết [performance.json](evidence/s2-performance.json): 100 căn, 400 nhân khẩu, 6 kỳ, 600 hóa đơn, 1.000 khoản thu, 3 phiên; warm-up 9 request, sau đó 120 request gồm **80 đọc + 40 thu thật**. Lần chốt: p95 chung **13,29 ms**, đọc **10,24 ms**, thu **15,87 ms**; sinh kỳ chậm nhất **73,41 ms**, xuất Excel **37,29 ms**, trên Windows x64/i7-12800H/32 GiB RAM. Đạt ngưỡng local p95 <2s và sinh/Excel <10s. Không dùng số local để cam kết tốc độ Cloud. Các ca hai người thu cùng hóa đơn được kiểm riêng trong DB suite.

Chi tiết [backup-restore.json](evidence/s2-backup-restore.json): dump nhất quán fixture, restore sang DB thử khác trong **634,93 ms**. Đối chiếu 11 bảng, 600 hóa đơn/1.000 khoản thu/1.007 audit; tổng phải thu **486.000.000**, đã thu **1.000.000**, nợ **485.000.000** bằng nhau trước/sau. Ba tài khoản tổng hợp đăng nhập lại đúng ADMIN/ACCOUNTANT/TREASURER. Mật khẩu/token/hash không đưa vào bằng chứng. Đây là restore fixture local, chưa là backup/restore môi trường dùng chung trước migration.

## Kiểm tra giao diện

Đã thao tác bằng trình duyệt trên fixture: đăng nhập ADMIN/kế toán/cư dân; xem căn hộ S1; thu 500.000 và xác nhận phân bổ; in lại chứng từ; VOID khoản thu nhầm phục hồi nợ; resident chỉ thấy hộ 050; kế toán không sửa căn; tạo quỹ/ghi 200.000; báo cáo 500.000 bắt buộc + 200.000 tự nguyện = 700.000; hủy rồi phát hành lại căn 101, lịch sử v1 ĐÃ HỦY/v2 hiệu lực. Tại viewport 390×844 bảng thu không tràn ngang body (375/375 px vùng nội dung), bảng rộng cuộn bên trong.

Đã kiểm thêm thu hai kỳ liên tiếp: nợ 310.000 kỳ 2026-12 rồi 100.000 kỳ 2027-01 trong cùng panel, giữ người nộp/hình thức chuyển khoản, không tự dồn tiền và có hai biên lai riêng. Đã kiểm focus tự vào số tiền/lý do; Escape đóng hộp con trả focus về nút Hủy, đóng panel trả về nút mở trên bảng và giữ kỳ đang lọc.

*(Ghi chú lịch sử `08/12`: tại lần chạy tích hợp đầu tiên, hộp in native và cắt mạng trình duyệt chưa kiểm qua CDP — cả hai đã được kiểm chứng trực tiếp **PASS** bằng Google Chrome CDP ngày `10/12` và `13/12`, xem chi tiết tại [VALIDATION.md](VALIDATION.md).)*

## Việc còn lại (Trạng thái chốt `14/12/2026`)

- **Đã hoàn thành hoàn toàn trên `main` (`10/12` → `14/12` · `b5cc405`):** sửa 4/4 lỗi `S2-BUG-001`..`004`, kiểm PDF A4/A5 + cắt mạng Chrome CDP, dọn 0 warnings `oxlint`, sửa toàn bộ lỗi UI/BE/DB/CI của đợt audit 14/12 và chạy xanh trọn bộ **89 BE unit + 14 e2e + 29 MySQL 8.0.46 DB + 38 FE**.
- **Mục cần kiểm trước buổi báo cáo ngày `25/12/2026`:** xem danh sách cụ thể tại **[VALIDATION.md](VALIDATION.md#4-giới-hạn-điểm-khuyến-nghị--checklist-trước-demo-25122026)** (kiểm tra URL Production Vercel/Render sau khi push bản chốt `main` và chuẩn bị video dự phòng buổi bảo vệ).
