import React from "react";
import { ArrowRight, Globe, Search } from "lucide-react";
import { PortalIcon } from "@/components/PortalIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAppStore } from "@/store/useAppStore";

const QUICK_SITES = [
  { label: "Google", url: "https://www.google.com", icon: "Globe" },
  { label: "YouTube", url: "https://www.youtube.com", icon: "Laptop" },
  { label: "Scholar", url: "https://scholar.google.com", icon: "BookOpen" },
  { label: "ChatGPT", url: "https://chatgpt.com", icon: "Sparkles" },
  { label: "Canva", url: "https://www.canva.com", icon: "Lightbulb" },
  { label: "GitHub", url: "https://github.com", icon: "Cpu" },
];

export function NewTabView({ tabId }: { tabId: string }) {
  const { navigateTab, setRoute } = useAppStore();
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    inputRef.current?.focus();
  }, [tabId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    void navigateTab(tabId, query);
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-6 pb-16 overflow-y-auto">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex flex-col items-center text-center gap-2">
          <Globe className="h-7 w-7 text-muted-foreground" />
          <h1 className="font-sans text-[20px] font-bold tracking-tight text-foreground">
            Tab mới
          </h1>
          <p className="text-xs text-muted-foreground">
            Nhập URL hoặc từ khóa tìm kiếm Google.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="URL hoặc từ khóa..."
              className="h-10 pl-10 pr-4 text-sm"
            />
          </div>
          <Button type="submit" size="lg" className="shrink-0" disabled={!query.trim()}>
            Mở
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
          {QUICK_SITES.map((site) => (
            <button
              key={site.url}
              type="button"
              onClick={() => void navigateTab(tabId, site.url)}
              className="group flex flex-col items-center justify-center gap-1.5 rounded-md py-3 px-2 hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
              title={site.url}
            >
              <PortalIcon name={site.icon} className="h-6 w-6 transition-transform duration-150 group-hover:scale-[1.06]" />
              <span className="text-[11.5px] font-medium text-muted-foreground group-hover:text-foreground truncate w-full text-center">
                {site.label}
              </span>
            </button>
          ))}
        </div>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={() => setRoute("home")}
            className="rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
          >
            ← Không gian UEH
          </button>
        </div>
      </div>
    </div>
  );
}
