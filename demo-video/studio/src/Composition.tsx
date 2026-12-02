import React from "react";
import { AbsoluteFill, Audio, Composition, Sequence, interpolate, staticFile } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { C, FPS, fontFamily } from "./theme";
import { AUTO, Close, DemoScene, Desktop, FILES, HEALTH, Hook, Local, Name, PLAN, Problem, Secure } from "./scenes";

const T = 18; // transition frames

// scene, length, voice line, when the line starts in the scene, its length in seconds
const SCENES: { id: string; view: React.FC; len: number; vo: string; at: number; sec: number }[] = [
  { id: "hook", view: Hook, len: 183, vo: "01_hook.wav", at: 40, sec: 3.45 },
  { id: "name", view: Name, len: 295, vo: "02_name.wav", at: 30, sec: 7.53 },
  { id: "problem", view: Problem, len: 293, vo: "03_problem.wav", at: 18, sec: 7.85 },
  { id: "files", view: () => <DemoScene d={FILES} />, len: 380, vo: "04_files.wav", at: 12, sec: 6.80 },
  { id: "health", view: () => <DemoScene d={HEALTH} />, len: 330, vo: "05_health.wav", at: 20, sec: 6.17 },
  { id: "auto", view: () => <DemoScene d={AUTO} />, len: 420, vo: "06_auto.wav", at: 14, sec: 8.30 },
  { id: "plan", view: () => <DemoScene d={PLAN} />, len: 330, vo: "06b_plan.wav", at: 20, sec: 8.47 },
  { id: "local", view: Local, len: 510, vo: "07_local.wav", at: 20, sec: 15.00 },
  { id: "secure", view: Secure, len: 420, vo: "08_secure.wav", at: 16, sec: 11.82 },
  { id: "desktop", view: Desktop, len: 430, vo: "09_desktop.wav", at: 16, sec: 12.25 },
  { id: "close", view: Close, len: 460, vo: "10_close.wav", at: 40, sec: 4.75 },
];
const STARTS = SCENES.map((_, i) => SCENES.slice(0, i).reduce((s, x) => s + x.len - T, 0));
export const TOTAL = STARTS[STARTS.length - 1] + SCENES[SCENES.length - 1].len;
const VO = SCENES.map((s, i) => [STARTS[i] + s.at, STARTS[i] + s.at + Math.ceil(s.sec * FPS)]);

const PRESENT = [fade(), slide({ direction: "from-right" }), wipe({ direction: "from-left" }), fade(), slide({ direction: "from-bottom" })] as unknown as ReturnType<typeof fade>[];

const musicVolume = (f: number) => {
  const near = VO.reduce((d, [a, b]) => Math.min(d, f < a ? a - f : f > b ? f - b : 0), 999);
  const level = interpolate(near, [0, 20], [0.13, 0.42], { extrapolateRight: "clamp" });
  const fin = interpolate(f, [0, 30], [0, 1], { extrapolateRight: "clamp" });
  const fout = interpolate(f, [TOTAL - 75, TOTAL], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return level * fin * fout;
};

export const OsaimaDemo: React.FC = () => (
  <AbsoluteFill style={{ background: C.bg, fontFamily }}>
    <TransitionSeries>
      {SCENES.flatMap((s, i) => {
        const View = s.view;
        const seq = (
          <TransitionSeries.Sequence key={s.id} name={s.id} durationInFrames={s.len}>
            <View />
          </TransitionSeries.Sequence>
        );
        return i === 0 ? [seq] : [
          <TransitionSeries.Transition key={`t${i}`} presentation={PRESENT[i % PRESENT.length]} timing={linearTiming({ durationInFrames: T })} />, seq];
      })}
    </TransitionSeries>
    {SCENES.map((s, i) => (
      <Sequence key={s.vo} from={VO[i][0]} durationInFrames={Math.ceil(s.sec * FPS) + 10} layout="none"><Audio src={staticFile(s.vo)} volume={1} /></Sequence>
    ))}
    <Audio src={staticFile("music2.wav")} volume={musicVolume} />
  </AbsoluteFill>
);

export const MyComposition: React.FC = () => (
  <Composition id="OsaimaDemo" component={OsaimaDemo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
);
