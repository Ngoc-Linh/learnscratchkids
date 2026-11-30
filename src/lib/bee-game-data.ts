export type BeeAnswerKind = "number" | "char" | "word";
export type BeeLevel = "Dễ" | "Trung bình" | "Khó";

export type BeeQuestion = {
  id: string;
  code: string;
  prompt: string;
  answer: string;
  kind: BeeAnswerKind;
  hint: string;
  explain: string;
};

export type BeeTopic = {
  id: string;
  title: string;
  emoji: string;
  level: BeeLevel;
  desc: string;
  templates: (() => BeeQuestion)[];
};

const STRINGS = ["Python", "Tin hoc", "Chuoi", "Scratch", "Bat dau", "Xin chao"] as const;
const SHORT_STRINGS = ["Python", "Chuoi", "Scratch", "Hello"] as const;
const VARS = ["x", "n", "diem", "tong"] as const;
const COMPARE_OPS = ["==", "!=", "<", ">", "<=", ">="] as const;
const CHAR_POOL = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const WORD_POOL = [
  "Python", "Tin hoc", "Chuoi", "Scratch", "Bat dau", "Xin chao", "Hello",
  "Dat", "Thi", "Lon", "Chan", "Le", "Gioi", "Kha", "Ye",
  "True", "False", "None", "int", "float", "str", "bool", "list",
  "print", "len", "range", "max", "min", "sum", "abs",
] as const;

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function boolWord(value: boolean) {
  return value ? "True" : "False";
}

function q(
  kind: BeeAnswerKind,
  id: string,
  code: string,
  prompt: string,
  answer: string | number | boolean,
  hint: string,
  explain: string,
): BeeQuestion {
  return {
    id,
    code,
    prompt,
    answer: typeof answer === "boolean" ? boolWord(answer) : String(answer),
    kind,
    hint,
    explain,
  };
}

function compare(a: number, b: number, op: (typeof COMPARE_OPS)[number]) {
  switch (op) {
    case "==": return a === b;
    case "!=": return a !== b;
    case "<": return a < b;
    case ">": return a > b;
    case "<=": return a <= b;
    case ">=": return a >= b;
    default: return false;
  }
}

function tri(n: number) {
  return (n * (n + 1)) / 2;
}

// Luôn trả về 6 ô ong khác nhau, có chứa đáp án đúng.
export function buildChoices(answer: string, kind: BeeAnswerKind, count = 6): string[] {
  const values = new Set<string>([answer]);

  if (kind === "number") {
    const base = Number(answer);
    let guard = 0;
    while (values.size < count && guard < 300) {
      const candidate = base + rand(-9, 9);
      values.add(String(candidate));
      guard += 1;
    }
    while (values.size < count) values.add(String(base + values.size));
    return shuffle([...values]);
  }

  if (kind === "char") {
    let guard = 0;
    while (values.size < count && guard < 300) {
      values.add(CHAR_POOL[rand(0, CHAR_POOL.length - 1)]);
      guard += 1;
    }
    while (values.size < count) values.add(`${answer}${values.size}`);
    return shuffle([...values]);
  }

  for (const word of WORD_POOL) {
    if (values.size >= count) break;
    if (word.toUpperCase() !== answer.toUpperCase()) values.add(word);
  }
  while (values.size < count) values.add(`${answer}${values.size}`);
  return shuffle([...values]);
}

const PRINT_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const word = pick(STRINGS);
    return q(
      "word", `print-text-${word}`, `print("${word}")`, "Lệnh print in ra chữ gì?",
      word,
      `Nhìn vào nội dung bên trong dấu nháy: "${word}".`,
      `print("${word}") in ra đúng ${word}.`,
    );
  },
  () => {
    const n = rand(2, 20);
    return q(
      "number", `print-num-${n}`, `print(${n})`, "Lệnh print in ra số mấy?",
      n,
      "print() in ra giá trị bên trong ngoặc đơn.",
      `print(${n}) in ra ${n}.`,
    );
  },
  () => {
    const a = rand(2, 9);
    const b = rand(2, 9);
    return q(
      "number", `print-calc-${a}-${b}`, `print(${a} + ${b})`, "Lệnh print in ra số mấy?",
      a + b,
      `Tính ${a} + ${b} trước, rồi print in kết quả.`,
      `${a} + ${b} = ${a + b}.`,
    );
  },
];

