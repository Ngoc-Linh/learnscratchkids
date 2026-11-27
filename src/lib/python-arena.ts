export type PythonTestCase = {
  input: string;
  expected: string;
};

export type PythonProblem = {
  id: string;
  code: string;
  title: string;
  difficulty: "Dễ" | "Trung bình" | "Khá";
  category: string;
  groupName: string;
  groupId?: string;
  points: number;
  description: string;
  hint?: string;
  examples: string[];
  starterCode: string;
  testCases: PythonTestCase[];
};

export type PythonExam = {
  id: string;
  title: string;
  code: string;
  category: string;
  durationMinutes: number;
  problemIds: string[];
  description: string;
};

// Nhóm bài tập trong tab "Bài tập", cấu trúc giống hệt kỳ thi.
export type PythonPracticeArticle = PythonExam;

export const PYTHON_PROBLEMS: PythonProblem[] = [
  {
    id: "tong-hai-so",
    code: "PY001",
    title: "Tổng hai số",
    difficulty: "Dễ",
    category: "Toán học",
    groupName: "Nhập xuất và tính toán",
    points: 10,
    description:
      "Đọc hai số nguyên từ bàn phím và in ra tổng của chúng.",
    examples: ["Input: 3, 5 → Output: 8"],
    starterCode: "a = int(input())\nb = int(input())\n\n# In tổng của a và b\n",
    testCases: [
      { input: "3\n5", expected: "8\n" },
      { input: "10\n20", expected: "30\n" },
      { input: "-4\n9", expected: "5\n" },
    ],
  },
  {
    id: "dien-tich-hinh-chu-nhat",
    code: "PY002",
    title: "Diện tích hình chữ nhật",
    difficulty: "Dễ",
    category: "Toán học",
    groupName: "Nhập xuất và tính toán",
    points: 10,
    description:
      "Đọc chiều dài và chiều rộng (số nguyên dương), sau đó in ra diện tích hình chữ nhật.",
    examples: ["Input: 4, 3 → Output: 12"],
    starterCode:
      "length = int(input())\nwidth = int(input())\n\n# In diện tích hình chữ nhật\n",
    testCases: [
      { input: "4\n3", expected: "12\n" },
      { input: "7\n5", expected: "35\n" },
      { input: "1\n9", expected: "9\n" },
    ],
  },
  {
    id: "chan-hay-le",
    code: "PY003",
    title: "Chẵn hay lẻ?",
    difficulty: "Trung bình",
    category: "Rẽ nhánh",
    groupName: "Điều kiện",
    points: 20,
    description:
      "Đọc một số nguyên. In ra `Chan` nếu số đó là số chẵn, ngược lại in ra `Le`.",
    examples: ["Input: 8 → Output: Chan", "Input: 5 → Output: Le"],
    starterCode:
      "number = int(input())\n\n# Kiểm tra số chẵn hay lẻ\n",
    testCases: [
      { input: "8", expected: "Chan\n" },
      { input: "5", expected: "Le\n" },
      { input: "0", expected: "Chan\n" },
      { input: "-3", expected: "Le\n" },
    ],
  },
];

export const PYTHON_EXAMS: PythonExam[] = [
  {
    id: "python-co-ban",
    title: "Khởi động Python",
    code: "THI001",
    category: "Python cơ bản",
    durationMinutes: 30,
    problemIds: ["tong-hai-so", "dien-tich-hinh-chu-nhat"],
    description: "Luyện tập nhập dữ liệu, phép tính và cách in kết quả.",
  },
  {
    id: "tu-duy-re-nhanh",
    title: "Thử thách tư duy",
    code: "THI002",
    category: "Rẽ nhánh",
    durationMinutes: 20,
    problemIds: ["chan-hay-le", "tong-hai-so"],
    description: "Thử sức với điều kiện và các bài toán số học cơ bản.",
  },
];

// Dùng khi chưa có DATABASE_URL để giao diện vẫn có article mẫu như kỳ thi.
export const PYTHON_PRACTICE_ARTICLES: PythonPracticeArticle[] = [
  {
    id: "luyen-tap-python-co-ban",
    title: "Khởi động Python",
    code: "BT001",
    category: "Python cơ bản",
    durationMinutes: 30,
    problemIds: ["tong-hai-so", "dien-tich-hinh-chu-nhat"],
    description: "Tập nhập dữ liệu, phép tính và cách in kết quả qua 2 bài tập.",
  },
];

export function parsePythonTestCases(value: unknown): PythonTestCase[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const input = "input" in item ? item.input : undefined;
    const expected = "expected" in item ? item.expected : undefined;
    if (typeof input !== "string" || typeof expected !== "string") return [];
    return [{ input, expected }];
  });
}

export function parsePythonExamples(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function parsePythonProblemIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}
