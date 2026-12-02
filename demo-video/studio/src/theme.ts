import { loadFont } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { Easing, interpolate } from "remotion";

export const { fontFamily } = loadFont("normal", { weights: ["400", "500", "600", "700", "800", "900"], subsets: ["latin"] });
export const { fontFamily: mono } = loadMono("normal", { weights: ["400", "600"], subsets: ["latin"] });

export const FPS = 30;

// brand palette: several hues, not one
export const C = {
  bg: "#060913",
  ink: "#eef3fb",
  muted: "#93a3bd",
  teal: "#2dd4bf",
  blue: "#3b82f6",
  // calm two-hue palette: teal and blue, with a light sky tint
  violet: "#3b82f6",
  pink: "#2dd4bf",
  amber: "#7dd3fc",
  green: "#22c55e",
  cyan: "#7dd3fc",
  red: "#ef4444",
};

// the real OSAIMA UI colours (from the screenshots)
export const UI = {
  bg: "#0d1726",
  panel: "#13213a",
  panel2: "#18294a",
  line: "rgba(120,170,200,0.18)",
  text: "#dfe7f2",
  muted: "#8b9bb3",
  teal: "#3fd0b0",
  yellow: "#f2c14e",
};

export const ease = Easing.bezier(0.22, 1, 0.36, 1);

export const p = (f: number, a: number, b: number, e = ease) =>
  interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });

export const grad = (a: string, b: string, c?: string) =>
  `linear-gradient(100deg, ${a}, ${b}${c ? ", " + c : ""})`;
