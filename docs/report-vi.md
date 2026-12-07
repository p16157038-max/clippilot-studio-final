# ClipPilot Studio: Từ chụp sản phẩm đến bộ nội dung nhiều phiên bản

NCKU · P16157038 · Thạc sĩ năm nhất ngành Hệ thống · 陳世豐

Phiên bản báo cáo: v11, ngày 07/12/2026. Bản phát hành và kết quả kiểm chứng được đối chiếu theo commit trong kho mã và [hồ sơ nghiệm thu](acceptance.md).

Bản chạy công khai: [ClipPilot Studio](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site)

Mã nguồn và hướng dẫn chạy: [GitHub · clippilot-studio-final](https://github.com/p16157038-max/clippilot-studio-final)

## Tóm tắt

ClipPilot Studio giải quyết sự rời rạc giữa dữ liệu sản phẩm, chụp ảnh, quyết định biên tập và bàn giao nội dung của cửa hàng nhỏ. Ứng dụng nối Wiki thương hiệu, kể chuyện, chụp, so sánh và bộ nội dung trong cùng dự án; lần nâng cấp này dùng khảo sát tài liệu chính thức của sáu sản phẩm tương tự để tổ chức lại luồng từ tạo tác phẩm đến giao tệp. Bàn sản xuất chỉ ra bước tiếp theo, ảnh còn thiếu và nội dung cần duyệt dựa trên dữ liệu thật; bộ khởi đầu thương hiệu tái sử dụng giọng văn và chủ đề nhưng loại giá, dữ kiện và ảnh của sản phẩm cũ. Đề xuất đạo diễn có căn cứ, giữ quyền quyết định ở người dùng; cẩm nang sản xuất đưa hình, chữ và nguồn ra ngoài vùng biên tập. Máy quay 小映 nguyên bản HW12 có bảy tư thế và bốn mươi hai đoạn diễn 3D, bổ sung tương tác trực tiếp cùng phản hồi theo công việc. Đóng góp toàn dự án là nối căn cứ nội dung, nhiệm vụ sản xuất, lựa chọn biên tập, phản hồi trạng thái và tệp cùng phiên bản thành một quy trình truy vết được. Hiệu quả thương mại, chất lượng mô hình thật và khả năng chạy trên thiết bị cần được đánh giá riêng.

## 1. Bối cảnh và lý do thiết kế lại

Cửa hàng nhỏ có điện thoại và sản phẩm nhưng thiếu người lên ý tưởng, chụp và dựng. Một đoạn quảng cáo chưa giải quyết được mở đầu, ảnh cần chuẩn bị, thời điểm xuất hiện giá và bố cục cho từng nơi trưng bày. Khi công việc rời rạc giữa chat, album, phần mềm dựng và thư mục, sửa nội dung dễ làm lệch giá, chữ và ảnh; có video vẫn chưa có bộ giao hoàn chỉnh.

Nguyên mẫu cũ đã có chỉnh năm cảnh, xem trước, phiên bản và tải JSON/SRT, nhưng video do chương trình khác tạo riêng; thay đổi của người dùng chưa đi thẳng tới video mới. Dữ liệu cũng là bộ minh họa cố định. Chỉ cải thiện biểu mẫu hay thêm một nhân vật đẹp vẫn chưa nối được vật liệu tại hiện trường với kết quả thực tế.

Vì vậy, thiết kế lấy nhiệm vụ đầy đủ làm trung tâm: lập thương hiệu và câu chuyện, chuyển thành chỉ dẫn chụp, đưa ảnh riêng trở lại biên tập, so sánh chuyển động/thời lượng rồi đóng gói nhiều bản. Khi ảnh và chữ đã đúng, người làm vẫn phải quyết định hình di chuyển thế nào, mỗi cảnh dừng bao lâu và phương án nào nên giữ. Creative Lab đưa các quyết định ấy vào bản nháp có thể bỏ và phần xem so sánh cùng cảnh. Nhân vật và giao diện hỗ trợ nhận diện, phân cấp thông tin; dòng dữ liệu, ảnh và tệp thật là căn cứ nghiệm thu.

Lần phát triển tiếp theo xác định khoảng cách giữa khả năng điều chỉnh và hiểu lý do cần điều chỉnh. Thêm tùy chọn chuyển động vẫn có thể để người mới tự xử lý mật độ phụ đề, thứ tự thông tin và ảnh lặp; nhân vật chỉ phát tư thế cũng chưa đảm nhiệm công việc cụ thể. Vì vậy, nhân vật được nối với dữ liệu có thể tính lại, đề xuất xem thử và so sánh trước/sau; tạo hình đồng thời được sửa để liên tục với HW12. Mục tiêu là làm tương tác phục vụ nhiệm vụ sáng tạo, thay vì tăng phần trang trí hoặc số thông số.

Khảo sát lần này tiếp tục xem xét khoảng cách giữa có nhiều công cụ và hoàn thành được công việc. Hướng dẫn Descript bắt đầu từ mục tiêu rồi tiếp tục chỉnh sửa; Canva đưa tài sản thương hiệu có thể dùng lại vào luồng thiết kế; Adobe Express tổ chức nội dung và đích đến trước khi phát hành. Từ đó, dự án xác định ba hướng cải tiến: bắt đầu rõ ràng, giữ thương hiệu nhất quán và kiểm tra trước khi bàn giao. Các quan sát dựa trên [hướng dẫn chính thức Descript](https://www.descript.com/blog/article/underlord-ai-video-editor-primer), [Brand Templates của Canva](https://www.canva.com/help/using-brand-templates/) và [quy trình chia sẻ của Adobe](https://helpx.adobe.com/express/web/publish-and-share/share-to-social-media/schedule-publish-social-posts.html).

Ba quyết định triển khai tương ứng là bàn sản xuất với hành động tiếp theo cụ thể, bộ khởi đầu thương hiệu tách khỏi dữ kiện từng sản phẩm, và cẩm nang đi kèm kiểm tra kỹ thuật cùng xác nhận của con người. Nguyên tắc trạng thái tương tác của Rive, tính liên tục tài sản của LTX và cách phân chia vai trò avatar của HeyGen cũng được xem xét; toàn bộ sáu đối chiếu có trong [khảo sát sản phẩm](product-benchmark.md). Đây là cơ sở thiết kế, chưa phải thử nghiệm tính năng trả phí, nghiên cứu khách hàng hoặc tích hợp các nhà cung cấp đó.

## 2. Đối tượng và tình huống ứng dụng

Đối tượng là chủ cửa hàng hoặc người phụ trách nội dung chưa có đội dựng chuyên trách. Từ trang studio, người dùng chọn mục đích sử dụng, tỷ lệ, thời lượng mục tiêu, thương hiệu, sản phẩm, giá, đối tượng và giọng văn. Ứng dụng tạo dữ kiện và quy tắc sáng tạo cho dự án đó, không đưa ảnh đồ uống mẫu vào sản phẩm riêng. Tám dự án gần nhất được lưu trong thư viện cục bộ để tiếp tục chiến dịch. Bộ khởi đầu thương hiệu lưu riêng tên, giọng văn, đối tượng và chủ đề thị giác; sản phẩm tiếp theo có giá, dữ kiện, ảnh và phân cảnh mới, tránh lẫn thông tin của hoạt động trước.

Bàn sản xuất là lối vào chính để hoàn thành công việc. Trạng thái hiện tại quyết định hành động tiếp theo, dẫn thẳng tới Wiki, chụp, biên tập hoặc xuất tệp. Bảng liên hệ từng cảnh cho thấy ảnh đã có, ảnh thiếu và trường hợp dùng lại cùng một hình. Việc có ảnh chỉ chứng minh dữ liệu đã được gán, chưa xác nhận nội dung hay chất lượng ảnh. Lỗi chặn xuất được tách với gợi ý sáng tạo, giúp người dùng xử lý điều bắt buộc trước khi cân nhắc chỉnh sửa thêm.

Ví dụ, cửa hàng quảng bá sản phẩm mới trước tiên xác nhận giá/thông tin trong Wiki, sau đó so sánh hướng giới thiệu, cảm quan và lựa chọn theo giá. Sau khi chọn, huấn luyện viên chụp hướng dẫn từng cảnh về chủ thể, bố cục, ánh sáng, giữ máy và chỗ cho phụ đề. Người dùng chụp theo cẩm nang rồi tải ảnh vào đúng cảnh, hoặc chủ động mở camera để lấy ảnh tĩnh. Trở lại phần biên tập, họ sửa hình, phụ đề Trung phồn thể/Việt và thời lượng. Giao diện có Trung phồn thể và English; chuyển ngôn ngữ giao diện giữ nguyên dữ liệu thương hiệu và phụ đề do người dùng viết, không tạo phụ đề video tiếng Anh.

Người dùng vào [Director’s Room](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site/?view=director), lần lượt đọc tác phẩm, chọn ý đồ và thử bản mới. Mỗi quan sát có cảnh cùng căn cứ cụ thể; sơ đồ câu chuyện đánh dấu cảnh đổi vị trí. Khi đổi thứ tự, A/B dùng tiến độ tương đối toàn phim để khác biệt tự sự hiện rõ. Cử chỉ chỉ dẫn và trình bày của 小映 theo thao tác hiện tại; quyết định giữ hay bỏ thuộc về người dùng.

Khi cần chỉnh máy quay, [Creative Lab](https://clippilot-studio-p16157038.knobbyharp64.chatgpt.site/?view=lab) cho thay hướng, cường độ, mờ dần và nhịp của một cảnh hoặc toàn phim. A/B ở đây đồng bộ theo tiến độ tương đối cùng cảnh, giữ thời lượng gốc. Trước khi áp dụng, hệ thống lưu toàn bộ bản gốc; nếu sao lưu thất bại hoặc dự án đã đổi, bản nháp được giữ và không ghi đè nội dung mới.

Khi bản thảo hoàn tất, người dùng trở lại bàn sản xuất để duyệt phụ đề, cắt ảnh, giá và quyền dùng hình. Xác nhận gắn với nội dung hiện tại; thay đổi dự án làm phát sinh yêu cầu duyệt lại để dấu xác nhận của bản cũ không che nội dung mới. Cẩm nang sản xuất ngoại tuyến giữ hình, chữ, nguồn và việc còn thiếu phục vụ chụp hoặc bàn giao; nó không thay video hay giấy phép hình ảnh. Bộ nội dung tiếp tục tạo câu chuyện dọc đầy đủ, bản vuông trọng tâm sản phẩm và bản ngang thương hiệu. Người dùng xem trước bố cục, bài đăng rồi tải riêng hoặc cả ZIP. Quy trình nối bước cần làm trước, chụp, biên tập và giao tệp thành một nhiệm vụ đầy đủ có thể kiểm tra.

## 3. Kiến thức nguồn và sinh nội dung có kiểm soát

Wiki là trung tâm nội dung. Facts có ID, nội dung, nguồn và trạng thái duyệt; giọng thương hiệu/quy tắc sáng tạo được lưu riêng để cảm giác muốn truyền đạt không biến thành công dụng sản phẩm. Mỗi cảnh trỏ về dữ liệu qua sourceIds và ảnh qua assetId. Khi giá hoặc nguồn thay đổi cần kiểm tra lại, không kế thừa dấu đạt cũ.

Truy xuất dùng so khớp từ vựng để đưa các bản ghi đã duyệt, có kết quả phù hợp vào mô hình. Chưa dùng embeddings hay cơ sở dữ liệu vector. Trường nguồn không có nghĩa chương trình đã tự đọc toàn bộ trang web. Trích dẫn hỗ trợ truy vết; ngữ nghĩa của cả câu vẫn cần kiểm tra.

Ba chiến lược khác nhau về thứ tự và công việc hình ảnh: giới thiệu tạo nhận diện trước; cảm quan mở bằng chi tiết và bối cảnh sống; lựa chọn đưa thông tin/giá sớm hơn. Khi chưa cấu hình mô hình, giao diện ghi rõ bộ máy minh họa cục bộ. Với dịch vụ cục bộ và khóa nhà cung cấp, luồng thật tạo cả ba bản, đánh giá chung, rồi sửa chung một lần nếu cần, tối đa ba yêu cầu. Sửa thủ công, hướng dẫn chụp, Creative Lab, chuyển thể bộ nội dung và dựng lại không gọi mô hình. Lab chỉ đổi thông số trình bày và thời lượng; sự thật, ID cảnh, ảnh, nguồn và nội dung phụ đề được giữ.

Đối thoại mang lịch sử có giới hạn cùng dự án hiện tại, giải thích hướng kể và đề nghị sửa cảnh được chọn. Người dùng xem rồi bấm áp dụng; máy chủ bảo vệ ID cảnh/ảnh, kiểm tra nguồn và định dạng. Thiếu khóa, hết thời gian, JSON lỗi hay kiểm tra cuối không đạt đều báo thật và giữ dự án, không thay bằng câu mẫu rồi gọi là AI thành công.

## 4. Huấn luyện viên chụp: Nối câu chuyện với ảnh thật

ShotCoach đọc phân cảnh đang làm thay vì đưa một bài hướng dẫn nhiếp ảnh rời rạc. Theo mục đích cảnh, tiêu đề và tỷ lệ, hệ thống chọn hướng dẫn bố cục, ánh sáng, ổn định và vùng an toàn. Cảnh thông tin giá, chi tiết, sinh hoạt và kết thương hiệu có cách chụp khác nhau. Đây là quy tắc sáng tạo có thể giải thích, chưa phân tích thành phần trong ảnh hoặc chấm điểm bằng mô hình thị giác.

Người dùng lưu ghi chú từng cảnh và tự xác nhận đã chụp xong. Bộ đếm dựa vào xác nhận đó; ảnh tham khảo không tự biến thành bằng chứng đã thực chụp. Ảnh tải lên giữ dữ liệu gốc. Máy ảnh chỉ xin quyền sau nút mở rõ ràng; nó lấy ảnh đầy đủ vào cảnh được chọn, không ghi âm hay quay video. Đóng màn hình cần dừng luồng; quyền thiết bị và camera thật vẫn cần được kiểm thử riêng.

Cẩm nang ngoại tuyến nhúng ảnh tham khảo, phụ đề, hướng dẫn, thời lượng, nguồn và ghi chú vào một tệp HTML để xem hoặc in tại hiện trường. Vì vậy storyboard trở thành tài liệu hành động để bổ sung ảnh thật. Sau khi chụp, quay lại studio chỉnh tiếp với danh tính dữ liệu giữ nguyên.

### 4.1 Tổ chức một vùng biên tập phục vụ công việc liên tục

Bản trước có phân cảnh, xem trước và giao tệp, nhưng biểu mẫu thương hiệu, giới thiệu và đề xuất chiếm nhiều không gian; người dùng khó xem đồng thời cảnh đang chọn, hình, thuộc tính và thứ tự phim. v10 đối chiếu tài liệu thao tác chính thức của Adobe Express, Canva, Descript và CapCut để tổ chức lại vùng làm việc quanh các thành phần này. Đây là nghiên cứu tài liệu công khai, chưa đăng nhập hay thử tính năng trả phí của sản phẩm đối chiếu; [bảng nghiên cứu v10](workflow-benchmark-v10.md) tách quan sát, suy luận thiết kế và giới hạn.

Trên máy tính, tư liệu nằm bên trái, hình xem trước ở giữa, thuộc tính bên phải và timeline bên dưới. Brief và hướng kể chuyện mở khi cần; công cụ hỗ trợ nằm trong menu riêng, còn xuất phim giữ vị trí rõ trên thanh tác phẩm. Thư viện tìm theo tên tệp, lọc đã dùng/chưa dùng, hiển thị số cảnh sử dụng và nguồn; bấm hoặc kéo chỉ gán ảnh cho cảnh hiện tại. Bảng phải chỉnh chữ, thời lượng, nguồn, chuyển động, ngôn ngữ phụ đề và sự xuất hiện của PIP ngay trong trang biên tập.

Các thao tác cũng được sửa để khớp ý nghĩa: tua sẽ tạm dừng và chọn cảnh tương ứng; dừng giữ hình đang phát; vị trí từng khung, điểm đầu cảnh và xuất phim cùng dùng ranh giới 24fps. Di chuyển, sao chép hay xóa cảnh đều đồng bộ lại cảnh chọn và thời gian. Phóng lớn mở đúng hình xem trước; sau xuất, cửa sổ kết quả phát được MP4 vừa tạo. Tính chuyên nghiệp được thể hiện qua sự nhất quán giữa thao tác và kết quả, thay vì suy ra từ số lượng công cụ.

### 4.2 Tách lựa chọn câu chuyện khỏi cách trình bày thành phẩm

Phản hồi sử dụng chỉ ra rằng đổi ảnh vẫn cho cảm giác cùng một video. Nguyên nhân là ba hướng cũ chủ yếu đổi lời và thứ tự kể, trong khi đều dùng ảnh toàn khung với chữ cố định phía dưới. Đồng thời, cách lấy ảnh theo vị trí đầu thư viện có thể đưa ảnh mẫu trở lại sau khi tải ảnh riêng. Lần sửa này xử lý cả bố cục thành phẩm lẫn lựa chọn tư liệu, thay vì chỉ đổi màu giao diện.

Nút “影片風格 / Choose film style” cạnh xem trước cho phép so sánh cùng ảnh và chữ hiện tại qua bốn cách trình bày. Cinematic dùng ảnh toàn khung và chữ đi vào nhẹ; Editorial chia vùng ảnh–chữ, hoán đổi hai bên ở cảnh ngang liền nhau; Kinetic dùng thẻ ảnh chuyển động, chữ lớn, mảng màu và đường tiến độ theo cảnh. Ba tỷ lệ có bố trí riêng. Đổi cách dựng giữ nguyên giá, lời viết, nguồn và thời lượng; dự án cũ chưa có trường này tiếp tục dùng Classic.

“使用自己的照片排列分鏡 / Arrange my photos across scenes” xếp ảnh riêng lần lượt theo thứ tự tải, có lưu phiên bản trước và giải thích rõ khi cần lặp ảnh. Hướng mới ưu tiên ảnh riêng đã gán rồi các ảnh riêng còn lại; khi có ảnh riêng, ảnh mẫu bị loại khỏi danh sách đề xuất. Nhánh mô hình cũng giới hạn danh sách ảnh và từ chối kết quả còn dùng ảnh mẫu bị loại sau lần sửa được phép. Các thao tác này không được mô tả là hiểu nội dung ảnh hay sinh cảnh quay mới. [Thiết kế và minh chứng](creative-variation-v11.md).

## 5. Đạo diễn theo ngữ cảnh, đề xuất có thể so sánh và nhận diện nhân vật

Bộ máy đạo diễn trước tiên đọc các căn cứ có sẵn trong dự án. Mật độ phụ đề tính theo thời lượng từng cảnh, số ký tự Trung và số từ Việt; ảnh lặp so nguồn ảnh thay vì chỉ so asset ID. Thời điểm sản phẩm/giá xuất hiện được xác định bằng tên đầy đủ và số tiền có đơn vị trong phụ đề. Tiêu đề cảnh và tên ảnh chỉ là dấu hiệu văn bản của chi tiết hoặc bối cảnh, không được mô tả thành khả năng hiểu nội dung ảnh. Vì vậy, gợi ý trở lại được cảnh, số liệu hoặc dòng chữ cụ thể, không dùng điểm thẩm mỹ hay dự báo lượt xem thiếu căn cứ.

Khi vượt mức tham khảo tám ký tự Trung hoặc ba từ Việt mỗi giây, hệ thống đề xuất chỉ kéo dài cảnh đó. Nếu thời gian cần vượt 20 giây/cảnh hoặc 120 giây/phim, hệ thống giữ giải thích và yêu cầu rút gọn/chia cảnh thủ công. Ảnh lặp có thể thử đẩy vào rồi kéo ra, đồng thời nói rõ đây chưa phải góc chụp mới. Với mọi cảnh bằng nhau, có thể phân lại thời gian theo mật độ chữ và vai trò văn bản, giữ nguyên tổng số khung ở 24fps. Đây là các lựa chọn biên tập để so sánh, chưa bảo đảm khả năng đọc hay hiệu quả xem.

Ba góc kể tạo ra lựa chọn có thể kiểm tra từ cùng bộ vật liệu. “Để chi tiết mở lời” đưa cảnh đã có nhãn chi tiết lên đầu; “Làm rõ lựa chọn” đưa thông tin sản phẩm/giá hiện có tới sớm; “Dẫn tới phần hé lộ” đặt bối cảnh trước, thông tin trước kết thương hiệu. Trong ca dữ liệu kiểm soát về cốc gốm, tên sản phẩm và giá bắt đầu ở giây 16 của phim 20 giây, tạo cơ sở so với mục tiêu chọn mua; ba đề xuất thực sự tạo thứ tự khác nhau. Đây là kiểm tra dữ liệu, chưa chứng minh người xem thích bản nào hơn.

Mỗi đề xuất giữ dấu so sánh chính xác của bản dự án lúc được xem xét. Khi phụ đề, ảnh, sự thật, brief hoặc ghi chú chụp đổi, đề xuất cũ không được áp dụng thẳng. Hàm áp dụng chỉ nhận thứ tự, thời lượng và chuyển động hợp lệ, từ chối trường nội dung, ảnh hay nguồn ngoài phạm vi; ID cảnh phải là hoán vị đầy đủ của tập hiện có. Đề xuất vào bản nháp riêng, và bản dự án được lưu trước khi cập nhật cuối, bảo vệ chuỗi “lý do—xem khác biệt—người dùng chọn” ở tầng dữ liệu.

Creative Lab tiếp nhận các lựa chọn trình bày và vẫn cho điều khiển từng cảnh: đẩy vào, kéo ra, lia ngang, giữ yên, cường độ và mờ dần. Công cụ phách chỉnh thời lượng theo BPM và nhóm bốn/tám phách, không phân tích hay thêm nhạc. A/B đồng bộ theo tiến độ tương đối cùng cảnh; xem trước và mã hóa dùng chung hình học/khung hình. Chọn thủ công và đề xuất theo ngữ cảnh vì vậy dùng cùng dự án, thay vì tạo video minh họa riêng không quay lại chỉnh được.

Nhận diện nhân vật dựa trên HW12 đã nộp, “ClipPilot 映像小隊”. Nhân vật chính thức 小映 là máy quay nhỏ không phân biệt giới: thân chữ nhật bo góc màu ngà ấm, duy nhất một ống kính tròn lớn màu vàng champagne ở giữa, hai phần lồi bo góc trên đỉnh, tay chân ngắn xanh navy và khăn tam giác xanh sage. HW12 dùng màu gouache và hạt giấy; bản người theo phong cách anime ban đầu đã bị yêu cầu làm lại. Vì vậy, nữ PIP tóc bạc trên web trước là nguyên mẫu không liên tục với nhận diện, không phải kết quả kế thừa nhân vật này.

Nhu cầu tương tác cuối kỳ mở rộng cùng nhận diện thành máy quay 3D dựng bằng Three.js. Hình học cố định và vật liệu PBR tạo thân sứ, hai vòm ngắm, duy nhất một ống kính tối, vòng lấy nét vàng và bảy lá khẩu; các khớp Group điều khiển tay chân, khăn, bảng đạo diễn và bút. Bảy tư thế công việc dùng chu kỳ hai giây, chuyển trạng thái 420 mili giây và hướng nhìn có giới hạn. Bốn mươi hai đoạn diễn bao gồm bước vào, chào, chỉ dẫn, lắng nghe, mời hợp tác, tìm khung hình, tìm dữ liệu, ghi chú, so sánh, cân nhắc, chuẩn bị ba nhịp, đập tay, vươn vai và xoay toàn thân. Mỗi đoạn có chuẩn bị, động tác chính và thu về; bước đi kết hợp di chuyển thân cùng nâng chân luân phiên. Đoạn diễn tạm điều khiển khớp rồi trả về tư thế công việc, tránh cộng chồng nhiều kiểu giơ tay.

Nhân vật phản hồi sự kiện thao tác cục bộ. Chọn một vấn đề có thể hướng chú ý vào nội dung đang xem; chuẩn bị/hiển thị phương án dùng động tác xem xét/trình bày; chỉ sau khi lưu thành công mới xác nhận. Bắt đầu dựng, hoàn tất và lỗi lần lượt có gõ bảng, ăn mừng và nhắc nhở. Trình phát giới hạn hàng đợi, gộp sự kiện lặp hoặc hết hạn và cho nhắc nhở quan trọng chuyển tiếp mềm từ động tác ưu tiên thấp. Nhân vật không chặn biên tập, không phát bù sự kiện cũ sau khi bị ẩn. Thiết lập giảm chuyển động giữ tư thế tĩnh; thiếu WebGL dùng ảnh cùng nhận diện đã tạo trước. Cử chỉ biểu đạt trạng thái công việc và hướng chú ý, không được mô tả là hiểu cảm xúc người dùng hay tự chấm giá trị sáng tạo.

Character Studio có năm nhóm lọc động tác, nút đập tay trực tiếp cùng điều khiển góc nhìn bằng kéo, phím hướng và đặt lại. Ba chuỗi diễn do người dùng bắt đầu nối các động tác theo tình huống; chọn động tác mới, dừng, đổi chế độ, bắt đầu kết xuất atlas hoặc rời màn hình sẽ hủy chuỗi. Ở vùng làm việc đang hiển thị và rảnh, nhân vật thỉnh thoảng nhìn hoặc vươn vai để giữ cảm giác hiện diện; sự kiện công việc được ưu tiên và không phát bù khi quay lại màn hình. Thiết lập giảm chuyển động giữ tư thế tĩnh và tắt chuỗi diễn tự động. Cách triển khai tham khảo nguyên tắc phản hồi theo dữ liệu, không dùng việc phát nhiều động tác để chứng minh nhân vật hiểu nhu cầu. [Rive: tính năng tương tác](https://rive.app/features).

Kết xuất atlas tách với tương tác trực tiếp. Atlas nền đã lưu từ cùng mô hình có 48 ô trong PNG RGBA 1536×1536, lưới tám cột/sáu hàng, 24fps trong hai giây; mọi ô có nội dung alpha nhìn thấy, kích thước/hash lưu ở `hw12-character-assets.json`. Đoạn bước vào được tải riêng thành 71 khung cùng JSON và video kiểm chứng. Đường dựng phim ghép atlas tin cậy ở góc; mô hình 3D trực tiếp và ảnh raster trong video được nghiệm thu riêng, không mô tả thành xuất toàn bộ cảnh 3D. Xoay để quan sát không đổi góc chuẩn của tệp atlas. Đây là giữ danh tính và đổi chất liệu/cách tương tác; lịch sử gouache HW12 giữ nguyên. Giọng đọc do người dùng bắt đầu/dừng, không gọi thêm mô hình và không trở thành thuyết minh MP4.

Trang chủ, phiên tư vấn, biên tập, Lab, chụp, Wiki, bộ giao và phiên bản mỗi phần phục vụ một nhiệm vụ. IndexedDB giữ công việc trong cùng trình duyệt; JSON là bản sao có thể chuyển thiết bị. Nhân vật, lý do, bản nháp và tệp giao cùng nằm trong ngữ cảnh dự án để quyết định có thể sửa, so sánh và truy vết.

### 5.1 Từ chọn đoạn diễn đến điều khiển chuyển động toàn thân

Bản trước chủ yếu cung cấp động tác chọn sẵn, góc nhìn và chuỗi diễn cố định; thân nhân vật chưa liên tục bước theo vị trí người dùng chỉ. Vì vậy, v9 bổ sung PIP Live Atelier, tách mục tiêu chỉ hướng, phản hồi chuyển động và đoạn diễn đã biên soạn, để vị trí và sự chú ý của nhân vật có quan hệ nhìn thấy được với thao tác.

Vị trí đích đi qua bộ điều khiển có giới hạn và giảm chấn trước khi thành chuyển động thân. Quãng đường điều khiển chu kỳ chân trụ/chân đưa luân phiên; tốc độ giảm thì bước chân thu về. Hướng thân, tay, khẩu độ, khăn và bảng đạo diễn phản hồi theo các lớp; chạm nhẹ tạo một nhịp dịch trọng tâm rồi ổn định. Cách này tạo độ trễ giữa bước chân và phụ kiện, thay vì chỉ kéo nguyên hình nhân vật. Đây là hoạt ảnh tính bằng công thức, chưa phải mô phỏng vật lý toàn phần, thu chuyển động hay nhận diện cảm xúc.

Kho diễn tăng từ 28 lên 42 đoạn, bổ sung bước trái/phải, nghiêng nhìn, né, lấy lại thăng bằng, bật nhảy, chào hai tay, chuẩn bị lắng nghe, tán thành/cân nhắc, trình bày và bắt lấy ý tưởng. Ba chuỗi có điểm kết thúc tổ chức buổi gặp, di chuyển và cùng tìm hướng sáng tạo. Người dùng có thể chỉ hướng để lấy lại điều khiển, dừng để hủy đoạn chưa phát, tạm dừng để giữ hình và đặt lại để xóa vị trí cùng vận tốc. Phím hướng, Space và các nút vị trí cung cấp cách thao tác thay thế. Khi dự án thiếu ảnh, nhân vật dẫn về Shot Coach; khi đã có ảnh, lối đi tiếp là so sánh câu chuyện. Phần biểu diễn vì vậy vẫn nối với công việc chính.

Atelier còn dựng phim nhân vật từ cùng mô hình và bộ điều khiển. Tệp H.264 tải qua giao diện có 720×720, 24fps, 420 khung và 17,5 giây, giải mã toàn bộ thành công; vùng nhân vật trong năm đoạn lần lượt có 96, 87, 68, 87 và 82 khung khác nhau. Đây là minh họa đã biên soạn, không phải ghi hình thao tác; phim chưa có âm thanh và được phân biệt với phim sản phẩm. Video gốc, quy cách và mã kiểm tra tệp nằm trong [minh chứng v9](evidence/pip-live-v9/file-verification.json). Kết quả xác nhận chuyển động đã đi vào tệp tải thực tế; độ tự nhiên, hiệu quả công việc và mức hài lòng cần được người dùng thật đánh giá.

## 6. Nhiều bản giao từ một bản gốc

Khi dựng một bản, Project được cố định thành snapshot; thời lượng từng cảnh chuyển thành số khung nguyên ở 24fps. MP4 và SRT dùng cùng ranh giới cộng dồn. Trình duyệt dùng Canvas, WebCodecs AVC và mp4-muxer; khi không hỗ trợ có đường Pillow/FFmpeg cục bộ. Cả hai đọc chuyển động, cường độ, mờ dần và tùy chọn nhân vật của từng cảnh. Ba kích thước là 720×1280, 720×720 và 1280×720. Tệp xuất hiện không có âm thanh; giọng đọc giao diện và thiết lập nhịp không thêm thuyết minh/nhạc vào video.

Bộ nội dung không kéo giãn video đã hoàn thành. Bản dọc và ngang vẽ lại ảnh, phụ đề và thương hiệu theo bố cục mới; bản vuông chọn từ các cảnh đã biên tập để làm câu chuyện ngắn trọng tâm sản phẩm, giá và thương hiệu. Chữ, ID cảnh và nguồn được giữ; từng bản cho chỉnh thời lượng/bài đăng và vẫn kiểm tra giá/nguồn. Chuyển thể không tự thêm dữ kiện hoặc khuyến mại, không gọi mô hình.

Mỗi bản có video, phụ đề, Project và manifest; bộ chung thêm bản gốc, quan hệ chuyển thể và bài đăng. ZIP lưu parent snapshot hash, output hash và hash tệp để đối chiếu gốc/đầu ra. Các bản được dựng lần lượt để kiểm soát bộ nhớ; khi hủy/lỗi giữ các bản đã xong. Hệ thống chỉ giao tệp, không tự đăng mạng xã hội; quy cách đăng thực tế cần kiểm tra riêng.

## 7. Kiểm chứng thực tế và kiến thức được áp dụng

Lần v11 chạy lại **288 kiểm tra**: 212 frontend trong 15 nhóm và 76 backend, không lỗi, backend không bỏ qua; TypeScript và bản dựng chính thức đạt. Giữ nguyên năm ảnh mẫu, chữ, nguồn, thứ tự và thời lượng, chỉ đổi cách trình bày, bộ dựng nguyên sinh của dự án đã xuất ba phim H.264 không âm thanh, mỗi phim 720×1280, 24fps, 240 khung và 10 giây. Cả ba giải mã toàn bộ, mỗi phim có 240 khung khác nhau; mã kiểm tra và snapshot khớp, byte SRT giống nhau. Năm mươi tư mẫu cấu hình đối chiếu vùng bố trí giữa trình duyệt và bộ dựng nguyên sinh; font có thể được vẽ khác theo môi trường. Bộ chọn phong cách cùng ba bố cục xem trước thực đã được quan sát trong trình duyệt, nhưng quyền truy cập trình duyệt sau đó không còn, nên chưa hoàn tất kiểm tra điện thoại và tải MP4 bằng trình duyệt cho các phong cách mới. [Ba phim cùng đầu vào](evidence/film-treatments-v11/same-input-comparison.mp4), [khung hình thực](evidence/film-treatments-v11/same-input-comparison.jpg), [đối chiếu tệp](evidence/film-treatments-v11/verification.json) và [tổng hợp kiểm tra](evidence/film-treatments-v11/test-summary.json) lưu riêng phạm vi bằng chứng; các kết quả cũ dưới đây không được cộng lại.

v10 ngày 07/12/2026 chạy lại **245 kiểm tra**: 186 frontend trong 13 nhóm và 59 backend, không lỗi và backend không bỏ qua; TypeScript cùng bản dựng chính thức đạt. Trường hợp trình duyệt tạo mới thương hiệu “晨光飲所 · QA”, sản phẩm nước chanh có ga, giá NT$68, khung vuông và 20 giây, bắt đầu không có ảnh. Năm ảnh AI có sẵn được tải lên làm tư liệu kiểm thử, gán từng cảnh, đổi chuyển động cảnh cuối và bật PIP hiện tại. MP4 thực tải có 720×720, 24fps, 480 khung, giải mã toàn bộ thành công; năm mốc phụ đề, mã kiểm tra bốn tệp và snapshot khớp nhau. Ảnh gốc giữ nguyên byte; tải lại dự án sau đổi giao diện và bảng công việc vẫn bằng snapshot xuất. Trường hợp này bổ sung minh chứng cho PIP hiện tại trong video sản phẩm xuất bằng trình duyệt; ảnh thử không được mô tả là ảnh chụp thật hay AI sinh tại thời điểm dùng. Xem [thao tác v10](evidence/workspace-v10/browser-checks.json), [đối chiếu tệp](evidence/workspace-v10/file-verification.json) và [kiểm tra](evidence/workspace-v10/test-summary.json).

Bản v9 trước đó chạy lại đầy đủ **235 kiểm tra**: 176 frontend trong 12 nhóm và 59 backend, không lỗi và backend không bỏ qua; TypeScript và bản dựng chính thức đạt. Mười kiểm tra chuyển động mới bao phủ hội tụ, đổi hướng, chân luân phiên, thu bước, phản hồi chạm, đầu vào có giới hạn và đặt lại. Bộ kiểm tra khớp tăng thành 20, gồm tương thích khi lớp chuyển động trở về trung tính. Kiểm tra trình duyệt xác nhận kéo chỉ hướng, phím chạm, tạm dừng giữ nguyên bộ đếm hình rồi tiếp tục, thư viện 42 đoạn, bố cục 390px Trung phồn thể/English không tràn ngang và tải phim thực tế. [Tổng hợp v9](evidence/pip-live-v9/test-summary.json) và [thao tác](evidence/pip-live-v9/browser-checks.json) được lưu riêng; số kiểm tra không thay cho đánh giá hình ảnh hay người dùng.

Bản v8 ngày 06/12/2026 đã chạy lại đầy đủ **224 kiểm tra**: 165 frontend trong 11 nhóm và 59 backend, không lỗi, backend không bỏ qua; TypeScript và bản dựng chính thức đều đạt. Trong thao tác trình duyệt, sản phẩm thử mới giữ giọng thương hiệu nhưng bắt đầu với giá NT$320, không có ảnh hay đặc tính sản phẩm cũ, đúng hướng kể lựa chọn, khung vuông và 15 giây. Thay đổi thời lượng một cảnh làm mở lại cả ba xác nhận; cẩm nang tải thật có đủ năm ảnh nhúng. Động tác xoay được tải thành 88 khung hình khác nhau ở 24fps, sau đó video được giải mã đầy đủ. [Kết quả tệp](evidence/product-v8/file-verification.json), [thao tác trình duyệt](evidence/product-v8/browser-checks.json) và [tổng hợp kiểm tra](evidence/product-v8/test-summary.json) cho phép đối chiếu từng kết luận. Đây là kiểm chứng chức năng và tính nhất quán, chưa đo hiệu quả thương mại hay mức hài lòng của khách hàng.

Nghiệm thu phân biệt quy tắc dữ liệu, tư thế/sự kiện, thao tác và thành phẩm. Bản v7 đã lưu mức cơ sở 134 kiểm tra frontend và 59 backend, tổng cộng 193 đạt, backend không bỏ qua, đối chiếu [CI v7](https://github.com/p16157038-max/clippilot-studio-final/actions/runs/47529089323). Bảng dưới giữ phạm vi của mức cơ sở đó. Bàn sản xuất, bộ thương hiệu và tương tác mới của lần này được kiểm tra theo commit mới, với kết quả cập nhật tại [hồ sơ nghiệm thu](acceptance.md); không lấy số đạt cũ làm kết quả cho mã mới. Điều phối mô hình và vòng đời camera dùng thay thế có kiểm soát, chưa chứng minh nhà cung cấp thật hay thiết bị vật lý đã được thử.

| Phạm vi cơ sở v7 | Kết quả khi đó | Nội dung thực tế |
| --- | --- | --- |
| Nguồn và thời gian ở giao diện | 27/27 | Giá, trích dẫn, phụ đề, ba hướng, sản phẩm riêng và so sánh |
| Mức cơ sở backend v7 và dựng nguyên sinh | 59/59 | Điều phối, nguồn, ngôn ngữ, chuyển động, font, hợp đồng atlas 48 ô và H.264 với 小映; không bỏ qua |
| Bộ nội dung và đóng gói | 18/18 | Ba cách biên tập, giữ bản gốc, nguồn và mã quan hệ cha–con |
| Vòng đời camera | 4/4 | Luồng thay thế; giải phóng thiết bị khi đóng hoặc quyền đến muộn |
| Tách phiên bản theo dự án | 5/5 | Danh sách riêng, tối đa 12 bản mỗi dự án, giữ lịch sử dự án khác |
| Ngôn ngữ giao diện và tách dữ liệu | 20/20 | Trung phồn thể/English, lưu lựa chọn, giữ nguyên dữ liệu tác giả và snapshot xuất |
| Chuyển động, nhịp và nhân vật | 15/15 | Hình học, cường độ, đầu/cuối mờ dần, khung hình nhất quán, lượng hóa nhịp và chọn đúng ô sprite |
| Đạo diễn theo ngữ cảnh | 19/19 | Số liệu, ba thứ tự khác nhau, giữ nội dung/ảnh, chặn đề xuất cũ hoặc vượt quyền, ảnh thiếu và giới hạn thời gian |
| Khớp 3D và đoạn diễn 小映 | 15/15 | Nhận diện, bảy tư thế và mười ba đoạn diễn khi đó, chân nâng luân phiên, chỉ hướng, thu về, hướng nhìn và tài nguyên; chưa đo fps GPU |
| Lịch sự kiện nhân vật | 11/11 | Giới hạn hàng đợi, trùng/lặp, thay sự kiện cũ, ưu tiên nhắc nhở, thu về mềm, giọng đọc, hết hạn và dừng thủ công |

Website công khai ở phiên bản trước được kiểm tra mười thao tác: ghi chú/trạng thái còn sau lưu rồi tải lại; so sánh, phục hồi; chặn giá sai và nguồn bị rút duyệt; tạo sản phẩm khác không mượn ảnh mẫu; đề xuất chỉ sửa một cảnh. JSON trước/sau cho thấy chỉ scene-1 đổi, mảng ảnh giữ nguyên. Bốn màn hình ở 390px không tràn ngang. Đây là tình huống và phiên bản xác định, chưa xác nhận giao diện mới hoặc mọi thiết bị.

Phiên bản trước có chín kiểm tra ngôn ngữ và thao tác Creative Lab: lưu lựa chọn, JSON giống từng byte sau chuyển, áp dụng nháp và giọng đọc. Kết quả v7 nằm ở phiên bản tương ứng của `director-review-tests.json`, `avatar-rig-tests.json` và `avatar-events-tests.json`. Tại v7, đã quan sát WebGL cập nhật trong trình duyệt, phát thực tế động tác chào/chỉ/bước vào và dừng; bộ đếm diễn viên phía sau hộp thoại ngừng khi không hoạt động. Director’s Room cũng đã áp dụng thực tế phương án đổi thứ tự: JSON đối chiếu giữ trường nội dung cảnh, facts, Wiki và ảnh, đồng thời tạo bản sao trước áp dụng. Những thao tác xác định này không chứng minh fps ổn định hay hiệu năng mọi thiết bị.

Nghiệm thu thành phẩm dùng nút thật để tải một bộ đơn, ZIP ba phiên bản và kết quả Creative Lab, rồi đối chiếu MP4, SRT, JSON, manifest và snapshot. Bảng dưới là năm video trình duyệt được giải mã đầy đủ. Đường nguyên sinh còn giữ hồ sơ phim 20 giây; bộ backend v7 dùng thêm phim ngắn để kiểm tra chuyển động, mờ dần và khác biệt pixel của PIP động cùng giải mã đầy đủ. Những phim ngắn ấy không chứng minh mọi tổ hợp kích thước đều đã được thử.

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
| HW12 | Nhận diện máy quay nguyên bản; bảy tư thế 3D, bốn mươi hai đoạn diễn và atlas từ cùng mô hình | Giữ một danh tính xuyên chất liệu, động tác và tệp giao |

Kết quả chứng minh đầu vào xác định hoàn thành quy trình kỹ thuật, chưa chứng minh hiệu quả thương mại. Nghiên cứu năm người dùng mục tiêu chưa thực hiện; không điền số liệu giả về thời gian, hài lòng, chuyển đổi hay bán hàng. Nghiên cứu người thật cần dùng cùng nhiệm vụ để so thời gian, lỗi và gánh nặng sửa.

## 8. Đóng góp và giới hạn

Đóng góp của dự án gồm ba lớp nối với nhau. Thứ nhất, Wiki, nguồn và đề xuất có giới hạn làm nội dung có căn cứ và có thể sửa. Thứ hai, bàn sản xuất tổ chức các công cụ thành nhiệm vụ có bước tiếp theo, kiểm tra ảnh từng cảnh và xác nhận gắn với nội dung hiện tại. Thứ ba, bộ khởi đầu thương hiệu, cẩm nang sản xuất và tệp cùng phiên bản cho phép mang công việc đi và tiếp tục ở hoạt động sau. 小映 dùng danh tính cố định, động tác theo nhiệm vụ và tương tác có thể dừng để phản hồi trạng thái, không có quyền tự ghi đè dữ kiện hay thay quyết định con người. Giá trị tích hợp là giữ nội dung, lý do, tiến độ, lựa chọn và thành phẩm trong cùng dự án; việc giảm thời gian hoàn thành lần đầu hoặc gánh nặng sửa vẫn cần nghiên cứu người dùng.

Giới hạn gồm truy xuất từ vựng chưa bao quát đồng nghĩa, quy tắc chưa bao hết ngữ nghĩa và khác biệt mô hình, mã hóa, WebGL, giọng đọc. Vai trò cảnh được suy từ nhãn chữ, chưa hiểu ảnh; ngưỡng đọc/thứ tự không chứng minh phản ứng khán giả. Camera chỉ lấy ảnh, chưa dựng video nguồn hay tự đăng mạng xã hội; nhịp không phân tích/thêm nhạc, tệp xuất vẫn không có âm thanh. 小映 diễn bằng khớp lập trình, chưa có bắt chuyển động, hiểu cảm xúc người dùng, đồng bộ âm vị hoặc bảo đảm fps cố định. Mô hình trực tiếp và atlas video có phạm vi nghiệm thu riêng. Dịch vụ dành cho một người ở máy cục bộ, chưa có nhiều tài khoản/đồng bộ đám mây. API thật, camera vật lý và nghiên cứu người dùng còn cần kiểm chứng.

Trước thương mại hóa cần xác minh người mới có hoàn thành được video đầu bằng sản phẩm riêng, có phân biệt lỗi bắt buộc với gợi ý hay không, và người nhận bàn giao có tiếp tục được từ cẩm nang. Nếu bổ sung mô hình trả phí hoặc dịch vụ đám mây nhiều người, dự án còn cần tài khoản và cách ly dữ liệu, giới hạn chi phí, lưu/xóa dữ liệu, giám sát và sao lưu. Đây là điều kiện kỹ thuật và nghiên cứu trước vận hành, chưa thể suy ra từ độ hoàn thiện giao diện.

## 9. Kết luận toàn dự án

ClipPilot Studio mở rộng nguyên mẫu phân cảnh thành studio bao quát thương hiệu, kiến thức nguồn, ảnh tại hiện trường, quyết định biên tập và giao nhiều phiên bản. Từ sản phẩm cùng mục đích sử dụng, người dùng tìm bước tiếp theo trên bàn sản xuất, chuẩn bị ảnh và dữ kiện đã duyệt, rồi chọn cách kể cùng chuyển động bằng so sánh có giữ bản gốc. Xác nhận, cẩm nang và video, phụ đề, dự án, hồ sơ hash cùng phiên bản tạo kết quả có thể kiểm tra, bàn giao và quay lại sửa. Bộ khởi đầu thương hiệu hỗ trợ lần sử dụng tiếp theo đồng thời giữ dữ liệu từng sản phẩm độc lập. Chuỗi từ bắt đầu đến tái sử dụng là thành quả trọng tâm của toàn dự án.

Quá trình thiết kế chuyển truy xuất nguồn, Reflection, quy tắc cộng tác, Wiki và phong cách nhân vật từ bài học thành những chức năng có trách nhiệm rõ ràng. Khảo sát sản phẩm tương tự tiếp tục điều chỉnh cách bắt đầu, tái dùng tài sản, kiểm tra sản xuất và giao nội dung; tư liệu, hình xem trước, thuộc tính cảnh chọn và timeline được tổ chức thành một vùng biên tập có thể xem cùng lúc. 小映 giữ danh tính máy quay chính thức HW12, dùng bốn mươi hai đoạn diễn, bảy tư thế, chuyển động toàn thân theo chỉ hướng và chuỗi diễn có điểm kết thúc để biểu đạt chú ý cùng kết quả thao tác; phim từ cùng mô hình lưu lại thành quả nhân vật có thể xem và kiểm chứng. Tiêu chuẩn của chức năng là công việc người dùng hoàn thành được, tính nhất quán dữ liệu và bằng chứng tương ứng; số hoạt ảnh và phong cách thị giác không thay thế nghiệm thu.

Lần sửa thành phẩm tách câu chuyện khỏi cách trình bày, để cùng bộ ảnh và chữ đã duyệt tạo được các bản điện ảnh, tạp chí và đồ họa chuyển động có thể so sánh. Ưu tiên ảnh riêng và thao tác xếp ảnh toàn phim đồng thời xử lý việc ảnh mẫu thay thế tư liệu mới. Ba phim thực cùng đầu vào cùng các kiểm tra bảo toàn dữ liệu là căn cứ cụ thể cho cải tiến này. Thành quả toàn dự án là quy trình sáng tạo đầy đủ cho cửa hàng nhỏ, có nguồn và quyền quyết định của con người, cùng nền tảng tái sử dụng và bàn giao công việc. Hướng tiếp theo là thử mô hình thật, camera vật lý và người dùng làm cùng nhiệm vụ để đánh giá nội dung, khả năng hoàn thành và gánh nặng sửa, sau đó quyết định nhu cầu đám mây và vận hành. Hiệu quả thương mại và học tập phải được xác định bằng nghiên cứu phù hợp, không suy ra từ số lượng chức năng hay số liệu tăng trưởng chưa đo.

## AI, nguồn và phạm vi đánh giá

ChatGPT/Codex hỗ trợ yêu cầu, nội dung, mã, tài sản và tài liệu theo các chỉ đạo liên tục của người dùng. 晴青飲所, 青檸氣泡飲 và NT$60 đều hư cấu; năm ảnh sản phẩm và ảnh trường quay là tài sản AI được sinh trong phát triển, không chứng minh công thức hay ảnh chụp thật. Xem [nguồn ảnh](asset-provenance.md). Chưa có đầy đủ quy chuẩn cuối kỳ chính thức để tuyên bố đã đối chiếu toàn bộ hoặc bảo đảm điểm.
