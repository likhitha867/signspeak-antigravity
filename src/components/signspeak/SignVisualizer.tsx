import { useEffect, useState } from "react";
import { GESTURES } from "@/lib/gestures";
import { motion, AnimatePresence } from "motion/react";

// Map common words to a gesture id for the text→sign visualizer.
const WORD_TO_GESTURE: Record<string, string> = {
  hello: "hello", hi: "hello", hey: "hello",
  yes: "yes", yeah: "yes", yep: "yes",
  no: "no", nope: "no",
  thank: "thank", thanks: "thank", "thank you": "thank",
  stop: "stop", wait: "stop",
  love: "love",
  peace: "peace",
  ok: "ok", okay: "ok",
  you: "point",
  awesome: "rock", great: "rock", cool: "rock",
  three: "three",
};

export function SignVisualizer({ text }: { text: string }) {
  const [tokens, setTokens] = useState<Array<{ word: string; id: string | null }>>([]);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const words = text
      .toLowerCase()
      .replace(/[.,!?;:"]/g, "")
      .split(/\s+/)
      .filter(Boolean);
    const t = words.map((w) => ({ word: w, id: WORD_TO_GESTURE[w] ?? null }));
    setTokens(t);
    setIdx(0);
  }, [text]);

  useEffect(() => {
    if (!tokens.length) return;
    const id = setInterval(() => setIdx((i) => (i + 1) % tokens.length), 1100);
    return () => clearInterval(id);
  }, [tokens.length]);

  if (!text.trim()) {
    return (
      <div className="aspect-square w-full rounded-2xl glass grid place-items-center text-center p-6">
        <div>
          <div className="text-4xl mb-2">🤲</div>
          <p className="text-sm text-muted-foreground">Type or speak — I'll sign it back.</p>
        </div>
      </div>
    );
  }

  const current = tokens[idx];
  const matched = current?.id ? GESTURES.find((g) => g.id === current.id) : null;

  return (
    <div className="aspect-square w-full rounded-2xl glass-strong p-6 flex flex-col">
      <div className="flex-1 grid place-items-center relative overflow-hidden rounded-xl bg-gradient-to-br from-background/40 to-background/10">
        <AnimatePresence mode="wait">
          <motion.div
            key={idx + (matched?.id ?? current?.word ?? "")}
            initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.6, rotate: 8 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
            className="text-[9rem] leading-none drop-shadow-[0_0_30px_rgba(125,230,255,0.4)]"
          >
            {matched ? matched.emoji : "💬"}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-4">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Now signing</div>
        <div className="font-semibold capitalize">
          {matched ? matched.name : current?.word ?? ""}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {tokens.map((t, i) => (
          <span
            key={i}
            className={[
              "text-xs px-2 py-1 rounded-md border transition",
              i === idx
                ? "bg-primary/20 border-primary/40 text-foreground"
                : "border-border text-muted-foreground",
            ].join(" ")}
          >
            {t.word}
          </span>
        ))}
      </div>
    </div>
  );
}
