import React from "react";
import { cn } from "@/lib/utils";

/**
 * Bespoke Illustrated Flat-Vector SVG Icon Library for OneUEH (49 icons).
 * Aligned with Apple HIG (icons.md & sf-symbols.md):
 * - Unified optical safe-area (~8% margin / ~84% centered glyph mass)
 * - Exact UEH logo teal (var(--pi-teal), #005C67 light / #27A6B4 dark) + UEH gold (var(--pi-gold))
 * - Simplified micro-details for razor-sharp rendering at 16px–24px
 * - Context-aware `variant`: "default" | "rail" (bare high-contrast on #005D69) | "railActive" (crisp white on #FF6C38) | "tile"
 */

type SvgRender = () => React.ReactNode;

const SVG_ICONS: Record<string, SvgRender> = {
  // UEH Student Portal — Graduation cap + golden tassel
  GraduationCap: () => (
    <>
      <path d="M7 15.5v5.2c0 2.1 4 4.3 9 4.3s9-2.2 9-4.3v-5.2L16 20l-9-4.5Z" fill="var(--pi-teal)" />
      <path d="M16 6 2 12.6 16 19.2l14-6.6L16 6Z" fill="var(--pi-teal-mid)" />
      <path d="M16 6 2 12.6l14 3.4V6Z" fill="var(--pi-teal-soft, #4DB8C3)" opacity="0.45" />
      <circle cx="16" cy="12.5" r="1.5" fill="var(--pi-gold)" />
      <path d="M27.5 13.7v7.5" stroke="var(--pi-globe-orbit, #E5A92A)" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="27.5" cy="22.3" r="2.2" fill="var(--pi-orange, #F26F33)" />
    </>
  ),

  // LMS — Modern laptop + learning play accent (simplified base for 20px crispness)
  Laptop: () => (
    <>
      <rect x="4" y="6.5" width="24" height="16" rx="3" fill="var(--pi-laptop-body, var(--pi-teal))" />
      <rect x="6.5" y="9" width="19" height="11" rx="1.6" fill="var(--pi-laptop-screen, #D5ECEE)" />
      <path d="M13.5 11.7v5.6l5.2-2.8-5.2-2.8Z" fill="var(--pi-laptop-play, #F26F33)" />
      <path d="M2.2 23.6h27.6l-1.5 2.4a1.8 1.8 0 0 1-1.5.8H5.2a1.8 1.8 0 0 1-1.5-.8l-1.5-2.4Z" fill="var(--pi-laptop-base, #6E9298)" />
    </>
  ),

  // UEH Global — Globe + golden orbit ring
  Globe: () => (
    <>
      <circle cx="16" cy="16" r="11.5" fill="var(--pi-globe-ocean, #0D7A87)" />
      <path
        d="M8.5 9.5c2.2 1.2 4.5.3 6.2 1.8 1.5 1.3.7 3.7 2.8 4.4 2.3.8 4.3-.4 6.2 1.2-.5 4.8-4 9-8.8 9.9-.2-2-.9-3.6-2.5-4.3-2-.9-1.7-3.4-3.7-4.5-1.2-.7-1.6-2.4-1.3-4.1.2-1.6.5-3.1 1.1-4.4Z"
        fill="var(--pi-globe-land, #39B08A)"
      />
      <ellipse
        cx="16"
        cy="16"
        rx="13.8"
        ry="5.2"
        transform="rotate(-24 16 16)"
        fill="none"
        stroke="var(--pi-globe-orbit, #F28C28)"
        strokeWidth="1.8"
      />
      <circle cx="27.2" cy="11.2" r="2.1" fill="var(--pi-orange, #F26F33)" />
    </>
  ),

  // Ban Đào tạo — Layered document + teal header + orange bookmark
  FileText: () => (
    <>
      <rect x="6" y="3.5" width="20" height="25" rx="3.2" fill="var(--pi-paper, #E9F0F2)" />
      <path d="M6 6.7A3.2 3.2 0 0 1 9.2 3.5h13.6A3.2 3.2 0 0 1 26 6.7V10H6V6.7Z" fill="var(--pi-teal)" />
      <rect x="10" y="13.5" width="12" height="2" rx="1" fill="var(--pi-teal-dark, #3B7D85)" />
      <rect x="10" y="17.8" width="12" height="2" rx="1" fill="var(--pi-teal-dark, #7CA3A8)" opacity="0.65" />
      <rect x="10" y="22.1" width="8" height="2" rx="1" fill="var(--pi-teal-dark, #7CA3A8)" opacity="0.65" />
      <path d="M21 3.5h4v7l-2-1.4-2 1.4v-7Z" fill="var(--pi-red, #F26F33)" />
    </>
  ),

  // Advisor — User avatar + green verified badge
  UserCheck: () => (
    <>
      <circle cx="13.5" cy="11" r="5.2" fill="var(--pi-teal-mid, #1E7A85)" />
      <path d="M4.5 26c0-4.6 4-8 9-8s9 3.4 9 8v1.2H4.5V26Z" fill="var(--pi-teal)" />
      <circle cx="23.5" cy="21.5" r="5.5" fill="var(--pi-green-mid, #1E9E6E)" />
      <path d="m21 21.5 1.8 1.8 3.6-3.7" stroke="var(--pi-cutout, #fff)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),

  // Internship — Structured briefcase + warm clasp
  Briefcase: () => (
    <>
      <path d="M11.5 9V7.2A2.2 2.2 0 0 1 13.7 5h4.6a2.2 2.2 0 0 1 2.2 2.2V9" stroke="var(--pi-teal)" strokeWidth="2.4" fill="none" />
      <rect x="3.5" y="9" width="25" height="18" rx="3.4" fill="var(--pi-orange-deep, #C95E26)" />
      <path d="M3.5 12.4A3.4 3.4 0 0 1 6.9 9h18.2a3.4 3.4 0 0 1 3.4 3.4V17H3.5v-4.6Z" fill="var(--pi-orange-mid, #F27E3A)" />
      <rect x="13" y="15" width="6" height="4.4" rx="1.2" fill="var(--pi-cutout, #FFD166)" />
    </>
  ),

  // Ban Khảo thí — Clipboard + checklist + teal clip
  ClipboardCheck: () => (
    <>
      <rect x="6" y="6" width="20" height="22.5" rx="3" fill="var(--pi-slate, #2B5B78)" />
      <rect x="8.5" y="8.5" width="15" height="17.5" rx="1.5" fill="var(--pi-paper, #F2F6F9)" />
      <rect x="11.5" y="3.5" width="9" height="5" rx="1.8" fill="var(--pi-slate-light, #5D8BA6)" />
      <path d="m11.5 14 1.6 1.6 3.2-3.2" stroke="var(--pi-check, #1E9E6E)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <rect x="18" y="13.2" width="3.5" height="1.8" rx="0.9" fill="#9BB4C4" />
      <path d="m11.5 20.3 1.6 1.6 3.2-3.2" stroke="var(--pi-check, #1E9E6E)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <rect x="18" y="19.5" width="3.5" height="1.8" rx="0.9" fill="#9BB4C4" />
    </>
  ),

  // Hướng dẫn thi (SEB) — Protective orange shield + !
  ShieldAlert: () => (
    <>
      <path d="M16 3 5.5 7.4v7.9c0 6.8 4.4 11.7 10.5 13.7 6.1-2 10.5-6.9 10.5-13.7V7.4L16 3Z" fill="var(--pi-orange-mid, #E36426)" />
      <path d="M16 5.6 8 9v6.2c0 5.1 3.2 8.9 8 10.6V5.6Z" fill="var(--pi-orange, #F68D4D)" opacity="0.45" />
      <rect x="14.6" y="10" width="2.8" height="8.5" rx="1.4" fill="var(--pi-cutout, #fff)" />
      <circle cx="16" cy="21.7" r="1.7" fill="var(--pi-cutout, #fff)" />
    </>
  ),

  // QAIC — Quality badge rosette + check
  CheckCircle2: () => (
    <>
      <circle cx="16" cy="16" r="11.5" fill="var(--pi-slate, #2B5B78)" />
      <circle cx="16" cy="16" r="8.8" fill="var(--pi-slate-mid, #3D7C9E)" />
      <path d="m11.2 16.2 3.3 3.3 6.5-6.8" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),

  // e-Service — Official certificate + orange wax seal (clean borderless fill)
  FileBadge2: () => (
    <>
      <rect x="5" y="4" width="22" height="24" rx="3.4" fill="var(--pi-paper, #FFF1E6)" />
      <rect x="9" y="8.5" width="14" height="2.4" rx="1.2" fill="var(--pi-teal-dark, var(--pi-teal))" />
      <rect x="9" y="13.2" width="9" height="2" rx="1" fill="#8FB0B4" />
      <path d="M19.5 22v6l2.5-1.5 2.5 1.5v-6" fill="var(--pi-orange-deep, #C94E16)" />
      <circle cx="22" cy="19.5" r="4.6" fill="var(--pi-red, #F26F33)" />
      <circle cx="22" cy="19.5" r="2.2" fill="var(--pi-cutout, #FFD166)" />
    </>
  ),

  // Payment — Sleek bank card + golden chip (simplified crisp shapes)
  CreditCard: () => (
    <>
      <rect x="3" y="7" width="26" height="18" rx="3.6" fill="var(--pi-teal)" />
      <rect x="3" y="11" width="26" height="4" fill="var(--pi-teal-dark, #083B42)" />
      <rect x="6.5" y="17.5" width="6.2" height="4.4" rx="1.2" fill="var(--pi-red, var(--pi-gold))" />
      <rect x="14.5" y="18.6" width="5.2" height="2.2" rx="1.1" fill="#88CDD4" />
      <circle cx="22.8" cy="19.7" r="2.3" fill="var(--pi-red, #F26F33)" />
      <circle cx="25.2" cy="19.7" r="2.3" fill="var(--pi-orange-deep, var(--pi-gold))" opacity="0.92" />
    </>
  ),

  // Booking — Calendar + orange top + plus badge (clean borderless fill)
  CalendarPlus: () => (
    <>
      <rect x="4" y="6.5" width="22" height="21" rx="3.4" fill="var(--pi-paper, #EEF4F5)" />
      <path d="M4 9.9A3.4 3.4 0 0 1 7.4 6.5h15.2A3.4 3.4 0 0 1 26 9.9V13H4V9.9Z" fill="var(--pi-orange-deep, #E36426)" />
      <rect x="9" y="4" width="2.6" height="5" rx="1.3" fill="var(--pi-teal)" />
      <rect x="18.4" y="4" width="2.6" height="5" rx="1.3" fill="var(--pi-teal)" />
      <rect x="8" y="16.5" width="3.8" height="3.4" rx="1" fill="#8FB0B4" />
      <rect x="13.4" y="16.5" width="3.8" height="3.4" rx="1" fill="#8FB0B4" />
      <circle cx="23.5" cy="23.5" r="5.5" fill="var(--pi-teal)" />
      <path d="M23.5 21v5M21 23.5h5" stroke="var(--pi-teal-dark, #fff)" strokeWidth="2.1" strokeLinecap="round" />
    </>
  ),

  // DRS — Activity / Health pulse wave
  Activity: () => (
    <>
      <circle cx="16" cy="16" r="12" fill="var(--pi-mint-bg, #E0F3EC)" />
      <path
        d="M5.5 16.5h4.8l2.7-6.5 4.2 12 3-7.5 1.8 2h4.5"
        stroke="var(--pi-pulse, #1E7A5C)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="13" cy="10" r="2.2" fill="var(--pi-teal-dark, #F26F33)" />
    </>
  ),

  // DSA — Heart & care accent
  HeartHandshake: () => (
    <>
      <path
        d="M16 26.5S5.5 20.1 5.5 12.6A5.9 5.9 0 0 1 16 8.9a5.9 5.9 0 0 1 10.5 3.7c0 7.5-10.5 13.9-10.5 13.9Z"
        fill="var(--pi-heart-main, #E96D3B)"
      />
      <path
        d="M16 26.5S5.5 20.1 5.5 12.6A5.9 5.9 0 0 1 16 8.9v17.6Z"
        fill="var(--pi-heart-hi, #F48A5A)"
        opacity="0.45"
      />
      <path d="M11 16.2c1.8 2 4.3 2.5 6.4.8l3.1-2.5" stroke="var(--pi-cutout, #fff)" strokeWidth="2" strokeLinecap="round" fill="none" />
    </>
  ),

  // Học bổng — Golden scholarship sparkles
  Sparkles: () => (
    <>
      <path d="M14 4.5 16.3 11l6.5 2.3-6.5 2.3L14 22l-2.3-6.4L5.2 13.3l6.5-2.3L14 4.5Z" fill="var(--pi-gold)" />
      <path d="M23.5 17.5l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2 1.2-3.2Z" fill="var(--pi-sparkle-small, #1E7A5C)" />
      <circle cx="24" cy="7.5" r="2.2" fill="var(--pi-orange, #F26F33)" />
    </>
  ),

  // Tư vấn tâm lý — Calm sunny face
  Smile: () => (
    <>
      <circle cx="16" cy="16" r="11.5" fill="var(--pi-gold)" />
      <circle cx="12" cy="13.5" r="1.6" fill="var(--pi-gold-dark, #4A3506)" />
      <circle cx="20" cy="13.5" r="1.6" fill="var(--pi-gold-dark, #4A3506)" />
      <path d="M11.2 18.8a5.4 5.4 0 0 0 9.6 0" stroke="var(--pi-gold-dark, #4A3506)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <circle cx="9.2" cy="17.2" r="1.8" fill="#F26F33" opacity="0.4" />
      <circle cx="22.8" cy="17.2" r="1.8" fill="#F26F33" opacity="0.4" />
    </>
  ),

  // Y tế — Medical cross / stethoscope
  Stethoscope: () => (
    <>
      <circle cx="16" cy="16" r="11.5" fill="var(--pi-green-bright, #1E8E68)" />
      <rect x="13.3" y="8.5" width="5.4" height="15" rx="1.6" fill="var(--pi-cutout, #fff)" />
      <rect x="8.5" y="13.3" width="15" height="5.4" rx="1.6" fill="var(--pi-cutout, #fff)" />
    </>
  ),

  // English Zone — Dual speech bubbles
  Languages: () => (
    <>
      <rect x="12" y="11" width="15.5" height="12.5" rx="3.5" fill="var(--pi-orange-deep, #F26F33)" />
      <path d="m22.5 23.5 2.8 3.2v-3.2h-2.8Z" fill="var(--pi-orange-deep, #F26F33)" />
      <rect x="4.5" y="5.5" width="16" height="13" rx="3.5" fill="var(--pi-teal)" />
      <path d="M8.5 18.5 6 21.8v-3.3h2.5Z" fill="var(--pi-teal)" />
      <text x="12.5" y="14.7" textAnchor="middle" fill="var(--pi-teal-dark, #fff)" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">
        A
      </text>
      <text x="20" y="20.2" textAnchor="middle" fill="var(--pi-teal-dark, #fff)" fontSize="7.5" fontWeight="700" fontFamily="sans-serif">
        Z
      </text>
    </>
  ),

  // Nội/Ngoại trú — Cozy home
  Home: () => (
    <>
      <path d="M6.5 14.5h19V25a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 25V14.5Z" fill="var(--pi-paper, #EFE4D6)" />
      <path d="M16 4.5 3.2 15.2a1.2 1.2 0 0 0 .8 2.1h24a1.2 1.2 0 0 0 .8-2.1L16 4.5Z" fill="var(--pi-orange-deep, #C94E16)" />
      <rect x="13" y="19" width="6" height="8.5" rx="1.4" fill="var(--pi-teal-dark, var(--pi-teal))" />
      <circle cx="17.2" cy="23.2" r="1.2" fill="var(--pi-cutout, #FFD166)" />
    </>
  ),

  // KTX — Dormitory building with warm windows
  Building: () => (
    <>
      <rect x="6" y="4.5" width="20" height="23.5" rx="2.5" fill="var(--pi-green, #1E7A5C)" />
      <rect x="9.5" y="8" width="3.5" height="3.5" rx="0.8" fill="var(--pi-win-a, #FFE08A)" />
      <rect x="14.3" y="8" width="3.5" height="3.5" rx="0.8" fill="var(--pi-win-b, #CFEAEC)" />
      <rect x="19" y="8" width="3.5" height="3.5" rx="0.8" fill="var(--pi-win-a, #FFE08A)" />
      <rect x="9.5" y="13.5" width="3.5" height="3.5" rx="0.8" fill="var(--pi-win-b, #CFEAEC)" />
      <rect x="14.3" y="13.5" width="3.5" height="3.5" rx="0.8" fill="var(--pi-win-a, #FFE08A)" />
      <rect x="19" y="13.5" width="3.5" height="3.5" rx="0.8" fill="var(--pi-win-b, #CFEAEC)" />
      <rect x="13" y="20.5" width="6" height="7.5" rx="1" fill="var(--pi-green-deep, #0F4D3A)" />
    </>
  ),

  // Hỗ trợ — Friendly help circle
  HelpCircle: () => (
    <>
      <circle cx="16" cy="16" r="11.5" fill="var(--pi-green, #1E7A5C)" />
      <circle cx="16" cy="16" r="8.8" fill="var(--pi-green-mid, #2CA37B)" />
      <text x="16" y="21" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="800" fontFamily="sans-serif">
        ?
      </text>
    </>
  ),

  // Smart Library — Open book + orange ribbon
  BookOpen: () => (
    <>
      <path d="M4 8.2C4 6.7 5.2 5.7 6.8 5.9 10.6 6.3 14 7.7 16 9.8V26c-2-1.8-5.4-3-9.3-3.2A2.7 2.7 0 0 1 4 20.1V8.2Z" fill="var(--pi-teal)" />
      <path d="M28 8.2c0-1.5-1.2-2.5-2.8-2.3-3.8.4-7.2 1.8-9.2 3.9V26c2-1.8 5.4-3 9.3-3.2a2.7 2.7 0 0 0 2.7-2.7V8.2Z" fill="var(--pi-teal-mid, #2A8F9A)" />
      <path d="M6.5 8.5c3.2.3 6.2 1.3 8 2.9v11.8c-1.8-1.4-4.8-2.3-8-2.5V8.5Z" fill="var(--pi-laptop-screen, #EFF5F6)" />
      <path d="M25.5 8.5c-3.2.3-6.2 1.3-8 2.9v11.8c1.8-1.4 4.8-2.3 8-2.5V8.5Z" fill="var(--pi-laptop-screen, #DDE9EB)" />
      <path d="M20.5 7.2h3.2v8.2l-1.6-1.2-1.6 1.2V7.2Z" fill="var(--pi-laptop-play, #F26F33)" />
    </>
  ),

  // Digital Repository — Stacked books trio
  Library: () => (
    <>
      <rect x="4" y="6" width="6.5" height="20" rx="1.6" fill="var(--pi-teal)" />
      <rect x="5.3" y="9" width="3.9" height="2" rx="0.6" fill="var(--pi-teal-dark, #9FD6DC)" />
      <rect x="11.5" y="4.5" width="6.8" height="21.5" rx="1.6" fill="var(--pi-green, #1E7A5C)" />
      <rect x="12.8" y="8" width="4.2" height="2.2" rx="0.6" fill="var(--pi-green-deep, #BCE8D7)" />
      <rect x="19.5" y="7.5" width="6.8" height="18.5" rx="1.6" transform="rotate(-8 22.9 16.7)" fill="var(--pi-orange-deep, #E36426)" />
      <rect x="3" y="25.5" width="26" height="2.6" rx="1.3" fill="var(--pi-laptop-base, #637882)" />
    </>
  ),

  // Nghiên cứu — Lab flask + glowing amber liquid
  FlaskConical: () => (
    <>
      <path d="M12.5 5h7v6.6l7.2 12.2a3 3 0 0 1-2.6 4.5H7.9a3 3 0 0 1-2.6-4.5l7.2-12.2V5Z" fill="var(--pi-paper, #DCECEF)" />
      <path d="M9.4 18h13.2l4.1 6.8a2 2 0 0 1-1.7 3H7a2 2 0 0 1-1.7-3L9.4 18Z" fill="var(--pi-teal-dark, #1E7A85)" />
      <rect x="10.8" y="4" width="10.4" height="2.8" rx="1.4" fill="var(--pi-teal)" />
      <circle cx="13.5" cy="22.8" r="1.8" fill="#7CE0C3" />
      <circle cx="18.8" cy="21" r="1.3" fill="#FFD166" />
      <circle cx="16.5" cy="14" r="1.2" fill="var(--pi-red, #F26F33)" />
    </>
  ),

  // UEH Youth — Dynamic layered orange-amber flame
  Flame: () => (
    <>
      <path
        d="M16.5 3.5c2 4.2 6.8 6.8 8.2 12.2 1.2 4.7-.7 11.8-8.7 12.8-7.4-.9-10.3-7.1-8.4-12.6.9-2.5 2.4-4 3.4-5.4-.1 2.2.8 3.6 1.8 4.2-.6-3.9 1.6-7.8 3.7-11.2Z"
        fill="var(--pi-orange-mid, #E85D1F)"
      />
      <path
        d="M16.2 12.5c1.5 2.3 4.3 4 4.8 7.5.5 3.2-1.4 7-5 7.5-3.9-.4-5.5-3.6-4.6-6.9.6-2 1.9-3.1 2.7-4.5.1 1.4.8 2.2 1.4 2.5-.2-2 .1-4.3.7-6.1Z"
        fill="var(--pi-red, #F8B12D)"
      />
      <circle cx="16" cy="23.2" r="2.5" fill="var(--pi-cutout, #FFF0A8)" />
    </>
  ),

  // Việc làm — Magnifier + emerald check
  SearchCheck: () => (
    <>
      <path d="m20.8 20.8 6.2 6.2" stroke="var(--pi-teal)" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="14.2" cy="14.2" r="8.8" fill="var(--pi-paper, #E3F2F3)" stroke="var(--pi-teal)" strokeWidth="2.4" />
      <path d="m10.5 14.3 2.6 2.6 5.2-5.3" stroke="var(--pi-check, #1E9E6E)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),

  // Wayfinding 3D — Folded campus map + bold pin
  Map: () => (
    <>
      <path d="M4 9.5 12 6v17l-8 3.5v-17Z" fill="var(--pi-teal, #77BFA3)" />
      <path d="m12 6 8 3.5v17L12 23V6Z" fill="var(--pi-map-mid, #EBF4EE)" />
      <path d="m20 9.5 8-3.5v17l-8 3.5v-17Z" fill="var(--pi-slate, #6AA8C2)" />
      <path
        d="M20.5 5.5a5 5 0 0 0-5 5c0 3.7 5 8.5 5 8.5s5-4.8 5-8.5a5 5 0 0 0-5-5Z"
        fill="var(--pi-red, #F26F33)"
      />
      <circle cx="20.5" cy="10.4" r="2" fill="#fff" />
    </>
  ),

  // Go Green — Dual botanical leaves
  Leaf: () => (
    <>
      <path d="M16 26C16 14 23 8 27.5 6.5 26 16.5 22 22.5 16 26Z" fill="var(--pi-green-bright, #1E8E68)" />
      <path d="M16 26C15 17 10 11 4.5 9.5 6 19 10 24 16 26Z" fill="var(--pi-back-user, #4DC293)" />
      <path d="M16 27.5V16" stroke="var(--pi-green-deep, #135A42)" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),

  // UII — Glowing lightbulb + rays
  Lightbulb: () => (
    <>
      <path d="M16 4v2M6.8 8.3l1.4 1.4M25.2 8.3l-1.4 1.4M4 16h2M26 16h2" stroke="var(--pi-gold)" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 8a7.4 7.4 0 0 0-5 12.8c.9.9 1.5 2.1 1.7 3.2h6.6c.2-1.1.8-2.3 1.7-3.2A7.4 7.4 0 0 0 16 8Z" fill="var(--pi-gold, #F5BA2E)" />
      <rect x="12.5" y="23.5" width="7" height="3" rx="1.2" fill="var(--pi-teal)" />
      <rect x="13.5" y="26.5" width="5" height="2" rx="1" fill="var(--pi-teal-mid, #4A777D)" />
    </>
  ),

  // Shuttle Bus — Cute UEH-teal bus
  Bus: () => (
    <>
      <rect x="4.5" y="6" width="23" height="18" rx="4.2" fill="var(--pi-teal)" />
      <rect x="7" y="9" width="18" height="7.5" rx="2" fill="var(--pi-laptop-screen, #CBECEF)" />
      <rect x="7" y="18.5" width="18" height="2" rx="1" fill="var(--pi-red, #F26F33)" />
      <circle cx="9.2" cy="21.5" r="1.4" fill="var(--pi-cutout, #FFD166)" />
      <circle cx="22.8" cy="21.5" r="1.4" fill="var(--pi-cutout, #FFD166)" />
      <rect x="7" y="24" width="4.2" height="3.2" rx="1.4" fill="var(--pi-laptop-base, #2A3B42)" />
      <rect x="20.8" y="24" width="4.2" height="3.2" rx="1.4" fill="var(--pi-laptop-base, #2A3B42)" />
    </>
  ),

  // Trang chủ UEH — Grand university hall
  Landmark: () => (
    <>
      <path d="M16 4 4 10.5h24L16 4Z" fill="var(--pi-teal)" />
      <path d="M16 6.2 8.2 10.5h15.6L16 6.2Z" fill="var(--pi-red, #F26F33)" />
      <rect x="6" y="12.5" width="3.2" height="11" rx="0.8" fill="var(--pi-teal-mid, #2F7E87)" />
      <rect x="11.6" y="12.5" width="3.2" height="11" rx="0.8" fill="var(--pi-teal-mid, #2F7E87)" />
      <rect x="17.2" y="12.5" width="3.2" height="11" rx="0.8" fill="var(--pi-teal-mid, #2F7E87)" />
      <rect x="22.8" y="12.5" width="3.2" height="11" rx="0.8" fill="var(--pi-teal-mid, #2F7E87)" />
      <rect x="3.5" y="23.5" width="25" height="3.8" rx="1.2" fill="var(--pi-teal)" />
    </>
  ),

  // Gmail — Clean mail envelope + coral M-flap (crisp borderless white fill)
  Mail: () => (
    <>
      <rect x="3.5" y="7" width="25" height="18" rx="3.4" fill="var(--pi-paper, #F4F7F8)" />
      <path d="M4.5 8.6 16 17.6 27.5 8.6" fill="none" stroke="var(--pi-red, #E04E39)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.5 10.5v11.1a3.4 3.4 0 0 0 3.4 3.4H8.2V14l-4.7-3.5Z" fill="var(--pi-mail-left, #2B5B78)" />
      <path d="M28.5 10.5v11.1a3.4 3.4 0 0 1-3.4 3.4H23.8V14l4.7-3.5Z" fill="var(--pi-mail-right, #1E8E68)" />
    </>
  ),

  // Microsoft Teams — Dual indigo-teal collaboration bubbles
  MessageSquare: () => (
    <>
      <rect x="12" y="9" width="16" height="14" rx="3.5" fill="var(--pi-teams-back, #6366F1)" opacity="0.92" />
      <rect x="4" y="6" width="17" height="15" rx="3.8" fill="var(--pi-teams-front, #464EB8)" />
      <text x="12.5" y="16.8" textAnchor="middle" fill="var(--pi-cutout, #fff)" fontSize="9.8" fontWeight="800" fontFamily="sans-serif">
        T
      </text>
      <circle cx="24" cy="7.5" r="2.6" fill="var(--pi-teams-badge, #32D4C0)" />
    </>
  ),

  // SSO — Golden key
  KeyRound: () => (
    <>
      <circle cx="11.5" cy="14" r="6.8" fill="var(--pi-gold)" />
      <circle cx="11.5" cy="14" r="2.8" fill="var(--pi-teal-dark, #FFF7E2)" />
      <path d="m16.5 18 9.5 9.5-2.6 2.2-2.2-2.2-1.8 1.8-2.4-2.4 1.8-1.8-4.5-4.5L16.5 18Z" fill="var(--pi-teal)" />
    </>
  ),

  // Password — Teal security shield + checkmark
  ShieldCheck: () => (
    <>
      <path d="M16 3 5.5 7.4v7.9c0 6.8 4.4 11.7 10.5 13.7 6.1-2 10.5-6.9 10.5-13.7V7.4L16 3Z" fill="var(--pi-teal)" />
      <path d="M16 5.6 8 9v6.2c0 5.1 3.2 8.9 8 10.6V5.6Z" fill="var(--pi-teal-mid, #2A8F9A)" opacity="0.4" />
      <path d="m11.5 16 3.1 3.1 6-6.2" stroke="var(--pi-shield-check, #5CE0B2)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),

  // Postgrad — Golden medal + teal ribbons
  Award: () => (
    <>
      <path d="M11 19 8.5 28.5l7.5-3.4 7.5 3.4L21 19H11Z" fill="var(--pi-teal)" />
      <circle cx="16" cy="12.5" r="8.2" fill="var(--pi-gold)" />
      <circle cx="16" cy="12.5" r="5.5" fill="var(--pi-orange-deep, #F8CA52)" />
      <path d="m16 9 1.1 2.3 2.5.4-1.8 1.8.4 2.5-2.2-1.2-2.2 1.2.4-2.5-1.8-1.8 2.5-.4L16 9Z" fill="var(--pi-red, #C94E16)" />
    </>
  ),

  // Admissions — Welcoming user + orange plus
  UserPlus: () => (
    <>
      <circle cx="13.5" cy="11" r="5.2" fill="var(--pi-orange-mid, #B03B1E)" />
      <path d="M4.5 26c0-4.6 4-8 9-8s9 3.4 9 8v1.2H4.5V26Z" fill="var(--pi-orange, #D95C1F)" />
      <circle cx="23.5" cy="21.5" r="5.5" fill="var(--pi-teal)" />
      <path d="M23.5 19v5M21 21.5h5" stroke="var(--pi-cutout, #fff)" strokeWidth="2" strokeLinecap="round" />
    </>
  ),

  // Nhập học — Open doorway + golden light
  DoorOpen: () => (
    <>
      <rect x="6" y="4" width="20" height="24" rx="2" fill="var(--pi-orange-deep, #F9E3AE)" />
      <path d="M7.5 4.5 18 7.5v20L7.5 24.5v-20Z" fill="var(--pi-teal)" />
      <circle cx="15" cy="17.5" r="1.2" fill="var(--pi-cutout, #FFD166)" />
      <rect x="4" y="26.5" width="24" height="2" rx="1" fill="var(--pi-laptop-base, #8C9FA6)" />
    </>
  ),

  // COB — Modern glass tower
  Building2: () => (
    <>
      <rect x="5" y="9" width="10" height="19" rx="1.6" fill="var(--pi-green, #1E4D45)" />
      <rect x="14" y="4" width="13" height="24" rx="2" fill="var(--pi-slate, #2B5B78)" />
      <rect x="17" y="8" width="3" height="3" rx="0.6" fill="var(--pi-win-b, #CBECEF)" />
      <rect x="21.5" y="8" width="3" height="3" rx="0.6" fill="var(--pi-win-a, #FFE08A)" />
      <rect x="17" y="13.5" width="3" height="3" rx="0.6" fill="var(--pi-win-a, #FFE08A)" />
      <rect x="21.5" y="13.5" width="3" height="3" rx="0.6" fill="var(--pi-win-b, #CBECEF)" />
      <rect x="18.2" y="21" width="4.6" height="7" rx="0.8" fill="var(--pi-slate-deep, #15374B)" />
    </>
  ),

  // CELG — Balance scale
  Scale: () => (
    <>
      <rect x="14.7" y="6" width="2.6" height="20" rx="1.2" fill="var(--pi-slate, #2B5B78)" />
      <rect x="9" y="25" width="14" height="3" rx="1.4" fill="var(--pi-teal)" />
      <rect x="6" y="8" width="20" height="2.4" rx="1.2" fill="var(--pi-gold)" />
      <path d="M8.5 10.4 4.8 18h7.4l-3.7-7.6Z" fill="var(--pi-slate-light, #77AFCB)" />
      <path d="M23.5 10.4 19.8 18h7.4l-3.7-7.6Z" fill="var(--pi-slate-light, #77AFCB)" />
      <circle cx="16" cy="6.5" r="2.2" fill="var(--pi-red, #F26F33)" />
    </>
  ),

  // CTD — Microchip CPU
  Cpu: () => (
    <>
      <path d="M12 4v4M16 4v4M20 4v4M12 24v4M16 24v4M20 24v4M4 12h4M4 16h4M4 20h4M24 12h4M24 16h4M24 20h4" stroke="var(--pi-gold)" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="7.5" y="7.5" width="17" height="17" rx="3.2" fill="var(--pi-teal)" />
      <rect x="11.5" y="11.5" width="9" height="9" rx="1.8" fill="var(--pi-teal-dark, #3BB5C2)" />
      <circle cx="16" cy="16" r="2" fill="#FFE08A" />
    </>
  ),

  // UEH-ISB — Radiant gold-teal diamond star
  Sparkle: () => (
    <>
      <path d="M16 3.5 19.8 12.2 28.5 16l-8.7 3.8L16 28.5l-3.8-8.7L3.5 16l8.7-3.8L16 3.5Z" fill="var(--pi-gold)" />
      <path d="M16 8.5 18.2 13.8 23.5 16l-5.3 2.2L16 23.5l-2.2-5.3L8.5 16l5.3-2.2L16 8.5Z" fill="var(--pi-orange-deep, #FFF2B8)" />
    </>
  ),

  // UEH Mekong — River wave + coral pin
  MapPin: () => (
    <>
      <path d="M5 24c2.8-2 5.6-2 8.4 0s5.6 2 8.4 0 5.2-2 5.2 0" stroke="var(--pi-teal, #008996)" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <path d="M16 4a8 8 0 0 0-8 8c0 5.5 8 13.2 8 13.2S24 17.5 24 12a8 8 0 0 0-8-8Z" fill="var(--pi-orange-mid, #E36426)" />
      <circle cx="16" cy="12" r="3.2" fill="var(--pi-cutout, #fff)" />
    </>
  ),

  // Alumni / Community — Group of people
  Users: () => (
    <>
      <circle cx="21.5" cy="12" r="4" fill="var(--pi-back-user, #5B7A67)" />
      <path d="M16 25.5c0-3.7 2.8-6.4 6.5-6.4 3.2 0 5.5 2.4 5.5 6.4H16Z" fill="var(--pi-back-user, #5B7A67)" />
      <circle cx="11.5" cy="11.5" r="4.6" fill="var(--pi-teal)" />
      <path d="M4 26c0-4.2 3.4-7.4 7.5-7.4s7.5 3.2 7.5 7.4H4Z" fill="var(--pi-teal)" />
    </>
  ),

  // Campus / Compass — Navigation dial
  Compass: () => (
    <>
      <circle cx="16" cy="16" r="11.5" fill="var(--pi-teal)" />
      <circle cx="16" cy="16" r="8.8" fill="var(--pi-laptop-screen, #E6F2F3)" />
      <path d="M19.8 12.2 17.6 17.6 12.2 19.8 14.4 14.4 19.8 12.2Z" fill="var(--pi-laptop-play, #F26F33)" />
      <path d="M16 16 17.6 17.6 12.2 19.8 14.4 14.4 16 16Z" fill="var(--pi-teal-mid, #005C67)" />
      <circle cx="16" cy="16" r="1.4" fill="var(--pi-cutout, #fff)" />
    </>
  ),

  // Custom link default — Interlocking teal & orange chain
  Link2: () => (
    <>
      <rect x="3.5" y="11" width="14" height="10" rx="5" fill="none" stroke="var(--pi-link-left, var(--pi-teal))" strokeWidth="3.2" />
      <rect x="14.5" y="11" width="14" height="10" rx="5" fill="none" stroke="var(--pi-link-right, #F26F33)" strokeWidth="3.2" />
    </>
  ),

  // Phase 2 Messages — Teal speech bubble
  MessageCircle: () => (
    <>
      <path d="M16 5C9.4 5 4 9.5 4 15c0 2.7 1.3 5.2 3.5 7l-1.3 4.8 5.2-2.5c1.4.4 3 .7 4.6.7 6.6 0 12-4.5 12-10S22.6 5 16 5Z" fill="var(--pi-teal)" />
      <circle cx="11.5" cy="15" r="1.7" fill="var(--pi-teal-dark, #fff)" />
      <circle cx="16" cy="15" r="1.7" fill="var(--pi-teal-dark, #fff)" />
      <circle cx="20.5" cy="15" r="1.7" fill="var(--pi-red, #FFD166)" />
    </>
  ),

  // Account footer (signed out / default) — Friendly UEH student avatar emblem
  AccountAvatar: () => (
    <>
      <rect x="2" y="2" width="28" height="28" rx="9" fill="#E6F2F3" />
      <circle cx="16" cy="12.5" r="5" fill="var(--pi-teal)" />
      <path d="M7.5 26.5c0-4.6 3.8-7.7 8.5-7.7s8.5 3.1 8.5 7.7a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3Z" fill="#008996" />
      <path d="M12.5 19.3 16 23l3.5-3.7" stroke="#F26F33" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),

  // Account footer (signed in) — Verified UEH student avatar with green check badge
  AccountVerified: () => (
    <>
      <rect x="2" y="2" width="28" height="28" rx="9" fill="#E6F4EF" />
      <circle cx="15" cy="12.5" r="4.8" fill="var(--pi-teal)" />
      <path d="M6.8 26c0-4.4 3.7-7.4 8.2-7.4s8.2 3 8.2 7.4a2.8 2.8 0 0 1-2.8 2.8H9.6A2.8 2.8 0 0 1 6.8 26Z" fill="#1E7A5C" />
      <circle cx="24" cy="23.5" r="6" fill="#22A06B" stroke="#fff" strokeWidth="1.8" />
      <path d="m21.4 23.5 1.8 1.8 3.5-3.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
};

export const ICON_CHOICES = Object.keys(SVG_ICONS);

export type PortalIconVariant = "default" | "rail" | "railActive" | "tile";

const ACCOUNT_ZEEN_ICONS: Record<string, string> = {
  AccountAvatar: "/zeen-icons/zeen-wave.png",
  AccountVerified: "/zeen-icons/zeen-suit-rose.png",
};

export function PortalIcon({
  name,
  className,
  variant = "default",
}: {
  name: string;
  className?: string;
  variant?: PortalIconVariant;
}) {
  // Use expressive Zeen mascot stickers exclusively for the 36px+ Account avatar slots
  const zeenSrc = ACCOUNT_ZEEN_ICONS[name];
  if (zeenSrc) {
    return (
      <img
        src={zeenSrc}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        className={cn("shrink-0 select-none object-contain pointer-events-none", className)}
      />
    );
  }

  const render = SVG_ICONS[name] ?? SVG_ICONS.Globe;
  const svg = (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
      shapeRendering="geometricPrecision"
      className={cn(
        "shrink-0 select-none",
        variant === "railActive"
          ? cn("portal-icon-on-active", className)
          : variant === "rail"
            ? cn("portal-icon-on-rail", className)
            : variant === "default"
              ? className
              : "h-full w-full"
      )}
    >
      {/* Unified optical safe-area (~8% margin) so all 49 emblems read at equal weight */}
      <g transform="translate(1.28 1.28) scale(0.92)">{render()}</g>
    </svg>
  );

  if (variant === "tile") {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-[8px] bg-surface-recessed p-[3px]",
          className
        )}
      >
        {svg}
      </span>
    );
  }

  return svg;
}
