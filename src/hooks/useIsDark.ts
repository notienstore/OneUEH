import React from "react";
import { useAppStore } from "@/store/useAppStore";

export function useIsDark(): boolean {
  const theme = useAppStore((s) => s.config.preferences.theme);
  const [systemDark, setSystemDark] = React.useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false
  );

  React.useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  return theme === "dark" ? true : theme === "light" ? false : systemDark;
}
