# Hướng dẫn sử dụng BlueMoon SE09

Tài liệu này hướng dẫn cách thao tác trên ứng dụng web quản lý chung cư BlueMoon SE09. Nếu bạn chưa cài chạy dự án trên máy, xem trước file [huong-dan-cai-dat.md](./huong-dan-cai-dat.md).

## Đăng nhập và phân quyền

Mở trình duyệt vào `http://localhost:5174`. Chưa đăng nhập thì web sẽ tự đẩy về trang đăng nhập. Nếu bạn giữ nguyên file cấu hình mẫu lúc cài đặt, đăng nhập quản trị bằng tài khoản `admin` / `admin123`.

Web có năm vai trò tài khoản, thanh menu phía trên sẽ tự ẩn/hiện tùy theo quyền của bạn:

- Tài khoản Quản trị (`ADMIN`) dùng được hết các chức năng quản lý chung cư, phân quyền 5 vai trò, xem nhật ký kiểm toán (`/audit-logs`), cấp/đặt lại mật khẩu hoặc xóa tài khoản BQT.
- Tài khoản Thành viên BQT (`BQT`) quản lý căn hộ, hộ và nhân khẩu, xuất Excel, tạo/đóng đợt đóng góp tự nguyện, ghi nhận đóng góp quỹ, duyệt/cấp tài khoản cho cư dân và tự sửa hồ sơ cá nhân.
- Tài khoản Kế toán (`ACCOUNTANT`) cấu hình đơn giá phí dịch vụ/quản lý (`/fees-campaigns`), tạo/đóng đợt quỹ, xem trước và phát hành/hủy-thay bảng thu định kỳ (`/billing`), theo dõi công nợ và xuất báo cáo thu phí Excel (`/reports`).
- Tài khoản Thủ quỹ (`TREASURER`) ghi nhận/hủy (`VOID`) khoản thu phí bắt buộc và đóng góp quỹ tự nguyện (`/payments`), in biên lai và tra cứu lịch sử thu.
- Tài khoản Cư dân (`RESIDENT`) xem thông tin căn hộ của mình trên mô hình tòa nhà (`/`), thành viên cùng hộ, lịch sử cư trú, hóa đơn & đợt quỹ của riêng hộ mình (`/my-bills`), kèm trang đổi mật khẩu (`/profile`).

> **Bảo mật đăng nhập:** Nếu nhập sai mật khẩu 5 lần liên tiếp, tài khoản sẽ tự động tạm khóa 5 phút để chống dò mật khẩu. Khi bấm **Đặt lại MK** cho tài khoản thuộc quyền quản lý, hệ thống mở khóa và hiển thị mật khẩu tạm vừa sinh. Người dùng đăng nhập bằng mật khẩu này rồi đổi sang mật khẩu mới.

## 1. Lưu, xem và sửa nhanh danh mục căn hộ (`/apartments`)

Sau khi đăng nhập bằng tài khoản nhân sự, trang mặc định `/` là **Tổng quan vận hành** (`OverviewPage`). Để quản lý căn hộ, chọn mục **Căn hộ** (`/apartments`) trên thanh điều hướng (dành cho `ADMIN` và `BQT` chỉnh sửa; `ACCOUNTANT`/`TREASURER` chỉ xem). Bạn nên nhập căn hộ trước, vì bước thêm chủ hộ và nhân khẩu sau đó sẽ lấy danh sách từ đây.

1. Bấm **Thêm căn hộ**, nhập **Số phòng** (ví dụ `050`, `101`, `12A04`) và **Diện tích (m²)** (bắt buộc lớn hơn 0).
2. Bấm **Lưu** — modal sẽ tự đóng và căn hộ mới hiển thị ngay trên cả chế độ **Mặt cắt tòa nhà (`BuildingVisualizer`)** (tỷ lệ theo diện tích thực tế) lẫn chế độ **Danh sách**.

Căn hộ vừa tạo sẽ hiện ngay trong bảng **Danh mục căn hộ** bên dưới. Số phòng không được trùng nhau; nếu nhập lại số phòng đã có, web sẽ báo lỗi và không ghi đè. Khi cần chỉnh lại số phòng hoặc diện tích nhập nhầm, bấm nút **Sửa** ngay trên dòng căn hộ đó, chỉnh trực tiếp rồi bấm **Lưu**. Nếu tạo nhầm một căn hộ trống (chưa có nhân khẩu), bấm nút **Xóa** rồi bấm **Xác nhận** để xóa bỏ (hệ thống tự chặn xóa nếu căn hộ đang có nhân khẩu).

