# Hướng dẫn Build File APK TiviLink trên GitHub

Dự án đã được cấu hình sẵn **Capacitor Android**, plugin kết nối ADB nội bộ (`android-src/AdbBridgePlugin.java` sử dụng thư viện `dev.mobile:dadb:1.2.10`) và **GitHub Actions Workflow** (`.github/workflows/build-apk.yml`).

## Các bước tạo file `.apk` tự động trên GitHub

1. **Đưa mã nguồn lên GitHub**
   - Tạo một repository mới trên GitHub (ví dụ `tivilink-android`).
   - Tải toàn bộ mã nguồn dự án này lên nhánh `main` (hoặc `master`).

2. **Chờ GitHub Actions tự động đóng gói APK**
   - Mở tab **Actions** trên repository GitHub của bạn.
   - Chọn workflow **Build TiviLink Android APK** (nếu chưa chạy, bấm nút **Run workflow**).
   - Quá trình build tự động chạy trong khoảng 3–5 phút: biên dịch giao diện web, tạo dự án Android, gắn plugin kết nối ADB Wi-Fi và chạy `./gradlew assembleDebug`.

3. **Tải về và cài đặt file APK lên điện thoại Android**
   - Khi workflow hoàn tất (dấu tích xanh), cuộn xuống mục **Artifacts** ở cuối trang chạy workflow.
   - Bấm tải **TiviLink-Android-APK** (giải nén sẽ được file `app-debug.apk`).
   - Cài đặt `app-debug.apk` lên điện thoại đang dùng chung Wi-Fi với Tivi ở nhà.

## Lưu ý khi sử dụng bản APK trên điện thoại
- Điện thoại cài APK và Tivi phải kết nối **cùng một mạng Wi-Fi**.
- Trên Tivi, bật **Tùy chọn nhà phát triển > Gỡ lỗi USB / Gỡ lỗi qua mạng**.
- Lần đầu kết nối tới IP của Tivi, nhìn lên màn hình Tivi và bấm **Luôn cho phép từ thiết bị này**.
- Để điều khiển giọng nói hoạt động khi dùng bản APK, điện thoại cần kết nối mạng để gọi bộ phân tích giọng nói thông minh (hoặc tự động chuyển sang bộ hiểu lệnh tiếng Việt ngoại tuyến cho các lệnh cơ bản).
