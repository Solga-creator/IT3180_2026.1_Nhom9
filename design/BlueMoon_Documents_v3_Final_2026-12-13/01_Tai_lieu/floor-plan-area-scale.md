# Mặt bằng căn hộ phải đúng mét vuông

## Context

Sơ đồ một tầng vẽ các căn hai bên hành lang. Trước đây mỗi hàng được kéo đủ chiều ngang tấm sàn, rồi chia bề ngang theo mét vuông **trong hàng đó**.

## Problem

Căn đứng một mình ở hàng dưới nhận cả chiều ngang tấm sàn. Trên tầng 2, căn 203 (55 m²) vì thế rộng hơn căn 202 (64 m²). Diện tích vẽ không còn tỉ lệ với diện tích khai báo.

## Solution

Cả tầng dùng một tỉ lệ px/m². Mọi căn cùng một chiều cao dải phòng, bề ngang tỉ lệ với m², nên diện tích hình chữ nhật tỉ lệ với diện tích thật. Hàng có tổng mét vuông nhỏ hơn không bị kéo giãn. Phần sàn thừa để trống.

Trường hợp không có mét vuông hợp lệ thì chia đều, vì lúc đó không có số để bám.