## 2. Quản lý hộ và nhân khẩu

Chọn mục **Hộ và nhân khẩu** trên thanh menu. Màn hình này gom gọn các thao tác: thêm nhân khẩu, sửa nhanh tại chỗ, đổi chủ hộ 1-click, xuất Excel, tra cứu và cập nhật tình trạng cư trú.

### Thêm chủ hộ và thành viên

1. Chọn căn hộ ở danh sách thả xuống.
2. Nhập **Họ và tên** (tối thiểu 2 ký tự), chọn **Ngày sinh** (không được chọn ngày trong tương lai), nhập **Số CCCD/CMND** (9 hoặc 12 chữ số, tùy chọn đối với trẻ em) và chọn **Quan hệ với chủ hộ** (`Chủ hộ`, `Vợ/chồng`, `Con`, `Cha/mẹ`, `Anh/chị/em`, `Khác`).
3. Bấm **Thêm nhân khẩu**.

Cần chú ý thứ tự nhập: mỗi căn hộ phải có **Chủ hộ** trước rồi mới thêm được các thành viên khác, và một căn hộ chỉ có duy nhất một chủ hộ. Sau khi bạn thêm xong chủ hộ, ô quan hệ sẽ tự chuyển sang `Con` để tiện nhập tiếp các thành viên còn lại.

### Sửa nhanh, Xóa nhân khẩu nhập nhầm và Đổi chủ hộ 1-click

- **Sửa nhanh tại chỗ:** Nếu nhập nhầm họ tên, ngày sinh, số CCCD hoặc quan hệ, bấm nút **Sửa** ngay trên dòng của nhân khẩu đó trong bảng, chỉnh trực tiếp trên dòng rồi bấm **Lưu**.
- **Đổi chủ hộ 1-click:** Khi chủ hộ cũ chuyển đi hoặc muốn chuyển quyền chủ hộ cho thành viên khác trong cùng căn hộ, chỉ cần bấm nút **Đặt chủ hộ** ngay trên dòng của thành viên mới. Hệ thống sẽ tự động chuyển người đó thành `Chủ hộ` và cập nhật chủ hộ cũ thành thành viên trong cùng một giao dịch.
- **Xóa nhân khẩu nhập thừa:** Bấm nút **Xóa** rồi bấm **Xác nhận** ngay trên dòng nhân khẩu. Nếu người đó là `Chủ hộ` và trong hộ vẫn còn các thành viên khác, hệ thống sẽ nhắc bạn bấm **Đặt chủ hộ** cho thành viên khác trước khi xóa chủ hộ cũ.

### Tra cứu theo số phòng hoặc họ tên

Ở phần **Tra cứu hộ và nhân khẩu**, gõ số phòng (như `050`) hoặc một phần họ tên rồi bấm **Tìm**. Bảng bên dưới sẽ chỉ hiện các dòng khớp điều kiện. Muốn quay lại danh sách đầy đủ, bấm **Xóa tìm kiếm**.

### Cập nhật tình trạng cư trú và xem lịch sử

Mặc định nhân khẩu mới thêm có trạng thái là `Thường trú`. Khi cần ghi nhận thay đổi:

1. Ở dòng của nhân khẩu đó trong bảng, bấm **Cập nhật trạng thái**.
2. Kéo xuống form **Cập nhật cư trú** vừa hiện ra ở cuối trang.
3. Chọn trạng thái mới (`Thường trú`, `Tạm trú`, `Tạm vắng`, `Chuyển đến`, hoặc `Chuyển đi`), nhập **Ngày bắt đầu** và **Ngày kết thúc** (ngày kết thúc không được trước ngày bắt đầu).
4. Bấm **Xác nhận**.

Mỗi lần cập nhật đều được ghi lại. Bạn có thể bấm vào dòng `X lần` ở cột **Lịch sử** để mở xem nhân khẩu đó từng chuyển qua những trạng thái nào và trong khoảng thời gian nào.

### Xuất danh sách nhân khẩu ra Excel

