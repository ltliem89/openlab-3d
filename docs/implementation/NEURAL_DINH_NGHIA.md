# Định nghĩa dự án "Mạng nơ-ron thiết bị liên kết" — BẢN ĐỂ USER CHỌN

- **Ngày:** 01/12/2026 — Làn L6, ma trận 10 agent (kế hoạch 5h, hạn 14:17).
- **Trạng thái:** BẢN ĐỊNH NGHĨA, CHƯA CHỐT. User chọn 1 trong 3 phương án dưới đây (hoặc yêu cầu phương án khác). Không phương án nào được tự chốt thay user.
- **Bối cảnh:** Sau kế hoạch 5h (V53+V54 + chuẩn bị đẩy V6–V54), user muốn chuyển sang dự án mới mà user gọi là "mạng nơ-ron thiết bị liên kết". User nói có "nhiều GG Studio Pro, mô hình Neon mạnh mẽ và skill 3 trên trình duyệt" và nghĩ nếu liên kết được sẽ rút ngắn thời gian. Ý nghĩa chính xác của dự án này user chưa trả lời — bản này đưa ra 3 cách hiểu cụ thể để user chọn.
- **Tài nguyên user đang có (đã nghiên cứu, xem §4):** nhiều tài khoản Google AI Studio Pro (→ nhiều API key Gemini) + mô hình Gemini 4 Neon + Skills trong Chrome. Cách nối từng tài nguyên vào từng phương án ghi ở §4.3.
- **Lưu ý đọc:** Giá tiền VND là ƯỚC TÍNH (cần báo giá lại ở cửa hàng); giá API tính bằng USD, quy đổi ~25.000 đ/USD. Các con số kỹ thuật (độ chính xác, dung lượng mô hình) đều có nguồn ở §7, không tự bịa.

---

## Phương án A — AI học từ cảm biến ESP32 nối mạng (mô hình trung tâm)

**Mô tả.** Nhiều node ESP32 đặt ở các vị trí khác nhau trong lớp/trường (bàn thí nghiệm, cửa sổ, hành lang, ngoài sân), mỗi node đọc cảm biến thật (nhiệt độ, độ ẩm, ánh sáng, rung, khoảng cách…) rồi gửi dữ liệu qua Wi-Fi về một máy chủ chung (laptop của thầy hoặc Raspberry Pi). Một mạng nơ-ron trên máy chủ học từ toàn bộ dữ liệu của mọi node để làm một việc mà một cảm biến đơn lẻ không làm được: ví dụ phát hiện bất thường (phòng học nóng lên bất thường, bàn thí nghiệm rung lạ), dự đoán xu hướng (nhiệt độ lớp sẽ tăng bao nhiêu sau 30 phút nữa), hoặc phân loại trạng thái (phòng đang ồn ào / yên tĩnh / có người ra vào). Học sinh nhìn thấy dữ liệu thật của chính trường mình chạy qua mô hình và ra quyết định. Đây là kiến trúc "edge gửi dữ liệu, cloud học" — đơn giản nhất trong 3 phương án, và là cách các hệ thống IoT thật vẫn làm.

**Thiết bị cần.**
- 5 node ESP32 DevKit (mỗi node ~1 board + 2–3 cảm biến): cảm biến nhiệt độ/độ ẩm DHT22, cảm biến ánh sáng BH1750, cảm biến rung MPU6050, cảm biến khoảng cách HC-SR04 (tùy node). 5 node là số tối thiểu để thấy được "mạng" học từ nhiều nguồn; 2 node chỉ đủ làm demo.
- 1 máy chủ: dùng luôn laptop của thầy (khuyến nghị cho buổi đầu) hoặc Raspberry Pi 4 nếu muốn máy chủ chạy 24/7.
- Nguồn 5V cho mỗi node (củ sạc điện thoại cũ dùng được), dây nối, breadboard. Wi-Fi của trường (hoặc hotspot điện thoại khi demo).

