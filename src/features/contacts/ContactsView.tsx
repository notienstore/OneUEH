import React from "react";
import { ChevronDown, Copy, ExternalLink, Search, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeroHeader } from "@/components/ui/PageHeroHeader";
import { Card } from "@/components/ui/card";
import {
  CONTACT_GROUPS,
  UEH_CONTACTS,
  UEH_MAIN_SWITCHBOARD,
  type ContactGroupId,
  type DepartmentContact,
} from "@/catalog/uehContacts";
import { ipcOpenExternal } from "@/lib/tauriApi";
import { cn, normalizeSearchText } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

function copyText(value: string, label: string) {
  void navigator.clipboard?.writeText(value).then(
    () => toast.success(`Đã sao chép ${label}: ${value}`),
    () => toast.error("Không thể sao chép vào clipboard")
  );
}

function matchesQuery(dept: DepartmentContact, q: string): boolean {
  if (!q) return true;
  const hay = normalizeSearchText(
    [
      dept.name,
      dept.purpose,
      dept.leader ?? "",
      dept.email ?? "",
      dept.phone ?? "",
      dept.address ?? "",
      ...(dept.keywords ?? []),
      ...(dept.subItems ?? []).flatMap((s) => [s.role, s.person ?? "", s.email ?? "", s.phone ?? "", s.note ?? ""]),
    ].join(" ")
  );
  return hay.includes(q);
}

