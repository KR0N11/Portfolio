"use client";

/*
  The gate drawn as a dot matrix: one round dot per art pixel, the knight's
  sheet included, so he breathes, the clouds drift and the Ring burns in the
  same grid. The drawing itself lives in components/dotgate/; this component
  owns the canvas, keeps the art covering the frame at a whole-number scale
  (the same `cover` the other scenes use), and lays `children` on the art so
  they can be placed in art percentages.

  If WebGL2 is missing or fails, it renders `fallback` instead (the plain
  pixel scene), so the page always works.
*/

import { stats } from "@/lib/stats";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { KnightApi } from "@/components/Knight";
import { cover, type Live } from "@/components/LivingImage";
import { createDotGate, type DotGate as Renderer } from "@/components/dotgate/renderer";

type Props = {
  src: string;
  mask: string;
  knight: { sheet: string; mask: string; frames: number; box: [number, number, number, number] };
  art: [number, number];
  focus: [number, number];
  /** where the sword stands in the rock, art px */
  rock: [number, number];
  live: React.RefObject<Live>;
  /** how far into the pull, 0..1, read every frame */
  pull: React.RefObject<number>;
  api: React.RefObject<KnightApi | null>;
  emit: React.RefObject<((count: number, power: number) => void) | null>;
  fallback: ReactNode;
  children?: ReactNode;
};

export default function DotGate({ src, mask, knight, art, focus, rock, live, pull, api, emit, fallback, children }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gate = useRef<Renderer | null>(null);
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  /** how far above this box the canvas reaches, css px */
  const [reach, setReach] = useState(0);
  const [aw, ah] = art;
  const [fx, fy] = focus;

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el || failed) return;
    const measure = () => {
      const r = cover(el.clientWidth, el.clientHeight, [aw, ah], [fx, fy]);
      // On phones the scene's box starts below the name. The canvas reaches up to the top of the
      // page anyway, and the art's top row of sky carries on up behind the name.
      const up = Math.max(0, Math.round(el.getBoundingClientRect().top));
      setRect(r);
      setReach(up);
      gate.current?.setRect(r.left, r.top + up, r.width / aw);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [aw, ah, fx, fy, failed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || failed) return;
    let alive = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lost = (e: Event) => {
      e.preventDefault();
      setFailed(true);
    };
    canvas.addEventListener("webglcontextlost", lost);
    createDotGate(canvas, {
      src,
      mask,
      knightSheet: knight.sheet,
      knightMask: knight.mask,
      box: knight.box,
      frames: knight.frames,
      rock,
      reduce,
      state: () => ({ pull: pull.current ?? 0, flash: live.current?.flash ?? 0 }),
    })
      .then((g) => {
        if (!alive) return g.destroy();
        gate.current = g;
        const el = frameRef.current;
        if (el) {
          const r = cover(el.clientWidth, el.clientHeight, [aw, ah], [fx, fy]);
          g.setRect(r.left, r.top + Math.max(0, Math.round(el.getBoundingClientRect().top)), r.width / aw);
        }
        api.current = { frame: g.frame, nudge: g.nudge };
        emit.current = g.emit;
        stats.dots = aw * ah;
        stats.scene = "the gate";
        setReady(true);
      })
      .catch((err) => {
        console.warn("dot gate:", err);
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
      canvas.removeEventListener("webglcontextlost", lost);
      gate.current?.destroy();
      gate.current = null;
      api.current = null;
      emit.current = null;
    };
  }, [src, mask, knight.sheet, knight.mask, knight.frames, knight.box, rock, live, pull, api, emit, aw, ah, fx, fy, failed]);

  if (failed) return <>{fallback}</>;

  return (
    <div ref={frameRef} style={{ position: "absolute", inset: 0 }}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ position: "absolute", left: 0, top: -reach, width: "100%", height: `calc(100% + ${reach}px)`, opacity: ready ? 1 : 0, transition: "opacity 600ms ease" }}
      />
      <div style={{ position: "absolute", left: rect?.left ?? 0, top: rect?.top ?? 0, width: rect?.width ?? "100%", height: rect?.height ?? "100%" }}>
        {children}
      </div>
    </div>
  );
}
