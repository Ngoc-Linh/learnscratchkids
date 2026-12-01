// Mỗi trạm được lưu như một bài đấu trường với mã riêng để dùng chung bảng xếp hạng.
export const PLAYGROUND_STATIONS = [
  { id: "flash", code: "SP-FLASH", title: "Thẻ nhớ có ví dụ" },
  { id: "idx", code: "SP-IDX", title: "Tìm kí tự theo chỉ số" },
  { id: "slice", code: "SP-SLICE", title: "Cắt chuỗi" },
  { id: "fill", code: "SP-FILL", title: "Điền khuyết code" },
  { id: "match", code: "SP-MATCH", title: "Nối thẻ" },
  { id: "ops", code: "SP-OPS", title: "Biến hình chuỗi" },
  { id: "loop", code: "SP-LOOP", title: "Vòng lặp duyệt chuỗi" },
  { id: "boss", code: "SP-BOSS", title: "Chung kết: Rồng Chuỗi" },
  { id: "bee", code: "SP-BEE", title: "Ong tìm chữ và số" },
] as const;

export type PlaygroundStationId = (typeof PLAYGROUND_STATIONS)[number]["id"];
export const PLAYGROUND_MAX_STARS = 3;
export const PLAYGROUND_STATION_IDS = PLAYGROUND_STATIONS.map((station) => station.id) as [
  PlaygroundStationId,
  ...PlaygroundStationId[],
];
export const PLAYGROUND_PROBLEM_CODES = PLAYGROUND_STATIONS.map((station) => station.code);

export type Flash = { tag: string; q: string; a: string; ex: string; out: string };
export type Quiz = { q: string; options: string[]; answer: string; hints: string[]; why: string };
export type IdxLevel = {
  value: string;
  ix: "both" | "pos" | false;
  mode: "click" | "type" | "mc";
  q: string;
  answer: number | string;
  options?: string[];
  hints: string[];
  why: string;
};
export type SliceLevel = {
  value: string;
  goal: string;
  target: number[];
  highlight?: number;
  solution?: [string, string, string];
  hints: string[];
  why: string;
  mode?: "type";
  answer?: string;
};
export type FillLevel = {
  task: string;
  lines: string[];
  answer: string[];
  bank: string[];
  hints: string[];
  why: string;
};
export type MatchLevel = { title: string; pairs: [string, string][]; hints: string[]; why: string };
export type OpsLevel = {
  start: string;
  steps: { code: string; result: string | string[] }[];
  hints: string[];
  why: string;
};
export type TraceLevel = {
  name: string;
  code: string[];
  value: string;
  cols: string[];
  inputs: number[];
  bools?: number[];
  rows: string[][];
  out: string;
  outHint?: string;
  stop?: string;
  hints: string[];
  why: string;
};

