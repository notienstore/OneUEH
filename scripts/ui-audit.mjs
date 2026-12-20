import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const BASE_URL = process.env.AUDIT_URL || "http://localhost:4173";
const OUT_DIR = process.env.AUDIT_OUT || path.resolve("build/ui-audit");

fs.mkdirSync(OUT_DIR, { recursive: true });

function intersects(a, b) {
  if (!a || !b) return false;
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

async function waitForSplash(page) {
  await page.waitForTimeout(2600);
}

async function runAxe(page, label) {
  const res = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .disableRules(["color-contrast-enhanced"])
    .analyze();
  const severe = res.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  const minor = res.violations.filter((v) => v.impact !== "critical" && v.impact !== "serious");
  return {
    label,
    severeCount: severe.length,
    minorCount: minor.length,
    severe: severe.map((v) => `${v.id} (${v.impact}, ${v.nodes.length} nodes): ${v.help} | ex: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" ; ")}`),
    minor: minor.map((v) => `${v.id} (${v.impact}, ${v.nodes.length} nodes)`),
  };
}

async function checkOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
}

async function setTheme(page, mode) {
  const targetText = mode === "dark" ? "Tối" : "Sáng";
  for (let i = 0; i < 4; i++) {
    const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    if ((mode === "dark" && isDark) || (mode === "light" && !isDark)) return;
    const btn = page.locator("aside button").filter({ hasText: /Giao diện:/ }).first();
    await btn.click();
    await page.waitForTimeout(180);
    const label = await btn.textContent();
    if (label?.includes(targetText)) {
      await page.waitForTimeout(180);
      return;
    }
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));

  const results = [];
  const assertions = [];

  try {
    // 1. Fresh first run -> Onboarding
    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle" });
    await waitForSplash(page);
    await page.screenshot({ path: path.join(OUT_DIR, "01-onboarding-light.png") });
    results.push(await runAxe(page, "onboarding-light"));

    // Walk onboarding to Home & Tour
    for (let i = 0; i < 3; i++) {
      await page.getByRole("button", { name: "Tiếp theo" }).click();
      await page.waitForTimeout(180);
    }
    await page.getByRole("button", { name: /Vào Trang chủ/i }).click();
    await page.waitForTimeout(450);

    // 2. Tour Step 1
    await page.screenshot({ path: path.join(OUT_DIR, "02-tour-step1.png") });
    // Advance to Step 2 and assert NO Zeen overlap!
    await page.getByRole("button", { name: "Tiếp", exact: true }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, "03-tour-step2.png") });

    const zeenBox = await page.locator('img[alt="Linh vật củ cải Zeen của UEH"]').boundingBox();
    const cardBox = await page.locator('div[role="dialog"] > div.fixed.z-\\[121\\]').boundingBox();
    const step2OverlapsZeen = intersects(zeenBox, cardBox);
    assertions.push({
      name: "Tour Step 2 does NOT overlap Zeen mascot (1280x820)",
      ok: !step2OverlapsZeen,
      detail: `zeen=${JSON.stringify(zeenBox)} card=${JSON.stringify(cardBox)}`,
    });

    // Advance to Step 9
    for (let i = 2; i < 9; i++) {
      await page.getByRole("button", { name: "Tiếp", exact: true }).click();
      await page.waitForTimeout(120);
    }
    await page.screenshot({ path: path.join(OUT_DIR, "04-tour-step9.png") });

    // Finish tour via Step 10 -> 11 -> Xong -> Welcome -> Start
    await page.getByRole("button", { name: "Tiếp", exact: true }).click();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(OUT_DIR, "05-tour-step10.png") });
    await page.getByRole("button", { name: "Tiếp", exact: true }).click();
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(OUT_DIR, "06-tour-step11.png") });
    await page.getByRole("button", { name: "Xong", exact: true }).click();
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(OUT_DIR, "07-tour-welcome.png") });
    await page.getByRole("button", { name: /Bắt đầu sử dụng OneUEH/i }).click();
    await page.waitForTimeout(220);

    // 3. Light mode routes + axe + overflow
    await setTheme(page, "light");
    const routes = [
      { key: "home", nav: "Trang chủ" },
      { key: "catalog", nav: "Ngăn danh mục" },
      { key: "contacts", nav: "Liên hệ phòng ban" },
      { key: "login", nav: /Đăng nhập UEH/ },
      { key: "personalize", nav: "Cá nhân hóa" },
      { key: "settings", nav: "Cài đặt" },
    ];
    for (const r of routes) {
      await page.locator("aside button").filter({ hasText: r.nav }).first().click();
      await page.waitForTimeout(260);
      await page.screenshot({ path: path.join(OUT_DIR, `light-${r.key}.png`) });
      const overflow = await checkOverflow(page);
      assertions.push({ name: `No horizontal overflow (light/${r.key})`, ok: !overflow });
      results.push(await runAxe(page, `light-${r.key}`));
    }

    // 4. Verify Dark mode Switch, Home, Catalog, Settings
    await setTheme(page, "dark");
    for (const r of [
      { key: "settings", nav: "Cài đặt" },
      { key: "home", nav: "Trang chủ" },
      { key: "catalog", nav: "Ngăn danh mục" },
      { key: "contacts", nav: "Liên hệ phòng ban" },
    ]) {
      await page.locator("aside button").filter({ hasText: r.nav }).first().click();
      await page.waitForTimeout(260);
      await page.screenshot({ path: path.join(OUT_DIR, `dark-${r.key}.png`) });
      const overflow = await checkOverflow(page);
      assertions.push({ name: `No horizontal overflow (dark/${r.key})`, ok: !overflow });
      results.push(await runAxe(page, `dark-${r.key}`));
    }

    // Return to Dark Home before Home-specific assertions
    await page.locator("aside button").filter({ hasText: "Trang chủ" }).first().click();
    await page.waitForTimeout(260);

    // 5. Verify HomeDashboard is 1 unified box, headers UPPERCASE, Zeen icons replacing 01-04, indented child rows
    const cardHeaderAudit = await page.locator('[data-tour="home-cards"] section').evaluateAll((sections) =>
      sections.map((sec) => {
        const headerIcon = sec.querySelector(":scope > div:first-child img");
        const h2 = sec.querySelector("h2");
        const firstIcon = sec.querySelector("button img, button svg");
        const h2Style = h2 ? getComputedStyle(h2) : null;
        const zeenStyle = headerIcon ? getComputedStyle(headerIcon) : null;
        const zeenRect = headerIcon?.getBoundingClientRect();
        const iconRect = firstIcon?.getBoundingClientRect();
        return {
          text: h2?.textContent,
          hasZeenIcon: !!headerIcon && headerIcon.complete && headerIcon.naturalWidth > 0,
          uppercase: h2Style?.textTransform === "uppercase",
          truncated: h2 ? h2.scrollWidth > h2.clientWidth + 1 : false,
          iconNoBox: zeenStyle ? zeenStyle.backgroundColor === "rgba(0, 0, 0, 0)" && zeenStyle.borderTopWidth === "0px" : false,
          noLeadingNumber: h2 ? !/^\s*0[1-4]\b/.test(h2.textContent || "") : false,
          indentPx: zeenRect && iconRect ? Math.round(iconRect.left - zeenRect.left) : 0,
        };
      })
    );
    assertions.push({
      name: "Home is 1 unified box; Zeen icons replace 01-04, uppercase, untruncated, bare icons, indented children",
      ok:
        cardHeaderAudit.length === 4 &&
        cardHeaderAudit.every(
          (c) => c.hasZeenIcon && c.uppercase && !c.truncated && c.iconNoBox && c.noLeadingNumber && c.indentPx >= 40
        ),
      detail: JSON.stringify(cardHeaderAudit),
    });

    // 5b. Verify Tooltip hover AND ContextMenu right-click work on HomeDashboard child rows
    const gmailBtn = page.locator('[data-tour="home-cards"] button').filter({ hasText: "Gmail Sinh viên" }).first();
    const hasNativeTitle = await gmailBtn.evaluate((el) => el.hasAttribute("title"));
    await gmailBtn.hover();
    await page.waitForTimeout(550);
    const tooltipVisible = await page.locator('[role="tooltip"]').first().isVisible().catch(() => false);
    await page.screenshot({ path: path.join(OUT_DIR, "dark-home-tooltip.png") });
    assertions.push({
      name: "Home row shows Radix Tooltip (no native title attribute)",
      ok: !hasNativeTitle && tooltipVisible,
      detail: `hasNativeTitle=${hasNativeTitle} tooltipVisible=${tooltipVisible}`,
    });

    await gmailBtn.click({ button: "right" });
    await page.waitForTimeout(200);
    const menuVisible = await page.locator('[role="menu"]').first().isVisible().catch(() => false);
    assertions.push({
      name: "Home row opens PortalContextMenu on right-click",
      ok: menuVisible,
    });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);

    // 5c. Open two portals to verify NO green open-tab dots on Home or Rail pinned items
    await page.locator('[data-tour="home-cards"] button').filter({ hasText: "UEH Student Portal" }).first().click();
    await page.waitForTimeout(200);
    await page.locator("aside button").filter({ hasText: "Trang chủ" }).first().click();
    await page.waitForTimeout(200);
    await page.locator('[data-tour="home-cards"] button').filter({ hasText: "LMS – Học trực tuyến" }).first().click();
    await page.waitForTimeout(200);
    await page.locator("aside button").filter({ hasText: "Trang chủ" }).first().click();
    await page.waitForTimeout(250);

    const openDotHome = await page.locator('[data-tour="home-cards"] button span.bg-success').count();
    const openDotRail = await page.locator('[data-tour="rail-pinned"] button span.bg-rail-success').count();
    const openChipTextCount = await page.locator('[data-tour="home-cards"] button').filter({ hasText: "Đang mở" }).count();
    assertions.push({
      name: "No open-tab green dots or 'Đang mở' chips on Home or Rail pinned items",
      ok: openDotHome === 0 && openDotRail === 0 && openChipTextCount === 0,
      detail: `openDotHome=${openDotHome} openDotRail=${openDotRail} openChipTextCount=${openChipTextCount}`,
    });
    await page.screenshot({ path: path.join(OUT_DIR, "dark-home-opentabs.png") });
    results.push(await runAxe(page, "dark-home-opentabs"));

    await setTheme(page, "light");
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(OUT_DIR, "light-home-opentabs.png") });
    results.push(await runAxe(page, "light-home-opentabs"));
    await setTheme(page, "dark");

    // 5e. Verify ZERO broken Zeen icon images on Home
    const brokenHomeImgs = await page.locator("img").evaluateAll((imgs) =>
      imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute("src"))
    );
    assertions.push({
      name: "All Zeen icons & images loaded cleanly on Home",
      ok: brokenHomeImgs.length === 0,
      detail: JSON.stringify(brokenHomeImgs),
    });

    // 5d. Verify Account footer does NOT truncate "UEH · SSO · Teams"
    const accountLabel = await page.locator('[data-tour="rail-auth"] p').nth(1).evaluate((el) => ({
      text: el.textContent,
      truncated: el.scrollWidth > el.clientWidth + 1,
    }));
    assertions.push({
      name: "Account rail subtitle not truncated",
      ok: !accountLabel.truncated,
      detail: JSON.stringify(accountLabel),
    });

    // 6. Verify 900x600 minimum window size overflow
    await page.setViewportSize({ width: 900, height: 600 });
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(OUT_DIR, "dark-home-900x600.png") });
    const overflow900 = await checkOverflow(page);
    assertions.push({ name: "No horizontal overflow (900x600 home)", ok: !overflow900 });
  } finally {
    await browser.close();
  }

  console.log("\n=== ASSERTIONS ===");
  let failed = false;
  for (const a of assertions) {
    console.log(`${a.ok ? "PASS" : "FAIL"}  ${a.name}${a.detail ? ` — ${a.detail}` : ""}`);
    if (!a.ok) failed = true;
  }

  console.log("\n=== AXE-CORE WCAG 2.1 AA AUDIT ===");
  for (const r of results) {
    console.log(`${r.severeCount === 0 ? "PASS" : "FAIL"}  ${r.label}: ${r.severeCount} critical/serious, ${r.minorCount} moderate/minor`);
    for (const s of r.severe) console.log(`   - ${s}`);
    if (r.severeCount > 0) failed = true;
  }

  console.log(`\nConsole errors: ${consoleErrors.length}`);
  for (const e of consoleErrors) console.log(`  ERR: ${e}`);
  if (consoleErrors.length > 0) failed = true;

  console.log(`\nScreenshots saved to: ${OUT_DIR}`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
