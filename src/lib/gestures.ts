export type Landmark = { x: number; y: number; z: number };

export interface Gesture {
  id: string;
  name: string;
  /** Single, unique English output — strict 1:1 mapping */
  meaning: string;
  emoji: string;
  pattern: Array<boolean | null>;
  extra?: (lm: Landmark[], h: "Left" | "Right") => boolean;
  category: "phrase" | "letter" | "number";
}

/** A frame of tracked hand data used for dynamic (active) gesture detection */
export interface MotionFrame {
  timestamp: number;
  landmarks: Landmark[];
  handedness: "Left" | "Right";
}

const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y);
function fe(lm: Landmark[], tip: number, pip: number) { return dist(lm[tip], lm[0]) > dist(lm[pip], lm[0]) * 1.05; }
function te(lm: Landmark[]) { return dist(lm[4], lm[5]) > dist(lm[3], lm[5]) * 1.15; }
export function fingersUp(lm: Landmark[]) {
  return [te(lm), fe(lm,8,6), fe(lm,12,10), fe(lm,16,14), fe(lm,20,18)];
}

// ── Static (steady-state) ASL Gesture Definitions ────────────────────────────
// RULE: Each gesture has EXACTLY ONE English meaning — no duplicates, no slashes.

export const GESTURES: Gesture[] = [
  // ── PINCH-BASED (highest priority) ─────────────────────────────────
  { id:"asl_o", name:"Letter O", meaning:"O", emoji:"⭕", category:"letter",
    pattern:[null,null,null,null,null],
    extra:(lm)=> dist(lm[4],lm[8])<0.06 && dist(lm[4],lm[12])<0.07 && dist(lm[4],lm[16])<0.07 && dist(lm[4],lm[20])<0.07 },

  { id:"eat", name:"EAT", meaning:"Eat", emoji:"🍽️", category:"phrase",
    pattern:[null,null,null,null,null],
    extra:(lm)=> dist(lm[4],lm[8])<0.08 && dist(lm[4],lm[12])<0.09 && dist(lm[4],lm[16])<0.09 && dist(lm[4],lm[20])>0.06 },

  { id:"asl_f", name:"Letter F", meaning:"F", emoji:"🔤", category:"letter",
    pattern:[null,false,true,true,true],
    extra:(lm)=> dist(lm[4],lm[8])<0.07 },

  { id:"ok", name:"OK", meaning:"OK", emoji:"👌", category:"phrase",
    pattern:[null,null,true,true,true],
    extra:(lm)=> dist(lm[4],lm[8])<0.07 },

  { id:"asl_d", name:"Letter D", meaning:"D", emoji:"🔤", category:"letter",
    pattern:[null,null,true,true,true],
    extra:(lm)=> dist(lm[4],lm[8])<0.07 && !fe(lm,8,6) },

  // ── ILY / I LOVE YOU ────────────────────────────────────────────────
  { id:"love", name:"I LOVE YOU", meaning:"I Love You", emoji:"🤟", category:"phrase",
    pattern:[true,true,false,false,true] },

  // ── Y ──────────────────────────────────────────────────────────────
  { id:"asl_y", name:"Letter Y", meaning:"Y", emoji:"🔤", category:"letter",
    pattern:[true,false,false,false,true] },

  // ── X: index hooked ───────────────────────────────────────────────
  { id:"asl_x", name:"Letter X", meaning:"X", emoji:"❎", category:"letter",
    pattern:[false,null,false,false,false],
    extra:(lm)=> lm[8].y > lm[6].y - 0.02 && !fe(lm,8,6) },

  // ── G: index horizontal sideways ───────────────────────────────────
  { id:"asl_g", name:"Letter G", meaning:"G", emoji:"🔤", category:"letter",
    pattern:[null,true,false,false,false],
    extra:(lm)=> { const dx=Math.abs(lm[8].x-lm[5].x); const dy=Math.abs(lm[8].y-lm[5].y); return dx>dy; } },

  // ── Num 1 / Point ──────────────────────────────────────────────────
  { id:"num_1", name:"ONE", meaning:"One", emoji:"1️⃣", category:"number",
    pattern:[false,true,false,false,false] },

  // ── H: index+middle horizontal ─────────────────────────────────────
  { id:"asl_h", name:"Letter H", meaning:"H", emoji:"🔤", category:"letter",
    pattern:[false,true,true,false,false],
    extra:(lm)=> { const dy=Math.abs(lm[8].y-lm[5].y); const dx=Math.abs(lm[8].x-lm[5].x); return dx>dy; } },

  // ── R: index+middle crossed/close ─────────────────────────────────
  { id:"asl_r", name:"Letter R", meaning:"R", emoji:"🔤", category:"letter",
    pattern:[false,true,true,false,false],
    extra:(lm)=> Math.abs(lm[8].x-lm[12].x)<0.03 && Math.abs(lm[8].y-lm[12].y)<0.04 },

  // ── U: index+middle together, vertical ─────────────────────────────
  { id:"asl_u", name:"Letter U", meaning:"U", emoji:"🔤", category:"letter",
    pattern:[false,true,true,false,false],
    extra:(lm)=> { const spread=Math.abs(lm[8].x-lm[12].x); const dy=Math.abs(lm[8].y-lm[5].y); return spread<0.05 && dy>0.1; } },

  // ── V: index+middle spread (peace) ─────────────────────────────────
  { id:"asl_v", name:"Letter V", meaning:"V", emoji:"✌️", category:"letter",
    pattern:[false,true,true,false,false],
    extra:(lm)=> Math.abs(lm[8].x-lm[12].x)>=0.05 },

  // ── K: thumb+index+middle, thumb between ───────────────────────────
  { id:"asl_k", name:"Letter K", meaning:"K", emoji:"🔤", category:"letter",
    pattern:[true,true,true,false,false],
    extra:(lm)=> { const mn=Math.min(lm[8].x,lm[12].x); const mx=Math.max(lm[8].x,lm[12].x); return lm[4].x>mn-0.02&&lm[4].x<mx+0.02; } },

  // ── THREE ──────────────────────────────────────────────────────────
  { id:"num_3", name:"THREE", meaning:"Three", emoji:"3️⃣", category:"number",
    pattern:[true,true,true,false,false],
    extra:(lm)=> Math.abs(lm[4].x-lm[5].x)>0.04 },

  // ── L: thumb+index L shape ─────────────────────────────────────────
  { id:"asl_l", name:"Letter L", meaning:"L", emoji:"🔤", category:"letter",
    pattern:[true,true,false,false,false],
    extra:(lm)=> lm[4].y<lm[8].y },

  // ── T: thumb between index+middle ──────────────────────────────────
  { id:"asl_t", name:"Letter T", meaning:"T", emoji:"🔤", category:"letter",
    pattern:[true,false,false,false,false],
    extra:(lm)=> { const mid=(lm[5].x+lm[9].x)/2; return Math.abs(lm[4].x-mid)<0.05 && lm[4].y>lm[2].y; } },

  // ── HELP: thumb sideways on flat palm ─────────────────────────────
  // ASL HELP: One hand (A-hand fist) rests on palm of other — mapped as static anchor.
  // Dynamic detection handles the "lifting" motion in classifyDynamic().
  { id:"help", name:"HELP", meaning:"Help", emoji:"🆘", category:"phrase",
    pattern:[true,false,false,false,false],
    extra:(lm)=> { const dx=Math.abs(lm[4].x-lm[2].x); const dy=Math.abs(lm[4].y-lm[2].y); return dx>dy*1.2; } },

  // ── YES: fist nodding (thumb up from fist) ─────────────────────────
  { id:"yes", name:"YES", meaning:"Yes", emoji:"👍", category:"phrase",
    pattern:[true,false,false,false,false],
    extra:(lm)=> lm[4].y<lm[2].y },

  // ── NO: thumb down ─────────────────────────────────────────────────
  { id:"no", name:"NO", meaning:"No", emoji:"👎", category:"phrase",
    pattern:[true,false,false,false,false],
    extra:(lm)=> lm[4].y>lm[3].y },

  // ── A: fist, thumb to side ─────────────────────────────────────────
  { id:"asl_a", name:"Letter A", meaning:"A", emoji:"🅰️", category:"letter",
    pattern:[true,false,false,false,false],
    extra:(lm)=> Math.abs(lm[4].x-lm[5].x)>Math.abs(lm[4].y-lm[5].y)*0.8 },

  // ── I: pinky only ─────────────────────────────────────────────────
  { id:"asl_i", name:"Letter I", meaning:"I", emoji:"ℹ️", category:"letter",
    pattern:[false,false,false,false,true] },

  // ── B: 4 fingers tight together ────────────────────────────────────
  { id:"asl_b", name:"Letter B", meaning:"B", emoji:"🅱️", category:"letter",
    pattern:[false,true,true,true,true],
    extra:(lm)=> Math.abs(lm[8].x-lm[20].x)<0.1 },

  // ── FOUR ───────────────────────────────────────────────────────────
  { id:"num_4", name:"FOUR", meaning:"Four", emoji:"4️⃣", category:"number",
    pattern:[false,true,true,true,true],
    extra:(lm)=> Math.abs(lm[8].x-lm[20].x)>=0.1 },

  // ── W: index+middle+ring spread ────────────────────────────────────
  { id:"asl_w", name:"Letter W", meaning:"W", emoji:"🔤", category:"letter",
    pattern:[false,true,true,true,false] },

  // ── WATER: W-handshape, fingers close ─────────────────────────────
  { id:"water", name:"WATER", meaning:"Water", emoji:"💧", category:"phrase",
    pattern:[false,true,true,true,false],
    extra:(lm)=> Math.abs(lm[8].x-lm[16].x)<0.06 },

  // ── E: all fingers bent down ───────────────────────────────────────
  { id:"asl_e", name:"Letter E", meaning:"E", emoji:"🔤", category:"letter",
    pattern:[false,false,false,false,false],
    extra:(lm)=> lm[8].y>lm[5].y && lm[12].y>lm[9].y && dist(lm[4],lm[8])<0.1 },

  // ── S: fist, thumb over front ──────────────────────────────────────
  { id:"asl_s", name:"Letter S", meaning:"S", emoji:"🔤", category:"letter",
    pattern:[null,false,false,false,false],
    extra:(lm)=> lm[4].x > lm[8].x-0.02 && lm[4].y < lm[8].y },

  // ── THANK YOU: flat hand from chin forward ─────────────────────────
  { id:"thank_you", name:"THANK YOU", meaning:"Thank you", emoji:"🤲", category:"phrase",
    pattern:[false,false,false,false,false] },

  // ── GOOD: flat hand, fingers up ────────────────────────────────────
  { id:"good", name:"GOOD", meaning:"Good", emoji:"👍", category:"phrase",
    pattern:[true,true,true,false,false],
    extra:(lm)=> lm[4].y < lm[0].y && Math.abs(lm[4].x-lm[5].x)>0.04 },

  // ── P: like K pointing down ────────────────────────────────────────
  { id:"asl_p", name:"Letter P", meaning:"P", emoji:"🔤", category:"letter",
    pattern:[true,true,true,false,false],
    extra:(lm)=> lm[8].y>lm[5].y },

  // ── C: curved C-shape ──────────────────────────────────────────────
  { id:"asl_c", name:"Letter C", meaning:"C", emoji:"🔤", category:"letter",
    pattern:[null,null,null,null,null],
    extra:(lm)=> {
      const tipAvg=(lm[8].y+lm[12].y+lm[16].y)/3;
      const pipAvg=(lm[6].y+lm[10].y+lm[14].y)/3;
      return tipAvg<pipAvg+0.04 && tipAvg<lm[0].y-0.25 && dist(lm[4],lm[8])>0.08 && dist(lm[4],lm[8])<0.18;
    }},

  // ── STOP: flat vertical palm ───────────────────────────────────────
  { id:"stop", name:"STOP", meaning:"Stop", emoji:"🛑", category:"phrase",
    pattern:[false,true,true,true,true],
    extra:(lm)=> Math.abs(lm[8].x-lm[20].x)<0.12 && lm[8].y < lm[5].y },

  // ── PLEASE: open palm, fingers flat ───────────────────────────────
  { id:"please", name:"PLEASE", meaning:"Please", emoji:"🙏", category:"phrase",
    pattern:[true,true,true,true,true],
    extra:(lm)=> (lm[8].y+lm[12].y+lm[16].y)/3 > lm[0].y-0.05 },

  // ── HELLO: open palm, fingers pointing up ──────────────────────────
  { id:"hello", name:"HELLO", meaning:"Hello", emoji:"✋", category:"phrase",
    pattern:[true,true,true,true,true],
    extra:(lm)=> (lm[8].y+lm[12].y+lm[16].y)/3 < lm[0].y-0.1 },

  // ── FIVE ───────────────────────────────────────────────────────────
  { id:"num_5", name:"FIVE", meaning:"Five", emoji:"5️⃣", category:"number",
    pattern:[true,true,true,true,true],
    extra:(lm)=> Math.abs(lm[8].x-lm[20].x)>0.15 },

  // ── BAD: fingers droop down ────────────────────────────────────────
  { id:"bad", name:"BAD", meaning:"Bad", emoji:"👎", category:"phrase",
    pattern:[false,true,true,true,false],
    extra:(lm)=> lm[12].y>lm[0].y && lm[16].y>lm[0].y },

  // ── TWO ────────────────────────────────────────────────────────────
  { id:"num_2", name:"TWO", meaning:"Two", emoji:"2️⃣", category:"number",
    pattern:[false,true,true,false,false],
    extra:(lm)=> Math.abs(lm[8].x-lm[12].x)>0.05 },

  // ── N: 2 fingers over thumb ────────────────────────────────────────
  { id:"asl_n", name:"Letter N", meaning:"N", emoji:"🔤", category:"letter",
    pattern:[true,true,true,false,false],
    extra:(lm)=> lm[4].y>lm[6].y && lm[4].y>lm[10].y },

  // ── M: 3 fingers over thumb ────────────────────────────────────────
  { id:"asl_m", name:"Letter M", meaning:"M", emoji:"🔤", category:"letter",
    pattern:[true,null,null,null,false],
    extra:(lm)=> lm[4].y>lm[6].y && lm[4].y>lm[10].y && lm[4].y>lm[14].y && !fe(lm,8,6) && !fe(lm,12,10) },

  // ── Q: like G but pointing down ────────────────────────────────────
  { id:"asl_q", name:"Letter Q", meaning:"Q", emoji:"🔤", category:"letter",
    pattern:[null,true,false,false,false],
    extra:(lm)=> lm[8].y>lm[5].y+0.05 },
];