export const FLASH_CARDS: Flash[] = [
  { tag: "TẠO", q: "Chuỗi (str) là gì?", a: "Một dãy <b>kí tự</b> đặt trong dấu nháy <code>\"…\"</code> hoặc <code>'…'</code>.<br>Giống <b>chuỗi hạt</b>: mỗi hạt là một kí tự.", ex: 's = "Tin hoc"\nprint(s)', out: "Tin hoc" },
  { tag: "TẠO", q: "Dấu cách có phải là một kí tự không?", a: "<b>Có!</b> Dấu cách cũng là một hạt: được đếm và có chỉ số.", ex: 's = "a b"\nprint(len(s))', out: "3" },
  { tag: "CHỈ SỐ", q: "Kí tự đầu tiên có chỉ số mấy?", a: "Giống danh sách: chỉ số bắt đầu từ <b>0</b>.<br>Lấy kí tự: <code>s[chỉ số]</code>", ex: 's = "Python"\nprint(s[0], s[2])', out: "P t" },
  { tag: "CHỈ SỐ", q: "<code>s[-1]</code> là kí tự nào?", a: "Chỉ số âm đếm từ cuối: <b>s[-1] là kí tự cuối</b>.", ex: 's = "Python"\nprint(s[-1], s[-2])', out: "n o" },
  { tag: "HÀM", q: "<code>len(s)</code> cho biết gì?", a: "<b>Số kí tự</b> của chuỗi (tính cả dấu cách).<br>Chỉ số lớn nhất = <b>len(s) − 1</b>.", ex: 's = "Tin hoc"\nprint(len(s))', out: "7" },
  { tag: "LỖI", q: 'Sửa một kí tự: <code>s[0] = "X"</code> được không?', a: "<b>Không!</b> Chuỗi <b>không sửa được</b> từng kí tự → lỗi <b>TypeError</b>.<br>Muốn đổi thì tạo chuỗi mới.", ex: 's = "cat"\ns = "b" + s[1:]\nprint(s)', out: "bat" },
  { tag: "CẮT", q: "<code>s[1:4]</code> lấy những kí tự nào?", a: "Từ chỉ số 1 đến <b>trước</b> 4: chỉ số 1, 2, 3.<br><b>Lấy đầu, bỏ cuối.</b>", ex: 's = "Python"\nprint(s[1:4])', out: "yth" },
  { tag: "CẮT", q: "<code>s[:3]</code>, <code>s[3:]</code>, <code>s[::-1]</code> là gì?", a: "<b>s[:3]</b>: 3 kí tự đầu<br><b>s[3:]</b>: từ chỉ số 3 đến hết<br><b>s[::-1]</b>: đảo ngược chuỗi", ex: 's = "Python"\nprint(s[:3], s[3:])\nprint(s[::-1])', out: "Pyt hon\nnohtyP" },
  { tag: "NỐI", q: "Phép <code>+</code> và <code>*</code> với chuỗi?", a: "<b>+</b>: nối hai chuỗi.<br><b>*</b>: lặp lại chuỗi nhiều lần.", ex: 'print("Tin" + "hoc")\nprint("ha" * 3)', out: "Tinhoc\nhahaha" },
  { tag: "SỐ ↔ CHUỖI", q: '<code>"5" + "3"</code> bằng bao nhiêu?', a: 'Bằng <b>"53"</b> (nối chuỗi), không phải 8!<br><b>int()</b>: chuỗi → số · <b>str()</b>: số → chuỗi.', ex: 'print("5" + "3")\nprint(int("5") + int("3"))\nprint(str(12) + "a")', out: "53\n8\n12a" },
  { tag: "HOA THƯỜNG", q: "<code>upper()</code> và <code>lower()</code>?", a: "<b>upper()</b>: viết HOA tất cả.<br><b>lower()</b>: viết thường tất cả.<br>Cả hai trả về chuỗi <b>mới</b>.", ex: 's = "Tin Hoc"\nprint(s.upper())\nprint(s.lower())', out: "TIN HOC\ntin hoc" },
  { tag: "TÌM", q: "<code>in</code>, <code>count()</code>, <code>find()</code>?", a: "<b>in</b>: có chứa không (True/False)<br><b>count</b>: xuất hiện mấy lần<br><b>find</b>: chỉ số đầu tiên, không có thì <b>-1</b>", ex: 's = "banana"\nprint("nan" in s, s.count("a"))\nprint(s.find("n"), s.find("x"))', out: "True 3\n2 -1" },
  { tag: "THAY", q: "<code>replace(a, b)</code> làm gì?", a: "Thay <b>tất cả</b> chuỗi con a bằng b, tạo ra chuỗi mới.", ex: 's = "a-b-c"\nprint(s.replace("-", " "))', out: "a b c" },
  { tag: "TÁCH", q: "<code>split()</code> và <code>join()</code>?", a: '<b>split()</b>: tách chuỗi thành <b>danh sách</b> các từ.<br><b>"-".join(ds)</b>: nối danh sách thành chuỗi.', ex: 't = "Ha Noi".split()\nprint(t)\nprint("-".join(t))', out: "['Ha', 'Noi']\nHa-Noi" },
  { tag: "LÀM SẠCH", q: "<code>strip()</code> làm gì?", a: "Bỏ các <b>dấu cách thừa ở hai đầu</b> chuỗi.", ex: 's = "   Lan  "\nprint(s.strip() + "!")', out: "Lan!" },
  { tag: "KIỂM TRA", q: "<code>isdigit()</code>, <code>isalpha()</code>, <code>isupper()</code>?", a: "<b>isdigit</b>: toàn chữ số? · <b>isalpha</b>: toàn chữ cái?<br><b>isupper</b>: toàn chữ hoa? → True / False", ex: 'print("123".isdigit())\nprint("a1".isalpha())\nprint("A".isupper())', out: "True\nFalse\nTrue" },
  { tag: "DUYỆT", q: "Duyệt từng kí tự của chuỗi thế nào?", a: "<b>for ch in s</b>: lấy từng kí tự.<br><b>for i in range(len(s))</b>: lấy chỉ số, dùng s[i].", ex: 'for ch in "abc":\n    print(ch.upper())', out: "A\nB\nC" },
  { tag: "NHẬP", q: "<code>input()</code> trả về kiểu gì?", a: "Luôn là <b>chuỗi</b>! Muốn tính toán phải đổi: <code>int(input())</code>.", ex: 's = input()      # gõ 12\nprint(s + s)\nprint(int(s) + int(s))', out: "1212\n24" },
];

