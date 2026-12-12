/*
  The same road at five times of day, picked from the visitor's own clock.
  Each time is one set of colours and one sun. The scene's toon materials
  follow the lights on their own; puffs (trees, clouds) are tinted, and the
  sky and fog are recoloured. `?t=morning|day|golden|dusk|night` forces one.
*/
import * as THREE from "three";

export type TimeName = "morning" | "day" | "golden" | "dusk" | "night";

export type Light = {
  name: TimeName;
  skyTop: string;
  skyLow: string;
  haze: string;
  fog: [number, number];
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  sunColor: string;
  sun: number;
  /** direction the light comes from (the moon at night) */
  sunDir: [number, number, number];
  /** multiplies tree and cloud colours */
  tint: string;
  /** 0..1: how many stars, and whether the machine's own light matters */
  stars: number;
  lamp: number;
  /** how strong the light on the ground in front of the machine is */
  pool: number;
  /** extra darkening for the unlit mountains and the clouds (1 = none) */
  ridge: number;
  cloud: number;
};

const L: Record<TimeName, Light> = {
  // low sun from the right, cool and a little misty
  morning: {
    name: "morning",
    skyTop: "#5DBDEA",
    skyLow: "#E6F3F4",
    haze: "#E2F0F2",
    fog: [18, 260],
    hemiSky: "#B4DCF0",
    hemiGround: "#9CC27A",
    hemi: 1.55,
    sunColor: "#FFF2DE",
    sun: 1.9,
    sunDir: [0.85, 0.26, 0.45],
    tint: "#F4F8FF",
    stars: 0,
    lamp: 0,
    pool: 0,
    ridge: 1,
    cloud: 1,
  },
  // high summer, early afternoon: the reference photos' cyan sky and white light
  day: {
    name: "day",
    skyTop: "#0AA8E6",
    skyLow: "#BDE6F4",
    haze: "#C8E8F2",
    fog: [110, 1100],
    hemiSky: "#9CD6F2",
    hemiGround: "#86B64E",
    hemi: 1.45,
    sunColor: "#FFF8EA",
    sun: 2.6,
    sunDir: [-0.55, 0.72, 0.42],
    tint: "#FFFFFF",
    stars: 0,
    lamp: 0,
    pool: 0,
    ridge: 1,
    cloud: 1,
  },
  // the sun nearly flat, everything warm on one side
  golden: {
    name: "golden",
    skyTop: "#3E92D6",
    skyLow: "#F8C99A",
    haze: "#EFCFAE",
    fog: [55, 560],
    hemiSky: "#9DBCE6",
    hemiGround: "#A9BC7E",
    hemi: 1.3,
    sunColor: "#FFCB92",
    sun: 2.2,
    sunDir: [-0.95, 0.2, 0.22],
    tint: "#FFE8CF",
    stars: 0,
    lamp: 0,
    pool: 0,
    ridge: 1,
    cloud: 1,
  },
  // after sunset: pink low, blue high, no shadows to speak of
  dusk: {
    name: "dusk",
    skyTop: "#4D5C9F",
    skyLow: "#E7A991",
    haze: "#B8A6B9",
    fog: [50, 520],
    hemiSky: "#9A9ED2",
    hemiGround: "#8FA486",
    hemi: 1.25,
    sunColor: "#FFB08A",
    sun: 0.85,
    sunDir: [-0.9, 0.1, 0.35],
    tint: "#BCC8C6",
    stars: 0.25,
    lamp: 1,
    pool: 0.35,
    ridge: 0.8,
    cloud: 0.95,
  },
  // the machine is the only lit thing for a kilometre
  night: {
    name: "night",
    skyTop: "#0B1022",
    skyLow: "#1C2548",
    haze: "#18203E",
    fog: [30, 380],
    hemiSky: "#5664A8",
    hemiGround: "#2A3650",
    hemi: 0.5,
    sunColor: "#B9C8F0",
    sun: 0.45,
    sunDir: [-0.4, 0.75, 0.5],
    tint: "#6876AC",
    stars: 1,
    lamp: 1,
    pool: 1,
    ridge: 0.34,
    cloud: 0.38,
  },
};

export function timeFromHour(h: number): TimeName {
  if (h >= 5 && h < 9) return "morning";
  if (h >= 9 && h < 16) return "day";
  if (h >= 16 && h < 19) return "golden";
  if (h >= 19 && h < 20.5) return "dusk";
  return "night";
}

export function currentLight(): Light {
  const forced = new URLSearchParams(location.search).get("t") as TimeName | null;
  if (forced && forced in L) return L[forced];
  const d = new Date();
  return L[timeFromHour(d.getHours() + d.getMinutes() / 60)];
}

export const sunVector = (l: Light) => new THREE.Vector3(...l.sunDir).normalize();
