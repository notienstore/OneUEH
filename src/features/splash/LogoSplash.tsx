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
 * Launch splash: the OneUEH logo pops up dead-center via flexbox (immune to viewport resize
 * or WebView2 frame expansion on startup), then glides precisely into `[data-logo-target]`
 * in the left rail or onboarding header.
 */
export function LogoSplash({ onDone }: { onDone: () => void }) {
  const logoRef = React.useRef<HTMLImageElement | null>(null);
  const [phase, setPhase] = React.useState<"intro" | "ready" | "fly">("intro");
  const [rect, setRect] = React.useState<Rect | null>(null);
  const [landed, setLanded] = React.useState(false);

  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.add("splash-active");
    const timers: number[] = [];
    let raf1 = 0;
    let raf2 = 0;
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
        const targetRect = el?.getBoundingClientRect();
        const originRect = logoRef.current?.getBoundingClientRect();

        if (el && targetRect && targetRect.width > 4 && targetRect.height > 4 && originRect) {
          const targetRadius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 8;
          // Step 1: lock flying image at exact current centered screen coordinates
          setRect({
            left: originRect.left,
            top: originRect.top,
            size: originRect.width,
            radius: 26,
          });
          setPhase("ready");

          // Step 2: on next paint, glide to the exact target bounding box
          raf1 = window.requestAnimationFrame(() => {
            raf2 = window.requestAnimationFrame(() => {
              if (cancelled) return;
              setRect({
                left: targetRect.left,
                top: targetRect.top,
                size: targetRect.width,
                radius: targetRadius,
              });
              setPhase("fly");
              timers.push(
                window.setTimeout(() => {
                  setLanded(true);
                  root.classList.remove("splash-active");
                  timers.push(window.setTimeout(finish, 180));
                }, FLY_MS)
              );
            });
          });
        } else if (performance.now() - t0 < TARGET_WAIT_MS) {
          timers.push(window.setTimeout(tryFly, 80));
        } else {
          // No logo target on screen (lock / update / embedded desktop shell): clean fade out in place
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
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      timers.forEach((t) => window.clearTimeout(t));
      root.classList.remove("splash-active");
    };
  }, [onDone]);

  const isDetached = phase === "ready" || (phase === "fly" && rect !== null);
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

      {/* Centered flex layout during intro — never drifts on resize or host frame expansion */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none"
        style={{
          opacity: flying && !rect ? 0 : 1,
          transition: "opacity 240ms ease-out",
        }}
      >
        <img
          ref={logoRef}
          src="/oneueh-logo.png"
          alt=""
          draggable={false}
          className={!isDetached && !flying ? "animate-scale-in" : ""}
          style={{
            width: LOGO_SIZE,
            height: LOGO_SIZE,
            borderRadius: 26,
            objectFit: "cover",
            boxShadow: "0 12px 28px rgba(0, 0, 0, 0.14)",
            opacity: isDetached || landed ? 0 : 1,
          }}
        />
        <div
          className="font-sans text-[22px] font-bold tracking-tight text-primary-text leading-none"
          style={{
            opacity: flying ? 0 : 1,
            transition: "opacity 240ms ease-out",
          }}
        >
          One<span className="text-ueh-gold-text">UEH</span>
        </div>
      </div>

      {/* Detached flying logo rendered at exact screen rects for 0px landing delta */}
      {isDetached && rect && (
        <img
          src="/oneueh-logo.png"
          alt=""
          draggable={false}
          style={{
            position: "fixed",
            left: rect.left,
            top: rect.top,
            width: rect.size,
            height: rect.size,
            borderRadius: rect.radius,
            objectFit: "cover",
            boxShadow: flying ? "0 1px 2px rgba(0,0,0,0.06)" : "0 12px 28px rgba(0,0,0,0.14)",
            opacity: landed ? 0 : 1,
            transition: flying
              ? `left ${FLY_MS}ms cubic-bezier(0.65,0,0.35,1), top ${FLY_MS}ms cubic-bezier(0.65,0,0.35,1), width ${FLY_MS}ms cubic-bezier(0.65,0,0.35,1), height ${FLY_MS}ms cubic-bezier(0.65,0,0.35,1), border-radius ${FLY_MS}ms ease, box-shadow ${FLY_MS}ms ease, opacity 160ms ease-out`
              : "none",
          }}
        />
      )}
    </div>
  );
}
