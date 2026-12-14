# Hợp đồng HTTP Sprint 2 — v1.0 Final

Cập nhật 14/12/2026. **Hợp đồng DEC-09 đã hoàn thiện và triển khai đầy đủ trên nhánh `main`.** FE/BE dùng chung tên trường, query, mã lỗi và phân trang bên dưới. Ví dụ JSON là dữ liệu minh họa; xem [VALIDATION.md](VALIDATION.md) cho kiểm chứng thực tế.

Nguồn nghiệp vụ/schema/quyền: [thiết kế kỹ thuật](sprint2-technical-base.md). Luồng xử lý transaction, replay, token: [hướng dẫn S2](huong-dan-lam-sprint2.md). HTTP dùng camelCase, DB dùng snake_case và ánh xạ ở repository; không yêu cầu đổi response S1 trong đợt này.

## 1. Quy ước chung

- Base path `/api`; `Authorization: Bearer <token>` ở mọi endpoint bên dưới. JSON request dùng `Content-Type: application/json`.
- ID là số nguyên dương; không coi ID mẫu là ID seed thật. `roomNumber` luôn là chuỗi, ví dụ `"050"`.
- Ngày nghiệp vụ `YYYY-MM-DD` theo VN; kỳ `YYYY-MM`; timestamp là ISO 8601 có múi giờ, ví dụ `2026-11-28T03:00:00.000Z`. Ngày phải tồn tại, không chỉ đúng regex.
- Tiền JSON là số nguyên đồng không âm, khoản thu phải dương; trong giới hạn safe integer và schema DB. Diện tích là số m² dương tối đa 2 chữ số thập phân; phép tính dùng decimal/số nguyên chính xác và làm tròn từng khoản.
- Thành công theo kiểu hiện có: `{ "success": true, ...trườngNghiệpVụ }`; không thêm tầng `data` chỉ ở một phía. Lỗi tối thiểu `{ "success": false, "message": "..." }`, tương thích helper hiện tại. UI xử lý theo HTTP status, không parse câu lỗi.
- `201` khi tạo chứng từ mới; `200` cho đọc/cập nhật/replay. PUT đơn giá tạo phiên bản mới và trả `200 { success, rateConfig }` theo quy ước endpoint này.
- `400` input sai; `401` thiếu/hết phiên; `403` không đủ quyền; `404` không tìm thấy hoặc chứng từ ngoài phạm vi cư dân; `409` xung đột/key khác payload/preview không hợp lệ; `422` không đủ điều kiện phát hành (kỳ quá khứ/thiếu đơn giá hiệu lực); `500` lỗi nội bộ được che chi tiết.
- Không nhận `actorId`, `recordedBy` hoặc vai trò trong body làm căn cứ quyền. Nội bộ = ADMIN/BQT/ACCOUNTANT/TREASURER, theo ma trận kỹ thuật; cư dân chỉ qua các API cho phép.
- Giới hạn chuỗi đã chốt: tên người nộp 2–120 ký tự, note/reason tối đa 255 ký tự, reason bắt buộc có nội dung sau trim; key UUID v4 tối đa 64 ký tự. Mã quỹ `fundCode` chuẩn hóa dạng chữ hoa/gạch dưới (`KHUYEN_HOC`, `VI_NGUOI_NGHEO`, `THIEN_TAI`, ...).

## 2. Kiểu dữ liệu dùng chung

**Bill** (các trường tối thiểu):

```json
{
  "id": 101,
  "period": "2026-11",
  "apartmentId": 50,
  "householdId": 501,
  "roomNumberSnapshot": "050",
  "payerNameSnapshot": "Người thử A",
  "areaSnapshot": 90,
  "serviceUnitPrice": 4000,
  "managementUnitPrice": 7000,
  "serviceFee": 360000,
  "managementFee": 630000,
  "totalDue": 990000,
  "servicePaid": 360000,
  "managementPaid": 140000,
  "totalPaid": 500000,
  "debtAmount": 490000,
  "status": "PARTIAL",
  "lifecycleStatus": "ISSUED",
  "revision": 1,
  "replacesBillId": null
}
```

Ví dụ này dùng đơn giá quản lý hợp lệ 7.000 đ/m²; ví dụ 810.000 đ trong tài liệu cũ được xử lý riêng trong [dữ liệu thử](sprint2-test-data.md), không dùng làm mẫu cấu hình giá hợp lệ.

**Payment**: `id`, `billId`, `amount`, `servicePaidAmount`, `managementPaidAmount`, `paymentMethod`, `payerNameSnapshot`, `receiptNumber`, `status`, `paidAt`, `voidReason` (null khi chưa hủy), `voidedAt` (null khi chưa hủy). `amount = servicePaidAmount + managementPaidAmount`; trạng thái VALID/VOIDED. Response không cần trả fingerprint hoặc token nội bộ.

