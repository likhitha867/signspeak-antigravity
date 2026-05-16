import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { HandTracker } from "@/components/signspeak/HandTracker";
import { SignVisualizer } from "@/components/signspeak/SignVisualizer";
import { improveSentence, type Lang } from "@/lib/nlp";
import { speak, stopSpeaking, getSpeechRecognition } from "@/lib/speech";
import { GESTURES, ASL_REFERENCE, type ASLReference } from "@/lib/gestures";
import { Button } from "@/components/ui/button";

const LANG: Lang = "en";
const LANG_SPEECH = "en-US";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign Speak AI — Real-time ASL Communication" },
      {
        name: "description",
        content:
          "Real-time American Sign Language (ASL) recognition with dynamic motion tracking, speech output, and text-to-sign visualization.",
      },
      { property: "og:title", content: "Sign Speak AI" },
      { property: "og:description", content: "AI bridge between ASL and speech." },
    ],
  }),
  component: Dashboard,
});

interface HistoryItem {
  id: string;
  time: string;
  raw: string;
  improved: string;
  lang: Lang;
}

function Dashboard() {
  const [active, setActive] = useState(false);
  const [words, setWords] = useState<string[]>([]);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [inputText, setInputText] = useState("");
  const [listening, setListening] = useState(false);
  const [selectedRef, setSelectedRef] = useState<ASLReference | null>(null);
  const recogRef = useRef<any>(null);

  const improved = useMemo(() => improveSentence(words), [words]);

  const onWord = useCallback(
    (word: string, gestureName: string, conf: number) => {
      setWords((prev) => {
        const next = [...prev, word].slice(-8);
        return next;
      });
      void gestureName;
      void conf;
    },
    [],
  );

  const handleSpeak = () => {
    if (!improved.trim()) return;
    speak(improved, LANG_SPEECH);
  };

  const handleSave = () => {
    if (!improved.trim()) return;
    const item: HistoryItem = {
      id: crypto.randomUUID(),
      time: new Date().toLocaleTimeString(),
      raw: words.join(" "),
      improved,
      lang: LANG,
    };
    setHistory((h) => [item, ...h].slice(0, 20));
    if (autoSpeak) speak(improved, LANG_SPEECH);
    setWords([]);
  };

  const handleClear = () => {
    setWords([]);
    stopSpeaking();
  };

  const startListening = () => {
    const r = getSpeechRecognition();
    if (!r) {
      alert("Speech recognition not supported in this browser.");
      return;
    }
    r.lang = LANG_SPEECH;
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e: any) => {
      const t = e.results[0][0].transcript;
      setInputText(t);
      setListening(false);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recogRef.current = r;
    setListening(true);
    r.start();
  };

  return (
    <div className="min-h-screen text-foreground">
      <Header />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 pb-16">
        {/* Hero */}
        <section className="pt-8 pb-6">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex flex-wrap items-end justify-between gap-4"
          >
            <div>
              <div className="inline-flex items-center gap-2 rounded-full glass px-3 py-1 text-xs">
                <span className="size-1.5 rounded-full bg-success animate-pulse" />
                ASL · Active Motion Detection · MediaPipe · Local NLP
              </div>
              <h1 className="mt-3 text-4xl sm:text-5xl font-semibold tracking-tight">
                Bridge <span className="text-gradient">ASL</span> &amp; <span className="text-gradient">speech</span>, in real time.
              </h1>
              <p className="mt-2 max-w-xl text-muted-foreground">
                Detect American Sign Language gestures — both static poses and active movements — from your webcam, convert them to natural English sentences, and play them aloud.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-xs font-medium">
                🇺🇸 ASL · English
              </div>
              <Button
                onClick={() => setActive((v) => !v)}
                className={
                  active
                    ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                    : "bg-gradient-to-r from-[oklch(0.78_0.16_200)] to-[oklch(0.68_0.22_295)] text-primary-foreground hover:opacity-90"
                }
              >
                {active ? "Stop Camera" : "Start Camera"}
              </Button>
            </div>
          </motion.div>
        </section>

        {/* Main grid */}
        <section className="grid gap-5 lg:grid-cols-12">
          {/* Left: webcam + tracking */}
          <div className="lg:col-span-7 space-y-5">
            <Card title="Live webcam · ASL hand tracking" badge="Active Motion Detection">
              <HandTracker active={active} lang={LANG} onWord={onWord} />
            </Card>

            <Card title="Sign visualizer · Text → Sign" badge="Text → ASL">
              <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
                <div className="space-y-3">
                  <textarea
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder='Type something like "hello thank you stop"…'
                    rows={4}
                    className="w-full resize-none rounded-xl bg-input/40 border border-border p-3 text-sm outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/20"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      onClick={startListening}
                      disabled={listening}
                      className="gap-2"
                    >
                      <span className={listening ? "size-2 rounded-full bg-destructive animate-pulse" : "size-2 rounded-full bg-primary"} />
                      {listening ? "Listening…" : "Speak"}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => speak(inputText, LANG_SPEECH)}
                      disabled={!inputText.trim()}
                    >
                      🔊 Read aloud
                    </Button>
                    <Button variant="ghost" onClick={() => setInputText("")} disabled={!inputText}>
                      Clear
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {["hello", "thank you", "yes", "no", "please", "help", "stop", "love", "OK", "good", "bad", "eat", "water"].map((s) => (
                      <button
                        key={s}
                        onClick={() => setInputText(s)}
                        className="text-xs px-2.5 py-1 rounded-md glass hover:bg-white/10 transition"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
                <SignVisualizer text={inputText} />
              </div>
            </Card>
          </div>

          {/* Right: translation + controls */}
          <div className="lg:col-span-5 space-y-5">
            <Card title="Translation pipeline" badge="ASL → English NLP">
              <div className="space-y-4">
                <Field label="Detected words" hint="Tokens from the gesture stream">
                  <div className="min-h-[52px] rounded-xl bg-input/40 border border-border p-3 flex flex-wrap gap-1.5">
                    <AnimatePresence>
                      {words.length === 0 && (
                        <span className="text-sm text-muted-foreground">
                          Make an ASL gesture to start…
                        </span>
                      )}
                      {words.map((w, i) => (
                        <motion.span
                          key={i + w}
                          initial={{ opacity: 0, y: 6, scale: 0.9 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          className="text-sm px-2.5 py-1 rounded-md bg-primary/15 border border-primary/30"
                        >
                          {w}
                        </motion.span>
                      ))}
                    </AnimatePresence>
                  </div>
                </Field>

                <Field label="AI improved sentence" hint="Grammar-corrected English output">
                  <div className="min-h-[52px] rounded-xl glass-strong p-3 text-base">
                    {improved || <span className="text-sm text-muted-foreground">—</span>}
                  </div>
                </Field>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button onClick={handleSpeak} disabled={!improved} className="gap-2">
                    🔊 Speak
                  </Button>
                  <Button variant="secondary" onClick={handleSave} disabled={!improved}>
                    Save to history
                  </Button>
                  <Button variant="ghost" onClick={handleClear} disabled={!words.length}>
                    Reset
                  </Button>
                  <label className="ml-auto inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={autoSpeak}
                      onChange={(e) => setAutoSpeak(e.target.checked)}
                      className="accent-[oklch(0.78_0.16_200)]"
                    />
                    Auto-speak on save
                  </label>
                </div>
              </div>
            </Card>

            {/* ASL Vocabulary Reference */}
            <Card title="ASL Gesture vocabulary" badge={`${GESTURES.length} signs`}>
              {(["phrase", "number", "letter"] as const).map((cat) => {
                const group = GESTURES.filter(g => g.category === cat);
                if (!group.length) return null;
                return (
                  <div key={cat} className="mb-4">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">
                      {cat === "phrase" ? "ASL Phrases" : cat === "number" ? "Numbers" : "ASL Letters"}
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {group.map((g) => {
                        const ref = ASL_REFERENCE[g.id];
                        return (
                          <button
                            key={g.id}
                            className="rounded-xl glass p-3 text-center hover:bg-white/10 transition text-left"
                            title={g.meaning}
                            onClick={() => ref ? setSelectedRef(ref) : null}
                          >
                            <div className="text-2xl">{g.emoji}</div>
                            <div className="text-xs mt-1 font-medium leading-tight">{g.name}</div>
                            <div className="text-[10px] text-muted-foreground mt-0.5">{g.meaning}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </Card>
          </div>
        </section>

        {/* ASL Reference Panel */}
        <AnimatePresence>
          {selectedRef && (
            <motion.section
              className="mt-6"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
            >
              <Card title={`ASL Reference — ${selectedRef.name}`} badge="How to sign">
                <div className="space-y-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">ASL Description</div>
                    <p className="text-sm text-foreground/80">{selectedRef.description}</p>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">How to Do It</div>
                    <ol className="space-y-1">
                      {selectedRef.howTo.map((step, i) => (
                        <li key={i} className="flex gap-2 text-sm">
                          <span className="shrink-0 size-5 rounded-full bg-primary/20 border border-primary/30 grid place-items-center text-[10px] font-bold">
                            {i + 1}
                          </span>
                          <span className="text-foreground/80">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <Button variant="ghost" className="text-xs" onClick={() => setSelectedRef(null)}>
                    ✕ Close
                  </Button>
                </div>
              </Card>
            </motion.section>
          )}
        </AnimatePresence>

        {/* History */}
        <section className="mt-6">
          <Card title="Conversation history" badge={`${history.length} entries`}>
            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Saved translations appear here. Try detecting a gesture and pressing
                <span className="mx-1 text-foreground">Save to history</span>.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {history.map((h) => (
                  <li key={h.id} className="py-3 flex flex-wrap gap-3 items-start">
                    <div className="text-xs text-muted-foreground w-20 shrink-0 pt-0.5">{h.time}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground">
                        Raw: <span className="text-foreground/80">{h.raw}</span>
                      </div>
                      <div className="text-sm font-medium mt-0.5">{h.improved}</div>
                    </div>
                    <button
                      onClick={() => speak(h.improved, LANG_SPEECH)}
                      className="text-xs px-2.5 py-1 rounded-md glass hover:bg-white/10"
                    >
                      🔊 Replay
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </main>

      <footer className="border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        Sign Speak AI · Real-time ASL communication assistant. Built with MediaPipe, Web Speech &amp; React.
      </footer>
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/50 border-b border-border/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 h-14 flex items-center gap-3">
        <div className="size-8 rounded-lg bg-gradient-to-br from-[oklch(0.78_0.16_200)] to-[oklch(0.68_0.22_295)] grid place-items-center text-base shadow-[0_0_20px_oklch(0.78_0.16_200/0.5)]">
          ✋
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight">Sign Speak AI</div>
          <div className="text-[10px] text-muted-foreground -mt-0.5">ASL · Real-time sign ↔ speech</div>
        </div>
        <nav className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
          <a className="px-2.5 py-1 rounded-md hover:bg-white/5" href="#vocabulary">Vocabulary</a>
          <a className="px-2.5 py-1 rounded-md hover:bg-white/5" href="#history">History</a>
        </nav>
      </div>
    </header>
  );
}

function Card({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.5 }}
      className="rounded-2xl glass p-4 sm:p-5"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {badge && (
          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border border-border text-muted-foreground">
            {badge}
          </span>
        )}
      </div>
      {children}
    </motion.div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5">
        <label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</label>
        {hint && <span className="text-[10px] text-muted-foreground/70">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
