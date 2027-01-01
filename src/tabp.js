// tabp.js - restored from the live 1.14.37 build
import { touch, canvas } from './main.js'; import { mp, getName, rename } from './mp.js'; import { dist } from './fmt.js';
let ww = (e) => String(e ?? "").replace(/[&<>"]/g, (t) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[t]);
let LA = null;
let Df = null;
let Fke = null;
let Dke = null;
let Wue = null;
let N0 = null;
let Lue = null;
let J3 = null;
let hm = false;
let Vke = 0;
let isOpen = () => hm;
let isTyping = () => !!N0 && document.activeElement === N0;
function blurName(e = true) {
  if (N0 && (N0.blur(), e && !touch)) try {
    canvas?.requestPointerLock?.()?.catch?.(() => {
    });
  } catch {
  }
}
function focusName() {
  !Df || !N0 || (hm || toggle(true), document.exitPointerLock?.(), N0.value = mp.me?.name || getName() || "You", setTimeout(() => {
    N0.focus(), N0.select();
  }, 0));
}
function Hke() {
  if (!N0) return;
  let e = rename(N0.value);
  e ? (N0.value = e, J3 && (J3.textContent = `SAVED AS "${e}"`, J3.style.color = "#56f09a"), refresh(), blurName(true)) : J3 && (J3.textContent = "ENTER 1\u201316 LETTERS/NUMBERS", J3.style.color = "#ff7060");
}
function toggle(e) {
  if (!Df) return false;
  let t = e !== void 0 ? !!e : !hm;
  return t === hm || (hm = t, Df.classList.toggle("off", !hm), hm ? (refresh(), N0 && !isTyping() && (N0.value = mp.me?.name || getName() || ""), J3 && (J3.textContent = "")) : isTyping() && blurName(false)), hm;
}
function refresh() {
  if (!Df || !LA || !hm) return;
  let e = LA.me?.(), t = (LA.pilots?.() || []).slice().sort((l, c) => (c.pts || 0) - (l.pts || 0)), n = LA.play?.() || { pts: 0, isMuted: () => false }, o = 1 + t.length, i = !!LA.online?.();
  Dke.textContent = `${o} PILOT${o === 1 ? "" : "S"}`, Wue.textContent = i ? "ONLINE \xB7 LIVE" : "SOLO / CONNECTING", Wue.className = i ? "tp-on" : "tp-off";
  let s = e?.name || mp.me?.name || getName() || "You", a = e?.where || (e?.body?.name ? `at ${e.body.name}` : "flying"), r = [`<div class="tp-row me"><i style="background:${ww(e?.c || "#f26822")}"></i><b>${ww(s)} <em>YOU</em></b><span>${ww(a)}</span><u>${n.pts || 0} pts</u></div>`, ...t.map((l) => {
    let c = l.d < 1e30 ? ` \xB7 ${dist(l.d)}` : "", u = n.isMuted?.(l.name);
    return `<div class="tp-row"><i style="background:${ww(l.c || "#6fd3ff")}"></i><b>${ww(l.name)}</b><span>${ww(l.where || "")}${ww(c)}</span><u>${l.pts || 0} pts</u><button class="tp-m" data-tpfollow="${+l.id}">FOLLOW</button><button class="tp-m${u ? " on" : ""}" data-tpmute="${ww(l.name)}">${u ? "UNMUTE" : "MUTE"}</button></div>`;
  })];
  t.length || r.push(`<div class="tp-empty">${i ? "No other pilots online right now \u2014 share the link to fly together!" : "Playing solo (multiplayer reconnects automatically)."}</div>`), Fke.innerHTML = r.join("");
}
function update(e) {
  hm && (Vke -= e) <= 0 && (Vke = 0.5, refresh());
}
function init(e) {
  if (LA = e, Df || typeof document > "u") return;
  let t = document.createElement("style");
  t.id = "tab-players-css", t.textContent = `
#tab-players{position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:9;width:min(520px,92vw);pointer-events:none;background:rgba(5,12,22,.84);border:1px solid rgba(52,214,244,.42);border-radius:9px;padding:10px 13px 11px;font:600 11px/1.35 "JetBrains Mono",monospace;color:#d6eaf8;backdrop-filter:blur(6px);box-shadow:0 16px 44px rgba(0,0,0,.68)}
#tab-players.off{display:none!important}
#tab-players .tp-head{display:flex;align-items:center;gap:10px;padding-bottom:7px;margin-bottom:7px;border-bottom:1px solid rgba(52,214,244,.2)}
#tab-players .tp-head b{font-size:12px;letter-spacing:.16em;color:#fff}
#tab-players .tp-on{font-size:9.5px;color:#56f09a;letter-spacing:.1em}
#tab-players .tp-off{font-size:9.5px;color:#ffce54;letter-spacing:.1em}
#tab-players .tp-hint{margin-left:auto;font-size:9px;color:#7fa3ba;letter-spacing:.08em}
#tab-players .tp-list{max-height:42dvh;overflow-y:auto;display:flex;flex-direction:column;gap:4px}
#tab-players .tp-row{display:grid;grid-template-columns:10px minmax(90px,1.2fr) minmax(90px,1.4fr) auto auto auto;align-items:center;gap:8px;padding:5px 8px;border-radius:5px;background:rgba(10,25,41,.68);border:1px solid rgba(31,74,107,.45)}
#tab-players .tp-row.me{background:rgba(20,48,74,.82);border-color:rgba(52,214,244,.55)}
#tab-players .tp-row i{display:block;width:8px;height:8px;border-radius:50%}
#tab-players .tp-row b{color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tab-players .tp-row b em{font-style:normal;font-size:8.5px;color:#56f09a;margin-left:5px;border:1px solid rgba(86,240,154,.45);border-radius:3px;padding:0 4px}
#tab-players .tp-row span{color:#9dbdd0;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tab-players .tp-row u{text-decoration:none;color:#ffce54;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}
#tab-players .tp-m{pointer-events:auto;border:1px solid #28597f;border-radius:3px;padding:2px 6px;font:inherit;font-size:9px;color:#cfe4f1;background:#091826;cursor:pointer}
#tab-players .tp-m.on{border-color:#f26822;color:#ff9a63}
#tab-players .tp-empty{padding:8px 6px;text-align:center;color:#7fa3ba;font-size:10px}
#tab-players .tp-foot{pointer-events:auto;display:flex;align-items:center;gap:6px;margin-top:8px;padding-top:8px;border-top:1px solid rgba(52,214,244,.2)}
#tab-players .tp-foot label{font-size:9.5px;color:#8ae6ff;letter-spacing:.1em;white-space:nowrap}
#tab-players .tp-foot input{flex:1;min-width:0;background:rgba(3,9,18,.92);border:1px solid #28597f;border-radius:4px;padding:5px 8px;color:#fff;font:inherit;font-size:11px;user-select:text;-webkit-user-select:text}
#tab-players .tp-foot input:focus{outline:none;border-color:#34d6f4}
#tab-players .tp-foot button{background:#34d6f4;color:#03101a;font:800 10px "JetBrains Mono",monospace;letter-spacing:.1em;padding:5px 11px;border-radius:4px;cursor:pointer;white-space:nowrap}
#tab-players .tp-foot button:hover{background:#7be9ff}
#tab-players .tp-msg{font-size:9.5px;margin-top:4px;min-height:13px;letter-spacing:.08em}
`, document.head.append(t), Df = Object.assign(document.createElement("div"), { id: "tab-players", className: "off" }), Df.innerHTML = '<div class="tp-head"><b id="tp-count">1 PILOT</b><span id="tp-status" class="tp-off">SOLO</span><span class="tp-hint">TAB MAP \xB7 F3 RENAME \xB7 KEEP PLAYING</span></div><div class="tp-list"></div><div class="tp-foot"><label for="tp-name">YOUR NAME</label><input id="tp-name" maxlength="16" autocomplete="off" placeholder="Pilot name"><button id="tp-save" type="button">SAVE</button></div><div class="tp-msg"></div>', document.body.append(Df), Dke = Df.querySelector("#tp-count"), Wue = Df.querySelector("#tp-status"), Fke = Df.querySelector(".tp-list"), N0 = Df.querySelector("#tp-name"), Lue = Df.querySelector("#tp-save"), J3 = Df.querySelector(".tp-msg"), Df.addEventListener("click", (n) => {
    let fo = n.target.closest("[data-tpfollow]");
    if (fo) return n.stopPropagation(), toggle(false), LA.follow?.(+fo.dataset.tpfollow);
    let o = n.target.closest("[data-tpmute]");
    o && (n.stopPropagation(), LA.mute?.(o.dataset.tpmute), refresh());
  }), N0.addEventListener("pointerdown", (n) => n.stopPropagation()), N0.addEventListener("keydown", (n) => {
    n.stopPropagation(), n.key === "Enter" ? (n.preventDefault(), Hke()) : n.key === "Escape" && (n.preventDefault(), blurName(true));
  }), Lue.addEventListener("pointerdown", (n) => n.stopPropagation()), Lue.addEventListener("click", (n) => {
    n.stopPropagation(), Hke();
  });
}
export { isTyping, blurName, toggle, isOpen, focusName, update, init, refresh };