export const QUIZ: Quiz[] = [
  { q: '<code>s = "Lap trinh"</code>. <code>len(s)</code> bằng?', options: ["9", "8", "10", "2"], answer: "9", hints: ["Đếm cả dấu cách."], why: "8 chữ cái + 1 dấu cách = 9." },
  { q: '<code>s = "Python"</code>. <code>s[1]</code> là?', options: ["y", "P", "t", "Lỗi"], answer: "y", hints: ["Chỉ số bắt đầu từ 0."], why: "s[0] = P, s[1] = y." },
  { q: '<code>s = "Python"</code>. <code>s[-2]</code> là?', options: ["o", "n", "h", "t"], answer: "o", hints: ["s[-1] là kí tự cuối."], why: "s[-1] = n, s[-2] = o." },
  { q: '<code>"Python"[2:5]</code> là?', options: ["tho", "yth", "thon", "ytho"], answer: "tho", hints: ["Lấy chỉ số 2, 3, 4 (không lấy 5)."], why: "Chỉ số 2, 3, 4 là t, h, o." },
  { q: '<code>print("5" + "7")</code> in ra?', options: ["57", "12", "Lỗi", "5 7"], answer: "57", hints: ["Hai CHUỖI cộng nhau là nối lại."], why: '"5" và "7" là chuỗi nên + là nối: 57.' },
  { q: '<code>"ab" * 3</code> là?', options: ["ababab", "ab3", "aaabbb", "Lỗi"], answer: "ababab", hints: ["* lặp lại cả chuỗi."], why: 'Lặp "ab" 3 lần.' },
  { q: '<code>"Hello".upper()</code> là?', options: ["HELLO", "hello", "Hello", "hELLO"], answer: "HELLO", hints: ["upper = viết hoa."], why: "upper() viết hoa tất cả." },
  { q: '<code>"banana".count("a")</code> bằng?', options: ["3", "2", "1", "6"], answer: "3", hints: ["Đếm số chữ a."], why: "b-a-n-a-n-a có 3 chữ a." },
  { q: '<code>s = "abc"</code> rồi chạy <code>s[0] = "X"</code>. Kết quả?', options: ["Lỗi TypeError", 's thành "Xbc"', 's thành "Xabc"', 'Không báo gì, s vẫn là "abc"'], answer: "Lỗi TypeError", hints: ["Chuỗi có sửa được từng kí tự không?"], why: 'Chuỗi không sửa được: TypeError. Muốn đổi: s = "X" + s[1:].' },
  { q: '<code>"Ha Noi".split()</code> là?', options: ["['Ha', 'Noi']", "['Ha Noi']", "'HaNoi'", "['H', 'a', 'N', 'o', 'i']"], answer: "['Ha', 'Noi']", hints: ["split() tách theo dấu cách."], why: "split() tách thành danh sách các từ." },
];

