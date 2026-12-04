# ClipPilot Studio: Từ chụp sản phẩm đến bộ nội dung nhiều phiên bản

NCKU · P16157038 · Thạc sĩ năm nhất ngành Hệ thống · 陳世豐

Bản chạy công khai: [ClipPilot Studio](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site)

Mã nguồn và hướng dẫn chạy: [GitHub · clippilot-studio-final](https://github.com/p16157038-max/clippilot-studio-final)

## Tóm tắt

ClipPilot Studio giải quyết sự rời rạc giữa dữ liệu sản phẩm, chụp ảnh, lựa chọn hình ảnh và giao tệp của cửa hàng nhỏ. Ứng dụng kết nối Wiki thương hiệu, ba hướng kể chuyện, hướng dẫn chụp, biên tập cảnh, Creative Lab và bộ nội dung trên cùng một dự án. Sau khi xác nhận sự thật và ảnh, người dùng thử đẩy máy vào, kéo ra, lia ngang, mờ dần và thời lượng theo nhịp trong bản nháp riêng; xem A/B đồng bộ rồi chủ động áp dụng một cảnh hoặc toàn bộ sau khi bản gốc được sao lưu. Đạo diễn nguyên bản PIP 小拍 có hai bộ hoạt ảnh 2D, mỗi bộ sáu khung, cùng tính năng đọc bằng giọng trình duyệt chỉ bắt đầu khi người dùng bấm nút. ID nguồn, ảnh, phụ đề, phiên bản và hash liên kết các quyết định với tệp giao. Tổng cộng 89 kiểm tra frontend và 55 kiểm tra backend mới nhất đạt, tức 144 kiểm tra. Năm video từ trình duyệt được giải mã đầy đủ; video Creative Lab có kích thước 720×1280, 24fps, 575 khung và hash tệp/snapshot khớp. Mô hình thật, camera vật lý và hiệu quả với người dùng vẫn cần kiểm chứng riêng. Đóng góp là đưa thử nghiệm hình ảnh có thể so sánh và khôi phục vào quy trình sản xuất có căn cứ và truy vết.

## 1. Bối cảnh và lý do thiết kế lại

Cửa hàng nhỏ có điện thoại và sản phẩm nhưng thiếu người lên ý tưởng, chụp và dựng. Một đoạn quảng cáo chưa giải quyết được mở đầu, ảnh cần chuẩn bị, thời điểm xuất hiện giá và bố cục cho từng nơi trưng bày. Khi công việc rời rạc giữa chat, album, phần mềm dựng và thư mục, sửa nội dung dễ làm lệch giá, chữ và ảnh; có video vẫn chưa có bộ giao hoàn chỉnh.

Nguyên mẫu cũ đã có chỉnh năm cảnh, xem trước, phiên bản và tải JSON/SRT, nhưng video do chương trình khác tạo riêng; thay đổi của người dùng chưa đi thẳng tới video mới. Dữ liệu cũng là bộ minh họa cố định. Chỉ cải thiện biểu mẫu hay thêm một nhân vật đẹp vẫn chưa nối được vật liệu tại hiện trường với kết quả thực tế.

Vì vậy, thiết kế lấy nhiệm vụ đầy đủ làm trung tâm: lập thương hiệu và câu chuyện, chuyển thành chỉ dẫn chụp, đưa ảnh riêng trở lại biên tập, so sánh chuyển động/thời lượng rồi đóng gói nhiều bản. Khi ảnh và chữ đã đúng, người làm vẫn phải quyết định hình di chuyển thế nào, mỗi cảnh dừng bao lâu và phương án nào nên giữ. Creative Lab đưa các quyết định ấy vào bản nháp có thể bỏ và phần xem so sánh cùng cảnh. Nhân vật và giao diện hỗ trợ nhận diện, phân cấp thông tin; dòng dữ liệu, ảnh và tệp thật là căn cứ nghiệm thu.

## 2. Đối tượng và tình huống ứng dụng

Đối tượng là chủ cửa hàng hoặc người phụ trách nội dung chưa có đội dựng chuyên trách. Từ trang studio, người dùng tạo dự án bằng thương hiệu, sản phẩm, giá, đối tượng và giọng văn. Ứng dụng tạo facts và quy tắc sáng tạo cho dự án đó, không tự đưa ảnh đồ uống mẫu vào sản phẩm riêng. Tám dự án gần nhất được lưu trong thư viện cục bộ để tiếp tục chiến dịch.

Ví dụ, cửa hàng quảng bá sản phẩm mới trước tiên xác nhận giá/thông tin trong Wiki, sau đó so sánh hướng giới thiệu, cảm quan và lựa chọn theo giá. Sau khi chọn, huấn luyện viên chụp hướng dẫn từng cảnh về chủ thể, bố cục, ánh sáng, giữ máy và chỗ cho phụ đề. Người dùng chụp theo cẩm nang rồi tải ảnh vào đúng cảnh, hoặc chủ động mở camera để lấy ảnh tĩnh. Trở lại phần biên tập, họ sửa hình, phụ đề Trung phồn thể/Việt và thời lượng. Giao diện có Trung phồn thể và English; chuyển ngôn ngữ giao diện giữ nguyên dữ liệu thương hiệu và phụ đề do người dùng viết, không tạo phụ đề video tiếng Anh.

Trong Creative Lab, người dùng thử hướng chuyển động cho một cảnh hoặc cả phim, chỉnh cường độ, mờ dần và nhịp. Bản gốc và bản nháp chạy theo cùng tiến độ tương đối của một cảnh; bản gốc vẫn giữ thời lượng cũ. Khi áp dụng một cảnh hoặc toàn bộ thay đổi, ứng dụng sao lưu toàn bộ dự án trước. Nếu áp dụng thất bại hoặc bản gốc đã đổi, bản nháp được giữ và nội dung mới hơn không bị ghi đè. Mã nguồn hỗ trợ mở trực tiếp bằng `?view=lab`; trạng thái triển khai bản nâng cấp cần được đối chiếu với hồ sơ phát hành thực tế.

Bộ nội dung chuyển bản gốc thành câu chuyện dọc đầy đủ, bản vuông trọng tâm sản phẩm và câu chuyện thương hiệu ngang. Người dùng xem bố cục, bài đăng và chọn bản cần dựng, rồi tải riêng hoặc tải cả ZIP. Quy trình kết nối việc định chụp gì, chụp ra sao, chỉnh thế nào và giao những tệp nào thành một nhiệm vụ có thể nghiệm thu.

## 3. Kiến thức nguồn và sinh nội dung có kiểm soát

Wiki là trung tâm nội dung. Facts có ID, nội dung, nguồn và trạng thái duyệt; giọng thương hiệu/quy tắc sáng tạo được lưu riêng để cảm giác muốn truyền đạt không biến thành công dụng sản phẩm. Mỗi cảnh trỏ về dữ liệu qua sourceIds và ảnh qua assetId. Khi giá hoặc nguồn thay đổi cần kiểm tra lại, không kế thừa dấu đạt cũ.

Truy xuất dùng so khớp từ vựng để đưa các bản ghi đã duyệt, có kết quả phù hợp vào mô hình. Chưa dùng embeddings hay cơ sở dữ liệu vector. Trường nguồn không có nghĩa chương trình đã tự đọc toàn bộ trang web. Trích dẫn hỗ trợ truy vết; ngữ nghĩa của cả câu vẫn cần kiểm tra.

Ba chiến lược khác nhau về thứ tự và công việc hình ảnh: giới thiệu tạo nhận diện trước; cảm quan mở bằng chi tiết và bối cảnh sống; lựa chọn đưa thông tin/giá sớm hơn. Khi chưa cấu hình mô hình, giao diện ghi rõ bộ máy minh họa cục bộ. Với dịch vụ cục bộ và khóa nhà cung cấp, luồng thật tạo cả ba bản, đánh giá chung, rồi sửa chung một lần nếu cần, tối đa ba yêu cầu. Sửa thủ công, hướng dẫn chụp, Creative Lab, chuyển thể bộ nội dung và dựng lại không gọi mô hình. Lab chỉ đổi thông số trình bày và thời lượng; sự thật, ID cảnh, ảnh, nguồn và nội dung phụ đề được giữ.

Đối thoại mang lịch sử có giới hạn cùng dự án hiện tại, giải thích hướng kể và đề nghị sửa cảnh được chọn. Người dùng xem rồi bấm áp dụng; máy chủ bảo vệ ID cảnh/ảnh, kiểm tra nguồn và định dạng. Thiếu khóa, hết thời gian, JSON lỗi hay kiểm tra cuối không đạt đều báo thật và giữ dự án, không thay bằng câu mẫu rồi gọi là AI thành công.

## 4. Huấn luyện viên chụp: Nối câu chuyện với ảnh thật

ShotCoach đọc phân cảnh đang làm thay vì đưa một bài hướng dẫn nhiếp ảnh rời rạc. Theo mục đích cảnh, tiêu đề và tỷ lệ, hệ thống chọn hướng dẫn bố cục, ánh sáng, ổn định và vùng an toàn. Cảnh thông tin giá, chi tiết, sinh hoạt và kết thương hiệu có cách chụp khác nhau. Đây là quy tắc sáng tạo có thể giải thích, chưa phân tích thành phần trong ảnh hoặc chấm điểm bằng mô hình thị giác.

Người dùng lưu ghi chú từng cảnh và tự xác nhận đã chụp xong. Bộ đếm dựa vào xác nhận đó; ảnh tham khảo không tự biến thành bằng chứng đã thực chụp. Ảnh tải lên giữ dữ liệu gốc. Máy ảnh chỉ xin quyền sau nút mở rõ ràng; nó lấy ảnh đầy đủ vào cảnh được chọn, không ghi âm hay quay video. Đóng màn hình cần dừng luồng; quyền thiết bị và camera thật vẫn cần được kiểm thử riêng.

Cẩm nang ngoại tuyến nhúng ảnh tham khảo, phụ đề, hướng dẫn, thời lượng, nguồn và ghi chú vào một tệp HTML để xem hoặc in tại hiện trường. Vì vậy storyboard trở thành tài liệu hành động để bổ sung ảnh thật. Sau khi chụp, quay lại studio chỉnh tiếp với danh tính dữ liệu giữ nguyên.

## 5. Thử nghiệm hình ảnh có thể so sánh và nhân vật hướng dẫn

Creative Lab biến cách trình bày thành một bước có thể kiểm tra. Ba phương án Signature, Editorial và Social lần lượt kết hợp đẩy vào/kéo ra, lia ngang/giữ yên và chuyển động luân phiên mạnh hơn. Mỗi cảnh vẫn cho chọn hướng, cường độ từ 0 đến 1 và mờ dần đầu/cuối. Các thông số điều khiển vùng cắt và vị trí ảnh gốc theo đường chuyển động có gia tốc mượt. Phần xem trước và mã hóa trình duyệt dùng chung cách tính tiến độ/hàm vẽ; đường dựng cục bộ thực hiện cùng quy tắc hình học để lựa chọn ấy đi vào phim thật.

Công cụ nhịp dùng BPM do người dùng nhập với nhóm bốn hoặc tám phách, đề xuất thời lượng rồi lượng hóa thành khung nguyên ở 24fps. Công cụ điều chỉnh nhịp xem, không phân tích nhạc hay thêm âm thanh. Sau khi đổi thời lượng, A/B vẫn đối chiếu tiến độ tương đối của cùng cảnh. Áp dụng một cảnh chỉ ghép chuyển động và thời lượng của cảnh đó; áp dụng toàn bộ ghép bản nháp. Cả hai đều đi qua sao lưu toàn bộ bản gốc và kiểm tra cập nhật, giữ quyết định cuối cùng ở người dùng.

PIP 小拍 giữ nhận diện nguyên bản: tóc bạc, áo khoác tím mận, áo ngà, phụ kiện khung phim vàng và máy tính bảng. Ba ảnh RGBA tĩnh ban đầu được giữ; hai sprite sheet mới cho trạng thái chờ và giải thích có kích thước 1254×1254, lưới 3×2 với sáu ô 418×627 mỗi sheet. Chương trình lần lượt hiển thị thở nhẹ, gật, chớp mắt và cử chỉ giải thích. Metadata ghi điểm neo chân, đường nền và dịch chuyển từng khung để giảm rung vị trí. Đây là hoạt ảnh raster 2D theo khung, chưa có bộ xương 3D, rig Live2D hay đồng bộ âm vị. Xem [nguồn tài sản](asset-provenance.md) để đối chiếu ảnh gốc, prompt và dữ liệu căn chỉnh.

Trợ lý có đọc bằng giọng trình duyệt tùy chọn: chỉ bắt đầu sau nút nghe và có thể dừng. Sự kiện bắt đầu, kết thúc và lỗi điều khiển trạng thái giải thích của nhân vật. Tính năng này không gọi mô hình và không tạo thuyết minh trong MP4. Các tư thế xử lý khác gắn với lúc sinh, trả lời hoặc dựng thật. Nếu người dùng bật xuất hiện trong video, cả đường trình duyệt và nguyên sinh đều ghép hoạt ảnh PIP chờ/chớp mắt ở góc.

Studio dùng mực tối, tím mận và vàng champagne để phân cấp thông tin; trang chủ, biên tập, Lab, chụp, Wiki, bộ nội dung và phiên bản phục vụ từng nhiệm vụ. Mỗi cảnh giữ ảnh, phụ đề, nguồn, thời gian và thứ tự; phiên bản giữ toàn bộ Project. IndexedDB thuộc cùng trình duyệt, còn JSON là bản sao có thể chuyển thiết bị. Nhận diện, hướng dẫn tương tác, lựa chọn hình ảnh và tệp giao vì vậy cùng nằm trong một ngữ cảnh dự án.

## 6. Nhiều bản giao từ một bản gốc

Khi dựng một bản, Project được cố định thành snapshot; thời lượng từng cảnh chuyển thành số khung nguyên ở 24fps. MP4 và SRT dùng cùng ranh giới cộng dồn. Trình duyệt dùng Canvas, WebCodecs AVC và mp4-muxer; khi không hỗ trợ có đường Pillow/FFmpeg cục bộ. Cả hai đọc chuyển động, cường độ, mờ dần và tùy chọn nhân vật của từng cảnh. Ba kích thước là 720×1280, 720×720 và 1280×720. Tệp xuất hiện không có âm thanh; giọng đọc giao diện và thiết lập nhịp không thêm thuyết minh/nhạc vào video.

Bộ nội dung không kéo giãn video đã hoàn thành. Bản dọc và ngang vẽ lại ảnh, phụ đề và thương hiệu theo bố cục mới; bản vuông chọn từ các cảnh đã biên tập để làm câu chuyện ngắn trọng tâm sản phẩm, giá và thương hiệu. Chữ, ID cảnh và nguồn được giữ; từng bản cho chỉnh thời lượng/bài đăng và vẫn kiểm tra giá/nguồn. Chuyển thể không tự thêm dữ kiện hoặc khuyến mại, không gọi mô hình.

Mỗi bản có video, phụ đề, Project và manifest; bộ chung thêm bản gốc, quan hệ chuyển thể và bài đăng. ZIP lưu parent snapshot hash, output hash và hash tệp để đối chiếu gốc/đầu ra. Các bản được dựng lần lượt để kiểm soát bộ nhớ; khi hủy/lỗi giữ các bản đã xong. Hệ thống chỉ giao tệp, không tự đăng mạng xã hội; quy cách đăng thực tế cần kiểm tra riêng.

## 7. Kiểm chứng thực tế và kiến thức được áp dụng

Nghiệm thu gồm quy tắc, thao tác và tệp thành phẩm. Sáu nhóm frontend có 89 kiểm tra; toàn bộ backend mới nhất có 55, tổng cộng 144 đạt. Backend mới nhất có 0 lỗi và 0 bỏ qua. Các hồ sơ backend cũ 29 và 31 kiểm tra là bằng chứng lịch sử, không cộng lại. Điều phối mô hình dùng đối tượng thay thế có kiểm soát; vòng đời camera dùng luồng giả lập. Hai nhóm này được phân biệt với nhà cung cấp thật và camera vật lý.

| Phạm vi | Kết quả | Nội dung thực tế |
| --- | --- | --- |
| Nguồn và thời gian ở giao diện | 27/27 | Giá, trích dẫn, phụ đề, ba hướng, sản phẩm riêng và so sánh |
| Backend mới nhất và dựng nguyên sinh | 55/55 | Điều phối, nguồn, ngôn ngữ, chuyển động, font và H.264 có chuyển động/PIP thật; không bỏ qua |
| Bộ nội dung và đóng gói | 18/18 | Ba cách biên tập, giữ bản gốc, nguồn và mã quan hệ cha–con |
| Vòng đời camera | 4/4 | Luồng thay thế; giải phóng thiết bị khi đóng hoặc quyền đến muộn |
| Tách phiên bản theo dự án | 5/5 | Danh sách riêng, tối đa 12 bản mỗi dự án, giữ lịch sử dự án khác |
| Ngôn ngữ giao diện và tách dữ liệu | 20/20 | Trung phồn thể/English, lưu lựa chọn, giữ nguyên dữ liệu tác giả và snapshot xuất |
| Chuyển động, nhịp và nhân vật | 15/15 | Hình học, cường độ, đầu/cuối mờ dần, khung hình nhất quán, lượng hóa nhịp và chọn đúng ô sprite |

Website công khai được kiểm tra thêm mười thao tác: ghi chú và trạng thái vẫn còn sau lưu rồi tải lại; so sánh, phục hồi đầy đủ; chặn giá sai và nguồn bị rút duyệt; tạo sản phẩm khác không mượn ảnh mẫu; đề xuất đạo diễn chỉ sửa một cảnh. JSON tải trước/sau cho thấy chỉ scene-1 đổi, mảng ảnh gốc giữ nguyên. Trang đầu, editor, hướng dẫn chụp và bộ giao ở 390px không tràn ngang toàn trang. Đây là nghiệm thu các tình huống xác định, chưa bao quát mọi thiết bị.

Chín kiểm tra ngôn ngữ trên website công khai xác minh chuyển/lưu lựa chọn, JSON toàn dự án giống từng byte trước và sau chuyển, hộp thoại/cẩm nang tiếng Anh cùng các màn hình desktop và hẹp được chỉ định. Bản nâng cấp Creative Lab được kiểm tra bằng thao tác trình duyệt: thử chuyển động và nhịp, so sánh, áp dụng rồi tải tệp qua phần biên tập. Việc bắt đầu/dừng giọng đọc và thay đổi trạng thái nhân vật cũng được quan sát trực tiếp. Hồ sơ ở `creative-lab-browser-checks.json`; đây là bằng chứng cho phiên bản được kiểm tra, không tự xác nhận bản nâng cấp đã triển khai công khai hay bao phủ mọi trình duyệt, giọng và thiết bị.

Nghiệm thu thành phẩm dùng nút thật để tải một bộ đơn, ZIP ba phiên bản và kết quả Creative Lab, rồi đối chiếu MP4, SRT, JSON, manifest và snapshot. Bảng dưới là năm video trình duyệt được giải mã đầy đủ. Đường nguyên sinh còn giữ hồ sơ phim 20 giây; bộ backend mới nhất dùng thêm phim ngắn để kiểm tra chuyển động, mờ dần và khác biệt pixel của PIP động cùng giải mã đầy đủ. Những phim ngắn ấy không chứng minh mọi tổ hợp kích thước đều đã được thử.

| Video thực tế | Kích thước | Giây | Khung hình giải mã |
| --- | --- | --- | --- |
| Bản dọc đơn | 720×1280 | 20 | 480 |
| Bộ dọc kể đầy đủ | 720×1280 | 20 | 480 |
| Bộ vuông tập trung sản phẩm | 720×720 | 10 | 240 |
| Bộ ngang thương hiệu | 1280×720 | 20 | 480 |
| Lab: chuyển động, nhịp và PIP động | 720×1280 | 23.9583 | 575 |

Cả năm là H.264, 24fps; giải mã đầy đủ trả exit code 0. Hash tệp, snapshot con và quan hệ bản gốc của bộ nội dung đều khớp; bản vuông sắp lại các cảnh sản phẩm, giá và thương hiệu thành câu chuyện ngắn. Video Lab giữ chuyển động trong mọi cảnh, bật nhân vật, và MP4/SRT/JSON khớp hash cùng quan hệ snapshot. Xem `campaign-browser-check.json`, `creative-lab-export-check.json` và `motion-backend-tests.json` trong `docs/evidence/`; tệp thật, hợp đồng dữ liệu và mô hình thay thế có phạm vi riêng.

| Kiến thức | Chức năng cụ thể | Vấn đề được xử lý |
| --- | --- | --- |
| HW6 | Prompt đạo diễn, lịch sử giới hạn, dự án và gợi ý từng cảnh | Hiểu nhiệm vụ và sửa đổi mới nhất |
| HW7 | Wiki đã duyệt và tìm từ vựng, chưa phải vector | Có căn cứ để kiểm tra nội dung |
| HW8 | Ba bản, đánh giá chung, sửa khi cần | Không giao thẳng bản nháp chưa kiểm tra |
| HW9 | AGENTS.md, hợp đồng chuyển động/xem trước/xuất và sao lưu | Giữ nhất quán khi mở rộng |
| HW10 | Wiki cùng luồng nháp→so sánh→sao lưu→áp dụng→xuất và nhánh lỗi | Nối nguồn, quyết định và sản phẩm |
| HW12 | Ảnh nhân vật tham chiếu, hai sheet 2D sáu khung, đặc trưng và căn chỉnh có hồ sơ | Giữ nhận diện qua trạng thái và tệp giao |

Kết quả chứng minh đầu vào xác định hoàn thành quy trình kỹ thuật, chưa chứng minh hiệu quả thương mại. Nghiên cứu năm người dùng mục tiêu chưa thực hiện; không điền số liệu giả về thời gian, hài lòng, chuyển đổi hay bán hàng. Nghiên cứu người thật cần dùng cùng nhiệm vụ để so thời gian, lỗi và gánh nặng sửa.

## 8. Đóng góp và giới hạn

Nâng cấp thực chất là quy trình “kiến thức sản phẩm—chọn chuyện—chụp—sửa cảnh—thử hình ảnh—giao nhiều bản” có truy vết. Wiki giữ căn cứ, ShotCoach chuyển kịch bản thành việc tại hiện trường; Lab cho so chuyển động và nhịp trong khi giữ sự thật/phụ đề. Phiên bản và snapshot lưu các lần lựa chọn. Nhận diện, hoạt ảnh và giọng đọc tùy chọn của PIP phục vụ hướng dẫn; nhân vật vào phim theo quyết định người dùng. Đóng góp tích hợp là dùng chung ngữ cảnh dữ liệu cho nội dung, cách trình bày và giao tệp. Việc giảm gánh nặng vẫn cần nghiên cứu người dùng.

Giới hạn gồm tìm từ vựng chưa bao quát đồng nghĩa, quy tắc chưa bao hết ngữ nghĩa, khác biệt mô hình, mã hóa và giọng trình duyệt. Hướng dẫn chụp theo quy tắc; camera chỉ lấy ảnh tĩnh, chưa có hiểu ảnh, dựng từ video nguồn hay tự đăng mạng xã hội. Nhịp trong Lab là kế hoạch thời lượng, chưa có phân tích nhạc, nhạc nền, video sinh tạo hay điểm dự báo lan truyền. PIP là hoạt ảnh 2D hữu hạn, chưa có 3D, Live2D hay đồng bộ môi; giọng đọc chỉ thuộc giao diện, phim xuất vẫn im lặng. Backend cho một người, chưa có tài khoản nhiều người hoặc đồng bộ đám mây. API thật, camera vật lý và nghiên cứu người dùng vẫn cần điều kiện cùng nghiệm thu riêng.

## 9. Kết luận toàn dự án

ClipPilot Studio phát triển từ nguyên mẫu phân cảnh chủ yếu minh họa thành studio bao phủ tiền kỳ, ảnh tại hiện trường, thử nghiệm hình ảnh có thể so sánh và giao tệp. Kiến thức nguồn giữ ranh giới sự thật; ba hướng kể giúp lựa chọn; ShotCoach/cẩm nang nối hiện trường. Chuyển động, nhịp, sao lưu và áp dụng rõ ràng cùng thuộc dự án trước khi tạo nhiều bản có quan hệ với gốc. PIP động 2D và giọng đọc tùy chọn cung cấp hướng dẫn thống nhất, đồng thời giữ quyền chọn nhân vật xuất hiện trong phim.

Nhiệm vụ trọng tâm là giúp người thiếu đội chuyên trách hiểu vì sao chụp mỗi cảnh, cần ảnh nào, so và giữ phương án trình bày ra sao, rồi giao những tệp gì. 144 kiểm tra, thao tác trình duyệt được xác định và thành phẩm cùng phiên bản tạo căn cứ kỹ thuật từ dữ liệu sản phẩm đến kết quả phát được, sửa được và khôi phục được. Ưu tiên tiếp theo là đánh giá nội dung từ mô hình thật, kiểm chứng thiết bị chụp và nghiên cứu cùng nhiệm vụ với người dùng mục tiêu để xác định gánh nặng có giảm hay không. Kết quả kỹ thuật hiện tại không được suy thành hiệu quả thương mại.

## AI, nguồn và phạm vi đánh giá

ChatGPT/Codex hỗ trợ yêu cầu, nội dung, mã, tài sản và tài liệu theo các chỉ đạo liên tục của người dùng. 晴青飲所, 青檸氣泡飲 và NT$60 đều hư cấu; năm ảnh sản phẩm và ảnh trường quay là tài sản AI được sinh trong phát triển, không chứng minh công thức hay ảnh chụp thật. Xem [nguồn ảnh](asset-provenance.md). Chưa có đầy đủ quy chuẩn cuối kỳ chính thức để tuyên bố đã đối chiếu toàn bộ hoặc bảo đảm điểm.
