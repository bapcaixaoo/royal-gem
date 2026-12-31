# HỘI NGỌC SONG ĐẤU — ROYAL GEM DUEL (`design.md`)

Tài liệu thiết kế toàn diện cho board game đối kháng 1v1 tối ưu điện thoại **Hội Ngọc Song Đấu (Royal Gem Duel)**, lấy cảm hứng từ *Splendor Duel* với **3 điều kiện thắng song song**, tối ưu triển khai trên **Render Free (`0.1 CPU / 512 MB RAM / 100 GB Bandwidth / Cold Start`)**, hướng tới trải nghiệm **60 FPS** trên Xiaomi (HyperOS / Chrome / Mi Browser), iOS (Safari / WebKit) và Desktop (`1366×768`, `16:9`).

---

## 0. Nguyên Tắc Tài Nguyên & Phạm Vi Bước 1

- **100% tài nguyên cục bộ:** Toàn bộ hình ảnh, icon, VFX sprite-sheet và âm thanh đều chọn chính xác từ `shared_assets/ASSET_CATALOG.md` (thực tế nằm tại `../../shared_assets/` tính từ thư mục repo `d:\GAME_STUDIO\games\royal-gem`).
- **0 nguồn ngoài:** Không dùng CDN, không tải font ngoài bắt buộc (dùng system font stack sắc nét trên Android/iOS/Desktop), không gọi API tài nguyên bên thứ ba.
- **0 `pixelfx_raw/`:** Chỉ sử dụng sprite-sheet PNG sẵn có trong `px_vfx1/sheets/` và `px_vfx2/effects/`, kết hợp tài nguyên 2D từ `kenney_2D_raw/` và audio từ `kenney_2D_raw/`, `kenney_raw/`, `SFX_raw/`.
- **0 emoji Unicode:** Toàn bộ chuỗi hiển thị UI, thẻ bài, nhật ký trận đấu, hướng dẫn và thông báo đều thay 100% bằng component `<GameIcon name="..." />` ánh xạ tới icon 2D WebP từ `kenney_2D_raw/`.
- **Tương thích âm thanh iOS Safari 100%:** Toàn bộ file `.ogg` gốc của Kenney và `.wav` gốc từ `SFX_raw/` được chuyển mã bắt buộc sang **`.mp3` (mono, 64–80 kbps)** trong bước `scripts/sync-assets.mjs` bằng `ffmpeg-static` (cài trong `scripts/package.json` tách rời khỏi Render build). Trong `client/public/assets/` không tồn tại bất kỳ file `.ogg` hay `.wav` nào.

---

## A. Bộ Luật Đầy Đủ & Không Kẽ Hở (*Hội Ngọc Song Đấu*)

### A.1. Ba Điều Kiện Thắng Ngay (Kiểm Tra Cuối Lượt)

Hệ thống kiểm tra cả 3 điều kiện thắng **vào cuối lượt**, ngay sau khi giải quyết xong toàn bộ hiệu ứng thẻ vừa mua và việc chọn Thẻ Hoàng Gia (nếu đạt mốc Vương Miện):

| Mã điều kiện | Tên hiển thị | Ngưỡng thắng | Quy tắc tính chính xác |
| :--- | :--- | :--- | :--- |
| `PRESTIGE` | Thắng Điểm Uy Tín | `totalPrestige >= 20` | Tổng `points` của tất cả Thẻ Phát Triển đã mua + tất cả Thẻ Hoàng Gia đã nhận. |
| `CROWNS` | Thắng Vương Miện | `totalCrowns >= 10` | Tổng `crowns` của tất cả Thẻ Phát Triển đã mua + tất cả Thẻ Hoàng Gia đã nhận. |
| `MONOCHROME` | Thắng Độc Tôn 1 Màu | `maxColorPrestige >= 10` | Giá trị lớn nhất trong 5 màu đá thường (`ruby`, `sapphire`, `emerald`, `diamond`, `onyx`) của tổng `points` các Thẻ Phát Triển thuộc màu đó. Thẻ Hoàng Gia và thẻ trung lập không có màu nên **không** cộng vào mốc này. Thẻ có hiệu ứng `copy_color` cộng vào đúng màu mà người mua đã chọn gắn khi mua. |

- **Thứ tự ưu tiên khi đạt đồng thời:** Nếu 1 nước đi khiến người chơi vừa đạt ít nhất 1 trong 3 điều kiện thắng vừa kích hoạt `extra_turn`, trận đấu **kết thúc ngay với chiến thắng** (không bắt đánh thêm lượt). Nếu đạt nhiều điều kiện cùng lúc, ghi nhận mảng `winReasons` để màn kết quả hiển thị đầy đủ (nhưng `winReason` chính ưu tiên `PRESTIGE` -> `CROWNS` -> `MONOCHROME`).

---

### A.2. Thành Phần Chuẩn & Khởi Tạo

#### 1. Bảng Rút Ngọc `5 × 5` (`25` ô) theo đường xoắn ốc từ tâm
- Hằng số tọa độ `(row, col)` theo đúng thứ tự xoắn ốc từ tâm `(2, 2)` ra rìa ngoài theo chiều kim đồng hồ:
  ```ts
  export const SPIRAL_ORDER: ReadonlyArray<readonly [number, number]> = [
    [2, 2], [2, 3], [3, 3], [3, 2], [3, 1],
    [2, 1], [1, 1], [1, 2], [1, 3], [1, 4],
    [2, 4], [3, 4], [4, 4], [4, 3], [4, 2],
    [4, 1], [4, 0], [3, 0], [2, 0], [1, 0],
    [0, 0], [0, 1], [0, 2], [0, 3], [0, 4],
  ];
  ```
- **Thành phần túi ngọc ban đầu (`25` viên):**
  - `5` màu đá thường × `4` viên = `20` viên:
    - `ruby` (Đỏ Ruby): `4`
    - `sapphire` (Xanh Dương Sapphire): `4`
    - `emerald` (Xanh Lá Emerald): `4`
    - `diamond` (Trắng Diamond): `4`
    - `onyx` (Đen Onyx): `4`
  - `pearl` (Ngọc Trai Hồng/Tím): `2` viên
  - `gold` (Vàng Đa Năng / Wild): `3` viên
- Khi khởi tạo ván, xáo đều túi `25` viên và đặt lần lượt vào `SPIRAL_ORDER[0..24]`. Khi thực hiện `Refill`, rút ngọc từ túi lấp đầy các **ô trống** theo thứ tự `SPIRAL_ORDER` từ tâm ra rìa (không làm xáo trộn các viên đang nằm trên bảng).

#### 2. Ba Cuộn Đặc Quyền & Cân Bằng Đi Sau
- Toàn bàn luôn có đúng **`3` Cuộn Đặc Quyền** (bất biến: `sharedPrivileges + p1.privileges + p2.privileges === 3`).
- Khi khởi tạo ván:
  - Kho chung: **`2`** cuộn
  - Người chơi 1 (P1 — đi trước): **`0`** cuộn
  - Người chơi 2 (P2 — đi sau): **`1`** cuộn

#### 3. Giới Hạn Tay Cuối Lượt
- Mỗi người chơi được giữ tối đa **`10` viên ngọc** (tính tổng cả `5` màu thường + `pearl` + `gold`).
- Nếu sau khi giải quyết hành động và hiệu ứng thẻ mà `totalGems > 10`, người chơi bắt buộc chuyển vào pha `RESOLVE_DISCARD_GEMS` để trả bớt ngọc về túi cho tới khi còn đúng `10` viên rồi mới được kết thúc lượt.

#### 4. Bộ Bài Phát Triển Đầy Đủ (`67` thẻ: `30` Cấp 1 · `24` Cấp 2 · `13` Cấp 3)
- Bày ngửa liên tục trên bàn: **`5` thẻ Cấp 1 · `4` thẻ Cấp 2 · `3` thẻ Cấp 3**.
- Ngay khi một thẻ ngửa bị mua hoặc giữ bài (`Reserve`), tự động lật bù thẻ trên cùng từ chồng bài cùng cấp nếu chồng còn bài.
- Ký hiệu màu trong bảng giá: `R` = Ruby, `S` = Sapphire, `E` = Emerald, `D` = Diamond, `O` = Onyx, `P` = Pearl.
- Quy tắc xoay vòng đối xứng 5 màu: với thứ tự vòng `C = [R, S, E, D, O]`, tại chỉ số `i` (`0..4`), `c0 = C[i]`, `c1 = C[(i+1)%5]`, `c2 = C[(i+2)%5]`, `c3 = C[(i+3)%5]`, `c4 = C[(i+4)%5]`.

##### 4.1. Cấp 1 — `30` thẻ (bày ngửa `5` thẻ)

**Nhóm đối xứng 5 màu (`5` khuôn mẫu × `5` màu = `25` thẻ):**

