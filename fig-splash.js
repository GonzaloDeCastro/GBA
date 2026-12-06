// Pantalla de presentacion de Fig Projects. Se muestra un instante al abrir el juego (una vez por pestaña); clic o tecla para saltarla.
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
  let done = false;
  function close() {
    if (done) return; done = true;
    removeEventListener("keydown", key, true);
    box.classList.add("out"); setTimeout(() => { box.remove(); css.remove(); }, 800);
  }
  function key(e) { e.stopPropagation(); e.preventDefault(); close(); }
  box.addEventListener("pointerdown", e => { e.preventDefault(); close(); });
  addEventListener("keydown", key, true);
  (document.body ? Promise.resolve() : new Promise(r => addEventListener("DOMContentLoaded", r))).then(() => document.body.appendChild(box));
  img.onerror = () => { box.remove(); done = true; };
  setTimeout(close, 2600);
})();
