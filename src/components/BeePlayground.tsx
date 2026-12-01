"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { sendJson } from "@/lib/client";
import {
  BEE_TOPICS,
  buildChoices,
  getBeeTopic,
  makeQuestions,
  type BeeAnswerKind,
  type BeeLevel,
  type BeeQuestion,
} from "@/lib/bee-game-data";

const TOPIC_STORAGE_KEY = "scratchkids.bee-game.v1";
const CONFETTI_COLORS = ["#f97316", "#facc15", "#34d399", "#60a5fa", "#f472b6", "#ffffff"];
const ROBOT_LINES = [
  "Oops, ong bay lệch rồi! Robot vẫn tin bé mà 🤖",
  "Chưa đúng đâu, nhưng Robot thấy bé rất cố gắng! 💪",
  "Thử lại nha, tổ ong vẫn chờ bé đấy! 🍯",
  "Sai một chút thôi, ong vàng sẽ chỉ đường cho bé 💛",
];

type Screen = "play" | "topics" | "certificate";
type TopicBest = Record<string, number>;
type Feedback = { ok: boolean; text: string; hint?: string; explain?: string };

function levelClass(level: BeeLevel) {
  if (level === "Dễ") return "bee-level-easy";
  if (level === "Trung bình") return "bee-level-medium";
  return "bee-level-hard";
}

function answerLabel(kind: BeeAnswerKind) {
  if (kind === "number") return "số";
  if (kind === "char") return "kí tự";
  return "từ";
}

function formatDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function playCheer() {
  try {
    type AudioCtor = typeof AudioContext;
    const Ctor: AudioCtor | undefined =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      const start = ctx.currentTime + index * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
    window.setTimeout(() => { void ctx.close(); }, 1000);
  } catch {
    // Trình duyệt có thể chặn âm thanh; vẫn tiếp tục trò chơi.
  }
}

function LevelBadge({ level }: { level: BeeLevel }) {
  return <span className={`bee-level ${levelClass(level)}`}>{level}</span>;
}

function BeeHero({ title, desc, children }: { title: string; desc: string; children?: ReactNode }) {
  return (
    <div className="bee-hero">
      <div className="bee-hero-copy">
        <p className="bee-hero-eyebrow">🐝 HỌC PYTHON MÀ NHƯ CHƠI GAME</p>
        <h2 id="bee-title" className="bee-hero-title">{title}</h2>
        <p className="bee-hero-desc">{desc}</p>
        {children}
      </div>
      <div className="bee-hero-art" aria-hidden="true">
        <span className="bee-hero-cloud bee-hero-cloud-a">☁️</span>
        <span className="bee-hero-cloud bee-hero-cloud-b">☁️</span>
        <span className="bee-hero-sun">☀️</span>
        <span className="bee-hero-bee">🐝</span>
        <span className="bee-hero-honey">🍯</span>
        <span className="bee-hero-robot">🤖</span>
        <span className="bee-hero-castle">🏰</span>
      </div>
    </div>
  );
}

type Props = {
  loggedIn: boolean;
  userName?: string;
  onScoreSaved?: () => void;
};

