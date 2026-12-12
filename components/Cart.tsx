/*
  One project cartridge, drawn from its hand-typed grids (lib/carts.ts) as a
  crisp SVG. Its size comes from CSS (--c, the cartridge page's pixel size), so
  it always sits on the same grid as the console.
*/

import { CART_H, CART_W, cartFor, cartRects } from "@/lib/carts";

export default function Cart({ slug, className }: { slug: string; className?: string }) {
  const rects = cartRects(cartFor(slug));
  return (
    <svg
      className={className}
      viewBox={`0 0 ${CART_W} ${CART_H}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}
