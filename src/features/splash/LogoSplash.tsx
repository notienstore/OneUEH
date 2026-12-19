import React from "react";

const INTRO_MS = 950;
const FLY_MS = 760;
const TARGET_WAIT_MS = 700;
const LOGO_SIZE = 116;

interface Rect {
  left: number;
  top: number;
  size: number;
  radius: number;
}

/**
 * Launch splash: the OneUEH logo pops up in the middle of the screen,
 * then shrinks and glides into the real logo (`[data-logo-target]`) in the left rail
 * (or the welcome header on first run). Plays on every launch, first-run included.
 */
export function LogoSplash({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = React.useState<"intro" | "fly">("intro");
  const [rect, setRect] = React.useState<Rect>(() => ({
    left: (window.innerWidth - LOGO_SIZE) / 2,
    top: (window.innerHeight - LOGO_SIZE) / 2 - 14,
    size: LOGO_SIZE,
    radius: 28,
  }));
  const [landed, setLanded] = React.useState(false);

  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.add("splash-active");
    const timers: number[] = [];
    let cancelled = false;

    const finish = () => {
      root.classList.remove("splash-active");
      if (!cancelled) onDone();
    };

    const startFly = () => {
      const t0 = performance.now();
      const tryFly = () => {
        if (cancelled) return;
        const el = document.querySelector<HTMLElement>("[data-logo-target]");
        const r = el?.getBoundingClientRect();
        if (el && r && r.width > 4 && r.height > 4) {
          const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 10;
          setRect({ left: r.left, top: r.top, size: r.width, radius });
          setPhase("fly");
          timers.push(
            window.setTimeout(() => {
              setLanded(true);
              root.classList.remove("splash-active");
              timers.push(window.setTimeout(finish, 180));
            }, FLY_MS)
          );
        } else if (performance.now() - t0 < TARGET_WAIT_MS) {
          timers.push(window.setTimeout(tryFly, 80));
        } else {
          // No logo on screen (lock / update screen): simply fade out
          setPhase("fly");
          setLanded(true);
          timers.push(window.setTimeout(finish, 320));
        }
      };
      tryFly();
    };

    timers.push(window.setTimeout(startFly, INTRO_MS));
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
      root.classList.remove("splash-active");
    };
  }, [onDone]);

  const flying = phase === "fly";

  return (
    <div
      className="fixed inset-0 z-[2000] select-none"
      style={{ pointerEvents: landed ? "none" : "auto" }}
      aria-hidden="true"
    >
      {/* Backdrop fades while the logo glides away */}
      <div
        className="absolute inset-0 bg-background"
        style={{
          opacity: flying ? 0 : 1,
          transition: `opacity ${FLY_MS - 120}ms ease-out ${flying ? 120 : 0}ms`,
        }}
      />

      {/* Wordmark under the centered logo */}
      <div
        className="absolute left-0 right-0 text-center font-heading text-[22px] font-bold tracking-tight text-foreground"
        style={{
          top: window.innerHeight / 2 + LOGO_SIZE / 2 - 4,
          opacity: flying ? 0 : 1,
          transition: "opacity 260ms ease-out",
        }}
      >
        One<span className="text-[#F26F33]">UEH</span>
      </div>

      <img
        src="/oneueh-logo.png"
        alt=""
        draggable={false}
        className={flying ? "" : "animate-scale-in"}
        style={{
          position: "absolute",
          left: rect.left,
          top: rect.top,
          width: rect.size,
          height: rect.size,
          borderRadius: rect.radius,
          objectFit: "cover",
          boxShadow: flying ? "0 1px 2px rgba(15,23,42,0.08)" : "0 18px 40px -12px rgba(0,95,105,0.35)",
          opacity: landed ? 0 : 1,
          transition: flying
            ? `left ${FLY_MS}ms cubic-bezier(0.65,0,0.35,1), top ${FLY_MS}ms cubic-bezier(0.65,0,0.35,1), width ${FLY_MS}ms cubic-bezier(0.65,0,0.35,1), height ${FLY_MS}ms cubic-bezier(0.65,0,0.35,1), border-radius ${FLY_MS}ms ease, box-shadow ${FLY_MS}ms ease, opacity 160ms ease-out`
            : undefined,
        }}
      />
    </div>
  );
}