export default function BeePlayground({ loggedIn, userName, onScoreSaved }: Props) {
  const [topicId, setTopicId] = useState(BEE_TOPICS[0].id);
  const [questionCount, setQuestionCount] = useState(10);
  const questionCountRef = useRef(10);
  const [screen, setScreen] = useState<Screen>("play");
  const [questions, setQuestions] = useState<BeeQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [best, setBest] = useState(0);
  const [topicBest, setTopicBest] = useState<TopicBest>({});
  const [finished, setFinished] = useState(false);
  const [finalStars, setFinalStars] = useState(0);
  const [finalElapsed, setFinalElapsed] = useState(0);
  const [saveMessage, setSaveMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [confettiId, setConfettiId] = useState(0);
  const startedAt = useRef(0);

  const topic = getBeeTopic(topicId);
  const question = questions[index];
  const choices = useMemo(
    () => (question ? buildChoices(question.answer, question.kind) : []),
    [question],
  );
  const currentStars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
  const total = questions.length;
  const progress = total > 0 ? (index / total) * 100 : 0;

  const startTopic = useCallback((id: string, count?: number) => {
    const next = getBeeTopic(id);
    const totalQuestions = count ?? questionCountRef.current;
    setTopicId(next.id);
    setQuestions(makeQuestions(next.id, totalQuestions));
    setIndex(0);
    setChosen(null);
    setMistakes(0);
    setFeedback(null);
    setFinished(false);
    setFinalStars(0);
    setFinalElapsed(0);
    setSaveMessage("");
    setConfettiId(0);
    setScreen("play");
    startedAt.current = Date.now();
  }, []);

  // Mở tab là có đề ngay ở chủ đề dễ nhất; thầy cô không cần soạn đề.
  useEffect(() => {
    startTopic(BEE_TOPICS[0].id);
  }, [startTopic]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(TOPIC_STORAGE_KEY);
      if (raw) setTopicBest(JSON.parse(raw) as TopicBest);
    } catch {
      // Bỏ qua dữ liệu lưu bị lỗi.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(TOPIC_STORAGE_KEY, JSON.stringify(topicBest));
    } catch {
      // Không lưu được thì vẫn chơi bình thường.
    }
  }, [topicBest]);

  useEffect(() => {
    if (!loggedIn) return;
    const controller = new AbortController();
    fetch("/api/python-arena/playground", { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json() as { results?: { stationId: string; stars: number }[] };
        if (!response.ok || controller.signal.aborted) return;
        const record = payload.results?.find((item) => item.stationId === "bee");
        if (record) setBest(record.stars);
      })
      .catch(() => {
        // Vẫn chơi được nếu không tải được điểm cũ.
      });
    return () => controller.abort();
  }, [loggedIn]);

  useEffect(() => {
    if (confettiId === 0) return;
    const timer = window.setTimeout(() => setConfettiId(0), 1400);
    return () => window.clearTimeout(timer);
  }, [confettiId]);

  function chooseCount(count: number) {
    setQuestionCount(count);
    questionCountRef.current = count;
    startTopic(topic.id, count);
  }

  async function saveResult(stars: number, elapsedMs: number) {
    if (!loggedIn) {
      setSaveMessage("Chơi xong rồi! Đăng nhập để lưu điểm lên bảng xếp hạng nhé.");
      return;
    }
    setSaving(true);
    const response = await sendJson("/api/python-arena/playground", "POST", {
      stationId: "bee",
      stars,
      elapsedMs,
    });
    setSaving(false);
    if (!response.ok) {
      setSaveMessage(response.data?.error ?? "Chưa lưu được điểm. Vui lòng thử lại.");
      return;
    }
    setBest((value) => Math.max(value, stars));
    setSaveMessage("Đã lưu điểm lên bảng xếp hạng! 🏆");
    onScoreSaved?.();
  }

  function answer(value: string) {
    if (!question || screen !== "play" || feedback?.ok) return;
    setChosen(value);
    if (value === question.answer) {
      setFeedback({
        ok: true,
        text: `Đúng rồi! Ong vừa tìm thấy ${answerLabel(question.kind)}! 🎉`,
        explain: question.explain,
      });
      setConfettiId((id) => id + 1);
      if (soundOn) playCheer();
    } else {
      setMistakes((count) => count + 1);
      setFeedback({
        ok: false,
        text: ROBOT_LINES[mistakes % ROBOT_LINES.length],
        hint: question.hint,
      });
    }
  }

  function next() {
    setFeedback(null);
    setChosen(null);
    if (index + 1 >= questions.length) {
      const stars = currentStars;
      const elapsedMs = Math.max(0, Date.now() - startedAt.current);
      setFinalStars(stars);
      setFinalElapsed(elapsedMs);
      setFinished(true);
      setTopicBest((prev) => ({ ...prev, [topic.id]: Math.max(prev[topic.id] ?? 0, stars) }));
      setScreen("certificate");
      void saveResult(stars, elapsedMs);
      return;
    }
    setIndex((value) => value + 1);
  }

  if (screen === "topics") {
    return (
      <section className="bee-scene mt-5 space-y-4" aria-labelledby="bee-title">
        <BeeHero
          title="🐝 Ong tìm chữ và số"
          desc="Chọn chủ đề theo lộ trình từ dễ đến khó. Mỗi chủ đề tự ra đề mới, có cả số, kí tự và từ."
        >
          <span className="bee-hero-chip">14 chủ đề · Dễ → Khó</span>
        </BeeHero>

        <div className="bee-topics">
          {BEE_TOPICS.map((item, position) => (
            <button
              key={item.id}
              type="button"
              onClick={() => startTopic(item.id)}
              className="bee-topic"
              style={{ animationDelay: `${Math.min(position, 10) * 35}ms` }}
            >
              <div className="bee-topic-top">
                <span className="bee-topic-emoji" aria-hidden="true">{item.emoji}</span>
                <LevelBadge level={item.level} />
              </div>
              <span className="bee-topic-order">Chủ đề {position + 1}</span>
              <h3 className="bee-topic-title">{item.title}</h3>
              <p className="bee-topic-desc">{item.desc}</p>
              <div className="bee-topic-foot">
                <span className="bee-topic-best">⭐ {topicBest[item.id] ?? 0}/3</span>
                <span className="bee-topic-play">Chơi ngay →</span>
              </div>
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (!question) {
    return (
      <section className="mt-5" aria-labelledby="bee-title">
        <div className="card !p-8 text-center text-ink/60" role="status">
          Đang chuẩn bị đàn ong... 🐝
        </div>
      </section>
    );
  }

  if (screen === "certificate" || finished) {
    return (
      <section className="bee-scene mt-5" aria-labelledby="bee-title">
        <div className="bee-certificate">
          <div className="bee-certificate-inner">
            <div className="bee-certificate-ribbon" aria-hidden="true">🏆</div>
            <p className="bee-certificate-eyebrow">ScratchKids · {topic.title}</p>
            <h2 id="bee-title" className="bee-certificate-title">GIẤY KHEN</h2>
            <p className="bee-certificate-congrats">
              Chúc mừng <strong>{userName ?? "bé"}</strong> đã cùng Robot leo tới lâu đài!<br />
              Bé đã chinh phục chủ đề <strong>{topic.title}</strong>.
            </p>
            <div className="bee-certificate-score">
              <span>⭐ {finalStars}/3 sao</span>
              <span>🐝 {total} tổ ong</span>
              <span>⏱ {formatDuration(finalElapsed)}</span>
            </div>
            <div className="bee-certificate-stamp" aria-hidden="true">✓</div>
            <p className="bee-certificate-status" role="status">
              {saving ? "Đang lưu điểm..." : saveMessage}
            </p>
            <div className="bee-certificate-actions">
              <button type="button" onClick={() => startTopic(topic.id)} className="btn-primary btn-sm rounded-full">
                Chơi lại 🎮
              </button>
              <button type="button" onClick={() => setScreen("topics")} className="btn-ghost btn-sm rounded-full">
                Chọn chủ đề khác 🗺️
              </button>
              {!loggedIn && (
                <button
                  type="button"
                  onClick={() => (window.location.href = "/dang-nhap?next=%2Fdau-truong")}
                  className="btn-ghost btn-sm rounded-full"
                >
                  Đăng nhập lưu điểm 🏆
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bee-scene mt-5 space-y-4" aria-labelledby="bee-title">
      <BeeHero
        title="🐝 Ong tìm chữ và số"
        desc="Kéo đáp án vào tổ ong, giúp Robot leo núi tới lâu đài để nhận Giấy khen!"
      />

      <div className="bee-controls">
        <div className="bee-controls-left">
          <span className="bee-topic-chip">
            {topic.emoji} {topic.title}
          </span>
          <LevelBadge level={topic.level} />
          <div className="bee-count-switch" role="group" aria-label="Số câu mỗi lượt chơi">
            {[10, 20].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => chooseCount(count)}
                className={count === questionCount ? "is-active" : ""}
                aria-pressed={count === questionCount}
              >
                {count} câu
              </button>
            ))}
          </div>
        </div>
        <div className="bee-controls-right">
          <span className="bee-best-chip">⭐ {topicBest[topic.id] ?? 0}/3 chủ đề</span>
          {loggedIn ? (
            <span className="bee-best-chip">🏆 Tổng {best}/3</span>
          ) : (
            <span className="bee-play-chip">🎮 Chơi ngay · không cần đăng nhập</span>
          )}
          <button type="button" onClick={() => setScreen("topics")} className="btn-ghost btn-sm">
            🗺️ Chủ đề
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((value) => !value)}
            className="bee-sound-btn"
            aria-label={soundOn ? "Tắt tiếng reo hò" : "Bật tiếng reo hò"}
          >
            {soundOn ? "🔊" : "🔇"}
          </button>
        </div>
      </div>

      <div className="bee-topic-pills" aria-label="Chọn chủ đề">
        {BEE_TOPICS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => startTopic(item.id)}
            data-level={item.level}
            className={`bee-topic-pill ${item.id === topic.id ? "is-active" : ""}`}
            aria-pressed={item.id === topic.id}
          >
            <span aria-hidden="true">{item.emoji}</span> {item.title}
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="order-2 min-w-0 lg:order-1 lg:col-span-5">
          <div className="bee-mountain">
            <span className="bee-sun" aria-hidden="true">☀️</span>
            <span className="bee-cloud bee-cloud-a" aria-hidden="true">☁️</span>
            <span className="bee-cloud bee-cloud-b" aria-hidden="true">☁️</span>
            <span className="bee-cloud bee-cloud-c" aria-hidden="true">☁️</span>
            <div className="bee-path" aria-hidden="true" />
            <div className="bee-castle" aria-hidden="true">🏰</div>
            <div
              className="bee-robot"
              style={{ bottom: `${10 + progress * 0.7}%` }}
              aria-hidden="true"
            >
              🤖
            </div>
            <div className="bee-progress-track" aria-hidden="true">
              <div className="bee-progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <div className="bee-mountain-steps" aria-hidden="true">
              {questions.map((_, step) => (
                <span key={step} className={step < index ? "is-done" : ""} />
              ))}
            </div>
            <p className="bee-mountain-caption">Robot leo núi · {index}/{total} bước</p>
          </div>
        </div>

        <div className="order-1 min-w-0 lg:order-2 lg:col-span-7">
          <div className="bee-question-card">
            <div className="bee-question-top">
              <span className="bee-question-number">Câu {index + 1}/{total}</span>
              <span className="bee-question-stars">⭐ {currentStars}/3 hiện tại</span>
            </div>

            <div className="bee-question-prompt">
              <span className="bee-question-icon" aria-hidden="true">{topic.emoji}</span>
              <p>{question.prompt}</p>
            </div>

            <div className="bee-code-wrap">
              <div className="bee-code-dots" aria-hidden="true"><i /><i /><i /></div>
              <pre className="bee-code"><code>{question.code}</code></pre>
            </div>

            <div
              className="bee-hive-target"
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDrop={(event) => {
                event.preventDefault();
                const raw = event.dataTransfer.getData("text/plain");
                if (raw !== "") answer(raw);
              }}
            >
              <span className="bee-hive-bee" aria-hidden="true">🐝</span>
              <span>Kéo {answerLabel(question.kind)} đúng vào tổ ong<br />hoặc chạm vào ô bên dưới</span>
            </div>

            <div className="bee-hive-grid">
              {choices.map((value) => (
                <button
                  key={value}
                  type="button"
                  draggable={!feedback?.ok}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", value);
                    event.dataTransfer.effectAllowed = "move";
                    setChosen(value);
                  }}
                  onClick={() => answer(value)}
                  disabled={!!feedback?.ok}
                  className={`bee-hex bee-hex-${question.kind} ${
                    chosen === value ? "is-chosen" : ""
                  } ${feedback?.ok && chosen === value ? "is-right" : ""} ${
                    feedback && !feedback.ok && chosen === value ? "is-wrong" : ""
                  }`}
                  aria-label={`Chọn ${answerLabel(question.kind)} ${value}`}
                >
                  {value}
                </button>
              ))}
            </div>

            {feedback && (
              <div className="bee-feedback">
                <p className="bee-robot-msg">
                  <span aria-hidden="true">🤖</span>
                  <span>{feedback.text}</span>
                </p>
                {feedback.ok ? (
                  <>
                    <p className="bee-explain"><span aria-hidden="true">📘</span> {feedback.explain}</p>
                    <button type="button" onClick={next} className="bee-next-btn">
                      {index + 1 < total ? "Ong bay tiếp ➜" : "Lên lâu đài 🏰"}
                    </button>
                  </>
                ) : (
                  <p className="bee-hint"><span aria-hidden="true">💛</span> Ong vàng gợi ý: {feedback.hint}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {confettiId > 0 && (
        <div key={confettiId} className="bee-confetti-layer" aria-hidden="true">
          {Array.from({ length: 30 }, (_, index) => (
            <span
              key={index}
              className="bee-confetti"
              style={{
                left: `${(index * 33) % 100}%`,
                animationDelay: `${(index % 7) * 60}ms`,
                backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
