# ClipPilot Studio: Từ chụp sản phẩm đến bộ nội dung nhiều phiên bản

NCKU · P16157038 · Thạc sĩ năm nhất ngành Hệ thống · 陳世豐

## Tóm tắt

Dự án xử lý ba khoảng trống của cửa hàng nhỏ khi làm video: chưa biết cần chụp gì, khó biến thông tin thành câu chuyện và phải tiếp tục làm nhiều định dạng sau khi có bản gốc. ClipPilot Studio kết nối kiến thức thương hiệu, chiến lược kể chuyện, hướng dẫn chụp tại hiện trường, biên tập từng cảnh và bộ nội dung trên cùng một Project. Đạo diễn nguyên bản PIP 小拍 cung cấp nhận diện cùng điểm hướng dẫn/hội thoại thống nhất. Người dùng lập thương hiệu riêng, chọn hướng kể, bổ sung ảnh theo cảnh, sửa phụ đề Trung phồn thể/Việt và nhịp phim, rồi tạo một video hoặc bộ dọc, vuông, ngang. Wiki lưu sự thật đã xác nhận; phiên bản và hash liên kết bản gốc với bản chuyển thể và tệp xuất. Hiện có 27 kiểm thử frontend, 29 backend và 16 quy tắc bộ nội dung đạt, cùng bằng chứng giải mã toàn bộ một video dựng nguyên sinh. Chất lượng mô hình thật, bộ video hoàn chỉnh từ trình duyệt và hiệu quả với người dùng cần bằng chứng riêng. Đóng góp nằm ở quy trình khả thi và giao tệp có thể truy vết.

## 1. Bối cảnh và lý do thiết kế lại

Cửa hàng nhỏ có điện thoại và sản phẩm nhưng thiếu người lên ý tưởng, chụp và dựng. Một đoạn quảng cáo chưa giải quyết được mở đầu, ảnh cần chuẩn bị, thời điểm xuất hiện giá và bố cục cho từng nơi trưng bày. Khi công việc rời rạc giữa chat, album, phần mềm dựng và thư mục, sửa nội dung dễ làm lệch giá, chữ và ảnh; có video vẫn chưa có bộ giao hoàn chỉnh.

Nguyên mẫu cũ đã có chỉnh năm cảnh, xem trước, phiên bản và tải JSON/SRT, nhưng video do chương trình khác tạo riêng; thay đổi của người dùng chưa đi thẳng tới video mới. Dữ liệu cũng là bộ minh họa cố định. Chỉ cải thiện biểu mẫu hay thêm một nhân vật đẹp vẫn chưa nối được vật liệu tại hiện trường với kết quả thực tế.

Vì vậy, bản thiết kế lại lấy nhiệm vụ đầy đủ làm trung tâm: lập thương hiệu và câu chuyện, chuyển chuyện thành chỉ dẫn chụp có thể làm theo, đưa ảnh riêng trở lại biên tập, rồi đóng gói nhiều bản cho cùng chiến dịch. Nhân vật và giao diện hoàn thiện cao phục vụ nhận diện, phân cấp thông tin và thao tác; chức năng được xét qua dòng dữ liệu, ảnh và tệp thật.

## 2. Đối tượng và tình huống ứng dụng

Đối tượng là chủ cửa hàng hoặc người phụ trách nội dung chưa có đội dựng chuyên trách. Từ trang studio, người dùng tạo dự án bằng thương hiệu, sản phẩm, giá, đối tượng và giọng văn. Ứng dụng tạo facts và quy tắc sáng tạo cho dự án đó, không tự đưa ảnh đồ uống mẫu vào sản phẩm riêng. Tám dự án gần nhất được lưu trong thư viện cục bộ để tiếp tục chiến dịch.

Ví dụ, cửa hàng quảng bá sản phẩm mới trước tiên xác nhận giá/thông tin trong Wiki, sau đó so sánh hướng giới thiệu, cảm quan và lựa chọn theo giá. Sau khi chọn, huấn luyện viên chụp hướng dẫn từng cảnh về chủ thể, bố cục, ánh sáng, giữ máy và chỗ cho phụ đề. Người dùng có thể chụp theo cẩm nang rồi tải ảnh vào đúng cảnh, hoặc chủ động mở máy ảnh để lấy ảnh tĩnh. Trở lại editor, họ sửa hình, phụ đề và thời lượng, lưu phiên bản rồi kiểm tra.

