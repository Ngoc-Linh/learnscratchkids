"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { sendJson } from "@/lib/client";
import {
  FILL_LEVELS,
  FLASH_CARDS,
  IDX_LEVELS,
  MATCH_LEVELS,
  OPS_LEVELS,
  QUIZ,
  SLICE_LEVELS,
  TRACE_LEVELS,
  type PlaygroundStationId,
  type Quiz,
} from "@/lib/string-playground-data";

const STORAGE_KEY = "scratchkids.string-playground.v1";

const STATIONS = [
  { id: "flash", emoji: "🃏", title: "Thẻ nhớ có ví dụ", desc: "Lật 18 thẻ về chuỗi, rồi qua 6 câu Thử lửa." },
  { id: "idx", emoji: "🔢", title: "Tìm kí tự theo chỉ số", desc: "Bấm đúng hạt s[2], s[-1]… Dấu cách cũng là một hạt!" },
  { id: "slice", emoji: "✂️", title: "Cắt chuỗi", desc: "Chọn s[đầu : dừng : bước] để cắt ra đúng chữ cần lấy." },
  { id: "fill", emoji: "🧩", title: "Điền khuyết code", desc: "Chọn từ trong ngân hàng để lắp code hoàn chỉnh." },
  { id: "match", emoji: "🔗", title: "Nối thẻ", desc: "Nối lệnh với kết quả, phân biệt \"5\" + \"3\" với 5 + 3." },
  { id: "ops", emoji: "🪄", title: "Biến hình chuỗi", desc: "Đoán chuỗi mới sau mỗi lệnh upper, replace, strip, cắt, nối…" },
  { id: "loop", emoji: "🔁", title: "Vòng lặp duyệt chuỗi", desc: "Mũi tên đi qua từng hạt, mỗi vòng tạo một hàng để em điền." },
  { id: "boss", emoji: "🐉", title: "Chung kết: Rồng Chuỗi", desc: "12 câu, 3 hiệp, 4 ❤️. Câu hỏi đổi mới mỗi lần đấu.", boss: true },
] as const;

type StationId = PlaygroundStationId;
type Progress = Record<string, { stars: number; done: boolean }>;
type CheckResult = { ok: boolean; msg?: string };

function normalize(value: unknown) {
  return String(value)
    .replace(/["']/g, "")
    .replace(/[\[\](),]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      /^(true|false)$/i.test(word) ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word,
    )
    .join(" ");
}

function same(a: unknown, b: unknown) {
  return normalize(a) === normalize(b);
}

function fmtResult(value: string | string[]) {
  return Array.isArray(value) ? `[${value.map((item) => `'${item}'`).join(", ")}]` : value;
}

function pySlice(n: number, start: string, stop: string, step: string): number[] | null {
  const jump = step === "" ? 1 : Number(step);
  if (!jump || Number.isNaN(jump)) return null;
  const fix = (value: string, fallback: number, lo: number, hi: number) => {
    if (value === "") return fallback;
    let x = Number(value);
    if (x < 0) x += n;
    return Math.min(hi, Math.max(lo, x));
  };
  const out: number[] = [];
  if (jump > 0) {
    const from = fix(start, 0, 0, n);
    const to = fix(stop, n, 0, n);
    for (let i = from; i < to; i += jump) out.push(i);
  } else {
    const from = fix(start, n - 1, -1, n - 1);
    const to = fix(stop, -1, -1, n - 1);
    for (let i = from; i > to; i += jump) out.push(i);
  }
  return out;
}

function Html({ text, className }: { text: string; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: text }} />;
}

function CodeBlock({ lines, highlight }: { lines: string[]; highlight?: number }) {
  return (
    <div className="overflow-x-auto rounded-xl bg-[#18233b] px-4 py-3 font-mono text-sm text-[#f3efe6] sm:text-base">
      {lines.map((line, index) => (
        <div key={index} className={`whitespace-pre ${highlight === index ? "text-amber-300" : ""}`}>
          <span className="mr-3 inline-block w-5 select-none text-slate-500">{index + 1}</span>
          {line}
        </div>
      ))}
    </div>
  );
}

function StarRow({ count }: { count: number }) {
  return (
    <span className="text-lg tracking-widest text-amber-500" aria-label={`${count} trên 3 sao`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < count ? "" : "opacity-25"}>★</span>
      ))}
    </span>
  );
}

