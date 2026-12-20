# OneUEH — Trung tâm điều hướng hệ sinh thái web UEH

Ứng dụng desktop Windows xây dựng bằng **C# (.NET 10 LTS) + WPF + `Microsoft.Web.WebView2`** (native chrome & tab strip) kết hợp **React 19 + TypeScript** (giao diện nội bộ nhúng qua `https://oneueh.local`), tập hợp toàn bộ hệ sinh thái trang web của Đại học Kinh tế TP. Hồ Chí Minh (UEH) vào một cửa sổ thống nhất.

## Nguyên tắc cốt lõi
- **Không can thiệp hệ thống gốc:** Chỉ đóng vai trò lớp vỏ điều hướng tập trung; không kết nối, chỉnh sửa hay giả lập cơ sở dữ liệu/API gốc của UEH.
- **Không lưu mật khẩu:** Toàn bộ đăng nhập SSO (UEH, Google `@st.ueh.edu.vn`, Microsoft Teams) diễn ra trực tiếp trong phiên WebView2 cục bộ (`%LOCALAPPDATA%\vn.edu.oneueh.desktop\webview2`), dùng chung cookie giữa các tab.
- **Local-first:** Cấu hình cá nhân lưu hoàn toàn trên máy tại `%APPDATA%\OneUEH\config.json` (ghi nguyên tử `.tmp` → rename, tự sao lưu `.bak` nếu tệp lỗi).
- **Thi trực tuyến an toàn (SEB):** Mục *Hướng dẫn thi trực tuyến* được gắn nhãn `Mở ngoài` và không nhúng vào trong ứng dụng.

## Ngôn ngữ thiết kế
- **Notion Design System (Option B):** Chuẩn hóa màu sắc, bo góc (`sm: 4px` cho input/badge, `md: 8px` cho button/card/modal/popover), elevation (`sm/md/lg`), focus ring `#097FE8` và typography `Inter` bundle offline theo [SKILL.md](notion-design-system/skills/notion-design-system/SKILL.md) và [design.md](notion-design-system/skills/notion-design-system/design.md).
- **Bảng màu chính:**
  - `Primary / Focus-Ring`: `#097FE8` (hover `#076BC4`)
  - `Surface / Container / Outline / On-Surface`: `#FFFFFF` / `#F4F4F4` / `#E0E0E0` / `#000000` (Dark Mode trung tính `#191919` / `#1F1F1F` / `#292929`)
  - `Semantic`: Error `#F64932`, Success `#1AAE39`, Warning `#FFB110`
  - `UEH Brand Accent` (giới hạn cho vạch active, icon pin, tiêu đề phân tầng và linh vật Zeen): `--ueh-orange` (`#F26F33`) / `--ueh-orange-text` (`#B5430F` trên nền sáng / `#F58B55` trên nền tối).

