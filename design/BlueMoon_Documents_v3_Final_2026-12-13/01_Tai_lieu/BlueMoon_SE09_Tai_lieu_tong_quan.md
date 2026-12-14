# BlueMoon SE09 — Ứng dụng web quản lý chung cư

**Tài liệu tổng quan: Bối cảnh → Vấn đề → Giải pháp**

| | |
|---|---|
| **Dự án** | BlueMoon SE09 — Hệ thống quản lý cư trú, tài khoản và thu phí chung cư |
| **Học phần** | IT3180 — Nhập môn Công nghệ Phần mềm, học kỳ 2026.1 — Nhóm 9 |
| **Thành viên** | Phạm Minh Hiếu, Lê Tuấn Vĩ, Nguyễn Quang Nhật, Đặng Gia Bảo |
| **Mã nguồn** | <https://github.com/Solga-creator/IT3180_2026.1_Nhom9> |
| **Phiên bản** | v1.0 — 19/19 User Stories đã hoàn thành (Sprint 1 + Sprint 2 · nhánh `main` · commit `b5cc405` · 14/12/2026) |

---

## 1. Bối cảnh (Context)

**BlueMoon** là một tòa chung cư gồm nhiều căn hộ với diện tích khác nhau, có hàng trăm cư dân sinh sống dưới nhiều hình thức cư trú: thường trú, tạm trú, tạm vắng, chuyển đến, chuyển đi. Tòa nhà được vận hành bởi **Ban quản trị (BQT)**, trong đó mỗi thành viên đảm nhận một vai trò riêng:

- **Quản trị viên** — điều hành chung, quản lý tài khoản và quyền hạn của các thành viên BQT.
- **Thành viên BQT** — quản lý danh mục căn hộ, hồ sơ hộ gia đình, nhân khẩu và biến động cư trú.
- **Kế toán** — chốt đơn giá phí, lập bảng thu hằng tháng, theo dõi công nợ và lập báo cáo.
- **Thủ quỹ** — trực tiếp thu tiền của cư dân, viết biên lai, ghi nhận các khoản ủng hộ.

Hằng tháng, mỗi căn hộ phải nộp hai khoản **phí bắt buộc** tính theo diện tích:

| Loại phí | Đơn giá quy định | Cách tính |
|---|---|---|
| Phí dịch vụ | 2.500 – 16.500 đ/m²/tháng | Diện tích căn hộ × đơn giá dịch vụ |
| Phí quản lý | ≥ 7.000 đ/m²/tháng | Diện tích căn hộ × đơn giá quản lý |

Ngoài ra, BQT thường xuyên tổ chức các **đợt đóng góp tự nguyện** theo từng quỹ (Vì người nghèo, Biển đảo, Từ thiện, Khuyến học, Người cao tuổi…). Các khoản này hoàn toàn tự nguyện và phải tách bạch với phí bắt buộc.

Bên cạnh nhiệm vụ thu chi, BQT còn có trách nhiệm cung cấp **danh sách nhân khẩu theo tình trạng cư trú** khi cơ quan chức năng (công an phường, tổ dân phố) yêu cầu.

---

## 2. Vấn đề (Problem)

### 2.1. Hiện trạng: quản lý thủ công, dữ liệu rời rạc

Trước khi có hệ thống, BQT chung cư BlueMoon quản lý gần như toàn bộ nghiệp vụ trên **sổ giấy và các file Excel rời rạc**. Cách làm này bộc lộ nhiều vấn đề:

| # | Vấn đề | Hậu quả |
|---|---|---|
| 1 | **Nhầm lẫn diện tích khi tính phí** — dễ lấy nhầm diện tích khu đất (450 m²) thay cho diện tích từng căn | Số tiền phải thu sai, gây tranh cãi với cư dân |
| 2 | **Hồ sơ cư dân phân tán** — chủ hộ, nhân khẩu, lịch sử tạm trú/tạm vắng nằm ở nhiều file khác nhau | Mất **1–2 ngày** lọc thủ công mỗi lần cơ quan chức năng yêu cầu danh sách |
| 3 | **Không có tài khoản riêng cho từng thành viên BQT** | Không biết ai đã sửa dữ liệu, ai đã thu tiền; khó quy trách nhiệm |
| 4 | **Theo dõi công nợ thủ công** | Khó biết căn nào chưa nộp, nộp thiếu bao nhiêu, nợ dồn từ những kỳ nào |
| 5 | **Rủi ro thu trùng / thu nhầm** | Hai người cùng thu một căn, ghi nhầm số tiền, sửa xóa sổ sách không để lại dấu vết |
| 6 | **Quỹ tự nguyện lẫn với phí bắt buộc** | Báo cáo thu chi thiếu minh bạch, khó đối soát từng quỹ |
| 7 | **Cư dân không tự tra cứu được** | Cư dân không biết mình còn nợ bao nhiêu, đã nộp những gì, phải hỏi trực tiếp BQT |
| 8 | **Chứng từ cũ bị "biến dạng"** — khi đổi chủ hộ, diện tích hay đơn giá thì hóa đơn cũ không còn khớp | Mất căn cứ đối chiếu khi có khiếu nại |

### 2.2. Phát biểu bài toán

> Để **quản lý tòa nhà** một cách chính xác và để **cư dân có thể theo dõi minh bạch các khoản phí và quỹ đóng góp**, chung cư BlueMoon cần một **ứng dụng web tập trung** giúp ghi nhận, theo dõi và giám sát đúng đắn toàn bộ thông tin căn hộ, cư dân và dòng tiền — với phân quyền rõ ràng, chứng từ không thể bị sửa lén và lịch sử thao tác có thể kiểm tra lại.

### 2.3. Yêu cầu đặt ra cho giải pháp

- **Tập trung dữ liệu** về một cơ sở dữ liệu duy nhất, nhiều thành viên BQT truy cập đồng thời.
- **Tính phí tự động, đúng công thức** `Phí = Diện tích × Đơn giá`, không nhập tay số tiền.
- **Chính xác tuyệt đối về tiền**: không thu trùng, không thu vượt nợ, hủy giao dịch phải có lý do.
- **Phân quyền theo vai trò**: mỗi người chỉ làm được đúng việc của mình.
- **Minh bạch và truy vết**: mọi thao tác quan trọng đều được ghi nhật ký.
- **Cư dân tự tra cứu** hóa đơn, biên lai, khoản đóng góp của **chính hộ mình** (không xem được hộ khác).
- **Hiệu năng**: thao tác tra cứu phản hồi dưới 2 giây.

---

## 3. Giải pháp (Solution): Ứng dụng web BlueMoon SE09

### 3.1. Tổng quan giải pháp

Nhóm xây dựng **BlueMoon SE09** — một ứng dụng web theo mô hình **Client–Server**, cho phép Ban quản trị quản lý xuyên suốt từ tài khoản nội bộ, căn hộ, hộ gia đình, nhân khẩu, biến động cư trú cho đến đơn giá, bảng thu định kỳ, thu tiền, quỹ tự nguyện, công nợ và báo cáo; đồng thời cung cấp **Cổng Cư dân** để mỗi hộ tự theo dõi hóa đơn và quỹ của mình.

**Luồng nghiệp vụ xuyên suốt của hệ thống:**

```text
 [1] Căn hộ & diện tích
          │
          ▼
 [2] Hộ gia đình & nhân khẩu ── biến động cư trú ── xuất Excel
          │
          ▼
 [3] Đơn giá phí (theo ngày hiệu lực)
          │
          ▼
 [4] Xem trước & phát hành bảng thu tháng ──► In giấy báo phí
          │
          ▼
 [5] Thu tiền & in biên lai          [5'] Quỹ tự nguyện: đợt vận động,
          │                                đóng góp, biên nhận
          ▼                                   │
 [6] Công nợ & lịch sử đóng tiền  ◄───────────┘
          │
          ▼
 [7] Báo cáo Excel & nhật ký kiểm toán

 Cổng Cư dân: xem căn hộ trên sơ đồ tòa nhà, hóa đơn, biên lai, đóng góp của hộ mình
```

**Phạm vi phiên bản v1.0:** 19 User Stories (16 Must + 3 Should) chia thành 5 nhóm chức năng (Epic):

