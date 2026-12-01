export type TeenExamBoardId = "A" | "B" | "D1" | "M1" | "M2";

export type TeenExamBoard = {
  id: TeenExamBoardId;
  title: string;
  audience: string;
  category: string;
  summary: string;
  format: string;
};

export const TEEN_EXAM_BOARDS: TeenExamBoard[] = [
  {
    id: "A",
    title: "Bảng A - Tiểu học",
    audience: "Học sinh tiểu học",
    category: "Lập trình trực quan",
    summary: "Làm quen tư duy thuật toán và giải quyết nhiệm vụ bằng chương trình trực quan phù hợp lứa tuổi.",
    format: "Scratch hoặc hình thức theo đề thi từng năm",
  },
  {
    id: "B",
    title: "Bảng B - THCS",
    audience: "Học sinh trung học cơ sở",
    category: "Lập trình",
    summary: "Luyện tư duy giải thuật, xử lý dữ liệu và xây dựng chương trình theo yêu cầu đề bài.",
    format: "Ngôn ngữ lập trình theo quy định của từng đề",
  },
  {
    id: "D1",
    title: "Bảng D1 - Sản phẩm sáng tạo",
    audience: "Học sinh tiểu học",
    category: "Sản phẩm công nghệ",
    summary: "Khám phá cách hình thành ý tưởng, thiết kế và trình bày sản phẩm sáng tạo theo chủ đề.",
    format: "Sản phẩm/giải pháp theo thể lệ từng năm",
  },
  {
    id: "M1",
    title: "Bảng M1 - Toán tư duy",
    audience: "Học sinh tiểu học",
    category: "Toán và tư duy thuật toán",
    summary: "Rèn khả năng nhận biết quy luật, suy luận logic và trình bày cách giải từng bước.",
    format: "Nội dung theo đề thi và thể lệ từng năm",
  },
  {
    id: "M2",
    title: "Bảng M2 - Toán tư duy",
    audience: "Học sinh trung học cơ sở",
    category: "Toán và tư duy thuật toán",
    summary: "Phát triển năng lực suy luận, phân tích bài toán và lựa chọn chiến lược giải phù hợp.",
    format: "Nội dung theo đề thi và thể lệ từng năm",
  },
];

export function getTeenExamBoard(value: string) {
  return TEEN_EXAM_BOARDS.find((board) => board.id.toLowerCase() === value.toLowerCase());
}

export function boardHref(board: TeenExamBoardId) {
  return `/de-thi/bang/${board.toLowerCase()}`;
}
