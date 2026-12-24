import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Director, FPS, TOTAL_FRAMES, OUT_W, OUT_H, PREVIEW_W, PREVIEW_H } from "./engine/director";
import { SHOTS } from "./engine/timeline";
import { buildSourceZip, download, timelineJSON } from "./engine/exporter";

declare global {
  interface Window {
    __ready?: boolean;
    __renderFrame?: (n: number, w?: number) => void;
  }
}

const CHECKS: { label: string; frame: number; note: string }[] = [
  { label: "First contact + red handprint", frame: 62, note: "Gloved hand closes on ankle; mark flashes on contact" },
  { label: "Handprint hold", frame: 85, note: "Short hold after the mark" },
  { label: "Bunty marked (wrist)", frame: Math.round(54.2 * FPS), note: "Seeker catches wrist; red mark at contact" },
  { label: "Maya recognition (pendant)", frame: Math.round(73.8 * FPS), note: "Mask off, yellow star pendant" },
  { label: "Leo recognises Maya", frame: Math.round(76.6 * FPS), note: "Reaction before Mom pulls him back" },
  { label: "Maya's failed touch", frame: Math.round(90.5 * FPS), note: "Hand near Leo, no skin contact" },
  { label: "Torn sleeve only", frame: Math.round(92.2 * FPS), note: "Sleeve in Maya's hand, no mark on Leo" },
  { label: "Bunty sunrise disappearance", frame: Math.round(100.1 * FPS), note: "Clean dissolve in first sunlight" },
  { label: "Empty space beat", frame: Math.round(101.4 * FPS), note: "Packet on floor, Leo reaches" },
  { label: "Children alive beyond fence", frame: Math.round(105.5 * FPS), note: "Maya, Bunty, red-coat girl with star clip" },
  { label: "Final curtain close", frame: Math.round(117.9 * FPS), note: "Curtains shut before Maya arrives" },
  { label: "Last frame before black", frame: Math.round(118.6 * FPS), note: "Leo's hand strikes the window" },
];