export const IDX_LEVELS: IdxLevel[] = [
  { value: "Python", ix: "both", mode: "click", q: 'Bấm vào kí tự <code>s[2]</code>.', answer: 2, hints: ["Đếm từ 0: P là 0, y là 1…", "Nhìn số xanh dưới mỗi hạt."], why: "s[2] là kí tự thứ BA: t." },
  { value: "Python", ix: "both", mode: "click", q: 'Bấm vào kí tự <code>s[-1]</code>.', answer: 5, hints: ["Chỉ số âm đếm từ cuối.", "Nhìn số cam dưới mỗi hạt."], why: "s[-1] luôn là kí tự cuối: n." },
  { value: "Python", ix: "pos", mode: "type", q: "<code>print(s[3])</code> in ra kí tự gì?", answer: "h", hints: ["Tìm hạt có số xanh là 3."], why: "s[3] = h." },
  { value: "Tin hoc", ix: false, mode: "click", q: 'Không còn số chỉ số nữa! Bấm vào kí tự <code>s[3]</code>.', answer: 3, hints: ["Dấu cách (␣) cũng là một kí tự!", "T → 0, i → 1, n → 2, ␣ → 3."], why: "s[3] là dấu cách. Dấu cách cũng có chỉ số." },
  { value: "Tin hoc vui", ix: false, mode: "type", q: '<code>print(s.find("o"))</code> in ra số mấy?', answer: "5", hints: ["find cho chỉ số của chữ o ĐẦU TIÊN.", "Đếm cả dấu cách."], why: "T0 i1 n2 ␣3 h4 o5 → 5." },
  { value: "Tin hoc vui", ix: false, mode: "click", q: 'Bấm vào kí tự <code>s[-3]</code>.', answer: 8, hints: ["s[-1] là i, s[-2] là u…"], why: "s[-3] = v." },
  { value: "Tin hoc", ix: false, mode: "type", q: "<code>print(len(s), len(s) - 1)</code> in ra gì? (gõ 2 số cách nhau dấu cách)", answer: "7 6", hints: ["Đếm cả dấu cách.", "Chỉ số lớn nhất = len(s) − 1."], why: "7 kí tự nên chỉ số lớn nhất là 6." },
  { value: "abc", ix: false, mode: "mc", q: "<code>print(s[3])</code> cho kết quả gì?", options: ["Lỗi IndexError", "c", "None", "abc"], answer: "Lỗi IndexError", hints: ["s có 3 kí tự: chỉ số 0, 1, 2."], why: "Không có chỉ số 3 → IndexError: string index out of range." },
  { value: "cat", ix: false, mode: "mc", q: 'Muốn đổi <code>"cat"</code> thành <code>"bat"</code>, viết thế nào?', options: ['s = "b" + s[1:]', 's[0] = "b"', 's.replace(0, "b")', 's[1:] = "b"'], answer: 's = "b" + s[1:]', hints: ["Chuỗi không sửa được từng kí tự: phải tạo chuỗi mới.", 's[1:] là "at".'], why: 'Ghép "b" với s[1:] = "at" thành "bat".' },
  { value: "Viet Nam", ix: false, mode: "type", q: "<code>print(s[0] + s[-1])</code> in ra gì?", answer: "Vm", hints: ["+ nối hai kí tự lại.", "Chú ý chữ hoa, chữ thường."], why: 's[0] = V, s[-1] = m → "Vm".' },
];

export const SLICE_LEVELS: SliceLevel[] = [
  { value: "Tin hoc tre", goal: 'Lấy ra chữ "hoc"', target: [4, 5, 6], highlight: 4, solution: ["4", "7", ""], hints: ["h có chỉ số 4, c có chỉ số 6.", "Số dừng KHÔNG được lấy: dừng ở 7."], why: 's[4:7] = "hoc".' },
  { value: "Tin hoc tre", goal: 'Lấy 3 kí tự đầu: "Tin"', target: [0, 1, 2], highlight: 1, solution: ["", "3", ""], hints: ["Bỏ trống số đầu nghĩa là bắt đầu từ 0."], why: 's[:3] = "Tin".' },
  { value: "Tin hoc tre", goal: 'Lấy từ chỉ số 8 đến hết: "tre"', target: [8, 9, 10], highlight: 1, solution: ["8", "", ""], hints: ["Bỏ trống số dừng nghĩa là lấy đến hết."], why: 's[8:] = "tre".' },
  { value: "Tin hoc tre", goal: "Lấy 2 kí tự cuối", target: [9, 10], highlight: 1, solution: ["-2", "", ""], hints: ["Dùng chỉ số âm: kí tự áp cuối là -2."], why: "s[-2:] luôn lấy 2 kí tự cuối." },
  { value: "Python", goal: 'Lấy các kí tự chỉ số chẵn: "Pto"', target: [0, 2, 4], solution: ["", "", "2"], hints: ["Ô thứ ba là bước nhảy.", "Bắt đầu từ 0, mỗi lần nhảy 2: s[::2]"], why: "s[::2] lấy chỉ số 0, 2, 4." },
  { value: "Python", goal: 'Đảo ngược chuỗi: "nohtyP"', target: [5, 4, 3, 2, 1, 0], solution: ["", "", "-1"], hints: ["Bước nhảy âm thì đi ngược từ cuối về đầu."], why: "s[::-1] là cách đảo chuỗi nhanh nhất." },
  { value: "Python", mode: "type", goal: "<code>print(s[1:4])</code> in ra gì?", target: [1, 2, 3], answer: "yth", hints: ["Lấy chỉ số 1, 2, 3 (không lấy 4)."], why: 'y, t, h → "yth".' },
  { value: "laptrinh", goal: 'Lấy chữ "trinh"', target: [3, 4, 5, 6, 7], solution: ["3", "", ""], hints: ["t có chỉ số 3.", "Lấy đến hết thì bỏ trống số dừng."], why: 's[3:] = "trinh".' },
  { value: "abcdefgh", goal: 'Lấy các kí tự chỉ số lẻ: "bdfh"', target: [1, 3, 5, 7], solution: ["1", "", "2"], hints: ["Bắt đầu từ chỉ số 1, bước nhảy 2."], why: "s[1::2] = \"bdfh\"." },
];

