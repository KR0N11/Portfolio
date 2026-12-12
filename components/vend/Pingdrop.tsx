"use client";

/*
  The page around the machine. The 3D scene is one way in; the printed menu
  on the left is the other (keyboard, screen readers, no WebGL). Both call
  open(slug). Whatever is open is in the URL as #/p/<slug>, so a link can
  hand someone a can directly.
*/

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { setSound, soundOn, soundTime, subscribeSound } from "@/components/vend/sound";
import { ITEMS, itemBySlug, type Item } from "@/components/vend/items";
import { person, profile, works } from "@/lib/content";
import s from "./pingdrop.module.css";

type Props = { gallery: Record<string, string[]>; portrait: string | null };
type Dir = import("@/components/vend/director").Director;

const GROUPS: { key: Item["group"]; name: string }[] = [
  { key: "project", name: "Projects" },
  { key: "work", name: "Work" },
  { key: "school", name: "School" },
  { key: "pastime", name: "Off the clock" },
];

const slugFromHash = () => {
  const m = /^#\/p\/([\w-]+)/.exec(location.hash);
  return m ? m[1] : null;
};

export default function Pingdrop({ gallery, portrait }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dir = useRef<Dir | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [phase, setPhase] = useState<string>("loading");
  const [tip, setTip] = useState<{ slug: string; x: number; y: number } | null>(null);
  const [noGL, setNoGL] = useState(false);
  const [menu, setMenu] = useState(false);
  const [time, setTime] = useState("day");
  const sound = useSyncExternalStore(subscribeSound, soundOn, () => false);

  /* open by URL, by menu, or by the scene: one path */
  const request = useCallback((slug: string) => {
    if (dir.current && !noGL) dir.current.request(slug);
    else setOpen(slug);
    if (location.hash !== `#/p/${slug}`) history.pushState(null, "", `#/p/${slug}`);
    setMenu(false);
  }, [noGL]);

  const close = useCallback(() => {
    if (dir.current && !noGL) dir.current.close();
    setOpen(null);
    if (location.hash) history.pushState(null, "", location.pathname);
  }, [noGL]);

  useEffect(() => {
    let disposed = false;
    let dispose = () => {};
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phone = Math.min(innerWidth, innerHeight) < 700;
    const gl = (() => {
      try {
        return !!document.createElement("canvas").getContext("webgl2");
      } catch {
        return false;
      }
    })();
    if (!gl) {
      setNoGL(true);
      setPhase("front");
      const h = slugFromHash();
      if (h) setOpen(h);
      return;
    }
    (async () => {
      const [{ createEngine }, { createDirector }] = await Promise.all([import("@/components/vend/engine"), import("@/components/vend/director")]);
      if (disposed || !canvas.current) return;
      const e = await createEngine(canvas.current);
      soundTime(e.light.name);
      setTime(e.light.name);
      if (disposed) return e.dispose();
      dispose = e.dispose;
      const deep = slugFromHash();
      const d = createDirector(e, { skipOpener: !!deep || sessionStorage.getItem("pd-seen") === "1", reduced, phone });
      d.onState = (st, slug) => {
        setPhase(st);
        if (st === "reading") setOpen(slug);
        if (st === "closing" || st === "front") setOpen(null);
      };
      dir.current = d;
      setPhase(d.state());
      if (deep) d.request(deep);
      (window as unknown as { __vend: unknown }).__vend = e;
      (window as unknown as { __dir: unknown }).__dir = d;
    })().catch((err) => {
      console.error("pingdrop: no scene", err);
      setNoGL(true);
      setPhase("front");
    });
    return () => {
      disposed = true;
      dispose();
    };
  }, []);

  /* back and forward move between cans */
  useEffect(() => {
    const on = () => {
      const h = slugFromHash();
      if (h && h !== open) request(h);
      if (!h && open) {
        dir.current?.close();
        setOpen(null);
      }
    };
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, [open, request]);

  useEffect(() => {
    const key = (ev: KeyboardEvent) => {
      dir.current?.skip();
      if (ev.key === "Escape" && open) close();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [open, close]);

  /* the scene: hover, look-around, click */
  const ndc = (ev: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1] as const;
  };
  const onMove = (ev: React.PointerEvent) => {
    const d = dir.current;
    if (!d) return;
    const [x, y] = ndc(ev);
    d.look(x, y);
    if (ev.pointerType !== "mouse" || d.state() !== "front") {
      setTip(null);
      d.hover(null);
      return;
    }
    const hit = (window as unknown as { __vend: { pick: (x: number, y: number) => string | null } }).__vend.pick(x, y);
    d.hover(hit);
    setTip(hit ? { slug: hit, x: ev.clientX, y: ev.clientY } : null);
  };
  const onDown = (ev: React.PointerEvent) => {
    const d = dir.current;
    if (!d) return;
    if (d.state() === "opener") return d.skip();
    if (d.state() === "dispense") return d.request(open ?? "");
    const [x, y] = ndc(ev);
    const hit = (window as unknown as { __vend: { pick: (x: number, y: number) => string | null } }).__vend.pick(x, y);
    if (hit) request(hit);
    else if (open) close();
  };

  const tipItem = tip ? (tip.slug === "operator" ? null : itemBySlug(tip.slug)) : null;

  return (
    <div className={s.root} data-pingdrop data-nogl={noGL ? "" : undefined} data-time={time} data-phase={phase} data-open={open ? "" : undefined}>
      <canvas
        ref={canvas}
        className={s.scene}
        onPointerMove={onMove}
        onPointerDown={onDown}
        onWheel={() => dir.current?.skip()}
        style={{ cursor: tip ? "pointer" : undefined }}
        aria-hidden="true"
      />

      <header className={s.mast}>
        <h1 className={s.name}>{person.name}</h1>
        <p className={s.role}>Software developer · Montréal</p>
      </header>

      <nav className={s.links} aria-label="Elsewhere">
        <a href={person.github} target="_blank" rel="noreferrer">GitHub</a>
        <a href={person.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
        <a href={`mailto:${person.email}`}>Email</a>
        <button type="button" className={s.sound} aria-pressed={sound} onClick={() => setSound(!sound)}>
          {sound ? "Sound on" : "Sound off"}
        </button>
      </nav>

      <button type="button" className={s.menuBtn} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
        {menu ? "close the list" : "the lineup, as a list"}
      </button>
      <nav className={s.menu} data-show={menu ? "" : undefined} aria-label="What's in the machine">
        <p className={s.menuHead}>
          <span>pingdrop</span> <span lang="ja">ラインアップ</span>
        </p>
        {GROUPS.map((g) => (
          <div key={g.key} className={s.group}>
            <h2>{g.name}</h2>
            <ul>
              {ITEMS.filter((i) => i.group === g.key).map((i) => (
                <li key={i.slug}>
                  <button type="button" onClick={() => request(i.slug)} aria-current={open === i.slug ? "true" : undefined}>
                    <i style={{ background: i.base }} aria-hidden="true" />
                    <span className={s.itemName}>{i.name}</span>
                    <em data-hot={i.hot ? "" : undefined}>{i.tag}</em>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className={s.group}>
          <h2>Operator</h2>
          <ul>
            <li>
              <button type="button" onClick={() => request("operator")}>
                <i style={{ background: "#FAFAF6" }} aria-hidden="true" />
                <span className={s.itemName}>About &amp; contact</span>
              </button>
            </li>
          </ul>
        </div>
      </nav>

      {phase === "opener" && (
        <p className={s.skip} aria-hidden="true">
          click anywhere to skip
        </p>
      )}
      {phase === "front" && !open && !noGL && <p className={s.hint}>pick a drink · each can is one thing I made or did</p>}

      {tip && (
        <div className={s.tip} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
          {tip.slug === "operator" ? (
            <>
              <b>Operator</b> about &amp; contact
            </>
          ) : (
            <>
              <b>{tipItem?.name}</b> {kindOf(tipItem!)}
            </>
          )}
        </div>
      )}

      {open && <Panel slug={open} gallery={gallery} portrait={portrait} onClose={close} />}
    </div>
  );
}

function kindOf(it: Item) {
  if (it.group === "project") return works.find((w) => w.slug === it.slug)?.kind ?? "";
  if (it.group === "work") return profile.served.find((w) => w.slug === it.slug)?.title ?? "";
  if (it.group === "school") return "Computer Science";
  return "off the clock";
}

/* ---------- the opened can: its label, unrolled ---------- */

function LabelBand({ it }: { it: Item }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    import("@/components/vend/labels").then(({ drawLabel, LW, LH }) => {
      const src = drawLabel(it);
      const c = ref.current;
      if (!c) return;
      // the front half of the wrap, which is the part a person sees
      const w = LW * 0.5;
      c.width = w;
      c.height = LH;
      c.getContext("2d")!.drawImage(src, LW * 0.25, 0, w, LH, 0, 0, w, LH);
    });
  }, [it]);
  return <canvas ref={ref} className={s.band} style={{ background: it.base }} aria-hidden="true" />;
}

function Panel({ slug, gallery, portrait, onClose }: { slug: string; gallery: Props["gallery"]; portrait: string | null; onClose: () => void }) {
  const it = itemBySlug(slug);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), [slug]);

  const body = useMemo(() => {
    if (slug === "operator") return <Operator portrait={portrait} />;
    if (!it) return null;
    if (it.group === "project") return <Project slug={slug} />;
    if (it.group === "work") return <Job slug={slug} photos={gallery[slug] ?? []} />;
    if (it.group === "school") return <School />;
    return <Pastime slug={slug} photos={gallery[slug] ?? []} />;
  }, [slug, it, gallery, portrait]);

  const base = it?.base ?? "#F7F2E4";
  const ink = it?.ink ?? "#283A5B";
  return (
    <aside className={s.panel} role="dialog" aria-modal="false" aria-labelledby="pd-title" key={slug} style={{ ["--can" as string]: base, ["--can-ink" as string]: ink }}>
      <div className={s.unroll}>
        <div className={s.seam} aria-hidden="true" />
        <button type="button" className={s.tab} onClick={onClose} aria-label="Put it down (Esc)">
          <span aria-hidden="true" className={s.ring} />
          <span lang="ja">もどす</span> put it back
        </button>
        {it ? <LabelBand it={it} /> : <div className={s.band} />}
        <div className={s.sheet}>
          <h2 id="pd-title" ref={head} tabIndex={-1} className={s.title}>
            {slug === "operator" ? "Ping Chun Lui" : it?.name}
          </h2>
          {it && (
            <p className={s.drink}>
              {it.drink}
              {it.kana && <span lang="ja"> · {it.kana}</span>}
            </p>
          )}
          {body}
          <Barcode slug={slug} />
        </div>
      </div>
    </aside>
  );
}

/** the small print every Japanese drink carries: name, ingredients, maker */
function Facts({ rows }: { rows: [string, string, React.ReactNode][] }) {
  return (
    <table className={s.facts}>
      <tbody>
        {rows.map(([ja, en, v]) => (
          <tr key={en}>
            <th scope="row">
              <span lang="ja">{ja}</span>
              {en}
            </th>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Project({ slug }: { slug: string }) {
  const w = works.find((x) => x.slug === slug)!;
  return (
    <>
      <Facts
        rows={[
          ["種別", "Kind", w.kind.replace(" · ", "\u00a0·\u00a0")],
          ["原材料名", "Ingredients", w.stack.join(", ")],
          ["製造者", "Maker", "Ping Chun Lui, Montréal"],
          [
            "お問合せ",
            "Source",
            <a key="r" href={w.repo} target="_blank" rel="noreferrer">
              {/* break only after a slash, never inside the repo's name */}
              {w.repo
                .replace("https://", "")
                .split("/")
                .map((part, i, all) => (
                  <span key={part}>
                    {part}
                    {i < all.length - 1 && (
                      <>
                        /<wbr />
                      </>
                    )}
                  </span>
                ))}
            </a>,
          ],
        ]}
      />
      {w.hasVideo && (
        <figure className={s.clip}>
          <div style={{ aspectRatio: String(w.aspect ?? 16 / 10) }}>
            <video src={`/clips/${slug}/demo.mp4`} poster={`/clips/${slug}/poster.webp`} autoPlay muted loop playsInline preload="metadata" />
          </div>
          <figcaption>{w.recording}</figcaption>
        </figure>
      )}
      <ul className={s.what}>
        {w.what.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {w.note && <p className={s.note}>{w.note}</p>}
    </>
  );
}

function Job({ slug, photos }: { slug: string; photos: string[] }) {
  const j = profile.served.find((x) => x.slug === slug)!;
  return (
    <>
      <p className={s.lede}>{j.body}</p>
      <Photos list={photos} alt={j.name} />
      <Facts rows={[["職種", "Role", j.title], ["製造者", "Maker", "Ping Chun Lui, Montréal"]]} />
    </>
  );
}

function School() {
  return (
    <>
      <ul className={s.what}>
        {profile.schools.map((x) => (
          <li key={x.name}>
            <b>{x.name}</b>, {x.field}
          </li>
        ))}
      </ul>
    </>
  );
}

function Pastime({ slug, photos }: { slug: string; photos: string[] }) {
  const p = profile.pastimes.find((x) => x.slug === slug)!;
  return (
    <>
      {p.body && <p className={s.lede}>{p.body}</p>}
      {p.line && <p className={s.lede}>{p.line}</p>}
      {p.list && (
        <ul className={s.what}>
          {p.list.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      <Photos list={photos} alt={p.name} alts={p.alts} />
    </>
  );
}

function Photos({ list, alt, alts }: { list: string[]; alt: string; alts?: string[] }) {
  if (!list.length) return null;
  return (
    <div className={s.photos}>
      {list.map((src, i) =>
        src.endsWith(".mp4") ? (
          <video key={src} src={src} poster={src.replace(/\.mp4$/, ".poster.jpg")} muted loop playsInline autoPlay preload="metadata" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt={alts?.[i] ?? alt} loading="lazy" />
        ),
      )}
    </div>
  );
}

function Operator({ portrait }: { portrait: string | null }) {
  return (
    <>
      <p className={s.drink} lang="ja">
        Operator / 管理者
      </p>
      {portrait && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={s.portrait} src={portrait} alt="Ping Chun Lui" />
      )}
      <p className={s.lede}>
        {profile.intro.map((x, i) => (typeof x === "string" ? x : <b key={i}>{x.em}</b>))}
      </p>
      <blockquote className={s.quote}>{profile.quote}</blockquote>
      <Facts
        rows={[
          ["メール", "Email", <a key="e" href={`mailto:${person.email}`}>{person.email}</a>],
          ["GitHub", "", <a key="g" href={person.github} target="_blank" rel="noreferrer">github.com/KR0N11</a>],
          ["LinkedIn", "", <a key="l" href={person.linkedin} target="_blank" rel="noreferrer">in/ping-chun-lui</a>],
          ["所在地", "Based in", "Montréal"],
        ]}
      />
    </>
  );
}

/** the strip at the bottom of every label: a barcode made from the slug, and the link to share */
function Barcode({ slug }: { slug: string }) {
  const bars = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < 46; i++) out.push(((slug.charCodeAt(i % slug.length) * (i + 7)) % 3) + 1);
    return out;
  }, [slug]);
  return (
    <div className={s.barcode}>
      <span aria-hidden="true">
        {bars.map((w, i) => (
          <i key={i} style={{ width: w }} />
        ))}
      </span>
      <code>
        pingchunlui.ca/#/p/{slug}
        <br />
        lot {process.env.NEXT_PUBLIC_BUILD ?? "dev"}
      </code>
    </div>
  );
}