function LevelFrame({
  title,
  subtitle,
  level,
  total,
  body,
  hints,
  why,
  check,
  onNext,
  checkLabel = "Kiểm tra",
  failWeight = 1,
}: {
  title: string;
  subtitle?: ReactNode;
  level: number;
  total: number;
  body: ReactNode;
  hints: string[];
  why?: string;
  check: () => CheckResult | null;
  onNext: (stars: number) => void;
  checkLabel?: string;
  failWeight?: number;
}) {
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [hintCount, setHintCount] = useState(0);
  const [fails, setFails] = useState(0);
  const [won, setWon] = useState(false);
  const stars = Math.max(0, 3 - Math.floor(fails * failWeight) - hintCount);

  function doCheck() {
    if (won) return;
    const result = check();
    if (!result) return;
    if (result.ok) {
      setWon(true);
      setMessage({ text: result.msg ?? "Chính xác! 🎉", ok: true });
    } else {
      setFails((value) => value + 1);
      setMessage({ text: result.msg ?? "Chưa đúng, thử lại nhé!", ok: false });
    }
  }

  return (
    <div className="card !p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-bold"><Html text={title} /></h3>
        <span className="chip bg-slate-100 text-slate-700">Màn {level + 1}/{total}</span>
      </div>
      {subtitle && <div className="mt-2 text-sm text-ink/60">{subtitle}</div>}
      <div className="mt-4 space-y-3">{body}</div>

      {hintCount > 0 && (
        <div className="mt-4 space-y-2">
          {hints.slice(0, hintCount).map((hint, index) => (
            <p key={index} className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              💡 <Html text={hint} />
            </p>
          ))}
        </div>
      )}

      {message && (
        <p className={`mt-4 text-sm font-bold ${message.ok ? "text-emerald-700" : "text-rose-700"}`}>
          {message.text}
        </p>
      )}

      {won && why && (
        <p className="alert-ok mt-4">
          📘 <Html text={why} />
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {!won && (
          <>
            <button type="button" onClick={doCheck} className="btn-primary btn-sm">{checkLabel}</button>
            {hintCount < hints.length && (
              <button
                type="button"
                onClick={() => setHintCount((value) => value + 1)}
                className="btn-ghost btn-sm"
              >
                💡 Gợi ý ({hints.length - hintCount})
              </button>
            )}
          </>
        )}
        {won && (
          <button type="button" onClick={() => onNext(stars)} className="btn-primary btn-sm">
            {level + 1 < total ? "Màn tiếp theo ➜" : "Hoàn thành trạm 🏁"}
          </button>
        )}
        {won && <StarRow count={stars} />}
      </div>
    </div>
  );
}

function StationHeader({ title, desc, onHome, extra }: { title: string; desc: string; onHome: () => void; extra?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-1 text-sm text-ink/60">{desc}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {extra}
        <button type="button" onClick={onHome} className="btn-ghost btn-sm">🗺️ Bản đồ</button>
      </div>
    </div>
  );
}

/* ------------------------- Trạm 1: Thẻ nhớ ------------------------- */
function FlashStation({ onHome, onFinish }: { onHome: () => void; onFinish: (stars: number) => void }) {
  const [queue, setQueue] = useState<number[]>(() => FLASH_CARDS.map((_, index) => index));
  const [flipped, setFlipped] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const quizCards: Quiz[] = QUIZ.slice(0, 6);

  if (queue.length > 0) {
    const card = FLASH_CARDS[queue[0]];
    return (
      <>
        <StationHeader
          title="🃏 Thẻ nhớ có ví dụ"
          desc="Tự trả lời trong đầu, rồi chạm để lật thẻ xem lời giải và ví dụ chạy thử."
          onHome={onHome}
          extra={<span className="chip bg-brand-50 text-brand-700">Đã nhớ {FLASH_CARDS.length - queue.length}/{FLASH_CARDS.length}</span>}
        />
        <div className="card !p-5">
          <button
            type="button"
            onClick={() => setFlipped(true)}
            className={`sp-flip w-full text-left ${flipped ? "is-flipped" : ""}`}
            aria-label="Lật thẻ"
          >
            <div className="sp-flip-inner">
              <div className="sp-flip-face sp-flip-front">
                <span className="chip bg-scratch-100 text-scratch-700">{card.tag}</span>
                <h3 className="mt-3 text-xl font-bold"><Html text={card.q} /></h3>
                <p className="mt-3 text-sm text-ink/50">Chạm để lật thẻ</p>
              </div>
              <div className="sp-flip-face sp-flip-back">
                <div className="text-base"><Html text={card.a} /></div>
                <CodeBlock lines={card.ex.split("\n")} />
                <p className="font-mono text-emerald-300">▶ {card.out}</p>
              </div>
            </div>
          </button>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {!flipped ? (
              <button type="button" onClick={() => setFlipped(true)} className="btn-primary btn-sm">Lật thẻ</button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const rest = queue.slice(1);
                    setQueue([...rest.slice(0, 3), queue[0], ...rest.slice(3)]);
                    setFlipped(false);
                  }}
                  className="btn-ghost btn-sm"
                >
                  😵 Chưa nhớ, xem lại sau
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQueue(queue.slice(1));
                    setFlipped(false);
                  }}
                  className="btn-secondary btn-sm"
                >
                  😎 Nhớ rồi
                </button>
              </>
            )}
          </div>
        </div>
      </>
    );
  }

  const item = quizCards[quizIndex];
  return (
    <>
      <StationHeader title="🔥 Thử lửa" desc="6 câu trắc nghiệm sau khi lật hết thẻ." onHome={onHome} />
      <LevelFrame
        title={item.q}
        level={quizIndex}
        total={quizCards.length}
        hints={item.hints}
        why={item.why}
        check={() => {
          if (!selected) return { ok: false, msg: "Chọn một đáp án trước đã." };
          return { ok: selected === item.answer };
        }}
        onNext={(stars) => {
          if (quizIndex + 1 >= quizCards.length) onFinish(stars);
          else {
            setQuizIndex(quizIndex + 1);
            setSelected(null);
          }
        }}
        body={
          <div className="grid gap-2">
            {item.options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setSelected(option)}
                className={`rounded-xl border-2 px-4 py-3 text-left font-mono transition ${
                  selected === option
                    ? "border-scratch-400 bg-scratch-50 text-scratch-800"
                    : "border-ink/10 bg-white hover:border-scratch-300"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        }
      />
    </>
  );
}

/* ------------------------- Trạm 2: Chỉ số ------------------------- */
function IndexStation({ onHome, onFinish }: { onHome: () => void; onFinish: (stars: number) => void }) {
  const [level, setLevel] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const item = IDX_LEVELS[level];

  useEffect(() => {
    setSelected(null);
    setText("");
    setChoice(null);
  }, [level]);

  const chars = [...item.value];
  return (
    <>
      <StationHeader title="🔢 Tìm kí tự theo chỉ số" desc="Bấm hoặc gõ đáp án. Nhớ: dấu cách cũng là một hạt!" onHome={onHome} />
      <LevelFrame
        title={item.q}
        level={level}
        total={IDX_LEVELS.length}
        hints={item.hints}
        why={item.why}
        check={() => {
          if (item.mode === "click") {
            if (selected === null) return { ok: false, msg: "Bấm chọn một hạt trước đã." };
            const ok = selected === item.answer;
            return {
              ok,
              msg: ok ? "Đúng hạt rồi! 🎉" : `Em chọn hạt chỉ số ${selected}. Thử lại nhé!`,
            };
          }
          if (item.mode === "mc") {
            if (!choice) return { ok: false, msg: "Chọn một đáp án trước đã." };
            return { ok: choice === item.answer };
          }
          if (!text.trim()) return { ok: false, msg: "Gõ đáp án trước đã." };
          return { ok: same(text, item.answer) };
        }}
        onNext={(stars) => {
          if (level + 1 >= IDX_LEVELS.length) onFinish(stars);
          else setLevel(level + 1);
        }}
        body={
          <>
            <CodeBlock lines={[`s = "${item.value}"`]} />
            <div className="sp-train">
              {chars.map((char, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => item.mode === "click" && setSelected(index)}
                  className={`sp-bead ${selected === index ? "is-selected" : ""}`}
                  aria-label={`kí tự chỉ số ${index}`}
                >
                  <span className="font-mono text-xl font-bold">{char === " " ? "␣" : char}</span>
                  {item.ix && <span className="text-[11px] text-scratch-600">{index}</span>}
                  {item.ix === "both" && <span className="text-[11px] text-orange-600">{index - chars.length}</span>}
                </button>
              ))}
            </div>
            {item.mode === "type" && (
              <label className="block text-sm font-bold">
                Em trả lời:
                <input
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
                  className="sp-input ml-2"
                  placeholder="gõ đáp án"
                  aria-label="Đáp án"
                />
              </label>
            )}
            {item.mode === "mc" && (
              <div className="grid gap-2">
                {(item.options ?? []).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setChoice(option)}
                    className={`rounded-xl border-2 px-4 py-2 text-left font-mono ${
                      choice === option ? "border-scratch-400 bg-scratch-50" : "border-ink/10 bg-white"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </>
        }
      />
    </>
  );
}

/* ------------------------- Trạm 3: Cắt chuỗi ------------------------- */
function SliceStation({ onHome, onFinish }: { onHome: () => void; onFinish: (stars: number) => void }) {
  const [level, setLevel] = useState(0);
  const [start, setStart] = useState("");
  const [stop, setStop] = useState("");
  const [step, setStep] = useState("");
  const [typed, setTyped] = useState("");
  const item = SLICE_LEVELS[level];

  useEffect(() => {
    setStart("");
    setStop("");
    setStep("");
    setTyped("");
  }, [level]);

  const indices = pySlice(item.value.length, start, stop, step);
  const picked = indices ? indices.map((index) => item.value[index]).join("") : "";
  const choices = ["", ...Array.from({ length: item.value.length * 2 + 1 }, (_, i) => String(i - item.value.length))];

  return (
    <>
      <StationHeader title="✂️ Cắt chuỗi" desc="Chọn đầu, dừng, bước hoặc gõ kết quả. Nhớ: số dừng KHÔNG được lấy!" onHome={onHome} />
      <LevelFrame
        title={item.goal}
        level={level}
        total={SLICE_LEVELS.length}
        hints={item.hints}
        why={item.why}
        check={() => {
          if (item.mode === "type") {
            if (!typed.trim()) return { ok: false, msg: "Gõ đáp án trước đã." };
            return { ok: same(typed, item.answer ?? "") };
          }
          if (!indices) return { ok: false, msg: "Bước nhảy không được bằng 0." };
          const ok = indices.length === item.target.length && indices.every((value, index) => value === item.target[index]);
          return {
            ok,
            msg: ok ? "Cắt chuẩn! ✂️🎉" : `Máy cắt được "${picked}". Thử lại nhé!`,
          };
        }}
        onNext={(stars) => {
          if (level + 1 >= SLICE_LEVELS.length) onFinish(stars);
          else setLevel(level + 1);
        }}
        body={
          <>
            <CodeBlock lines={[`s = "${item.value}"`]} />
            <div className="sp-train">
              {[...item.value].map((char, index) => (
                <span
                  key={index}
                  className={`sp-bead ${item.highlight === index ? "is-highlight" : ""} ${indices?.includes(index) ? "is-picked" : ""}`}
                >
                  <span className="font-mono text-lg font-bold">{char === " " ? "␣" : char}</span>
                  <span className="text-[11px] text-scratch-600">{index}</span>
                  <span className="text-[11px] text-orange-600">{index - item.value.length}</span>
                </span>
              ))}
            </div>
            {item.mode === "type" ? (
              <label className="block text-sm font-bold">
                Máy in ra:
                <input value={typed} onChange={(event) => setTyped(event.target.value)} className="sp-input ml-2" placeholder="gõ đáp án" aria-label="Đáp án" />
              </label>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#18233b] px-3 py-2 font-mono text-[#f3efe6]">
                  <span>print(s[</span>
                  <select value={start} onChange={(event) => setStart(event.target.value)} className="sp-select" aria-label="Chỉ số bắt đầu">
                    {choices.map((value) => <option key={value} value={value}>{value === "" ? " " : value}</option>)}
                  </select>
                  <span>:</span>
                  <select value={stop} onChange={(event) => setStop(event.target.value)} className="sp-select" aria-label="Chỉ số dừng">
                    {choices.map((value) => <option key={value} value={value}>{value === "" ? " " : value}</option>)}
                  </select>
                  <span>:</span>
                  <select value={step} onChange={(event) => setStep(event.target.value)} className="sp-select" aria-label="Bước nhảy">
                    {["", "1", "2", "3", "-1", "-2"].map((value) => <option key={value} value={value}>{value === "" ? " " : value}</option>)}
                  </select>
                  <span>])</span>
                </div>
                <p className="text-center font-mono text-sm text-ink/60">
                  → {indices ? `"${picked}"` : "bước nhảy không hợp lệ"}
                </p>
              </>
            )}
          </>
        }
      />
    </>
  );
}

/* ------------------------- Trạm 4: Điền khuyết ------------------------- */
function FillStation({ onHome, onFinish }: { onHome: () => void; onFinish: (stars: number) => void }) {
  const [level, setLevel] = useState(0);
  const [values, setValues] = useState<(string | null)[]>([]);
  const [active, setActive] = useState(0);
  const item = FILL_LEVELS[level];

  useEffect(() => {
    setValues(item.answer.map(() => null));
    setActive(0);
  }, [level, item.answer.length]);

  function put(token: string) {
    const next = [...values];
    next[active] = token;
    setValues(next);
    const empty = next.findIndex((value) => value === null);
    setActive(empty === -1 ? active : empty);
  }

  return (
    <>
      <StationHeader title="🧩 Điền khuyết code" desc="Bấm một ô trong code, rồi bấm từ trong ngân hàng. Một từ có thể dùng nhiều lần." onHome={onHome} />
      <LevelFrame
        title={item.task}
        level={level}
        total={FILL_LEVELS.length}
        hints={item.hints}
        why={item.why}
        check={() => {
          if (values.some((value) => value === null)) return { ok: false, msg: "Điền hết các chỗ trống rồi hãy kiểm tra nhé." };
          const ok = values.every((value, index) => value === item.answer[index]);
          return { ok, msg: ok ? "Lắp code chuẩn! 🧩🎉" : "Có chỗ chưa đúng. Bấm vào ô đó để chọn lại." };
        }}
        onNext={(stars) => {
          if (level + 1 >= FILL_LEVELS.length) onFinish(stars);
          else setLevel(level + 1);
        }}
        body={
          <>
            <CodeBlock
              lines={item.lines}
              highlight={-1}
            />
            <div className="space-y-1 font-mono text-sm">
              {item.lines.map((line, lineIndex) => (
                <div key={lineIndex} className="whitespace-pre-wrap">
                  {line.split(/(\{\d+\})/).map((part, partIndex) => {
                    const match = part.match(/^\{(\d+)\}$/);
                    if (!match) return <span key={partIndex}>{part}</span>;
                    const blankIndex = Number(match[1]);
                    return (
                      <button
                        key={partIndex}
                        type="button"
                        onClick={() => setActive(blankIndex)}
                        className={`mx-1 inline-block min-w-[3rem] rounded-lg border-2 border-dashed px-2 font-mono ${
                          active === blankIndex ? "border-orange-400 bg-orange-100 text-orange-900" : "border-orange-300 bg-orange-50 text-orange-800"
                        }`}
                      >
                        {values[blankIndex] ?? "?"}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {item.bank.map((token) => (
                <button key={token} type="button" onClick={() => put(token)} className="rounded-xl border-2 border-scratch-300 bg-white px-3 py-1 font-mono font-bold text-scratch-700 hover:bg-scratch-50">
                  {token === " " ? "␣" : token}
                </button>
              ))}
            </div>
          </>
        }
      />
    </>
  );
}

/* ------------------------- Trạm 5: Nối thẻ ------------------------- */
function MatchStation({ onHome, onFinish }: { onHome: () => void; onFinish: (stars: number) => void }) {
  const [level, setLevel] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  const item = MATCH_LEVELS[level];

  useEffect(() => {
    setSelected(null);
    setMatched([]);
    setMessage("");
  }, [level]);

  function tryMatch(rightIndex: number) {
    if (selected === null) {
      setMessage("Bấm một thẻ bên TRÁI trước, rồi bấm thẻ bên phải khớp với nó.");
      return;
    }
    if (selected === rightIndex) {
      const next = [...matched, rightIndex];
      setMatched(next);
      setSelected(null);
      setMessage(`Đã nối ${next.length}/${item.pairs.length} cặp.`);
    } else {
      setSelected(null);
      setMessage("Cặp này chưa khớp, thử cặp khác nhé!");
    }
  }

  const allMatched = matched.length === item.pairs.length;
  return (
    <>
      <StationHeader title="🔗 Nối thẻ" desc="Bấm một thẻ bên trái, rồi bấm thẻ bên phải khớp với nó." onHome={onHome} />
      <LevelFrame
        title={item.title}
        level={level}
        total={MATCH_LEVELS.length}
        hints={item.hints}
        why={item.why}
        check={() => ({ ok: allMatched, msg: allMatched ? "Nối đúng tất cả! 🔗🎉" : "Nối đủ tất cả các cặp rồi bấm Kiểm tra nhé." })}
        onNext={(stars) => {
          if (level + 1 >= MATCH_LEVELS.length) onFinish(stars);
          else setLevel(level + 1);
        }}
        body={
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                {item.pairs.map(([left], index) => (
                  <button
                    key={index}
                    type="button"
                    disabled={matched.includes(index)}
                    onClick={() => setSelected(index)}
                    className={`sp-match ${selected === index ? "is-selected" : ""} ${matched.includes(index) ? "is-matched" : ""}`}
                  >
                    <span className="whitespace-pre-wrap font-mono">{left}</span>
                  </button>
                ))}
              </div>
              <div className="space-y-2">
                {item.pairs.map(([, right], index) => (
                  <button
                    key={index}
                    type="button"
                    disabled={matched.includes(index)}
                    onClick={() => tryMatch(index)}
                    className={`sp-match ${matched.includes(index) ? "is-matched" : ""}`}
                  >
                    <span className="whitespace-pre-wrap">{matched.includes(index) && "✓ "}{right}</span>
                  </button>
                ))}
              </div>
            </div>
            {message && <p className="text-center text-sm font-bold text-ink/60">{message}</p>}
          </>
        }
      />
    </>
  );
}

/* ------------------------- Trạm 6: Biến hình ------------------------- */
function OpsStation({ onHome, onFinish }: { onHome: () => void; onFinish: (stars: number) => void }) {
  const [level, setLevel] = useState(0);
  const [inputs, setInputs] = useState<string[]>([]);
  const item = OPS_LEVELS[level];

  useEffect(() => {
    setInputs(item.steps.map(() => ""));
  }, [level, item.steps.length]);

  return (
    <>
      <StationHeader title="🪄 Biến hình chuỗi" desc="Chuỗi không sửa được: mỗi lệnh tạo chuỗi MỚI rồi gán lại cho s." onHome={onHome} />
      <LevelFrame
        title={`Bắt đầu: s = ${fmtResult(item.start)}. Sau mỗi lệnh, s thành gì?`}
        level={level}
        total={OPS_LEVELS.length}
        hints={item.hints}
        why={item.why}
        check={() => {
          if (inputs.some((value) => !value.trim())) return { ok: false, msg: "Điền s sau mỗi lệnh rồi hãy kiểm tra nhé." };
          const ok = inputs.every((value, index) => same(value, fmtResult(item.steps[index].result)));
          return { ok, msg: ok ? "Biến hình chuẩn! 🪄🎉" : "Có bước chưa đúng. Nhớ chữ hoa, chữ thường nhé!" };
        }}
        onNext={(stars) => {
          if (level + 1 >= OPS_LEVELS.length) onFinish(stars);
          else setLevel(level + 1);
        }}
        body={
          <>
            <CodeBlock lines={[`s = ${fmtResult(item.start)}`]} />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#18233b] text-left text-white">
                    <th className="px-3 py-2">Bước</th>
                    <th className="px-3 py-2">Lệnh</th>
                    <th className="px-3 py-2">s sau lệnh</th>
                  </tr>
                </thead>
                <tbody>
                  {item.steps.map((step, index) => (
                    <tr key={index} className="border-b border-ink/10">
                      <td className="px-3 py-2 text-ink/50">{index + 1}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono">{step.code}</td>
                      <td className="px-3 py-2">
                        <input
                          value={inputs[index] ?? ""}
                          onChange={(event) => {
                            const next = [...inputs];
                            next[index] = event.target.value;
                            setInputs(next);
                          }}
                          className="sp-input w-full"
                          placeholder="gõ s mới"
                          aria-label={`s sau lệnh ${index + 1}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        }
      />
    </>
  );
}

/* ------------------------- Trạm 7: Vòng lặp ------------------------- */
function TraceStation({ onHome, onFinish }: { onHome: () => void; onFinish: (stars: number) => void }) {
  const [level, setLevel] = useState(0);
  const [cells, setCells] = useState<Record<string, string>>({});
  const [output, setOutput] = useState("");
  const item = TRACE_LEVELS[level];

  useEffect(() => {
    setCells({});
    setOutput("");
  }, [level]);

  function setCell(row: number, col: number, value: string) {
    setCells((prev) => ({ ...prev, [`${row}-${col}`]: value }));
  }

  return (
    <>
      <StationHeader title="🔁 Vòng lặp duyệt chuỗi" desc="Điền các ô trống trong bảng, rồi gõ kết quả cuối cùng của máy." onHome={onHome} />
      <LevelFrame
        title={item.name}
        level={level}
        total={TRACE_LEVELS.length}
        hints={item.hints}
        why={item.why}
        check={() => {
          const empty = item.rows.some((row, rowIndex) =>
            row.some((value, colIndex) =>
              item.inputs.includes(colIndex) && !String(cells[`${rowIndex}-${colIndex}`] ?? "").trim(),
            ),
          );
          if (empty || !output.trim()) return { ok: false, msg: "Điền hết các ô và kết quả cuối cùng đã nhé." };
          const rowsOk = item.rows.every((row, rowIndex) =>
            row.every((value, colIndex) =>
              !item.inputs.includes(colIndex) || same(cells[`${rowIndex}-${colIndex}`] ?? "", value),
            ),
          );
          const ok = rowsOk && same(output, item.out);
          return { ok, msg: ok ? "Chạy tay chuẩn như máy! 🤖🎉" : "Có ô chưa đúng. Nhìn lại code và hạt đang xét nhé." };
        }}
        onNext={(stars) => {
          if (level + 1 >= TRACE_LEVELS.length) onFinish(stars);
          else setLevel(level + 1);
        }}
        body={
          <>
            <CodeBlock lines={item.code} />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-[#18233b] text-left text-white">
                    {item.cols.map((col) => <th key={col} className="px-2 py-2">{col}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {item.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-b border-ink/10">
                      {row.map((value, colIndex) => {
                        const editable = item.inputs.includes(colIndex);
                        const isBool = !!item.bools?.includes(colIndex);
                        return (
                          <td key={colIndex} className="px-2 py-1 font-mono">
                            {editable ? (
                              isBool ? (
                                <select
                                  value={cells[`${rowIndex}-${colIndex}`] ?? ""}
                                  onChange={(event) => setCell(rowIndex, colIndex, event.target.value)}
                                  className="sp-select"
                                  aria-label={item.cols[colIndex]}
                                >
                                  <option value="">?</option>
                                  <option value="Đúng">Đúng</option>
                                  <option value="Sai">Sai</option>
                                </select>
                              ) : (
                                <input
                                  value={cells[`${rowIndex}-${colIndex}`] ?? ""}
                                  onChange={(event) => setCell(rowIndex, colIndex, event.target.value)}
                                  className="sp-input w-full min-w-[4rem]"
                                  aria-label={item.cols[colIndex]}
                                />
                              )
                            ) : (
                              <span>{value}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {item.stop && <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">🛑 {item.stop}</p>}
            <label className="block text-sm font-bold">
              🖥️ Cuối cùng máy in ra:
              <input value={output} onChange={(event) => setOutput(event.target.value)} className="sp-input ml-2" placeholder={item.outHint ?? "gõ kết quả"} aria-label="Kết quả cuối cùng" />
            </label>
          </>
        }
      />
    </>
  );
}

/* ------------------------- Trạm 8: Rồng Chuỗi ------------------------- */
type BossQuestion = { code: string[]; ask: string; answer: string; why: string; phase: number };

const BOSS_WORDS = ["python", "tinhoc", "laptrinh", "hanoi", "vietnam", "banana", "hello", "maytinh", "thuvien", "bautroi", "hocsinh", "codegame"];
const BOSS_MIX = ["PyThon", "HaNoi", "TinHoc", "VietNam", "CodeGame", "MayTinh", "HocSinh"];
const VOWELS = "aeiou";

function bossPick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function bossInt(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function makeBossQuestions(): BossQuestion[] {
  const q = (s: string) => `"${s}"`;
  const base = BOSS_WORDS;
  const idxWord = bossPick(base);
  const idx = Math.random() < 0.5 ? bossInt(0, idxWord.length - 1) : -bossInt(1, 3);
  const idxChar = idxWord[idx < 0 ? idxWord.length + idx : idx];

  const lenWord = bossPick(base.filter((word) => word.length <= 6)) + " " + bossPick(base.filter((word) => word.length <= 6));
  const inWord = bossPick(base);
  const hasSub = Math.random() < 0.5;
  const sub = hasSub
    ? inWord.slice(bossInt(0, inWord.length - 2), bossInt(2, Math.min(3, inWord.length)))
    : "zz";

  const countWord = bossPick(["banana", "hello", "hocsinh", "laptrinh", "mississippi", "abracadabra"]);
  const countChar = bossPick([...new Set(countWord)]);
  const sliceWord = bossPick(base);
  const sliceStart = bossInt(0, 2);
  const sliceEnd = bossInt(sliceStart + 2, sliceWord.length);
  const mixed = bossPick(BOSS_MIX);

  const a = bossInt(1, 9);
  const b = bossInt(1, 9);
  const vowelWord = bossPick(base);
  const vowelCount = [...vowelWord].filter((char) => VOWELS.includes(char)).length;

  return [
    { code: [`s = ${q(idxWord)}`, `print(s[${idx}])`], ask: "Máy in ra kí tự gì?", answer: idxChar, why: idx < 0 ? `Chỉ số âm đếm từ cuối: s[${idx}] là ${idxChar}.` : `Đếm từ 0: s[${idx}] là ${idxChar}.`, phase: 0 },
    { code: [`s = ${q(lenWord)}`, "print(len(s))"], ask: "Máy in ra số mấy?", answer: String(lenWord.length), why: `Đếm cả dấu cách: ${lenWord.length} kí tự.`, phase: 0 },
    { code: [`s = ${q(inWord)}`, `print(${q(sub)} in s)`], ask: "Máy in ra gì? (True / False)", answer: inWord.includes(sub) ? "True" : "False", why: inWord.includes(sub) ? `"${sub}" có trong "${inWord}".` : `"${sub}" không có trong "${inWord}".`, phase: 0 },
    { code: [`s = ${q(countWord)}`, `print(s.count(${q(countChar)}))`], ask: "Máy in ra số mấy?", answer: String(countWord.split(countChar).length - 1), why: `Chữ ${countChar} xuất hiện ${countWord.split(countChar).length - 1} lần.`, phase: 0 },
    { code: [`s = ${q(sliceWord)}`, `print(s[${sliceStart}:${sliceEnd}])`], ask: "Máy in ra gì? (không cần dấu nháy)", answer: sliceWord.slice(sliceStart, sliceEnd), why: `Lấy chỉ số ${sliceStart} đến ${sliceEnd - 1}.`, phase: 1 },
    { code: [`s = ${q(sliceWord)}`, "print(s[::-1])"], ask: "Máy in ra gì? (không cần dấu nháy)", answer: [...sliceWord].reverse().join(""), why: "s[::-1] đảo ngược chuỗi.", phase: 1 },
    { code: [`s = ${q(mixed)}`, "print(s.upper())"], ask: "Máy in ra gì?", answer: mixed.toUpperCase(), why: "upper() viết hoa tất cả.", phase: 1 },
    { code: [`a = ${q(String(a))}`, `b = ${q(String(b))}`, "print(a + b)"], ask: "Máy in ra gì?", answer: `${a}${b}`, why: "a, b là CHUỖI nên + là nối.", phase: 1 },
    { code: [`s = ${q(vowelWord)}`, "dem = 0", "for ch in s:", '    if ch in "aeiou":', "        dem = dem + 1", "print(dem)"], ask: "Máy in ra số mấy?", answer: String(vowelCount), why: "Đếm các nguyên âm trong chuỗi.", phase: 2 },
    { code: [`s = ${q("a1b23")}`, "tong = 0", "for ch in s:", "    if ch.isdigit():", "        tong = tong + int(ch)", "print(tong)"], answer: "6", ask: "Máy in ra số mấy?", why: "1 + 2 + 3 = 6.", phase: 2 },
    { code: [`s = ${q(mixed)}`, "dem = 0", "for ch in s:", "    if ch.isupper():", "        dem = dem + 1", "print(dem)"], ask: "Máy in ra số mấy?", answer: String([...mixed].filter((char) => char >= "A" && char <= "Z").length), why: "Đếm các chữ hoa.", phase: 2 },
    { code: [`s = ${q(vowelWord)}`, 'kq = ""', "for ch in s:", '    if ch not in "aeiou":', "        kq = kq + ch", "print(kq)"], ask: "Máy in ra gì? (không cần dấu nháy)", answer: [...vowelWord].filter((char) => !VOWELS.includes(char)).join(""), why: "kq chỉ giữ lại kí tự KHÔNG phải nguyên âm.", phase: 2 },
  ];
}

function BossStation({ onHome, onFinish }: { onHome: () => void; onFinish: (stars: number) => void }) {
  const [questions] = useState(makeBossQuestions);
  const [index, setIndex] = useState(0);
  const [hearts, setHearts] = useState(4);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; why: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const question = questions[index];
  const phaseNames = ["Hiệp 1 · Khởi động", "Hiệp 2 · Rồng gầm", "Hiệp 3 · Rồng nổi giận"];

  function submit() {
    if (!answer.trim() || feedback) return;
    const ok = same(answer, question.answer);
    if (ok) {
      setFeedback({ ok: true, text: "Đánh trúng rồng! 💥", why: question.why });
    } else {
      setHearts(hearts - 1);
      setMistakes(mistakes + 1);
      setFeedback({ ok: false, text: "Trượt rồi! Mất 1 ❤️", why: `✅ Đáp án: ${question.answer}\n💡 ${question.why}` });
    }
  }

  function next() {
    if (hearts <= 0) {
      onFinish(mistakes === 0 ? 3 : mistakes <= 3 ? 2 : 1);
      return;
    }
    if (index + 1 >= questions.length) {
      onFinish(mistakes === 0 ? 3 : mistakes <= 3 ? 2 : 1);
      return;
    }
    setIndex(index + 1);
    setAnswer("");
    setFeedback(null);
  }

  if (!question) return null;

  return (
    <>
      <StationHeader title="🐉 Chung kết: Rồng Chuỗi" desc="12 câu, 3 hiệp, 4 ❤️. Gõ đáp án, sai thì xem lời giải." onHome={onHome} />
      <div className="card !p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="chip bg-slate-100 text-slate-700">
            {phaseNames[question.phase]} · Câu {index + 1}/{questions.length}
          </span>
          <span className="text-xl" aria-label={`${hearts} mạng`}>
            {"❤️".repeat(Math.max(0, hearts)) + "🖤".repeat(Math.max(0, 4 - hearts))}
          </span>
        </div>
        <div className="mt-4 text-7xl text-center" aria-hidden="true">{hearts > 0 ? "🐲" : "😈"}</div>
        <p className="mt-3 text-center text-lg font-bold"><Html text={question.ask} /></p>
        <div className="mt-3"><CodeBlock lines={question.code} /></div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <input
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && submit()}
            disabled={!!feedback}
            className="sp-input"
            placeholder="gõ đáp án"
            aria-label="Đáp án"
          />
          {!feedback && <button type="button" onClick={submit} className="btn-primary btn-sm">⚔️ Tấn công</button>}
        </div>
        {feedback && (
          <div className="mt-4 space-y-2">
            <p className={`text-center font-bold ${feedback.ok ? "text-emerald-700" : "text-rose-700"}`}>{feedback.text}</p>
            <p className="whitespace-pre-wrap rounded-xl bg-slate-50 px-3 py-2 text-sm text-ink/70"><Html text={feedback.why} /></p>
            <div className="text-center">
              <button type="button" onClick={next} className="btn-primary btn-sm">
                {hearts <= 0 ? "Xem kết quả" : "Tiếp tục ➜"}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/* ------------------------- Component chính ------------------------- */
export default function StringPlayground({
  loggedIn,
  onScoreSaved,
}: {
  loggedIn: boolean;
  onScoreSaved?: () => void;
}) {
  const [view, setView] = useState<{ kind: "map" } | { kind: "station"; id: StationId }>({ kind: "map" });
  const [progress, setProgress] = useState<Progress>({});
  const [hydrated, setHydrated] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const stationStartedAt = useRef(0);

  useEffect(() => {
    if (!loggedIn) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setProgress(JSON.parse(raw) as Progress);
    } catch {
      // Bỏ qua dữ liệu lưu bị lỗi.
    }
    setHydrated(true);
  }, [loggedIn]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Không lưu được thì vẫn chơi bình thường.
    }
  }, [progress, hydrated]);

  // Điểm tốt nhất trên máy chủ là nguồn chính; thiết bị chỉ là bản lưu tạm.
  useEffect(() => {
    if (!loggedIn) return;
    const controller = new AbortController();
    fetch("/api/python-arena/playground", { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as {
          results?: { stationId: PlaygroundStationId; stars: number }[];
        };
        if (!response.ok || controller.signal.aborted) return;
        setProgress((prev) => {
          const next = { ...prev };
          for (const item of payload.results ?? []) {
            const current = next[item.stationId];
            next[item.stationId] = {
              done: true,
              stars: Math.max(current?.stars ?? 0, item.stars),
            };
          }
          return next;
        });
      })
      .catch(() => {
        // Vẫn cho chơi nếu không tải được kết quả cũ.
      });
    return () => controller.abort();
  }, [loggedIn]);

  function stationIndex(id: StationId) {
    return STATIONS.findIndex((station) => station.id === id);
  }

  function unlocked(index: number) {
    if (index === 0) return true;
    const station = STATIONS[index];
    if ("boss" in station && station.boss) {
      return STATIONS.slice(0, -1).every((item) => progress[item.id]?.done);
    }
    return !!progress[STATIONS[index - 1].id]?.done;
  }

  function openStation(id: StationId) {
    stationStartedAt.current = Date.now();
    setSaveMessage(null);
    setView({ kind: "station", id });
  }

  async function saveResult(id: StationId, stars: number, elapsedMs: number) {
    const response = await sendJson("/api/python-arena/playground", "POST", {
      stationId: id,
      stars,
      elapsedMs,
    });
    if (!response.ok) {
      setSaveMessage({
        text: response.data?.error ?? "Chưa lưu được điểm. Vui lòng thử lại.",
        ok: false,
      });
      return;
    }
    setSaveMessage({ text: "Đã lưu điểm lên bảng xếp hạng! 🏆", ok: true });
    onScoreSaved?.();
  }

  function finish(id: StationId, stars: number) {
    const elapsedMs = Math.max(0, Date.now() - (stationStartedAt.current || Date.now()));
    setProgress((prev) => ({
      ...prev,
      [id]: { done: true, stars: Math.max(prev[id]?.stars ?? 0, stars) },
    }));
    setView({ kind: "map" });
    if (loggedIn) void saveResult(id, stars, elapsedMs);
  }

  if (!loggedIn) {
    return (
      <section className="mt-5" aria-labelledby="playground-title">
        <div className="card !p-6 sm:!p-8">
          <div className="text-4xl" aria-hidden="true">🔒</div>
          <h2 id="playground-title" className="mt-3 text-2xl font-display font-extrabold">
            Sân chơi chuỗi hạt chữ
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/65">
            Sân chơi dành cho học viên đã đăng nhập. Đăng nhập để mở các trạm, lưu tiến độ và cộng điểm
            vào bảng xếp hạng như khi làm bài tập đấu trường.
          </p>
          <button
            type="button"
            onClick={() => (window.location.href = "/dang-nhap?next=%2Fdau-truong")}
            className="btn-primary btn-sm mt-5 rounded-full"
          >
            Đăng nhập để chơi →
          </button>
        </div>
      </section>
    );
  }

  const totalStars = STATIONS.reduce((sum, station) => sum + (progress[station.id]?.stars ?? 0), 0);

  if (view.kind === "station") {
    const id = view.id;
    const onHome = () => setView({ kind: "map" });
    const onFinish = (stars: number) => finish(id, stars);
    return (
      <section className="mt-5" aria-labelledby="playground-title">
        {id === "flash" && <FlashStation onHome={onHome} onFinish={onFinish} />}
        {id === "idx" && <IndexStation onHome={onHome} onFinish={onFinish} />}
        {id === "slice" && <SliceStation onHome={onHome} onFinish={onFinish} />}
        {id === "fill" && <FillStation onHome={onHome} onFinish={onFinish} />}
        {id === "match" && <MatchStation onHome={onHome} onFinish={onFinish} />}
        {id === "ops" && <OpsStation onHome={onHome} onFinish={onFinish} />}
        {id === "loop" && <TraceStation onHome={onHome} onFinish={onFinish} />}
        {id === "boss" && <BossStation onHome={onHome} onFinish={onFinish} />}
      </section>
    );
  }

  return (
    <section className="mt-5 space-y-4" aria-labelledby="playground-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="playground-title" className="text-2xl">Sân chơi chuỗi hạt chữ</h2>
          <p className="mt-1 text-sm text-ink/60">
            Học chuỗi Python bằng thẻ nhớ, cắt chuỗi, điền khuyết, nối thẻ và trận chung kết. Điểm và
            tiến độ được lưu vào tài khoản của em.
          </p>
        </div>
        <span className="chip bg-amber-50 text-amber-800">⭐ {totalStars}/{STATIONS.length * 3}</span>
      </div>

      {saveMessage && (
        <p
          className={`rounded-xl px-4 py-2 text-sm font-bold ${
            saveMessage.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
          }`}
          role="status"
        >
          {saveMessage.text}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {STATIONS.map((station, index) => {
          const open = unlocked(index);
          const record = progress[station.id];
          return (
            <article key={station.id} className={`card flex flex-col !p-5 ${open ? "" : "opacity-60"}`}>
              <div className="text-4xl" aria-hidden="true">{station.emoji}</div>
              <h3 className="mt-3 text-xl font-bold">{station.title}</h3>
              <p className="mt-1 flex-1 text-sm text-ink/60">{station.desc}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                {record?.done ? <StarRow count={record.stars} /> : <span className="text-sm text-ink/40">Chưa hoàn thành</span>}
                <button
                  type="button"
                  disabled={!open}
                  onClick={() => openStation(station.id)}
                  className={open ? "btn-primary btn-sm" : "btn-ghost btn-sm"}
                >
                  {open ? (record?.done ? "Chơi lại →" : "Bắt đầu →") : "🔒 Chưa mở"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
