import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { C, FPS, UI, ease, fontFamily, mono, p } from "./theme";

// ---------- backgrounds and type ----------

export const Aurora: React.FC<{ hues?: string[]; dim?: number }> = ({ hues = [C.blue, C.teal], dim = 0 }) => {
  const f = useCurrentFrame();
  const blobs = hues.map((h, i) => {
    const a = f / (140 + i * 37) + i * 1.7;
    return { h, x: 50 + Math.sin(a) * 32, y: 50 + Math.cos(a * 1.3) * 28, s: 900 + i * 140 };
  });
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: "hidden" }}>
      {blobs.map((b, i) => (
        <div key={i} style={{ position: "absolute", left: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s, marginLeft: -b.s / 2, marginTop: -b.s / 2,
          borderRadius: "50%", background: b.h, opacity: 0.16, filter: "blur(180px)" }} />
      ))}
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)", backgroundSize: "34px 34px",
        maskImage: "radial-gradient(ellipse at center, black 20%, transparent 75%)" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 40%, rgba(3,5,12,${0.75 + dim}) 100%)` }} />
    </AbsoluteFill>
  );
};

export const GText: React.FC<{ children: React.ReactNode; colors: string[]; style?: React.CSSProperties }> = ({ children, colors, style }) => (
  <span style={{ backgroundImage: `linear-gradient(100deg, ${colors.join(", ")})`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", ...style }}>{children}</span>
);

export const Headline: React.FC<{ kicker: string; title: React.ReactNode; color: string; at?: number; align?: "left" | "center" }> = ({ kicker, title, color, at = 0, align = "left" }) => {
  const f = useCurrentFrame();
  const a = p(f, at, at + 20);
  const b = p(f, at + 6, at + 28);
  return (
    <div style={{ textAlign: align, fontFamily }}>
      <div style={{ opacity: a, transform: `translateY(${(1 - a) * 16}px)`, display: "inline-flex", alignItems: "center", gap: 12,
        color, fontSize: 24, fontWeight: 700, letterSpacing: 5, textTransform: "uppercase" }}>
        <span style={{ width: 34 * a, height: 3, background: color, borderRadius: 2 }} />{kicker}
      </div>
      <div style={{ opacity: b, transform: `translateY(${(1 - b) * 24}px)`, filter: `blur(${(1 - b) * 6}px)`, color: C.ink,
        fontSize: 62, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.05, marginTop: 10 }}>{title}</div>
    </div>
  );
};

export const Sfx: React.FC<{ src: string; at: number; volume?: number }> = ({ src, at, volume = 0.5 }) => (
  <Sequence from={Math.max(0, Math.round(at))} durationInFrames={90} layout="none"><Audio src={staticFile(`sfx/${src}.wav`)} volume={volume} /></Sequence>
);

// ---------- a device frame: tilts in, settles flat ----------

export const Frame: React.FC<{ children: React.ReactNode; width: number; at?: number; tilt?: number; label?: string; labelColor?: string }> = ({ children, width, at = 0, tilt = 14, label, labelColor = C.teal }) => {
  const f = useCurrentFrame();
  const s = spring({ frame: f - at, fps: FPS, config: { damping: 22, stiffness: 70 } });
  const h = (width * 9) / 16;
  return (
    <div style={{ width, height: h, position: "relative", perspective: 2400 }}>
      <div style={{ width, height: h, borderRadius: 18, overflow: "hidden", position: "relative",
        transform: `rotateX(${(1 - s) * tilt}deg) translateY(${(1 - s) * 120}px) scale(${0.92 + s * 0.08})`, opacity: Math.min(1, s * 1.4),
        boxShadow: "0 50px 140px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.10), 0 0 80px rgba(59,130,246,0.18)" }}>
        {children}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(120deg, rgba(255,255,255,0.07), transparent 35%)", pointerEvents: "none" }} />
      </div>
      {label ? (
        <div style={{ position: "absolute", top: -18, right: 26, opacity: p(f, at + 25, at + 40), fontFamily, fontSize: 20, fontWeight: 600,
          color: "#061018", background: labelColor, padding: "7px 16px", borderRadius: 999, boxShadow: "0 8px 30px rgba(0,0,0,0.4)" }}>{label}</div>
      ) : null}
    </div>
  );
};

// a real screenshot, shown whole; optional gentle push toward a point
export const Screen: React.FC<{ src: string; push?: [number, number, number, number]; ox?: number; oy?: number }> = ({ src, push, ox = 50, oy = 50 }) => {
  const f = useCurrentFrame();
  const s = push ? interpolate(f, [push[0], push[1]], [1, push[2]], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }) *
    interpolate(f, [push[3], push[3] + 25], [1, 1 / push[2]], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }) : 1;
  return <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "contain", background: UI.bg, transform: `scale(${s})`, transformOrigin: `${ox}% ${oy}%` }} />;
};

// ---------- the OSAIMA assistant, rebuilt 1:1 at 1600x900 ----------

export type Msg =
  | { kind: "user"; text: string; at: number }
  | { kind: "ai"; text: string; meta: string; at: number }
  | { kind: "files"; at: number; files: [string, string][] }
  | { kind: "approve"; at: number; text: string; clickAt?: number }
  | { kind: "plan"; at: number; steps: string[]; clickAt: number }
  | { kind: "ok"; at: number; text: string };

const Spark: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <span style={{ fontFamily: mono, fontWeight: 700, color: UI.teal, fontSize: size, lineHeight: 1 }}>&gt;_</span>
);

const Avatar = () => (
  <div style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(63,208,176,0.12)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Spark /></div>
);

const appear = (f: number, at: number) => {
  const a = spring({ frame: f - at, fps: FPS, config: { damping: 20, stiffness: 120 } });
  return { opacity: Math.min(1, a * 1.3), transform: `translateY(${(1 - a) * 22}px)` };
};

const Bubble: React.FC<{ m: Msg }> = ({ m }) => {
  const f = useCurrentFrame();
  if (f < m.at) return null;
  const st = appear(f, m.at);
  if (m.kind === "user") {
    return <div style={{ ...st, alignSelf: "flex-end", background: UI.panel2, color: UI.text, padding: "12px 18px", borderRadius: 16, fontSize: 19 }}>{m.text}</div>;
  }
  if (m.kind === "ai") {
    // thinking dots, then the answer
    if (f < m.at + 14) {
      return <div style={{ ...st, display: "flex", gap: 12, alignItems: "center" }}><Avatar />{[0, 1, 2].map((i) => (
        <span key={i} style={{ width: 9, height: 9, borderRadius: 9, background: UI.teal, opacity: 0.3 + 0.7 * Math.abs(Math.sin((f - i * 4) / 5)) }} />))}</div>;
    }
    return (
      <div style={{ ...appear(f, m.at + 14), display: "flex", gap: 14 }}>
        <Avatar />
        <div>
          <div style={{ color: UI.text, fontSize: 19, lineHeight: 1.5 }}>{m.text}</div>
          <div style={{ color: UI.muted, fontSize: 15, marginTop: 6, display: "flex", gap: 8, alignItems: "center" }}><Spark size={13} />{m.meta}</div>
        </div>
      </div>
    );
  }
  if (m.kind === "files") {
    return (
      <div style={{ ...st, marginLeft: 48, background: UI.panel, border: `1px solid ${UI.line}`, borderRadius: 14, padding: 16, width: 520 }}>
        <div style={{ color: UI.muted, fontSize: 15, marginBottom: 10 }}>Found {m.files.length} files in ~/Downloads</div>
        {m.files.map(([n, s], i) => (
          <div key={n} style={{ ...appear(f, m.at + 6 + i * 6), display: "flex", alignItems: "center", gap: 12, padding: "9px 6px", borderTop: i ? `1px solid ${UI.line}` : "none" }}>
            <div style={{ width: 30, height: 36, borderRadius: 5, background: "linear-gradient(160deg,#ef4444,#b91c1c)", color: "#fff", fontSize: 10, fontWeight: 800, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: 4 }}>PDF</div>
            <div style={{ flex: 1, color: UI.text, fontSize: 18 }}>{n}</div>
            <div style={{ color: UI.muted, fontSize: 16 }}>{s}</div>
            <div style={{ color: UI.teal, fontSize: 15, border: `1px solid ${UI.line}`, borderRadius: 8, padding: "3px 10px" }}>Open</div>
          </div>
        ))}
      </div>
    );
  }
  if (m.kind === "approve") {
    const done = m.clickAt !== undefined && f >= m.clickAt;
    const pressed = m.clickAt !== undefined ? Math.max(0, 1 - Math.abs(f - m.clickAt) / 5) : 0;
    return (
      <div style={{ ...st, marginLeft: 48, background: UI.panel, borderLeft: `4px solid ${UI.yellow}`, borderRadius: 12, padding: "16px 20px", width: 560 }}>
        <div style={{ color: UI.text, fontWeight: 700, fontSize: 19, display: "flex", gap: 10, alignItems: "center" }}><span style={{ color: UI.yellow }}>⛉</span>Needs your OK</div>
        <div style={{ color: UI.text, fontSize: 17, marginTop: 8, lineHeight: 1.5 }}>{m.text}</div>
        <div style={{ display: "flex", gap: 12, marginTop: 14 }}>
          <div style={{ background: done ? "#1f8f74" : UI.teal, color: "#04201a", fontWeight: 700, fontSize: 17, padding: "9px 18px", borderRadius: 10, transform: `scale(${1 - pressed * 0.08})`,
            boxShadow: done ? "none" : "0 0 0 3px rgba(63,208,176,0.25)" }}>{done ? "✓ Allowed" : "✓ Allow"}</div>
          <div style={{ color: UI.muted, fontSize: 17, padding: "9px 14px" }}>✕ Cancel</div>
        </div>
      </div>
    );
  }
  if (m.kind === "plan") {
    const pressed = Math.max(0, 1 - Math.abs(f - m.clickAt) / 5);
    return (
      <div style={{ ...st, marginLeft: 48, background: UI.panel, border: `1px solid ${UI.line}`, borderRadius: 14, padding: "16px 20px", width: 580 }}>
        <div style={{ color: UI.text, fontWeight: 700, fontSize: 19 }}>Plan · {m.steps.length} steps</div>
        {m.steps.map((s, i) => {
          const doneAt = m.clickAt + 12 + i * 16;
          const done = f >= doneAt;
          return (
            <div key={s} style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 12, color: UI.text, fontSize: 17 }}>
              <span style={{ width: 26, height: 26, borderRadius: 26, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800,
                background: done ? UI.teal : "transparent", color: done ? "#04201a" : UI.muted, border: done ? "none" : `1.5px solid ${UI.muted}`, transform: `scale(${done ? 1 + Math.max(0, 1 - (f - doneAt) / 6) * 0.3 : 1})` }}>{done ? "✓" : i + 1}</span>
              <span style={{ flex: 1 }}>{s}</span>
              <span style={{ color: UI.muted, fontSize: 14, border: `1px solid ${UI.line}`, borderRadius: 8, padding: "2px 8px" }}>reversible</span>
            </div>
          );
        })}
        <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
          {f < m.clickAt + 12 + m.steps.length * 16 ? (
            <div style={{ background: UI.teal, color: "#04201a", fontWeight: 700, fontSize: 17, padding: "9px 18px", borderRadius: 10, transform: `scale(${1 - pressed * 0.08})` }}>✓ Allow plan</div>
          ) : (
            <div style={{ ...appear(f, m.clickAt + 12 + m.steps.length * 16), color: UI.text, fontSize: 17, border: `1px solid ${UI.teal}`, padding: "8px 16px", borderRadius: 10 }}>↶ Undo the whole plan</div>
          )}
        </div>
      </div>
    );
  }
  return <div style={{ ...st, marginLeft: 48, color: UI.teal, fontSize: 18, fontWeight: 600 }}>✓ {m.text}</div>;
};

export const Assistant: React.FC<{ msgs: Msg[]; typing?: { text: string; from: number; cps?: number }; sendAt?: number; rail?: { cpu: number; mem: number; at: number } }> = ({ msgs, typing, sendAt, rail }) => {
  const f = useCurrentFrame();
  const n = typing ? Math.max(0, Math.min(typing.text.length, Math.floor((f - typing.from) * (typing.cps ?? 1.4)))) : 0;
  const sent = sendAt !== undefined && f >= sendAt;
  const shown = typing && !sent ? typing.text.slice(0, n) : "";
  const caret = Math.floor(f / 8) % 2 === 0;
  const flash = sendAt !== undefined ? Math.max(0, 1 - Math.abs(f - sendAt) / 6) : 0;
  const bar = (label: string, v: number, txt: string) => (
    <div style={{ marginTop: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: UI.muted }}><span>{label}</span><span style={{ color: UI.text }}>{txt}</span></div>
      <div style={{ height: 4, background: "rgba(255,255,255,0.08)", borderRadius: 3, marginTop: 6 }}><div style={{ width: `${v}%`, height: 4, background: UI.teal, borderRadius: 3 }} /></div>
    </div>
  );
  const r = rail ? p(f, rail.at, rail.at + 30) : 1;
  return (
    <div style={{ width: 1600, height: 900, background: UI.bg, fontFamily, position: "relative", overflow: "hidden" }}>
      {/* top bar */}
      <div style={{ height: 34, background: "#0a1220", display: "flex", alignItems: "center", padding: "0 14px", gap: 14, fontSize: 14, color: UI.text, borderBottom: `1px solid ${UI.line}` }}>
        <b style={{ fontFamily: mono, color: UI.teal }}>&gt;_</b><b>OSAIMA</b>
        <span style={{ background: UI.teal, color: "#04201a", borderRadius: 5, padding: "1px 8px", fontWeight: 700 }}>1</span>
        <span style={{ color: UI.muted }}>OSAIMA Assistant</span>
        <span style={{ flex: 1, textAlign: "center", fontWeight: 600 }}>Fri 23 Oct 06:09</span>
        <span style={{ color: UI.muted }}>AI: on this computer</span><span style={{ color: UI.muted }}>Online</span><span style={{ color: UI.muted }}>Sleep ok</span>
        <span style={{ background: UI.teal, color: "#04201a", borderRadius: 999, padding: "2px 12px", fontWeight: 700 }}>Controls</span>
      </div>
      <div style={{ position: "absolute", top: 34, left: 0, right: 0, bottom: 0, border: `1px solid rgba(63,208,176,0.35)`, margin: 8, borderRadius: 4 }}>
        <div style={{ height: 30, borderBottom: `1px solid ${UI.line}`, fontSize: 13, color: UI.muted, display: "flex", alignItems: "center", paddingLeft: 12 }}>OSAIMA Assistant</div>
        {/* conversation */}
        <div style={{ position: "absolute", left: 300, width: 700, top: 50, bottom: 150, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 22 }}>
          {msgs.map((m, i) => <Bubble key={i} m={m} />)}
        </div>
        {/* ask bar */}
        <div style={{ position: "absolute", left: 300, width: 700, bottom: 60, height: 62, borderRadius: 16, background: UI.panel,
          border: `1.5px solid ${typing && f >= typing.from - 10 && !sent ? UI.teal : UI.line}`, display: "flex", alignItems: "center", padding: "0 10px 0 18px", gap: 14,
          boxShadow: typing && f >= typing.from - 10 && !sent ? "0 0 0 5px rgba(63,208,176,0.12)" : "none" }}>
          <Spark size={20} />
          <div style={{ flex: 1, fontSize: 20, color: shown ? UI.text : UI.muted, whiteSpace: "nowrap", overflow: "hidden" }}>
            {shown || "Ask or tell your computer anything…"}{typing && f >= typing.from && !sent && caret ? <span style={{ color: UI.teal }}>|</span> : null}
          </div>
          <span style={{ color: UI.muted, fontSize: 18 }}>🎙</span>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: UI.teal, color: "#04201a", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 22,
            transform: `scale(${1 + flash * 0.18})`, boxShadow: `0 0 ${30 * flash}px ${UI.teal}` }}>↑</div>
        </div>
        <div style={{ position: "absolute", left: 300, bottom: 26, fontSize: 13, color: UI.muted }}>⛉ Asks before it changes anything</div>
        {/* right rail */}
        <div style={{ position: "absolute", right: 24, top: 50, width: 260, fontSize: 14, color: UI.muted }}>
          <div style={{ display: "flex", justifyContent: "space-between", letterSpacing: 1.5, fontWeight: 700 }}><span>THIS COMPUTER</span><span style={{ letterSpacing: 0, fontWeight: 400 }}>osaima</span></div>
          {bar("Processor", (rail ? rail.cpu : 17) * r, `${Math.round((rail ? rail.cpu : 17) * r)}%`)}
          {bar("Memory", (rail ? rail.mem : 16) * r, `${((rail ? rail.mem : 16) * r * 0.058).toFixed(1)} / 5.8 GB`)}
          {bar("Disk", 80, "1.1 GB free")}
          <div style={{ marginTop: 28, letterSpacing: 1.5, fontWeight: 700 }}>SUGGESTIONS</div>
          {["how is my system doing", "open the file manager", "what is using the most memory right now"].map((s) => (
            <div key={s} style={{ marginTop: 10, background: UI.panel, borderRadius: 10, padding: "8px 12px", color: UI.text, fontSize: 13 }}>{s}</div>
          ))}
          <div style={{ marginTop: 28, letterSpacing: 1.5, fontWeight: 700 }}>ROUTINES</div>
          <div style={{ marginTop: 16, letterSpacing: 1.5, fontWeight: 700 }}>ACTIVITY</div>
        </div>
      </div>
    </div>
  );
};

// ---------- 2D sprites: line icons that float, with a soft glow ----------
const ICON_PATHS: Record<string, string> = {
  folder: "M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  gear: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1",
  shield: "M12 2l8 3.5v6c0 5-3.5 9-8 10.5C7.5 20.5 4 16.5 4 11.5v-6zM8.5 12.5l2.5 2.5 4.5-5",
  chip: "M8 8h8v8H8zM4 10h4M4 14h4M16 10h4M16 14h4M10 4v4M14 4v4M10 16v4M14 16v4",
  lock: "M6 11h12v10H6zM9 11V7a3 3 0 016 0v4M12 15v3",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  window: "M3 5h18v14H3zM3 9h18M7 7h.5",
  bell: "M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4",
  wifi: "M2 9a15 15 0 0120 0M5.5 12.5a10 10 0 0113 0M9 16a5 5 0 016 0M12 19.5h.5",
  play: "M6 4l14 8-14 8z",
  clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
  terminal: "M3 5h18v14H3zM7 9l3 3-3 3M12 15h5",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  cpu: "M9 9h6v6H9zM5 5h14v14H5zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3",
  search: "M10 4a6 6 0 100 12 6 6 0 000-12zM14.5 14.5L20 20",
  undo: "M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3",
};
export const Icon: React.FC<{ name: string; size?: number; color?: string; stroke?: number; glow?: boolean }> = ({ name, size = 40, color = C.teal, stroke = 1.8, glow = true }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round"
    style={{ filter: glow ? `drop-shadow(0 0 ${size / 5}px ${color}99)` : undefined, display: "block" }}>
    <path d={ICON_PATHS[name] || ICON_PATHS.doc} />
  </svg>
);

// an icon that pops in, then floats and sways gently
export const Sprite: React.FC<{ name: string; x: number; y: number; size?: number; color?: string; at?: number; seed?: number; opacity?: number }> = ({ name, x, y, size = 56, color = C.teal, at = 0, seed = 0, opacity = 0.9 }) => {
  const f = useCurrentFrame();
  const k = spring({ frame: f - at, fps: FPS, config: { damping: 14, stiffness: 90 } });
  const fl = Math.sin((f + seed * 17) / 28) * 7, rot = Math.sin((f + seed * 9) / 50) * 5;
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: Math.min(1, k * 1.3) * opacity, transform: `translateY(${fl + (1 - k) * 30}px) rotate(${rot}deg) scale(${0.7 + 0.3 * k})` }}>
      <Icon name={name} size={size} color={color} />
    </div>
  );
};

// a loose constellation of dim sprites behind a scene, drifting slowly
export const IconField: React.FC<{ names?: string[]; at?: number; dim?: number }> = ({ names = ["folder", "gear", "shield", "chip", "wifi", "bolt", "window", "bell", "doc", "clock", "terminal", "lock"], at = 0, dim = 0.22 }) => {
  const f = useCurrentFrame();
  const pts = names.map((n, i) => ({ n, x: 120 + ((i * 587) % 1680), y: 90 + ((i * 331) % 880), s: 34 + (i % 4) * 10, c: i % 3 === 0 ? C.blue : i % 3 === 1 ? C.teal : C.cyan }));
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {pts.map((q, i) => (
        <div key={i} style={{ position: "absolute", left: q.x + Math.sin((f + i * 13) / 60) * 18, top: q.y + Math.cos((f + i * 7) / 70) * 14, opacity: dim * p(f, at + i * 3, at + 20 + i * 3) }}>
          <Icon name={q.n} size={q.s} color={q.c} glow={false} stroke={1.4} />
        </div>
      ))}
    </AbsoluteFill>
  );
};

// camera over a 1600x900 design: keyframes of [frame, scale, focusX, focusY] (focus in design px)
export const Camera: React.FC<{ keys: [number, number, number, number][]; width: number; children: React.ReactNode }> = ({ keys, width, children }) => {
  const f = useCurrentFrame();
  const fs = keys.map((k) => k[0]);
  const opt = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const, easing: ease };
  const s = interpolate(f, fs, keys.map((k) => k[1]), opt);
  const fx = interpolate(f, fs, keys.map((k) => k[2]), opt);
  const fy = interpolate(f, fs, keys.map((k) => k[3]), opt);
  const base = width / 1600;
  // keep the focus point at the frame centre, but never show outside the design
  const vw = 1600 / s, vh = 900 / s;
  const cx = Math.min(Math.max(fx, vw / 2), 1600 - vw / 2);
  const cy = Math.min(Math.max(fy, vh / 2), 900 - vh / 2);
  return (
    <div style={{ width, height: (width * 9) / 16, overflow: "hidden", position: "relative" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1600, height: 900, transformOrigin: "0 0",
        transform: `scale(${base}) scale(${s}) translate(${-(cx - vw / 2)}px, ${-(cy - vh / 2)}px)` }}>{children}</div>
    </div>
  );
};

// a mouse pointer that glides to a point and clicks
export const Pointer: React.FC<{ from: [number, number]; to: [number, number]; start: number; clickAt: number }> = ({ from, to, start, clickAt }) => {
  const f = useCurrentFrame();
  if (f < start) return null;
  const k = p(f, start, clickAt - 4);
  const x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k;
  const ring = f >= clickAt ? p(f, clickAt, clickAt + 14) : 0;
  return (
    <div style={{ position: "absolute", left: x, top: y, pointerEvents: "none", zIndex: 5 }}>
      {ring > 0 && ring < 1 ? <div style={{ position: "absolute", left: -30 * ring, top: -30 * ring, width: 60 * ring, height: 60 * ring, borderRadius: "50%", border: `3px solid ${UI.teal}`, opacity: 1 - ring }} /> : null}
      <svg width="30" height="30" viewBox="0 0 24 24" style={{ filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.6))" }}><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#fff" stroke="#111" strokeWidth="1.2" /></svg>
    </div>
  );
};

// key clicks while typing
export const TypingSfx: React.FC<{ from: number; chars: number; cps?: number }> = ({ from, chars, cps = 1.4 }) => {
  const out: React.ReactNode[] = [];
  for (let i = 0; i < chars; i += 2) out.push(<Sfx key={i} src="key" at={from + i / cps} volume={0.18} />);
  return <>{out}</>;
};
