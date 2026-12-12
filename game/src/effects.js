// effects.js — feel: floating damage numbers, screen shake, card flight
// ghosts, and tiny synthesized WebAudio blips (no audio files, no network).

let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

/** Short synthesized tone; kind picks pitch/shape (hit, block, heal, coin…). */
export function playTone(kind) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const notes = {
    play: [520, 0.07, "triangle"], hit: [140, 0.12, "sawtooth"], block: [300, 0.09, "square"],
    heal: [660, 0.16, "sine"], coin: [990, 0.09, "triangle"], hurt: [110, 0.16, "sawtooth"],
    win: [784, 0.28, "triangle"], lose: [98, 0.4, "sine"], draw: [440, 0.05, "sine"],
  };
  const [freq, dur, type] = notes[kind] || notes.play;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.7), ctx.currentTime + dur);
  gain.gain.setValueAtTime(0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
}

/** Floating number/text over an element (damage, block, heal, status). */
export function floatText(anchorEl, text, className = "") {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "float-text " + className;
  el.textContent = text;
  el.style.left = rect.left + rect.width / 2 + (Math.random() * 36 - 18) + "px";
  el.style.top = rect.top + rect.height * 0.3 + "px";
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("rise"));
  setTimeout(() => el.remove(), 1150);
}

export function shakeScreen(big = false) {
  const app = document.getElementById("app");
  if (!app) return;
  app.classList.remove("shake", "shake-big");
  void app.offsetWidth;
  app.classList.add(big ? "shake-big" : "shake");
  setTimeout(() => app.classList.remove("shake", "shake-big"), 450);
}

export function flashElement(el, className = "hit-flash") {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
  setTimeout(() => el.classList.remove(className), 420);
}