const VARIABLE_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const name = pick(VARS);
    const n = rand(2, 15);
    return q(
      "number", `var-set-${name}-${n}`, `${name} = ${n}\nprint(${name})`,
      `Biến ${name} có giá trị bao nhiêu?`, n,
      `Dòng đầu gán ${name} = ${n}, dòng sau in biến đó.`,
      `${name} = ${n} nên print(${name}) in ra ${n}.`,
    );
  },
  () => {
    const name = pick(["ten", "ho", "mon"] as const);
    const word = pick(STRINGS);
    return q(
      "word", `var-word-${name}-${word}`, `${name} = "${word}"\nprint(${name})`,
      `Biến ${name} giữ chữ gì?`, word,
      "Biến có thể giữ chuỗi, không chỉ giữ số.",
      `${name} = "${word}" nên print(${name}) in ra ${word}.`,
    );
  },
  () => {
    const n = rand(3, 12);
    const add = rand(1, 6);
    return q(
      "number", `var-update-${n}-${add}`, `x = ${n}\nx = x + ${add}\nprint(x)`,
      "Sau khi cập nhật, x bằng mấy?", n + add,
      `Bắt đầu x = ${n}, rồi cộng thêm ${add}.`,
      `x = ${n} + ${add} = ${n + add}.`,
    );
  },
  () => {
    const diem = rand(4, 9);
    return q(
      "number", `var-diem-${diem}`, `diem = ${diem}\nprint(diem + 1)`,
      "Máy in ra số mấy?", diem + 1,
      `Thay diem = ${diem} vào phép tính diem + 1.`,
      `${diem} + 1 = ${diem + 1}.`,
    );
  },
];

const NUMBER_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const a = rand(2, 9);
    const b = rand(2, 9);
    return q("number", `num-add-${a}-${b}`, `print(${a} + ${b})`, "Kết quả phép cộng là mấy?", a + b,
      `Bắt đầu từ ${a}, đếm thêm ${b} bước.`, `${a} + ${b} = ${a + b}.`);
  },
  () => {
    const a = rand(6, 16);
    const b = rand(1, a);
    return q("number", `num-sub-${a}-${b}`, `print(${a} - ${b})`, "Kết quả phép trừ là mấy?", a - b,
      `Đếm ngược ${b} bước từ ${a}.`, `${a} - ${b} = ${a - b}.`);
  },
  () => {
    const a = rand(2, 8);
    const b = rand(2, 7);
    return q("number", `num-mul-${a}-${b}`, `print(${a} * ${b})`, "Kết quả phép nhân là mấy?", a * b,
      `${a} * ${b} là ${a} cộng với chính nó ${b} lần.`, `${a} * ${b} = ${a * b}.`);
  },
  () => {
    const b = rand(2, 6);
    const c = rand(2, 6);
    return q("number", `num-div-${b}-${c}`, `print(${b * c} // ${b})`, "Chia nguyên được mấy?", c,
      `Nghĩ lại: ${b} nhân mấy thì được ${b * c}?`, `${b * c} // ${b} = ${c}.`);
  },
  () => {
    const b = rand(3, 6);
    const c = rand(1, 5);
    const r = rand(1, b - 1);
    return q("number", `num-mod-${b}-${c}-${r}`, `print(${b * c + r} % ${b})`, "Phần dư bằng mấy?", r,
      `Lấy ${b * c} thì chia hết, còn dư mấy?`, `${b * c + r} % ${b} = ${r}.`);
  },
  () => {
    const base = rand(2, 4);
    const k = rand(2, 3);
    return q("number", `num-pow-${base}-${k}`, `print(${base} ** ${k})`, "Lũy thừa bằng mấy?", base ** k,
      `2 ** 3 tức là 2 nhân mình 3 lần.`, `${base} ** ${k} = ${base ** k}.`);
  },
  () => {
    return q("word", "num-type-float", 'print(type(3.5).__name__)', "Kiểu của 3.5 là gì?", "float",
      "Số có dấu thập phân là kiểu float.", "type(3.5) trả về float.");
  },
];

