/*
  The machine. Photos for the work and off-the-clock cans are picked up from
  public/profile/ at build time, the same way the profile page does it.
*/
import fs from "node:fs";
import path from "node:path";
import Pingdrop from "@/components/vend/Pingdrop";
import { profile } from "@/lib/content";

const IMG = /\.(jpe?g|png|webp|avif|mp4)$/i;
const root = path.join(process.cwd(), "public", "profile");

function photos(dir: string) {
  try {
    return fs
      .readdirSync(path.join(root, dir))
      .filter((f) => IMG.test(f) && !f.includes(".poster."))
      .sort()
      .map((f) => `/profile/${dir}/${encodeURIComponent(f)}`);
  } catch {
    return [];
  }
}

function portrait() {
  try {
    const f = fs.readdirSync(root).find((n) => /^portrait\.(jpe?g|png|webp|avif)$/i.test(n));
    return f ? `/profile/${f}` : null;
  } catch {
    return null;
  }
}

export default function Page() {
  const gallery: Record<string, string[]> = {};
  for (const c of profile.served) gallery[c.slug] = photos(c.slug);
  for (const p of profile.pastimes) gallery[p.slug] = photos(p.slug);
  return <Pingdrop gallery={gallery} portrait={portrait()} />;
}
