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
};

const L: Record<TimeName, Light> = {
  // low sun from the right, cool and a little misty
  morning: {
    name: "morning",
    skyTop: "#8DBDEB",
    skyLow: "#EEF3F2",
    haze: "#E9EFEF",
    fog: [18, 260],
    hemiSky: "#C2CBF0",
    hemiGround: "#B5CF98",
    hemi: 1.6,
    sunColor: "#FFF2DE",
    sun: 1.9,
    sunDir: [0.8, 0.32, 0.5],
    tint: "#F4F8FF",
    stars: 0,
    lamp: 0,
  },
  // the art bible's afternoon, 16:30 in late July
  day: {
    name: "day",
    skyTop: "#5B9BE0",
    skyLow: "#CFE6F2",
    haze: "#D6E8F0",
    fog: [70, 650],
    hemiSky: "#B9BDF0",
    hemiGround: "#B5CF98",
    hemi: 1.55,
    sunColor: "#FFE4BC",
    sun: 2.35,
    sunDir: [-0.72, 0.5, 0.48],
    tint: "#FFFFFF",
    stars: 0,
    lamp: 0,
  },
  // the sun nearly flat, everything warm on one side
  golden: {
    name: "golden",
    skyTop: "#6290D2",
    skyLow: "#F8C99A",
    haze: "#EFCFAE",
    fog: [55, 560],
    hemiSky: "#A79CD6",
    hemiGround: "#B9B27E",
    hemi: 1.1,
    sunColor: "#FFB46E",
    sun: 2.7,
    sunDir: [-0.88, 0.27, 0.4],
    tint: "#FFDDB8",
    stars: 0,
    lamp: 0,
  },
  // after sunset: pink low, blue high, no shadows to speak of
  dusk: {
    name: "dusk",
    skyTop: "#4D5C9F",
    skyLow: "#E7A991",
    haze: "#B8A6B9",
    fog: [50, 520],
    hemiSky: "#8D8CCB",
    hemiGround: "#8F9A88",
    hemi: 1.15,
    sunColor: "#FFA982",
    sun: 0.7,
    sunDir: [-0.9, 0.1, 0.35],
    tint: "#C9B9CF",
    stars: 0.25,
    lamp: 0.8,
  },
  // the machine is the only lit thing for a kilometre
  night: {
    name: "night",
    skyTop: "#1C2752",
    skyLow: "#3B4C7E",
    haze: "#33426C",
    fog: [30, 380],
    hemiSky: "#5664A8",
    hemiGround: "#2A3650",
    hemi: 0.7,
    sunColor: "#B9C8F0",
    sun: 0.45,
    sunDir: [0.35, 0.8, -0.3],
    tint: "#7584BA",
    stars: 1,
    lamp: 1,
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