**Mô hình học máy chạy ở đâu.** Trên máy chủ (laptop/Raspberry Pi), bằng Python (TensorFlow/Keras hoặc scikit-learn). ESP32 chỉ đo và gửi số liệu thô, không chạy mô hình. Mô hình khởi đầu là mạng nơ-ron nhỏ (MLP vài chục nơ-ron) hoặc autoencoder phát hiện bất thường — huấn luyện trong vài phút trên laptop. Về sau có thể đưa mô hình nhỏ xuống ESP32 (TinyML) khi đã ổn.

**Dữ liệu thu thập ra sao.** Mỗi node gửi 1 bản ghi mỗi 5–10 giây qua MQTT hoặc HTTP về máy chủ (thời gian, mã node, nhiệt độ, độ ẩm, ánh sáng, rung). Máy chủ lưu thành file CSV. Một buổi học thu được ~5 node × 360 bản ghi/giờ ≈ 1.800 dòng — đủ để huấn luyện mô hình phát hiện bất thường đơn giản. Dữ liệu "bất thường" được tạo bằng cách tác động thật: học sinh thổi hơi nóng vào cảm biến, che cảm biến ánh sáng, gõ bàn — mô hình học đâu là bình thường, đâu là lạ. Không cần thu thập nhiều ngày mới bắt đầu được.

**Demo đầu tiên làm được trong 1 buổi (2–3 giờ).** 2 node ESP32 (1 trong lớp, 1 ngoài hành lang) gửi nhiệt độ/độ ẩm về laptop; màn hình vẽ 2 đường biểu đồ trực tiếp; mô hình autoencoder đã huấn luyện trước bằng dữ liệu 1 giờ chạy và báo "BẤT THƯỜNG" khi học sinh úp tay làm nóng cảm biến hoặc thổi hơi vào. Học sinh tự tay tạo ra bất thường và thấy mô hình bắt được ngay — đó là khoảnh khắc "à, AI học từ cảm biến thật".

**Chi phí ước tính.** 5 node × ~340.000 đ (ESP32 ~150.000 + cảm biến ~90.000 + nguồn/dây/breadboard ~100.000) ≈ 1.700.000 đ; máy chủ dùng laptop sẵn có → 0 đ (Raspberry Pi 4 nếu mua thêm ~1.500.000 đ). Tổng buổi đầu (2 node demo): ~700.000 đ; đủ 5 node: ~1.700.000–3.200.000 đ. API Gemini/Neon (nếu dùng để phân tích, giải thích dữ liệu bằng tiếng Việt): trả theo token, ~75.000 đ/1 triệu token input, ~375.000 đ/1 triệu token output — một buổi phân tích vài chục nghìn token chỉ tốn vài nghìn đồng.

**Rủi ro lớn nhất.** Wi-Fi trường yếu, chập chờn hoặc chặn cổng MQTT — node mất kết nối thì không có dữ liệu, mô hình đói. Cách giảm: demo đầu dùng hotspot điện thoại; code ESP32 tự lưu dữ liệu vào thẻ nhớ/SPIFFS khi mất mạng rồi gửi bù sau. Rủi ro thứ hai: cảm biến rẻ tiền nhiễu nhiều (DHT22 sai số ±0,5 °C) — mô hình học cả nhiễu nếu không lọc trước.

---

## Phương án B — Các thiết bị tự liên kết thành mạng mesh, chia sẻ mô hình cho nhau

**Mô tả.** Không có máy chủ trung tâm. Các node ESP32 tự tìm nhau và nối thành mạng lưới (mesh) không cần Wi-Fi/router: node này chuyển tiếp tin cho node kia, node chết thì mạng tự lành bằng đường khác. Mỗi node vừa đo cảm biến vừa học một mô hình nhỏ ngay trên chip của mình (học liên bang — federated learning / TinyML): thay vì gửi dữ liệu thô về trung tâm, các node chỉ gửi cho nhau "trọng số mô hình" (vài KB), rồi mỗi node gộp trọng số của các node khác vào mô hình của mình — cả mạng cùng khôn lên mà không ai phải gửi dữ liệu gốc đi. Đây là kiến trúc khó nhất, mới nhất (nghiên cứu TinyFed 2025 chạy thật trên 3 ESP32, đạt 99,5% phát hiện bất thường với mô hình <100 KB), và cũng là kiến trúc "thiết bị liên kết lại với nhau" theo đúng nghĩa đen nhất — không qua trung tâm nào cả.