Ở khối **Xuất danh sách nhân khẩu**, chọn trạng thái cư trú muốn lấy rồi bấm **Xuất Excel**. Trình duyệt sẽ tải về file `.xlsx` có tên `danh-sach-nhan-khau.xlsx`.

Vài điểm cần biết khi xuất file:

- File chỉ lấy những người đang có trạng thái hiệu lực hiện tại theo ngày Việt Nam trùng với lựa chọn (mỗi người một dòng, không lặp lại các trạng thái cũ trong lịch sử).
- Danh sách xuất **tôn trọng bộ lọc tìm kiếm (`search`) và căn hộ (`apartmentId`) đang áp dụng** trên màn hình để dữ liệu xuất khớp đúng những gì bạn đang xem.
- Số phòng có số 0 ở đầu (ví dụ `050`) được giữ nguyên dạng chữ, ngày sinh định dạng `dd/mm/yyyy`, và các ô chuỗi được bảo vệ chống Formula Injection.
- Nếu không có nhân khẩu nào khớp điều kiện, web sẽ báo lỗi JSON rõ ràng thay vì tải về một file trắng.

## 3. Cư dân tự đăng ký và BQT duyệt tài khoản cư dân

Để giảm thao tác nhập liệu thủ công cho Ban quản trị, hệ thống hỗ trợ quy trình rút gọn:

1. **Cư dân tự đăng ký tại trang Đăng nhập:** Bấm nút **Cư dân đăng ký**, nhập **Số phòng**, **Họ và tên** và **Ngày sinh** đúng với hồ sơ nhân khẩu đã khai báo, tự chọn **Tên đăng nhập** và **Mật khẩu** rồi bấm **Gửi yêu cầu duyệt**.
2. **BQT duyệt 1-click:** Vào mục **Cấp tài khoản cư dân**, các yêu cầu mới sẽ nằm ở bảng **Yêu cầu cư dân tự đăng ký chờ duyệt** ngay đầu trang. BQT chỉ cần bấm **Duyệt** (hoặc **Từ chối**) bằng 1 cú nhấp chuột. Sau khi được duyệt, cư dân đăng nhập bằng mật khẩu đã tự chọn.
3. **Chủ động cấp nhanh hoặc Đặt lại mật khẩu:** BQT vẫn có thể mở mục *BQT chủ động cấp nhanh tài khoản cư dân* để tạo trực tiếp, hoặc bấm **Đặt lại MK** ở bảng tài khoản đang hoạt động khi cư dân quên mật khẩu. Chuyển mật khẩu tạm hiển thị trong thông báo cho đúng cư dân. Các phiên cũ bị thu hồi và cư dân phải đổi mật khẩu ở lần đăng nhập kế tiếp.

## 4. Cấp tài khoản cho thành viên BQT (chỉ Quản trị viên)

Đăng nhập bằng tài khoản `ADMIN` và vào mục **Cấp tài khoản**:

1. Nhập **Tên đăng nhập**, **Họ tên** và **Mật khẩu khởi tạo** (tối thiểu 6 ký tự).
2. Bấm **Cấp**. Tài khoản mới tạo sẽ có vai trò là Thành viên BQT.

Bảng **Tài khoản đã cấp** bên dưới cho phép bấm **Đặt lại MK** (mở khóa đăng nhập và hiển thị mật khẩu tạm mới) hoặc xóa các tài khoản khác (bấm **Xóa** rồi **Xác nhận**). Bạn không thể tự xóa tài khoản mình đang dùng để đăng nhập.

## 5. Cập nhật hồ sơ, đổi mật khẩu và giao diện Sáng / Tối (`/profile`)

Với tài khoản nhân sự (`ADMIN`, `BQT`, `ACCOUNTANT`, `TREASURER`), vào mục **Hồ sơ cá nhân** (`/profile`) để sửa họ tên, số điện thoại và đổi mật khẩu (nhập đúng mật khẩu hiện tại, mật khẩu mới từ 6–72 ký tự và khác mật khẩu cũ). Nút chuyển **Sáng / Tối (Dark Mode)** trên thanh trên cùng tự lưu vào `localStorage`; khi in hoặc xuất PDF chứng từ, hệ thống tự chuyển về nền trắng chữ đen để bản in rõ nét.

