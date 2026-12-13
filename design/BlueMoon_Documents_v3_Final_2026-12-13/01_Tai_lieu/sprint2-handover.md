# Bàn giao bản tích hợp SP2 trên nền SP1 của Tuấn Vĩ

> **Cập nhật trạng thái mới nhất (13/12/2026 · nhánh `main` · commit `fa4ddbf`):**
> - **Cả 4/4 lỗi `S2-BUG-001`..`004` đã được sửa triệt để** từ mốc `10/12/2026` (`597d3ff`, xem [sprint2-open-bugs.md](sprint2-open-bugs.md)), toàn bộ mã nguồn Sprint 1 + Sprint 2 + giao diện Lovable mới + Cổng Cư dân + `BuildingVisualizer` đã được hợp nhất lên nhánh `main` (`fa4ddbf`).
> - **Tài liệu chính thức dùng cho báo cáo & nghiệm thu ngày `25/12/2026`:** xem [Báo cáo Sprint Review & Bàn giao Cuối kỳ (`SPRINT-REVIEW.md`)](SPRINT-REVIEW.md) và [Checklist nghiệm thu chính thức (`VALIDATION.md`)](VALIDATION.md).
> - *Nội dung bên dưới được giữ nguyên làm **nhật ký lịch sử bàn giao tích hợp đầu tiên (08/12/2026)** để theo dõi tiến trình xử lý conflict 16 file và chuẩn hóa 10→6 bảng.*

---

## Nhật ký bàn giao tích hợp ban đầu (08/12/2026 — Lưu trữ lịch sử)

Cập nhật gốc **08/12/2026**. Bản tích hợp ở nhánh bàn giao `integration/s2-all-on-s1`, commit tích hợp `5400f5d` *(tại thời điểm 08/12 chưa merge main và còn 4 lỗi OPEN — hiện đã đóng toàn bộ 4/4 lỗi, xem banner phía trên)*.

## Nguồn và phạm vi

- Nền: `refactor/sprint1-review-and-sprint2-plan`, commit `7ae122f25eea281591519ea1f6553587a5bfde04`.
- Nguồn SP2 của Nhật: `feature/sprint2-billing-and-audit`, commit `a14b2d431f99f895c750ad1f3e26a7f81e83c927`.
- Nhánh làm việc: `integration/s2-all-on-s1`. Đã xử lý 16 file conflict; giữ thay đổi SP1 và kế hoạch của Vĩ. Nhánh gốc của Vĩ không bị đổi.
- Tích hợp phạm vi **cả 11 US SP2** của nhóm: US-006–014, US-018–019, kèm cư dân tra cứu. Dùng DEC-01–11 và API contract của nhánh nền làm chuẩn.

Giữ các phân hệ, màn hình, chiến lược tính phí/xuất Excel của nguồn Nhật; viết lại phần triển khai lệch kế hoạch: schema 10 bảng chuyển thành 6 bảng, audit trong transaction, snapshot, preview ký, revision, phân bổ tiền và quyền cư dân. Các module tài chính cũ không còn được gọi đã được bỏ để tránh duy trì hai luồng khác nhau. Đây là tích hợp có sửa nghiệp vụ, không phải chép nguyên tất cả file của nhánh nguồn.

## Hành vi đã nối

- Giá có ngày hiệu lực; phát hành dùng giá đầu kỳ, diện tích/hộ hiện tại và lưu snapshot. Chỉ sinh kỳ hiện tại/tương lai; căn trống bỏ qua, tạm vắng không được miễn phí.
- Xem trước rồi xác nhận; token ràng buộc actor/kỳ/mục đích/nguồn/10 phút. Dữ liệu đổi hoặc token hết hạn buộc xem trước lại. Hủy/thay giữ các phiên bản; không thay khi còn khoản thu VALID.
- Thu một phần/đủ bằng tiền mặt/chuyển khoản. Tiền nguyên đồng, phân bổ dịch vụ trước rồi quản lý; không vượt nợ. UUID + fingerprint + unique + khóa dòng chống gửi trùng/thu đồng thời. Retry sau lỗi mạng giữ yêu cầu cũ trong sessionStorage theo người dùng.
- VOID bắt buộc lý do; không xóa chứng từ hoặc tự hoàn tiền. Số dư tính từ phân bổ của các khoản VALID, giữ nguyên phân bổ lịch sử.
- Quỹ độc lập công nợ. Chỉ nhận mới trong khoảng ngày VN và khi OPEN; đóng không mở lại; vẫn xem/in/hủy khoản nhầm sau đóng.
- Công nợ/tổng theo toàn bộ bộ lọc trước phân trang; nợ kỳ trước không cộng lặp. Báo cáo tách kỳ hóa đơn/tháng thực thu VN, Excel dùng cùng service tổng hợp và bộ lọc.
- Phân quyền 5 vai trò ở backend; đổi vai trò thu hồi token, bảo vệ ADMIN cuối cùng. Cư dân suy hộ từ tài khoản và trạng thái cư trú hiệu lực; chặn khác hộ/đã chuyển đi ở từng API chứng từ.
- Bảo toàn tạo/sửa/xóa, chủ hộ, cư trú, Excel nhân khẩu, cấp/reset mật khẩu SP1. Kế toán/thủ quỹ chỉ đọc dữ liệu nền; hồ sơ có chứng từ bị chặn xóa.
- Sidebar, panel thu theo căn, chuyển từng kỳ còn nợ, xác nhận ngắn, giữ bộ lọc, lịch sử bản hủy, native dialog và bố cục mobile.

