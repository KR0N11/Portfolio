"use client";

/*
  Projects, as game cartridges. They stand in a rack; pick one (click, tap,
  Enter, or drag it onto the console) and the cartridge in the console pops
  out and flies back to its slot, the new one flies over and drops in, the
  screen boots, and the recording plays. The manual under the console has the
  facts and the link to the code.

  Everything moves in whole art pixels: positions snap to --c (the page's pixel
  size) and every animation steps instead of easing. With reduced motion the
  cartridge just swaps.

  The URL hash (#slug) keeps or sets the selection. Esc goes back to the road.
*/

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import Cart from "@/components/Cart";
import { CON_H, CON_W, ConsoleBack, ConsoleFront, HOUSING, LIP_Y, SCREEN } from "@/components/Console";
import Sprite, { SPRITES } from "@/components/Sprite";
import { arrived } from "@/components/Veil";
import { sfx } from "@/lib/audio";
import { CART_H, CART_W, cartFor } from "@/lib/carts";
import { works } from "@/lib/content";
import s from "./works.module.css";

/* The deck: the console plus room above it for the cartridge that sticks out. */
/** rows of a seated cartridge that show above the slot's lip: the grips and most of the label */
const VIS = 16;
const TOP = VIS - LIP_Y;
const DECK_H = TOP + CON_H;
/** where an inserted cartridge sits, in deck art pixels */
const SEAT = { x: HOUSING.x + (HOUSING.w - CART_W) / 2, y: TOP + LIP_Y - VIS };
/** how far a cartridge rises to clear the slot */
const CLEAR = CART_H - VIS + 1;

type Screen = "off" | "boot" | "title" | "play";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/** absolute position in deck art pixels, as CSS */
const at = (x: number, y: number, w: number, h: number) => ({
  left: `calc(${x} * var(--c))`,
  top: `calc(${y} * var(--c))`,
  width: `calc(${w} * var(--c))`,
  height: `calc(${h} * var(--c))`,
});