| Epic | Nhóm chức năng | User Stories |
|---|---|---|
| EP-01 | Quản lý căn hộ, hộ gia đình và nhân khẩu | US-001 → US-005 |
| EP-02 | Cấu hình đơn giá và quỹ tự nguyện | US-006, US-007 |
| EP-03 | Bảng thu, giấy báo, thu tiền, ủng hộ, công nợ | US-008 → US-012 |
| EP-04 | Lịch sử và báo cáo | US-013, US-014 |
| EP-05 | Tài khoản, phân quyền và nhật ký kiểm toán | US-015 → US-019 |

---

### 3.2. Người dùng và phân quyền

Hệ thống có **5 vai trò**. Menu giao diện tự ẩn/hiện theo vai trò, và **backend luôn kiểm tra quyền** ở từng API (ẩn menu chỉ để điều hướng, không thay thế kiểm tra phía server).

| Chức năng | Quản trị (`ADMIN`) | BQT | Kế toán (`ACCOUNTANT`) | Thủ quỹ (`TREASURER`) | Cư dân (`RESIDENT`) |
|---|:---:|:---:|:---:|:---:|:---:|
| Cấp tài khoản BQT, gán vai trò | ✔ | — | — | — | — |
| Xem nhật ký kiểm toán | ✔ | — | — | — | — |
| Quản lý căn hộ, hộ, nhân khẩu; duyệt tài khoản cư dân | ✔ | ✔ | Chỉ xem | Chỉ xem | — |
| Cấu hình đơn giá, phát hành bảng thu | ✔ | Chỉ xem | ✔ | Chỉ xem | — |
| Xem bảng thu, công nợ, giấy báo, xuất Excel | ✔ | ✔ | ✔ | ✔ | — |
| Ghi nhận / hủy khoản thu phí | ✔ | — | — | ✔ | — |
| Tạo / đóng đợt vận động quỹ | ✔ | ✔ | ✔ | — | — |
| Ghi nhận / hủy đóng góp quỹ | ✔ | ✔ | — | ✔ | — |
| Hủy / thay thế hóa đơn phát hành sai | ✔ | — | ✔ | — | — |
| Xem căn hộ, hóa đơn, biên lai của **hộ mình** | — | — | — | — | ✔ |

---

### 3.3. Chi tiết các tính năng

#### 3.3.1. Đăng nhập, tài khoản và bảo mật (US-015, US-016, US-017)

**Đăng nhập an toàn**

- Đăng nhập bằng tài khoản được cấp; phiên làm việc dùng **JWT**, mật khẩu được băm bằng **bcrypt**.
- **Chống dò mật khẩu:** nhập sai 5 lần liên tiếp → tài khoản tự khóa tạm 5 phút.
- Chưa đăng nhập thì không truy cập được bất kỳ màn hình nghiệp vụ nào.

**Cấp và quản lý tài khoản BQT (chỉ Quản trị viên)**

- Cấp tài khoản riêng cho từng thành viên BQT (tên đăng nhập, họ tên, mật khẩu khởi tạo).
- **Đặt lại mật khẩu 1-click:** hệ thống sinh mật khẩu tạm ngẫu nhiên, mở khóa tài khoản, **thu hồi mọi phiên đăng nhập cũ** và bắt buộc người dùng đổi mật khẩu ở lần đăng nhập kế tiếp.
- Không thể tự xóa tài khoản đang dùng; tài khoản đã gắn với chứng từ tài chính được bảo toàn để không mất dấu người thu.

**Tài khoản cư dân — tự đăng ký và duyệt 1-click**

- Tại trang đăng nhập, cư dân bấm **"Cư dân đăng ký"**, nhập số phòng, họ tên, ngày sinh (phải khớp hồ sơ nhân khẩu đang cư trú), tự chọn tên đăng nhập và mật khẩu → yêu cầu ở trạng thái **Chờ duyệt**.
- BQT vào mục **Tài khoản cư dân**, thấy danh sách yêu cầu chờ duyệt và bấm **Duyệt** hoặc **Từ chối** chỉ bằng một cú nhấp.
- BQT cũng có thể chủ động cấp nhanh tài khoản cho cư dân hoặc đặt lại mật khẩu khi cư dân quên.

**Hồ sơ cá nhân**

- Thành viên tự sửa họ tên, số điện thoại.
- Đổi mật khẩu sau khi xác minh mật khẩu hiện tại; mọi phiên cũ bị vô hiệu hóa ngay lập tức.

#### 3.3.2. Tổng quan tòa nhà (Dashboard)