## Bản đồ code

| Phần | File chính |
|---|---|
| Migration 6 bảng | `backend/config/sprint2Migration.js`, gọi từ `database.js` |
| Validation/tiền/ngày/transaction | `backend/helpers/financial.js`, `shared/businessDate.mjs` |
| Query/khóa/audit nguyên tử | `backend/repositories/billingRepository.js` |
| HTTP adapters | `backend/api/routes/sprint2Routes.js`; quyền nằm cả trong service |
| Giá/phát hành/công nợ | `feeRateService.js`, `billingService.js`, `billingQueryService.js` |
| Thu/quỹ | `paymentService.js`, `campaignService.js`, `contributionService.js` |
| Cư dân/báo cáo/audit | `residentBillingService.js`, `reportService.js`, `auditLogService.js` |
| Vai trò & bảo toàn SP1 | `accountService.js`, auth middleware, resident/apartment repositories và các route SP1 |
| UI | 5 page SP2 trong `frontend/src/pages/`; `components/billing/`, `hooks/useFinancialQuery.js`, `services/billingRequests.mjs` |
| Bằng chứng | [Báo cáo kiểm thử](test-report-s2.md), [traceability](traceability-matrix-s2.md), `docs/evidence/` |

## Chạy và kiểm tra

Dùng phiên bản dependency trong lockfile. Cấu hình `backend/.env` từ `.env.example` với DB riêng và JWT_SECRET đủ mạnh; giữ secret ngoài Git. Không seed/reset vào DB dùng demo.

```powershell
# Backend / frontend ở hai terminal
cd backend
npm run dev
# terminal khác, từ thư mục repo
cd frontend
npm run dev
```

Vite mặc định 5174, API 3001. `API_PROXY_TARGET` chỉ dùng khi muốn trỏ Vite sang API local cổng khác; mặc định không đổi.

```powershell
# backend
npm test
npm run test:e2e
# frontend
node --test tests/*.test.mjs
npm run lint
npm run build
```

DB tests **tự xóa fixture** nên chỉ chạy với DB local dùng thử có hậu tố `_s2_test`, đã tạo sẵn và cho phép riêng:

```powershell
$env:TEST_DB_HOST='127.0.0.1'
$env:TEST_DB_PORT='3367' # thay bằng cổng MySQL thử riêng
$env:TEST_DB_USER='root'
$env:TEST_DB_NAME='bluemoon_verify_s2_test'
$env:ALLOW_TEST_DB_RESET='yes'
npm run test:db
```

`test:perf` dùng cùng guard, chọn DB khác như `bluemoon_perf_s2_test`; tạo 100 căn/400 nhân khẩu/6 kỳ/1.000 khoản thu và đo 3 phiên. `TEST_EVIDENCE_PATH` tùy chọn lưu JSON kết quả. Không chạy hai bộ reset trên cùng DB đồng thời.

Backup/restore thử: `node tests/db/backupRestore.mjs`, cần thêm `TEST_RESTORE_DB_NAME`, `TEST_BACKUP_PATH`, và `TEST_MYSQL_BIN` nếu mysql/mysqldump không ở PATH. Script chỉ nhận fixture `perf1/perf2/perf3` và hai DB local khác nhau có dạng `bluemoon_*_s2_test`; chuẩn bị mật khẩu tổng hợp tạm trong fixture để thử đăng nhập sau restore. Không dùng cho DB thật. Quy trình DB thật vẫn phải backup trước migration, đối soát và duyệt riêng.

## Giới hạn bàn giao

- Migration phục vụ **nền SP1 của Vĩ** hoặc schema 6 bảng hiện tại. Nếu DB đã chạy schema 10 bảng của nhánh Nhật, chương trình dừng rõ ràng để giữ chứng từ; chưa có công cụ chuyển đổi lịch sử 10→6 bảng. Không xóa DB để né kiểm tra này.
- Đã kiểm dữ liệu giấy báo/biên nhận, thao tác in lại và CSS in. Chưa nghiệm thu file PDF/print preview A4/A5 và lô 10 trang; hộp in native gây chặn công cụ kiểm thử. Không ghi các ca này là PASS.
- Retry/key đã kiểm tự động và replay qua DB thật; chưa diễn tập ngắt mạng sau commit trên trình duyệt. Kết quả hiệu năng là local, không suy ra tốc độ Cloud.
- Chưa chạy migration vào DB dùng chung, chưa publish. Review/demo cuối của nhóm và các phần nghiệm thu còn thiếu nằm trong báo cáo; chưa đánh dấu Sprint 2 Done.
