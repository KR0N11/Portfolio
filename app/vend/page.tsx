"use client";
import { useEffect, useRef } from "react";

export default function Vend() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let dispose = () => {};
    import("@/components/vend/engine").then(async ({ createEngine }) => {
      if (!ref.current) return;
      const e = await createEngine(ref.current);
      dispose = e.dispose;
      // ?cam=x,y,z,tx,ty,tz,fov for framing shots
      const q = new URLSearchParams(location.search).get("cam");
      if (q) {
        const [x, y, z, tx, ty, tz, f] = q.split(",").map(Number);
        e.pose.pos.set(x, y, z);
        e.pose.target.set(tx, ty, tz);
        if (f) e.pose.fov = f;
      }
      (window as unknown as { __vend: unknown }).__vend = e;
    });
    return () => dispose();
  }, []);
  return <canvas ref={ref} style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", display: "block" }} />;
}