## Phiên bản phát hành đầu tiên (v1.0.0)
- **Tối giản màn hình cập nhật:** bỏ thanh tiến trình & chỉ số `1/2 → 2/2`, chỉ giữ trạng thái gọn nhẹ *“Đang tải… / Đang cài đặt…”*.
- **Tự mở lại & báo hoàn tất sau cập nhật:** nâng cấp `UpdateGateScreen` dạng bố cục 2 cột gọn sạch, tự khởi động lại OneUEH sau khi cài im lặng và hiện thông báo *“Đã cập nhật thành công lên OneUEH v1.3.9!”*.
- **Bản kiểm thử cập nhật bắt buộc trong app:** xác nhận luồng phát hiện `v1.3.7 → v1.3.8`, hiển thị `UpdateGateScreen`, tải và tự cài đặt trực tiếp trong OneUEH.
- **Cập nhật bắt buộc ngay trong app (`UpdateGateScreen`):** khi có bản mới từ Supabase / GitHub Releases, ứng dụng hiển thị màn hình cập nhật bắt buộc toàn màn hình (logo OneUEH, linh vật Zeen, tóm tắt nội dung, link GitHub kiểm chứng bên dưới). Bấm **Cập nhật ngay** để tải và tự cài trực tiếp trong app (giữ nguyên toàn bộ phiên đăng nhập & cấu hình).
- **Trang chủ “Bạn có biết?” liền khối:** gộp 4 hộp rời thành 1 khung duy nhất ngăn cách bằng đường viền mảnh gọn gàng hơn.
- **Giao diện header gọn hơn:** bỏ chip *“Cần đăng nhập”* trên thanh tiêu đề khi chưa login.
- **Dropdown tải xuống kiểu Chrome & Auto-Update:** popover tải nhanh 5 tệp gần nhất trên thanh tiêu đề, tự kiểm tra bản mới qua Supabase (`app_releases`) / GitHub Releases.
- **Danh bạ liên hệ phòng ban UEH (`Liên hệ phòng ban`):** tổng hợp 16 đơn vị, ban chức năng, trường thành viên & UEH Mekong từ trang công khai `ueh.edu.vn` / `isb.edu.vn` kèm tổng đài `(028) 7306 1976`, số máy nhánh (`ext`), email, địa chỉ và lãnh đạo/chuyên viên phụ trách đã công bố. Hỗ trợ tìm kiếm không dấu, lọc tab gạch chân và nhấn để sao chép nhanh — trình bày phân tầng chữ màu thương hiệu UEH, không lạm dụng chip box.
- **Quản lý tải xuống (`Tải xuống`):** nút tải trên thanh tiêu đề (chấm trạng thái khi đang tải/hoàn tất), trang lịch sử tải tệp (tên, dung lượng, nguồn, *Mở tệp*, *Mở thư mục*, *Xóa lịch sử*) và cài đặt tải cơ bản (chọn thư mục lưu, bật/tắt thông báo góc, tự mở thư mục khi xong).
- **Hướng dẫn thi trực tuyến (`thitructuyen.ueh.edu.vn`):** mở thẳng trong tab nội bộ OneUEH thay vì bật ra trình duyệt ngoài.
- **Trang chủ “Bạn có biết?” 1 màn hình cùng linh vật Zeen:** tích hợp linh vật củ cải chính thức UEH Green Campus (`public/zeen-mascot.png`, nền trong suốt) kèm bóng thoại *“Chào UEHers!”*, logo OneUEH đặt gọn cạnh tiêu đề, 4 hạng mục phân tầng bằng màu cam thương hiệu UEH (`#F26F33` / `#C94E16`, không chip/hộp icon lồng nhau) với 12 hàng thao tác bấm mở thẳng rõ ràng.
- **Sửa link Quiz UEH & minh bạch quyền riêng tư:** cập nhật **Quiz UEH** về đúng `https://youthquiz.ueh.edu.vn/` (gộp bỏ mục trùng `youth-quiz`, còn 36 cổng) và bổ sung mục *Mục đích & Thu thập dữ liệu* rõ ràng ngay dưới phiên bản trong *Cài đặt*.
- **Giao diện nội bộ tối giản & ít hộp/chip hơn:** gom *Cài đặt* (6 hộp → 2 nhóm kẻ mảnh + chân trang chữ gọn), *Đăng nhập UEH* (3 thẻ màu + ô kiểm chứng → 2 nhóm danh sách kẻ mảnh), *Cá nhân hóa* (bỏ hộp lồng nhau, tab gạch chân, bỏ chip màu) và *Tab mới*; rút ngắn toàn bộ ghi chú chức năng còn 1 dòng súc tích.
- **Lưu đăng nhập & tự điền mật khẩu bền vững qua các bản cập nhật:** bật tự động lưu mật khẩu/autofill gốc của WebView2 (mã hóa Windows DPAPI trong `%LOCALAPPDATA%\vn.edu.oneueh.desktop\webview2`), dùng User-Agent WebView2 gốc thay vì UA cũ (tăng độ tin cậy phiên Google OAuth/Microsoft Entra), bỏ giới hạn 14 ngày của nhãn trạng thái UI, và xả SQLite WAL êm ái trên mọi đường thoát (nút Đóng, System Tray, Alt+F4). Cookie và mật khẩu đã lưu giữ đến khi người dùng đăng xuất hoặc xóa dữ liệu ứng dụng (hết hạn phiên từ phía máy chủ UEH/Google/Microsoft vẫn cần xác nhận lại theo chính sách bảo mật gốc).
- **Tab trình duyệt tự do & thanh địa chỉ omnibox:** nút **`+`** mở ngay **Tab trình duyệt mới** (trang trống có ô tìm kiếm Google/URL + 6 lối tắt nhanh) và thanh địa chỉ trên header cho phép bấm vào gõ URL bất kỳ hoặc từ khóa tìm kiếm (chặn scheme nguy hiểm như `javascript:`, `file:`).
- **Khóa ứng dụng bằng mật khẩu (`App Lock`):** đặt/đổi/tắt trong *Cài đặt* (băm PBKDF2-HMAC-SHA256 120.000 vòng + muối ngẫu nhiên). Mở đúng 1 lần khi vào app; chỉ hỏi lại khi đóng hẳn ứng dụng và mở lại.
- **Trang chủ (`/`) tinh gọn 19 cổng thiết yếu:** chỉ hiện các công cụ thao tác hằng ngày (gồm cả **UEH Quiz** `quiz.ueh.edu.vn`); toàn bộ 37 cổng (kể cả **Youth Quiz UEH** `youthquiz.ueh.edu.vn`) vẫn có đủ trong *Ngăn danh mục*, `Ctrl+K` và khi gõ tìm kiếm trực tiếp trên Trang chủ.
- **Trung tâm Đăng nhập UEH (`LoginHub`) dùng chung phiên WebView2:**
  - Hỗ trợ 3 phương thức đăng nhập chính thức ngay trong app: **(1) Tài khoản UEH mặc định** (`loginst.ueh.edu.vn/signin`), **(2) UEH Single Sign-On / Google Workspace** (`loginst.ueh.edu.vn/signin-with-google`), và **(3) Microsoft Teams / 365** (`loginst.ueh.edu.vn/signin-with-microsoft` — giữ chung phiên UEH lẫn Microsoft Entra ID).
  - Mọi tab cổng UEH, Gmail và Microsoft Teams chia sẻ chung `data_directory` WebView2 cục bộ nên tự nhận diện đã đăng nhập.
  - Tự phát hiện trạng thái qua điều hướng và metadata cookie (`cookies_for_url` chỉ đọc cờ tồn tại/hết hạn, **tuyệt đối không lưu mật khẩu, OTP hay giá trị cookie/token thô**). Kèm nút **Đăng xuất & Xóa toàn bộ phiên** an toàn cho máy phòng lab.