Bộ nội dung chuyển bản gốc thành câu chuyện dọc đầy đủ, bản vuông trọng tâm sản phẩm và câu chuyện thương hiệu ngang. Người dùng xem bố cục, bài đăng và chọn bản cần dựng, rồi tải riêng hoặc tải cả ZIP. Quy trình kết nối việc định chụp gì, chụp ra sao, chỉnh thế nào và giao những tệp nào thành một nhiệm vụ có thể nghiệm thu.

## 3. Kiến thức nguồn và sinh nội dung có kiểm soát

Wiki là trung tâm nội dung. Facts có ID, nội dung, nguồn và trạng thái duyệt; giọng thương hiệu/quy tắc sáng tạo được lưu riêng để cảm giác muốn truyền đạt không biến thành công dụng sản phẩm. Mỗi cảnh trỏ về dữ liệu qua sourceIds và ảnh qua assetId. Khi giá hoặc nguồn thay đổi cần kiểm tra lại, không kế thừa dấu đạt cũ.

Truy xuất dùng so khớp từ vựng để đưa các bản ghi đã duyệt, có kết quả phù hợp vào mô hình. Chưa dùng embeddings hay cơ sở dữ liệu vector. Trường nguồn không có nghĩa chương trình đã tự đọc toàn bộ trang web. Trích dẫn hỗ trợ truy vết; ngữ nghĩa của cả câu vẫn cần kiểm tra.

Ba chiến lược khác nhau về thứ tự và công việc hình ảnh: giới thiệu tạo nhận diện trước; cảm quan mở bằng chi tiết và bối cảnh sống; lựa chọn đưa thông tin/giá sớm hơn. Khi chưa cấu hình mô hình, giao diện ghi rõ bộ máy minh họa cục bộ. Với dịch vụ cục bộ và khóa nhà cung cấp, luồng thật tạo cả ba bản, đánh giá chung, rồi sửa chung một lần nếu cần, tối đa ba yêu cầu. Sửa thủ công, hướng dẫn chụp, chuyển thể bộ nội dung và dựng lại không gọi mô hình.

Đối thoại mang lịch sử có giới hạn cùng dự án hiện tại, giải thích hướng kể và đề nghị sửa cảnh được chọn. Người dùng xem rồi bấm áp dụng; máy chủ bảo vệ ID cảnh/ảnh, kiểm tra nguồn và định dạng. Thiếu khóa, hết thời gian, JSON lỗi hay kiểm tra cuối không đạt đều báo thật và giữ dự án, không thay bằng câu mẫu rồi gọi là AI thành công.

## 4. Huấn luyện viên chụp: Nối câu chuyện với ảnh thật

ShotCoach đọc phân cảnh đang làm thay vì đưa một bài hướng dẫn nhiếp ảnh rời rạc. Theo mục đích cảnh, tiêu đề và tỷ lệ, hệ thống chọn hướng dẫn bố cục, ánh sáng, ổn định và vùng an toàn. Cảnh thông tin giá, chi tiết, sinh hoạt và kết thương hiệu có cách chụp khác nhau. Đây là quy tắc sáng tạo có thể giải thích, chưa phân tích thành phần trong ảnh hoặc chấm điểm bằng mô hình thị giác.

Người dùng lưu ghi chú từng cảnh và tự xác nhận đã chụp xong. Bộ đếm dựa vào xác nhận đó; ảnh tham khảo không tự biến thành bằng chứng đã thực chụp. Ảnh tải lên giữ dữ liệu gốc. Máy ảnh chỉ xin quyền sau nút mở rõ ràng; nó lấy ảnh đầy đủ vào cảnh được chọn, không ghi âm hay quay video. Đóng màn hình cần dừng luồng; quyền thiết bị và camera thật được kiểm thử riêng.

Cẩm nang ngoại tuyến nhúng ảnh tham khảo, phụ đề, hướng dẫn, thời lượng, nguồn và ghi chú vào một tệp HTML để xem hoặc in tại hiện trường. Vì vậy storyboard trở thành tài liệu hành động để bổ sung ảnh thật. Sau khi chụp, quay lại studio chỉnh tiếp với danh tính dữ liệu giữ nguyên.

## 5. Nhân vật, hình ảnh và không gian biên tập

