# NEST-CHILL
Manage orders on Food Apps

## API đọc ảnh đơn bằng Vision AI

`POST /api/parse-order` là một Vercel Function đọc ảnh chụp màn hình đơn GrabFood, ShopeeFood, beFood, Xanh SM bằng Gemini Vision qua Google AI Studio và trả về JSON đúng cấu trúc dòng đơn mà `index.html` đang lưu.

### Cài đặt

1. Trong Vercel, vào Project Settings > Environment Variables và chỉ thêm API key của những tài khoản bạn đã xác nhận đang ở Free Tier: `GROQ_API_KEY`, `GEMINI_API_KEY`, hoặc cặp `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`.
2. Mặc định `AI_FREE_PROVIDERS` để trống nên toàn bộ provider bị khóa (fail-closed). Chỉ sau khi tự xác minh tài khoản ở Free Tier và không bật billing trả phí, mới đặt ví dụ `AI_FREE_PROVIDERS=groq,gemini`. Đặt `AI_PROVIDER_ORDER=groq,gemini,cloudflare` để ưu tiên Groq. Groq dùng model Vision `qwen/qwen3.8-27b`, tối đa 3 ảnh/request.
3. Cloudflare Llama 3.2 11B Vision cần chấp nhận Meta License lần đầu theo hướng dẫn model; endpoint hiện chỉ nhận một ảnh/request. Chỉ thêm Cloudflare nếu tài khoản đang ở Workers Free và bạn không bật Workers Paid.
4. Với Google Gemini, chỉ dùng project hiển thị Free Tier trong AI Studio và không liên kết Cloud Billing trả phí. Nếu project yêu cầu nâng cấp billing thì không nâng cấp; hãy bỏ `GEMINI_API_KEY` hoặc loại `gemini` khỏi allowlist.
5. `GEMINI_MODEL`, `GROQ_VISION_MODEL`, `CLOUDFLARE_VISION_MODEL` dùng để đổi model. `ALLOWED_ORIGINS` là tùy chọn. Deploy lại sau khi cập nhật biến môi trường.

Router chỉ gọi provider có API key và nằm trong `AI_FREE_PROVIDERS`. Nếu biến này trống hoặc thiếu, router không gọi bất kỳ provider nào và trả `503 no_free_provider_configured`. Khi provider trả lỗi quota/rate limit (HTTP 402/429 hoặc thông báo quota tương đương), provider đó bị bỏ qua trong request hiện tại để thử provider Free tiếp theo; không retry provider đã hết quota. Nếu tất cả provider đều hết quota, API trả HTTP 429 với mã `free_quota_exhausted` và dừng. API không tự bật billing, không tự nâng cấp gói và không gọi provider nằm ngoài allowlist.

**Giới hạn bảo đảm:** allowlist là khóa an toàn ở cấp ứng dụng, không phải API kiểm tra billing. Code không thể đọc hoặc khóa trạng thái thanh toán của tài khoản Groq/Google/Cloudflare. Muốn chắc chắn không phát sinh phí, phải giữ từng tài khoản ở Free Tier, không liên kết billing trả phí/nâng cấp plan và chỉ đưa các tài khoản đó vào `AI_FREE_PROVIDERS`.

### Nhập đơn từ ảnh

Trên giao diện quản lý đơn, bấm **Nhập ảnh đơn** cạnh nút **Đơn mới**, chọn tối đa 4 ảnh chụp của cùng một đơn (có thể dùng nhiều ảnh khi đơn bị cuộn dài), rồi kiểm tra thông tin và cảnh báo AI trước khi lưu. Ảnh sẽ được thu nhỏ và gửi tới `/api/parse-order`; cần cấu hình ít nhất một nhà cung cấp Vision AI và deploy API trên Vercel. Chỉ hỗ trợ ảnh trình duyệt đọc được; ảnh HEIC cần chuyển sang JPEG trước.

### Nhập menu từ ảnh

Trên trang **Menu**, bấm **Nhập ảnh menu** ở đầu mục Danh sách món (hoặc kéo thả / dán Ctrl+V ảnh vào trang), chọn tối đa 4 ảnh của cùng một menu. Ảnh được gửi tới `/api/parse-menu` (cùng `GEMINI_API_KEY` với `/api/parse-order`), AI đọc ra danh sách món rồi mở hộp thoại để bạn kiểm tra:

- Món chưa có trong menu được thêm mới với tên, nhóm, giá theo size mà AI đọc được. Bạn sửa trực tiếp từng ô hoặc bỏ chọn món không muốn thêm.
- Món đã có (khớp theo tên hoặc tên hiển thị, không phân biệt hoa thường và dấu) chỉ được cập nhật giá theo size; tên, nhóm và tên hiển thị giữ nguyên. Giá cũ vẫn được giữ cho các đơn đã ghi nhận.
- Nhóm tùy chọn đọc được như Topping có thể gộp vào mục Tùy chọn đi kèm.
- Giá ghi theo nghìn đồng ("45") được hiểu là 45.000đ và có cảnh báo; giá không đọc được để 0đ và có cảnh báo; menu không ghi size dùng size "Mặc định".

