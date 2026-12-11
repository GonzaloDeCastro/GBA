// Pantalla de presentacion de Fig Projects. Se muestra un instante al abrir el juego (una vez por pestaña); clic o tecla para saltarla. Suena un jingle corto (sintetizado con WebAudio, sin archivos).
// Necesita fig-logo.png al lado de este archivo.
(function () {
  "use strict";
  try { if (sessionStorage.getItem("fig_splash") === "1") return; sessionStorage.setItem("fig_splash", "1"); } catch (e) {}
  const me = document.currentScript, base = me ? me.src.replace(/[^\/]*$/, "") : "";
  const css = document.createElement("style");
  css.textContent = "#figSplash{position:fixed;inset:0;z-index:2147483000;background:#000;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:1;transition:opacity .7s ease}" +
    "#figSplash.out{opacity:0;pointer-events:none}" +
    "#figSplash img{width:min(78vw,640px);height:auto;opacity:0;transform:scale(.94);animation:figIn 1.1s .15s ease-out forwards;user-select:none;-webkit-user-drag:none}" +
    "@keyframes figIn{to{opacity:1;transform:scale(1)}}";
  document.head.appendChild(css);
  const box = document.createElement("div"); box.id = "figSplash";
  const img = new Image(); img.src = base + "fig-logo.png"; img.alt = "Fig Projects"; box.appendChild(img);
  // Jingle breve: barrido suave + arpegio ascendente (Do-Mi-Sol-Do) con brillo final. ~1.4 s.
  let actx = null;
  function jingle() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      actx = new AC(); if (actx.state === "suspended") actx.resume().catch(() => {});
      const t0 = actx.currentTime + 0.12, out = actx.createGain();
      out.gain.value = 0.35; out.connect(actx.destination);
      function tone(f, t, dur, type, vol) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
      }
      const sw = actx.createOscillator(), sg = actx.createGain();
      sw.type = "sine"; sw.frequency.setValueAtTime(180, t0); sw.frequency.exponentialRampToValueAtTime(900, t0 + 0.45);
      sg.gain.setValueAtTime(0.0001, t0); sg.gain.exponentialRampToValueAtTime(0.25, t0 + 0.2); sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      sw.connect(sg); sg.connect(out); sw.start(t0); sw.stop(t0 + 0.55);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(f, t0 + 0.25 + i * 0.1, 0.5, "triangle", 0.3); });
      tone(1046.5, t0 + 0.65, 0.7, "sine", 0.25); tone(2093, t0 + 0.65, 0.5, "sine", 0.08);
    } catch (e) {}
  }
  jingle();
  let done = false;
  function close() {
    if (done) return; done = true;
    removeEventListener("keydown", key, true);
    box.classList.add("out"); if (actx) { const c = actx; setTimeout(() => { try { c.close(); } catch (e) {} }, 1500); } setTimeout(() => { box.remove(); css.remove(); }, 800);
  }
  function key(e) { e.stopPropagation(); e.preventDefault(); close(); }
  box.addEventListener("pointerdown", e => { e.preventDefault(); close(); });
  addEventListener("keydown", key, true);
  (document.body ? Promise.resolve() : new Promise(r => addEventListener("DOMContentLoaded", r))).then(() => document.body.appendChild(box));
  img.onerror = () => { box.remove(); done = true; };
  setTimeout(close, 2600);
})();