const BOOLEAN_TEMPLATES: (() => BeeQuestion)[] = [
  () => q("word", "bool-true", "print(True)", "Máy in ra gì?", "True",
    "True viết hoa chữ cái đầu, là một trong hai giá trị Boolean.", "print(True) in ra True."),
  () => q("word", "bool-false", "print(False)", "Máy in ra gì?", "False",
    "False là giá trị Boolean còn lại.", "print(False) in ra False."),
  () => {
    const value = rand(1, 9);
    return q("word", `bool-num-${value}`, `print(bool(${value}))`, "Máy in ra gì?", value !== 0,
      "bool(0) là False, mọi số khác 0 là True.", `bool(${value}) là True vì ${value} khác 0.`);
  },
  () => q("word", "bool-zero", "print(bool(0))", "Máy in ra gì?", false,
    "0 là giá trị đặc biệt: bool(0) = False.", "bool(0) in ra False."),
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    return q("word", `bool-cmp-${a}-${b}`, `print(${a} == ${b})`, "Máy in ra True hay False?", a === b,
      `So sánh ${a} và ${b} có bằng nhau không?`, `${a} == ${b} trả về ${boolWord(a === b)}.`);
  },
  () => q("word", "bool-type", 'print(type(False).__name__)', "Kiểu của False là gì?", "bool",
    "True và False thuộc kiểu Boolean, tên kiểu là bool.", "type(False).__name__ là bool."),
];

const COMPARE_TEMPLATES: (() => BeeQuestion)[] = COMPARE_OPS.map((op) => () => {
  const a = rand(1, 10);
  const b = rand(1, 10);
  return q("word", `cmp-${op}-${a}-${b}`, `print(${a} ${op} ${b})`, `Toán tử ${op} trả về gì?`,
    compare(a, b, op),
    `Thay ${a} ${op} ${b} và nhớ: kết quả là True hoặc False.`,
    `${a} ${op} ${b} trả về ${boolWord(compare(a, b, op))}.`);
});

const LOGIC_TEMPLATES: (() => BeeQuestion)[] = [
  () => q("word", "logic-and", "print(True and False)", "Kết quả của and là gì?", false,
    "and chỉ đúng khi cả hai vế đều đúng.", "True and False là False."),
  () => q("word", "logic-or", "print(True or False)", "Kết quả của or là gì?", true,
    "or chỉ cần một vế đúng là đúng.", "True or False là True."),
  () => q("word", "logic-not", "print(not True)", "Kết quả của not là gì?", false,
    "not đảo ngược: True thành False, False thành True.", "not True là False."),
  () => {
    const a = rand(4, 9);
    const b = rand(1, 3);
    const c = rand(1, 3);
    const d = rand(5, 9);
    const result = a > b && c < d;
    return q("word", `logic-mix-${a}-${b}-${c}-${d}`,
      `print(${a} > ${b} and ${c} < ${d})`, "Máy in ra True hay False?", result,
      `Tính từng vế: ${a} > ${b} và ${c} < ${d}, rồi áp dụng and.`,
      `Cả hai vế đều đúng nên and trả về ${boolWord(result)}.`);
  },
  () => {
    const a = rand(1, 9);
    return q("word", `logic-not-eq-${a}`, `print(not (${a} == ${a}))`, "Máy in ra gì?", false,
      `${a} == ${a} luôn đúng, rồi not sẽ đảo lại.`, `not (${a} == ${a}) là False.`);
  },
];