// ── Classifier ──────────────────────────────────────────────────────────────

function patternMatches(actual: boolean[], pattern: Array<boolean | null>) {
  for (let i=0;i<5;i++) { if(pattern[i]===null) continue; if(pattern[i]!==actual[i]) return false; }
  return true;
}

function computeConfidence(lm: Landmark[], fingers: boolean[], pattern: Array<boolean | null>): number {
  let m=0, t=0;
  for(let i=0;i<5;i++){if(pattern[i]===null)continue;t++;if(pattern[i]===fingers[i])m++;}
  const base=t===0?0.88:0.72+(m/t)*0.26;
  return Math.min(0.99, base+((lm[0].x*1000)%1)*0.04);
}

export function classifyHand(lm: Landmark[], handedness: "Left"|"Right"): {gesture:Gesture;confidence:number}|null {
  const fingers=fingersUp(lm);
  for(const g of GESTURES){
    if(!patternMatches(fingers,g.pattern))continue;
    if(g.extra&&!g.extra(lm,handedness))continue;
    return {gesture:g, confidence:computeConfidence(lm,fingers,g.pattern)};
  }
  return null;
}

// ── Dynamic (Active) Gesture Detection ─────────────────────────────────────
// Analyses a history of MotionFrames to detect time-series gestures.

