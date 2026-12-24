import { useEffect, useRef } from "react";
import "./fonts.css";
import { Edges } from "./game/edges";
import { Game } from "./game/engine";
import { loadFonts, type Face } from "./game/fonts";

const KEYS_PREVENT = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"]);

declare global {
  interface Window {
    /** Called by the Android app for its Back button; false means "leave the game". */
    dabbanaBack?: () => boolean;
  }
}

export default function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef<HTMLCanvasElement>(null);
  const soilRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    const sky = skyRef.current;
    const soil = soilRef.current;
    if (!canvas || !host || !sky || !soil) return;

    const onStyle = ({ family, scale, legible }: Face) => {
      rootRef.current?.style.setProperty("--style-font", `"${family}"`);
      rootRef.current?.style.setProperty("--style-scale", String(scale));
      // small headings, for a font that only reads well when it is large
      rootRef.current?.style.setProperty("--small-font", `"${legible ? "Cairo" : family}"`);
      rootRef.current?.style.setProperty("--small-scale", String(legible ? 1 : scale));
    };
    const game = new Game(canvas, onStyle, new Edges(sky, soil));
    // the canvas text is painted once and kept, so paint it again when the bundled fonts are ready
    void loadFonts().then(() => game.fontReady());

    const fit = () => game.resize(host.clientWidth, host.clientHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(host);

    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser/OS shortcuts (Ctrl+F, Ctrl+P…) alone
      if (KEYS_PREVENT.has(e.code)) e.preventDefault();
      game.key(e.code, e.repeat);
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return; // left click, touch or pen tip only
      e.preventDefault();
      game.pointerDown(e.clientX, e.clientY);
    };
    const onMove = (e: PointerEvent) => game.pointerMove(e.clientX, e.clientY);
    const onBlur = () => game.blur();
    const onVis = () => {
      if (document.hidden) game.blur();
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    window.dabbanaBack = () => game.back();
    game.start();

    return () => {
      game.destroy();
      ro.disconnect();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      delete window.dabbanaBack;
    };
  }, []);

  return (
    <div
      ref={rootRef}
      dir="rtl"
      className="game-root select-none text-white"
      style={{
        fontFamily: '"Cairo","Segoe UI",Tahoma,system-ui,sans-serif',
        background: "linear-gradient(180deg,#1d1840 0%,#4a2a63 45%,#b4506a 100%)",
      }}
    >
      <aside className="game-side w-64 shrink-0 flex-col justify-center gap-5 p-6 lg:flex!">
        <div>
          <h1 dir="ltr" className="text-right style-font [--size:1.8rem] font-extrabold leading-tight text-amber-100 drop-shadow-[0_0_12px_rgba(255,190,110,0.6)]">
            Flappy Anything
          </h1>
          <p className="mt-1 text-sm text-rose-100/85">عدّي بين المواسير والعمارات والكريستال والأبراج من غير ما تتخبط يا معلّم!</p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-black/25 p-4 text-sm">
          <h2 className="style-font style-font-small mb-3 text-amber-200">التحكّم</h2>
          <ul className="space-y-2 text-rose-50">
            <Row k="Space / ↑ / W" v="رفرفة" />
            <Row k="كليك / لمسة" v="رفرفة" />
            <Row k="P / Esc" v="وقفة" />
            <Row k="M" v="الصوت" />
            <Row k="F / F11" v="ملء الشاشة" />
            <Row k="T / ← →" v="غيّر الستايل" />
          </ul>
        </div>
      </aside>

      <main ref={hostRef} className="game-stage">
        <canvas ref={skyRef} className="game-edge" />
        <canvas ref={canvasRef} className="lg:rounded-2xl lg:shadow-[0_0_36px_rgba(255,150,90,0.4)]" />
        <canvas ref={soilRef} className="game-edge game-edge-below" />
      </main>

      <aside className="game-side w-64 shrink-0 flex-col justify-center gap-5 p-6 lg:flex!">
        <div className="rounded-2xl border border-white/15 bg-black/25 p-4 text-sm">
          <h2 className="style-font style-font-small mb-3 text-amber-200">الميداليات</h2>
          <ul className="space-y-2">
            <Medal c="#d98d52" n="برونزية" s={10} />
            <Medal c="#d5dbe6" n="فضية" s={20} />
            <Medal c="#ffd34d" n="ذهبية" s={30} />
            <Medal c="#b48cff" n="ملكية" s={40} />
          </ul>
        </div>
        <div className="rounded-2xl border border-emerald-300/25 bg-emerald-300/10 p-4 text-sm text-emerald-50">
          <div className="font-extrabold">بتشتغل من غير نت 100%</div>
          <div className="mt-1 text-emerald-50/80">أحسن نتيجة بتتسجّل على جهازك.</div>
        </div>
      </aside>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="text-rose-100/90">{v}</span>
      <kbd dir="ltr" className="rounded-md border border-white/25 bg-white/10 px-2 py-0.5 font-mono text-xs">
        {k}
      </kbd>
    </li>
  );
}

function Medal({ c, n, s }: { c: string; n: string; s: number }) {
  return (
    <li className="flex items-center gap-3">
      <span className="h-4 w-4 rounded-full" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />
      <span className="flex-1 text-rose-50">{n}</span>
      <span className="font-mono text-xs text-amber-200">{s}+</span>
    </li>
  );
}