- Màn hình **Tổng quan** hiển thị toàn cảnh tòa nhà, số cư dân và tiến độ thu phí trong một màn hình.
- **Sơ đồ tòa nhà trực quan (Building Visualizer):** mặt cắt tòa nhà và sơ đồ mặt bằng từng tầng, giúp BQT nhìn nhanh tình trạng các căn hộ.

#### 3.3.3. Quản lý căn hộ (US-001)

- Lưu danh mục căn hộ gồm **số phòng** (ví dụ `050`, `101`, `12A04` — giữ nguyên số 0 đầu) và **diện tích (m²)**. Đây là căn cứ để tính phí.
- **Kiểm tra dữ liệu chặt chẽ:** số phòng không được trùng; diện tích bắt buộc lớn hơn 0 (loại bỏ hoàn toàn lỗi lấy nhầm diện tích khu đất).
- **Sửa nhanh tại chỗ (inline)** số phòng hoặc diện tích ngay trên dòng căn hộ.
- **Xóa an toàn:** chỉ xóa được căn hộ trống tạo nhầm; hệ thống tự chặn xóa căn hộ đang có nhân khẩu hoặc đã có hóa đơn/chứng từ.
- Mở xem nhanh danh sách nhân khẩu của từng căn.

#### 3.3.4. Quản lý hộ gia đình và nhân khẩu (US-002)

- Thêm chủ hộ và thành viên với: họ tên, ngày sinh (không cho chọn ngày tương lai), số **CCCD/CMND** (9 hoặc 12 chữ số, tùy chọn với trẻ em), quan hệ với chủ hộ (`Chủ hộ`, `Vợ/chồng`, `Con`, `Cha/mẹ`, `Anh/chị/em`, `Khác`).
- **Ràng buộc nghiệp vụ:** mỗi căn hộ chỉ có **một chủ hộ duy nhất** và phải tạo chủ hộ trước khi thêm thành viên.
- **Đổi chủ hộ 1-click:** bấm **"Đặt chủ hộ"** trên dòng thành viên mới, hệ thống hiển thị hộp thoại xác nhận rõ *người cũ → người mới* và cập nhật cả hai trong cùng một giao dịch.
- Sửa nhanh tại chỗ; xóa nhân khẩu nhập thừa (không cho xóa chủ hộ khi hộ vẫn còn thành viên khác).

#### 3.3.5. Tra cứu hộ và nhân khẩu (US-003)

- Tìm kiếm theo **số phòng** hoặc **họ tên** (một phần), lọc thêm theo căn hộ và trạng thái cư trú.
- Bộ lọc được lưu trên URL — tải lại trang vẫn giữ kết quả đang xem.
- Hiệu năng đo thực tế: **p95 ≈ 8–13 ms**, vượt xa yêu cầu dưới 2 giây.

#### 3.3.6. Ghi nhận biến động cư trú (US-004)

- Cập nhật trạng thái: **Thường trú, Tạm trú, Tạm vắng, Chuyển đến, Chuyển đi** kèm ngày bắt đầu và ngày kết thúc (có thể để trống ngày kết thúc khi chưa biết).
- Mỗi lần thay đổi được **lưu vào lịch sử**; bấm cột "Lịch sử" để xem toàn bộ quá trình cư trú của một người.
- Trạng thái hiện tại được **tính theo ngày hiệu lực (giờ Việt Nam)**: sự kiện đặt trước cho tương lai hoặc ghi bù quá khứ không ghi đè sai trạng thái hiện tại.
- Khi cư dân **"Chuyển đi"**, hệ thống tự động thu hồi quyền truy cập Cổng Cư dân của người đó.

#### 3.3.7. Xuất danh sách nhân khẩu ra Excel (US-005)

- Chọn trạng thái cư trú → bấm **Xuất Excel** → tải file `.xlsx` gồm STT, căn hộ, họ tên, ngày sinh, quan hệ, trạng thái.
- Chỉ xuất những người có trạng thái **hiện tại** khớp lựa chọn, mỗi người một dòng.
- Giữ nguyên số 0 đầu của số phòng, ngày định dạng `dd/mm/yyyy`, tiếng Việt không lỗi dấu.
- Không có kết quả thì báo rõ, không tải file rỗng.
- **Giá trị mang lại:** công việc từng mất 1–2 ngày lọc thủ công nay chỉ còn vài giây.

