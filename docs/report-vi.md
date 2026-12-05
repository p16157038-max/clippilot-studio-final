# ClipPilot Studio: Từ chụp sản phẩm đến bộ nội dung nhiều phiên bản

NCKU · P16157038 · Thạc sĩ năm nhất ngành Hệ thống · 陳世豐

Bản chạy công khai: [ClipPilot Studio](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site)

Mã nguồn và hướng dẫn chạy: [GitHub · clippilot-studio-final](https://github.com/p16157038-max/clippilot-studio-final)

## Tóm tắt

ClipPilot Studio giải quyết sự rời rạc giữa dữ liệu sản phẩm, chụp ảnh, quyết định biên tập và giao tệp của cửa hàng nhỏ. Ứng dụng đặt Wiki thương hiệu, hướng kể, hướng dẫn chụp, phiên đạo diễn, thử nghiệm hình ảnh và bộ nội dung trong cùng dự án. Bộ máy theo ngữ cảnh đọc phụ đề, nguồn ảnh và thời gian để nêu lý do có thể định vị; ba góc kể chỉ đổi thứ tự, thời lượng và chuyển động của cảnh hiện có, cho người dùng so sánh rồi lựa chọn. Đề xuất gắn với bản gốc và bị chặn khi cũ hoặc vượt quyền. Máy quay 小映 nguyên bản của HW12 được mở rộng thành nhân vật 3D thời gian thực với bảy tư thế công việc, mười ba đoạn diễn có chuẩn bị, động tác chính và kết thúc; atlas trong phim được kết xuất từ cùng mô hình. Nghiệm thu tách dữ liệu, tư thế, sự kiện, thao tác trình duyệt và thành phẩm để mỗi kết luận có bằng chứng đúng phạm vi. Đóng góp là nối lý do, lựa chọn của người dùng, phản hồi nhân vật và tệp cùng phiên bản thành quy trình truy vết được; mô hình thật, thiết bị chụp và hiệu quả sử dụng cần đánh giá riêng.

## 1. Bối cảnh và lý do thiết kế lại

Cửa hàng nhỏ có điện thoại và sản phẩm nhưng thiếu người lên ý tưởng, chụp và dựng. Một đoạn quảng cáo chưa giải quyết được mở đầu, ảnh cần chuẩn bị, thời điểm xuất hiện giá và bố cục cho từng nơi trưng bày. Khi công việc rời rạc giữa chat, album, phần mềm dựng và thư mục, sửa nội dung dễ làm lệch giá, chữ và ảnh; có video vẫn chưa có bộ giao hoàn chỉnh.

Nguyên mẫu cũ đã có chỉnh năm cảnh, xem trước, phiên bản và tải JSON/SRT, nhưng video do chương trình khác tạo riêng; thay đổi của người dùng chưa đi thẳng tới video mới. Dữ liệu cũng là bộ minh họa cố định. Chỉ cải thiện biểu mẫu hay thêm một nhân vật đẹp vẫn chưa nối được vật liệu tại hiện trường với kết quả thực tế.

Vì vậy, thiết kế lấy nhiệm vụ đầy đủ làm trung tâm: lập thương hiệu và câu chuyện, chuyển thành chỉ dẫn chụp, đưa ảnh riêng trở lại biên tập, so sánh chuyển động/thời lượng rồi đóng gói nhiều bản. Khi ảnh và chữ đã đúng, người làm vẫn phải quyết định hình di chuyển thế nào, mỗi cảnh dừng bao lâu và phương án nào nên giữ. Creative Lab đưa các quyết định ấy vào bản nháp có thể bỏ và phần xem so sánh cùng cảnh. Nhân vật và giao diện hỗ trợ nhận diện, phân cấp thông tin; dòng dữ liệu, ảnh và tệp thật là căn cứ nghiệm thu.

Lần phát triển tiếp theo xác định khoảng cách giữa khả năng điều chỉnh và hiểu lý do cần điều chỉnh. Thêm tùy chọn chuyển động vẫn có thể để người mới tự xử lý mật độ phụ đề, thứ tự thông tin và ảnh lặp; nhân vật chỉ phát tư thế cũng chưa đảm nhiệm công việc cụ thể. Vì vậy, nhân vật được nối với dữ liệu có thể tính lại, đề xuất xem thử và so sánh trước/sau; tạo hình đồng thời được sửa để liên tục với HW12. Mục tiêu là làm tương tác phục vụ nhiệm vụ sáng tạo, thay vì tăng phần trang trí hoặc số thông số.

## 2. Đối tượng và tình huống ứng dụng

Đối tượng là chủ cửa hàng hoặc người phụ trách nội dung chưa có đội dựng chuyên trách. Từ trang studio, người dùng tạo dự án bằng thương hiệu, sản phẩm, giá, đối tượng và giọng văn. Ứng dụng tạo facts và quy tắc sáng tạo cho dự án đó, không tự đưa ảnh đồ uống mẫu vào sản phẩm riêng. Tám dự án gần nhất được lưu trong thư viện cục bộ để tiếp tục chiến dịch.

Ví dụ, cửa hàng quảng bá sản phẩm mới trước tiên xác nhận giá/thông tin trong Wiki, sau đó so sánh hướng giới thiệu, cảm quan và lựa chọn theo giá. Sau khi chọn, huấn luyện viên chụp hướng dẫn từng cảnh về chủ thể, bố cục, ánh sáng, giữ máy và chỗ cho phụ đề. Người dùng chụp theo cẩm nang rồi tải ảnh vào đúng cảnh, hoặc chủ động mở camera để lấy ảnh tĩnh. Trở lại phần biên tập, họ sửa hình, phụ đề Trung phồn thể/Việt và thời lượng. Giao diện có Trung phồn thể và English; chuyển ngôn ngữ giao diện giữ nguyên dữ liệu thương hiệu và phụ đề do người dùng viết, không tạo phụ đề video tiếng Anh.

Người dùng vào [Director’s Room](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site/?view=director), lần lượt đọc tác phẩm, chọn ý đồ và thử bản mới. Mỗi quan sát có cảnh cùng căn cứ cụ thể; sơ đồ câu chuyện đánh dấu cảnh đổi vị trí. Khi đổi thứ tự, A/B dùng tiến độ tương đối toàn phim để khác biệt tự sự hiện rõ. Cử chỉ chỉ dẫn và trình bày của 小映 theo thao tác hiện tại; quyết định giữ hay bỏ thuộc về người dùng.

Khi cần chỉnh máy quay, [Creative Lab](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site/?view=lab) cho thay hướng, cường độ, mờ dần và nhịp của một cảnh hoặc toàn phim. A/B ở đây đồng bộ theo tiến độ tương đối cùng cảnh, giữ thời lượng gốc. Trước khi áp dụng, hệ thống lưu toàn bộ bản gốc; nếu sao lưu thất bại hoặc dự án đã đổi, bản nháp được giữ và không ghi đè nội dung mới.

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

## 5. Đạo diễn theo ngữ cảnh, đề xuất có thể so sánh và nhận diện nhân vật

Bộ máy đạo diễn trước tiên đọc các căn cứ có sẵn trong dự án. Mật độ phụ đề tính theo thời lượng từng cảnh, số ký tự Trung và số từ Việt; ảnh lặp so nguồn ảnh thay vì chỉ so asset ID. Thời điểm sản phẩm/giá xuất hiện được xác định bằng tên đầy đủ và số tiền có đơn vị trong phụ đề. Tiêu đề cảnh và tên ảnh chỉ là dấu hiệu văn bản của chi tiết hoặc bối cảnh, không được mô tả thành khả năng hiểu nội dung ảnh. Vì vậy, gợi ý trở lại được cảnh, số liệu hoặc dòng chữ cụ thể, không dùng điểm thẩm mỹ hay dự báo lượt xem thiếu căn cứ.

Khi vượt mức tham khảo tám ký tự Trung hoặc ba từ Việt mỗi giây, hệ thống đề xuất chỉ kéo dài cảnh đó. Nếu thời gian cần vượt 20 giây/cảnh hoặc 120 giây/phim, hệ thống giữ giải thích và yêu cầu rút gọn/chia cảnh thủ công. Ảnh lặp có thể thử đẩy vào rồi kéo ra, đồng thời nói rõ đây chưa phải góc chụp mới. Với mọi cảnh bằng nhau, có thể phân lại thời gian theo mật độ chữ và vai trò văn bản, giữ nguyên tổng số khung ở 24fps. Đây là các lựa chọn biên tập để so sánh, chưa bảo đảm khả năng đọc hay hiệu quả xem.

Ba góc kể tạo ra lựa chọn có thể kiểm tra từ cùng bộ vật liệu. “Để chi tiết mở lời” đưa cảnh đã có nhãn chi tiết lên đầu; “Làm rõ lựa chọn” đưa thông tin sản phẩm/giá hiện có tới sớm; “Dẫn tới phần hé lộ” đặt bối cảnh trước, thông tin trước kết thương hiệu. Trong ca dữ liệu kiểm soát về cốc gốm, tên sản phẩm và giá bắt đầu ở giây 16 của phim 20 giây, tạo cơ sở so với mục tiêu chọn mua; ba đề xuất thực sự tạo thứ tự khác nhau. Đây là kiểm tra dữ liệu, chưa chứng minh người xem thích bản nào hơn.

Mỗi đề xuất giữ dấu so sánh chính xác của bản dự án lúc được xem xét. Khi phụ đề, ảnh, sự thật, brief hoặc ghi chú chụp đổi, đề xuất cũ không được áp dụng thẳng. Hàm áp dụng chỉ nhận thứ tự, thời lượng và chuyển động hợp lệ, từ chối trường nội dung, ảnh hay nguồn ngoài phạm vi; ID cảnh phải là hoán vị đầy đủ của tập hiện có. Đề xuất vào bản nháp riêng, và bản dự án được lưu trước khi cập nhật cuối, bảo vệ chuỗi “lý do—xem khác biệt—người dùng chọn” ở tầng dữ liệu.

Creative Lab tiếp nhận các lựa chọn trình bày và vẫn cho điều khiển từng cảnh: đẩy vào, kéo ra, lia ngang, giữ yên, cường độ và mờ dần. Công cụ phách chỉnh thời lượng theo BPM và nhóm bốn/tám phách, không phân tích hay thêm nhạc. A/B đồng bộ theo tiến độ tương đối cùng cảnh; xem trước và mã hóa dùng chung hình học/khung hình. Chọn thủ công và đề xuất theo ngữ cảnh vì vậy dùng cùng dự án, thay vì tạo video minh họa riêng không quay lại chỉnh được.

Nhận diện nhân vật dựa trên HW12 đã nộp, “ClipPilot 映像小隊”. Nhân vật chính thức 小映 là máy quay nhỏ không phân biệt giới: thân chữ nhật bo góc màu ngà ấm, duy nhất một ống kính tròn lớn màu vàng champagne ở giữa, hai phần lồi bo góc trên đỉnh, tay chân ngắn xanh navy và khăn tam giác xanh sage. HW12 dùng màu gouache và hạt giấy; bản người theo phong cách anime ban đầu đã bị yêu cầu làm lại. Vì vậy, nữ PIP tóc bạc trên web trước là nguyên mẫu không liên tục với nhận diện, không phải kết quả kế thừa nhân vật này.

Nhu cầu tương tác cuối kỳ mở rộng cùng nhận diện thành máy quay 3D dựng bằng Three.js. Hình học cố định và vật liệu PBR tạo thân sứ, hai vòm ngắm, duy nhất một ống kính tối, vòng lấy nét vàng và bảy lá khẩu; các khớp Group điều khiển tay chân, khăn, bảng đạo diễn và bút. Bảy tư thế công việc dùng chu kỳ hai giây, chuyển trạng thái 420 mili giây và hướng nhìn có giới hạn. Mười ba đoạn diễn riêng có chuẩn bị, động tác chính và thu về: bước vào, chào, nhìn hai phía, chỉ hai phía, trình bày, xem xét, gõ bảng, xác nhận, ăn mừng, nhắc nhở và tạm biệt. Bước đi gồm dịch chuyển thân cùng chân nâng luân phiên; đoạn diễn tạm điều khiển khớp rồi trả về tư thế công việc, tránh cộng chồng hai kiểu giơ tay làm biến dạng động tác.

Nhân vật phản hồi sự kiện thao tác cục bộ. Chọn một vấn đề có thể hướng chú ý vào nội dung đang xem; chuẩn bị/hiển thị phương án dùng động tác xem xét/trình bày; chỉ sau khi lưu thành công mới xác nhận. Bắt đầu dựng, hoàn tất và lỗi lần lượt có gõ bảng, ăn mừng và nhắc nhở. Trình phát giới hạn hàng đợi, gộp sự kiện lặp hoặc hết hạn và cho nhắc nhở quan trọng chuyển tiếp mềm từ động tác ưu tiên thấp. Nhân vật không chặn biên tập, không phát bù sự kiện cũ sau khi bị ẩn. Thiết lập giảm chuyển động giữ tư thế tĩnh; thiếu WebGL dùng ảnh cùng nhận diện đã tạo trước. Cử chỉ biểu đạt trạng thái công việc và hướng chú ý, không được mô tả là hiểu cảm xúc người dùng hay tự chấm giá trị sáng tạo.

Character Studio cho thử cử chỉ thủ công và làm atlas, tách với sự kiện thật trong công việc. Atlas nền từ cùng mô hình có 48 ô trong PNG RGBA 1536×1536, lưới tám cột/sáu hàng, 24fps trong hai giây; mọi ô có nội dung alpha nhìn thấy, kích thước/hash lưu ở `hw12-character-assets.json`. Đoạn bước vào được tải riêng thành 71 khung cùng JSON và video kiểm chứng. Đường dựng phim ghép atlas tin cậy ở góc; mô hình 3D trực tiếp và ảnh raster trong video được nghiệm thu riêng, không mô tả thành xuất toàn bộ cảnh 3D. Đây là giữ danh tính và đổi chất liệu/cách tương tác; lịch sử gouache HW12 giữ nguyên. Giọng đọc do người dùng bắt đầu/dừng, không gọi thêm mô hình và không trở thành thuyết minh MP4.

Trang chủ, phiên tư vấn, biên tập, Lab, chụp, Wiki, bộ giao và phiên bản mỗi phần phục vụ một nhiệm vụ. IndexedDB giữ công việc trong cùng trình duyệt; JSON là bản sao có thể chuyển thiết bị. Nhân vật, lý do, bản nháp và tệp giao cùng nằm trong ngữ cảnh dự án để quyết định có thể sửa, so sánh và truy vết.

## 6. Nhiều bản giao từ một bản gốc

Khi dựng một bản, Project được cố định thành snapshot; thời lượng từng cảnh chuyển thành số khung nguyên ở 24fps. MP4 và SRT dùng cùng ranh giới cộng dồn. Trình duyệt dùng Canvas, WebCodecs AVC và mp4-muxer; khi không hỗ trợ có đường Pillow/FFmpeg cục bộ. Cả hai đọc chuyển động, cường độ, mờ dần và tùy chọn nhân vật của từng cảnh. Ba kích thước là 720×1280, 720×720 và 1280×720. Tệp xuất hiện không có âm thanh; giọng đọc giao diện và thiết lập nhịp không thêm thuyết minh/nhạc vào video.

Bộ nội dung không kéo giãn video đã hoàn thành. Bản dọc và ngang vẽ lại ảnh, phụ đề và thương hiệu theo bố cục mới; bản vuông chọn từ các cảnh đã biên tập để làm câu chuyện ngắn trọng tâm sản phẩm, giá và thương hiệu. Chữ, ID cảnh và nguồn được giữ; từng bản cho chỉnh thời lượng/bài đăng và vẫn kiểm tra giá/nguồn. Chuyển thể không tự thêm dữ kiện hoặc khuyến mại, không gọi mô hình.

Mỗi bản có video, phụ đề, Project và manifest; bộ chung thêm bản gốc, quan hệ chuyển thể và bài đăng. ZIP lưu parent snapshot hash, output hash và hash tệp để đối chiếu gốc/đầu ra. Các bản được dựng lần lượt để kiểm soát bộ nhớ; khi hủy/lỗi giữ các bản đã xong. Hệ thống chỉ giao tệp, không tự đăng mạng xã hội; quy cách đăng thực tế cần kiểm tra riêng.

## 7. Kiểm chứng thực tế và kiến thức được áp dụng

Nghiệm thu phân biệt quy tắc dữ liệu, tư thế/sự kiện, thao tác và thành phẩm. Các nhóm được chạy lại trên cùng mã: 134 kiểm tra frontend cùng 59 backend, tổng cộng 193 đạt, backend không bỏ qua. Kết quả được phân theo phạm vi ở bảng dưới; CI công khai của bản phát hành được đối chiếu riêng sau khi đẩy mã. Backend 29, 31 và 55 trước đây không cộng lại. Điều phối mô hình và vòng đời camera dùng thay thế có kiểm soát, không suy ra nhà cung cấp thật hoặc thiết bị vật lý đã được thử.

| Phạm vi | Kết quả | Nội dung thực tế |
| --- | --- | --- |
| Nguồn và thời gian ở giao diện | 27/27 | Giá, trích dẫn, phụ đề, ba hướng, sản phẩm riêng và so sánh |
| Backend mới nhất và dựng nguyên sinh | 59/59 | Điều phối, nguồn, ngôn ngữ, chuyển động, font, hợp đồng atlas 48 ô và H.264 với 小映; không bỏ qua |
| Bộ nội dung và đóng gói | 18/18 | Ba cách biên tập, giữ bản gốc, nguồn và mã quan hệ cha–con |
| Vòng đời camera | 4/4 | Luồng thay thế; giải phóng thiết bị khi đóng hoặc quyền đến muộn |
| Tách phiên bản theo dự án | 5/5 | Danh sách riêng, tối đa 12 bản mỗi dự án, giữ lịch sử dự án khác |
| Ngôn ngữ giao diện và tách dữ liệu | 20/20 | Trung phồn thể/English, lưu lựa chọn, giữ nguyên dữ liệu tác giả và snapshot xuất |
| Chuyển động, nhịp và nhân vật | 15/15 | Hình học, cường độ, đầu/cuối mờ dần, khung hình nhất quán, lượng hóa nhịp và chọn đúng ô sprite |
| Đạo diễn theo ngữ cảnh lần này | Thêm 19/19 | Số liệu, ba thứ tự khác nhau, giữ nội dung/ảnh, chặn đề xuất cũ hoặc vượt quyền, ảnh thiếu và giới hạn thời gian |
| Khớp 3D và đoạn diễn 小映 | 15/15 | Nhận diện, bảy tư thế, mười ba đoạn diễn, chân nâng luân phiên, chỉ đúng hướng, thu về mềm, hướng nhìn và giải phóng tài nguyên; Node thuần, chưa đo fps GPU |
| Lịch sự kiện nhân vật | 11/11 | Giới hạn hàng đợi, trùng/lặp, thay sự kiện cũ, ưu tiên nhắc nhở, thu về mềm, giọng đọc, hết hạn và dừng thủ công |

Website công khai ở phiên bản trước được kiểm tra mười thao tác: ghi chú/trạng thái còn sau lưu rồi tải lại; so sánh, phục hồi; chặn giá sai và nguồn bị rút duyệt; tạo sản phẩm khác không mượn ảnh mẫu; đề xuất chỉ sửa một cảnh. JSON trước/sau cho thấy chỉ scene-1 đổi, mảng ảnh giữ nguyên. Bốn màn hình ở 390px không tràn ngang. Đây là tình huống và phiên bản xác định, chưa xác nhận giao diện mới hoặc mọi thiết bị.

Phiên bản trước có chín kiểm tra ngôn ngữ và thao tác Creative Lab: lưu lựa chọn, JSON giống từng byte sau chuyển, áp dụng nháp và giọng đọc. Các kết quả mới nằm ở `director-review-tests.json`, `avatar-rig-tests.json` và `avatar-events-tests.json`. Lần này đã quan sát WebGL cập nhật trong trình duyệt, phát thực tế động tác chào/chỉ/bước vào và dừng; bộ đếm diễn viên phía sau hộp thoại ngừng khi không hoạt động. Director’s Room cũng đã áp dụng thực tế phương án đổi thứ tự: JSON đối chiếu giữ trường nội dung cảnh, facts, Wiki và ảnh, đồng thời tạo bản sao trước áp dụng. Những thao tác xác định này không chứng minh fps ổn định hay hiệu năng mọi thiết bị.

Nghiệm thu thành phẩm dùng nút thật để tải một bộ đơn, ZIP ba phiên bản và kết quả Creative Lab, rồi đối chiếu MP4, SRT, JSON, manifest và snapshot. Bảng dưới là năm video trình duyệt được giải mã đầy đủ. Đường nguyên sinh còn giữ hồ sơ phim 20 giây; bộ backend mới nhất dùng thêm phim ngắn để kiểm tra chuyển động, mờ dần và khác biệt pixel của PIP động cùng giải mã đầy đủ. Những phim ngắn ấy không chứng minh mọi tổ hợp kích thước đều đã được thử.

| Video thực tế | Kích thước | Giây | Khung hình giải mã |
| --- | --- | --- | --- |
| Bản dọc đơn | 720×1280 | 20 | 480 |
| Bộ dọc kể đầy đủ | 720×1280 | 20 | 480 |
| Bộ vuông tập trung sản phẩm | 720×720 | 10 | 240 |
| Bộ ngang thương hiệu | 1280×720 | 20 | 480 |
| Lab phiên bản trước: chuyển động, nhịp và nguyên mẫu người PIP | 720×1280 | 23.9583 | 575 |

Cả năm video lịch sử là H.264, 24fps; giải mã đầy đủ trả exit code 0, hash tệp/snapshot và quan hệ bản gốc khớp. Xem `campaign-browser-check.json`, `creative-lab-export-check.json` và `motion-backend-tests.json`. Nhân vật trong chúng là nguyên mẫu người cũ, chỉ chứng minh quy trình thời gian/dựng của phiên bản đó. Backend mới dùng atlas 小映 48 ô thực tế để dựng H.264 ba giây, 180×320, 24fps/72 khung: giải mã đầy đủ, thay đổi pixel vùng nhân vật và hash MP4 đều đạt; hồ sơ ở `hw12-backend-tests.json`.

Đoạn bước vào được tạo và tải bằng nút Character Studio có 71 khung RGBA riêng biệt, mỗi khung 192×256. Bản xem kiểm chứng phủ nền xanh đêm và mã hóa ở 24fps, dài 2,9583 giây, giải mã đầy đủ 71 khung với exit code 0. Atlas gốc không bị chỉnh sửa; PNG/JSON/MP4 cùng hash lưu ở `hw12-acting/verification.json`. Thời lượng lấy mẫu có đoạn thu về sau clip 2,9 giây; đây là thông số tệp, không phải phép đo fps của thiết bị. Thử nguyên sinh nhỏ, đoạn diễn và phim đầy đủ từ trình duyệt là các tầng nghiệm thu riêng.

| Kiến thức | Chức năng cụ thể | Vấn đề được xử lý |
| --- | --- | --- |
| HW6 | Prompt, lịch sử giới hạn, gợi ý dự án/từng cảnh và giọng đọc tùy chọn; sự kiện đối thoại liên kết động tác xem xét/trình bày | Đặt giải thích trong ngữ cảnh dự án và phân biệt yêu cầu, phản hồi, lựa chọn |
| HW7 | Wiki đã duyệt và tìm từ vựng, chưa phải vector | Có căn cứ để kiểm tra nội dung |
| HW8 | Đánh giá/sửa ba bản bằng mô hình; mở rộng quy tắc kiểm tra, đề xuất, so sánh và áp dụng | Giữ lý do và quyết định con người; động tác suy nghĩ không đại diện cho lần suy luận mô hình mới |
| HW9 | AGENTS.md, hợp đồng chuyển động/xem trước/xuất và sao lưu | Giữ nhất quán khi mở rộng |
| HW10 | Wiki cùng luồng vấn đề có căn cứ→đề xuất→so sánh→sao lưu→áp dụng→xuất và nhánh lỗi | Nối nguồn, quyết định và sản phẩm |
| HW12 | Nhận diện máy quay nguyên bản; bảy tư thế 3D, mười ba đoạn diễn và atlas từ cùng mô hình | Giữ một danh tính xuyên chất liệu, động tác và tệp giao |

Kết quả chứng minh đầu vào xác định hoàn thành quy trình kỹ thuật, chưa chứng minh hiệu quả thương mại. Nghiên cứu năm người dùng mục tiêu chưa thực hiện; không điền số liệu giả về thời gian, hài lòng, chuyển đổi hay bán hàng. Nghiên cứu người thật cần dùng cùng nhiệm vụ để so thời gian, lỗi và gánh nặng sửa.

## 8. Đóng góp và giới hạn

Nâng cấp thực chất là chuỗi có truy vết “kiến thức sản phẩm—chọn chuyện—chụp—đề xuất biên tập có căn cứ—so sánh và quyết định—giao nhiều bản”. Wiki giữ căn cứ, ShotCoach nối kịch bản với việc tại hiện trường; đạo diễn biến mật độ chữ, ảnh lặp và thời điểm thông tin thành lý do cụ thể, đồng thời giới hạn quyền sửa. Ba góc kể tạo thứ tự khác nhau; phiên bản và snapshot lưu các lựa chọn. 小映 tiếp tục nhận diện HW12 như một thành phần giao tiếp nhiệm vụ: chỉ nội dung đang xem, phân biệt đang xử lý với hoàn tất và nhắc khi có lỗi. Đóng góp tích hợp là giữ lý do, nội dung tác giả, lựa chọn, phản hồi trạng thái và thành phẩm trong cùng ngữ cảnh; mức giảm gánh nặng vẫn cần nghiên cứu người dùng.

Giới hạn gồm truy xuất từ vựng chưa bao quát đồng nghĩa, quy tắc chưa bao hết ngữ nghĩa và khác biệt mô hình, mã hóa, WebGL, giọng đọc. Vai trò cảnh được suy từ nhãn chữ, chưa hiểu ảnh; ngưỡng đọc/thứ tự không chứng minh phản ứng khán giả. Camera chỉ lấy ảnh, chưa dựng video nguồn hay tự đăng mạng xã hội; nhịp không phân tích/thêm nhạc, tệp xuất vẫn không có âm thanh. 小映 diễn bằng khớp lập trình, chưa có bắt chuyển động, hiểu cảm xúc người dùng, đồng bộ âm vị hoặc bảo đảm fps cố định. Mô hình trực tiếp và atlas video có phạm vi nghiệm thu riêng. Dịch vụ dành cho một người ở máy cục bộ, chưa có nhiều tài khoản/đồng bộ đám mây. API thật, camera vật lý và nghiên cứu người dùng còn cần kiểm chứng.

## 9. Kết luận toàn dự án

ClipPilot Studio đã mở rộng nguyên mẫu phân cảnh thành studio nối kiến thức nguồn, ảnh tại hiện trường, quyết định biên tập và giao nhiều phiên bản. Người dùng có thể bắt đầu từ dữ liệu thương hiệu/sản phẩm, chọn cách kể, chuẩn bị ảnh, xem vấn đề cụ thể rồi so sánh và áp dụng phương án khi bản gốc còn được giữ. Video, phụ đề, dự án và hồ sơ hash cùng phiên bản tạo kết quả phát được, quay lại sửa được và khôi phục được. Chuỗi nhiệm vụ hoàn chỉnh này là thành quả trọng tâm của toàn dự án.

Đạo diễn theo ngữ cảnh biến “cảnh nào, bao nhiêu giây, chữ hoặc ảnh nào lặp” thành lý do đối chiếu được; đề xuất có giới hạn và lịch sử phiên bản giữ quyền quyết định ở người dùng. 小映 tiếp tục danh tính máy quay chính thức của HW12 trong hình thức 3D, dùng chuyển hướng, chỉ dẫn, trình bày và xác nhận để nối diễn xuất với công việc. Nghiệm thu theo lớp dữ liệu, tư thế, thao tác và thành phẩm giúp mỗi kết luận trở về đúng bằng chứng, thay vì dùng vẻ đẹp hình ảnh thay cho chức năng.

Hướng tiếp theo là đánh giá mô hình thật, thiết bị chụp và người dùng làm cùng nhiệm vụ để đo chất lượng nội dung, gánh nặng chỉnh sửa và mức hiểu quy trình. Thành quả hiện tại là quy trình sáng tạo có nguồn, có lý do, có lựa chọn của con người và tệp giao truy vết được; hiệu quả thương mại và học tập cần được xác định bằng nghiên cứu tương ứng.

## AI, nguồn và phạm vi đánh giá

ChatGPT/Codex hỗ trợ yêu cầu, nội dung, mã, tài sản và tài liệu theo các chỉ đạo liên tục của người dùng. 晴青飲所, 青檸氣泡飲 và NT$60 đều hư cấu; năm ảnh sản phẩm và ảnh trường quay là tài sản AI được sinh trong phát triển, không chứng minh công thức hay ảnh chụp thật. Xem [nguồn ảnh](asset-provenance.md). Chưa có đầy đủ quy chuẩn cuối kỳ chính thức để tuyên bố đã đối chiếu toàn bộ hoặc bảo đảm điểm.