const IF_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const diem = rand(5, 10);
    return q("word", `if-diem-${diem}`,
      `diem = ${diem}\nif diem >= 5:\n    print("Dat")`, "Máy in ra chữ gì?", "Dat",
      `Kiểm tra: ${diem} >= 5 có đúng không?`, `Vì ${diem} >= 5 nên lệnh trong if chạy, in ra Dat.`);
  },
  () => {
    const n = rand(2, 12);
    return q("number", `if-true-${n}`, `if True:\n    print(${n})`, "Máy in ra số mấy?", n,
      "Điều kiện True luôn đúng, nên lệnh bên trong luôn chạy.", `if True chạy và in ra ${n}.`);
  },
  () => {
    const a = rand(6, 12);
    const b = rand(1, 5);
    return q("word", `if-lon-${a}-${b}`,
      `x = ${a}\nif x > ${b}:\n    print("Lon")`, "Máy in ra chữ gì?", "Lon",
      `So sánh ${a} > ${b}.`, `Vì ${a} > ${b} nên if chạy và in ra Lon.`);
  },
  () => q("word", "if-condition", "if 3 > 2:\n    print(\"Chao\")", "Điều kiện if có đúng không?", "True",
    "3 > 2 là một phép so sánh đúng.", "Điều kiện đúng nên if chạy, in ra Chao."),
];

const IF_ELSE_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const diem = rand(1, 10);
    const result = diem >= 5 ? "Dat" : "Thi";
    return q("word", `ifelse-diem-${diem}`,
      `diem = ${diem}\nif diem >= 5:\n    print("Dat")\nelse:\n    print("Thi")`,
      "Máy in ra chữ gì?", result,
      `So sánh ${diem} >= 5: nếu đúng lấy Dat, sai lấy Thi.`,
      `Vì ${diem} >= 5 là ${boolWord(diem >= 5)} nên máy in ${result}.`);
  },
  () => {
    const n = rand(1, 12);
    const even = n % 2 === 0;
    return q("word", `ifelse-chan-${n}`,
      `n = ${n}\nif n % 2 == 0:\n    print("Chan")\nelse:\n    print("Le")`,
      "Máy in ra chữ gì?", even ? "Chan" : "Le",
      `Xem ${n} chia 2 có dư không.`, `${n} ${even ? "chẵn" : "lẻ"} nên in ra ${even ? "Chan" : "Le"}.`);
  },
  () => {
    const a = rand(2, 9);
    const b = rand(2, 9);
    return q("number", `ifelse-max-${a}-${b}`,
      `a = ${a}\nb = ${b}\nif a > b:\n    print(a)\nelse:\n    print(b)`,
      "Máy in ra số lớn hơn là mấy?", Math.max(a, b),
      `So sánh ${a} và ${b}, nhánh nào đúng sẽ in số đó.`,
      `Số lớn hơn giữa ${a} và ${b} là ${Math.max(a, b)}.`);
  },
  () => {
    const diem = rand(1, 10);
    const result = diem >= 8 ? "Gioi" : diem >= 5 ? "Kha" : "Ye";
    return q("word", `ifelse-xep-${diem}`,
      `diem = ${diem}\nif diem >= 8:\n    print("Gioi")\nelse:\n    print("Kha" if diem >= 5 else "Ye")`,
      "Máy in ra chữ gì?", result,
      `So sánh ${diem} với 8, rồi với 5.`,
      `Điểm ${diem} được xếp loại ${result}.`);
  },
];