#### 3.3.8. Cấu hình đơn giá phí (US-006)

- Kế toán nhập **đơn giá phí dịch vụ** (trong khung 2.500 – 16.500 đ/m²) và **đơn giá phí quản lý** (≥ 7.000 đ/m²) cùng **ngày bắt đầu hiệu lực**.
- Nhập ngoài khung quy định → hệ thống từ chối và báo lỗi.
- Lưu **lịch sử đơn giá**: khi lập bảng thu kỳ `YYYY-MM`, hệ thống tự chọn đơn giá có hiệu lực tại ngày đầu kỳ.
- Thay đổi đơn giá **không làm thay đổi hóa đơn đã phát hành**.

#### 3.3.9. Lập và phát hành bảng thu hằng tháng (US-008)

- Kế toán chọn kỳ (tháng/năm) → bấm **Xem trước**: hệ thống hiển thị đơn giá hiệu lực, danh sách căn sẽ phát hành, các căn trống bị bỏ qua và tổng phải thu.
- Hệ thống **tự động tính** cho mọi căn hộ đang có hộ cư trú:

  - Phí dịch vụ = Diện tích × Đơn giá dịch vụ
  - Phí quản lý = Diện tích × Đơn giá quản lý
  - Tổng phải nộp = Phí dịch vụ + Phí quản lý

- **Phát hành toàn kỳ nguyên tử (atomic):** lỗi ở một căn thì hủy toàn bộ, không để kỳ thu "nửa vời".
- **Không cho phát hành trùng kỳ.** Bản xem trước được ký bởi server và có hạn 10 phút; nếu dữ liệu thay đổi trong lúc xem, hệ thống yêu cầu xem lại trước khi phát hành.
- **Chứng từ bất biến (snapshot):** mỗi hóa đơn lưu lại số phòng, tên chủ hộ, diện tích và đơn giá **tại thời điểm phát hành**. Sau này dù đổi chủ hộ, diện tích hay đơn giá, hóa đơn cũ vẫn giữ nguyên.
- **Hủy và thay thế hóa đơn sai:** Kế toán/Quản trị hủy hóa đơn có lý do (chỉ khi chưa có khoản thu hợp lệ), sau đó phát hành bản thay thế với số **revision** mới; bản cũ vẫn xem được với nhãn **ĐÃ HỦY**.

#### 3.3.10. In giấy báo phí (US-009)

- Xem và in **giấy báo phí** cho từng căn: số phòng, chủ hộ, diện tích, chi tiết từng khoản phí và tổng tiền.
- **In theo lô:** chọn nhiều căn và in một lượt (tối đa 100 giấy báo/lượt).
- Hỗ trợ khổ giấy **A4 / A5**, mỗi giấy báo đúng một trang, giữ dấu tiếng Việt.
- In lại không làm thay đổi dữ liệu; giấy báo đã hủy có dấu **"Đã hủy chứng từ"**.

#### 3.3.11. Thu phí và in biên lai (US-010)

- Thủ quỹ chọn căn hộ → hệ thống liệt kê các kỳ còn nợ theo thứ tự cũ đến mới, điền sẵn số còn nợ.
- Nhập số tiền cư dân nộp, chọn hình thức **Tiền mặt** hoặc **Chuyển khoản**, bấm **Ghi nhận** → hệ thống cập nhật số đã nộp/còn nợ và sinh **biên lai** mã `BL-YYYYMM-XXXX`.
- **Thu một phần:** tiền được phân bổ tự động theo thứ tự **phí dịch vụ trước, phí quản lý sau**. Ví dụ: hóa đơn 810.000 đ (dịch vụ 360.000 đ + quản lý 450.000 đ), nộp 500.000 đ → đủ phí dịch vụ, phí quản lý còn thiếu 310.000 đ, trạng thái **Nộp một phần**.
- **Không cho thu vượt** số còn nợ.
- **Thu nhiều kỳ liên tiếp** trong cùng một màn hình, mỗi lần xác nhận ứng với một hóa đơn rõ ràng.
- **Chống thu trùng:**
  - Mỗi lần thu có một mã yêu cầu duy nhất (idempotency key): bấm đúp hay mạng chậm gửi lại cũng **không bị ghi tiền hai lần**.
  - Hai thủ quỹ cùng thu một hóa đơn cùng lúc → hệ thống khóa dòng dữ liệu, người thứ hai nhận thông báo hóa đơn vừa được thu.
