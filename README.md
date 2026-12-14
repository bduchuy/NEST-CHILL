# NEST-CHILL
Manage orders on Food Apps

## API đọc ảnh đơn bằng Vision AI

`POST /api/parse-order` là một Vercel Function đọc ảnh chụp màn hình đơn GrabFood, ShopeeFood, beFood, Xanh SM bằng Gemini Vision qua Google AI Studio và trả về JSON đúng cấu trúc dòng đơn mà `index.html` đang lưu.

### Cài đặt

1. Tạo Gemini API key tại [Google AI Studio](https://aistudio.google.com/apikey).
2. Trong Vercel, vào Project Settings > Environment Variables, thêm `GEMINI_API_KEY` dạng Secret.
3. Tùy chọn: `GEMINI_MODEL` (mặc định `gemini-2.5-flash`; cần model hỗ trợ ảnh) và `ALLOWED_ORIGINS` (xem mục Bảo mật).
4. Deploy lại. Chạy thử cục bộ bằng `vercel dev` với file `.env.local` theo mẫu `.env.example`.

Quota miễn phí và model khả dụng phụ thuộc vào tài khoản, khu vực và chính sách hiện hành của Google AI Studio. Kiểm tra quota trước khi dùng thực tế.

### Nhập đơn từ ảnh

Trên giao diện quản lý đơn, bấm **Nhập ảnh đơn** cạnh nút **Đơn mới**, chọn tối đa 4 ảnh chụp của cùng một đơn (có thể dùng nhiều ảnh khi đơn bị cuộn dài), rồi kiểm tra thông tin và cảnh báo AI trước khi lưu. Ảnh sẽ được thu nhỏ và gửi tới `/api/parse-order`; cần cấu hình `GEMINI_API_KEY` và deploy API trên Vercel. Chỉ hỗ trợ ảnh trình duyệt đọc được; ảnh HEIC cần chuyển sang JPEG trước.

### Gọi API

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
| 429 / 502 / 504 | `rate_limited`, `upstream_error`, `upstream_timeout` | Lỗi từ Vision AI |
| 500 | `server_not_configured` | Thiếu `GEMINI_API_KEY` |

### Lưu ý

- Vercel giới hạn body 4.5 MB. Trước khi gửi, nên thu nhỏ ảnh bằng canvas về cạnh dài khoảng 1600 px và xuất JPEG chất lượng 0.85. Cỡ này đủ để đọc chữ trên màn hình đơn.
- Bảo mật: endpoint này sử dụng quota API nên không nên để mở hoàn toàn. Đặt `ALLOWED_ORIGINS` là tên miền của app (origin phải khớp chính xác, ví dụ `https://nest-chill.vercel.app`) để chặn gọi từ trang web khác. Cách này không chặn được script tự gọi trực tiếp, vì vậy nên bật thêm Rate Limiting trong Vercel Firewall cho đường dẫn `/api/parse-order`, hoặc bật Deployment Protection nếu chỉ dùng nội bộ.
- Kết quả do AI đọc nên có thể sai ở ảnh mờ, bị che hoặc tiếng lóng. Luôn cho người dùng xem lại trước khi lưu.