**Thiết bị cần.**
- 5 node ESP32 (khuyến nghị ESP32-S3, RAM lớn hơn, dễ chạy mô hình hơn ESP32 thường): mỗi node + cảm biến nhiệt độ/độ ẩm DHT22 + MPU6050 (rung) + đèn LED RGB để hiển thị trạng thái học.
- Nguồn điện lưới cho mỗi node (node chuyển tiếp tin phải thức liên tục, không ngủ sâu được — pin không chịu nổi quá vài giờ).
- 1 node cầu nối (bridge): một node trong mesh đồng thời nối Wi-Fi để đưa kết quả lên laptop hiển thị — nếu không có node này thì mạng chạy "mù" (chỉ các node biết với nhau, người ngoài không thấy gì).

**Mô hình học máy chạy ở đâu.** Trên từng thiết bị (on-device). Mỗi node chạy một mạng nơ-ron rất nhỏ bằng TensorFlow Lite Micro (ví dụ 4 đầu vào — nhiệt độ, độ ẩm, rung, ánh sáng — 3 lớp ẩn 16/8/4 nơ-ron, 2 đầu ra "bình thường/bất thường", theo đúng thiết kế TinyFed đã công bố). Huấn luyện cục bộ trên node bằng dữ liệu của chính nó; mỗi vòng, các node trao đổi trọng số (hoặc chỉ phần đầu phân loại ~231 tham số, ~1,2 KB như nghiên cứu MDPI 2026) rồi tính trung bình (FedAvg) để ra mô hình chung. Laptop/Neon chỉ đóng vai trò quan sát và hỗ trợ viết code, không phải trung tâm học.

**Dữ liệu thu thập ra sao.** Dữ liệu KHÔNG rời khỏi node (đó chính là điểm hay của học liên bang: riêng tư theo thiết kế). Mỗi node tự ghi dữ liệu cảm biến của mình vào bộ nhớ trong, tự huấn luyện, rồi chỉ gửi trọng số mô hình qua mesh (ESP-NOW hoặc painlessMesh) cho các node khác. Một "vòng học" (round) kéo dài vài phút: đo → học cục bộ → gửi trọng số → nhận trọng số → gộp → lặp lại. Người xem theo dõi qua node cầu nối: độ chính xác của mô hình chung tăng dần theo từng vòng.

**Demo đầu tiên làm được trong 1 buổi (3–4 giờ).** 3 node painlessMesh đặt ở 3 góc phòng tự tìm nhau không cần router (màn hình laptop qua node cầu nối hiện sơ đồ mạng sống); mỗi node học "nhiệt độ bình thường của góc mình"; sau đó tắt 1 node giữa chừng — mạng tự lành, 2 node còn lại vẫn trao đổi trọng số và mô hình chung vẫn chạy. Học sinh thấy 2 thứ cùng lúc: mạng tự chữa lành + mô hình học chung mà không cần máy chủ.

**Chi phí ước tính.** 5 node ESP32-S3 × ~400.000 đ (board S3 ~220.000 + cảm biến ~90.000 + nguồn/dây ~90.000) ≈ 2.000.000 đ; node cầu nối dùng 1 trong 5 node đó, không tốn thêm. Tổng ~2.000.000 đ (không cần Raspberry Pi, không cần máy chủ). Chi phí API Neon: chỉ dùng để hỗ trợ viết/debug code mesh — vài chục nghìn token/buổi, vài nghìn đồng.

**Rủi ro lớn nhất.** Độ khó kỹ thuật cao nhất trong 3 phương án — đây là đề tài nghiên cứu 2025, không phải bài tập phổ thông thông thường. Debug mạng không dây "mù" rất khó (không thấy được node nào đang làm gì khi mất kết nối), RAM ESP32 chật (mô hình phải <100 KB, huấn luyện trên chip chậm — một vòng học có thể mất phút), và dữ liệu mỗi node khác nhau (góc nắng vs góc mát) khiến mô hình chung học lệch (vấn đề non-IID trong học liên bang). Khả năng cao buổi đầu chỉ demo được "mesh chạy + trao đổi trọng số", còn "mô hình chung chính xác hơn mô hình riêng" phải mất vài buổi mới chứng minh được. Nếu mục tiêu là có sản phẩm chạy được nhanh thì đây là phương án rủi ro nhất.