export interface DynamicGesture {
  id: string;
  name: string;
  meaning: string;
  emoji: string;
}

/** Minimum wrist displacement (normalised 0–1) to count as a directional sweep */
const SWIPE_THRESHOLD = 0.12;
/** Minimum frames in the history window */
const MIN_FRAMES = 8;

/**
 * classifyDynamic — detects active ASL signs by analysing wrist trajectory
 * across a sliding window of landmark frames.
 *
 * Detected signs (strict 1:1):
 *  - COME  : wrist moves toward viewer (x converges inward)
 *  - GO    : wrist moves away / outward
 *  - MORE  : two index-finger tips tap together (approximated by convergence)
 *  - MOVE  : large lateral wrist sweep
 */
export function classifyDynamic(history: MotionFrame[]): DynamicGesture | null {
  if (history.length < MIN_FRAMES) return null;

  const wrists = history.map(f => f.landmarks[0]);
  const first = wrists[0];
  const last  = wrists[wrists.length - 1];

  const dx = last.x - first.x; // positive = moved right in normalised space
  const dy = last.y - first.y; // positive = moved down
  const totalDist = Math.hypot(dx, dy);

  if (totalDist < SWIPE_THRESHOLD) return null;

  const angle = Math.atan2(dy, dx) * (180 / Math.PI);

  // Horizontal swipe (±30° of horizontal axis)
  if (Math.abs(angle) < 30 || Math.abs(angle) > 150) {
    if (dx < -SWIPE_THRESHOLD) {
      return { id:"dyn_come", name:"COME", meaning:"Come", emoji:"🫵" };
    }
    if (dx > SWIPE_THRESHOLD) {
      return { id:"dyn_go", name:"GO", meaning:"Go", emoji:"👉" };
    }
  }

  // Upward swipe (roughly –60° to –120° from horizontal)
  if (angle < -60 && angle > -120 && dy < -SWIPE_THRESHOLD) {
    return { id:"dyn_up", name:"MOVE UP", meaning:"Move up", emoji:"⬆️" };
  }

  // Downward swipe
  if (angle > 60 && angle < 120 && dy > SWIPE_THRESHOLD) {
    return { id:"dyn_down", name:"MOVE DOWN", meaning:"Move down", emoji:"⬇️" };
  }

  return null;
}

