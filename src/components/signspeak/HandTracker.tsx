import { useEffect, useRef, useState } from "react";
import {
  classifyHand,
  classifyTwoHand,
  classifyDynamic,
  type Landmark,
  type MotionFrame,
  GESTURE_WORD,
} from "@/lib/gestures";
import type { Lang } from "@/lib/nlp";

// MediaPipe Hands skeleton connections
const CONNECTIONS: Array<[number, number]> = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],
  [0,17],
];

/** Minimum confidence (0–1). Below this → gesture is silently ignored. */
const CONFIDENCE_THRESHOLD = 0.87;

/**
 * Gesture must be held for this many ms before being committed.
 * Eliminates accidental / fleeting hand shapes.
 */
const STABLE_MS = 550;

/**
 * After the hand has been absent (or unrecognised) for this many ms,
 * the "last spoken" memory resets so the same gesture can be repeated.
 */
const RESET_MS = 1300;

/** Number of landmark frames to keep in the motion history buffer */
const MOTION_WINDOW = 24;

/** Word lookup — ASL/English only */
function wordFor(id: string): string {
  return GESTURE_WORD[id] ?? id;
}

/** Web Speech API — speak a word in English (ASL standard) */
function speakWord(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang  = "en-US";
  utt.rate  = 0.92;
  utt.pitch = 1.05;
  window.speechSynthesis.speak(utt);
}

interface Props {
  active: boolean;
  lang: Lang;
  onWord: (word: string, gestureName: string, confidence: number) => void;
}