**Contribution**: `id`, `campaignId`, `apartmentId`, `householdId`, `roomNumberSnapshot`, `payerNameSnapshot`, `amount`, `paymentMethod`, `receiptNumber`, `status`, `contributedAt`, `voidReason`, `voidedAt`.

**Campaign**: `id`, `name`, `fundCode`, `startDate`, `endDate`, `status`, `totalContributed` (chỉ tổng VALID).

**Notice**: `bill` chứa snapshot, `generatedAt`, `cancelled` lấy từ vòng đời bill. **Receipt**: payment/contribution, snapshot phòng/người nộp, snapshot bill hoặc campaign tương ứng, `generatedAt`, `voided`. Không tạo giao dịch khi đọc/in lại; chứng từ hủy có dấu ĐÃ HỦY.

## 3. Query và danh sách

Đã chốt `page=1`, `pageSize=20`, tối đa 100; số âm, không nguyên hoặc vượt giới hạn trả `400`. Sắp xếp ổn định do server quy định (bill theo phòng rồi ID; lịch sử theo thời điểm giảm dần rồi ID). Không nhận biểu thức SQL sort từ client.

Danh sách trả `{ success, items, pagination: { page, pageSize, totalItems, totalPages } }`; không có kết quả thì `items: []`, totalItems/totalPages bằng 0. Endpoint có tổng tiền thêm `totals`, tính trên toàn bộ tập lọc trước phân trang.

- Bảng thu: `apartmentId`, `householdId`, `search` (trim, tối đa 120), `status=UNPAID|PARTIAL|PAID`, `unpaidOnly=true|false`. Nếu kết hợp `unpaidOnly=true` và `status=PAID`, trả `400`.
- `period` trong path quyết định kỳ; không gửi thêm query kỳ khác. ID căn/hộ lọc chính xác; hộ phải thuộc căn nếu cùng gửi.
- Bảng thu mặc định chỉ ISSUED. Lịch sử vẫn trả bản hủy với trạng thái rõ ràng. API quản trị đọc bản hủy theo ID không bị mất chứng từ.
- `totals`: `totalDue`, `totalPaid`, `currentPeriodDebt`, `priorPeriodsDebt`, `totalAccumulatedDebt`. Ba trường đầu tính trên hóa đơn kỳ đang xem khớp filter. `priorPeriodsDebt` tính tổng `debt_amount > 0` của các hóa đơn `ISSUED` có `period_code < period` khớp bộ lọc thực thể (`apartmentId`, `householdId`, `search`) — không loại bỏ nợ cũ khi hộ đã nộp đủ kỳ này hoặc đã chuyển đi. Khi toàn bộ hộ cũ chuyển đi và thêm Chủ hộ mới (`DEC-03` cập nhật 14/12), hệ thống cấp `household_id` mới nên nợ và chứng từ giữa hai hộ được tách biệt hoàn toàn.
- Lịch sử căn nhận `householdId`, `period` (lọc cả hóa đơn theo kỳ và đóng góp tự nguyện theo tháng VN tương ứng), `status=VALID|VOIDED`, page/pageSize; UI hiển thị tách biệt hai nhóm kết quả.
- Audit dùng query `entityType` (alias `entity`), `action`, `actorId?`, `from`, `to`, page/pageSize. Timestamp ISO dùng khoảng `[from,to)`; date `YYYY-MM-DD` được hiểu là trọn ngày VN, gồm ngày `to`. Trả `400` nếu khoảng đảo ngược.

## 4. Endpoint và body/response tối thiểu

Trường body không có dấu `?` là bắt buộc. Tên object response dưới đây được đặt cùng cấp với `success`.