Với tài khoản Cư dân (`RESIDENT`), thanh menu có 3 mục: **Căn hộ của tôi** (`/`), **Hoá đơn & Quỹ** (`/my-bills`), và **Tài khoản** (`/profile`). Khi đang dùng mật khẩu tạm (`mustChangePassword`), hệ thống khóa điều hướng về `/profile` cho đến khi đổi xong mật khẩu mới.

## 6. Đơn giá phí bắt buộc & Đợt đóng góp tự nguyện (`/fees-campaigns`)

- **Chốt đơn giá (`ADMIN`, `ACCOUNTANT`):** Nhập đơn giá Phí dịch vụ (`2.500–16.500 đ/m²`), Phí quản lý (`>= 7.000 đ/m²`), ngày hiệu lực và ghi chú. Đồng hồ ước tính phía trên mô phỏng trực tiếp theo giá trị đang gõ; thẻ *"Hiện hành"* luôn hiển thị đúng đơn giá có ngày hiệu lực `<= hôm nay`. Thay đổi đơn giá không làm thay đổi hóa đơn các kỳ đã phát hành.
- **Quản lý đợt quỹ tự nguyện (`ADMIN`, `BQT`, `ACCOUNTANT`):** Tạo đợt mới với mã quỹ, tên đợt và khoảng ngày mở/đóng; đóng đợt sớm một chiều (không mở lại, nhưng vẫn xem lịch sử và hủy đóng góp sai nếu cần).

## 7. Phát hành bảng thu, theo dõi công nợ & In giấy báo (`/billing`)

- **Xem trước & Phát hành (`ADMIN`, `ACCOUNTANT`):** Chọn kỳ `YYYY-MM` (kỳ hiện tại hoặc tương lai), bấm **Xem trước (Preview)** để kiểm tra danh sách căn đủ điều kiện, căn trống bị bỏ qua (`skipped`) và căn thiếu chủ hộ (`blocked`), sau đó bấm **Phát hành** (bảo vệ bởi `previewToken` ký HMAC).
- **Heatmap & Danh sách hóa đơn:** Nhấp vào từng ô căn hộ trên Heatmap hoặc mở **Danh sách hoá đơn** để xem chi tiết, lọc theo `UNPAID` / `PARTIAL` / `PAID` hoặc tìm theo phòng/chủ hộ. Hỗ trợ hủy/phát hành thay thế hóa đơn sai (khi chưa có khoản thu `VALID`) và in giấy báo phí đơn lẻ hoặc theo lô A4/A5.

## 8. Thu phí bắt buộc, Ghi đóng góp quỹ & Hủy giao dịch VOID (`/payments`)

- **Thu phí bắt buộc (`ADMIN`, `TREASURER`):** Chọn hóa đơn chưa nộp đủ, nhập số tiền nguyên đồng (hệ thống tự phân bổ **Phí dịch vụ trước → Phí quản lý sau**), chọn Tiền mặt hoặc Chuyển khoản rồi xác nhận. Yêu cầu thu gắn `idempotencyKey` (UUID v4) được lưu tạm để thử lại an toàn khi rớt mạng mà không thu trùng.
- **Hủy giao dịch (`VOID`):** Nếu thu nhầm, mở chi tiết hóa đơn/biên lai và bấm **Hủy giao dịch** kèm lý do bắt buộc; công nợ tự hoàn lại và biên lai giữ dấu `Đã hủy chứng từ`.
- **Ghi đóng góp quỹ (`ADMIN`, `BQT`, `TREASURER`):** Chọn căn hộ đang cư trú và đợt quỹ đang mở (`activeOnly=true`), nhập số tiền và in biên nhận mã `QY-...` (tách hoàn toàn khỏi công nợ phí bắt buộc).

## 9. Báo cáo tổng hợp, Xuất Excel 3 sheet & Nhật ký hệ thống (`/reports`, `/audit-logs`)

- **Báo cáo & Lịch sử (`/reports`):** Xem tổng hợp theo **Kỳ hóa đơn** (`period`) hoặc **Tháng thực thu** (`collection_month`), tra cứu lịch sử đóng tiền theo căn hộ và tải báo cáo Excel 3 sheet.
- **Nhật ký kiểm toán (`/audit-logs` — chỉ `ADMIN`):** Tra cứu toàn bộ thao tác thay đổi tài khoản, căn hộ, cư dân, đơn giá (kèm chênh lệch giá cũ → mới), phát hành hóa đơn, thu tiền và hủy chứng từ.
