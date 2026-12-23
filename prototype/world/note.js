/* The hidden note. A bit of paper shows under the machine's change slot. Pull it and a slip comes out; write on it, and it goes back in with your words kept.
   There is no server: the words stay in this browser, and the slip says so. To reach Ping it opens the visitor's own mail app. */
const LIMIT = 140, KEY = "note";
function noteStage({ small, pad, person, reduce, free, busy }) {   // free() = may it open now, busy(on) = tell the page
  const $ = (s) => pad.querySelector(s), text = $("textarea"), mail = $("#mail"), left = $("#left"); let kept = "", open = false;
  try { kept = (localStorage[KEY] || "").slice(0, LIMIT); } catch { left.textContent = "Can't be saved in this browser. It is gone when you leave."; }
  const show = () => { small.classList.toggle("written", !!kept); small.setAttribute("aria-label", kept ? "Your note is in the change slot: " + kept + ". Press to read it" : "Change slot, with a bit of paper in it"); };
  const link = () => { mail.href = `mailto:${person.email}?subject=${encodeURIComponent("A note from your vending machine")}&body=${encodeURIComponent(text.value)}`; mail.classList.toggle("off", !text.value.trim()); };
  // it slides down out of the slot, and only then comes up to you; back in the same way
  const fly = (out) => { const a = small.getBoundingClientRect(), b = pad.getBoundingClientRect(), s = a.width * .4 / b.width, x = a.left + a.width * .515 - b.left - b.width / 2, y = a.top + a.height * .6 - b.top, E = [5, 15, 25, 35, 45, 55, 65, 75, 85, 95].reverse().map((q) => `${q}% 100%`).join(","), cut = (k) => `polygon(0 ${k}%,100% ${k}%,100% 100%,${E},0 100%)`, h = b.height * s, at = (dy, z) => `translate(${x}px,${y + dy}px) scale(${z})`;
    const F = [{ transform: at(-h, s), clipPath: cut(100) }, { transform: at(0, s), clipPath: cut(0), offset: .42, easing: "cubic-bezier(.4,0,.2,1)" }, { transform: "translate(0,0) scale(1)", clipPath: cut(0) }]; pad.style.transformOrigin = "50% 0";
    return pad.animate(F, { duration: reduce ? 1 : out ? 820 : 640, direction: out ? "normal" : "reverse", easing: "linear" }).finished; };
  const seat = () => { const v = window.visualViewport; pad.style.top = (v ? v.offsetTop + v.height / 2 : innerHeight / 2) + "px"; };   // stays clear of a phone's keyboard
  async function pick() { if (open || !free()) return; open = true; busy(true); text.value = kept; link(); seat(); pad.hidden = false; small.classList.add("gone"); await fly(true); text.focus({ preventScroll: true }); }
  async function stick() { if (!open || pad.hidden) return; open = false; text.blur(); kept = text.value.trim().slice(0, LIMIT); try { kept ? (localStorage[KEY] = kept) : localStorage.removeItem(KEY); } catch {} show(); await fly(false); pad.hidden = true; small.classList.remove("gone"); busy(false); small.focus({ preventScroll: true }); }
  small.onclick = pick; $("#stick").onclick = stick; text.oninput = () => { link(); try { localStorage[KEY] = text.value.slice(0, LIMIT); } catch {} }; window.visualViewport?.addEventListener("resize", () => open && seat());
  pad.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") stick(); }); addEventListener("pointerdown", (e) => { if (open && !pad.contains(e.target)) stick(); });
  show(); return { nudge: () => { if (!reduce) small.querySelector("i").animate([{ translate: "0 0" }, { translate: "0 9px", offset: .3 }, { translate: "0 9px", offset: .6 }, { translate: "0 0" }], { duration: 1500, easing: "ease-in-out" }); } };   // the machine settles and the paper slips a little
}
exports.noteStage = noteStage;