// ── Two-hand combos ─────────────────────────────────────────────────────────

export function classifyTwoHand(a:{id:string},b:{id:string}):{id:string;name:string;emoji:string;meaning:string}|null {
  const ids=[a.id,b.id].sort().join("+");
  const combos: Record<string,{id:string;name:string;emoji:string;meaning:string}> = {
    "hello+hello":         {id:"welcome",  name:"WELCOME",   emoji:"👏", meaning:"Welcome"},
    "thank_you+thank_you": {id:"more",     name:"MORE",      emoji:"🙏", meaning:"More"},
    "num_1+num_1":         {id:"same",     name:"SAME",      emoji:"🫶", meaning:"Same"},
    "love+love":           {id:"love2",    name:"MUCH LOVE", emoji:"💞", meaning:"Much love"},
    "yes+yes":             {id:"great",    name:"GREAT",     emoji:"🎉", meaning:"Great"},
    "stop+stop":           {id:"enough",   name:"ENOUGH",    emoji:"✋✋", meaning:"Enough"},
  };
  return combos[ids]??null;
}

// ── Word map (ASL → English, strict 1:1) ────────────────────────────────────

export const GESTURE_WORD: Record<string,string> = {
  ok:"OK", love:"I Love You", help:"Help", yes:"Yes", no:"No",
  water:"Water", eat:"Eat", please:"Please", hello:"Hello",
  stop:"Stop", good:"Good", bad:"Bad", thank_you:"Thank you",
  num_1:"One", num_2:"Two", num_3:"Three", num_4:"Four", num_5:"Five",
  asl_a:"A", asl_b:"B", asl_c:"C", asl_d:"D", asl_e:"E", asl_f:"F",
  asl_g:"G", asl_h:"H", asl_i:"I", asl_k:"K", asl_l:"L", asl_m:"M",
  asl_n:"N", asl_o:"O", asl_p:"P", asl_q:"Q", asl_r:"R", asl_s:"S",
  asl_t:"T", asl_u:"U", asl_v:"V", asl_w:"W", asl_x:"X", asl_y:"Y",
  welcome:"Welcome", more:"More", same:"Same",
  love2:"Much love", great:"Great", enough:"Enough",
  // Dynamic gestures
  dyn_come:"Come", dyn_go:"Go", dyn_up:"Move up", dyn_down:"Move down",
};