- **Hủy giao dịch thu nhầm (VOID):** không bao giờ xóa hay sửa số tiền đã thu; chỉ được hủy kèm **lý do bắt buộc**. Hệ thống trả lại số nợ, ghi nhật ký, và biên lai bị hủy chỉ còn bản in có dấu **ĐÃ HỦY**.

#### 3.3.12. Quỹ đóng góp tự nguyện (US-007, US-011)

- **Tạo đợt vận động:** tên đợt, quỹ (Vì người nghèo, Biển đảo, Từ thiện, Khuyến học, Người cao tuổi…), ngày bắt đầu/kết thúc.
- Đợt có trạng thái **Đang mở / Đã đóng**; có thể đóng sớm, đã đóng thì không mở lại và không nhận thêm tiền.
- **Ghi nhận đóng góp** của từng hộ theo đúng đợt và quỹ, có **biên nhận** riêng (mã `QY-...`).
- Hoàn toàn **tách biệt với phí bắt buộc**: khoản ủng hộ không bị cộng lẫn vào công nợ.
- Cũng áp dụng chống ghi trùng và hủy có lý do như thu phí.

#### 3.3.13. Theo dõi công nợ (US-012)

- Danh sách căn hộ theo kỳ với trạng thái **Chưa nộp / Nộp một phần / Đã nộp đủ**, tìm theo số phòng hoặc tên.
- Hiển thị **nợ kỳ hiện tại**, **nợ các kỳ trước** và **tổng nợ lũy kế** của mỗi căn.
- Số tổng và danh sách dùng chung bộ lọc nên luôn khớp nhau; hóa đơn đã hủy không bị cộng vào công nợ.

#### 3.3.14. Lịch sử đóng tiền (US-013)

- Xem toàn bộ lịch sử nộp tiền của một căn: phí bắt buộc và đóng góp tự nguyện theo thứ tự thời gian, kèm **người thu** và **phương thức thanh toán**.
- Giao dịch đã hủy và các phiên bản hóa đơn (v1, v2…) vẫn hiển thị để đối chiếu.

#### 3.3.15. Báo cáo tài chính Excel (US-014)

- Xuất file `.xlsx` (3 sheet) tổng hợp số tiền đã thu **theo từng loại phí** và **theo từng quỹ**.
- Hai chế độ báo cáo:
  - **Theo kỳ hóa đơn:** phải thu, đã thu, còn nợ của các hóa đơn thuộc kỳ.
  - **Thực thu trong tháng:** mọi khoản tiền thực nhận trong tháng (kể cả tiền trả nợ kỳ trước), ghi rõ kỳ hóa đơn và ngày thực thu.
- Ghi thời điểm xuất báo cáo, loại bỏ chứng từ đã hủy, chống lỗi chèn công thức (Formula Injection) trong Excel.
- Thời gian xuất đo thực tế: khoảng **37 ms**.

#### 3.3.16. Phân quyền chi tiết (US-018)

- Quản trị viên gán vai trò cho từng tài khoản (`ADMIN`, `BQT`, `ACCOUNTANT`, `TREASURER`) ngay trên dòng tài khoản, có bước xác nhận.
- Khi đổi vai trò, các phiên đăng nhập cũ của tài khoản đó bị thu hồi để quyền mới có hiệu lực ngay.
- Hệ thống chặn hạ quyền của Quản trị viên cuối cùng.

#### 3.3.17. Nhật ký kiểm toán (US-019)

- Ghi lại mọi thao tác thêm/sửa/xóa hồ sơ cư dân, đổi đơn giá, phát hành hóa đơn, thu tiền, hủy thu, đổi quyền.
- Mỗi bản ghi gồm: **người thực hiện, hành động, đối tượng, thời gian, lý do** và dữ liệu **trước → sau**.
- Nhật ký được ghi **trong cùng giao dịch** với thao tác nghiệp vụ: thao tác thành công thì chắc chắn có nhật ký; thao tác thất bại thì cả hai cùng hủy.
- Quản trị viên xem dưới dạng dòng thời gian thay đổi.

#### 3.3.18. Cổng Cư dân (Resident Portal)