export const FILL_LEVELS: FillLevel[] = [
  { task: "Nhập tên rồi in lời chào.", lines: ["ten = {0}()", 'print("Xin chao " {1} ten)'], answer: ["input", "+"], bank: ["input", "int", "print", "+", "-", "*"], hints: ["Đọc một dòng từ bàn phím: input().", "Nối hai chuỗi dùng dấu +."], why: "Gõ An thì máy in: Xin chao An." },
  { task: "In độ dài và kí tự cuối của chuỗi.", lines: ["s = input()", "print({0}(s))", "print(s[{1}])"], answer: ["len", "-1"], bank: ["len", "sum", "size", "-1", "0", "1", "len(s)"], hints: ["Hàm đếm số kí tự là len.", "Kí tự cuối có chỉ số -1 (dùng len(s) sẽ lỗi IndexError)."], why: "len(s) là độ dài, s[-1] là kí tự cuối." },
  { task: "Đếm có bao nhiêu chữ a trong chuỗi.", lines: ["s = input()", 'print(s.{0}("{1}"))'], answer: ["count", "a"], bank: ["count", "find", "len", "a", "A", "s"], hints: ["Phương thức đếm số lần xuất hiện là count.", "Chữ a viết thường khác chữ A viết hoa!"], why: "Gõ banana thì in 3." },
  { task: "Viết hoa toàn bộ, rồi thay chữ TRE bằng VUI.", lines: ['s = "tin hoc tre"', "s = s.{0}()", 'print(s.{1}("TRE", "VUI"))'], answer: ["upper", "replace"], bank: ["upper", "lower", "replace", "find", "split", "title"], hints: ["Viết hoa: upper().", "Thay chuỗi con: replace(cũ, mới)."], why: '"TIN HOC TRE" → "TIN HOC VUI".' },
  { task: "Đếm số nguyên âm (a, e, i, o, u) bằng vòng lặp.", lines: ["s = input()", "dem = 0", "for ch {0} s:", '    if ch {1} "aeiou":', "        dem = dem + 1", "print(dem)"], answer: ["in", "in"], bank: ["in", "of", "==", "not", "range"], hints: ["Duyệt từng kí tự: for ch in s", 'ch in "aeiou" hỏi ch có phải nguyên âm không.'], why: "Từ in được dùng 2 nghĩa: duyệt (for … in) và kiểm tra thuộc (… in …)." },
  { task: "Đảo ngược chuỗi bằng vòng lặp.", lines: ['s = "abc"', "kq = {0}", "for ch in s:", "    kq = ch {1} kq", "print(kq)"], answer: ['""', "+"], bank: ['""', "0", "[]", "+", "-", "*"], hints: ['kq bắt đầu là chuỗi rỗng "".', "Ghép ch vào ĐẦU kq."], why: 'kq: "" → "a" → "ba" → "cba".' },
  { task: "Kiểm tra chuỗi đối xứng (đọc xuôi, ngược như nhau).", lines: ["s = input()", "if s {0} s[{1}]:", '    print("YES")', "else:", '    print("NO")'], answer: ["==", "::-1"], bank: ["==", "=", "::-1", ":-1", "::1", "-1"], hints: ["So sánh bằng dùng HAI dấu bằng.", "Chuỗi đảo ngược là s[::-1]."], why: '"radar" == "radar"[::-1] nên in YES.' },
  { task: "Tách các từ trong câu rồi đếm số từ.", lines: ["s = input()", "tu = s.{0}()", "print({1}(tu))"], answer: ["split", "len"], bank: ["split", "strip", "join", "len", "count", "sum"], hints: ["split() tách câu thành danh sách các từ.", "Số phần tử của danh sách: len."], why: '"Em yeu Tin hoc" → 4 từ.' },
  { task: "Tính tổng các chữ số có trong chuỗi (vd: a1b23 → 6).", lines: ["s = input()", "tong = 0", "for ch in s:", "    if ch.{0}():", "        tong = tong + {1}(ch)", "print(tong)"], answer: ["isdigit", "int"], bank: ["isdigit", "isalpha", "upper", "int", "str", "len"], hints: ["Kiểm tra ch có phải chữ số: isdigit().", 'Đổi kí tự "2" thành số 2: int(ch).'], why: "Chỉ các chữ số 1, 2, 3 được cộng: 6." },
  { task: "Nối các từ bằng dấu gạch ngang: Tin-hoc-tre.", lines: ['tu = ["Tin", "hoc", "tre"]', 'print("{0}".{1}(tu))'], answer: ["-", "join"], bank: ["-", " ", "join", "split", "add", "+"], hints: ["Chuỗi đứng trước .join là dấu nối.", "join là ngược lại của split."], why: '"-".join(tu) = "Tin-hoc-tre".' },
];