const FOR_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const n = rand(2, 6);
    return q("number", `for-range-${n}`, `for i in range(${n}):\n    print(i)`,
      "Máy in ra bao nhiêu dòng?", n,
      `range(${n}) chạy từ 0 đến ${n - 1}.`, `range(${n}) có ${n} giá trị nên in ra ${n} dòng.`);
  },
  () => {
    const start = rand(1, 4);
    const stop = start + rand(2, 5);
    return q("number", `for-range2-${start}-${stop}`,
      `for i in range(${start}, ${stop}):\n    print(i)`, "Máy in ra bao nhiêu dòng?", stop - start,
      `range(${start}, ${stop}) lấy từ ${start} đến trước ${stop}.`,
      `Có ${stop} - ${start} = ${stop - start} dòng.`);
  },
  () => {
    const n = rand(3, 7);
    return q("number", `for-sum-${n}`,
      `tong = 0\nfor i in range(1, ${n + 1}):\n    tong = tong + i\nprint(tong)`,
      "Tổng máy in ra là mấy?", tri(n),
      `Cộng các số từ 1 đến ${n}.`, `1 + 2 + ... + ${n} = ${tri(n)}.`);
  },
  () => {
    const word = pick(SHORT_STRINGS);
    return q("number", `for-chars-${word}`, `for ch in "${word}":\n    print(ch)`,
      "Máy in ra bao nhiêu kí tự?", word.length,
      `Vòng lặp đi qua từng hạt của "${word}".`, `"${word}" có ${word.length} kí tự.`);
  },
  () => {
    const n = rand(2, 5);
    return q("number", `for-last-${n}`,
      `for i in range(${n}):\n    print(i * 2)`, "Giá trị cuối cùng máy in là mấy?", 2 * (n - 1),
      `i chạy từ 0 đến ${n - 1}, lấy i cuối nhân 2.`, `i cuối là ${n - 1}, nên in ${2 * (n - 1)}.`);
  },
];

const WHILE_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const n = rand(2, 6);
    return q("number", `while-up-${n}`,
      `i = 0\nwhile i < ${n}:\n    i = i + 1\nprint(i)`, "Máy in ra i bằng mấy?", n,
      `i tăng từ 0 đến khi không còn nhỏ hơn ${n}.`, `Vòng lặp dừng khi i = ${n}.`);
  },
  () => {
    const n = rand(3, 7);
    return q("number", `while-sum-${n}`,
      `tong = 0\ni = 1\nwhile i <= ${n}:\n    tong = tong + i\n    i = i + 1\nprint(tong)`,
      "Tổng máy in ra là mấy?", tri(n),
      `Cộng dồn i từ 1 đến ${n}.`, `1 + 2 + ... + ${n} = ${tri(n)}.`);
  },
  () => {
    const n = rand(3, 8);
    return q("number", `while-down-${n}`,
      `i = ${n}\nwhile i > 0:\n    i = i - 1\nprint(i)`, "Máy in ra i bằng mấy?", 0,
      `i giảm dần đến khi không còn lớn hơn 0.`, `Vòng lặp dừng khi i = 0.`);
  },
  () => {
    const n = rand(2, 6);
    return q("number", `while-count-${n}`,
      `dem = 0\nwhile dem < ${n}:\n    dem = dem + 1\nprint(dem)`, "Máy in ra bao nhiêu?", n,
      `dem tăng thêm 1 mỗi vòng, từ 0 đến ${n}.`, `Sau ${n} vòng, dem = ${n}.`);
  },
];

const FUNCTION_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const a = rand(2, 9);
    const b = rand(2, 9);
    return q("number", `fn-add-${a}-${b}`,
      `def tong(a, b):\n    return a + b\nprint(tong(${a}, ${b}))`,
      "Hàm trả về số mấy?", a + b,
      `Thay a = ${a}, b = ${b} vào a + b.`, `tong(${a}, ${b}) = ${a + b}.`);
  },
  () => {
    const a = rand(2, 8);
    const b = rand(2, 6);
    return q("number", `fn-mul-${a}-${b}`,
      `def nhan(a, b):\n    return a * b\nprint(nhan(${a}, ${b}))`,
      "Hàm trả về số mấy?", a * b,
      `Thay a = ${a}, b = ${b} vào a * b.`, `nhan(${a}, ${b}) = ${a * b}.`);
  },
  () => q("word", "fn-hello", 'def chao():\n    return "Hello"\nprint(chao())',
    "Hàm trả về chữ gì?", "Hello",
    "Nhìn vào dòng return bên trong hàm.", "chao() trả về Hello."),
  () => {
    const n = rand(2, 9);
    return q("number", `fn-double-${n}`,
      `def lap(n):\n    return n * 2\nprint(lap(${n}))`, "Hàm trả về số mấy?", n * 2,
      `Hàm nhân đôi giá trị truyền vào.`, `lap(${n}) = ${n * 2}.`);
  },
  () => q("number", "fn-params", "def tinh(a, b, c):\n    return a + b + c",
    "Hàm có bao nhiêu tham số?", 3,
    "Đếm các tên nằm trong ngoặc sau tên hàm.", "Có a, b, c nên hàm có 3 tham số."),
];