PIP 小拍 là đạo diễn sáng tạo nguyên bản. Ba tài sản RGBA được tạo bằng ImageGen: toàn thân 1024×1536, cận cảnh nhìn người dùng 1146×1372 và cận cảnh xem xét công việc 1147×1372. Tóc bạc, áo khoác tím mận, áo ngà, phụ kiện khung phim vàng và máy tính bảng tạo nhận diện. Tư thế nhìn và xem xét phục vụ hướng dẫn và trạng thái xử lý; chương trình đổi theo lúc thật sự sinh, trả lời hoặc dựng.

Studio dùng mực tối, tím mận và vàng champagne, với khung cảnh trường quay, vật liệu nhân vật và phân cấp chữ. Trang chủ đưa vào thư viện/chiến lược; phần làm việc tách theo mục đích: editor, chụp, Wiki, bộ nội dung và phiên bản. Hệ hình ảnh hỗ trợ cấu trúc chức năng.

Editor có ảnh, phụ đề song ngữ, nguồn, thời gian và thứ tự. Canvas xem trước dùng chung hàm vẽ với đường dựng trình duyệt để giảm lệch bố cục. Phiên bản lưu toàn bộ Project; trước đổi mẫu hoặc khôi phục có bản sao. IndexedDB chỉ nằm trong cùng trình duyệt, JSON mới là bản sao mang sang thiết bị khác. Nhân vật là nhóm trạng thái tĩnh được sinh khi phát triển, chưa phải sinh ảnh lúc chạy hay hoạt ảnh từng khung.

## 6. Nhiều bản giao từ một bản gốc

Khi dựng một bản, Project được cố định thành snapshot; thời lượng từng cảnh chuyển thành số khung nguyên ở 24fps. MP4 và SRT dùng cùng ranh giới cộng dồn. Trình duyệt dùng Canvas, WebCodecs AVC và mp4-muxer; khi không hỗ trợ có đường Pillow/FFmpeg cục bộ. Ba kích thước là 720×1280, 720×720 và 1280×720, hiện không có giọng đọc/nhạc.

Bộ nội dung không kéo giãn video đã hoàn thành. Bản dọc và ngang vẽ lại ảnh, phụ đề và thương hiệu theo bố cục mới; bản vuông chọn từ các cảnh đã biên tập để làm câu chuyện ngắn trọng tâm sản phẩm, giá và thương hiệu. Chữ, ID cảnh và nguồn được giữ; từng bản cho chỉnh thời lượng/bài đăng và vẫn kiểm tra giá/nguồn. Chuyển thể không tự thêm dữ kiện hoặc khuyến mại, không gọi mô hình.

Mỗi bản có video, phụ đề, Project và manifest; bộ chung thêm bản gốc, quan hệ chuyển thể và bài đăng. ZIP lưu parent snapshot hash, output hash và hash tệp để đối chiếu gốc/đầu ra. Các bản được dựng lần lượt để kiểm soát bộ nhớ; khi hủy/lỗi giữ các bản đã xong. Hệ thống chỉ giao tệp, không tự đăng mạng xã hội; quy cách đăng thực tế cần kiểm tra riêng.

## 7. Kiểm chứng và áp dụng kiến thức

Có ba nhóm bằng chứng hiện tại. 27 kiểm thử frontend đạt, gồm nguồn, giá, khuyến mại, ảnh, ID, timeline, ba hướng minh họa có thể xuất, sản phẩm riêng không sót mô tả đồ uống và so sánh đủ trường. 29 kiểm thử backend đạt, gồm không có kết quả truy xuất, lịch sử hữu hạn, giới hạn sinh, bảo vệ trường, ảnh an toàn, chữ và thiếu khóa. Điều phối mô hình dùng đối tượng thay thế có kiểm soát, không chứng minh chất lượng nhà cung cấp thật.

16 kiểm thử bộ nội dung đạt: ba quy cách, chọn cảnh vuông, chia lại đúng 24fps, không đổi gốc, giữ byte ảnh/Wiki, chặn sai giá/khuyến mại và quan hệ hash ZIP. Test ZIP dùng fixture bytes được ghi rõ, không mã hóa video thật. Cần nghiệm thu riêng việc dựng cả bộ qua trình duyệt. Ngoài ra có một ca dựng nguyên sinh thật 20 giây, 720×1280, 24fps, 480 khung, giải mã toàn bộ FFmpeg exit code 0 và lưu hash nguồn/tệp. Xem [trạng thái nghiệm thu](acceptance.md) cùng hồ sơ gốc.

