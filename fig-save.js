// Guardar / cargar progreso de un juego de Fig Projects en un archivo (.json), para pasarlo de un navegador o equipo a otro.
// Un solo archivo, sin dependencias: se suma al juego con <script src="fig-save.js" data-juego="nombre" data-prefijos="pref1,pref2"></script>
// data-juego: nombre del archivo y marca del guardado. data-prefijos: claves de localStorage que son progreso (lista separada por comas).
// Se pone en el mismo borde que la pestaña de donar (fig-donar.js), debajo de ella.
(function () {
  "use strict";
  const me = document.currentScript, o = (me || {}).dataset || {};
  const juego = o.juego || "juego", pref = (o.prefijos || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!pref.length) return;
  const mio = k => pref.some(p => k.indexOf(p) === 0);
  const don = document.querySelector('script[src*="fig-donar"]'), dd = (don && don.dataset) || {};
  const lado = (don ? dd.lado === "der" : o.lado === "der") ? "right" : "left";
  const fondo = dd.fondo || o.fondo || "#2a1e15", borde = dd.borde || o.borde || "#e8c872", texto = dd.texto || o.texto || "#ffe9a8";
  const css = document.createElement("style");
  css.textContent =
    "#figSv{position:fixed;" + lado + ":0;top:" + (don ? "min(calc(50% + 135px),calc(100% - 60px))" : "50%") + ";z-index:1000;width:30px;margin:0;padding:8px 0;background:" + fondo + ";color:" + texto + ";border:2px solid " + borde + ";border-" + lado + ":0;border-radius:" + (lado === "left" ? "0 8px 8px 0" : "8px 0 0 8px") + ";font:18px/26px Georgia,serif;cursor:pointer;box-shadow:2px 2px 10px rgba(0,0,0,.5)}" +
    "#figSv:hover,#figSv:focus-visible{filter:brightness(1.35)}" +
    "#figSvBox{position:fixed;inset:0;z-index:1001;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.75);font-family:Georgia,serif}" +
    "#figSvBox[hidden]{display:none}" +
    "#figSvBox .c{width:320px;max-width:100%;max-height:100%;overflow:auto;box-sizing:border-box;padding:20px;text-align:center;background:" + fondo + ";color:#f1e6c8;border:4px solid " + borde + "}" +
    "#figSvBox h2{margin:0 0 8px;padding:0;border:0;font-size:20px;letter-spacing:0;color:" + borde + "}" +
    "#figSvBox p{margin:0 0 12px;font-size:14px;line-height:1.45;text-align:center}" +
    "#figSvBox .m{min-height:1.4em;font-size:13px;color:#ffe9a8}" +
    "#figSvBox button{display:block;box-sizing:border-box;width:100%;margin:6px 0 0;padding:9px;border-radius:4px;font:bold 15px Georgia,serif;cursor:pointer;background:" + borde + ";color:#1a1208;border:2px solid " + borde + "}" +
    "#figSvBox button.x{background:transparent;color:#d8caa0;border:1px solid #8a6a3a;font-weight:normal;font-size:13px}";
  document.head.appendChild(css);

  const tab = document.createElement("button"); tab.id = "figSv"; tab.type = "button"; tab.textContent = "💾"; tab.title = "Guardar o cargar progreso"; tab.setAttribute("aria-label", "Guardar o cargar progreso");
  const box = document.createElement("div"); box.id = "figSvBox"; box.hidden = true;
  box.innerHTML = '<div class="c" role="dialog" aria-label="Progreso"><h2>Tu progreso</h2><p>Descargá un archivo con tu avance y cargalo más tarde, en este u otro dispositivo.</p>' +
    '<button type="button" data-a="bajar">⬇ Descargar progreso</button><button type="button" data-a="subir">⬆ Cargar progreso</button><p class="m" aria-live="polite"></p>' +
    '<button type="button" class="x" data-a="cerrar">Seguir jugando</button><input type="file" accept=".json,application/json" hidden></div>';
  const msg = box.querySelector(".m"), file = box.querySelector("input");
  const say = t => { msg.textContent = t; };

  function tecla(e) { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); cerrar(); } }
  function abrir() { say(""); box.hidden = false; addEventListener("keydown", tecla, true); }
  function cerrar() { box.hidden = true; removeEventListener("keydown", tecla, true); tab.blur(); }

  function bajar() {
    const claves = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (mio(k)) claves[k] = localStorage.getItem(k); } } catch (e) { say("No se pudo leer el progreso."); return; }
    if (!Object.keys(claves).length) { say("Todavía no hay progreso para guardar."); return; }
    const d = new Date(), p = n => String(n).padStart(2, "0");
    const nombre = juego + "-progreso-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + ".json";
    const blob = new Blob([JSON.stringify({ fig: 1, juego: juego, fecha: d.toISOString(), claves: claves })], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    say("Listo: se descargó " + nombre);
  }

  // Los juegos que guardan al cerrar la pestaña pisarían lo cargado: se frena ese guardado hasta recargar.
  let cargado = null;
  function frenar(e) { if (cargado) { e.stopImmediatePropagation(); try { for (const k in cargado) localStorage.setItem(k, cargado[k]); } catch (x) {} } }
  ["beforeunload", "pagehide", "visibilitychange", "blur"].forEach(n => addEventListener(n, frenar, true));
  document.addEventListener("visibilitychange", frenar, true);

  function subir(f) {
    if (!f) return;
    const r = new FileReader();
    r.onerror = () => say("No se pudo leer el archivo.");
    r.onload = () => {
      let d; try { d = JSON.parse(r.result); } catch (e) { say("El archivo no es válido."); return; }
      if (!d || d.fig !== 1 || !d.claves || typeof d.claves !== "object") { say("Ese archivo no es un progreso de Fig."); return; }
      if (d.juego !== juego) { say("Ese progreso es de otro juego" + (d.juego ? " (" + d.juego + ")" : "") + "."); return; }
      const nuevo = {}; Object.keys(d.claves).forEach(k => { if (mio(k) && typeof d.claves[k] === "string") nuevo[k] = d.claves[k]; });
      if (!Object.keys(nuevo).length) { say("El archivo no tiene progreso."); return; }
      try {
        cargado = nuevo;
        const viejos = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (mio(k)) viejos.push(k); }
        viejos.forEach(k => localStorage.removeItem(k));
        for (const k in nuevo) localStorage.setItem(k, nuevo[k]);
      } catch (e) { cargado = null; say("No se pudo guardar el progreso en este navegador."); return; }
      say("Progreso cargado. Reiniciando…"); setTimeout(() => location.reload(), 400);
    };
    r.readAsText(f);
  }

  tab.addEventListener("click", abrir);
  file.addEventListener("change", () => { subir(file.files[0]); file.value = ""; });
  box.addEventListener("click", e => {
    if (e.target === box) return cerrar();
    const a = e.target.getAttribute && e.target.getAttribute("data-a");
    if (a === "cerrar") cerrar(); else if (a === "bajar") bajar(); else if (a === "subir") file.click();
  });
  box.addEventListener("contextmenu", e => e.stopPropagation());
  (document.body ? Promise.resolve() : new Promise(r => addEventListener("DOMContentLoaded", r))).then(() => document.body.append(tab, box));
})();