| Khuôn | Bonus | Điểm | Vương Miện | Hiệu ứng | Công thức giá (theo màu gốc `c0`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `A` | `+1 c0` | `0` | `0` | `take_matching_gem` | `3 × c2` |
| `B` | `+1 c0` | `0` | `1` | `none` | `2 × c1 + 2 × c3` |
| `C` | `+1 c0` | `1` | `0` | `none` | `1 × c1 + 1 × c2 + 1 × c3 + 1 × c4` |
| `D` | `+1 c0` | `1` | `0` | `gain_privilege` | `2 × c4 + 1 × c1 + 1 × P` |
| `E` | `+1 c0` | `1` | `0` | `none` | `2 × c2 + 1 × c0` |

Danh sách chi tiết `25` thẻ Cấp 1 theo 5 màu:

| ID | Màu Bonus | Điểm | VM | Hiệu ứng | Giá (`R / S / E / D / O / P`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `t1_r_a` | `ruby +1` | 0 | 0 | `take_matching_gem` | `0 / 0 / 3 / 0 / 0 / 0` |
| `t1_r_b` | `ruby +1` | 0 | 1 | `none` | `0 / 2 / 0 / 2 / 0 / 0` |
| `t1_r_c` | `ruby +1` | 1 | 0 | `none` | `0 / 1 / 1 / 1 / 1 / 0` |
| `t1_r_d` | `ruby +1` | 1 | 0 | `gain_privilege` | `0 / 1 / 0 / 0 / 2 / 1` |
| `t1_r_e` | `ruby +1` | 1 | 0 | `none` | `1 / 0 / 2 / 0 / 0 / 0` |
| `t1_s_a` | `sapphire +1` | 0 | 0 | `take_matching_gem` | `0 / 0 / 0 / 3 / 0 / 0` |
| `t1_s_b` | `sapphire +1` | 0 | 1 | `none` | `0 / 0 / 2 / 0 / 2 / 0` |
| `t1_s_c` | `sapphire +1` | 1 | 0 | `none` | `1 / 0 / 1 / 1 / 1 / 0` |
| `t1_s_d` | `sapphire +1` | 1 | 0 | `gain_privilege` | `2 / 0 / 1 / 0 / 0 / 1` |
| `t1_s_e` | `sapphire +1` | 1 | 0 | `none` | `0 / 1 / 0 / 2 / 0 / 0` |
| `t1_e_a` | `emerald +1` | 0 | 0 | `take_matching_gem` | `0 / 0 / 0 / 0 / 3 / 0` |
| `t1_e_b` | `emerald +1` | 0 | 1 | `none` | `2 / 0 / 0 / 2 / 0 / 0` |
| `t1_e_c` | `emerald +1` | 1 | 0 | `none` | `1 / 1 / 0 / 1 / 1 / 0` |
| `t1_e_d` | `emerald +1` | 1 | 0 | `gain_privilege` | `0 / 2 / 0 / 1 / 0 / 1` |
| `t1_e_e` | `emerald +1` | 1 | 0 | `none` | `0 / 0 / 1 / 0 / 2 / 0` |
| `t1_d_a` | `diamond +1` | 0 | 0 | `take_matching_gem` | `3 / 0 / 0 / 0 / 0 / 0` |
| `t1_d_b` | `diamond +1` | 0 | 1 | `none` | `0 / 2 / 0 / 0 / 2 / 0` |
| `t1_d_c` | `diamond +1` | 1 | 0 | `none` | `1 / 1 / 1 / 0 / 1 / 0` |
| `t1_d_d` | `diamond +1` | 1 | 0 | `gain_privilege` | `0 / 0 / 2 / 0 / 1 / 1` |
| `t1_d_e` | `diamond +1` | 1 | 0 | `none` | `2 / 0 / 0 / 1 / 0 / 0` |
| `t1_o_a` | `onyx +1` | 0 | 0 | `take_matching_gem` | `0 / 3 / 0 / 0 / 0 / 0` |
| `t1_o_b` | `onyx +1` | 0 | 1 | `none` | `2 / 0 / 2 / 0 / 0 / 0` |
| `t1_o_c` | `onyx +1` | 1 | 0 | `none` | `1 / 1 / 1 / 1 / 0 / 0` |
| `t1_o_d` | `onyx +1` | 1 | 0 | `gain_privilege` | `1 / 0 / 0 / 2 / 0 / 1` |
| `t1_o_e` | `onyx +1` | 1 | 0 | `none` | `0 / 2 / 0 / 0 / 1 / 0` |

**Nhóm đặc biệt Cấp 1 (`3` thẻ `copy_color` + `2` thẻ trung lập = `5` thẻ):**

| ID | Bonus | Điểm | VM | Hiệu ứng | Giá (`R / S / E / D / O / P`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `t1_wild_1` | `copy_color +1` | 0 | 1 | `copy_color` | `2 / 2 / 0 / 0 / 0 / 1` |
| `t1_wild_2` | `copy_color +1` | 1 | 0 | `copy_color` | `0 / 0 / 2 / 2 / 0 / 1` |
| `t1_wild_3` | `copy_color +1` | 0 | 0 | `copy_color` | `0 / 0 / 0 / 0 / 4 / 0` |
| `t1_neutral_1` | `none` | 1 | 1 | `extra_turn` | `2 / 0 / 0 / 2 / 0 / 1` |
| `t1_neutral_2` | `none` | 2 | 0 | `extra_turn` | `0 / 3 / 1 / 0 / 0 / 1` |

*Kiểm chứng Cấp 1:* `25 + 5 = 30` thẻ · Tổng Điểm mỗi màu = `3` · Tổng Vương Miện Cấp 1 = `5 + 1 + 1 = 7`.

---

##### 4.2. Cấp 2 — `24` thẻ (bày ngửa `4` thẻ)

**Nhóm đối xứng 5 màu (`4` khuôn mẫu × `5` màu = `20` thẻ):**

| Khuôn | Bonus | Điểm | Vương Miện | Hiệu ứng | Công thức giá (theo màu gốc `c0`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `A` | `+2 c0` | `1` | `0` | `none` | `4 × c1 + 2 × c2` |
| `B` | `+1 c0` | `2` | `0` | `steal_gem` | `3 × c2 + 2 × c3 + 1 × P` |
| `C` | `+1 c0` | `2` | `1` | `take_matching_gem` | `4 × c3 + 2 × c4 + 1 × P` |
| `D` | `+1 c0` | `2` | `1` | `gain_privilege` | `3 × c4 + 3 × c0 + 1 × c1` |

Danh sách chi tiết `20` thẻ Cấp 2 theo 5 màu:

| ID | Màu Bonus | Điểm | VM | Hiệu ứng | Giá (`R / S / E / D / O / P`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `t2_r_a` | `ruby +2` | 1 | 0 | `none` | `0 / 4 / 2 / 0 / 0 / 0` |
| `t2_r_b` | `ruby +1` | 2 | 0 | `steal_gem` | `0 / 0 / 3 / 2 / 0 / 1` |
| `t2_r_c` | `ruby +1` | 2 | 1 | `take_matching_gem` | `0 / 0 / 0 / 4 / 2 / 1` |
| `t2_r_d` | `ruby +1` | 2 | 1 | `gain_privilege` | `3 / 1 / 0 / 0 / 3 / 0` |
| `t2_s_a` | `sapphire +2` | 1 | 0 | `none` | `0 / 0 / 4 / 2 / 0 / 0` |
| `t2_s_b` | `sapphire +1` | 2 | 0 | `steal_gem` | `0 / 0 / 0 / 3 / 2 / 1` |
| `t2_s_c` | `sapphire +1` | 2 | 1 | `take_matching_gem` | `2 / 0 / 0 / 0 / 4 / 1` |
| `t2_s_d` | `sapphire +1` | 2 | 1 | `gain_privilege` | `3 / 3 / 1 / 0 / 0 / 0` |
| `t2_e_a` | `emerald +2` | 1 | 0 | `none` | `0 / 0 / 0 / 4 / 2 / 0` |
| `t2_e_b` | `emerald +1` | 2 | 0 | `steal_gem` | `2 / 0 / 0 / 0 / 3 / 1` |
| `t2_e_c` | `emerald +1` | 2 | 1 | `take_matching_gem` | `4 / 2 / 0 / 0 / 0 / 1` |
| `t2_e_d` | `emerald +1` | 2 | 1 | `gain_privilege` | `0 / 3 / 3 / 1 / 0 / 0` |
| `t2_d_a` | `diamond +2` | 1 | 0 | `none` | `2 / 0 / 0 / 0 / 4 / 0` |
| `t2_d_b` | `diamond +1` | 2 | 0 | `steal_gem` | `3 / 2 / 0 / 0 / 0 / 1` |
| `t2_d_c` | `diamond +1` | 2 | 1 | `take_matching_gem` | `0 / 4 / 2 / 0 / 0 / 1` |
| `t2_d_d` | `diamond +1` | 2 | 1 | `gain_privilege` | `0 / 0 / 3 / 3 / 1 / 0` |
| `t2_o_a` | `onyx +2` | 1 | 0 | `none` | `4 / 2 / 0 / 0 / 0 / 0` |
| `t2_o_b` | `onyx +1` | 2 | 0 | `steal_gem` | `0 / 3 / 2 / 0 / 0 / 1` |
| `t2_o_c` | `onyx +1` | 2 | 1 | `take_matching_gem` | `0 / 0 / 4 / 2 / 0 / 1` |
| `t2_o_d` | `onyx +1` | 2 | 1 | `gain_privilege` | `1 / 0 / 0 / 3 / 3 / 0` |

**Nhóm đặc biệt Cấp 2 (`4` thẻ `copy_color`):**

| ID | Bonus | Điểm | VM | Hiệu ứng | Giá (`R / S / E / D / O / P`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `t2_wild_1` | `copy_color +1` | 2 | 0 | `copy_color` | `3 / 0 / 3 / 0 / 0 / 1` |
| `t2_wild_2` | `copy_color +1` | 1 | 1 | `copy_color` | `0 / 3 / 0 / 2 / 0 / 1` |
| `t2_wild_3` | `copy_color +1` | 2 | 1 | `copy_color` | `0 / 0 / 4 / 0 / 2 / 1` |
| `t2_wild_4` | `copy_color +1` | 1 | 2 | `copy_color` | `2 / 0 / 0 / 2 / 2 / 1` |

*Kiểm chứng Cấp 2:* `20 + 4 = 24` thẻ · Tổng Điểm mỗi màu = `7` · Tổng Vương Miện Cấp 2 = `10 + 4 = 14`.

---

##### 4.3. Cấp 3 — `13` thẻ (bày ngửa `3` thẻ)

**Nhóm đối xứng 5 màu (`2` khuôn mẫu × `5` màu = `10` thẻ):**

| Khuôn | Bonus | Điểm | Vương Miện | Hiệu ứng | Công thức giá (theo màu gốc `c0`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `A` | `+1 c0` | `3` | `2` | `none` | `3 × c1 + 3 × c2 + 2 × c3 + 1 × P` |
| `B` | `+1 c0` | `4` | `1` | `steal_gem` | `5 × c4 + 3 × c0 + 1 × P` |

Danh sách chi tiết `10` thẻ Cấp 3 theo 5 màu:

| ID | Màu Bonus | Điểm | VM | Hiệu ứng | Giá (`R / S / E / D / O / P`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `t3_r_a` | `ruby +1` | 3 | 2 | `none` | `0 / 3 / 3 / 2 / 0 / 1` |
| `t3_r_b` | `ruby +1` | 4 | 1 | `steal_gem` | `3 / 0 / 0 / 0 / 5 / 1` |
| `t3_s_a` | `sapphire +1` | 3 | 2 | `none` | `0 / 0 / 3 / 3 / 2 / 1` |
| `t3_s_b` | `sapphire +1` | 4 | 1 | `steal_gem` | `5 / 3 / 0 / 0 / 0 / 1` |
| `t3_e_a` | `emerald +1` | 3 | 2 | `none` | `2 / 0 / 0 / 3 / 3 / 1` |
| `t3_e_b` | `emerald +1` | 4 | 1 | `steal_gem` | `0 / 5 / 3 / 0 / 0 / 1` |
| `t3_d_a` | `diamond +1` | 3 | 2 | `none` | `3 / 2 / 0 / 0 / 3 / 1` |
| `t3_d_b` | `diamond +1` | 4 | 1 | `steal_gem` | `0 / 0 / 5 / 3 / 0 / 1` |
| `t3_o_a` | `onyx +1` | 3 | 2 | `none` | `3 / 3 / 2 / 0 / 0 / 1` |
| `t3_o_b` | `onyx +1` | 4 | 1 | `steal_gem` | `0 / 0 / 0 / 5 / 3 / 1` |

**Nhóm đặc biệt Cấp 3 (`2` thẻ `copy_color` + `1` thẻ trung lập = `3` thẻ):**

| ID | Bonus | Điểm | VM | Hiệu ứng (`abilities[]`) | Giá (`R / S / E / D / O / P`) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `t3_wild_1` | `copy_color +1` | 3 | 0 | `['copy_color', 'extra_turn']` | `4 / 4 / 0 / 0 / 0 / 1` |
| `t3_wild_2` | `copy_color +1` | 3 | 2 | `['copy_color']` | `0 / 0 / 3 / 3 / 2 / 1` |
| `t3_neutral_1` | `none` | 6 | 0 | `[]` | `0 / 5 / 3 / 2 / 0 / 1` |

*Kiểm chứng tổng thể bộ bài:*
- Số lượng thẻ: `30 + 24 + 13 = 67` thẻ.
- Điểm tối đa của mỗi màu thường (chưa tính `copy_color`): Cấp 1 (`3`) + Cấp 2 (`7`) + Cấp 3 (`7`) = **`17` điểm** (mục tiêu thắng Độc Tôn là `10` điểm, hoàn toàn đạt được và cạnh tranh hấp dẫn).
- Tổng Vương Miện toàn bộ bài: Cấp 1 (`7`) + Cấp 2 (`14`) + Cấp 3 (`17`) = **`38` Vương Miện** (mục tiêu thắng Vương Miện là `10`, không bao giờ thiếu nguồn cung).
- Trường dữ liệu thẻ chuẩn hóa dùng mảng `abilities: CardAbility[]` để hỗ trợ tự nhiên `t3_wild_1` (`['copy_color', 'extra_turn']`) mà không cần thêm ngoại lệ.

#### 5. Bốn Thẻ Hoàng Gia (Không Có Màu Đá Quý)

| ID | Tên hiển thị | Điểm | Vương Miện | Hiệu ứng | Icon đại diện |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `royal_queen` | Nữ Hoàng Ngọc Bích | `2` | `0` | `extra_turn` | `crown_a` + `arrow_rotate` |
| `royal_duke` | Công Tước Hồng Ngọc | `2` | `0` | `gain_privilege` | `crown_a` + `token_add` |
| `royal_chancellor` | Thủ Tướng Lam Ngọc | `2` | `0` | `steal_gem` | `crown_a` + `hand_token` |
| `royal_emperor` | Hoàng Đế Kim Cương | `3` | `0` | `none` | `crown_b` + `award` |

- Thẻ Hoàng Gia không cộng vào điều kiện thắng Độc Tôn 1 Màu, nhưng cộng đầy đủ vào Tổng Điểm Uy Tín (`>= 20`).
- Mỗi người chơi nhận tối đa **`2` Thẻ Hoàng Gia** tại các mốc tổng Vương Miện **`>= 3`** và **`>= 6`**.

---

### A.3. Trình Tự Lượt Chơi (State Machine Rõ Ràng)

```mermaid
stateDiagram-v2
  [*] --> CHECK_START_LOCK
  CHECK_START_LOCK --> AUTO_FREE_REFILL: Bảng hết ngọc thường và không mua/giữ được
  AUTO_FREE_REFILL --> MAIN_ACTION
  CHECK_START_LOCK --> MAIN_ACTION: Có nước đi hợp lệ
  CHECK_START_LOCK --> GAME_OVER_TIEBREAK: Cả 2 cùng không còn nước đi

  MAIN_ACTION --> MAIN_ACTION: Hành động phụ (USE_PRIVILEGE / REFILL_BOARD)
  MAIN_ACTION --> RESOLVE_COPY_COLOR: BUY_CARD có copy_color
  MAIN_ACTION --> RESOLVE_TAKE_MATCHING: BUY_CARD có take_matching_gem
  MAIN_ACTION --> RESOLVE_STEAL_GEM: BUY_CARD có steal_gem
  MAIN_ACTION --> CHECK_ROYAL: TAKE_GEMS / RESERVE_CARD / BUY_CARD xong

  RESOLVE_COPY_COLOR --> CHECK_ROYAL
  RESOLVE_TAKE_MATCHING --> CHECK_ROYAL
  RESOLVE_STEAL_GEM --> CHECK_ROYAL

  CHECK_ROYAL --> RESOLVE_ROYAL_PICK: Đạt mốc 3 hoặc 6 Vương Miện
  CHECK_ROYAL --> CHECK_WIN: Không đạt mốc mới
  RESOLVE_ROYAL_PICK --> RESOLVE_STEAL_GEM: Chọn Hoàng Gia có steal_gem
  RESOLVE_ROYAL_PICK --> CHECK_WIN: Hiệu ứng Hoàng Gia xong

  CHECK_WIN --> GAME_OVER_WIN: Đạt 1 trong 3 điều kiện thắng
  CHECK_WIN --> RESOLVE_DISCARD_GEMS: Tổng ngọc trên tay > 10
  CHECK_WIN --> END_TURN: Tổng ngọc <= 10

  RESOLVE_DISCARD_GEMS --> END_TURN: Đã trả bớt còn đúng 10 viên
  END_TURN --> CHECK_START_LOCK: Nếu extra_turn thì giữ nguyên người đi, ngược lại đổi lượt
```

#### Bước 1 — Hành Động Phụ (Tùy chọn, thực hiện trước hành động chính)
1. **Dùng Cuộn Đặc Quyền (`USE_PRIVILEGE`):**
   - Hợp lệ khi `player.privileges >= 1` và bảng `5×5` còn ít nhất `1` viên không phải `gold`.
   - Người chơi trả `1` cuộn về kho chung và bốc ngay `1` viên bất kỳ trên bảng (trừ `gold`).
   - Có thể thực hiện nhiều lần trong cùng lượt nếu vẫn còn cuộn và bảng còn ngọc hợp lệ.
2. **Nạp lại bảng (`REFILL_BOARD`):**
   - Hợp lệ khi túi còn `>= 1` viên VÀ bảng còn `>= 1` ô trống.
   - Rút ngọc lấp đầy các ô trống theo `SPIRAL_ORDER`.
   - Ngay sau đó gọi `grantPrivilege(opponent)` (**đối thủ nhận `1` Cuộn Đặc Quyền**).
   - **Hàm `grantPrivilege(recipient)`:** Nếu kho chung `> 0` -> trừ kho chung `+1` cho `recipient`. Nếu kho chung `=== 0` và đối thủ của `recipient` có `> 0` -> trừ đối thủ `1`, cộng `recipient` `1`. Nếu cả kho chung lẫn đối thủ đều `0` (tức `recipient` đã giữ đủ `3`) -> không thay đổi.

#### Bước 2 — Hành Động Chính (Chọn đúng 1)
1. **Lấy ngọc trên bảng `5×5` (`TAKE_GEMS`):**
   - Chọn `1–3` ô có ngọc khác `gold`.
   - Tất cả ô phải **nằm liền kề nhau trên cùng 1 hàng ngang, cột dọc hoặc đường chéo** (`dr ∈ {-1, 0, 1}`, `dc ∈ {-1, 0, 1}` đồng nhất, không có ô trống chen giữa).
   - Quy tắc phạt tặng Cuộn: Nếu lấy **`3` viên cùng màu** HOẶC lấy cả **`2` viên `pearl`** trong cùng 1 lần `TAKE_GEMS` -> gọi `grantPrivilege(opponent)`.
2. **Giữ bài (`RESERVE_CARD`) + lấy `1` Vàng:**
   - Chỉ hợp lệ khi trên bảng `5×5` còn **`>= 1` viên `gold`** VÀ `player.reserved.length < 3`.
   - Chọn 1 thẻ đang ngửa trên bàn (tự lật bù ngay nếu chồng còn bài) HOẶC bốc úp lá trên cùng của chồng Cấp `1 / 2 / 3`.
   - Nhận kèm `1` viên `gold` từ ô Vàng đã chọn trên bảng.
3. **Mua bài (`BUY_CARD`):**
   - Mua 1 thẻ đang ngửa hoặc 1 thẻ trong `player.reserved`.
   - Với mỗi màu trong `5` màu thường, chi phí thực tế là `max(0, card.cost[c] - player.bonuses[c])`. Chi phí `pearl` không có giảm giá vĩnh viễn.
   - Số ngọc thiếu ở mọi màu (kể cả `pearl`) được bù bằng `gold`.
   - Ràng buộc riêng cho thẻ `copy_color`: người mua bắt buộc **đã sở hữu ít nhất 1 thẻ màu thường làm gốc** (`totalColorCards >= 1`). Nếu chưa có, nút Mua bị khóa và báo rõ lý do.
   - Sau khi thanh toán, ngọc đã trả quay về túi ngọc; bonus của thẻ cộng vĩnh viễn vào `player.bonuses`; nếu thẻ ngửa trên bàn bị mua thì lật bù ngay.

#### Bước 3 — Giải Quyết Hiệu Ứng, Thẻ Hoàng Gia, Giới Hạn Tay & Điều Kiện Thắng
- **5 hiệu ứng thẻ đầy đủ:**
  1. `extra_turn`: Đặt cờ `pendingExtraTurn = true`. Sau khi kiểm tra thắng và trả bớt ngọc (nếu > 10), người chơi được đánh tiếp 1 lượt liền.
  2. `copy_color`: Chuyển pha `RESOLVE_COPY_COLOR` để người chơi chọn 1 trong 5 màu mà họ đã có ít nhất 1 thẻ gốc. Thẻ này lập tức tăng `+1` bonus cho màu đó và cộng toàn bộ Điểm Uy Tín của thẻ vào bộ đếm Độc Tôn của đúng màu đó.
  3. `take_matching_gem`: Chuyển pha `RESOLVE_TAKE_MATCHING` để người chơi chọn lấy `1` viên cùng màu với màu bonus của thẻ trên bảng `5×5`. Nếu bảng không còn viên nào cùng màu đó, tự động bỏ qua.
  4. `gain_privilege`: Gọi `grantPrivilege(currentPlayer)` ngay lập tức.
  5. `steal_gem`: Chuyển pha `RESOLVE_STEAL_GEM` để người chơi chọn cướp `1` viên bất kỳ (trừ `gold`) từ tay đối thủ. Nếu đối thủ chỉ có `gold` hoặc `0` ngọc, tự động bỏ qua.
- **Nhận Thẻ Hoàng Gia (`RESOLVE_ROYAL_PICK`):**
  - Sau khi mua thẻ, nếu `totalCrowns >= 3` và `player.royals.length < 1`, hoặc `totalCrowns >= 6` và `player.royals.length < 2` (và còn Thẻ Hoàng Gia chung), mở khung chọn `1` Thẻ Hoàng Gia còn lại.
  - Nếu 1 thẻ duy nhất đẩy tổng Vương Miện từ `< 3` thẳng lên `>= 6`, lần lượt cho chọn `2` thẻ (mỗi lần giải quyết đầy đủ hiệu ứng của thẻ vừa chọn).
- **Kiểm tra Thắng trước khi bỏ ngọc hay đi thêm lượt:** Nếu đã đạt 1 trong 3 mốc thắng ngay sau bước giải quyết hiệu ứng & Hoàng Gia, tuyên bố chiến thắng lập tức.
- **Trả bớt ngọc (`RESOLVE_DISCARD_GEMS`):** Nếu chưa thắng và `totalGems > 10`, người chơi chọn trả bớt `totalGems - 10` viên về túi rồi mới kết thúc lượt.

---

### A.4. Quy Tắc Xử Lý Trường Hợp Biên (Không Bao Giờ Kẹt Ván)

1. **Khóa bảng đầu lượt:** Nếu đến lượt người chơi mà bảng `5×5` hết sạch ngọc thường (`ruby/sapphire/emerald/diamond/onyx/pearl === 0`) VÀ người chơi không thể `BUY_CARD` hay `RESERVE_CARD` bất kỳ thẻ nào -> hệ thống **tự động `Refill` miễn phí** (lấp đầy theo `SPIRAL_ORDER`, **không** phạt tặng Cuộn Đặc Quyền).
2. **Thắng đồng thời với `extra_turn`:** Người chơi thắng ngay lập tức, không mở lượt phụ.
3. **Bế tắc toàn cục:** Nếu túi ngọc rỗng, không còn ngọc thường trên bảng và cả 2 người chơi đều không thể mua/giữ thêm bất kỳ thẻ nào (hoặc cạn toàn bộ bài và không ai đạt mốc thắng), phân thắng bại theo thứ tự:
   1. **Tổng Điểm Uy Tín** cao hơn.
   2. **Tổng Vương Miện** cao hơn.
   3. **Ít Thẻ Phát Triển đã mua hơn** (thể hiện hiệu quả kinh tế).
   4. **Hòa** (nếu cả 3 chỉ số đều bằng nhau).
4. **Hết giờ lượt (Online 1v1):** Server tự động chạy `pickSafeFallbackAction()` (AI cấp độ nhẹ chọn nước đi hợp lệ an toàn nhất, ưu tiên không vi phạm `10` ngọc và không tự phạt Cuộn nếu có lựa chọn khác) để trận không bao giờ bị treo phòng.

---

### A.5. Chế Độ Chơi & Bot AI 3 Cấp Độ

| Chế độ | Mô tả chi tiết |
| :--- | :--- |
| **Online 1v1 (`/r/:roomId`)** | Mã phòng 4 ký tự (bộ ký tự `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, bỏ `I/O/0/1` tránh nhầm). Có nút **Sao chép link mời 1 chạm**, tùy chọn đồng hồ lượt **`Tắt / 45s / 60s`**, khôi phục phiên bằng `sessionToken` lưu trong `localStorage`. |
| **Pass & Play (Chung 1 máy)** | Chơi luân phiên trên cùng điện thoại/tablet. Giữa 2 lượt hiện **màn chắn chuyển lượt 1 chạm** (`"Sẵn sàng - Lượt P2"`) để che bài đang giữ úp của đối thủ. |
| **Đấu Bot AI (`Dễ / Vừa / Khó`)** | Chạy hoàn toàn cục bộ trên client (không tốn CPU server Render). Thiết kế nhẹ với ngân sách `< 15ms`/lượt để không tụt khung hình điện thoại. |

#### Thiết Kế Heuristic Bot AI (`shared/ai.ts`)
Hàm `evaluateState(state, playerId)` chấm điểm đồng thời **3 hướng thắng song song** + yếu tố phòng thủ:
- **Tiến độ Điểm Uy Tín:** `(myPrestige / 20)^1.8 × 120` (đạt `>= 20` thưởng `+10000`).
- **Tiến độ Vương Miện:** `(myCrowns / 10)^1.8 × 125` + thưởng cận mốc `3` và `6` Vương Miện (giá trị Hoàng Gia `~35` điểm heuristic).
- **Tiến độ Độc Tôn 1 Màu:** `(maxColorPrestige / 10)^2.0 × 130` (khuyến khích dồn 1 màu chủ lực khi có thẻ Cấp 2/3 hoặc `copy_color` phù hợp).
- **Kinh tế & Nhịp độ:** Giá trị bonus vĩnh viễn giảm giá (`+8` mỗi màu đang thiếu trên bàn), ngọc trên tay (giữ biên `<= 9` để tránh lãng phí lượt trả ngọc), Cuộn Đặc Quyền (`+12`), Vàng (`+14`).
- **Chặn đối thủ (Threat Denial):** Khi đối thủ có `>= 15` Điểm, `>= 7` Vương Miện hoặc `>= 7` Độc Tôn 1 Màu, trừ nặng theo `opponentThreatScore` -> thúc đẩy Bot ưu tiên `Reserve` thẻ thắng của đối thủ, dùng Cuộn Đặc Quyền phá đường thẳng `pearl` hoặc `steal_gem` đúng màu then chốt.
- **Khác biệt 3 cấp độ:**
  - **Dễ (`easy`):** Đánh giá 1 bước với nhiễu ngẫu nhiên lớn (`±28%`), hiếm khi dùng `Reserve` chặn hoặc `USE_PRIVILEGE` chủ động.
  - **Vừa (`medium`):** Đánh giá 1 bước chuẩn xác với nhiễu nhỏ (`±8%`), biết ưu tiên combo `extra_turn`, biết lấy Hoàng Gia hợp lý và chặn khi đối thủ ở mốc nguy hiểm.
  - **Khó (`hard`):** Tìm kiếm 1–2 lớp (Top-K Beam Search giới hạn 8 ứng viên tốt nhất để luôn `< 15ms`), tối ưu cả `USE_PRIVILEGE` -> `BUY_CARD` trong cùng 1 lượt và chủ động chặn màu Độc Tôn/mốc Vương Miện `3/6`.

---

## B. Thiết Kế UX/UI Mobile-First Chuyên Biệt Cho Xiaomi (HyperOS) & iOS (Safari)

### B.1. An Toàn Hiển Thị & Cử Chỉ Trên Xiaomi HyperOS & iOS Safari

- **Khung gốc `100dvh`:** Dùng `height: 100dvh` (kèm fallback `100vh`) để tránh thanh địa chỉ động của Safari/Chrome che khuất thanh nút ở đáy màn hình.
- **Notch & Thanh điều hướng:** `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />` và đệm CSS `env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`, `env(safe-area-inset-left)`, `env(safe-area-inset-right)`.
- **Lề ngang an toàn `>= 14px`:** Mọi nút, thẻ bài và lưới `5×5` đều đặt trong khung có `padding-inline: max(14px, env(safe-area-inset-left/right))` để tránh người dùng vô tình kích hoạt cử chỉ vuốt **Back cạnh màn hình** của Xiaomi HyperOS và iOS.
- **Khóa chống giật & zoom ngoài ý muốn:**
  ```css
  html, body, #root {
    height: 100dvh;
    overflow: hidden;
    overscroll-behavior: none;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    user-select: none;
    background: #0B101B;
    color: #F1F5F9;
  }
  ```
- **Vùng chạm tối thiểu `44×44px`:** Mọi ô ngọc `5×5`, nút hành động, thẻ bài đều đảm bảo vùng bấm tối thiểu `44×44px` (thực tế ô ngọc trên màn `390px` đạt `54×54px` dễ bấm bằng ngón cái).
- **100% thao tác chạm (0 phụ thuộc hover):** Chạm 1 lần vào thẻ bài để mở **Bottom Sheet** trượt gọn từ đáy màn hình hiển thị rõ:
  - Điểm Uy Tín, Vương Miện, Bonus màu, Hiệu ứng (kèm icon 2D + mô tả 1 dòng ngắn).
  - Bảng chi phí còn thiếu từng màu sau khi trừ giảm giá vĩnh viễn + số Vàng cần bù.
  - Hai nút to rõ: **`Mua ngay`** (xanh lá khi đủ lực) và **`Giữ bài +1 Vàng`** (vàng hổ phách khi hợp lệ).
- **Tương tác Bảng Ngọc `5×5` tối ưu cảm ứng:**
  - Hỗ trợ cả **chạm từng viên (`1–3`)** lẫn **vuốt lướt ngón tay** theo hàng/cột/chéo (`pointerdown` -> `pointermove` -> `pointerup`).
  - Ngay khi chọn viên thứ 1, tự động **làm sáng viền các ô hợp lệ tiếp theo** trên cùng đường thẳng và làm mờ nhẹ các ô không hợp lệ.
  - Nếu lựa chọn hiện tại kích hoạt luật tặng Cuộn Đặc Quyền cho đối thủ (`3 cùng màu` hoặc `2 Ngọc Trai`), hiện dải cảnh báo màu cam ngay trên nút xác nhận kèm icon `warning`.
  - Nút **`Xác nhận lấy (X viên)`** và nút **`Bỏ chọn`** nằm cố định trong vùng ngón cái (Thumb Zone).

---

### B.2. Dark Theme Tối Lạnh (OLED Friendly) & Hỗ Trợ Người Mù Màu

| Thành phần UI | Mã màu | Vai trò |
| :--- | :--- | :--- |
| Nền gốc ứng dụng | `#0B101B` | Tối sâu, tiết kiệm pin màn OLED, làm nổi đá quý |
| Bề mặt thẻ / bảng | `#131B2E` | Nền panel, card, bottom sheet |
| Bề mặt nổi / hover-active | `#1E2942` | Ô chọn, nút phụ |
| Viền chuẩn | `#2D3B55` | Tách lớp sắc nét không chói mắt |
| Viền mua được | `#22C55E` | Badge & viền sáng xanh khi đủ tài nguyên mua thẻ |
| Cảnh báo phạt cuộn / nguy hiểm | `#F59E0B` / `#EF4444` | Dải cảnh báo cam & Threat Radar đỏ |
| Vàng Hoàng Gia | `#FACC15` | Vương Miện, Vàng Wild, khung Thẻ Hoàng Gia |

**Bảng phân biệt kép (Màu + Hình học mù màu) cho 7 loại ngọc:**

| Loại ngọc | Màu nổi bật | Biểu tượng hình học (`kenney_board-game-icons`) | Viết tắt trên thẻ |
| :--- | :--- | :--- | :--- |
| Đỏ Ruby (`ruby`) | `#EF4444` | `suit_hearts` (Trái tim) | `R` |
| Xanh Dương Sapphire (`sapphire`) | `#3B82F6` | `suit_diamonds` (Hình thoi) | `S` |
| Xanh Lá Emerald (`emerald`) | `#10B981` | `suit_clubs` (Bông chuồn) | `E` |
| Trắng Diamond (`diamond`) | `#E2E8F0` | `hexagon` (Lục giác) | `D` |
| Đen Onyx (`onyx`) | `#64748B` viền `#F8FAFC` | `suit_spades` (Bích) | `O` |
| Ngọc Trai (`pearl`) | `#E879F9` (Hồng/Tím) | `rhombus` (Hình thoi đôi viền sáng) | `P` |
| Vàng Wild (`gold`) | `#FACC15` | `crown_a` (Vương miện) | `G` |

Nhờ biểu tượng hình học sắc nét bên trong mỗi viên ngọc, người chơi mù màu hoặc đang bật chế độ lọc ánh sáng xanh ban đêm trên Xiaomi/iOS vẫn phân biệt tức thì `7` loại đá quý.

---

### B.3. Bố Cục 1 Màn Hình Duy Nhất (`100dvh`, KHÔNG Tách 2 Tab Trên Mobile)

#### 1. Điện thoại dọc (tất cả kích thước `360×660`, `375×667`, `360×740`, `390×844`, `430×932`)
Gộp **Bảng Ngọc `5×5` và 3 hàng Thẻ Bài Phát Triển hiển thị đồng thời trên đúng 1 màn hình `100dvh`** (đã xóa hoàn toàn cơ chế chuyển 2 tab):
```text
+----------------------------------------------------+
| [Đối thủ] Đ:12/20 VM:4/10 ĐT:6/10 C:1 N:7/10 [4btn] |  <- Tầng 1a: Top Bar (~44px)
| [4 Huy hiệu Hoàng Gia mini]   [Cuộn:2] [Túi] [Log] |  <- Tầng 1b: Strip Hoàng Gia (~26px)
+----------------------------------------------------+
| C3: [Úp] [Thẻ 1] [Thẻ 2] [Thẻ 3]    (lưới 3 cột)   |
| C2: [Úp] [Thẻ 1] [Thẻ 2] [Thẻ 3] [Thẻ 4] (4 cột)   |  <- Tầng 2: Thẻ Phát Triển (~28-32dvh)
| C1: [Úp] [Thẻ 1..5] (vuốt ngang mượt nếu hẹp)      |     (clamp(50px, 8.6dvh, 76px))
+----------------------------------------------------+
|            [   BẢNG NGỌC 5x5 TÔ MÀU   ]            |  <- Tầng 3: Lưới 5x5 (~38-42dvh)
|      min(calc(100vw - 28px), 40dvh) vuông vức      |     (lề >= 14px chống Back Xiaomi/iOS)
+----------------------------------------------------+
| [Tiến độ 3 cách thắng: Đ/20 | VM/10 | ĐT/10]       |
| [5 Bonus màu] [Ngọc /10] [Bài giữ 0..3]            |  <- Tầng 4: Thumb Dock (~74-88px)
| [Cuộn (1)]  [Nạp lại]  [Undo]  [Xác nhận / Lượt]   |
+----------------------------------------------------+
```
- **Tô màu đồng bộ:** Toàn bộ lá bài dùng gradient đá quý theo màu bonus (`ruby`, `sapphire`, `emerald`, `diamond`, `onyx`, `copy_color`, `none`) kèm ảnh `chips/*.webp` + `gems/*.webp` + watermark hình học; từng ô trên bảng `5×5` tô nền/viền theo đúng viên ngọc trong ô; viền `#22C55E` + chấm sáng xanh khi đủ tiền mua.

#### 2. Tablet / Desktop (`>= 1024px`, `1366×768`)
```text
+-----------------------------------------------------------------------+
| [Top Bar: Đối thủ | Đồng hồ lượt | Threat Radar | Âm/Luật/Ping/Menu]  |
+------------------------------------+----------------------------------+
| CỘT TRÁI (58%):                    | CỘT PHẢI (42%):                  |
| - 4 Thẻ Hoàng Gia                  | - Kho Cuộn (2) + Túi ngọc        |
| - Hàng Cấp 3 (úp + 3 ngửa)         | - Bảng Ngọc 5x5 (lớn, rõ)        |
| - Hàng Cấp 2 (úp + 4 ngửa)         | - Dải cảnh báo & Xác nhận lấy    |
| - Hàng Cấp 1 (úp + 5 ngửa)         | - Nhật ký lượt gần nhất (gọn)    |
+------------------------------------+----------------------------------+
| [Thumb Zone / Dock Bản Thân: Bonus | Ngọc /10 | Bài Giữ 0..3 | Cuộn]  |
+-----------------------------------------------------------------------+
```

---

### B.4. Threat Radar & Hướng Dẫn Tân Thủ

- **Threat Radar (Cảnh báo nguy hiểm tức thì):**
  - Tự động gắn huy hiệu viền cam/đỏ nhấp nháy nhẹ (CSS `transform`/`opacity` chuẩn 60 FPS) trên thanh đối thủ hoặc bản thân khi chạm ngưỡng:
    - **`>= 16 / 20`** Điểm Uy Tín
    - **`>= 8 / 10`** Vương Miện
    - **`>= 8 / 10`** Độc Tôn 1 Màu
  - Chạm vào thanh đối thủ mở Drawer xem chi tiết toàn bộ thẻ đã mua, bonus từng màu và thẻ giữ úp (chỉ hiện cấp bài, không lộ mặt bài đối thủ).
- **Onboarding Tân Thủ 4 thẻ trượt ngang (100% `<GameIcon />`, 0 emoji):**
  1. *Thẻ 1 — 3 Cách Thắng:* Điểm `>= 20`, Vương Miện `>= 10`, hoặc Độc Tôn 1 Màu `>= 10`.
  2. *Thẻ 2 — Lấy Ngọc `5×5`:* Chọn 1–3 viên thẳng hàng liên tiếp; tránh lấy 3 cùng màu hoặc 2 Ngọc Trai nếu không muốn tặng Cuộn.
  3. *Thẻ 3 — Mua, Giữ & Hoàng Gia:* Giảm giá vĩnh viễn theo màu, `Reserve` lấy Vàng, đạt mốc `3` & `6` Vương Miện nhận Hoàng Gia.
  4. *Thẻ 4 — Sẵn Sàng Song Đấu:* Có nút **`Bỏ qua (Skip)`** ở góc trên, lưu cờ `royal_gem_onboarded_v1` vào `localStorage`, mở lại bất kỳ lúc nào trong Sổ Luật.
- **Chế độ Gợi Ý Bước Đi Đầu:** Tùy chọn bật gợi ý nước đi sáng viền nhẹ cho **3 lượt đầu tiên** khi chơi với Bot AI giúp người mới làm quen game trong ~20 giây.

---

## C. Tuyển Chọn Đầy Đủ Asset Có Thật & Kế Hoạch Nén (`<= 3.5 MB`)

Tất cả đường dẫn bên dưới đã được xác nhận tồn tại chính xác trong `shared_assets/ASSET_CATALOG.md`.

### C.1. Ngọc & Token (`kenney_2D_raw/`)

| Mục đích | Đường dẫn gốc trong `shared_assets/` | Đích sau nén (`client/public/assets/`) | Kích thước |
| :--- | :--- | :--- | :---: |
| Đỏ Ruby | `kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Red)/pieceRed_border00.png` | `gems/ruby.webp` | `96×96` |
| Xanh Dương Sapphire | `kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Blue)/pieceBlue_border01.png` | `gems/sapphire.webp` | `96×96` |
| Xanh Lá Emerald | `kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Green)/pieceGreen_border02.png` | `gems/emerald.webp` | `96×96` |
| Trắng Diamond | `kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (White)/pieceWhite_border03.png` | `gems/diamond.webp` | `96×96` |
| Đen Onyx | `kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Black)/pieceBlack_border04.png` | `gems/onyx.webp` | `96×96` |
| Ngọc Trai (Hồng/Tím) | `kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Purple)/piecePurple_border05.png` | `gems/pearl.webp` | `96×96` |
| Vàng Đa Năng (Wild) | `kenney_2D_raw/kenney_boardgame-pack/PNG/Pieces (Yellow)/pieceYellow_border06.png` | `gems/gold.webp` | `96×96` |
| Xu Vàng trang trí | `kenney_2D_raw/kenney_puzzle-pack-2/PNG/Coins/coin_01.png` | `gems/gold_coin.webp` | `64×64` |
| Chip Đỏ (nền phụ) | `kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipRedWhite_border.png` | `chips/ruby.webp` | `64×64` |
| Chip Xanh Dương | `kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipBlue_border.png` | `chips/sapphire.webp` | `64×64` |
| Chip Xanh Lá | `kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipGreen_border.png` | `chips/emerald.webp` | `64×64` |
| Chip Trắng | `kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipWhite_border.png` | `chips/diamond.webp` | `64×64` |
| Chip Đen | `kenney_2D_raw/kenney_boardgame-pack/PNG/Chips/chipBlackWhite_border.png` | `chips/onyx.webp` | `64×64` |

### C.2. Mặt Lưng Thẻ, Icon Luật/HUD & Emote Ping (`kenney_2D_raw/`)

- **Mặt lưng thẻ (`kenney_2D_raw/kenney_boardgame-pack/PNG/Cards/`, nén `140×200` WebP):**
  - Cấp 1: `cardBack_green3.png` -> `cards/back_t1.webp`
  - Cấp 2: `cardBack_blue3.png` -> `cards/back_t2.webp`
  - Cấp 3: `cardBack_red3.png` -> `cards/back_t3.webp`
  - Hoàng Gia: `cardBack_red5.png` -> `cards/back_royal.webp`
- **Icon luật & hình học (`kenney_2D_raw/kenney_board-game-icons/PNG/Double (128px)/`, nén `64×64` WebP):**
  - `crown_a.png`, `crown_b.png`, `suit_diamonds.png`, `suit_hearts.png`, `suit_clubs.png`, `suit_spades.png`, `hexagon.png`, `rhombus.png`, `card_add.png`, `cards_stack.png`, `cards_shuffle.png`, `arrow_rotate.png`, `arrow_clockwise.png`, `hand_token.png`, `hand_card.png`, `lock_closed.png`, `award.png`, `book_open.png`, `hourglass.png`, `pouch.png`, `token_add.png`, `token_give.png`, `token_remove.png`, `shield.png`, `chess_queen.png`, `chess_king.png`, `chess_bishop.png`, `chess_rook.png`, `cards_fan.png`, `tokens_stack.png`, `sword.png`, `dice_shield.png`, `tag_1.png`..`tag_10.png` (tổng `42` file).
- **Icon hệ thống (`kenney_2D_raw/kenney_game-icons-expansion/Game icons (base)/PNG/White/2x/`, nén `64×64` WebP):**
  - `trophy.png`, `star.png`, `audioOn.png`, `audioOff.png`, `multiplayer.png`, `singleplayer.png`, `home.png`, `return.png`, `information.png`, `checkmark.png`, `cross.png`, `warning.png`, `share2.png`, `gear.png`, `arrowLeft.png`, `arrowRight.png` (tổng `16` file).
- **Icon mở rộng (`kenney_2D_raw/kenney_game-icons-expansion/PNG/White/2x/`, nén `64×64` WebP):**
  - `diamond.png`, `coin.png`, `userRobot.png`, `flag.png` (tổng `4` file).
- **6 Emote Ping 1v1 (`kenney_2D_raw/kenney_emotes-pack/PNG/Vector/Style 2/`, nén `96×96` WebP):**
  - `emote_faceHappy.png`, `emote_idea.png`, `emote_exclamation.png`, `emote_star.png`, `emote_laugh.png`, `emote_drops.png`.

### C.3. VFX Sprite-Sheet (`px_vfx1/sheets/` & `px_vfx2/effects/` — 0 `pixelfx_raw/`)

| Sự kiện VFX | Đường dẫn gốc trong `shared_assets/` | Đích sau nén (`client/public/assets/vfx/`) | Frame mục tiêu |
| :--- | :--- | :--- | :---: |
| Bốc ngọc lấp lánh | `px_vfx2/effects/ui/gem-pickup/lit/grid/sprite-sheet.png` | `gem_pickup.webp` | `64×64` |
| Lật / Giữ thẻ | `px_vfx2/effects/ui/card-reveal-flash/lit/grid/sprite-sheet.png` | `card_reveal.webp` | `64×64` |
| Nạp xoắn ốc Refill | `px_vfx2/effects/ui/respawn-shimmer/lit/grid/sprite-sheet.png` | `board_refill.webp` | `64×64` |
| Mua thẻ Ruby | `px_vfx1/sheets/fire/fire_nova.png` | `buy_ruby.webp` | `96×96` |
| Mua thẻ Sapphire | `px_vfx1/sheets/water/water_nova.png` | `buy_sapphire.webp` | `96×96` |
| Mua thẻ Emerald | `px_vfx1/sheets/nature/nature_nova.webp` | `buy_emerald.webp` | `96×96` |
| Mua thẻ Diamond | `px_vfx1/sheets/ice/ice_nova.png` | `buy_diamond.webp` | `96×96` |
| Mua thẻ Onyx | `px_vfx1/sheets/shadow/shadow_nova.png` | `buy_onyx.webp` | `96×96` |
| Nhận Thẻ Hoàng Gia | `px_vfx1/sheets/holy/holy_nova.png` | `royal_claim.webp` | `96×96` |
| Dùng Cuộn Đặc Quyền | `px_vfx1/sheets/arcane/arcane_sigil.png` | `privilege_use.webp` | `96×96` |
| Chiến thắng (1) | `px_vfx2/effects/ui/quest-complete/lit/grid/sprite-sheet.png` | `victory_complete.webp` | `96×96` |
| Chiến thắng (2) | `px_vfx2/effects/ui/star-burst-pickup/lit/grid/sprite-sheet.png` | `victory_stars.webp` | `64×64` |

### C.4. Âm Thanh (`18` SFX — Chuyển Mã `.ogg/.wav` -> `.mp3` Cho iOS Safari)

| ID SFX | Nguồn gốc trong `shared_assets/` | Đích `.mp3` | Bitrate |
| :--- | :--- | :--- | :---: |
| `gem_select_1` | `kenney_2D_raw/kenney_boardgame-pack/Bonus/chipsCollide1.ogg` | `sfx/gem_select_1.mp3` | `64k` mono |
| `gem_select_2` | `kenney_2D_raw/kenney_boardgame-pack/Bonus/chipsCollide2.ogg` | `sfx/gem_select_2.mp3` | `64k` mono |
| `gem_take` | `kenney_2D_raw/kenney_boardgame-pack/Bonus/chipsCollide3.ogg` | `sfx/gem_take.mp3` | `64k` mono |
| `card_buy` | `kenney_2D_raw/kenney_boardgame-pack/Bonus/cardPlace1.ogg` | `sfx/card_buy.mp3` | `64k` mono |
| `card_reserve` | `kenney_2D_raw/kenney_boardgame-pack/Bonus/cardSlide1.ogg` | `sfx/card_reserve.mp3` | `64k` mono |
| `card_flip` | `kenney_2D_raw/kenney_boardgame-pack/Bonus/cardSlide2.ogg` | `sfx/card_flip.mp3` | `64k` mono |
| `board_refill` | `kenney_2D_raw/kenney_boardgame-pack/Bonus/dieShuffle1.ogg` | `sfx/board_refill.mp3` | `64k` mono |
| `royal_claim` | `kenney_raw/kenney_rpg-audio/Audio/handleCoins.ogg` | `sfx/royal_claim.mp3` | `64k` mono |
| `privilege_gain` | `kenney_raw/kenney_rpg-audio/Audio/bookFlip1.ogg` | `sfx/privilege_gain.mp3` | `64k` mono |
| `privilege_use` | `kenney_raw/kenney_rpg-audio/Audio/bookOpen.ogg` | `sfx/privilege_use.mp3` | `64k` mono |
| `steal_gem` | `kenney_raw/kenney_rpg-audio/Audio/metalClick.ogg` | `sfx/steal_gem.mp3` | `64k` mono |
| `extra_turn` | `kenney_raw/kenney_interface-sounds/Audio/maximize_006.ogg` | `sfx/extra_turn.mp3` | `64k` mono |
| `ui_confirm` | `kenney_raw/kenney_interface-sounds/Audio/confirmation_001.ogg` | `sfx/ui_confirm.mp3` | `64k` mono |
| `ui_error` | `kenney_raw/kenney_interface-sounds/Audio/error_001.ogg` | `sfx/ui_error.mp3` | `64k` mono |
| `emote_ping` | `kenney_raw/kenney_interface-sounds/Audio/pluck_001.ogg` | `sfx/emote_ping.mp3` | `64k` mono |
| `ui_click` | `kenney_raw/kenney_ui-audio/Audio/click1.ogg` | `sfx/ui_click.mp3` | `64k` mono |
| `match_win` | `SFX_raw/zd_victory_fanfare.wav` | `sfx/match_win.mp3` | `80k` mono |
| `match_lose` | `SFX_raw/zd_defeat_sting.wav` | `sfx/match_lose.mp3` | `80k` mono |

### C.5. Kế Hoạch Nén (`scripts/sync-assets.mjs` & `scripts/package.json`)

- **Tách rời hoàn toàn khỏi Render build:** `sharp` và `ffmpeg-static` chỉ đặt trong `scripts/package.json` và chạy cục bộ khi cập nhật tài nguyên (`node scripts/sync-assets.mjs`). Render chỉ phục vụ các file đã nén nằm sẵn trong `client/public/assets/`.
- **Xử lý ảnh bằng `sharp`:**
  - Icon & ngọc: resize `64×64` hoặc `96×96` (`fit: 'contain'`), xuất `.webp` (`quality: 82`, `effort: 4`).
  - Mặt lưng thẻ: resize `140×200`, xuất `.webp` (`quality: 82`).
  - VFX sprite-sheet: đọc kích thước gốc `(width, height)`, suy ra `(cols, rows)` chính xác để **giữ nguyên bội số frame**, resize về `(cols * frameSize) × (rows * frameSize)` (`frameSize ∈ {64, 96}`), xuất `.webp` (`quality: 78`).
  - Tự sinh `client/public/assets/vfx-manifest.json` (`{ id, src, cols, rows, frames, frameWidth, frameHeight, fps }`) và `client/public/assets/assets-manifest.json` (tổng byte, kiểm tra `totalBytes <= 3.5 MB`).
- **Xử lý âm thanh bằng `ffmpeg-static`:**
  - Lệnh chuyển mã chuẩn: `ffmpeg -y -i <input> -ac 1 -ar 44100 -b:a <64k|80k> <output.mp3>`.
  - Sau khi chạy, xóa mọi file `.ogg`/`.wav` lọt vào `client/public/assets/sfx/` (nếu có) và báo lỗi nếu thiếu bất kỳ file `.mp3` nào.

#### Bảng Ước Tính Dung Lượng Sau Nén (Mục Tiêu `<= 3.5 MB`)

| Nhóm tài nguyên | Số lượng file | Định dạng | Ước tính sau nén |
| :--- | :---: | :---: | :---: |
| Ngọc & Token | `13` | `.webp` (`64–96px`) | `~0.10 MB` |
| Mặt lưng thẻ | `4` | `.webp` (`140×200px`) | `~0.08 MB` |
| Icon HUD/Luật + Tag số + Emotes | `60` | `.webp` (`64–96px`) | `~0.30 MB` |
| VFX Sprite-Sheets | `12` | `.webp` (frame `64–96px`) | `~1.25 MB` |
| Audio SFX (iOS Safari ready) | `18` | `.mp3` (mono `64–80 kbps`) | `~0.35 MB` |
| Manifest (`vfx-manifest.json` + `assets-manifest.json`) | `2` | `.json` | `~0.02 MB` |
| **Tổng cộng ước tính** | **`109`** | — | **`~2.10 MB`** (dư biên `~1.40 MB` so với trần `3.5 MB`) |

---

## D. Kiến Trúc Monorepo, Render Free, Mobile Reconnect & Kế Hoạch `npm test`

### D.1. Cấu Trúc Thư Mục Monorepo

```text
royal-gem/
├── design.md
├── package.json
├── render.yaml
├── scripts/
│   ├── package.json          # Chứa riêng sharp & ffmpeg-static (không ảnh hưởng Render)
│   └── sync-assets.mjs       # Nén PNG -> WebP, chuyển OGG/WAV -> MP3, sinh manifest
├── shared/
│   ├── types.ts              # Kiểu dữ liệu bàn, thẻ, ngọc, pha lượt, snapshot
│   ├── cards.ts              # Dữ liệu chuẩn 67 thẻ (30/24/13) + 4 Thẻ Hoàng Gia
│   ├── board.ts              # SPIRAL_ORDER 5x5, túi ngọc, kiểm tra đường thẳng liên tiếp
│   ├── rules.ts              # Pure reducer/state machine, action validators, win check
│   ├── ai.ts                 # Heuristic Bot AI 3 cấp (Dễ/Vừa/Khó) + safe fallback
│   └── protocol.ts           # Hợp đồng WebSocket messages client <-> server
├── server/
│   ├── index.ts              # HTTP + static dist + compression + /healthz + WS attach
│   ├── RoomManager.ts        # Tạo/tìm/dọn phòng 4 ký tự, giới hạn phòng tránh tràn RAM
│   └── DuelRoom.ts           # Quản lý 1 phòng, timer lượt 45s/60s, heartbeat, reconnect
├── client/
│   ├── index.html            # viewport-fit=cover, dark background #0B101B
│   ├── public/assets/        # Output WebP + MP3 + manifest JSON (<= 3.5 MB)
│   └── src/
│       ├── store/gameStore.ts     # Zustand + useShallow selectors
│       ├── net/wsClient.ts        # WS client, backoff reconnect, visibilitychange/pageshow
│       ├── audio/AudioManager.ts  # WebAudio unlock chạm đầu chuẩn iOS Safari, load .mp3
│       ├── vfx/VfxCanvas.tsx      # Canvas rAF chạy theo nhu cầu (0 Hz khi nghỉ)
│       ├── components/            # GameIcon, GemBoard5x5, CardRow, CardSheet, TopBar, Dock, ...
│       └── App.tsx
└── tests/
    ├── rules.test.ts         # Unit test 100% luật & biên
    ├── ai-selfplay.test.ts   # >= 100 trận AI đấu AI đo cân bằng & 3 cách thắng
    ├── assets-audit.test.ts  # Kiểm tra .mp3, 0 .ogg, 0 emoji, 0 pixelfx_raw, <= 3.5 MB
    └── cleanup-leak.test.ts  # Kiểm tra 25 phòng tạo-chơi-đóng sạch timer & RAM
```

### D.2. Tối Ưu Render Free (`0.1 CPU / 512 MB RAM / 100 GB Bandwidth`)

- **Kiến trúc Event-Driven (`0 Hz` idle loop):** Server không chạy `setInterval` game loop cố định. Mọi cập nhật trạng thái chỉ chạy khi nhận action từ client hoặc khi timer lượt duy nhất của phòng nổ.
- **WS Heartbeat `25s`:** Ping/pong gọn nhẹ phát hiện socket chết trên mạng 4G/Wi-Fi di động và tránh bị proxy Render đóng kết nối nhàn rỗi.
- **Endpoint kiểm tra sức khỏe `GET /healthz`:** Trả về JSON nhẹ `{ ok: true, rooms, activeTimers, memMB, uptimeSec }`.
- **Cấu hình `render.yaml`:**
  - `plan: free`
  - `buildCommand: npm ci && npm run build`
  - `startCommand: NODE_OPTIONS=--max-old-space-size=384 node dist/server/index.js`
  - `healthCheckPath: /healthz`
- **Tối ưu băng thông:** Middleware `compression` bỏ qua các file đã nén sẵn (`.webp`, `.mp3`), gắn header `Cache-Control: public, max-age=31536000, immutable` cho `/assets/*`.
- **Mobile Reconnect mượt khi khóa màn hình / chuyển ứng dụng:**
  - Lưu `{ roomId, sessionToken, seat }` vào `localStorage`.
  - Lắng nghe `visibilitychange`, `pageshow`, và `online` để tự kết nối lại WS ngay lập tức bằng `sessionToken` và đồng bộ snapshot mới nhất từ server mà không mất lượt.
- **Dọn tài nguyên chống rò rỉ bộ nhớ:**
  - Server: `DuelRoom.cleanupMatch()` hủy mọi `setTimeout`/`clearInterval`, gỡ toàn bộ listener socket và xóa tham chiếu state khi phòng đóng hoặc hết TTL.
  - Client: `disposeMatch()` hủy `rAF` của `VfxCanvas`, đóng `AudioBufferSourceNode` đang chạy, gỡ event listeners và reset state phòng.

### D.3. Kế Hoạch Kiểm Thử Headless (`npm test`)

1. **`tests/rules.test.ts` (Unit Test 100% luật & trường hợp biên):**
   - Khởi tạo bảng `5×5` theo đúng `SPIRAL_ORDER` với `20` ngọc thường + `2` Ngọc Trai + `3` Vàng; P2 khởi đầu `1` cuộn, kho chung `2` cuộn.
   - Bộ bài đủ `30` Cấp 1 / `24` Cấp 2 / `13` Cấp 3 (`67` thẻ) và `4` Thẻ Hoàng Gia.
   - Kiểm tra 3 điều kiện thắng riêng biệt (`>= 20` Điểm, `>= 10` Vương Miện, `>= 10` Độc Tôn 1 Màu) và xác nhận Hoàng Gia không cộng vào Độc Tôn 1 Màu nhưng `copy_color` có cộng vào đúng màu đã chọn.
   - Kiểm tra `TAKE_GEMS` (đường thẳng ngang/dọc/chéo liên tiếp, chặn ô hở, chặn Vàng, phạt tặng Cuộn khi `3` cùng màu hoặc `2` Ngọc Trai).
   - Kiểm tra `grantPrivilege` (kho chung -> cướp đối thủ -> giữ nguyên `3`).
   - Kiểm tra `RESERVE_CARD` (yêu cầu `>= 1` Vàng trên bảng & `< 3` thẻ giữ; cả giữ ngửa và rút úp).
   - Kiểm tra `BUY_CARD` (giảm giá vĩnh viễn, Vàng bù thiếu kể cả Ngọc Trai, chặn `copy_color` khi chưa có thẻ màu gốc).
   - Kiểm tra đủ 5 hiệu ứng thẻ (`extra_turn`, `copy_color`, `take_matching_gem`, `gain_privilege`, `steal_gem`), kể cả tự bỏ qua khi bảng/đối thủ không có ngọc hợp lệ.
   - Kiểm tra Hoàng Gia mốc `3` & `6` Vương Miện (kể cả trường hợp nhảy từ `< 3` lên `>= 6` chọn `2` thẻ liên tiếp).
   - Kiểm tra giới hạn `10` ngọc (`RESOLVE_DISCARD_GEMS`).
   - Kiểm tra trường hợp biên: tự động `Refill` miễn phí đầu lượt, ưu tiên thắng trước `extra_turn`, và tie-breaker (`Điểm -> Vương Miện -> Ít thẻ hơn -> Hòa`).
2. **`tests/ai-selfplay.test.ts` (AI Self-Play `>= 100` trận):**
   - Chạy tối thiểu `100` trận headless (`medium` vs `medium` và `hard` vs `hard`).
   - Kiểm tra `100%` trận kết thúc sạch trong `< 120` lượt (0 deadlock, 0 exception).
   - Đo tỉ lệ thắng P1 vs P2 và xác nhận cả **3 điều kiện thắng** đều xuất hiện tự nhiên trong phân phối kết quả.
3. **`tests/assets-audit.test.ts` (Kiểm toán Asset & Âm thanh iOS):**
   - Mọi file trong `client/public/assets/sfx/` là `.mp3` hợp lệ (> 0 byte), **0 file `.ogg`/`.wav`**.
   - Tổng dung lượng `client/public/assets/` **`<= 3.5 MB`**.
   - Quét source `client/src/` & `shared/`: **0 emoji Unicode** trong chuỗi UI/thẻ/log, **0 chuỗi `pixelfx_raw`**, **0 URL CDN/font ngoài bắt buộc**.
   - `vfx-manifest.json` khớp kích thước thực tế từng file WebP (chia hết cho `cols` và `rows`).
4. **`tests/cleanup-leak.test.ts` (Kiểm tra dọn phòng & timer):**
   - Tạo `25` phòng `DuelRoom` song song, chơi một số lượt có đồng hồ `45s`, giả lập disconnect & đóng toàn bộ phòng.
   - Xác nhận `RoomManager.roomCount === 0`, `activeTimers === 0` và không còn handle rò rỉ.