export function HandTracker({ active, onWord }: Props) {
  const videoRef  = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handsRef  = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const rafRef    = useRef<number | null>(null);

  // Stabilisation state (per hand key: "h0", "h1", "combo", "dynamic")
  const candidateRef  = useRef<Record<string, { id: string; name: string; conf: number; since: number }>>({});
  const lastSpokenRef = useRef<Record<string, string>>({});
  const goneAtRef     = useRef<Record<string, number>>({});

  // Sliding window buffer for active (dynamic) gesture detection
  const motionHistoryRef = useRef<MotionFrame[]>([]);
  const lastDynEmitRef   = useRef<string>("");
  const lastDynTimeRef   = useRef<number>(0);

  const [status, setStatus]           = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errMsg, setErrMsg]           = useState("");
  const [currentLabel, setCurrentLabel] = useState<{
    name: string; emoji: string; conf: number; word: string;
    type?: "static" | "dynamic";
  } | null>(null);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    const loadScript = (src: string) =>
      new Promise<void>((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) return resolve();
        const s   = document.createElement("script");
        s.src     = src;
        s.crossOrigin = "anonymous";
        s.onload  = () => resolve();
        s.onerror = () => reject(new Error(`Failed to load ${src}`));
        document.head.appendChild(s);
      });

    (async () => {
      try {
        setStatus("loading");
        await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js");
        await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js");
        if (cancelled) return;

        const w     = window as any;
        const hands = new w.Hands({
          locateFile: (f: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`,
        });
        hands.setOptions({
          maxNumHands:            2,
          modelComplexity:        1,
          minDetectionConfidence: 0.65,
          minTrackingConfidence:  0.55,
        });
        hands.onResults(onResults);
        handsRef.current = hands;

        if (videoRef.current) {
          const camera = new w.Camera(videoRef.current, {
            onFrame: async () => {
              if (handsRef.current && videoRef.current)
                await handsRef.current.send({ image: videoRef.current });
            },
            width: 720, height: 540,
          });
          await camera.start();
          cameraRef.current = camera;
        }
        if (!cancelled) setStatus("ready");
      } catch (e: any) {
        console.error(e);
        setErrMsg(e?.message ?? "Failed to start camera");
        setStatus("error");
      }
    })();

    // ── Main results handler ──────────────────────────────────────────────────
    function onResults(results: any) {
      const canvas = canvasRef.current;
      const video  = videoRef.current;
      if (!canvas || !video) return;

      canvas.width  = video.videoWidth  || 720;
      canvas.height = video.videoHeight || 540;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const now = performance.now();

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const landmarksList: Landmark[][] = results.multiHandLandmarks ?? [];
      const handednessList              = results.multiHandedness    ?? [];

      const perHand: Array<{ id: string; name: string; emoji: string; conf: number } | null> = [];

      // ── Per-hand classification + skeleton draw ────────────────────────────
      landmarksList.forEach((lm, i) => {
        const side = handednessList[i]?.label === "Left" ? "Left" : "Right";

        // Draw skeleton
        ctx.strokeStyle = i === 0 ? "rgba(125,230,255,0.9)" : "rgba(255,170,230,0.9)";
        ctx.lineWidth   = 3;
        ctx.shadowColor = ctx.strokeStyle as string;
        ctx.shadowBlur  = 8;
        for (const [a, b] of CONNECTIONS) {
          ctx.beginPath();
          ctx.moveTo(lm[a].x * canvas.width, lm[a].y * canvas.height);
          ctx.lineTo(lm[b].x * canvas.width, lm[b].y * canvas.height);
          ctx.stroke();
        }
        ctx.shadowBlur  = 12;
        ctx.fillStyle   = i === 0 ? "rgba(190,140,255,0.95)" : "rgba(255,220,140,0.95)";
        for (const p of lm) {
          ctx.beginPath();
          ctx.arc(p.x * canvas.width, p.y * canvas.height, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        const result = classifyHand(lm, side);

        // Confidence gate
        if (result && result.confidence >= CONFIDENCE_THRESHOLD) {
          perHand.push({
            id:    result.gesture.id,
            name:  result.gesture.name,
            emoji: result.gesture.emoji,
            conf:  result.confidence,
          });
        } else {
          perHand.push(null);
        }

        // ── Feed motion history buffer (dominant / first hand only) ───────────
        if (i === 0) {
          const frame: MotionFrame = { timestamp: now, landmarks: lm, handedness: side };
          motionHistoryRef.current = [...motionHistoryRef.current, frame].slice(-MOTION_WINDOW);
        }
      });

      // Flush motion buffer if no hands detected
      if (landmarksList.length === 0) {
        motionHistoryRef.current = [];
      }

      ctx.restore();

      // ── Try dynamic gesture classification ────────────────────────────────
      let dynamicDisplay: { name: string; emoji: string; conf: number; word: string; type: "dynamic" } | null = null;
      if (motionHistoryRef.current.length >= 8) {
        const dyn = classifyDynamic(motionHistoryRef.current);
        if (dyn) {
          const dynCooldown = 1800; // ms before same dynamic gesture can re-trigger
          if (
            dyn.id !== lastDynEmitRef.current ||
            now - lastDynTimeRef.current > dynCooldown
          ) {
            lastDynEmitRef.current = dyn.id;
            lastDynTimeRef.current = now;
            const word = wordFor(dyn.id);
            onWord(word, dyn.name, 0.92);
            speakWord(word);
            // Flush history so gesture doesn't fire again immediately
            motionHistoryRef.current = [];
            dynamicDisplay = {
              name: dyn.name, emoji: dyn.emoji, conf: 0.92, word, type: "dynamic",
            };
          }
        }
      }

      // ── Stabilised static emit ────────────────────────────────────────────
      const stableEmit = (
        key: string,
        detection: { id: string; name: string; emoji: string; conf: number } | null,
      ) => {
        if (!detection) {
          if (!(key in goneAtRef.current)) goneAtRef.current[key] = now;
          if (now - goneAtRef.current[key] > RESET_MS) {
            delete lastSpokenRef.current[key];
          }
          delete candidateRef.current[key];
          return null;
        }

        delete goneAtRef.current[key];

        const existing = candidateRef.current[key];
        if (!existing || existing.id !== detection.id) {
          candidateRef.current[key] = { ...detection, since: now };
          return null;
        }

        if (now - existing.since >= STABLE_MS) {
          if (lastSpokenRef.current[key] !== detection.id) {
            lastSpokenRef.current[key] = detection.id;
            const word = wordFor(detection.id);
            onWord(word, detection.name, detection.conf);
            speakWord(word);
            return detection;
          }
          return detection; // already spoken — still show label
        }

        return null;
      };

      // ── Resolve display ───────────────────────────────────────────────────
      let display: { name: string; emoji: string; conf: number; word: string; type?: "static" | "dynamic" } | null = null;

      if (dynamicDisplay) {
        display = dynamicDisplay;
        stableEmit("h0", null);
        stableEmit("h1", null);
        stableEmit("combo", null);
      } else if (perHand.length === 2 && perHand[0] && perHand[1]) {
        const combo = classifyTwoHand(perHand[0], perHand[1]);
        if (combo) {
          const conf    = Math.min(perHand[0].conf, perHand[1].conf);
          const active2 = stableEmit("combo", { id: combo.id, name: combo.name, emoji: combo.emoji, conf });
          stableEmit("h0", null);
          stableEmit("h1", null);
          if (active2) {
            display = { name: combo.name, emoji: combo.emoji, conf, word: wordFor(combo.id), type: "static" };
          }
        } else {
          stableEmit("combo", null);
          const r0 = stableEmit("h0", perHand[0]);
          const r1 = stableEmit("h1", perHand[1]);
          const last = r1 ?? r0;
          if (last) {
            display = { name: last.name, emoji: last.emoji, conf: last.conf, word: wordFor(last.id), type: "static" };
          }
        }
      } else if (perHand.length >= 1) {
        stableEmit("combo", null);
        stableEmit("h1", null);
        const r0 = stableEmit("h0", perHand[0]);
        if (r0) {
          display = { name: r0.name, emoji: r0.emoji, conf: r0.conf, word: wordFor(r0.id), type: "static" };
        }
      } else {
        stableEmit("h0", null);
        stableEmit("h1", null);
        stableEmit("combo", null);
      }

      setCurrentLabel(display);
    }

    return () => {
      cancelled = true;
      window.speechSynthesis?.cancel();
      try { cameraRef.current?.stop?.(); } catch {}
      try { handsRef.current?.close?.(); } catch {}
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach(t => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-border bg-black/60">
      <video ref={videoRef} className="hidden" playsInline muted />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />

      {/* Idle overlay */}
      {!active && (
        <div className="absolute inset-0 grid-bg flex flex-col items-center justify-center text-center p-8">
          <div className="size-20 rounded-full glass-strong grid place-items-center text-3xl mb-4">📷</div>
          <p className="text-sm text-muted-foreground max-w-xs">
            Click <span className="text-foreground font-medium">Start Camera</span> to begin live ASL hand tracking.
          </p>
        </div>
      )}

      {/* Loading / error overlay */}
      {active && status !== "ready" && (
        <div className="absolute inset-0 grid place-items-center bg-background/60 backdrop-blur-sm">
          {status === "error" ? (
            <div className="text-center px-6">
              <p className="text-destructive font-medium">Camera unavailable</p>
              <p className="text-xs text-muted-foreground mt-1">{errMsg}</p>
            </div>
          ) : (
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="size-2.5 rounded-full bg-primary pulse-ring" />
              Loading MediaPipe model…
            </div>
          )}
        </div>
      )}

      {/* Live badge */}
      {active && status === "ready" && (
        <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full glass px-3 py-1.5 text-xs">
          <span className="size-2 rounded-full bg-success animate-pulse" />
          ASL Live Tracking
        </div>
      )}

      {/* Mode badge — shows static vs dynamic */}
      {active && status === "ready" && currentLabel && (
        <div className={`absolute top-3 right-3 rounded-full px-3 py-1.5 text-xs font-medium ${
          currentLabel.type === "dynamic"
            ? "bg-orange-500/20 border border-orange-500/40 text-orange-300"
            : "glass"
        }`}>
          {currentLabel.type === "dynamic" ? "⚡ Motion" : "🤚 Static"}
        </div>
      )}

      {/* Gesture label */}
      {currentLabel && (
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl glass-strong px-4 py-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{currentLabel.emoji}</span>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {currentLabel.type === "dynamic" ? "Motion Detected" : "Sign Detected"}
              </div>
              <div className="text-sm font-bold">{currentLabel.name}</div>
              <div className="text-xs text-gradient font-medium mt-0.5">{currentLabel.word}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Confidence</div>
            <div className="text-lg font-bold text-gradient">
              {(currentLabel.conf * 100).toFixed(0)}%
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
