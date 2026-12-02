import React from "react";
import { AbsoluteFill, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { C, FPS, UI, ease, fontFamily, mono, p } from "./theme";
import { Assistant, Aurora, Camera, Frame, GText, Headline, Icon, IconField, Msg, Pointer, Screen, Sfx, Sprite, TypingSfx } from "./ui";

const W = 1480; // demo frame width

// ---------------- 1. hook ----------------
export const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const l1 = "What if your computer".split(" ");
  const l2 = "simply understood you?".split(" ");
  const word = (w: string, i: number, at: number, colors?: string[]) => {
    const k = p(f, at + i * 5, at + i * 5 + 18);
    const s = { display: "inline-block", marginRight: 26, opacity: k, transform: `translateY(${(1 - k) * 40}px) scale(${0.9 + 0.1 * k})`, filter: `blur(${(1 - k) * 10}px)` };
    return <span key={i} style={s}>{colors ? <GText colors={colors}>{w}</GText> : w}</span>;
  };
  const out = p(f, 150, 175);
  return (
    <AbsoluteFill>
      <Aurora dim={0.2} />
      <IconField dim={0.16} at={10} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily, color: C.ink, fontWeight: 800, letterSpacing: -2, textAlign: "center",
        opacity: 1 - out, transform: `scale(${1 + out * 0.15})` }}>
        <div style={{ fontSize: 100 }}>{l1.map((w, i) => word(w, i, 30))}</div>
        <div style={{ fontSize: 112 }}>{l2.map((w, i) => word(w, i, 52, [C.teal, C.blue, C.violet, C.pink]))}</div>
      </AbsoluteFill>
      <Sfx src="whoosh" at={150} volume={0.35} />
    </AbsoluteFill>
  );
};