Menu vẫn lưu trên trình duyệt (`localStorage`) như khi sửa tay. Chụp rõ chữ giá; menu rất dài nên chia thành nhiều ảnh.

`POST /api/parse-menu` nhận `{ images: [dataUrl, ...], menu: [{n, label}], groups: [...] }` (hai trường sau tùy chọn) và trả `{ ok, confidence, items: [{g, n, p, match}], extraOptions, warnings }`; `match` là tên món đã có trong menu nếu trùng, rỗng nếu là món mới. Mã lỗi tương tự bảng bên dưới, thêm `422 not_a_menu` (ảnh không phải menu) và `502 output_truncated` (menu quá dài, hãy chia ảnh).

### Gọi API đọc đơn

```js
const res = await fetch('/api/parse-order', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    image: dataUrl,        // "data:image/jpeg;base64,..."  (hoặc images: [...] tối đa 4 ảnh của cùng một đơn)
    menu: MENU,            // tùy chọn: menu hiện tại của app, mặc định dùng menu trong code
    ice: ICE,              // tùy chọn
    sweet: SWEET,          // tùy chọn
    extraOptions: EXTRA_OPTIONS // tùy chọn
  })
});
const data = await res.json();
```

Thành công (HTTP 200):

```json
{
  "ok": true,
  "order": {
    "code": "GF-2363", "app": "GrabFood", "date": "2026-12-14", "time": "08:15",
    "total": 125000, "note": "Giao nhanh giúp mình", "confidence": "high"
  },
  "lines": [
    {
      "code": "GF-2363", "app": "GrabFood", "date": "2026-12-14", "time": "08:15",
      "group": "GU NGỌT NGÀO", "item": "Matcha Nước Yến", "size": "700 ml",
      "ice": "Ít đá", "sweet": "Ngọt ít", "qty": 2,
      "note": "Giao nhanh giúp mình", "options": { "Topping": "Trân châu" }, "unitPrice": 88000
    }
  ],
  "warnings": [
    { "index": 0, "field": "size", "message": "Món \"...\" chưa xác định được size." }
  ],
  "model": "gemini-2.5-flash",
  "usage": { "input_tokens": 1800, "output_tokens": 150 }
}
```

- `lines` có sẵn các trường của một dòng đơn trong app. Frontend chỉ cần thêm `id` (`newId()`), `createdAt`, `status: 'Mới'` rồi gọi `saveLine`.
- `warnings` liệt kê chỗ cần người kiểm tra (`index` là vị trí trong `lines`, `null` nếu là lỗi của cả đơn). Nên hiển thị cho người dùng xác nhận trước khi lưu.
- Món không có trong menu vẫn được trả về, với `group: ""` và `unitPrice: 0`.
- Thiếu ngày hoặc giờ trong ảnh thì dùng ngày giờ hiện tại theo múi giờ Việt Nam và có cảnh báo.

Lỗi trả về `{ "ok": false, "error": "<mã>", "message": "<nội dung tiếng Việt>" }`:

| HTTP | `error` | Ý nghĩa |
| --- | --- | --- |
| 400 | `invalid_body`, `missing_image`, `too_many_images` | Body sai |
| 403 | `origin_not_allowed` | Origin không nằm trong `ALLOWED_ORIGINS` |
| 405 | `method_not_allowed` | Chỉ nhận POST |
| 413 | `image_too_large` | Ảnh quá lớn |
| 415 | `unsupported_image` | Không phải JPEG, PNG, WebP, GIF (không hỗ trợ HEIC) |
| 422 | `not_an_order` | Ảnh không phải màn hình đơn hàng |
| 429 | `free_quota_exhausted` | Tất cả provider Free được phép đã hết quota; hệ thống dừng |\n| 502 / 503 / 504 | `vision_unavailable`, `upstream_timeout`, `no_free_provider_configured` | Provider lỗi, timeout hoặc chưa cấu hình provider Free |
| 500 | `server_not_configured` | Chưa cấu hình nhà cung cấp Vision AI |

### Lưu ý

- Vercel giới hạn body 4.5 MB. Trước khi gửi, nên thu nhỏ ảnh bằng canvas về cạnh dài khoảng 1600 px và xuất JPEG chất lượng 0.85. Cỡ này đủ để đọc chữ trên màn hình đơn.
- Bảo mật: endpoint này sử dụng quota API nên không nên để mở hoàn toàn. Đặt `ALLOWED_ORIGINS` là tên miền của app (origin phải khớp chính xác, ví dụ `https://nest-chill.vercel.app`) để chặn gọi từ trang web khác. Cách này không chặn được script tự gọi trực tiếp, vì vậy nên bật thêm Rate Limiting trong Vercel Firewall cho đường dẫn `/api/parse-order`, hoặc bật Deployment Protection nếu chỉ dùng nội bộ.
- Kết quả do AI đọc nên có thể sai ở ảnh mờ, bị che hoặc tiếng lóng. Luôn cho người dùng xem lại trước khi lưu.