| Bài học | Chức năng cụ thể | Vấn đề được giải quyết |
| --- | --- | --- |
| HW6 | Prompt đạo diễn, lịch sử giới hạn, dự án và gợi ý từng cảnh | Hiểu nhiệm vụ và sửa đổi mới nhất |
| HW7 | Wiki đã duyệt và tìm từ vựng, chưa phải vector | Có căn cứ để kiểm tra nội dung |
| HW8 | Ba bản, đánh giá chung, sửa khi cần | Không giao thẳng bản nháp chưa kiểm tra |
| HW9 | AGENTS.md, hợp đồng dữ liệu/xuất; tính có thể mang ra hiện trường của phiếu cảnh | Giữ nhất quán khi mở rộng, storyboard thành việc làm |
| HW10 | Wiki trung tâm và luồng/nhánh lỗi | Nối nguồn, quyết định và sản phẩm |
| HW12 | Ba trạng thái nhân vật với đặc trưng/màu/prompt cố định | Giữ nhận diện qua nhiều mục đích |

Cần chứng cứ thao tác riêng cho cẩm nang, camera, thư viện và nhiều bản xuất; có mã không đồng nghĩa mọi thứ đã đạt. Nghiên cứu năm người dùng mục tiêu chưa thực hiện, nên không có số phần trăm tiết kiệm thời gian, hài lòng, chuyển đổi hoặc bán hàng. Tự động hóa, thao tác người phát triển và hiệu quả người thật là ba tầng bằng chứng khác nhau.

## 8. Đóng góp và giới hạn

Nâng cấp thực chất là quy trình “kiến thức sản phẩm—chọn chuyện—hành động chụp—sửa cảnh—giao nhiều bản” có truy vết. Wiki giữ căn cứ, ShotCoach biến kịch bản thành công việc tại hiện trường, thư viện/phiên bản duy trì sáng tạo, bộ giao giảm dữ liệu rời rạc khi làm nhiều định dạng. Các chức năng dùng chung Project, tạo đóng góp tích hợp; hiệu quả còn cần nghiên cứu người dùng.

Giới hạn gồm tìm từ vựng chưa bao quát đồng nghĩa, quy tắc chưa bao hết ngữ nghĩa, chất lượng mô hình và mã hóa trình duyệt. Hướng dẫn chụp theo quy tắc; camera chỉ chụp ảnh, chưa có hiểu ảnh, quay/dựng video nguồn hay đăng tự động. Backend cho một người, không có tài khoản nhiều người hay đồng bộ đám mây. Nhân vật gồm ba ảnh tĩnh; âm thanh và hoạt ảnh đầy đủ ngoài lõi lần này. API thật, camera thật và nghiên cứu người dùng cần điều kiện và nghiệm thu riêng.

## 9. Kết luận toàn dự án

ClipPilot Studio phát triển từ nguyên mẫu phân cảnh chủ yếu minh họa thành studio bao phủ tiền kỳ, ảnh tại hiện trường và giao tệp. Kiến thức nguồn giữ ranh giới sự thật; ba hướng kể giúp lựa chọn; ShotCoach và cẩm nang nối hiện trường; editor, phiên bản cùng hash bản gốc quản lý một hoặc nhiều kết quả. PIP 小拍 và không gian điện ảnh cung cấp nhận diện và điểm thao tác thống nhất cho các năng lực đó.

Nhiệm vụ trọng tâm là giúp người thiếu đội chuyên trách hiểu vì sao chụp mỗi cảnh, cần ảnh nào, sửa thế nào và cuối cùng giao tệp gì. Các test và ca dựng đại diện tạo một phần căn cứ kỹ thuật; giá trị đầy đủ phải được xét từ khả năng người thật hoàn thành luồng. Ưu tiên tiếp theo là nghiệm thu video đầu-cuối và thiết bị thật, sau đó so cùng nhiệm vụ về thời gian, lỗi và gánh nặng chỉnh sửa, để chất lượng hình ảnh và giá trị sử dụng cùng được đánh giá.

## AI, nguồn và phạm vi đánh giá

ChatGPT/Codex hỗ trợ yêu cầu, nội dung, mã, tài sản và tài liệu theo các chỉ đạo liên tục của người dùng. 晴青飲所, 青檸氣泡飲 và NT$60 đều hư cấu; năm ảnh sản phẩm và ảnh trường quay là tài sản AI được sinh trong phát triển, không chứng minh công thức hay ảnh chụp thật. Xem [nguồn ảnh](asset-provenance.md). Chưa có đầy đủ quy chuẩn cuối kỳ chính thức để tuyên bố đã đối chiếu toàn bộ hoặc bảo đảm điểm.