const BUILTIN_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const word = pick(STRINGS);
    return q("number", `bi-len-${word}`, `s = "${word}"\nprint(len(s))`,
      "len(s) bằng mấy?", word.length,
      "len đếm cả dấu cách trong chuỗi.", `"${word}" có ${word.length} kí tự.`);
  },
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    const c = rand(1, 9);
    return q("number", `bi-max-${a}-${b}-${c}`, `print(max(${a}, ${b}, ${c}))`,
      "max() chọn số nào?", Math.max(a, b, c),
      `So sánh ${a}, ${b}, ${c}.`, `Số lớn nhất là ${Math.max(a, b, c)}.`);
  },
  () => {
    const a = rand(2, 9);
    const b = rand(2, 9);
    const c = rand(2, 9);
    return q("number", `bi-min-${a}-${b}-${c}`, `print(min(${a}, ${b}, ${c}))`,
      "min() chọn số nào?", Math.min(a, b, c),
      `So sánh ${a}, ${b}, ${c}.`, `Số nhỏ nhất là ${Math.min(a, b, c)}.`);
  },
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    const c = rand(1, 9);
    return q("number", `bi-sum-${a}-${b}-${c}`, `print(sum([${a}, ${b}, ${c}]))`,
      "sum() cộng bằng mấy?", a + b + c,
      `Cộng ${a} + ${b} + ${c}.`, `${a} + ${b} + ${c} = ${a + b + c}.`);
  },
  () => {
    const n = rand(2, 12);
    return q("number", `bi-abs-${n}`, `print(abs(${-n}))`, "abs() trả về số mấy?", n,
      "abs() lấy giá trị tuyệt đối, bỏ dấu trừ.", `abs(${-n}) = ${n}.`);
  },
  () => q("word", "bi-type-int", "print(type(5).__name__)", "Kiểu của 5 là gì?", "int",
    "Số nguyên có kiểu int.", "type(5).__name__ là int."),
  () => {
    const n = rand(2, 20);
    return q("word", `bi-str-${n}`, `print(str(${n}))`, "str() tạo ra chữ gì?", String(n),
      "str() đổi số thành chuỗi, in ra không có dấu nháy.", `str(${n}) tạo ra "${n}".`);
  },
];