| Endpoint | Quyền | Body/query ngoài quy ước chung | Response thành công |
|---|---|---|---|
| GET `/fees/rates` | Nội bộ | page/pageSize | `items` RateConfig + pagination + `currentRate` (hiệu lực `<= hôm nay`) |
| PUT `/fees/rates` | ADMIN, ACCOUNTANT | `serviceUnitPrice, managementUnitPrice, effectiveFrom, note?` | `rateConfig` (ghi `beforeData` & `afterData` vào `audit_logs`) |
| POST `/billing-periods/preview` | ADMIN, ACCOUNTANT | `period, replacesBillId?` | `period, previewToken, expiresAt, eligible, skipped, blocked, totals` |
| POST `/billing-periods/generate` | ADMIN, ACCOUNTANT | `period, previewToken` | 201: `period, bills, totals` |
| GET `/billing-periods/:period/bills` | Nội bộ | Bộ lọc bảng thu | `items` Bill, pagination, totals |
| GET `/bills/unpaid` | Nội bộ | `period` + bộ lọc bảng thu (`unpaidOnly=true`) | `items` Bill chưa nộp đủ, pagination, totals |
| GET `/auth/building-map` | Đã đăng nhập | Không | `apartments` (`id`, `roomNumber`, `area`) cho `BuildingVisualizer` |
| POST `/bills/:billId/cancel` | ADMIN, ACCOUNTANT | `reason` | `bill` đã CANCELLED |
| POST `/bills/:billId/replace` | ADMIN, ACCOUNTANT | `reason, previewToken` | 201: `cancelledBillId, bill` revision mới |
| GET `/bills/:billId/notice` | Nội bộ | Không | `notice` |
| GET `/billing-periods/:period/notices` | Nội bộ | `billIds=101,102` — 1–100 ID duy nhất | `notices` — sai một ID/kỳ thì từ chối toàn lô |
| POST `/payments` | ADMIN, TREASURER | `billId, amount, paymentMethod, payerName, idempotencyKey, note?` | 201 mới / 200 replay: `payment, bill, replayed` |
| POST `/payments/:paymentId/void` | ADMIN, TREASURER | `reason` | `payment, bill` đã tính lại |
| GET `/payments/:paymentId/receipt` | Nội bộ | Không | `receipt` |
| GET `/apartments/:id/payments` | Nội bộ | Bộ lọc lịch sử căn | `payments, contributions` mỗi nhóm có items/pagination; thêm `items/pagination` gộp cho UI, `bills` gồm các revision và `totals` trên toàn tập lọc |
| GET `/campaigns` | Nội bộ, RESIDENT | page/pageSize, `status?=OPEN|CLOSED`, `activeOnly?=true|false`, `search?` | `items` Campaign, pagination; RESIDENT nhận thêm `myContributed` và ẩn `createdBy` |
| POST `/campaigns` | ADMIN, BQT, ACCOUNTANT | `name, fundCode, startDate, endDate` | 201: `campaign` OPEN |
| PATCH `/campaigns/:id/status` | ADMIN, BQT, ACCOUNTANT | `status: "CLOSED"` | `campaign`; không hỗ trợ mở lại |
| POST `/contributions` | ADMIN, BQT, TREASURER | `campaignId, apartmentId, householdId?, amount, paymentMethod, payerName, idempotencyKey, note?`; thiếu householdId thì suy từ căn và kiểm tra hộ hiện hữu | 201 mới / 200 replay: `contribution, replayed` |
| POST `/contributions/:id/void` | ADMIN, BQT, TREASURER | `reason` | `contribution, campaign` với tổng mới |
| GET `/contributions/:id/receipt` | Nội bộ | Không | `receipt` |
| GET `/me/bills` | RESIDENT | page/pageSize, `period?, status?` | `items` Bill, pagination, totals của hộ được phép |
| GET `/me/bills/:billId/notice` | RESIDENT | Không | `notice` gồm snapshot bill, `priorPeriodsDebt`, `totalAccumulatedDebt`, `generatedAt` |
| GET `/me/bills/:billId/receipts` | RESIDENT | page/pageSize | `items` Receipt, pagination |
| GET `/me/contributions` | RESIDENT | page/pageSize, `campaignId?` | `items` Contribution, pagination |
| GET `/me/contributions/:id/receipt` | RESIDENT | Không | `receipt` |
| PATCH `/accounts/:id/role` | ADMIN | `role` trong 5 vai trò | `user` public, không trả secret; không biến staff thành resident nếu thiếu liên kết hồ sơ phù hợp |
| GET `/audit-logs` | ADMIN | Bộ lọc audit | `items` audit + pagination |
| GET `/reports/collections/export` | Nội bộ | Bộ lọc báo cáo mục 6 | Binary XLSX |

`RateConfig`: id, serviceUnitPrice, managementUnitPrice, effectiveFrom, note. *(Endpoint `POST /apartments/:id/household-transfers` không thuộc phạm vi v1.0 theo DEC-03.)*

Bổ sung API đọc dùng cùng quyền: `GET /bills/:billId/receipts` (nội bộ, items Receipt + pagination + bill), `GET /me/payments/:id/receipt` (cư dân chính hộ), `GET /contributions` và `GET /campaigns/:id/contributions` (nội bộ, campaignId?/pagination/totals), `GET /reports/collections` (nội bộ, tổng JSON cùng bộ lọc export). Receipt list có cả các trường payment trực tiếp để UI hiện có sử dụng; không tạo khoản thu. Notice có `priorPeriodsDebt` và `totalAccumulatedDebt` tại lúc tra cứu, tách khỏi snapshot bất biến của bill. `Payment.billId` là alias của `apartmentBillId`.

