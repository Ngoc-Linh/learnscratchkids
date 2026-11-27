import mammoth from "mammoth";

type ImportedProblem = {
  code: string;
  title: string;
  category: string;
  difficulty: "Dễ" | "Trung bình" | "Khá";
  points: number;
  description: string;
  hint: string;
  examples: string[];
  starterCode: string;
  testCases: { input: string; expected: string }[];
};

export type ImportedProblemGroup = {
  title: string;
  sourceFile: string;
  problems: ImportedProblem[];
};

function decodeHtml(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_match, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)));
}

function htmlText(value: string): string {
  return decodeHtml(
    value
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|li|tr|h[1-6])>/gi, "\n")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractTestCases(section: string): ImportedProblem["testCases"] {
  const marker = /Khi\s+chạy\s+đúng\s*:?/i.exec(section);
  if (!marker) return [];
  const afterMarker = section.slice(marker.index + marker[0].length);
  const table = /<table\b[^>]*>([\s\S]*?)<\/table>/i.exec(afterMarker);
  if (!table) return [];

  const rows = table[1].match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
  return rows.flatMap((row) => {
    const cells = [...row.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((cell) => htmlText(cell[1]));
    if (cells.length < 2 || /^nhập$/i.test(cells[0])) return [];

    const input = cells[0].split(/\s*[;,]\s*/).map((value) => value.trim()).filter(Boolean).join("\n");
    let expected = cells[1].replace(/\s+/g, " ").trim();
    const pair = /^(-?\d+)\s+và\s+(-?\d+)$/i.exec(expected);
    if (pair) expected = `${pair[1]}\n${pair[2]}`;
    if (!input || !expected) return [];
    return [{ input, expected: `${expected}\n` }];
  });
}

export async function importPythonExercises(
  fileBuffer: Buffer,
  sourceFile: string,
  requestedGroupName: string,
): Promise<ImportedProblemGroup> {
  const input = { buffer: fileBuffer };
  const [raw, converted] = await Promise.all([
    mammoth.extractRawText(input),
    mammoth.convertToHtml(input, { externalFileAccess: false }),
  ]);
  if (raw.value.length > 200_000) throw new Error("Nội dung Word vượt quá giới hạn 200.000 ký tự.");

  const groupTitleMatch = /^\s*BÀI TẬP LUYỆN TẬP:\s*(.+)$/im.exec(raw.value);
  const title = requestedGroupName.trim() || groupTitleMatch?.[1]?.trim() || sourceFile.replace(/\.docx$/i, "");
  const paragraphs = [...converted.value.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)];
  const headings = paragraphs.flatMap((paragraph) => {
    const titleText = htmlText(paragraph[1]);
    const match = /^Bài\s+(\d+)\.\s*(.+)$/i.exec(titleText);
    return match && paragraph.index !== undefined
      ? [{ index: paragraph.index, end: paragraph.index + paragraph[0].length, number: match[1], title: match[2].trim() }]
      : [];
  });
  if (headings.length === 0) throw new Error("Không tìm thấy các đề có tiêu đề dạng “Bài 1. ...” trong file Word.");

  const problems = headings.map((heading, index) => {
    const end = headings[index + 1]?.index ?? converted.value.length;
    const section = converted.value.slice(heading.end, end);
    const marker = /Khi\s+chạy\s+đúng\s*:?/i.exec(section);
    const statementHtml = marker ? section.slice(0, marker.index) : section;
    const hintMarker = /(?:Gợi\s+ý(?:\s+(?:làm bài|giải bài))?|Hướng\s+dẫn)\s*:?/i.exec(statementHtml);
    const descriptionHtml = hintMarker ? statementHtml.slice(0, hintMarker.index) : statementHtml;
    const hintHtml = hintMarker ? statementHtml.slice(hintMarker.index + hintMarker[0].length) : "";
    const statementLines = htmlText(descriptionHtml).split("\n").map((line) => line.trim()).filter(Boolean);
    const examples = statementLines.filter((line) => /^Ví dụ\s*:/i.test(line));
    const description = statementLines.filter((line) => !/^Ví dụ\s*:/i.test(line)).join("\n").trim();
    const hint = htmlText(hintHtml);
    const stars = (heading.title.match(/★/g) ?? []).length;
    const difficulty: ImportedProblem["difficulty"] = stars >= 3 ? "Khá" : stars === 2 ? "Trung bình" : "Dễ";

    return {
      code: heading.number,
      title: heading.title.replace(/\s*\(★+\)\s*$/, "").trim(),
      category: "Vòng lặp",
      difficulty,
      points: Math.max(10, stars * 10),
      description: description || heading.title,
      hint,
      examples,
      starterCode: "# Viết lời giải Python của bạn ở đây\n",
      testCases: extractTestCases(section),
    };
  });

  return { title: title.slice(0, 120), sourceFile: sourceFile.slice(0, 255), problems };
}