Đây là phần giúp **cư dân theo dõi minh bạch các khoản phí và quỹ** — một trong hai mục tiêu chính của bài toán.

- **Căn hộ của tôi:** xem vị trí căn hộ trên sơ đồ tòa nhà, danh sách thành viên đang cư trú trong hộ và lịch sử cư trú. Số CCCD của các thành viên khác được che để bảo mật.
- **Hóa đơn & Quỹ:** xem hóa đơn phí từng kỳ (đã nộp, còn nợ), biên lai đã nhận, các đợt vận động và khoản đóng góp của hộ mình.
- **Tài khoản:** tự đổi mật khẩu.
- **Bảo vệ dữ liệu:**
  - Hệ thống xác định hộ của cư dân trực tiếp từ tài khoản đăng nhập, không tin tham số gửi từ trình duyệt → **không thể xem trộm dữ liệu hộ khác**.
  - Cư dân đã "Chuyển đi" bị chặn truy cập hóa đơn/biên lai.
  - Cư dân chỉ thấy thông tin công khai của đợt quỹ, không thấy ai trong tòa nhà đã đóng bao nhiêu.

---

### 3.4. Kiến trúc kỹ thuật

#### 3.4.1. Mô hình Client–Server

```text
┌───────────────────────────────┐
│  Trình duyệt (React + Vite)   │   Giao diện, điều hướng, gọi API
└──────────────┬────────────────┘
               │  HTTP + JSON (REST API /api), JWT Bearer token
               ▼
┌──────────────────────────────────────────────────────────┐
│  Server (Node.js + Express)                              │
│  Routes → Middlewares (xác thực, phân quyền, rate-limit) │
│        → Handlers → Services/Validators → Repositories   │
└──────────────┬───────────────────────────────────────────┘
               │  SQL tham số hóa, Transaction ACID
               ▼
┌───────────────────────────────┐
│  MySQL 8 (bluemoon_se09)      │   11 bảng dữ liệu
└───────────────────────────────┘
```

#### 3.4.2. Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Frontend | React 19, React Router 7, Vite 8 (Single Page Application) |
| Backend | Node.js, Express 5, REST API |
| Cơ sở dữ liệu | MySQL 8, thư viện `mysql2` (connection pool, transaction, khóa dòng `SELECT … FOR UPDATE`) |
| Bảo mật | JWT, bcrypt, rate-limit, thu hồi phiên bằng `token_version` |
| Xuất file | ExcelJS (`.xlsx`), CSS in ấn A4/A5 |
| Kiểm thử & CI | Node test runner, oxlint, GitHub Actions |
| Triển khai | Vercel (frontend) |

#### 3.4.3. Cơ sở dữ liệu (11 bảng)

| Nhóm | Bảng | Nội dung |
|---|---|---|
| Cư trú & tài khoản | `users` | Tài khoản và vai trò |
| | `apartments` | Căn hộ, số phòng, diện tích |
| | `households` | Hộ gia đình (mỗi căn một hộ) |
| | `residents` | Nhân khẩu, CCCD, quan hệ với chủ hộ |
| | `residency_events` | Lịch sử biến động cư trú |
| Tài chính & kiểm toán | `fee_rate_configs` | Lịch sử đơn giá phí theo ngày hiệu lực |
| | `apartment_bills` | Hóa đơn hằng tháng (snapshot, revision, trạng thái) |
| | `fee_payments` | Giao dịch thu phí, biên lai, trạng thái hủy |
| | `voluntary_campaigns` | Đợt vận động quỹ tự nguyện |
| | `voluntary_contributions` | Khoản đóng góp, biên nhận |
| | `audit_logs` | Nhật ký kiểm toán (trước/sau) |

Các khóa ngoại từ chứng từ tài chính dùng `ON DELETE RESTRICT` — **không thể xóa** căn hộ, hộ hay tài khoản đã có chứng từ, bảo đảm lịch sử tài chính không bao giờ bị mất.

#### 3.4.4. Mẫu thiết kế (Design Patterns)

- **Layered Architecture:** tách 5 tầng Routes – Middlewares – Handlers – Services – Repositories.
- **Repository Pattern:** gom toàn bộ truy vấn SQL vào tầng repository.
- **Singleton:** một connection pool MySQL dùng chung toàn ứng dụng.
- **Strategy Pattern:** tách quy tắc tính phí dịch vụ, phí quản lý và phân bổ thanh toán một phần; tách chiến lược xuất báo cáo.
- **Observer Pattern:** bus sự kiện miền cho các tác vụ phụ sau khi giao dịch hoàn tất.