`eligible` preview chứa `apartmentId, householdId, roomNumber, payerName, area, serviceUnitPrice, managementUnitPrice, serviceFee, managementFee, totalDue`; `skipped` chứa căn trống và lý do bỏ qua; `blocked` chứa căn còn nhân khẩu đang cư trú nhưng thiếu Chủ hộ đang hoạt động (chặn phát hành HTTP `422` theo `S2-BUG-002`). Tổng preview gồm `eligibleCount, skippedCount, blockedCount, totalDue`. Chặn phát hành mới kỳ quá khứ theo DEC-02 (`422`) hoặc thiếu đơn giá hiệu lực (`422`). Preview thay thế (`replacesBillId`) chỉ có một hóa đơn đích; token ràng buộc actor/kỳ/mục đích/ID như hướng dẫn S2 *(giữ theo DEC-05)*.

## 5. Ví dụ thu tiền và lỗi

```json
{
  "billId": 101,
  "amount": 500000,
  "paymentMethod": "BANK_TRANSFER",
  "payerName": "Người thử A",
  "note": "Dữ liệu giả lập",
  "idempotencyKey": "3b114515-8528-4b1a-9000-000000000001"
}
```

Với bill 990.000 đ ở mục 2 và chưa thu trước đó: payment phân bổ DV 360.000, QL 140.000; bill totalPaid 500.000, debtAmount 490.000, PARTIAL. Tạo mới trả `201 { success, payment, bill, replayed: false }`; retry cùng key/payload trả 200 và cùng payment.id, `replayed: true`. Retry sau khi payment bị hủy trả payment cũ VOIDED và bill hiện tại, không phục hồi khoản thu.

```json
{ "success": false, "message": "Mã yêu cầu đã được dùng với nội dung khác." }
```

Lỗi trên trả 409. Không expose SQL, fingerprint, token hay dữ liệu hộ khác. Mất phản hồi không chứng minh thất bại: UI giữ key và payload cho retry; chỉ tạo key mới cho ý định thu mới. 5xx cũng có thể xảy ra sau commit, nên không tự đổi key khi chưa xác định kết quả.

## 6. Excel và quyền cư dân

- Report nhận `mode=period&period=YYYY-MM` hoặc `mode=collection_month&month=YYYY-MM`, không trộn hai chế độ. Các bộ lọc áp dụng được: apartmentId, householdId, search, trạng thái thanh toán hóa đơn. Khi lọc trạng thái bill, phần quỹ không có trạng thái này phải ở sheet riêng và ghi rõ phạm vi; không gán trạng thái bill cho đóng góp. Tổng quỹ không cộng vào nợ bắt buộc.
- Period mode báo cáo theo kỳ bill; phần quỹ theo ngày đóng góp trong tháng cùng tên, ghi tiêu đề rõ. Collection-month mode dùng thời điểm thực thu VN cho cả hai loại khoản thu. Chỉ cộng VALID; loại bill CANCELLED khỏi số liệu phí hợp lệ. Lịch sử hủy không bị xóa.
- Trả MIME `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, Content-Disposition attachment, Cache-Control no-store. Lỗi trả JSON với HTTP lỗi; frontend gọi helper ở chế độ blob và xử lý lỗi như hiện có.
- API cư dân suy hộ từ user DB sau xác thực, kiểm trạng thái cư trú hiệu lực và quyền với từng chứng từ; không tin ID căn/hộ client. DEC-03/07 không triển khai chuyển hộ hoặc giới hạn joined_household_on trong v1.0; cư dân đang hợp lệ xem chứng từ chính hộ, không xem hộ khác.
- Đã bổ sung endpoint `GET /api/me/bills/:billId/notice` cho `RESIDENT` (kiểm `residentHousehold(actor)` trước khi tra ID bill; chặn `403` nếu đã chuyển đi và `404` nếu không thuộc hộ mình). Báo cáo `GET /api/reports/collections` và `/export` trả kèm thời điểm xuất `generatedAt` và tách riêng `billCount` cho `SERVICE_FEE` vs `MANAGEMENT_FEE`.

## 7. Áp dụng hợp đồng đã chốt

DEC-09 đã triển khai đầy đủ trên nhánh `main`: dùng camelCase cho trường JSON/query, tiền là số đồng nguyên, ngày `YYYY-MM-DD`, kỳ `YYYY-MM` và timestamp có múi giờ. Giữ envelope response tương thích S1; endpoint danh sách dùng `items`/`pagination` và `totals` toàn tập lọc. Mọi thay đổi hợp đồng đều có test tương ứng tại `backend/tests/` và `frontend/tests/`.