- **Thiết kế tối giản chuẩn Notion × nhấn thương hiệu UEH (`Option B`):**
  - Bề mặt phẳng trung tính (`#FFFFFF` / `#F4F4F4` / `#E0E0E0` Light, `#191919` / `#1F1F1F` / `#292929` Dark), bo góc nhất quán `4px` (input/badge) & `8px` (button/card/modal/dropdown/popup), bóng đổ chuẩn `elevation.sm/md/lg`, focus ring `#097FE8` trên mọi phần tử tương tác.
  - **Thanh điều hướng trái 2 chế độ — mặc định luôn bung ra `216px` (không tự ẩn):** đặt **logo OneUEH cỡ lớn (`42×42px`)** ngay đầu thanh trái kèm tên đầy đủ từng trang ngay từ lúc mở app lẫn khi duyệt web; chỉ thu gọn về **`74px` (`62px` compact) có nhãn ngắn dưới từng icon minh họa** khi sinh viên tự bấm `<|` hoặc nhấn `Alt+S` (tự ghi nhớ lựa chọn). Phân 3 tầng rõ rệt (*Điều hướng chính → Đã ghim → Tiện ích*).
  - **Thanh điều hướng web trên (`40px`) căn thẳng với nội dung:** tách hẳn khỏi cột trái (`x = 216px`), có cụm nút `← → ↻` dạng pill gọn, dải tab bo góc sạch và lề trái thoáng (không thục sát mép cửa sổ).
  - **Bộ icon minh họa SVG duotone & tối giản không lạm dụng chip box:** thay toàn bộ icon nét mảnh bằng 46 biểu tượng vector phẳng duotone theo bảng màu UEH, nhãn phụ dạng `● dot + chữ` (bỏ hộp pill dày), tab *Phạm vi* gạch chân mảnh, nút `•••` không hộp nền, và chỉ hiển thị 1 logo OneUEH duy nhất (không lặp lại khi mở web).
  - **3 chế độ xem Trang chủ:** *Lưới thẻ (Grid)*, *Danh sách gọn (List)*, *Biểu tượng tối giản (Icons)* kèm sắp xếp *Thủ công / Tên A–Z / Gần đây / Hay dùng* và tùy chọn bật/tắt vạch màu `3px` cạnh trái thẻ.
- **Bố cục cửa sổ thông minh & Zen Mode:**
  - Thanh bên trái mở rộng `216px` (hoặc gọn `74px` / `62px` do người dùng chọn) + thanh tiêu đề/router web trên `40px`.
  - Trang `canvas` (*UEH Wayfinding 3D*): hỗ trợ **Chế độ tập trung / Zen Mode (`F11`)**.
  - Lưu riêng tỷ lệ thu phóng (`70%–150%`) và chế độ bố cục cho từng cổng.
