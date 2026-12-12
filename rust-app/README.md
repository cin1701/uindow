# NetPulse Win (Rust)

Ứng dụng đo tốc độ Internet theo thời gian thực cho Windows 10/11 viết bằng Rust:
- Chạy ẩn hoàn toàn dưới khay hệ thống (`winit` + `tray-icon`).
- Đọc lưu lượng mạng trực tiếp qua Win32 IP Helper API (`GetIfTable2`), không dùng `sysinfo`.
- Hỗ trợ đổi đơn vị (`B/s` ↔ `bps`), thống kê lưu lượng phiên và tự khởi động cùng Windows.

## Build thủ công trên Windows
```powershell
cargo build --release --target x86_64-pc-windows-msvc
```
