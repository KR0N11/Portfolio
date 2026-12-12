/*
  What is in the machine: one sample per thing to read about. No three.js here,
  so the same list drives the 3D cans, the plain HTML list and the URL hash.
  Row 0 is the projects (all cold). Row 1 is work (hot), then school and the
  off-the-clock things (cold), like a real machine mixing hot and cold.
*/
import { CAN } from "./palette";

export type Container = "tall" | "slim" | "coffee" | "pet" | "glass" | "short" | "brick";

export type Item = {
  slug: string;
  /** what the visitor reads on the label and in the list */
  name: string;
  /** the made-up drink */
  drink: string;
  /** a katakana line, only where it is certainly right */
  kana?: string;
  container: Container;
  base: string;
  ink: string;
  hot: boolean;
  /** short text in the price slot instead of a yen price */
  tag: string;
  row: 0 | 1;
  col: number;
  group: "project" | "work" | "school" | "pastime";
};

export const ITEMS: Item[] = [
  { slug: "pixelring", name: "PixelRing", drink: "Sparkling", kana: "ピクセルリング", container: "tall", base: CAN.ultramarine, ink: CAN.white, hot: false, tag: "C#", row: 0, col: 0, group: "project" },
  { slug: "archlens", name: "ArchLens", drink: "Clear Tonic", kana: "アーチレンズ", container: "glass", base: CAN.teal, ink: CAN.white, hot: false, tag: "C#", row: 0, col: 1, group: "project" },
  { slug: "waypoint", name: "Waypoint", drink: "Mineral Water", kana: "ウェイポイント", container: "pet", base: CAN.sky, ink: CAN.white, hot: false, tag: "TS", row: 0, col: 2, group: "project" },
  { slug: "sentinel", name: "Sentinel", drink: "Black", kana: "センチネル 無糖", container: "coffee", base: CAN.navy, ink: CAN.cream, hot: false, tag: "PY", row: 0, col: 3, group: "project" },
  { slug: "sisyphus", name: "Sisyphus", drink: "Energy", container: "tall", base: CAN.tangerine, ink: CAN.navy, hot: false, tag: "PY", row: 0, col: 4, group: "project" },
  { slug: "loom", name: "Loom", drink: "Grape Soda", kana: "グレープソーダ", container: "slim", base: CAN.lilac, ink: CAN.cream, hot: false, tag: "PY", row: 0, col: 5, group: "project" },
  { slug: "recap", name: "Re:Cap", drink: "Lemon", kana: "レモン", container: "pet", base: CAN.lemon, ink: CAN.navy, hot: false, tag: "PY", row: 0, col: 6, group: "project" },
  { slug: "mactype", name: "mactype", drink: "Cider", kana: "サイダー", container: "slim", base: CAN.white, ink: CAN.leaf, hot: false, tag: "JS", row: 0, col: 7, group: "project" },
  { slug: "genetec", name: "Genetec", drink: "Black Coffee", container: "coffee", base: CAN.navy, ink: CAN.white, hot: true, tag: "now", row: 1, col: 0, group: "work" },
  { slug: "vffice", name: "Vffice", drink: "Café au Lait", container: "coffee", base: CAN.cream, ink: CAN.navy, hot: true, tag: "R&D", row: 1, col: 1, group: "work" },
  { slug: "paultech", name: "Paul Tech", drink: "Hot Tea", container: "pet", base: CAN.tomato, ink: CAN.white, hot: true, tag: "cloud", row: 1, col: 2, group: "work" },
  { slug: "school", name: "School", drink: "Study Milk", container: "brick", base: CAN.cream, ink: CAN.sky, hot: false, tag: "CS", row: 1, col: 3, group: "school" },
  { slug: "photography", name: "Photography", drink: "Contact Sheet Water", kana: "ミネラルウォーター", container: "pet", base: CAN.white, ink: CAN.navy, hot: false, tag: "35mm", row: 1, col: 4, group: "pastime" },
  { slug: "travel", name: "Travel", drink: "Postmark Soda", kana: "ソーダ", container: "tall", base: CAN.sky, ink: CAN.white, hot: false, tag: "JP", row: 1, col: 5, group: "pastime" },
  { slug: "games", name: "Games", drink: "Breach Energy", container: "short", base: CAN.navy, ink: CAN.tangerine, hot: false, tag: "R6", row: 1, col: 6, group: "pastime" },
  { slug: "anime", name: "Manga & Anime", drink: "Panel Pop", container: "slim", base: CAN.pink, ink: CAN.navy, hot: false, tag: "漫画", row: 1, col: 7, group: "pastime" },
];

export const itemBySlug = (slug: string) => ITEMS.find((i) => i.slug === slug);
