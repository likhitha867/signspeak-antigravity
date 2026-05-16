// ASL-only NLP layer — grammar improvement and sentence formatting.
// Strictly American Sign Language → English. No other regional variants.

const TEMPLATES: Array<{ match: RegExp; rewrite: string }> = [
  // ── Greetings ──────────────────────────────────────────────
  { match: /^hello you$/i,          rewrite: "Hello! Nice to see you." },
  { match: /^hello$/i,              rewrite: "Hello there!" },
  // ── Agreements ────────────────────────────────────────────
  { match: /^yes$/i,                rewrite: "Yes, that's right." },
  { match: /^no$/i,                 rewrite: "No, not really." },
  { match: /^OK$/i,                 rewrite: "Okay, sounds good." },
  // ── Gratitude ─────────────────────────────────────────────
  { match: /^thank you$/i,          rewrite: "Thank you so much!" },
  { match: /^please$/i,             rewrite: "Please, I would appreciate it." },
  // ── Requests / Actions ────────────────────────────────────
  { match: /^stop$/i,               rewrite: "Please stop." },
  { match: /^help$/i,               rewrite: "I need help, please." },
  { match: /^eat$/i,                rewrite: "I would like to eat." },
  { match: /^water$/i,              rewrite: "I need some water, please." },
  // ── Emotions / Expressions ────────────────────────────────
  { match: /^I Love You$/i,         rewrite: "I love you." },
  { match: /^good$/i,               rewrite: "That's good!" },
  { match: /^bad$/i,                rewrite: "That's not good." },
  // ── Combined phrases ──────────────────────────────────────
  { match: /^hello thank you$/i,    rewrite: "Hello! Thank you so much." },
  { match: /^please help$/i,        rewrite: "Please, I need help." },
  { match: /^help please$/i,        rewrite: "Please help me." },
  { match: /^please water$/i,       rewrite: "Please, I need water." },
  { match: /^please eat$/i,         rewrite: "Please, I want to eat." },
  { match: /^eat please$/i,         rewrite: "I would like to eat, please." },
  { match: /^hello yes$/i,          rewrite: "Hello! Yes, I agree." },
  { match: /^yes please$/i,         rewrite: "Yes, please!" },
  { match: /^no thank you$/i,       rewrite: "No, thank you." },
  { match: /^stop please$/i,        rewrite: "Please stop." },
  { match: /^love yes$/i,           rewrite: "I truly love you." },
  { match: /^good thank you$/i,     rewrite: "Good, thank you!" },
  { match: /^OK thank you$/i,       rewrite: "Okay, thank you!" },
  { match: /^come here$/i,          rewrite: "Please come here." },
  { match: /^go please$/i,          rewrite: "Please go ahead." },
];

export function improveSentence(words: string[]): string {
  if (!words.length) return "";
  const raw = words.join(" ").trim();
  for (const t of TEMPLATES) if (t.match.test(raw)) return t.rewrite;

  // Generic cleanup: capitalise, punctuate, light grammar fixes.
  let s = raw
    .replace(/\bi\b/g, "I")
    .replace(/\s+/g, " ")
    .replace(/(^|\.\s+)([a-z])/g, (_, p, c) => p + c.toUpperCase());
  if (!/[.!?]$/.test(s)) s += ".";
  return s;
}

// ── Language — English only (ASL standard) ────────────────────────────────
export type Lang = "en";

export const LANG_LABEL: Record<Lang, string> = {
  en: "English",
};

export const LANG_SPEECH: Record<Lang, string> = {
  en: "en-US",
};

/** No-op for single-language system — returns the sentence as-is. */
export function translate(sentence: string, _lang: Lang): string {
  return sentence;
}