const STRING_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const word = pick(SHORT_STRINGS);
    const i = rand(0, word.length - 1);
    const char = word[i];
    return q("char", `str-idx-${word}-${i}`, `s = "${word}"\nprint(s[${i}])`,
      `Kí tự ở chỉ số ${i} là gì?`, char,
      "Python đếm chỉ số từ 0.", `s[${i}] của "${word}" là "${char}".`);
  },
  () => {
    const word = pick(SHORT_STRINGS);
    const char = word[word.length - 1];
    return q("char", `str-neg-${word}`, `s = "${word}"\nprint(s[-1])`,
      "Kí tự cuối cùng là gì?", char,
      "Chỉ số -1 lấy kí tự cuối cùng.", `s[-1] của "${word}" là "${char}".`);
  },
  () => {
    const word = pick(SHORT_STRINGS);
    const start = rand(0, 1);
    const stop = start + rand(2, 3);
    const part = word.slice(start, stop);
    return q("word", `str-slice-${word}-${start}-${stop}`,
      `s = "${word}"\nprint(s[${start}:${stop}])`, "Đoạn cắt là gì?", part,
      `Cắt từ ${start} đến trước ${stop}.`, `s[${start}:${stop}] của "${word}" là "${part}".`);
  },
  () => {
    const word = pick(SHORT_STRINGS);
    return q("word", `str-upper-${word}`, `s = "${word}"\nprint(s.upper())`,
      "Chuỗi sau upper() là gì?", word.toUpperCase(),
      "upper() viết hoa tất cả kí tự.", `"${word}".upper() là "${word.toUpperCase()}".`);
  },
  () => {
    const word = pick(STRINGS);
    return q("number", `str-len-${word}`, `s = "${word}"\nprint(len(s))`,
      "Chuỗi có bao nhiêu kí tự?", word.length,
      "len(s) đếm cả dấu cách.", `"${word}" dài ${word.length} kí tự.`);
  },
  () => {
    const word = pick(SHORT_STRINGS);
    const inside = Math.random() < 0.6;
    const char = inside
      ? word[rand(0, word.length - 1)]
      : pick([...CHAR_POOL].filter((item) => !word.includes(item)));
    return q("word", `str-in-${word}-${char}`, `s = "${word}"\nprint("${char}" in s)`,
      "Máy in ra True hay False?", inside,
      `Xem "${char}" có nằm trong "${word}" không.`, `"${char}" in "${word}" trả về ${boolWord(inside)}.`);
  },
];

const LIST_TEMPLATES: (() => BeeQuestion)[] = [
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    const c = rand(1, 9);
    return q("number", `list-len-${a}-${b}-${c}`, `a = [${a}, ${b}, ${c}]\nprint(len(a))`,
      "Danh sách có mấy phần tử?", 3,
      "len(a) đếm số phần tử trong danh sách.", `[${a}, ${b}, ${c}] có 3 phần tử.`);
  },
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    const c = rand(1, 9);
    return q("number", `list-first-${a}-${b}-${c}`, `a = [${a}, ${b}, ${c}]\nprint(a[0])`,
      "Phần tử đầu tiên là mấy?", a,
      "Danh sách đếm chỉ số từ 0.", `a[0] của [${a}, ${b}, ${c}] là ${a}.`);
  },
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    const c = rand(1, 9);
    return q("number", `list-last-${a}-${b}-${c}`, `a = [${a}, ${b}, ${c}]\nprint(a[-1])`,
      "Phần tử cuối cùng là mấy?", c,
      "Chỉ số -1 lấy phần tử cuối danh sách.", `a[-1] của [${a}, ${b}, ${c}] là ${c}.`);
  },
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    return q("number", `list-append-${a}-${b}`,
      `a = [${a}, ${b}]\na.append(${a + b})\nprint(len(a))`,
      "Sau append, danh sách có mấy phần tử?", 3,
      "append() thêm một phần tử vào cuối danh sách.", `Ban đầu có 2, thêm 1 sẽ thành 3.`);
  },
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    const c = rand(1, 9);
    return q("number", `list-max-${a}-${b}-${c}`, `a = [${a}, ${b}, ${c}]\nprint(max(a))`,
      "Phần tử lớn nhất là mấy?", Math.max(a, b, c),
      "max(a) chọn số lớn nhất trong danh sách.", `max([${a}, ${b}, ${c}]) = ${Math.max(a, b, c)}.`);
  },
  () => {
    const a = rand(1, 9);
    const b = rand(1, 9);
    const c = rand(1, 9);
    return q("number", `list-sum-${a}-${b}-${c}`, `a = [${a}, ${b}, ${c}]\nprint(sum(a))`,
      "Tổng các phần tử là mấy?", a + b + c,
      "sum(a) cộng mọi phần tử trong danh sách.", `${a} + ${b} + ${c} = ${a + b + c}.`);
  },
];