---

### 3.5. Chất lượng và kiểm chứng

| Hạng mục | Kết quả |
|---|---|
| Kiểm thử đơn vị backend | 89/89 đạt |
| Kiểm thử tích hợp HTTP (end-to-end) | 14/14 đạt |
| Kiểm thử trên MySQL 8 thật | 29/29 đạt |
| Kiểm thử frontend + lint (oxlint) | 38/38 đạt, 0 lỗi / 0 cảnh báo |
| Kịch bản nghiệm thu chức năng | 47/47 ca trong phạm vi đạt (1 ca ngoài phạm vi v1.0) |
| Smoke-test trình duyệt (Chrome) | 6/6 kịch bản đạt, 0 lỗi console |
| Hiệu năng tra cứu (100 căn, 400 nhân khẩu, 1.000 khoản thu) | p95 ≈ 8 ms (yêu cầu < 2 giây) |
| Sao lưu / phục hồi 11 bảng | Thành công (≈ 0,4–0,6 giây) |
| In giấy báo / biên lai A4, A5 | Đúng 1 trang/chứng từ; lô 10 giấy báo đúng 10 trang |

---

### 3.6. Giá trị mang lại

| Vấn đề ban đầu | Giải pháp của BlueMoon SE09 |
|---|---|
| Nhầm diện tích, tính phí sai | Diện tích từng căn được kiểm tra; phí tính tự động theo công thức chuẩn |
| Hồ sơ phân tán, mất 1–2 ngày lập danh sách | Hồ sơ tập trung, tra cứu tức thì, xuất Excel theo trạng thái trong vài giây |
| Không có tài khoản riêng | Mỗi thành viên một tài khoản, 5 vai trò phân quyền rõ ràng |
| Khó theo dõi công nợ | Công nợ theo kỳ, nợ lũy kế, lọc theo trạng thái |
| Thu trùng, thu nhầm, sửa sổ không dấu vết | Chống ghi trùng, khóa dòng, hủy có lý do, nhật ký kiểm toán đầy đủ |
| Quỹ lẫn với phí bắt buộc | Quỹ tự nguyện tách biệt, biên nhận và báo cáo riêng |
| Cư dân không tự tra cứu được | Cổng Cư dân xem hóa đơn, biên lai, quỹ của hộ mình |
| Chứng từ cũ bị sai lệch | Hóa đơn snapshot bất biến; hủy/thay thế có revision |

---

### 3.7. Giới hạn của v1.0 và hướng phát triển

**Ngoài phạm vi v1.0:**

- Không tích hợp cổng thanh toán trực tuyến; "Chuyển khoản" là hình thức thủ quỹ ghi nhận sau khi đối chiếu tài khoản.
- Không chia phí theo số ngày ở; chỉ phát hành bảng thu cho kỳ hiện tại hoặc tương lai.
- Chưa có hoàn tiền tự động, khóa sổ kế toán và sao lưu tự động.

**Hướng phát triển v2.0:**

- **US-020:** Khai báo xe và tính phí gửi xe theo tháng (xe máy 70.000 đ, ô tô 1.200.000 đ).
- **US-021:** Nhập tiền điện, nước, Internet theo thông báo của nhà cung cấp.
- Tích hợp thanh toán trực tuyến (VietQR, ví điện tử), thông báo nhắc nợ qua email/SMS, ứng dụng di động cho cư dân.

---

## 4. Kết luận

BlueMoon SE09 giải quyết trọn vẹn bài toán đặt ra: thay thế sổ giấy và Excel rời rạc bằng một **ứng dụng web tập trung**, giúp Ban quản trị **quản lý chính xác** căn hộ, cư dân và dòng tiền, đồng thời giúp **cư dân theo dõi minh bạch** các khoản phí và quỹ của hộ mình. Với phân quyền theo vai trò, chứng từ bất biến, cơ chế chống thu trùng và nhật ký kiểm toán, hệ thống bảo đảm mọi con số trong tòa nhà đều **đúng, đủ và có thể kiểm tra lại**.