---

## Phương án C — Mạng nơ-ron mô phỏng thiết bị thí nghiệm trong OpenLab 3D (đề xuất của L6)

**Mô tả.** Không mua phần cứng nào. Thay vào đó, đặt một mạng nơ-ron vào bên trong phòng thí nghiệm ảo OpenLab 3D mà user đã có: mạng này học cách "thiết bị thí nghiệm hành xử" — ví dụ nhìn cách học sinh nối mạch thì dự đoán đèn sẽ sáng hay không, sáng bao nhiêu %; nhìn cách học sinh đặt bình, đun dung dịch thì dự đoán nhiệt độ sau 1 phút. Dữ liệu huấn luyện sinh ra từ chính bộ giải mạch/định luật vật lý đã có trong OpenLab (solver là "sự thật", sinh bao nhiêu dữ liệu cũng được, miễn phí) + nhật ký thao tác thật của học sinh khi dùng lab. Mạng nơ-ron không thay thế solver — nó là "bạn cùng học" chạy song song: đoán trước kết quả để học sinh so sánh với kết quả thật, và nhận ra kiểu sai phổ biến của học sinh (ví dụ cứ nối sai cực đèn) để gợi ý đúng lúc. Đây là phương án duy nhất trong 3 phương án biến OpenLab 3D thành sản phẩm mới ngay, thay vì xây một dự án phần cứng song song.

**Thiết bị cần.** Không cần thiết bị vật lý nào. Cần: máy tính chạy OpenLab 3D (đã có), thư viện TensorFlow.js (chạy ngay trong trình duyệt, miễn phí, mã nguồn mở) hoặc ONNX Runtime Web. Dữ liệu huấn luyện sinh bằng script trên máy chủ này (chạy solver hàng nghìn lần với các thông số khác nhau, ghi lại đầu vào → đầu ra).

**Mô hình học máy chạy ở đâu.** Trong trình duyệt của học sinh (TensorFlow.js — mô hình vài chục KB tải cùng trang lab), hoặc trên máy chủ Vercel nếu muốn mô hình lớn hơn. Huấn luyện làm trước (offline): script Python huấn luyện MLP nhỏ từ dữ liệu do solver sinh ra, xuất ra định dạng TF.js, nhúng vào lab. Học sinh dùng lab càng nhiều, nhật ký thao tác càng dày thì mô hình càng được huấn luyện lại tốt hơn (vòng lặp cải thiện theo từng đợt, không cần học trực tiếp trên máy học sinh).

**Dữ liệu thu thập ra sao.** Hai nguồn. (1) Dữ liệu tổng hợp: chạy solver hiện có với hàng nghìn cấu hình mạch/thí nghiệm khác nhau (công tắc đóng/mở, điện trở to/nhỏ, vị trí dây…) và ghi kết quả — nguồn này vô hạn, sạch, miễn phí, có ngay trong ngày đầu. (2) Dữ liệu thật: nhật ký thao tác ẩn danh của học sinh trong lab (chuỗi thao tác nào dẫn tới đúng/sai, mất bao lâu, sai ở bước nào) — nguồn này phải chờ có học sinh dùng thật mới có, nhưng chính nó mới dạy mô hình "học sinh thường sai ở đâu" mà solver không biết.

**Demo đầu tiên làm được trong 1 buổi (2–3 giờ).** Huấn luyện một MLP nhỏ trong trình duyệt để dự đoán mạch đèn WF-05: học sinh chọn công tắc K và điện trở, chưa bấm "chạy", mô hình hiện ngay "Dự đoán: đèn sáng 70%" — rồi học sinh bấm chạy, solver thật cho kết quả, màn hình so sánh dự đoán của mạng nơ-ron với kết quả thật. Học sinh thấy AI "đoán" được vật lý — và thấy cả lúc nó đoán sai (sai số vài %) để hiểu mạng nơ-ron chỉ là xấp xỉ, còn định luật vật lý mới là chuẩn.

