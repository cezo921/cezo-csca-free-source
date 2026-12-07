const messages = {
  empty: [
    ['Bắt đầu lại với một câu', 'Bài này chưa có lựa chọn được lưu. Hãy chọn một câu dễ hoặc thử bài luyện ngắn trước.'],
    ['Bạn có thể đi từng bước', 'Lượt này còn trống. Khi làm lại, hãy lưu những câu chắc nhất rồi quay lại các câu khó.'],
    ['Một lượt ngắn sẽ dễ bắt nhịp hơn', 'Hãy thử một chủ đề quen thuộc và trả lời vài câu trước khi vào đề đủ thời lượng.'],
  ],
  developing: [
    ['Vẫn còn nhiều điểm để cải thiện', 'Chọn một câu sai, đọc lời giải rồi làm câu tương tự ngay để kiểm tra mình đã hiểu.'],
    ['Có hướng ôn cụ thể rồi', 'Xem chủ đề bạn mất nhiều điểm nhất. Ôn từng kỹ năng nhỏ sẽ dễ hơn làm lại cả đề ngay.'],
    ['Đi tiếp từ phần bạn đã nắm', 'Nếu có câu đã làm đúng, hãy đọc lại cách làm rồi áp dụng ở một câu tương tự.'],
    ['Một lượt chưa tốt vẫn cho bạn dữ liệu', 'Phân biệt câu sai do chưa hiểu với câu bỏ trống do thiếu thời gian. Mỗi nhóm cần cách ôn khác nhau.'],
  ],
  approaching: [
    ['Bạn đang tiến gần mục tiêu luyện tập', 'Tập trung vào chủ đề có nhiều câu sai nhất, rồi làm một lượt ngắn để đo lại.'],
    ['Bạn đã có nền tảng để luyện tiếp', 'Thử giải lại các câu chưa đúng trước khi nhìn lời giải, sau đó so từng bước.'],
    ['Bạn đã nắm được một phần lớn bài', 'Dành lượt tiếp theo để sửa lỗi đọc đề, tính toán hoặc phân bổ thời gian.'],
  ],
  achieved: [
    ['Chúc mừng, bạn đã đạt mốc luyện tập!', 'Giữ nhịp bằng một đề khác và xem kỹ những câu chưa chắc tay.'],
    ['Chúc mừng bạn đã chạm mốc 80%!', 'Dùng sổ ôn tập để củng cố vài điểm còn mất trước khi chuyển sang chủ đề khác.'],
    ['Kết quả đáng ghi nhận!', 'Thử giải một câu tương tự bằng cách khác để kiểm tra độ chắc của kiến thức.'],
    ['Chúc mừng một lượt làm bài tốt!', 'Xem lại một câu bạn đã cân nhắc lâu để tìm cách làm nhanh hơn ở lượt sau.'],
  ],
  perfect: [
    ['Chúc mừng, bạn đúng toàn bộ câu!', 'Thử một đề khác hoặc tăng độ khó để xem bạn có giữ được kết quả này không.'],
    ['Trọn điểm lượt luyện', 'Hãy thử giải thích một câu khó bằng lời của mình hoặc tự nghĩ thêm một cách giải.'],
    ['Một lượt làm bài trọn vẹn!', 'Chuyển sang nhóm kiến thức ít quen thuộc hơn để mở rộng phần bạn đã nắm.'],
  ],
};

export function feedbackFor({ id,score,total,answers }) {
  const answered = Object.keys(answers).length;
  const status = !answered ? 'empty' : score === total ? 'perfect'
    : 100*score >= 80*total ? 'achieved' : 100*score >= 50*total ? 'approaching' : 'developing';
  const variants = messages[status];
  const seed = Array.from(id).reduce((hash,character) => (hash*31+character.charCodeAt(0))>>>0,0);
  const [title,detail] = variants[seed%variants.length];
  return { status,title,detail,success:['achieved','perfect'].includes(status) };
}
