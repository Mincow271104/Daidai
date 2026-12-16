# DaiDai 2.0 — Tóm tắt Kiểm kê Chức năng & Kế hoạch Chụp ảnh Nộp bài (Executive Summary)

- **Ngày kiểm kê:** `2026-12-16` (Asia/Taipei)
- **Phạm vi dự án:** Academic course prototype — chưa phát hành công khai, phục vụ trình bày & đánh giá môn học (hạn nộp PDF tiếng Anh: `2026-12-21` trước `23:59` Taipei).
- **Code Baseline chính thức được chọn:** [`fix/ai-chat-reasoning-output-regression`](https://github.com/Mincow271104/Daidai/tree/fix/ai-chat-reasoning-output-regression) @ [`fbc30f3bae85e19a590c702c534aa58d9c3050a7`](https://github.com/Mincow271104/Daidai/commit/fbc30f3bae85e19a590c702c534aa58d9c3050a7) *(đã kế thừa toàn bộ bản vá độ trễ/Fields từ `bbe91095b837626d1a3a1f9a72cda1995efeff8f` và bổ sung bản vá `AI Chat Reasoning` Pass 1 có cấu trúc)*.
- **Trạng thái GitHub Actions CI & Build trên `fbc30f3`:**
  - Ubuntu CI Run [`49696281963`](https://github.com/Mincow271104/Daidai/actions/runs/49696281963): **`completed / success`** (`1m27s`, **`156/156`** unique automated assertions PASS + `tsc` + `21/21` `expo-doctor` + `expo install --check` + `expo config`).
  - Unsigned iOS IPA Run [`49696529889`](https://github.com/Mincow271104/Daidai/actions/runs/49696529889): **`completed / success`** (`7m52s`, `daidai-ipa` `16953318299`, `daidai.ipa` `13,828,541` bytes, SHA-256 `544D9A360E644B887E6F07EAAF142C0209BA71A9630D3CDF5CCF77D8CF7E5C59`, `CODESIG_COUNT=0` unsigned).

---

## 1. Tổng số Chức năng (Giải thích rõ L1 / L2 / L3 / L4)

> **"Tổng số chức năng" không phải 6 tab, và cũng không thổi phồng bằng cách đếm từng nút bấm.** Theo chuẩn kiểm kê 4 tầng trong [`feature_inventory.csv`](./feature_inventory.csv):
> - **Headline Count — `42` chức năng cấp L2 (Distinct User-Facing Features):** là 42 tác vụ độc lập mà người dùng cuối thực sự sử dụng được trên app (ví dụ: *phân tích giọng nói Home*, *dịch hội thoại 2 chiều*, *AI Chat Reasoning 2 lượt*, *ôn thi FSRS offline*, *sao lưu SHA-256*).
> - **Không tính vào con số `42`:** `8` nhóm công cụ dev/CLI (`run-ai-eval.ts`, `benchmark-audio-pipeline.ts`, CI/IPA workflows), hạ tầng ngủ đông (`server/` GPU cũ, `cloudflare-worker/`), `5` hàm AI cũ không có UI gọi (`analyzeChunks`, `generateQuests`, v.v.), và tính năng mới chỉ nằm trên giấy (`UX-P2..P4`).

| Chỉ số Kiến trúc & Chức năng | Số lượng xác minh | Ghi chú phạm vi |
|---|---|---|
| **L1 — Nhóm năng lực sản phẩm (Capability Areas)** | **`9`** | `HOME` (4), `CONV` (6), `CHAT` (5), `VOCAB` (6), `QUEST` (4), `FIELD` (4), `SET` (7), `ANLYT` (3), `SYS` (3) |
| **L2 — Chức năng người dùng phân biệt (Headline)** | **`42`** | Gồm `29` `IMPLEMENTED — USER REACHABLE`, `11` `IMPLEMENTED — AUTOMATED/MOCK VERIFIED`, `1` `PARTIALLY IMPLEMENTED` (`CONV-03`), `1` `EXPERIMENTAL / NOT ACCEPTED` (`SET-06`) |
| **L3 — Chế độ / biến thể / hành vi con (Sub-features)** | **`115`** | Gồm `58` automated/mock verified, `51` user-reachable, `3` flag OFF (`One-Call`), `2` partial (`CONV-03c`, `QUEST-03d`), `1` unwired (`VOCAB-01d` favorites filter) |
| **L4 — Thành phần điều khiển UI (Interactive Controls)** | **`128`** | Đã đối chiếu handler từng nút/chip/switch/input trên 6 màn hình & 13 modal |
| **Màn hình điều hướng chính (Bottom Tabs)** | **`6`** | `Conversation`, `AiChat`, `Home`, `Vocab`, `Quests`, `Field` (`App.tsx`) |
| **Bề mặt Modal / Bottom Sheet / Dialog** | **`13`** | 12 modal component + inline Add Custom Field modal trong `FieldScreen` |
| **Luồng tác vụ End-to-End của người dùng** | **`16`** | Bao gồm các luồng học tập, dịch nói, chat, quiz FSRS, backup & cài đặt |
| **Hàm AI / Cloud STT phục vụ người dùng (`api.ts`)** | **`13`** | Loại trừ `5` hàm AI cũ không có giao diện gọi |
| **Luồng Offline / Local SQLite** | **`11`** | Quiz FSRS 5 dạng, Practice chủ đề, Review Old, 56 câu Phrasebook, 7 kịch bản Roleplay dựng sẵn, Analytics, Backup SHA-256, WordContext DB |
| **Năng lực nền / Hệ thống (Background / System)** | **`8`** | Bootstrap, FieldStore, LocaleStore, NetworkStore, Smart Notifications, SHA-256 Quota, SHA-256 `/models` Cache, Diagnostics Scrubber |

---

## 2. Phân bố Trạng thái & Mức độ Kiểm chứng (`L2 = 42`)

| Trạng thái / Bằng chứng | Số lượng (`L2`) | Tỷ lệ (`/ 42`) | Ý nghĩa trung thực |
|---|---|---|---|
| `IMPLEMENTED — USER REACHABLE` | `29` | `69.0%` | Có mã nguồn hoàn chỉnh, bấm mở được trên UI |
| `IMPLEMENTED — AUTOMATED/MOCK VERIFIED` | `11` | `26.2%` | Đã có unit/integration test mocked hoặc `node:sqlite` pass |
| `PARTIALLY IMPLEMENTED` | `1` | `2.4%` | `CONV-03` Split-Screen (thiếu `ClickableSentence` & 3 chuỗi `點擊說話` hardcode) |
| `EXPERIMENTAL / NOT ACCEPTED` | `1` | `2.4%` | `SET-06` Cờ thử nghiệm `One-Call` (mặc định OFF, chưa có benchmark giọng thật) |
| **Có test tự động / mocked (`npm test`)** | **`40`** | **`95.2%`** | Chỉ `SYS-01` (TTS) & `SYS-02` (Banner mạng) chưa có unit test riêng |
| **Có kiểm thử trên thiết bị thật (`fbc30f3`)** | **`0`** | **`0.0%`** | **Đang `PENDING`** chờ PO sideload IPA `49696529889` và chạy `PO-RSN-01..08` + `PO-AI-FIX-01..13` |
| **Ảnh màn hình thật hiện có cho `fbc30f3`** | **`0`** | **`0.0%`** | Thư mục `screenshots/Package_1..5` chỉ chứa `README.md`, chưa có file `.png` nào |

---

## 3. Top 12 Chức năng Giá trị nhất để Trình diễn Môn học (Xếp theo Rubric)

1. **`HOME-01` & `HOME-03`** — Thu âm/nhận diện giọng nói & `ConfirmCard` lưu từ vựng có chọn lọc (Chứng minh luồng cốt lõi thực dụng nhất).
2. **`CONV-01` & `CONV-02`** — Phiên dịch hội thoại 2 chiều `Me / Partner` kèm ngữ cảnh 2 lượt, chọn sắc thái `Lịch sự / Thân mật` và phân tích nền Pass 2.
3. **`CHAT-02`** — AI Chat **Reasoning 2 lượt** (bản sửa `fbc30f3`: Pass 1 có cấu trúc + Pass 2 kiểm định độc lập, thẻ Phồn thể Đài Loan, Pinyin 1-1, biến thể, từ vựng then chốt).
4. **`VOCAB-05`** — Chạm/kéo chọn chữ Hán (`ClickableSentence`) mở **`WordContextModal`** giải nghĩa tại ngữ cảnh (local-first + Deep Analyze AI).
5. **`QUEST-01`** — Ôn tập **FSRS offline 100%** với 5 dạng câu hỏi + thanh đánh giá `Hard / Good / Easy` (và tự ghi `Again` khi sai).
6. **`FIELD-01` & `FIELD-04`** — Gợi ý thuật ngữ chuyên ngành (`Information Technology`, `Daily Life`, v.v.) có cache 15 phút, chống lặp scope `domain` và lưu 1 chạm.
7. **`VOCAB-01` & `VOCAB-02`** — Phân tách kho từ vựng **`Giao tiếp` (`communication`) vs `Chuyên ngành` (`domain`)** + lọc chủ đề.
8. **`VOCAB-06`** — Luyện phát âm `SpeakPractice` chấm từng chữ Hán + lưu lịch sử 5 lần gần nhất.
9. **`QUEST-03` & `QUEST-04`** — Nhập vai tình huống Đài Loan (`DialogueModal` 7 kịch bản dựng sẵn offline + tạo kịch bản AI tùy chỉnh).
10. **`SET-01`, `SET-02`, `SET-05`** — Bảo mật BYOK (`expo-secure-store`), thanh quota SHA-256 và màn hình công khai quyền riêng tư Cloud Audio (`2026-12-13.v1`).
11. **`ANLYT-01`, `ANLYT-02`, `ANLYT-03`** — Bảng thống kê 7/30 ngày, gợi ý chủ đề yếu nhất & Sao lưu/Khôi phục JSON kiểm tra mã băm SHA-256.
12. **`SET-03`** — Song ngữ toàn app **`Tiếng Việt` ↔ `English`** (692 khóa dịch đối xứng 100%, giữ nguyên mục tiêu học `zh-TW` Phồn thể).

---

## 4. Rủi ro & Khoảng trống Quan trọng Cần Lưu ý

- **Không có ảnh thật trên repo:** Hiện tại có **`0` ảnh màn hình `.png`** trong repo; PO bắt buộc tự chụp trên iPhone cài IPA `49696529889`.
- **Chưa test thực tế trên iPhone cho `fbc30f3`:** Mọi số `156/156` hiện mới là test tự động/mocked + Ubuntu CI; chưa có bằng chứng 4G/LTE thực địa.
- **Bắt buộc bằng chứng Prompt + Kết quả AI:** Quy chế môn học yêu cầu chụp **cả prompt/input lẫn kết quả sinh ra** (trong app VÀ trong giao diện công cụ AI hỗ trợ code); không có Colab nên dùng link GitHub nhánh `fbc30f3` + CI `49696281963` + video YouTube `<= 3 phút` trên trang 1 PDF.
- **Bảo mật khi chụp ảnh:** Luôn ẩn/không chụp phần chuỗi khóa Gemini API trong Settings; không dùng hội thoại riêng tư thật.