export const BEE_TOPICS: BeeTopic[] = [
  { id: "print", title: "Lệnh print", emoji: "🖨️", level: "Dễ", desc: "In chữ, số và phép tính đơn giản ra màn hình.", templates: PRINT_TEMPLATES },
  { id: "variable", title: "Biến", emoji: "📦", level: "Dễ", desc: "Gán giá trị, đổi giá trị và in biến ra.", templates: VARIABLE_TEMPLATES },
  { id: "number", title: "Số + toán tử số học", emoji: "🔢", level: "Dễ", desc: "Cộng, trừ, nhân, chia nguyên, phần dư, lũy thừa.", templates: NUMBER_TEMPLATES },
  { id: "boolean", title: "Kiểu Boolean", emoji: "✅", level: "Trung bình", desc: "True, False và hàm bool().", templates: BOOLEAN_TEMPLATES },
  { id: "compare", title: "Toán tử so sánh", emoji: "⚖️", level: "Trung bình", desc: "==, !=, <, >, <=, >= trả về True hoặc False.", templates: COMPARE_TEMPLATES },
  { id: "logic", title: "Toán tử logic", emoji: "🧠", level: "Trung bình", desc: "and, or, not — ghép nhiều điều kiện lại.", templates: LOGIC_TEMPLATES },
  { id: "if", title: "Câu lệnh if", emoji: "🚦", level: "Trung bình", desc: "Điều kiện đúng thì lệnh bên trong mới chạy.", templates: IF_TEMPLATES },
  { id: "ifelse", title: "if...else", emoji: "🔀", level: "Khó", desc: "Chọn một trong hai nhánh, kể cả xếp loại điểm.", templates: IF_ELSE_TEMPLATES },
  { id: "for", title: "Vòng lặp for", emoji: "🔁", level: "Khó", desc: "Duyệt range() và từng kí tự của chuỗi.", templates: FOR_TEMPLATES },
  { id: "while", title: "Vòng lặp while", emoji: "🔄", level: "Khó", desc: "Lặp đến khi điều kiện không còn đúng.", templates: WHILE_TEMPLATES },
  { id: "function", title: "Hàm", emoji: "🧩", level: "Khó", desc: "def, return, tham số và gọi hàm.", templates: FUNCTION_TEMPLATES },
  { id: "builtin", title: "Hàm có sẵn", emoji: "🛠️", level: "Khó", desc: "len, max, min, sum, abs, type, str.", templates: BUILTIN_TEMPLATES },
  { id: "string", title: "Kiểu chuỗi", emoji: "🔤", level: "Khó", desc: "Tìm kí tự, cắt chuỗi, upper(), len().", templates: STRING_TEMPLATES },
  { id: "list", title: "Danh sách List", emoji: "📋", level: "Khó", desc: "Truy cập phần tử, append(), len(), max(), sum().", templates: LIST_TEMPLATES },
];

export function getBeeTopic(topicId: string) {
  return BEE_TOPICS.find((topic) => topic.id === topicId) ?? BEE_TOPICS[0];
}

// Mỗi lần chơi tạo đề mới hoàn toàn ngẫu nhiên, thầy cô không cần soạn.
export function makeQuestions(topicId = BEE_TOPICS[0].id, count = 8): BeeQuestion[] {
  const topic = getBeeTopic(topicId);
  const questions: BeeQuestion[] = [];
  const seen = new Set<string>();
  let guard = 0;

  while (questions.length < count && guard < count * 80) {
    const question = pick(topic.templates)();
    if (seen.has(question.id)) {
      guard += 1;
      continue;
    }
    seen.add(question.id);
    questions.push(question);
    guard += 1;
  }

  // Đề luôn đủ 10 hoặc 20 câu dù trùng id ngẫu nhiên.
  while (questions.length < count) {
    const question = pick(topic.templates)();
    questions.push({
      ...question,
      id: `${question.id}-extra-${questions.length}-${rand(1, 9999)}`,
    });
  }

  return questions;
}