const tc = (f: number) => {
  const s = f / FPS;
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}.${String(Math.floor((s % 1) * 100)).padStart(2, "0")}`;
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dirRef = useRef<Director | null>(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [phone, setPhone] = useState(true);
  const [guides, setGuides] = useState(false);
  const [busy, setBusy] = useState("");
  const frameRef = useRef(0);
  const shot = useMemo(() => SHOTS.find((s) => frame / FPS >= s.t0 - 1e-6 && frame / FPS < s.t1 - 1e-6) ?? SHOTS[SHOTS.length - 1], [frame]);

  const draw = useCallback((f: number) => {
    const d = dirRef.current;
    if (!d) return;
    d.renderFrame(f);
  }, []);

  useEffect(() => {
    const c = canvasRef.current!;
    const d = new Director(c);
    dirRef.current = d;
    const qs = new URLSearchParams(location.search);
    const qf = qs.get("frame");
    (window as unknown as { __setCam: (c: unknown) => void }).__setCam = (c) => {
      d.debugCam = c as never;
    };
    window.__renderFrame = (n: number, w = PREVIEW_W) => {
      d.setSize(w, Math.round((w * 16) / 9));
      d.renderFrame(n);
    };
    if (qf !== null) {
      const w = parseInt(qs.get("w") ?? "720");
      d.setSize(w, Math.round((w * 16) / 9));
      d.renderFrame(parseInt(qf));
      frameRef.current = parseInt(qf);
      setFrame(parseInt(qf));
    } else d.renderFrame(0);
    window.__ready = true;
  }, []);

  useEffect(() => {
    draw(frame);
    frameRef.current = frame;
  }, [frame, draw]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const start = performance.now();
    const f0 = frameRef.current >= TOTAL_FRAMES - 1 ? 0 : frameRef.current;
    const loop = (now: number) => {
      const f = f0 + Math.floor(((now - start) / 1000) * FPS);
      if (f >= TOTAL_FRAMES - 1) {
        setFrame(TOTAL_FRAMES - 1);
        setPlaying(false);
        return;
      }
      if (f !== frameRef.current) setFrame(f);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.code === "Space") {
        e.preventDefault();
        setPlaying((p) => !p);
      }
      if (e.code === "ArrowRight") setFrame((f) => Math.min(TOTAL_FRAMES - 1, f + (e.shiftKey ? 10 : 1)));
      if (e.code === "ArrowLeft") setFrame((f) => Math.max(0, f - (e.shiftKey ? 10 : 1)));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const jump = (f: number) => {
    setPlaying(false);
    setFrame(Math.max(0, Math.min(TOTAL_FRAMES - 1, f)));
  };

  const savePNG = async () => {
    const d = dirRef.current!;
    setBusy("Rendering 1440×2560 frame…");
    await new Promise((r) => setTimeout(r, 30));
    d.setSize(OUT_W, OUT_H);
    d.renderFrame(frame);
    const blob: Blob = await new Promise((res) => canvasRef.current!.toBlob((b) => res(b!), "image/png"));
    download(blob, `ep05_frame_${String(frame).padStart(5, "0")}_1440x2560.png`);
    d.setSize(PREVIEW_W, PREVIEW_H);
    d.renderFrame(frame);
    setBusy("");
  };

  const record = async (w: number) => {
    const d = dirRef.current!;
    const c = canvasRef.current!;
    setPlaying(false);
    setBusy(`Recording ${w}×${Math.round((w * 16) / 9)} WebM in real time (1:59)…`);
    d.setSize(w, Math.round((w * 16) / 9));
    const stream = (c as HTMLCanvasElement).captureStream(0);
    const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
    const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm", videoBitsPerSecond: w > 800 ? 24_000_000 : 8_000_000 });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((r) => (rec.onstop = () => r()));
    rec.start();
    const t0 = performance.now();
    for (let f = 0; f < TOTAL_FRAMES; f++) {
      d.renderFrame(f);
      track.requestFrame?.();
      if (f % 15 === 0) setFrame(f);
      const wait = t0 + ((f + 1) * 1000) / FPS - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
    rec.stop();
    await done;
    download(new Blob(chunks, { type: "video/webm" }), `ep05_${w}x${Math.round((w * 16) / 9)}_silent.webm`);
    d.setSize(PREVIEW_W, PREVIEW_H);
    setFrame(0);
    d.renderFrame(0);
    setBusy("");
  };

  const zip = async () => {
    setBusy("Building source ZIP…");
    const blob = await buildSourceZip();
    download(blob, "episode05-source.zip");
    setBusy("");
  };

  const qs = typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
  const bare = qs?.has("frame");
  if (bare) {
    return (
      <div style={{ background: "#000" }}>
        <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "auto" }} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 flex flex-col lg:flex-row gap-4 p-3 lg:p-5 font-sans">
      <div className="flex flex-col items-center gap-3 lg:w-[460px] shrink-0">
        <div className="text-center">
          <h1 className="text-lg font-semibold tracking-wide text-amber-200">Episode 05 · The Children Who Disappear</h1>
          <p className="text-xs text-neutral-400">Silent 3D animation · 9:16 · {FPS} fps · 1:59 · 1440×2560 master</p>
        </div>
        <div className="relative bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-neutral-800" style={{ width: phone ? 300 : 405, aspectRatio: "9/16" }}>
          <canvas ref={canvasRef} className="w-full h-full block" />
          {guides && (
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-x-[5%] inset-y-[6%] border border-cyan-300/50" />
              <div className="absolute left-1/2 top-0 bottom-0 border-l border-cyan-300/20" />
              <div className="absolute top-1/2 left-0 right-0 border-t border-cyan-300/20" />
            </div>
          )}
          {busy && <div className="absolute inset-x-0 bottom-0 bg-black/80 text-[11px] p-2 text-center text-amber-200">{busy}</div>}
        </div>
        <div className="w-full max-w-[420px] space-y-2">
          <input type="range" min={0} max={TOTAL_FRAMES - 1} value={frame} onChange={(e) => jump(parseInt(e.target.value))} className="w-full accent-amber-400" aria-label="frame scrubber" />
          <div className="flex items-center justify-between text-xs tabular-nums text-neutral-400">
            <span>{tc(frame)}</span>
            <span className="flex items-center gap-1">
              frame
              <input
                type="number"
                min={0}
                max={TOTAL_FRAMES - 1}
                value={frame}
                onChange={(e) => jump(parseInt(e.target.value || "0"))}
                className="w-16 bg-neutral-900 border border-neutral-700 rounded px-1 py-0.5 text-right text-neutral-100"
              />
              / {TOTAL_FRAMES - 1}
            </span>
            <span>1:59.00</span>
          </div>
          <div className="flex items-center justify-center gap-2">
            <button className="btn" onClick={() => jump(frame - 10)}>«10</button>
            <button className="btn" onClick={() => jump(frame - 1)}>‹1</button>
            <button className="btn play font-semibold w-24" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</button>
            <button className="btn" onClick={() => jump(frame + 1)}>1›</button>
            <button className="btn" onClick={() => jump(frame + 10)}>10»</button>
          </div>
          <div className="flex flex-wrap gap-2 justify-center text-xs">
            <label className="flex items-center gap-1"><input type="checkbox" checked={phone} onChange={(e) => setPhone(e.target.checked)} /> phone-size review</label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> safe-area guides</label>
          </div>
          <div className="text-center text-[11px] text-neutral-500">Space play/pause · ←/→ frame · Shift = 10 frames · muted by design (no audio track)</div>
        </div>
        <div className="w-full max-w-[420px] grid grid-cols-2 gap-2 text-xs">
          <button className="btn" onClick={zip}>⬇ Source ZIP</button>
          <button className="btn" onClick={() => download(new Blob([JSON.stringify(timelineJSON(), null, 2)], { type: "application/json" }), "timeline.json")}>⬇ timeline.json</button>
          <button className="btn" onClick={savePNG}>⬇ Frame PNG 1440×2560</button>
          <button className="btn" onClick={() => record(PREVIEW_W)}>⏺ Record WebM 720×1280</button>
          <button className="btn col-span-2" onClick={() => record(OUT_W)}>⏺ Record WebM 1440×2560 (heavy)</button>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-3">
          <div className="text-xs uppercase tracking-widest text-amber-300/80">Now playing</div>
          <div className="text-base font-medium">{shot.name}</div>
          <div className="text-sm text-neutral-400">{shot.beat}</div>
          <div className="text-xs text-neutral-500 mt-1">shot {shot.id} · frames {Math.round(shot.t0 * FPS)}–{Math.min(TOTAL_FRAMES, Math.round(shot.t1 * FPS)) - 1} · set {shot.set} · light {shot.light}</div>
        </div>

        <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-3">
          <div className="text-sm font-semibold mb-2">Muted phone-size validation checkpoints</div>
          <div className="grid sm:grid-cols-2 gap-2">
            {CHECKS.map((c) => (
              <button key={c.label} onClick={() => jump(c.frame)} className={`text-left rounded border px-2 py-1.5 text-xs hover:bg-neutral-800 ${Math.abs(frame - c.frame) < 8 ? "border-amber-400 bg-neutral-800" : "border-neutral-700"}`}>
                <div className="font-medium text-neutral-100">{c.label}</div>
                <div className="text-neutral-400">{tc(c.frame)} · f{c.frame} — {c.note}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-neutral-800 bg-neutral-900/60 p-3">
          <div className="text-sm font-semibold mb-2">Shot list ({SHOTS.length} setups)</div>
          <div className="max-h-[420px] overflow-auto divide-y divide-neutral-800">
            {SHOTS.map((s) => (
              <button key={s.id} onClick={() => jump(Math.round(s.t0 * FPS))} className={`w-full text-left py-1.5 px-1 text-xs flex gap-2 hover:bg-neutral-800 ${s.id === shot.id ? "bg-neutral-800" : ""}`}>
                <span className="w-20 shrink-0 tabular-nums text-neutral-500">{tc(Math.round(s.t0 * FPS))}</span>
                <span className="flex-1"><span className="text-neutral-100">{s.name}</span> <span className="text-neutral-500">— {s.beat}</span></span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <style>{`.btn{background:#262626;border:1px solid #404040;border-radius:8px;padding:6px 10px;font-size:12px}.btn:hover{background:#333}.btn.play{background:#f59e0b;color:#000;border-color:#f59e0b}.btn.play:hover{background:#fbbf24}`}</style>
    </div>
  );
}
