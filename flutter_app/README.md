# AI Hub — Flutter Version

เวอร์ชัน Flutter แบบ Native WebView สำหรับเปิดผู้ให้บริการ AI ทั้งหมด (**165+ บริการ** จาก `SilentCoderHere/aihub-config-data`) **ภายในตัวแอปได้โดยตรง** โดยไม่ติดข้อจำกัด `X-Frame-Options` / `CSP` เหมือน iframe บนเว็บเบราว์เซอร์

## ความสามารถ
- ดึงรายชื่อ AI ทั้งหมด **165+ บริการ** สดจาก API และบันทึกออฟไลน์ไว้ในเครื่อง
- เปิด AI หลายตัวพร้อมกันแบบ **Multi-tab Native WebView** สลับแท็บได้โดยไม่รีโหลดหน้า
- รองรับ **อัปโหลดไฟล์** (`file_picker`), **ดาวน์โหลดไฟล์** (`url_launcher`), **กล้อง**, **ไมค์** (`permission_handler`), และ **เล่นเสียง/วิดีโออัตโนมัติ**
- กรองหมวดหมู่, ฟรีเท่านั้น, ไม่ต้องล็อกอิน, เน้นความเป็นส่วนตัว, รายการโปรด, เพิ่มลิงก์เอง, และสลับภาษา **ไทย / EN**

## วิธีรันในเครื่อง (มี Flutter ติดตั้งแล้ว)

### บน Linux / Kali Linux (Desktop)
ติดตั้ง WebKitGTK 4.1 สำหรับหน้าต่าง WebView ในแอปก่อน:

```bash
sudo apt update
sudo apt install -y libwebkit2gtk-4.1-dev

cd flutter_app
flutter pub get
flutter run -d linux
```

> บน Linux/Windows แอปจะใช้ `desktop_webview_window` เปิดหน้าต่าง Native WebKitGTK / WebView2 โดยไม่ติดข้อจำกัด iframe (`X-Frame-Options` / `CSP`)

### บน Android / iOS

```bash
cd flutter_app

# สร้างโฟลเดอร์ platform (ถ้ายังไม่มี)
flutter create --platforms=android,ios .

# ดาวน์โหลดแพ็กเกจ
flutter pub get

# รันบนมือถือจริง หรือ Emulator
flutter run
```

## การตั้งค่าสิทธิ์ (Permissions)

### 1. Android (`android/app/src/main/AndroidManifest.xml`)
เพิ่มก่อนแท็ก `<application ...>`:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
<uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />
<uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />
```

### 2. iOS (`ios/Runner/Info.plist`)
เพิ่มภายในแท็ก `<dict> ... </dict>`:

```xml
<key>NSCameraUsageDescription</key>
<string>ใช้กล้องสำหรับบริการ AI ที่รองรับรูปภาพและวิดีโอ</string>
<key>NSMicrophoneUsageDescription</key>
<string>ใช้ไมโครโฟนสำหรับคุยด้วยเสียงกับ AI</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>ใช้เลือกรูปภาพและไฟล์เพื่ออัปโหลดไปยัง AI</string>
```

> หมายเหตุ: หากจะบิลด์ไฟล์ APK สำหรับติดตั้งเอง ใช้คำสั่ง `flutter build apk --release`