// ---------------- 2. name reveal ----------------
const WORDS: [string, string, number][] = [
  ["Operating", C.teal, 92], ["System", C.cyan, 108], ["Adaptive", C.blue, 128], ["Intelligence", C.violet, 146], ["Management", C.pink, 170], ["Architecture", C.amber, 190],
];
export const Name: React.FC = () => {
  const f = useCurrentFrame();
  const split = p(f, 70, 95); // letters slide left into a column
  return (
    <AbsoluteFill>
      <Aurora hues={[C.blue, C.violet, C.teal, C.amber]} />
      <IconField dim={0.1} at={90} names={["chip", "shield", "window", "folder", "gear", "lock"]} />
      <Sfx src="hit" at={6} volume={0.55} />
      <AbsoluteFill style={{ fontFamily, justifyContent: "center", alignItems: "center" }}>
        <div style={{ position: "relative", width: 1400, height: 760 }}>
          {"OSAIMA".split("").map((ch, i) => {
            const s = spring({ frame: f - 8 - i * 4, fps: FPS, config: { damping: 12, stiffness: 110 } });
            const color = WORDS[i][1];
            const x0 = 700 - 3 * 170 + i * 170 + 85, y0 = 380; // in a row, centred
            const x1 = 300, y1 = 60 + i * 118 + 55; // in a column
            const x = x0 + (x1 - x0) * split, y = y0 + (y1 - y0) * split;
            const size = 210 - 120 * split;
            return (
              <div key={i} style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${s})`, fontSize: size, fontWeight: 900, color,
                textShadow: `0 0 ${60 - 40 * split}px ${color}aa`, lineHeight: 1 }}>{ch}</div>
            );
          })}
          {WORDS.map(([w, color, at], i) => {
            const k = p(f, at, at + 16);
            return (
              <div key={w} style={{ position: "absolute", left: 300 + 32, top: 60 + i * 118 + 55, transform: `translateY(-50%) translateX(${(1 - k) * -30}px)`, opacity: k,
                fontSize: 74, fontWeight: 800, color: C.ink, letterSpacing: -1, clipPath: `inset(0 ${(1 - k) * 100}% 0 0)` }}>
                {w.slice(1)}
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 60, fontFamily }}>
        <div style={{ opacity: p(f, 215, 235), fontSize: 30, color: C.muted, letterSpacing: 6, textTransform: "uppercase" }}>An AI-driven Linux operating system</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------- 3. problem ----------------
const CHAOS: [string, string, number, number, boolean][] = [
  ["Settings › Network › Advanced › IPv4", C.blue, 120, 170, false],
  ["sudo nmcli dev wifi connect home password ••••", C.violet, 880, 250, true],
  ["bash: btpo: command not found", C.red, 200, 380, true],
  ["Permission denied", C.amber, 1180, 420, false],
  ["find ~ -name \"*.pdf\" -size +1M", C.teal, 300, 560, true],
  ["Where did that setting go?", C.pink, 980, 620, false],
  ["chmod 755 ./script.sh", C.cyan, 160, 760, true],
  ["Control Panel › System › Power Options", C.blue, 860, 820, false],
];
export const Problem: React.FC = () => {
  const f = useCurrentFrame();
  const collapse = p(f, 175, 205);
  const bar = spring({ frame: f - 195, fps: FPS, config: { damping: 16 } });
  return (
    <AbsoluteFill>
      <Aurora hues={[C.red, C.violet, C.blue, C.amber]} dim={0.15} />
      {CHAOS.map(([t, col, x, y, m], i) => {
        const k = p(f, 10 + i * 9, 26 + i * 9);
        const shake = Math.sin(f / 2.5 + i) * 3 * (1 - collapse);
        const cx = x + (760 - x) * collapse, cy = y + (520 - y) * collapse;
        return (
          <div key={i} style={{ position: "absolute", left: cx + shake, top: cy, transform: `translate(${-50 * collapse}%, -50%) scale(${(0.85 + 0.15 * k) * (1 - collapse * 0.7)})`, opacity: k * (1 - collapse),
            fontFamily: m ? mono : fontFamily, fontSize: 34, color: C.ink, background: "rgba(10,14,28,0.75)", border: `1.5px solid ${col}`, borderRadius: 14, padding: "14px 24px",
            boxShadow: `0 0 40px ${col}44`, whiteSpace: "nowrap" }}>{t}</div>
        );
      })}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", fontFamily }}>
        <div style={{ transform: `scale(${bar})`, opacity: bar, width: 900, height: 96, borderRadius: 28, background: "rgba(13,23,38,0.9)", border: `2px solid ${C.teal}`,
          boxShadow: `0 0 80px ${C.teal}66`, display: "flex", alignItems: "center", padding: "0 30px", gap: 20, fontSize: 38, color: C.ink }}>
          <span style={{ color: C.teal, fontFamily: mono, fontWeight: 700 }}>&gt;_</span><GText colors={[C.teal, C.blue, C.violet]} style={{ fontWeight: 700 }}>Just ask.</GText>
        </div>
      </AbsoluteFill>
      <Sfx src="whoosh" at={172} volume={0.4} />
    </AbsoluteFill>
  );
};

// ---------------- 4-7. product demos ----------------
type Demo = {
  kicker: string; title: React.ReactNode; color: string; hues: string[];
  query: string; typeFrom: number; msgs: (sendAt: number) => Msg[]; rail?: { cpu: number; mem: number };
  real?: { src: string; at: number; push?: [number, number, number, number]; ox?: number; oy?: number };
  focus?: [number, number, number, number][]; // extra camera keys after sending
  pointer?: { to: [number, number]; start: number; clickAt: number };
  icon: string;
  cam: (sendAt: number) => [number, number, number, number][]; // camera after the answer arrives
};

export const DemoScene: React.FC<{ d: Demo }> = ({ d }) => {
  const f = useCurrentFrame();
  const cps = 1.5;
  const sendAt = Math.round(d.typeFrom + d.query.length / cps + 10);
  // zoom onto the ask bar while typing, slide up to the answer, then follow the voice
  const keys: [number, number, number, number][] = [
    [0, 1, 800, 450], [d.typeFrom - 8, 1, 800, 450], [d.typeFrom + 8, 1.35, 650, 760], [sendAt, 1.35, 650, 760], [sendAt + 14, 1.3, 650, 600],
    ...d.cam(sendAt),
  ];
  const realK = d.real ? p(f, d.real.at, d.real.at + 18) : 0;
  return (
    <AbsoluteFill>
      <Aurora hues={d.hues} />
      <IconField dim={0.12} at={0} />
      <div style={{ position: "absolute", left: 110, top: 52 }}><Headline kicker={d.kicker} title={d.title} color={d.color} /></div>
      <Sprite name={d.icon} x={1680} y={64} size={120} color={d.color} at={8} seed={3} />
      <div style={{ position: "absolute", left: (1920 - W) / 2, top: 225 }}>
        <Frame width={W} at={4} label={realK > 0.5 ? "Real OSAIMA screen" : "Typed in plain words"} labelColor={realK > 0.5 ? C.amber : d.color}>
          <div style={{ position: "absolute", inset: 0, opacity: 1 - realK }}>
            <Camera width={W} keys={keys}>
              <Assistant msgs={d.msgs(sendAt)} typing={{ text: d.query, from: d.typeFrom, cps }} sendAt={sendAt} rail={d.rail ? { ...d.rail, at: sendAt + 14 } : undefined} />
              {d.pointer ? <Pointer from={[1200, 860]} to={d.pointer.to} start={d.pointer.start} clickAt={d.pointer.clickAt} /> : null}
            </Camera>
          </div>
          {d.real ? (
            <div style={{ position: "absolute", inset: 0, opacity: realK }}>
              <Sequence from={d.real.at} layout="none"><Screen src={d.real.src} push={d.real.push} ox={d.real.ox} oy={d.real.oy} /></Sequence>
            </div>
          ) : null}
        </Frame>
      </div>
      <TypingSfx from={d.typeFrom} chars={d.query.length} cps={cps} />
      <Sfx src="click" at={sendAt} volume={0.4} />
      {d.pointer ? <><Sfx src="click" at={d.pointer.clickAt} volume={0.5} /><Sfx src="chime" at={d.pointer.clickAt + 6} volume={0.35} /></> : null}
      {d.real ? <Sfx src="whoosh" at={d.real.at - 6} volume={0.25} /> : null}
    </AbsoluteFill>
  );
};

export const FILES: Demo = {
  kicker: "Find anything", color: C.teal, hues: [C.teal, C.blue, C.cyan, C.violet],
  title: <>Say it. <GText colors={[C.teal, C.cyan]}>It's found.</GText></>,
  query: "find the pdfs bigger than 1 MB in my Downloads", typeFrom: 40, icon: "search",
  cam: (s) => [[s + 40, 1.3, 650, 560], [225, 1.3, 650, 560], [248, 1, 800, 450]],
  msgs: (s) => [
    { kind: "user", text: "find the pdfs bigger than 1 MB in my Downloads", at: s + 2 },
    { kind: "ai", text: "Here are the PDFs over 1 MB in Downloads.", meta: "On this computer · our own model · 0.7 s", at: s + 6 },
    { kind: "files", at: s + 30, files: [["project-report.pdf", "3.0 MB"], ["invoice-march.pdf", "3.0 MB"], ["lecture-notes.pdf", "3.0 MB"]] },
  ],
  real: { src: "f/00060.jpg", at: 250, push: [262, 320, 1.28, 345], ox: 45, oy: 45 },
};

export const HEALTH: Demo = {
  kicker: "Understands your system", color: C.blue, hues: [C.blue, C.violet, C.cyan, C.teal],
  title: <>Plain answers, <GText colors={[C.blue, C.violet]}>instantly.</GText></>,
  query: "how is my system doing", typeFrom: 30, rail: { cpu: 26, mem: 16 }, icon: "cpu",
  cam: (s) => [[125, 1.3, 650, 600], [145, 1.35, 1440, 230], [190, 1.35, 1440, 230], [212, 1, 800, 450]],
  msgs: (s) => [
    { kind: "user", text: "how is my system doing", at: s + 2 },
    { kind: "ai", text: "The processor is at 26% and memory is 16% used. Using the most memory: llama-server (8.9%), WebKitWebProcess (3.6%), python (3.1%).", meta: "On this computer · 102 ms", at: s + 4 },
  ],
    real: { src: "f/00100.jpg", at: 215, push: [226, 285, 1.22, 300], ox: 50, oy: 40 },
};

export const AUTO: Demo = {
  kicker: "Automate in one sentence", color: C.violet, hues: [C.violet, C.pink, C.blue, C.amber],
  title: <>Your routine, <GText colors={[C.violet, C.pink]}>on autopilot.</GText></>,
  query: "keep my brightness at 40% on weekdays from 9pm to 6am", typeFrom: 25, icon: "clock",
  cam: () => [[100, 1.4, 630, 640], [195, 1.4, 630, 640], [225, 1.3, 650, 560], [280, 1, 800, 450]],
  msgs: (s) => [
    { kind: "user", text: "keep my brightness at 40% on weekdays from 9pm to 6am", at: s + 2 },
    { kind: "approve", at: s + 18, text: "Set up this automation: Weekdays 21:00–06:00: set brightness to 40%; back to before at the end.", clickAt: s + 88 },
    { kind: "ok", at: s + 100, text: "Automation saved · runs every weekday at 21:00" },
  ],
    pointer: { to: [395, 718], start: 160, clickAt: 0 }, // clickAt filled below
  real: { src: "f/00124.jpg", at: 300, push: [312, 370, 1.3, 395], ox: 40, oy: 72 },
};
{
  const cps = 1.5;
  const s = Math.round(AUTO.typeFrom + AUTO.query.length / cps + 10);
  AUTO.pointer = { to: [395, 718], start: s + 55, clickAt: s + 88 };
}

export const PLAN: Demo = {
  kicker: "Multi-step, one approval", color: C.pink, hues: [C.pink, C.amber, C.violet, C.red],
  title: <>Whole jobs. <GText colors={[C.pink, C.amber]}>One click to undo.</GText></>,
  query: "make a folder called Reports and move both report pdfs into it", typeFrom: 22, icon: "folder",
  cam: () => [[102, 1.4, 630, 620], [250, 1.4, 630, 620], [285, 1, 800, 450]],
  msgs: (s) => [
    { kind: "user", text: "make a folder called Reports and move both report pdfs into it", at: s + 2 },
    { kind: "plan", at: s + 18, steps: ["Create the folder ~/Reports", "Move report-march.pdf → Reports", "Move report-april.pdf → Reports"], clickAt: s + 80 },
  ],
  };
{
  const s = Math.round(PLAN.typeFrom + PLAN.query.length / 1.5 + 10);
  PLAN.pointer = { to: [380, 760], start: s + 50, clickAt: s + 80 };
}

// ---------------- 8. local AI ----------------
const Counter: React.FC<{ to: number; dec?: number; at: number; suffix?: string; prefix?: string }> = ({ to, dec = 0, at, suffix = "", prefix = "" }) => {
  const f = useCurrentFrame();
  const v = to * p(f, at, at + 40);
  return <>{prefix}{v.toFixed(dec)}{suffix}</>;
};
export const Local: React.FC = () => {
  const f = useCurrentFrame();
  const cards: { big: React.ReactNode; label: string; c: [string, string]; at: number; icon: string }[] = [
    { big: <Counter to={80.2} dec={1} at={40} suffix="%" />, label: "intent accuracy on 510 unseen requests", c: [C.teal, C.cyan], at: 30, icon: "search" },
    { big: <Counter to={0.74} dec={2} at={70} suffix=" s" />, label: "per request on a laptop CPU", c: [C.blue, C.violet], at: 60, icon: "clock" },
    { big: <Counter to={6} at={100} suffix="×" />, label: "faster than the cloud model", c: [C.violet, C.pink], at: 90, icon: "bolt" },
    { big: <Counter to={398} at={130} suffix=" MB" />, label: "the whole model, on the device", c: [C.amber, C.pink], at: 120, icon: "chip" },
  ];
  const lock = spring({ frame: f - 250, fps: FPS, config: { damping: 14 } });
  return (
    <AbsoluteFill>
      <Aurora hues={[C.amber, C.teal, C.violet, C.blue]} />
      <IconField dim={0.12} names={["chip", "cpu", "lock", "bolt", "gear", "shield", "clock", "doc"]} />
      <div style={{ position: "absolute", left: 110, top: 70 }}><Headline kicker="On-device AI" title={<>Our own model. <GText colors={[C.amber, C.pink]}>Your own computer.</GText></>} color={C.amber} /></div>
      <div style={{ position: "absolute", left: 110, right: 110, top: 330, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 30, fontFamily }}>
        {cards.map((c, i) => {
          const s = spring({ frame: f - c.at, fps: FPS, config: { damping: 18, stiffness: 90 } });
          return (
            <div key={i} style={{ opacity: s, transform: `translateY(${(1 - s) * 60}px)`, height: 330, borderRadius: 28, padding: 34, background: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.12)", backdropFilter: "blur(20px)", boxShadow: `0 30px 80px rgba(0,0,0,0.35), inset 0 0 0 1px ${c.c[0]}22`, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <Icon name={c.icon} size={52} color={c.c[0]} />
              <div style={{ fontSize: 82, fontWeight: 900, letterSpacing: -3, whiteSpace: "nowrap" }}><GText colors={c.c}>{c.big}</GText></div>
              <div style={{ fontSize: 26, color: C.ink, lineHeight: 1.3 }}>{c.label}</div>
            </div>
          );
        })}
      </div>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 110, fontFamily }}>
        <div style={{ transform: `scale(${lock})`, opacity: lock, display: "flex", alignItems: "center", gap: 18, fontSize: 36, color: C.ink, padding: "18px 40px", borderRadius: 999,
          background: "rgba(34,197,94,0.12)", border: `2px solid ${C.green}`, boxShadow: `0 0 60px ${C.green}55` }}>🔒 Nothing leaves the computer</div>
      </AbsoluteFill>
      <Sfx src="chime" at={250} volume={0.3} />
    </AbsoluteFill>
  );
};

// ---------------- 9. security ----------------
export const Secure: React.FC = () => {
  const f = useCurrentFrame();
  const layers: [string, string, string, string][] = [
    ["Approval gates", "you OK anything that changes the system", C.teal, "bell"],
    ["Taint & canaries", "outside text can never act on its own", C.blue, "search"],
    ["Kernel sandbox", "namespaces · Landlock · seccomp", C.violet, "shield"],
    ["No root", "AI commands can never use sudo", C.pink, "lock"],
  ];
  const shield = spring({ frame: f - 10, fps: FPS, config: { damping: 14 } });
  const chainAt = 150;
  const stamp = spring({ frame: f - 250, fps: FPS, config: { damping: 9, stiffness: 140 } });
  const realK = p(f, 300, 318);
  return (
    <AbsoluteFill>
      <Aurora hues={[C.green, C.teal, C.blue, C.violet]} />
      <div style={{ position: "absolute", left: 110, top: 70 }}><Headline kicker="Safe by design" title={<>Fooled? <GText colors={[C.green, C.teal]}>Still safe.</GText></>} color={C.green} /></div>
      <div style={{ opacity: 1 - realK }}>
        {/* shield and rings */}
        <div style={{ position: "absolute", left: 360, top: 560, transform: `translate(-50%,-50%) scale(${shield})` }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={{ position: "absolute", left: -(150 + i * 55), top: -(150 + i * 55), width: 2 * (150 + i * 55), height: 2 * (150 + i * 55), borderRadius: "50%",
              border: `2px solid ${layers[3 - i][2]}`, opacity: p(f, 30 + (3 - i) * 14, 45 + (3 - i) * 14) * 0.7, boxShadow: `0 0 30px ${layers[3 - i][2]}44` }} />
          ))}
          <svg width="220" height="250" viewBox="0 0 24 27" style={{ position: "absolute", left: -110, top: -125, filter: `drop-shadow(0 0 30px ${C.green})` }}>
            <path d="M12 1l10 4v8c0 6.5-4.3 11.2-10 13-5.7-1.8-10-6.5-10-13V5z" fill="url(#g)" />
            <path d="M7.5 13.5l3 3 6-6.5" stroke="#04110a" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={C.green} /><stop offset="1" stopColor={C.teal} /></linearGradient></defs>
          </svg>
        </div>
        <div style={{ position: "absolute", left: 760, top: 300, fontFamily, display: "flex", flexDirection: "column", gap: 22 }}>
          {layers.map(([t, s, c, ic], i) => {
            const k = p(f, 30 + i * 14, 50 + i * 14);
            return (
              <div key={t} style={{ opacity: k, transform: `translateX(${(1 - k) * 40}px)`, display: "flex", alignItems: "center", gap: 22 }}>
                <Icon name={ic} size={40} color={c} />
                <div style={{ fontSize: 40, fontWeight: 800, color: C.ink, width: 400 }}>{t}</div>
                <div style={{ fontSize: 26, color: C.muted }}>{s}</div>
              </div>
            );
          })}
          {/* hash chain */}
          <div style={{ display: "flex", alignItems: "center", gap: 0, marginTop: 34 }}>
            {["#11 a3f9…", "#12 7c1e…", "#13 e04b…", "#14 9d27…"].map((h, i) => {
              const k = p(f, chainAt + i * 12, chainAt + 12 + i * 12);
              return (
                <React.Fragment key={h}>
                  {i ? <div style={{ width: 46 * k, height: 3, background: `linear-gradient(90deg, ${C.teal}, ${C.violet})` }} /> : null}
                  <div style={{ opacity: k, transform: `scale(${0.8 + 0.2 * k})`, fontFamily: mono, fontSize: 22, color: C.ink, padding: "14px 18px", borderRadius: 14,
                    background: "rgba(255,255,255,0.06)", border: `1.5px solid ${[C.teal, C.blue, C.violet, C.pink][i]}` }}>{h}</div>
                </React.Fragment>
              );
            })}
          </div>
          <div style={{ opacity: p(f, chainAt + 50, chainAt + 70), fontSize: 26, color: C.muted }}>Every action sealed in a tamper-evident SHA-256 chain</div>
        </div>
        <div style={{ position: "absolute", left: 1450, top: 930, transform: `translate(-50%,-50%) rotate(-4deg) scale(${stamp})`, opacity: Math.min(1, stamp), fontFamily,
          border: `5px solid ${C.green}`, color: C.green, borderRadius: 18, padding: "14px 34px", fontSize: 50, fontWeight: 900, letterSpacing: 2, background: "rgba(6,9,19,0.85)" }}>
          0 ATTACKS GOT THROUGH
        </div>
      </div>
      <div style={{ position: "absolute", left: (1920 - 1240) / 2 + 160, top: 250, opacity: realK }}>
        <Sequence from={300} layout="none"><Frame width={1240} at={0} label="Real Security Center" labelColor={C.green}><Screen src="f/00196.jpg" push={[12, 70, 1.25, 95]} ox={85} oy={30} /></Frame></Sequence>
      </div>
      <Sfx src="hit" at={250} volume={0.4} />
      <Sfx src="whoosh" at={294} volume={0.25} />
    </AbsoluteFill>
  );
};

// ---------------- 10. desktop ----------------
const Win: React.FC<{ x: number; y: number; w: number; h: number; title: string; color: string; o?: number; icon?: string }> = ({ x, y, w, h, title, color, o = 1, icon = "window" }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: o, borderRadius: 12, background: "rgba(13,23,38,0.92)", border: `2px solid ${color}`,
    boxShadow: `0 20px 60px rgba(0,0,0,0.5), 0 0 30px ${color}33`, fontFamily, overflow: "hidden" }}>
    <div style={{ height: 34, background: `${color}22`, display: "flex", alignItems: "center", padding: "0 14px", gap: 8, color: C.ink, fontSize: 17, fontWeight: 600 }}>
      <Icon name={icon} size={18} color={color} glow={false} /><span style={{ flex: 1, marginLeft: 6 }}>{title}</span><span style={{ color: C.muted }}>–  ▢  ✕</span>
    </div>
    <div style={{ position: "absolute", left: "50%", top: "52%", transform: "translate(-50%,-50%)", opacity: 0.18 }}><Icon name={icon} size={Math.min(w, h) * 0.45} color={color} /></div>
  </div>
);
export const Desktop: React.FC = () => {
  const f = useCurrentFrame();
  // master + stack, windows arriving one by one
  const A = { x: 230, y: 300, W: 1460, H: 640 };
  const n = Math.min(4, 1 + Math.floor(Math.max(0, f - 20) / 28));
  const tile = (i: number, count: number) => {
    if (count === 1) return { x: A.x, y: A.y, w: A.W, h: A.H };
    const mw = A.W / 2 - 8;
    if (i === 0) return { x: A.x, y: A.y, w: mw, h: A.H };
    const k = count - 1, sh = (A.H - (k - 1) * 14) / k;
    return { x: A.x + mw + 16, y: A.y + (i - 1) * (sh + 14), w: mw, h: sh };
  };
  const apps: [string, string, string][] = [["OSAIMA Assistant", C.teal, "terminal"], ["Files", C.blue, "folder"], ["Terminal", C.violet, "terminal"], ["Firefox", C.amber, "wifi"]];
  const tilesOut = p(f, 140, 160);
  const shots: [string, string, string][] = [["f/00148.jpg", "Control center", C.cyan], ["f/00176.jpg", "Settings", C.blue], ["f/00216.jpg", "History of every AI action", C.violet], ["f/00004.jpg", "The assistant, at login", C.teal]];
  return (
    <AbsoluteFill>
      <Aurora hues={[C.cyan, C.blue, C.violet, C.pink]} />
      <IconField dim={0.1} />
      <div style={{ position: "absolute", left: 110, top: 70 }}><Headline kicker="A complete desktop" title={<>Everything an OS needs, <GText colors={[C.cyan, C.violet]}>built in.</GText></>} color={C.cyan} /></div>
      <div style={{ opacity: 1 - tilesOut }}>
        {apps.slice(0, n).map(([t, c, ic], i) => {
          const born = 20 + i * 28;
          const s = spring({ frame: f - born, fps: FPS, config: { damping: 18, stiffness: 120 } });
          // animate from the previous layout to the current one
          const now = tile(i, n), before = i < n - 1 ? tile(i, n - 1) : now;
          const k = spring({ frame: f - (20 + (n - 1) * 28), fps: FPS, config: { damping: 18, stiffness: 120 } });
          const g = { x: before.x + (now.x - before.x) * k, y: before.y + (now.y - before.y) * k, w: before.w + (now.w - before.w) * k, h: before.h + (now.h - before.h) * k };
          return <Win key={t} {...g} title={t} color={c} o={Math.min(1, s * 1.5)} icon={ic} />;
        })}
        <div style={{ position: "absolute", left: 230, top: 960, fontFamily, fontSize: 26, color: C.muted, opacity: p(f, 30, 50) }}>Smart tiling: the first window takes half, the rest stack neatly beside it</div>
      </div>
      {shots.map(([src, label, c], i) => {
        const at = 160 + i * 62;
        const k = spring({ frame: f - at, fps: FPS, config: { damping: 20, stiffness: 80 } });
        const out = i < shots.length - 1 ? p(f, at + 62, at + 80) : 0;
        if (f < at) return null;
        return (
          <div key={src} style={{ position: "absolute", left: 960, top: 640, opacity: Math.min(1, k * 1.4) * (1 - out),
            transform: `translate(-50%,-50%) perspective(2000px) rotateY(${(1 - k) * -25 + out * 25}deg) translateX(${(1 - k) * 300 - out * 300}px)` }}>
            <Frame width={1200} at={0} tilt={0} label={label} labelColor={c}><Screen src={src} /></Frame>
          </div>
        );
      })}
      {shots.map((_, i) => <Sfx key={i} src="whoosh" at={156 + i * 62} volume={0.2} />)}
    </AbsoluteFill>
  );
};

// ---------------- 11. close ----------------
export const Close: React.FC = () => {
  const f = useCurrentFrame();
  const logo = spring({ frame: f - 8, fps: FPS, config: { damping: 14, stiffness: 90 } });
  const tags: [string, string, number][] = [["Local first.", C.teal, 60], ["Private.", C.blue, 82], ["Safe by design.", C.violet, 104]];
  const credits = p(f, 170, 195);
  const end = p(f, 380, 405);
  return (
    <AbsoluteFill>
      <Aurora hues={[C.teal, C.violet, C.blue, C.pink]} />
      <IconField dim={0.1} at={20} />
      <Sfx src="hit" at={8} volume={0.5} />
      <AbsoluteFill style={{ fontFamily, alignItems: "center", justifyContent: "center", flexDirection: "column", opacity: 1 - end,
        transform: `translateY(${-credits * 150}px)` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 30, transform: `scale(${0.7 + 0.3 * logo})`, opacity: logo }}>
          <span style={{ fontFamily: mono, fontSize: 150, fontWeight: 600 }}><GText colors={[C.teal, C.cyan]}>&gt;_</GText></span>
          <span style={{ fontSize: 190, fontWeight: 900, letterSpacing: 10, color: C.ink, textShadow: `0 0 80px ${C.blue}66` }}>OSAIMA</span>
        </div>
        <div style={{ opacity: p(f, 30, 50), fontSize: 30, color: C.muted, letterSpacing: 3, marginTop: 6 }}>Operating System Adaptive Intelligence Management Architecture</div>
        <div style={{ display: "flex", gap: 34, marginTop: 40 }}>
          {tags.map(([t, c, at]) => {
            const k = p(f, at, at + 16);
            return <span key={t} style={{ opacity: k, transform: `translateY(${(1 - k) * 20}px)`, fontSize: 60, fontWeight: 800, color: c }}>{t}</span>;
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ fontFamily, alignItems: "center", justifyContent: "flex-end", paddingBottom: 120, opacity: credits * (1 - end), textAlign: "center" }}>
        <div style={{ fontSize: 24, color: C.muted, letterSpacing: 6, textTransform: "uppercase" }}>Built by</div>
        <div style={{ fontSize: 40, color: C.ink, fontWeight: 700, marginTop: 14 }}>Akash Manjunath · Banu B B · Pragna S Bharadwaj · Sunil J Rathore</div>
        <div style={{ fontSize: 28, color: C.ink, marginTop: 22 }}>Guided by <b>Dr. Madhu B R</b></div>
        <div style={{ fontSize: 26, color: C.muted, marginTop: 10 }}>Department of Artificial Intelligence and Machine Learning · Jyothy Institute of Technology</div>
      </AbsoluteFill>
      <AbsoluteFill style={{ fontFamily, alignItems: "center", justifyContent: "center", opacity: p(f, 400, 420) }}>
        <div style={{ fontSize: 80, fontWeight: 800 }}><GText colors={[C.teal, C.blue, C.violet, C.pink]}>Thank you</GText></div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