- **Hệ sinh thái UEH đã kiểm tra live (12/2026):**
  - 7 nhóm hiển thị mặc định (Học tập & Đào tạo, Khảo thí & Chất lượng, Tài chính & Dịch vụ một cửa, Hỗ trợ & Đời sống SV, Thư viện & Nghiên cứu, Phong trào/Nghề nghiệp & Campus, Tài khoản & Liên lạc).
  - Ghim sẵn 7 cổng cốt lõi: **Student Portal, LMS, DRS, DSA, UEH Youth, Gmail `@st.ueh.edu.vn`, Microsoft Teams**.
  - 4 nhóm ẩn mặc định (bật lại trong *Cá nhân hóa*): *Sau đại học*, *Tuyển sinh & Nhập học*, *Trường thành viên & Phân hiệu* (COB, CELG, CTD, UEH-ISB, UEH Mekong), *Cựu sinh viên*.
- **Cá nhân hóa đầy đủ:** Ghim/bỏ ghim, kéo-thả sắp xếp thanh bên & danh mục, ẩn/hiện trang/nhóm, thêm/sửa/xóa liên kết riêng, Xuất/Nhập JSON, Khôi phục mặc định, Xóa phiên đăng nhập & Cache WebView2.
- **Hiệu năng & Tiện ích:** LRU pool giới hạn số tab WebView2 sống đồng thời (mặc định 6), popup OAuth Google/Microsoft/cổng thanh toán dùng chung phiên đăng nhập, thông báo tải tệp kèm nút *Mở thư mục*, System Tray & khóa single-instance.

## Phím tắt nhanh
| Phím tắt | Chức năng |
| --- | --- |
| `Ctrl+K` | Mở Command Palette tìm nhanh mọi cổng |
| `Ctrl+T` | Quay về Trang chủ danh mục |
| `Ctrl+W` | Đóng tab đang xem |
| `Ctrl+,` | Mở Cài đặt |
| `Alt+S` | Ẩn / hiện thanh bên trái |
| `Alt+T` | Thu gọn / mở thanh trên |
| `F5` / `Ctrl+R` | Tải lại tab hiện tại |
| `F11` | Bật / tắt Chế độ tập trung (Zen Mode) |

## Lộ trình Phase 2 (Supabase — chưa kích hoạt ở v1.0)
Kiến trúc đã chừa sẵn `AppModule` union (`external-web` | `internal-app`), feature flags (`communityEnabled`, `messagingEnabled`, `cloudSyncEnabled` luôn `false` ở MVP) và provider stubs (`src/lib/futureProviders.ts`) để sau này tích hợp Supabase độc lập hoàn toàn với DB UEH:
- Tài khoản OneUEH (`@st.ueh.edu.vn`)
- Cộng đồng / Diễn đàn sinh viên
- Nhắn tin & nhóm học tập Realtime
- Đồng bộ cấu hình đa thiết bị (tùy chọn, ưu tiên offline)
- Thông báo native Windows

## Kiến trúc & phát triển (.NET 10 WPF + WebView2 Hybrid)
- `OneUEH.Core/` — Class library `net10.0` (không phụ thuộc WPF): `ConfigStore` (tương thích 1:1 `%APPDATA%\OneUEH\config.json` & `window_state.json`), `AppLockService` (PBKDF2-HMAC-SHA256 120.000 vòng), `UrlGuard`, `UpdateService`.
- `OneUEH.App/` — Ứng dụng WPF `net10.0-windows`: thanh điều hướng trái, thanh tab trên cùng hỗ trợ kéo-thả URL OLE trực tiếp & đổi thứ tự tab, popup gốc (`Downloads`, `AdGuard`, `Thu phóng`), System Tray, single-instance, `TabManager` (LRU pool, AdGuard MV3, `PopupWindow` giữ `window.opener`), `HostBridge` (chỉ mở IPC cho origin `https://oneueh.local`).
- `OneUEH.Tests/` — Bộ unit test xUnit cho `OneUEH.Core`.
- `src/` — Giao diện React 19 (Notion Design System Option B) chạy ở chế độ `?embedded=1` bên trong WebView2 nội bộ.

```powershell
# Cài dependencies frontend
npm install

# Kiểm tra TypeScript, unit test frontend & C# (.NET 10)
npm run typecheck
npm test
npm run desktop:test

# Build bản Release & chạy ứng dụng
npm run desktop:build
npm run desktop:run

# Publish bản portable win-x64
npm run desktop:publish
# Output: publish/win-x64/OneUEH.exe
```

> **Lưu ý SmartScreen:** Bản MVP nội bộ chưa ký chứng chỉ số (EV Code Signing), vì vậy Windows Defender SmartScreen có thể hiện cảnh báo *More info → Run anyway* khi cài lần đầu. Vui lòng đối chiếu mã checksum SHA-256 đi kèm bản phát hành.
