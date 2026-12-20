import React from "react";
import { motion } from "framer-motion";
import { ChevronDown, Copy, ExternalLink, Search, X } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeroHeader } from "@/components/ui/PageHeroHeader";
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
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => new Set());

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
      <div className="mx-auto max-w-[1160px] px-7 pb-12 pt-4 space-y-5">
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
              className="flex h-8 w-full rounded-sm border border-border bg-surface pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground/75 focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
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
              className="rounded-sm font-mono font-semibold text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
            >
              {UEH_MAIN_SWITCHBOARD.phone}
            </button>
          </span>
          <span className="text-border">·</span>
          <button
            type="button"
            onClick={() => copyText(UEH_MAIN_SWITCHBOARD.email, "email")}
            className="rounded-sm font-mono text-primary hover:text-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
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
                  "relative whitespace-nowrap pb-2.5 text-[12.5px] font-medium rounded-t-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer",
                  active
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.shortLabel}
                {active && (
                  <motion.span
                    layoutId="contacts-group-underline"
                    transition={{ duration: 0.16, ease: "easeOut" }}
                    className="absolute left-0 right-0 bottom-0 h-[2px] bg-primary"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {totalMatches === 0 ? (
          <EmptyState
            icon={<Search className="h-7 w-7" />}
            title={`Không tìm thấy phòng ban phù hợp`}
            description={`Không có kết quả cho “${query.trim()}”. Thử tìm không dấu hoặc đổi nhóm lọc.`}
          />
        ) : (
          <div className="space-y-6">
            {visibleGroups.map((group) => (
              <section key={group.id} className="space-y-2">
                {/* Tier 1 — UEH Orange brand token heading */}
                <h2 className="flex items-baseline gap-2.5 px-1 font-sans text-[18px] font-bold uppercase tracking-tight text-ueh-orange-text">
                  <span className="font-mono text-[15px] text-ueh-orange-text">
                    {group.num}
                  </span>
                  <span>{group.label}</span>
                </h2>

                <div className="overflow-x-auto custom-scrollbar rounded-md border border-border bg-card shadow-sm dark:shadow-card-dark">
                  <table className="w-full min-w-[820px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-2.5 pl-4 pr-3 w-[31%]">Đơn vị / Đầu mối</th>
                        <th className="py-2.5 px-3 w-[26%]">Chức năng / Phụ trách</th>
                        <th className="py-2.5 px-3 w-[25%]">Email</th>
                        <th className="py-2.5 pl-3 pr-4 w-[18%] text-right whitespace-nowrap">SĐT / Ext</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-soft text-[12px]">
                      {group.items.map((dept) => {
                        const hasSubs = !!dept.subItems && dept.subItems.length > 0;
                        const isOpen = hasSubs && (normQ.length > 0 || expandedIds.has(dept.id));
                        return (
                          <React.Fragment key={dept.id}>
                            {/* Tier 2 — Department row (Notion neutral surface-container) */}
                            <tr
                              className={cn(
                                "align-top bg-surface-recessed transition-colors",
                                hasSubs && "hover:bg-surface-hover cursor-pointer"
                              )}
                              onClick={() => (hasSubs ? toggleExpand(dept.id) : undefined)}
                            >
                              <td className="relative py-3 pl-4 pr-3">
                                {isOpen && (
                                  <span
                                    className="absolute left-[22px] top-[28px] bottom-0 w-[1.5px] bg-ueh-orange/65"
                                    aria-hidden="true"
                                  />
                                )}
                                <div className="flex items-start gap-2">
                                  {hasSubs ? (
                                    <ChevronDown
                                      className={cn(
                                        "mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                                        isOpen && "rotate-180 text-primary"
                                      )}
                                    />
                                  ) : (
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-border" />
                                  )}
                                  <div className="min-w-0">
                                    <div className="leading-snug">
                                      <span className="font-semibold uppercase tracking-[0.015em] text-foreground">
                                        {dept.name}
                                      </span>
                                      {dept.website && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            void ipcOpenExternal(dept.website!);
                                          }}
                                          className="inline-flex align-middle ml-1.5 -mt-0.5 text-muted-foreground/50 hover:text-primary transition-colors cursor-pointer"
                                          title={`Mở ${dept.website}`}
                                          aria-label={`Mở trang ${dept.name}`}
                                        >
                                          <ExternalLink className="h-3 w-3" />
                                        </button>
                                      )}
                                    </div>
                                    {hasSubs && (
                                      <span className="text-[11px] text-muted-foreground">
                                        {dept.subItems!.length} đầu mối con
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3 text-muted-foreground leading-snug">
                                <div className="text-balance">{dept.purpose}</div>
                                {dept.leader && (
                                  <div className="mt-0.5 text-[11px] text-foreground/75">
                                    Phụ trách: {dept.leader}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 font-mono text-[11.5px]">
                                {dept.email ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyText(dept.email!, "email");
                                    }}
                                    title="Bấm để sao chép email"
                                    className="group inline-flex items-center gap-1 text-primary hover:underline cursor-pointer text-left whitespace-nowrap"
                                  >
                                    <span>{dept.email}</span>
                                    <Copy className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" />
                                  </button>
                                ) : (
                                  <span className="text-muted-foreground/40">—</span>
                                )}
                              </td>
                              <td className="py-3 pl-3 pr-4 text-right font-mono text-[11.5px] whitespace-nowrap">
                                {dept.phone ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyText(dept.phone!, "SĐT / ext");
                                    }}
                                    title="Bấm để sao chép SĐT / ext"
                                    className="group inline-flex items-center justify-end gap-1 text-foreground/85 hover:text-primary transition-colors cursor-pointer"
                                  >
                                    <span>{dept.phone}</span>
                                    <Copy className="h-3 w-3 hidden group-hover:inline-block shrink-0" />
                                  </button>
                                ) : (
                                  <span className="text-muted-foreground/40">—</span>
                                )}
                              </td>
                            </tr>

                            {/* Tier 3 — Indented child rows with continuous tree connector */}
                            {isOpen &&
                              dept.subItems!.map((sub, i) => {
                                const isLastSub = i === dept.subItems!.length - 1;
                                return (
                                  <tr
                                    key={`${dept.id}-sub-${i}`}
                                    className="align-top bg-surface text-[11.5px] hover:bg-surface-recessed transition-colors"
                                  >
                                    <td className="relative py-2.5 pl-[42px] pr-3 text-foreground/85">
                                      <span
                                        className={cn(
                                          "absolute left-[22px] top-0 w-[1.5px] bg-ueh-orange/65",
                                          isLastSub ? "h-[19px]" : "bottom-0"
                                        )}
                                        aria-hidden="true"
                                      />
                                      <span
                                        className="absolute left-[22px] top-[18px] h-[1.5px] w-3 bg-ueh-orange/65"
                                        aria-hidden="true"
                                      />
                                      <div className="leading-snug">
                                        <span className="font-medium">{sub.role}</span>
                                        {sub.note && (
                                          <span className="text-muted-foreground/75"> · {sub.note}</span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-3 text-muted-foreground leading-snug">
                                      {sub.person || <span className="opacity-35">—</span>}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono">
                                      {sub.email ? (
                                        <button
                                          type="button"
                                          onClick={() => copyText(sub.email!, "email")}
                                          title="Sao chép email"
                                          className="group inline-flex items-center gap-1 text-primary hover:underline cursor-pointer text-left whitespace-nowrap"
                                        >
                                          <span>{sub.email}</span>
                                          <Copy className="h-3 w-3 opacity-0 group-hover:opacity-70 transition-opacity shrink-0" />
                                        </button>
                                      ) : (
                                        <span className="text-muted-foreground/35">—</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 pl-3 pr-4 text-right font-mono whitespace-nowrap">
                                      {sub.phone ? (
                                        <button
                                          type="button"
                                          onClick={() => copyText(sub.phone!, "SĐT / ext")}
                                          title="Sao chép SĐT / ext"
                                          className="group inline-flex items-center justify-end gap-1 text-foreground/80 hover:text-primary transition-colors cursor-pointer"
                                        >
                                          <span>{sub.phone}</span>
                                          <Copy className="h-3 w-3 hidden group-hover:inline-block shrink-0" />
                                        </button>
                                      ) : (
                                        <span className="text-muted-foreground/35">—</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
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
