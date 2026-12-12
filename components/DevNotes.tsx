"use client";

/*
  Two things for people who open the hood.

  1. The DevTools console: once per visit, the knight is printed there from his
     real sprite sheet, one coloured block per art pixel, read straight off the
     PNG (nothing redrawn), with a line on how the site is made.

  2. A debug screen, like the one in Minecraft: press ` (or F3, or add ?debug to
     the URL). Every number on it is measured in this browser, right now: frame
     rate and frame time from requestAnimationFrame, the dots the scene draws,
     the canvas size, the GPU the browser reports, the DOM size, and the commit
     the site was built from.
*/

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { stats } from "@/lib/stats";

const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "local";
const SHEET = "/art/gate-knight-winged.png";
const FRAMES = 17;

/** Print frame 0 of the knight's sheet, run-length merged so it stays a few hundred segments. */
async function printKnight() {
  const img = new Image();
  img.src = SHEET;
  await img.decode();
  const fw = Math.floor(img.naturalWidth / FRAMES);
  const fh = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = fw;
  c.height = fh;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, fw, fh, 0, 0, fw, fh);
  const px = g.getImageData(0, 0, fw, fh).data;
  const at = (x: number, y: number) => {
    const i = (y * fw + x) * 4;
    return px[i + 3] < 128 ? null : `rgb(${px[i]},${px[i + 1]},${px[i + 2]})`;
  };
  // crop to the knight
  let x0 = fw, x1 = 0, y0 = fh, y1 = 0;
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++)
      if (at(x, y)) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  let fmt = "";
  const css: string[] = [];
  const cell = "font-size:3px;line-height:3px;";
  for (let y = y0; y <= y1; y++) {
    let x = x0;
    while (x <= x1) {
      const col = at(x, y);
      let n = 1;
      while (x + n <= x1 && at(x + n, y) === col) n++;
      fmt += "%c" + "  ".repeat(n);
      css.push(cell + (col ? `background:${col};` : "background:transparent;"));
      x += n;
    }
    fmt += "\n";
  }
  console.log(fmt, ...css);
  console.log(
    "%cping chun lui%c  this knight is printed from the same sprite sheet the Gate draws, one block per pixel.\n" +
      "The site: Next.js static export, WebGL dot-matrix scenes, sprites typed as character grids.\n" +
      "Source: https://github.com/KR0N11/Portfolio · press ` for the debug screen",
    "font: 600 14px monospace; color:#ffd56b",
    "font: 12px monospace; color:#9fb8b2",
  );
}

function gpuName() {
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    if (!gl) return "no WebGL";
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return String(name);
  } catch {
    return "unknown";
  }
}

type Line = [label: string, value: string];

export default function DevNotes() {
  const [on, setOn] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const path = usePathname();
  const gpu = useRef("");

  useEffect(() => {
    try {
      if (!sessionStorage.getItem("pcl-knight")) {
        sessionStorage.setItem("pcl-knight", "1");
        printKnight().catch(() => {});
      }
    } catch {}
    if (new URLSearchParams(location.search).has("debug")) setOn(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea")) return;
      if (e.key === "`" || e.key === "F3") {
        e.preventDefault();
        setOn((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!on) return;
    gpu.current ||= gpuName();
    let raf = 0;
    let last = performance.now();
    let times: number[] = [];
    let shown = 0;
    const tick = (now: number) => {
      times.push(now - last);
      last = now;
      if (now - shown > 500 && times.length > 2) {
        shown = now;
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        const canvas = document.querySelector("canvas");
        const out: Line[] = [
          ["build", BUILD],
          ["fps", `${Math.round(1000 / avg)}`],
          ["frame", `${avg.toFixed(1)} ms  (min ${Math.min(...times).toFixed(1)} / max ${Math.max(...times).toFixed(1)})`],
          ["route", path],
        ];
        if (canvas && stats.scene) {
          out.push(["dots", `${stats.dots.toLocaleString("en")} per frame · ${stats.scene}`]);
          out.push(["canvas", `${canvas.width}×${canvas.height}  @${(window.devicePixelRatio || 1).toFixed(2)}x`]);
        }
        out.push(["gpu", gpu.current]);
        out.push(["dom", `${document.getElementsByTagName("*").length} elements`]);
        if (mem) out.push(["js heap", `${(mem.usedJSHeapSize / 1048576).toFixed(1)} MB`]);
        out.push(["viewport", `${innerWidth}×${innerHeight}`]);
        setLines(out);
        times = [];
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, path]);

  if (!on) return null;
  return (
    <div className="debug" role="status" aria-label="Debug screen">
      {lines.map(([k, v]) => (
        <div key={k}>
          <span>{k}</span> {v}
        </div>
      ))}
      <div className="debug-hint">` to close</div>
    </div>
  );
}