export function ContactsView() {
  const { setRoute } = useAppStore();
  const [groupFilter, setGroupFilter] = React.useState<"all" | ContactGroupId>("all");
  const [query, setQuery] = React.useState("");
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => new Set(["ban-dao-tao", "dsa"]));

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const normQ = normalizeSearchText(query.trim());

  const visibleGroups = CONTACT_GROUPS.filter(
    (g) => groupFilter === "all" || g.id === groupFilter
  )
    .map((g) => ({
      ...g,
      items: UEH_CONTACTS.filter((d) => d.groupId === g.id && matchesQuery(d, normQ)),
    }))
    .filter((g) => g.items.length > 0);

  const totalMatches = visibleGroups.reduce((acc, g) => acc + g.items.length, 0);

  return (
    <div className="h-full overflow-y-auto custom-scrollbar">
      <div className="mx-auto max-w-3xl px-6 pb-12 pt-4 space-y-5">
        <PageHeroHeader
          title="Liên hệ phòng ban"
          breadcrumbs={[
            { label: "Trang chủ", onClick: () => setRoute("home") },
            { label: "Liên hệ phòng ban" },
          ]}
          onHomeClick={() => setRoute("home")}
        >
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm phòng, email, phụ trách..."
              className="flex h-8 w-full rounded-[8px] border border-border bg-surface pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground/75 focus:outline-none focus:border-primary focus:ring-2 focus:ring-ring/15 transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label="Xóa tìm kiếm"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </PageHeroHeader>

        {/* Quiet unboxed central switchboard line */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
          <span>
            Tổng đài chung:{" "}
            <button
              type="button"
              onClick={() => copyText(UEH_MAIN_SWITCHBOARD.phone, "SĐT")}
              className="font-mono font-semibold text-foreground hover:text-primary transition-colors cursor-pointer"
            >
              {UEH_MAIN_SWITCHBOARD.phone}
            </button>
          </span>
          <span className="text-border">·</span>
          <button
            type="button"
            onClick={() => copyText(UEH_MAIN_SWITCHBOARD.email, "email")}
            className="font-mono text-primary hover:underline cursor-pointer"
          >
            {UEH_MAIN_SWITCHBOARD.email}
          </button>
          <span className="text-border">·</span>
          <button
            type="button"
            onClick={() => void ipcOpenExternal(UEH_MAIN_SWITCHBOARD.supportUrl)}
            className="inline-flex items-center gap-1 hover:text-primary transition-colors cursor-pointer"
          >
            <span>hotro.ueh.edu.vn</span>
            <ExternalLink className="h-3 w-3" />
          </button>
        </div>

        {/* Underline filter tabs — zero pill chips */}
        <nav
          className="flex items-center gap-5 border-b border-border overflow-x-auto scrollbar-hide"
          aria-label="Lọc theo nhóm phòng ban"
        >
          {(
            [
              { id: "all", shortLabel: "Tất cả" },
              ...CONTACT_GROUPS.map((g) => ({ id: g.id, shortLabel: g.shortLabel })),
            ] as Array<{ id: "all" | ContactGroupId; shortLabel: string }>
          ).map((tab) => {
            const active = groupFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroupFilter(tab.id)}
                className={cn(
                  "whitespace-nowrap pb-2.5 text-[12.5px] font-medium border-b-2 -mb-px transition-colors cursor-pointer",
                  active
                    ? "border-primary text-foreground font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </nav>

        {totalMatches === 0 ? (
          <p className="py-16 text-center text-xs text-muted-foreground">
            Không tìm thấy phòng ban phù hợp với “{query.trim()}”.
          </p>
        ) : (
          <div className="space-y-6">
            {visibleGroups.map((group) => (
              <section key={group.id} className="space-y-2">
                {/* Tier 1 — UEH brand color typography heading (zero badge box) */}
                <h2 className="flex items-baseline gap-2 px-1 font-heading text-[13.5px] font-bold tracking-tight">
                  <span className="font-mono text-[11.5px] text-[#F26F33] dark:text-[#F58B55]">
                    {group.num}
                  </span>
                  <span className="text-[#C94E16] dark:text-[#F58B55]">{group.label}</span>
                </h2>

                <Card className="divide-y divide-border-soft px-5">
                  {group.items.map((dept) => {
                    const hasSubs = !!dept.subItems && dept.subItems.length > 0;
                    const isOpen = hasSubs && (normQ.length > 0 || expandedIds.has(dept.id));
                    return (
                      <div key={dept.id} className="py-3.5">
                        {/* Tier 2 — Department row */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => (hasSubs ? toggleExpand(dept.id) : undefined)}
                                className={cn(
                                  "text-left text-[13.5px] font-semibold text-foreground leading-snug",
                                  hasSubs && "hover:text-primary cursor-pointer transition-colors"
                                )}
                              >
                                {dept.name}
                              </button>
                              {dept.website && (
                                <button
                                  type="button"
                                  onClick={() => void ipcOpenExternal(dept.website!)}
                                  className="text-muted-foreground/60 hover:text-primary transition-colors cursor-pointer shrink-0"
                                  title={`Mở ${dept.website}`}
                                  aria-label={`Mở trang ${dept.name}`}
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                            <p className="text-[11.5px] text-muted-foreground leading-snug">
                              {dept.purpose}
                            </p>
                            {dept.leader && (
                              <p className="text-[11.5px] text-foreground/80 leading-snug">
                                <span className="text-muted-foreground">Phụ trách:</span>{" "}
                                {dept.leader}
                              </p>
                            )}
                            {dept.address && (
                              <p className="text-[11px] text-muted-foreground/85 leading-snug">
                                {dept.address}
                              </p>
                            )}
                          </div>

                          {/* Right column — bare clickable copy contacts + expand chevron */}
                          <div className="flex sm:flex-col items-start sm:items-end gap-x-3 gap-y-1 shrink-0 text-[11.5px]">
                            {dept.email && (
                              <button
                                type="button"
                                onClick={() => copyText(dept.email!, "email")}
                                title="Bấm để sao chép email"
                                className="group inline-flex items-center gap-1 font-mono text-primary hover:underline cursor-pointer"
                              >
                                <span>{dept.email}</span>
                                <Copy className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" />
                              </button>
                            )}
                            {dept.phone && (
                              <button
                                type="button"
                                onClick={() => copyText(dept.phone!, "SĐT / ext")}
                                title="Bấm để sao chép số điện thoại"
                                className="group inline-flex items-center gap-1 font-mono text-foreground/80 hover:text-primary transition-colors cursor-pointer"
                              >
                                <span>{dept.phone}</span>
                                <Copy className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" />
                              </button>
                            )}
                            {hasSubs && (
                              <button
                                type="button"
                                onClick={() => toggleExpand(dept.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer pt-0.5"
                              >
                                <span>{isOpen ? "Thu gọn" : `${dept.subItems!.length} đầu mối`}</span>
                                <ChevronDown
                                  className={cn(
                                    "h-3.5 w-3.5 transition-transform duration-150",
                                    isOpen && "rotate-180"
                                  )}
                                />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Tier 3 — Indented sub-units & published specialists (zero nested boxes) */}
                        {isOpen && dept.subItems && (
                          <div className="mt-2.5 pl-4 border-l border-border space-y-1.5">
                            {dept.subItems.map((sub, i) => (
                              <div
                                key={`${dept.id}-sub-${i}`}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-0.5 text-[11.5px]"
                              >
                                <div className="min-w-0">
                                  <span className="text-foreground/85 font-medium">{sub.role}</span>
                                  {sub.person && (
                                    <span className="text-muted-foreground"> · {sub.person}</span>
                                  )}
                                  {sub.note && (
                                    <span className="text-muted-foreground/80"> ({sub.note})</span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono shrink-0">
                                  {sub.email && (
                                    <button
                                      type="button"
                                      onClick={() => copyText(sub.email!, "email")}
                                      className="text-primary hover:underline cursor-pointer"
                                      title="Sao chép email"
                                    >
                                      {sub.email}
                                    </button>
                                  )}
                                  {sub.phone && (
                                    <button
                                      type="button"
                                      onClick={() => copyText(sub.phone!, "SĐT / ext")}
                                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                                      title="Sao chép số / ext"
                                    >
                                      {sub.phone}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </Card>
              </section>
            ))}
          </div>
        )}

        <footer className="px-1 text-[11px] text-muted-foreground leading-relaxed">
          Nguồn: thông tin công khai trên ueh.edu.vn và isb.edu.vn (12/2026). Nhấn trực tiếp vào email hoặc SĐT/ext để sao chép. Nhân sự và số máy nhánh có thể thay đổi theo từng kỳ.
        </footer>
      </div>
    </div>
  );
}