export const MATCH_LEVELS: MatchLevel[] = [
  { title: '<code>s = "Python"</code>. Nối lệnh với kết quả.', pairs: [["len(s)", "6"], ["s[0]", "P"], ["s[-1]", "n"], ["s[1:3]", "yt"], ["s[::-1]", "nohtyP"]], hints: ["s[1:3] lấy chỉ số 1, 2.", "s[::-1] đảo ngược cả chuỗi."], why: "len = 6, s[0] = P, s[-1] = n, s[1:3] = yt, s[::-1] = nohtyP." },
  { title: "Nối phương thức với việc nó làm.", pairs: [["s.upper()", "Viết hoa tất cả"], ["s.lower()", "Viết thường tất cả"], ["s.strip()", "Bỏ dấu cách thừa ở hai đầu"], ["s.replace(a, b)", "Thay a bằng b"], ["s.split()", "Tách thành danh sách các từ"]], hints: ["upper = lên (hoa), lower = xuống (thường).", "strip = cắt gọt hai đầu."], why: "Các phương thức này đều tạo chuỗi MỚI, không sửa chuỗi cũ." },
  { title: '<code>s = "banana"</code>. Nối lệnh với kết quả.', pairs: [['s.count("a")', "3"], ['s.find("n")', "2"], ['s.find("x")', "-1"], ['"nan" in s', "True"], ['s.replace("a", "o")', "bonono"]], hints: ["find cho chỉ số đầu tiên; không tìm thấy thì -1.", "replace thay TẤT CẢ chữ a."], why: "b0 a1 n2 a3 n4 a5." },
  { title: "Nối tình huống với thông báo của máy.", pairs: [['s = "abc"\ns[0] = "X"', "TypeError (chuỗi không sửa được)"], ['s = "abc"\nprint(s[5])', "IndexError"], ['print("Tuoi: " + 12)', "TypeError (không cộng chuỗi với số)"], ['int("abc")', "ValueError"], ['Chưa tạo biến ten\nmà print(ten)', "NameError"]], hints: ["Cộng chuỗi với số phải đổi số sang chuỗi bằng str().", "int() chỉ đổi được chuỗi toàn chữ số."], why: 'Sửa: s = "X" + s[1:] · "Tuoi: " + str(12) · int("123").' },
  { title: "Nối phép tính với kết quả.", pairs: [['"5" + "3"', "53"], ['int("5") + int("3")', "8"], ['"ab" * 3', "ababab"], ['"5" * 2', "55"], ['str(7) + "0"', "70"]], hints: ["Chuỗi + chuỗi là NỐI, số + số mới là cộng.", "Chuỗi * số là lặp lại."], why: 'Phân biệt "5" (chuỗi) với 5 (số) để không bị sai khi thi!' },
];