**Chi phí ước tính.** 0 đồng phần cứng. TensorFlow.js miễn phí. API Gemini/Neon (nếu dùng để sinh kịch bản thí nghiệm, viết code huấn luyện, giải thích dự đoán bằng tiếng Việt): ~75.000 đ/1 triệu token input, ~375.000 đ/1 triệu token output — một buổi làm việc nặng vài trăm nghìn token tốn vài chục nghìn đồng. Chi phí thật duy nhất là thời gian: ~1 buổi cho demo đầu, ~1–2 tuần cho bản tích hợp gọn vào lab.

**Rủi ro lớn nhất.** Mạng nơ-ron chỉ là xấp xỉ — nó sẽ đoán sai trong những trường hợp lạ, và nếu hiển thị không cẩn thận thì học sinh sẽ tin dự đoán sai thay vì tin định luật vật lý (lỗi sư phạm nặng nhất của phương án này). Cách giảm bắt buộc: solver luôn là "sự thật cuối cùng", dự đoán của mạng nơ-ron phải ghi rõ là "dự đoán (có thể sai)" và luôn đối chiếu với kết quả solver ngay sau đó; không bao giờ dùng dự đoán NN để chấm điểm học sinh. Rủi ro thứ hai: dữ liệu thật (nhật ký học sinh) chưa có — trước khi có học sinh dùng thật, mô hình chỉ học được từ dữ liệu tổng hợp, giá trị sư phạm còn hạn chế.

---

## §4 — Cách nối tài nguyên AI user đang có (chỉ nghiên cứu, không hỏi key)

### 4.1 Google AI Studio Pro (nhiều tài khoản) — nối được bằng API key, từ máy chủ này

Google AI Studio là nơi tạo **Gemini API key**: đăng nhập aistudio.google.com → "Get API key" → "Create API key" (key gắn với một Google Cloud project). Từ đó gọi mô hình bằng SDK chính thức `@google/genai` (JavaScript/TypeScript, cần Node 20+) hoặc `google-genai` (Python), hoặc gọi REST trực tiếp tới `generativelanguage.googleapis.com` với header `x-goog-api-key`. Key đọc từ biến môi trường `GEMINI_API_KEY` — không nhúng key vào code trình duyệt, không đưa key vào chat, chỉ giữ phía server (nguyên tắc an toàn của Google).

- **Dùng được từ máy chủ này không?** Có. Máy chủ này có Node và mạng internet, cài SDK rồi gọi API là chạy. Việc cần làm chỉ là: user tự tạo key trong AI Studio của mình, đưa key vào kho khóa an toàn (Secure Vault) của Muse — Muse sẽ dùng key đó qua kết nối đã phê duyệt, không bao giờ hiện key ra ngoài. **Tuyệt đối không gửi key qua chat.**
- **Nhiều tài khoản để làm gì?** Mỗi tài khoản tạo key riêng, mỗi key có quota (giới hạn số request) riêng. Có nhiều key thì xoay vòng: key này hết quota giờ thì dùng key khác — nhân quota lên theo số tài khoản. Đây là lợi thế thật của user so với chỉ có 1 tài khoản. Lưu ý: key tạo từ 28/05/2026 là auth key gắn với service account; từ 20/10/2026, API từ chối key chuẩn không đặt giới hạn — key nào dùng cũng cần đặt giới hạn (restrict) trong Google Cloud cho đúng API Generative Language.
- **Gói miễn phí vs trả phí:** nhiều model Gemini có gói miễn phí (giới hạn thấp; nội dung gửi qua gói miễn phí có thể được Google dùng để cải thiện sản phẩm). Bật thanh toán thì lên gói trả phí theo token, không dùng dữ liệu để train. Với dự án này, gói miễn phí đủ cho demo; trả phí chỉ cần khi chạy nhiều.

### 4.2 "Mô hình Neon" — ĐÃ XÁC MINH: Gemini 4 Neon, model ID `gemini-4-neon`

Tìm kiếm đã xác minh bằng blog chính thức của Google (ra mắt 18/11/2026): "Neon" mà user nhắc tới chính là **Gemini 4 Neon** — model tầm giữa trong họ Gemini 4: Hydrogen (nhanh, rẻ) → Neon (sâu + hiệu quả) → Carbon (sâu nhất, đắt nhất). Thông số đã kiểm chứng:

| Hạng mục | Gemini 4 Neon |
|---|---|
| Model ID để gọi API | `gemini-4-neon` |
| Giá API (Standard, trả phí) | $3 / 1 triệu token input; $15 / 1 triệu token output; input đã cache $0,15 (giảm 95%) |
| Context | 1 triệu token |
| Mức suy luận (thinking) | 4 mức: low / medium / high / xhigh |
| Gói miễn phí | KHÔNG có — chỉ dùng được qua paid tier |
| Dùng ở đâu | Gemini API trong Google AI Studio (paid tier), Google Antigravity (thuê bao Pro/Ultra), app Gemini (Pro/Ultra) |
| Điểm mạnh theo Google | Nhiệm vụ phức tạp, tần suất cao: code, nghiên cứu, tài liệu, khoa học; rẻ hơn Carbon ~32% chi phí mỗi task ở mức thinking mặc định; #1 Coding Agent Index (58,6%), Intelligence Index 61 |

- **Cách xác minh (user tự kiểm tra trong 1 phút, không cần gửi gì cho ai):** mở Google AI Studio → ô chọn model → tìm "Gemini 4 Neon" hoặc gõ model ID `gemini-4-neon`; hoặc mở Antigravity → model dropdown → thấy "Neon". Nếu thấy tên đó thì đúng là model này. Nếu trong AI Studio của user không thấy Neon thì có thể tài khoản đó chưa bật paid tier (Neon không có free tier) — đó cũng là thông tin quan trọng để chốt.
- **Neon dùng vào đâu trong 3 phương án:** A — phân tích dữ liệu cảm biến, giải thích bất thường bằng tiếng Việt, viết code huấn luyện; B — viết/debug code mesh + học liên bang (phần khó nhất, cần model code giỏi — đúng sở trường #1 Coding Agent của Neon); C — sinh kịch bản thí nghiệm, viết code huấn luyện TF.js, giải thích dự đoán cho học sinh. Trong cả 3 phương án, Neon chạy trên máy chủ/laptop (qua API), KHÔNG chạy trên ESP32 (ESP32 không đủ sức chạy model lớn).

### 4.3 "Skill trên trình duyệt" — khớp nhất: Skills in Chrome (không phải API, không nối bằng code được)

Google ra mắt **Skills trong Chrome** ngày 14/04/2026: khi dùng Gemini trong sidebar Chrome, user viết một prompt rồi bấm "Save this prompt as a Skill" — prompt đó thành một "Skill" lưu trong thư viện Skills, lần sau chỉ cần gõ `/` trong sidebar Gemini rồi chọn Skill là chạy lại, có thể chạy trên nhiều tab cùng lúc. Google có sẵn thư viện Skill mẫu (so sánh giá, tóm tắt tài liệu, tính macro món ăn…); user tự tạo Skill của mình cũng được. "Skill 3 trên trình duyệt" của user rất có thể là 3 Skill đã lưu kiểu này.

- **Sự thật quan trọng: Skills trong Chrome là bookmark prompt, không phải API.** Không có cách nào để một chương trình trên máy chủ này "gọi" Skill trong Chrome của user — Skill chỉ chạy khi user tự mở sidebar Gemini và gõ `/`. Vì vậy Skill KHÔNG giúp Muse chạy nhanh hơn theo kiểu nối hệ thống; nó chỉ giúp chính user làm nhanh hơn (bấm 1 lần thay vì gõ lại prompt dài).
- **Vậy dùng Skill vào dự án này thế nào?** Viết sẵn 3 Skill hữu ích cho dự án (ví dụ Skill "Giải thích dữ liệu cảm biến", Skill "Review code ESP32", Skill "Tóm tắt log thí nghiệm") để user bấm 1 lần trong lúc làm việc — đó là cách dùng đúng của nó. Không nên kỳ vọng Skill thay cho API key.
- **Khả năng khác (ít khớp hơn):** 90 skill custom Antigravity mà user đã cài (trong Muse, không phải trên trình duyệt) — những skill này Muse đã dùng được, không cần nối thêm.
- **Cách xác minh (user tự kiểm tra):** mở Chrome → mở sidebar Gemini → gõ `/` → danh sách Skill hiện ra, chụp lại tên 3 Skill. Nếu danh sách trống thì "skill 3" là thứ khác, cần user mô tả lại.

### 4.4 Tài nguyên nào nối vào phương án nào

| Tài nguyên | A (ESP32 trung tâm) | B (mesh + học liên bang) | C (NN trong OpenLab) |
|---|---|---|---|
| API key Gemini (nhiều TK) | Phân tích + giải thích dữ liệu cảm biến | Viết/debug code mesh, code học liên bang | Sinh kịch bản, viết code huấn luyện, giải thích dự đoán |
| Gemini 4 Neon | Chạy trên máy chủ, đọc dữ liệu theo lô | Hỗ trợ code (sở trường #1 Coding Agent) | Review mô hình, sinh dữ liệu test |
| Skills trong Chrome | Skill "giải thích biểu đồ cảm biến" cho user bấm 1 lần | Skill "review code ESP32" | Skill "tóm tắt log thí nghiệm" |
| Lưu ý nối | Key để phía server (Secure Vault), không nhúng vào web | Neon không chạy trên ESP32 được | TF.js chạy trong trình duyệt, không tốn token API |

---

## §5 — Bảng so sánh 3 phương án

| Tiêu chí | A — ESP32 nối mạng, học ở máy chủ | B — Mesh tự liên kết, học trên thiết bị | C — NN mô phỏng thiết bị trong OpenLab 3D |
|---|---|---|---|
| Ý tưởng cốt lõi | Nhiều cảm biến thật → 1 mô hình chung học ở máy chủ | Thiết bị tự nối mạng, tự học, chỉ chia sẻ trọng số | NN học cách thiết bị ảo hành xử, đoán trước kết quả thí nghiệm |
| Phần cứng | 5 node ESP32 + cảm biến + laptop sẵn có | 5 node ESP32-S3 + cảm biến (cần nguồn điện lưới) | Không cần phần cứng |
| Chi phí ước tính | ~1,7–3,2 triệu đ | ~2,0 triệu đ | 0 đ phần cứng (+ vài chục nghìn đ token API/buổi) |
| Demo đầu trong 1 buổi | 2 node, biểu đồ live + báo bất thường khi thổi hơi nóng | 3 node tự nối mesh, tắt 1 node mạng tự lành | MLP dự đoán đèn sáng bao nhiêu % trước khi chạy solver |
| Độ khó kỹ thuật | Thấp nhất (kiến trúc IoT chuẩn) | Cao nhất (mesh + học liên bang trên vi điều khiển) | Trung bình (TF.js + dữ liệu do solver sinh) |
| Thời gian tới bản chạy được | 1 buổi demo; 1–2 tuần bản ổn | Vài buổi mới chứng minh được "học chung tốt hơn học riêng" | 1 buổi demo; 1–2 tuần tích hợp gọn vào lab |
| Rủi ro lớn nhất | Wi-Fi trường yếu/mất → đói dữ liệu | Debug mesh "mù" khó; RAM chật; dữ liệu các node lệch nhau | NN đoán sai, học sinh tin dự đoán hơn định luật vật lý |
| Giá trị cho học sinh | Thấy AI học từ dữ liệu thật của trường mình | Thấy mạng tự lành + AI học mà không cần máy chủ | Thấy AI "đoán" vật lý + học cách kiểm chứng dự đoán |
| Cần xin phép nhà trường? | Có (đặt thiết bị trong lớp/trường, dùng Wi-Fi) | Có (như A, thêm nguồn điện nhiều điểm) | Không (chỉ phần mềm trong lab đã có) |
| Dùng được tài nguyên sẵn có? | Có (Neon phân tích dữ liệu) | Có (Neon viết code khó) | Có nhiều nhất (Neon + dữ liệu solver sẵn có) |
| Phù hợp thi Sáng kiến ATGT / STEM? | Tốt (dự án IoT thật, đo được) | Tốt nhất về tính mới (học liên bang trên ESP32 còn rất mới ở VN) | Tốt (gắn trực tiếp với OpenLab 3D, sản phẩm dùng được ngay) |

**Nhận xét thẳng của L6:** nếu tiêu chí là "nhanh có thứ chạy được và dùng được ngay cho học sinh" thì C thắng; nếu tiêu chí là "mới nhất, khác biệt nhất để đi thi" thì B thắng nhưng rủi ro cao nhất; A là phương án an toàn nhất, dễ giải thích cho người ngoài nhất ("cảm biến gửi dữ liệu, AI học và báo bất thường"). Cả 3 đều dùng được Neon + API key; không phương án nào "nối" được Skills trong Chrome bằng code (xem §4.3).

---

## §6 — Câu hỏi cần user trả lời để chốt (mỗi phương án 1 câu)

- **Nếu chọn A:** User muốn mô hình học để làm gì đầu tiên — phát hiện bất thường (phòng nóng/rung lạ), dự đoán xu hướng (nhiệt độ 30 phút tới), hay phân loại trạng thái phòng (ồn/yên/có người)? (1 việc thôi cho buổi đầu.)
- **Nếu chọn B:** User chấp nhận buổi đầu chỉ demo được "mesh tự nối + tự lành" mà chưa chứng minh được "mô hình chung chính xác hơn" không — hay muốn thấy mô hình chung tốt hơn ngay từ buổi đầu? (Câu này quyết định có làm B hay quay về A.)
- **Nếu chọn C:** User đồng ý nguyên tắc "solver là sự thật, NN chỉ là dự đoán (có thể sai), không dùng NN để chấm điểm" không — và muốn NN dự đoán thí nghiệm nào đầu tiên (mạch đèn WF-05, đun dung dịch WF-11, hay thí nghiệm khác)?
- **Câu hỏi chung về tài nguyên (trả lời kèm theo phương án đã chọn):** (1) Mở AI Studio kiểm tra giúp: trong ô chọn model có "Gemini 4 Neon" không, và tài khoản đã bật paid tier chưa? (2) Mở Chrome → sidebar Gemini → gõ `/` → 3 skill trên trình duyệt tên là gì? (3) User có muốn dùng key API qua Secure Vault của Muse không (key không bao giờ hiện ra ngoài), hay user tự giữ key và chỉ dùng Neon bằng tay?

---

## §7 — Nguồn tham khảo (tìm kiếm ngày 01/12/2026)

- Google, "Introducing Gemini 4 Neon" (blog chính thức, 18/11/2026): https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/?linkId=64443115
- Bảng giá Gemini 4 Neon ($3/$15, không free tier, model ID `gemini-4-neon`): https://dev.to/hassann/gemini-4-neon-pricing-3-input-15-output-and-what-a-call-really-costs-5g09
- Cách tạo Gemini API key + SDK `@google/genai`: https://tech-stack.codeamanilabs.org/read/google-ai-studio và https://webauditos.com/guides/gemini-api-key
- Tạo key, giới hạn key, dùng từ server: https://unified.to/blog/how_to_get_a_gemini_api_key_and_connect_it_to_your_product và https://zapier.com/blog/gemini-api/
- TinyFed — học liên bang nhẹ trên ESP32 (Wiley 2025): https://onlinelibrary.wiley.com/doi/10.1002/itl2.70061
- Học liên bang TinyML phân loại âm thanh, 5 node ESP32 qua MQTT: https://www.mdpi.com/1424-8220/26/9/2854
- Kiến trúc lai edge-cloud ESP32 + OTA: https://siliconwit.com/learn/edge-ai-tinyml/edge-cloud-hybrid-architecture/
- Các lựa chọn mesh ESP32 (ESP-WIFI-MESH, painlessMesh, ESP-NOW): https://www.offlineprotocol.com/learning/embedded/esp32-mesh-network-options và https://learn.lonelybinary.com/esp32/esp-wifi-mesh
- Skills trong Chrome (PCWorld, 14/04/2026): https://www.pcworld.com/article/3114173/geminis-skills-save-typing-ai-prompts-over-and-over.html và https://techcrunch.com/2026/04/14/google-adds-ai-skills-to-chrome-to-help-you-save-favorite-workflows/

---
*Bản này do L6 (ma trận 10 agent) soạn. Chưa chốt phương án nào. User chọn A, B hay C (hoặc phương án khác) thì vòng sau triển khai theo lựa chọn đó.*