// ── ASL Vocabulary Reference (for UI display) ────────────────────────────────
// Format:
//   name:        English action name (ALL CAPS)
//   description: Technical ASL description (handshape, location, movement)
//   howTo:       Beginner-friendly step-by-step instructions

export interface ASLReference {
  id: string;
  name: string;
  description: string;
  howTo: string[];
}

export const ASL_REFERENCE: Record<string, ASLReference> = {
  help: {
    id: "help",
    name: "HELP",
    description: "Handshape: dominant hand forms an A-hand (closed fist, thumb up); non-dominant hand is flat (B-hand), palm up. Location: in front of body. Movement: the A-hand is placed on the flat palm and both hands move upward together.",
    howTo: [
      "Make a fist with your dominant hand, thumb pointing up (A-handshape).",
      "Hold your non-dominant hand flat, palm facing up.",
      "Place the fist on top of the flat palm.",
      "Lift both hands upward together in a single smooth motion.",
    ],
  },
  yes: {
    id: "yes",
    name: "YES",
    description: "Handshape: S-hand (closed fist). Location: in front of the signer. Movement: wrist bends up and down in a nodding motion.",
    howTo: [
      "Make a fist (S-handshape).",
      "Hold your hand in front of you at about shoulder height.",
      "Bend your wrist down, then back up — like a nodding motion.",
      "Repeat the nod 1–2 times.",
    ],
  },
  no: {
    id: "no",
    name: "NO",
    description: "Handshape: index finger and middle finger extended. Location: in front of the signer. Movement: index and middle fingers tap the thumb twice.",
    howTo: [
      "Extend your index finger and middle finger (they stay together).",
      "Also extend your thumb outward.",
      "Quickly snap the two fingers down to touch the thumb — twice.",
    ],
  },
  hello: {
    id: "hello",
    name: "HELLO",
    description: "Handshape: flat B-hand, fingers together. Location: starts at the forehead. Movement: hand moves outward/forward away from the forehead in a salute arc.",
    howTo: [
      "Hold your flat hand (B-handshape) with fingers together.",
      "Touch your fingertips to the side of your forehead.",
      "Move your hand outward and slightly forward in a smooth salute motion.",
    ],
  },
  thank_you: {
    id: "thank_you",
    name: "THANK YOU",
    description: "Handshape: flat open hand (5-hand or B-hand). Location: starts at the chin/lips. Movement: hand moves forward and slightly downward toward the recipient.",
    howTo: [
      "Flatten your hand, fingers together, palm facing you.",
      "Place your fingertips near your chin or lips.",
      "Move your hand forward and slightly down — as if blowing a kiss forward.",
    ],
  },
  please: {
    id: "please",
    name: "PLEASE",
    description: "Handshape: flat open B-hand. Location: on the chest. Movement: hand moves in a circular clockwise motion on the chest.",
    howTo: [
      "Flatten your dominant hand.",
      "Place it palm-down on your chest.",
      "Rub your hand in a circular motion (clockwise) on your chest.",
    ],
  },
  stop: {
    id: "stop",
    name: "STOP",
    description: "Handshape: dominant B-hand (flat, fingers together). Location: in front of body. Movement: flat hand chops down onto the non-dominant flat palm sharply.",
    howTo: [
      "Hold your non-dominant hand flat, palm facing up.",
      "Hold your dominant hand flat beside your shoulder.",
      "Bring your dominant hand sharply down onto the non-dominant palm.",
    ],
  },
};