export const OPS_LEVELS: OpsLevel[] = [
  { start: "tin hoc", steps: [{ code: "s = s.upper()", result: "TIN HOC" }, { code: 's = s + "!"', result: "TIN HOC!" }], hints: ["upper() viết hoa tất cả, dấu cách giữ nguyên."], why: '"tin hoc" → "TIN HOC" → "TIN HOC!".' },
  { start: "  Lan  ", steps: [{ code: "s = s.strip()", result: "Lan" }, { code: "s = s * 2", result: "LanLan" }], hints: ["strip() bỏ dấu cách ở hai đầu.", "* 2 lặp lại chuỗi 2 lần, không chèn dấu cách."], why: '"  Lan  " → "Lan" → "LanLan".' },
  { start: "a-b-c", steps: [{ code: 's = s.replace("-", "")', result: "abc" }, { code: "s = s[::-1]", result: "cba" }], hints: ['Thay "-" bằng chuỗi rỗng "" nghĩa là xoá hết dấu -.'], why: '"a-b-c" → "abc" → "cba".' },
  { start: "Viet Nam", steps: [{ code: "s = s.lower()", result: "viet nam" }, { code: 's = s.replace("n", "N")', result: "viet Nam" }, { code: "s = s[5:]", result: "Nam" }], hints: ["Sau lower() chuỗi chỉ có MỘT chữ n.", "s[5:] lấy từ chỉ số 5 đến hết."], why: '"Viet Nam" → "viet nam" → "viet Nam" → "Nam".' },
  { start: "python", steps: [{ code: 's = s[0].upper() + s[1:]', result: "Python" }, { code: "s = s + str(3)", result: "Python3" }], hints: ["Chỉ viết hoa kí tự đầu, rồi ghép phần còn lại.", 'str(3) là chuỗi "3".'], why: '"python" → "Python" → "Python3".' },
  { start: "12", steps: [{ code: 's = s + "3"', result: "123" }, { code: "s = s * 2", result: "123123" }, { code: 's = s.replace("3", "")', result: "1212" }], hints: ['"12" + "3" là nối chuỗi, không phải cộng số.'], why: '"12" → "123" → "123123" → "1212".' },
  { start: "hello", steps: [{ code: "s = s[1:4]", result: "ell" }, { code: "s = s.upper()", result: "ELL" }, { code: "s = s[0] + s[-1]", result: "EL" }], hints: ["s[1:4] lấy chỉ số 1, 2, 3."], why: '"hello" → "ell" → "ELL" → "EL".' },
  { start: "Ha Noi", steps: [{ code: "s = s.split()", result: ["Ha", "Noi"] }, { code: 's = "-".join(s)', result: "Ha-Noi" }], hints: ["split() cho DANH SÁCH các từ: gõ ['Ha', 'Noi'] hoặc Ha Noi.", "join nối các từ lại bằng dấu -."], why: '"Ha Noi" → [\'Ha\', \'Noi\'] → "Ha-Noi".' },
];