export default function Works() {
  const router = useRouter();
  const [sel, setSel] = useState(0); // the project last picked in the rack
  const [shown, setShown] = useState(0); // the project whose manual is open: it changes as its title card shows
  const [big, setBig] = useState(false); // the recording opened full size
  const [seated, setSeated] = useState<number | null>(null); // the cartridge in the console
  const [out, setOut] = useState<Set<number>>(new Set()); // slots shown empty
  const [screen, setScreen] = useState<Screen>("off");
  const [fly, setFly] = useState<[number | null, number | null]>([null, null]);
  const [reduce, setReduce] = useState(false);

  const deckRef = useRef<HTMLDivElement>(null);
  const seatRef = useRef<HTMLDivElement>(null);
  const flyRefs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const slotRefs = useRef<(HTMLElement | null)[]>([]);
  const rackRef = useRef<HTMLOListElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const busy = useRef(false);
  const pending = useRef<number | null>(null);
  const seatedRef = useRef<number | null>(null);
  const reduceRef = useRef(false);
  const bigRef = useRef(false);
  bigRef.current = big;
  const booted = useRef<Set<number>>(new Set()); // carts that have shown their title card this visit

  const px = () => parseFloat(getComputedStyle(deckRef.current!).getPropertyValue("--cpx")) || 4;
  const snap = (v: number, c: number) => Math.round(v / c) * c;

  /** Move a flyer along an arc from one box to another, in whole pixels. */
  const flight = useCallback(async (el: HTMLElement, a: DOMRect, b: DOMRect, ms: number, steps: number) => {
    const c = px();
    // An arc above the straight line, no higher than two cartridges, and never off the top of the screen.
    const want = Math.min(2 * CART_H * c, Math.max(12 * c, Math.abs(a.left - b.left) * 0.18));
    const lift = Math.max(0, Math.min(want, Math.min(a.top, b.top) - 8));
    const frames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.left + (b.left - a.left) * t;
      // a parabola above the straight line
      const y = a.top + (b.top - a.top) * t - lift * 4 * t * (1 - t);
      frames.push({ transform: `translate(${snap(x, c)}px, ${snap(y, c)}px)`, easing: "steps(1, end)" });
    }
    el.style.visibility = "visible";
    await el.animate(frames, { duration: ms, fill: "forwards" }).finished;
  }, []);

  const seatRect = (dy: number) => {
    const d = deckRef.current!.getBoundingClientRect();
    const c = px();
    return new DOMRect(d.left + SEAT.x * c, d.top + (SEAT.y + dy) * c, CART_W * c, CART_H * c);
  };

  const go = useCallback(
    async (n: number, from?: DOMRect) => {
      setSel(n);
      history.replaceState(null, "", `#${works[n].slug}`);
      if (busy.current) {
        pending.current = n;
        return;
      }
      if (seatedRef.current === n) return;
      busy.current = true;
      const c = px();
      const k = seatedRef.current;

      if (reduceRef.current) {
        seatedRef.current = n;
        setSeated(n);
        setShown(n);
        setOut(new Set([n]));
        setScreen("play");
        busy.current = false;
        return;
      }

      // On narrow screens the rack is below the console: bring the console into view first.
      const d = deckRef.current!.getBoundingClientRect();
      if (d.top < 0 || d.bottom > innerHeight) {
        deckRef.current!.scrollIntoView({ block: "nearest", behavior: "smooth" });
        await wait(380);
      }

      // 1. The old cartridge pops up out of the slot.
      setScreen("off");
      videoRef.current?.pause();
      let back: Promise<void> = Promise.resolve();
      if (k !== null && seatRef.current) {
        sfx("tick");
        await seatRef.current.animate(
          [{ transform: "translateY(0)" }, { transform: `translateY(${-CLEAR * c}px)` }],
          { duration: 160, easing: "steps(4, end)", fill: "forwards" },
        ).finished;
        const a = seatRect(-CLEAR);
        setFly(([, f1]) => [k, f1]);
        seatedRef.current = null;
        setSeated(null);
        await frame();
        // 2a. ...and flies home to its slot.
        const home = slotRefs.current[k]!.getBoundingClientRect();
        back = flight(flyRefs[0].current!, a, home, 300, 10).then(() => {
          setOut((o) => {
            const m = new Set(o);
            m.delete(k);
            return m;
          });
          setFly(([, f1]) => [null, f1]);
          if (flyRefs[0].current) flyRefs[0].current.style.visibility = "hidden";
        });
      }

      // 2b. The new one leaves the rack (or the cursor) and flies over the slot.
      const start = from ?? slotRefs.current[n]!.getBoundingClientRect();
      setOut((o) => new Set(o).add(n));
      setFly(([f0]) => [f0, n]);
      await frame();
      await Promise.all([back, flight(flyRefs[1].current!, start, seatRect(-CLEAR), 320, 10)]);

      // 3. It drops in.
      seatedRef.current = n;
      setSeated(n);
      await frame();
      if (flyRefs[1].current) flyRefs[1].current.style.visibility = "hidden";
      setFly(([f0]) => [f0, null]);
      await seatRef.current!.animate(
        [{ transform: `translateY(${-CLEAR * c}px)` }, { transform: "translateY(0)" }],
        { duration: 140, easing: "steps(4, end)", fill: "forwards" },
      ).finished;
      sfx("clack");

      // 4. The screen boots: the label colour fills in, the title card (first time only), then the clip.
      await wait(100);
      setScreen("boot");
      sfx("boot");
      await wait(260);
      setShown(n);
      if (!booted.current.has(n)) {
        booted.current.add(n);
        setScreen("title");
        await wait(420);
      }
      setScreen("play");

      busy.current = false;
      const p = pending.current;
      pending.current = null;
      if (p !== null && p !== n) go(p);
    },
    [flight],
  );

  // First load: the hashed (or first) project starts in the console and boots.
  useEffect(() => {
    arrived();
    const r = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduce(r);
    reduceRef.current = r;
    const fromHash = () => works.findIndex((w) => `#${w.slug}` === window.location.hash);
    const n = Math.max(0, fromHash());
    setSel(n);
    setShown(n);
    booted.current.add(n);
    seatedRef.current = n;
    setSeated(n);
    setOut(new Set([n]));
    if (r) setScreen("play");
    else {
      (async () => {
        busy.current = true;
        await wait(350);
        setScreen("boot");
        await wait(260);
        setScreen("title");
        await wait(420);
        setScreen("play");
        busy.current = false;
        const p = pending.current;
        pending.current = null;
        if (p !== null) go(p);
      })();
    }
    const onHash = () => {
      const m = fromHash();
      if (m >= 0) go(m);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [go]);

  // When the clip comes on, play it from the start.
  useEffect(() => {
    const v = videoRef.current;
    if (screen === "play" && v && !reduce) {
      v.currentTime = 0;
      v.play().catch(() => {});
    }
  }, [screen, seated, reduce]);

  // Keys: arrows move through the rack (the grid's own columns), Enter inserts, Esc leaves.
  const focusSlot = (n: number) => {
    const b = slotRefs.current[(n + works.length) % works.length];
    b?.focus();
  };
  const cols = () => {
    const els = slotRefs.current.filter(Boolean) as HTMLElement[];
    const top = els[0]?.getBoundingClientRect().top;
    return Math.max(1, els.filter((e) => Math.abs(e.getBoundingClientRect().top - top) < 2).length);
  };
  useEffect(() => {
    const onKeys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (bigRef.current) return setBig(false);
        return router.push("/road/");
      }
      const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols(), ArrowDown: cols() };
      const d = steps[e.key];
      if (!d) return;
      const inRack = rackRef.current?.contains(document.activeElement);
      const cur = inRack ? slotRefs.current.indexOf(document.activeElement as HTMLElement) : sel;
      e.preventDefault();
      sfx("tick");
      focusSlot(inRack ? cur + d : cur);
    };
    window.addEventListener("keydown", onKeys);
    return () => window.removeEventListener("keydown", onKeys);
  }, [router, sel]);

  // Drag a cartridge onto the console (mouse and pen; touch scrolls the page instead).
  const drag = useRef<{ n: number; x: number; y: number; dx: number; dy: number; on: boolean } | null>(null);
  const onDown = (n: number) => (e: React.PointerEvent) => {
    if (e.pointerType === "touch" || busy.current || seatedRef.current === n || e.button !== 0) return;
    const r = slotRefs.current[n]!.getBoundingClientRect();
    drag.current = { n, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, on: false };
  };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        d.on = true;
        setOut((o) => new Set(o).add(d.n));
        setFly(([f0]) => [f0, d.n]);
        document.body.style.cursor = "grabbing";
      }
      const el = flyRefs[1].current;
      if (!el) return;
      const c = px();
      el.getAnimations().forEach((a) => a.cancel());
      el.style.visibility = "visible";
      el.style.transform = `translate(${snap(e.clientX - d.dx, c)}px, ${snap(e.clientY - d.dy, c)}px)`;
    };
    const up = async (e: PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      document.body.style.cursor = "";
      if (!d.on) return; // a plain click: onClick handles it
      const el = flyRefs[1].current!;
      const now = el.getBoundingClientRect();
      const deck = deckRef.current!.getBoundingClientRect();
      const over = e.clientX > deck.left && e.clientX < deck.right && e.clientY > deck.top && e.clientY < deck.bottom;
      if (over) {
        go(d.n, now);
      } else {
        await flight(el, now, slotRefs.current[d.n]!.getBoundingClientRect(), 220, 6);
        el.style.visibility = "hidden";
        setFly(([f0]) => [f0, null]);
        setOut((o) => {
          const m = new Set(o);
          m.delete(d.n);
          return m;
        });
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [go, flight]);

  const w = works[shown];
  const sw = seated !== null ? works[seated] : null;
  const shell = sw ? cartFor(sw.slug).shell : null;

  return (
    <main className={s.page}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/road/">
          <Sprite rows={[...SPRITES.back]} />
          The road
        </Link>
        <span className="sep">/</span>
        <span className="here">Projects</span>
      </nav>

      <div className={s.layout}>
        <aside className={s.side}>
          <h1 className={s.heading}>projects</h1>
          <p className={s.sub}>Pick a cartridge, or drag it onto the console.</p>
          <ol ref={rackRef} className={s.rack} aria-label="Projects">
            {works.map((x, n) => (
              <li key={x.slug}>
                <button
                  type="button"
                  ref={(el) => {
                    slotRefs.current[n] = el;
                  }}
                  className={s.slot}
                  tabIndex={n === sel ? 0 : -1}
                  aria-current={n === sel}
                  data-out={out.has(n)}
                  onPointerDown={onDown(n)}
                  onClick={() => {
                    if (drag.current?.on) return;
                    if (n !== sel) sfx("confirm");
                    go(n);
                  }}
                >
                  <span className={s.recess} aria-hidden="true">
                    <Cart slug={x.slug} className={s.cart} />
                  </span>
                  <span className={s.label}>
                    {x.name.toLowerCase()}
                    <span className="sr-only">, {x.kind}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className={s.keys} aria-hidden="true">
            <span>
              <kbd>&larr;</kbd>
              <kbd>&rarr;</kbd> choose
            </span>
            <span>
              <kbd>Enter</kbd> insert
            </span>
            <span>
              <kbd>Esc</kbd> back
            </span>
          </div>
        </aside>

        <section className={s.detail}>
          <div className={s.head} data-swapping={screen === "off" || screen === "boot"}>
            <div className={s.nameRow}>
              <h2 className={s.name} aria-live="polite">
                {w.name}
              </h2>
              <a className={s.code} href={w.repo} target="_blank" rel="noreferrer">
                View code
                <Sprite rows={[...SPRITES.out]} />
              </a>
            </div>
            <div className={s.kind}>{w.kind}</div>
          </div>
          <div
            ref={deckRef}
            className={s.deck}
            style={{ aspectRatio: `${CON_W} / ${DECK_H}` }}
          >
            <ConsoleBack className={s.layer} style={{ top: `calc(${TOP} * var(--c))` }} />
            <div className={s.seat} style={at(SEAT.x, SEAT.y, CART_W, CART_H)}>
              <div ref={seatRef} className={s.seatInner}>
                {sw && <Cart slug={sw.slug} className={s.cart} />}
              </div>
            </div>
            <div className={s.layerFront} style={{ top: `calc(${TOP} * var(--c))` }}>
              <ConsoleFront on={screen === "play"} className={s.layerFill} />
            </div>
            <div
              className={s.screen}
              style={at(SCREEN.x, TOP + SCREEN.y, SCREEN.w, SCREEN.h)}
              data-state={screen}
              data-bright={!!sw?.bright}
              data-fit={sw?.slug === "sisyphus" ? "contain" : "cover"}
            >
              {screen === "play" && sw?.hasVideo && (
                <button type="button" className={s.enlarge} onClick={() => setBig(true)}>
                  <span className="sr-only">Open the {sw.name} recording full size</span>
                </button>
              )}
              {screen === "off" && (
                <p className={s.noCart} aria-hidden="true">
                  no cartridge
                </p>
              )}
              {sw && screen === "play" && (
                sw.hasVideo ? (
                  <video
                    ref={videoRef}
                    key={sw.slug}
                    className={s.media}
                    src={`/clips/${sw.slug}/demo.mp4`}
                    poster={`/clips/${sw.slug}/poster.webp`}
                    controls={reduce}
                    muted
                    loop
                    playsInline
                    preload="metadata"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className={s.media} src={`/clips/${sw.slug}/poster.webp`} alt={`${sw.name} screenshot`} />
                )
              )}
              {sw && shell && (screen === "boot" || screen === "title") && (
                <div className={s.boot} style={{ ["--shell" as string]: shell.B, ["--shell-s" as string]: shell.S }}>
                  {screen === "title" && (
                    <div className={s.bootTitle}>
                      <Cart slug={sw.slug} className={s.bootCart} />
                      <span>{sw.name}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
            {/* the cartridges in flight, fixed to the viewport */}
            {fly.map((f, i) => (
              <div key={i} ref={flyRefs[i]} className={s.flyer} aria-hidden="true">
                {f !== null && <Cart slug={works[f].slug} className={s.cart} />}
              </div>
            ))}
          </div>
          {sw && (
            <div className={s.caption} data-hidden={screen !== "play"}>
              {sw.recording}
              {sw.hasVideo && <span className={s.zoomHint}> · </span>}
            </div>
          )}

          <article className={s.manual}>
            <p className={s.lede}>{w.what[0]}</p>
            <div className={s.info}>
              <ul className={s.what}>
                {w.what.slice(1).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <p className={s.stack}>
                <span>Built with</span>
                {w.stack.map((t, i) => (
                  <Fragment key={t}>
                    <span className={s.stackItem}>
                      {t}
                      {i < w.stack.length - 1 ? "\u00a0·" : ""}
                    </span>{" "}
                  </Fragment>
                ))}
              </p>
              {w.note && (
                <p className={s.note}>
                  <span>About the recording</span>
                  {w.note.split("`").map((part, n) => (n % 2 ? <code key={n}>{part}</code> : part))}
                </p>
              )}
            </div>
          </article>
        </section>
      </div>
      {big && sw && (
        <div className={s.big} role="dialog" aria-label={`${sw.name} recording`} onClick={() => setBig(false)}>
          <BigVideo src={`/clips/${sw.slug}/demo.mp4`} />
          <p className={s.bigHint}>
            {sw.recording} <span>· esc or click outside to close</span>
          </p>
        </div>
      )}
      <div className="horizon" aria-hidden="true" />
    </main>
  );
}

/* The recording at full size, with the page's own pixel controls (no browser
   bar): click or Space to pause, drag or click the bar to seek. */
function BigVideo({ src }: { src: string }) {
  const v = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = v.current;
      if (el && el.duration) setT(el.currentTime / el.duration);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const toggle = () => {
    const el = v.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };
  const seek = (e: React.PointerEvent) => {
    const el = v.current;
    const r = bar.current!.getBoundingClientRect();
    if (el?.duration) el.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * el.duration;
  };
  return (
    <div className={s.bigWrap} onClick={(e) => e.stopPropagation()}>
      <video
        ref={v}
        className={s.bigVideo}
        src={src}
        autoPlay
        muted
        loop
        playsInline
        onClick={toggle}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
      />
      <div className={s.bigBar}>
        <button type="button" className={s.bigPlay} onClick={toggle} aria-label={paused ? "Play" : "Pause"}>
          <Sprite rows={paused ? [...SPRITES.play] : ["XX.XX", "XX.XX", "XX.XX", "XX.XX", "XX.XX"]} />
        </button>
        <div
          ref={bar}
          className={s.bigTrack}
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(t * 100)}
          tabIndex={0}
          onPointerDown={(e) => {
            seek(e);
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => e.buttons && seek(e)}
        >
          <div className={s.bigFill} style={{ width: `${Math.round(t * 400) / 4}%` }} />
        </div>
      </div>
    </div>
  );
}