export const TRACE_LEVELS: TraceLevel[] = [
  { name: "In hoa từng kí tự", code: ['s = "abc"', "for ch in s:", "    print(ch.upper())"], value: "abc", cols: ["Vòng", "ch", "In ra"], inputs: [2], rows: [["1", "a", "A"], ["2", "b", "B"], ["3", "c", "C"]], out: "A B C", outHint: "Máy in 3 dòng, em gõ trên một dòng, cách nhau dấu cách.", hints: ["Mỗi vòng, ch là kí tự có mũi tên 👇."], why: "for ch in s: ch lần lượt là a, b, c." },
  { name: "Đảo chuỗi bằng vòng lặp", code: ['s = "hoa"', 'kq = ""', "for ch in s:", "    kq = ch + kq", "print(kq)"], value: "hoa", cols: ["Vòng", "ch", "kq sau"], inputs: [2], rows: [["1", "h", "h"], ["2", "o", "oh"], ["3", "a", "aoh"]], out: "aoh", hints: ["ch được ghép vào ĐẦU kq.", 'kq ban đầu là chuỗi rỗng "".'], why: "Ghép mỗi kí tự vào đầu nên chuỗi bị đảo ngược." },
  { name: "Đếm chữ a", code: ['s = "banana"', "dem = 0", "for ch in s:", '    if ch == "a":', "        dem = dem + 1", "print(dem)"], value: "banana", cols: ["Vòng", "ch", 'ch == "a" ?', "dem sau"], inputs: [1, 2, 3], bools: [2], rows: [["1", "b", "Sai", "0"], ["2", "a", "Đúng", "1"], ["3", "n", "Sai", "1"], ["4", "a", "Đúng", "2"], ["5", "n", "Sai", "2"], ["6", "a", "Đúng", "3"]], out: "3", hints: ["Từ màn này em tự điền cả ch.", "Điều kiện Sai thì dem giữ nguyên."], why: 'Kết quả giống s.count("a") = 3.' },
  { name: "Đếm nguyên âm", code: ['s = "toan"', "dem = 0", "for ch in s:", '    if ch in "aeiou":', "        dem = dem + 1", "print(dem)"], value: "toan", cols: ["Vòng", "ch", 'ch in "aeiou" ?', "dem sau"], inputs: [1, 2, 3], bools: [2], rows: [["1", "t", "Sai", "0"], ["2", "o", "Đúng", "1"], ["3", "a", "Đúng", "2"], ["4", "n", "Sai", "2"]], out: "2", hints: ['ch in "aeiou" hỏi: ch có phải một trong a, e, i, o, u không?'], why: "Có 2 nguyên âm: o, a." },
  { name: "Duyệt bằng chỉ số i", code: ['s = "Tin"', "for i in range(len(s)):", "    print(i, s[i])"], value: "Tin", cols: ["Vòng", "i", "s[i]", "In ra"], inputs: [1, 2, 3], rows: [["1", "0", "T", "0 T"], ["2", "1", "i", "1 i"], ["3", "2", "n", "2 n"]], out: "0 T 1 i 2 n", outHint: "Máy in 3 dòng, em gõ trên một dòng, cách nhau dấu cách.", hints: ["range(len(s)) = range(3) cho i = 0, 1, 2.", "Chú ý chữ hoa, chữ thường."], why: "i là chỉ số, s[i] là kí tự ở chỉ số đó." },
  { name: "Cộng các chữ số trong chuỗi", code: ['s = "a1b23"', "tong = 0", "for ch in s:", "    if ch.isdigit():", "        tong = tong + int(ch)", "print(tong)"], value: "a1b23", cols: ["Vòng", "ch", "ch.isdigit() ?", "tong sau"], inputs: [1, 2, 3], bools: [2], rows: [["1", "a", "Sai", "0"], ["2", "1", "Đúng", "1"], ["3", "b", "Sai", "1"], ["4", "2", "Đúng", "3"], ["5", "3", "Đúng", "6"]], out: "6", hints: ["isdigit() hỏi: ch có phải chữ số không?", 'int(ch) đổi kí tự "2" thành số 2 để cộng.'], why: "Các chữ số 1, 2, 3 có tổng 6. Dạng này hay gặp trong đề thi!" },
  { name: "Đếm chữ hoa", code: ['s = "ViEt"', "dem = 0", "for ch in s:", "    if ch.isupper():", "        dem = dem + 1", "print(dem)"], value: "ViEt", cols: ["Vòng", "ch", "ch.isupper() ?", "dem sau"], inputs: [1, 2, 3], bools: [2], rows: [["1", "V", "Đúng", "1"], ["2", "i", "Sai", "1"], ["3", "E", "Đúng", "2"], ["4", "t", "Sai", "2"]], out: "2", hints: ["isupper() hỏi: ch có phải chữ HOA không?"], why: "Có 2 chữ hoa: V và E." },
  { name: "while: tìm dấu #", code: ['s = "ab#cd"', "i = 0", 'while s[i] != "#":', "    i = i + 1", "print(i)"], value: "ab#cd", cols: ["Vòng", "i", "s[i]", 's[i] != "#" ?', "i sau"], inputs: [1, 2, 3, 4], bools: [3], rows: [["1", "0", "a", "Đúng", "1"], ["2", "1", "b", "Đúng", "2"], ["3", "2", "#", "Sai", "—"]], out: "2", stop: 's[2] = "#" nên điều kiện Sai: dừng. i = 2 chính là vị trí của dấu #.', hints: ["Mỗi vòng i tăng 1, mũi tên dịch sang kí tự kế tiếp.", "Điều kiện Sai thì không chạy khối lệnh (ghi —)."], why: 'Kết quả giống s.find("#").' },
];
