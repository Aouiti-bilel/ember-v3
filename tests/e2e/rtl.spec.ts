import { expect, test } from "@playwright/test";

const directions = { en: "ltr", fr: "ltr", ar: "rtl" } as const;
const locales = ["en", "fr", "ar"] as const;

async function setTestLocale(page: import("@playwright/test").Page, locale: keyof typeof directions) {
  await page.context().addCookies([{ name: "ember-v3-locale", value: locale, domain: "127.0.0.1", path: "/" }]);
}

test("locale direction mirrors shell, calendar, navigation drawer, and Customizer responsively", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  for (const locale of locales) {
    await setTestLocale(page, locale);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/dashboard");
    const rtl = directions[locale] === "rtl";
    await expect(page.locator("html")).toHaveAttribute("dir", directions[locale]);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const fontFamily = await page.locator("body").evaluate((element) => getComputedStyle(element).fontFamily);
    expect(fontFamily).toContain(locale === "ar" ? "Segoe UI" : "system-ui");
    if (rtl) await page.screenshot({ path: "test-results/rtl-ar-desktop-dashboard.png", fullPage: true });
    if (locale === "fr") await page.screenshot({ path: "test-results/identity-fr-desktop-dashboard.png", fullPage: true });
    const sidebarBox = await page.locator(".app-sidebar").boundingBox();
    expect(sidebarBox).not.toBeNull();
    expect(sidebarBox!.x).toBe(rtl ? 1192 : 0);
    await expect(page.locator(".app-shell")).toHaveCSS("grid-template-columns", "248px 1192px");

    await page.goto("/calendar");
    if (rtl) await page.screenshot({ path: "test-results/rtl-ar-desktop-calendar.png", fullPage: true });
    if (locale === "fr") await page.screenshot({ path: "test-results/identity-fr-desktop-calendar.png", fullPage: true });
    const weekdayHeadings = page.locator(".calendar-weekday-headings span");
    const firstDay = await weekdayHeadings.nth(0).boundingBox();
    const lastDay = await weekdayHeadings.nth(6).boundingBox();
    expect(firstDay).not.toBeNull();
    expect(lastDay).not.toBeNull();
    expect(firstDay!.x > lastDay!.x).toBe(rtl);
    if (rtl) await expect(weekdayHeadings.nth(0)).toHaveText("الأحد");
    await page.goto("/calendar?view=week");
    const firstWeekDay = page.locator(".calendar-week .calendar-day time").first();
    const firstWeekdayNumber = await firstWeekDay.evaluate((element) => new Date(`${element.getAttribute("datetime")}T00:00:00Z`).getUTCDay());
    expect(firstWeekdayNumber).toBe(rtl ? 0 : 1);
    for (const width of [1920, 1366, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/calendar?view=day&date=2026-12-07");
      await expect(page.locator(".calendar-day-view")).toBeVisible();
      await expect(page.locator(".calendar-timeline-panel")).toBeVisible();
      await expect(page.locator(".calendar-availability-panel")).toBeVisible();
      await expect(page.locator('.calendar-view-switch a[aria-current="page"]')).toHaveText(locale === "ar" ? "يوم" : locale === "fr" ? "Jour" : "Day");
      await expect(page.locator(".calendar-actions > a").first()).toHaveAttribute("href", /view=day/);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await page.goto("/calendar");
    const previousArrowTransform = await page.locator(".calendar-actions > a").first().evaluate((element) => getComputedStyle(element).transform);
    expect(previousArrowTransform).toBe(rtl ? "matrix(-1, 0, 0, 1, 0, 0)" : "none");

    await page.setViewportSize({ width: 900, height: 1000 });
    await page.goto("/dashboard");
    if (rtl) await page.screenshot({ path: "test-results/rtl-ar-tablet-dashboard.png", fullPage: true });
    if (locale === "fr") await page.screenshot({ path: "test-results/identity-fr-tablet-dashboard.png", fullPage: true });
    const tabletSidebar = await page.locator(".app-sidebar").boundingBox();
    expect(tabletSidebar).not.toBeNull();
    expect(tabletSidebar!.width).toBe(72);
    expect(tabletSidebar!.x).toBe(rtl ? 828 : 0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    const customizerButton = page.getByRole("button", { name: locale === "ar" ? "تخصيص لوحة التحكم" : locale === "fr" ? "Personnaliser votre tableau de bord" : "Customize Your Dashboard" });
    await customizerButton.click();
    const customizer = page.getByRole("dialog");
    await expect(customizer).toBeVisible();
    const customizerBox = await customizer.boundingBox();
    expect(customizerBox).not.toBeNull();
    expect(customizerBox!.x).toBe(rtl ? 0 : 460);
    await page.keyboard.press("Escape");
    await expect(customizer).toBeHidden();
    await expect(customizerButton).toBeFocused();

    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/dashboard", "/calendar", "/appointments", "/patients", "/waiting-room", "/clinic-hours", "/appointments/new", "/patients/new"]) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("dir", directions[locale]);
      if (locale === "fr" && route === "/patients/new") await page.screenshot({ path: "test-results/identity-fr-mobile-patient-form.png", fullPage: true });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }

    await page.goto("/dashboard");
    await page.getByRole("button", { name: locale === "ar" ? "فتح قائمة التنقل" : locale === "fr" ? "Ouvrir le menu de navigation" : "Open navigation menu" }).click();
    const mobileDrawer = page.getByRole("dialog", { name: locale === "ar" ? "التنقل" : "Navigation" });
    await page.waitForTimeout(220);
    const mobileDrawerBox = await mobileDrawer.boundingBox();
    expect(mobileDrawerBox).not.toBeNull();
    expect(mobileDrawerBox!.x).toBe(rtl ? 70 : 0);
    await page.keyboard.press("Escape");

    if (locale === "ar") {
      await page.screenshot({ path: "test-results/rtl-ar-mobile-dashboard.png", fullPage: true });
      await page.getByRole("button", { name: "فتح قائمة التنقل" }).click();
      await page.getByRole("button", { name: "تخصيص لوحة التحكم" }).click();
      const mobileCustomizer = page.getByRole("dialog");
      await expect(mobileCustomizer).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: "test-results/rtl-ar-mobile-customizer.png", fullPage: true });
      await page.keyboard.press("Escape");
    }
  }
});

test("Arabic forms and mixed-direction input values retain their own direction", async ({ page }) => {
  await setTestLocale(page, "ar");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/patients/new");
  await page.screenshot({ path: "test-results/rtl-ar-mobile-patient-form.png", fullPage: true });
  await expect(page.getByLabel("الاسم الكامل")).toHaveAttribute("dir", "auto");
  await expect(page.getByLabel("الهاتف")).toHaveAttribute("dir", "ltr");
  await expect(page.getByLabel("البريد الإلكتروني")).toHaveAttribute("dir", "ltr");
  await expect(page.getByLabel("العنوان")).toHaveAttribute("dir", "auto");
  await page.getByRole("button", { name: "فتح التخصيص" }).click();
  const customizer = page.getByRole("dialog");
  await expect.poll(() => customizer.evaluate((element) => getComputedStyle(element).direction)).toBe("rtl");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Arabic routes stay RTL and overflow-free across desktop, tablet, mobile, and dark theme", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ember-v3-customizer-settings", JSON.stringify({ theme: "dark", accent: "teal", density: "spacious", contentWidth: "standard" }));
  });
  await setTestLocale(page, "ar");
  const viewports = [
    { width: 1440, height: 1000 },
    { width: 900, height: 1000 },
    { width: 390, height: 844 },
  ];
  const routes = ["/dashboard", "/calendar", "/patients", "/patients/new", "/appointments/new", "/waiting-room", "/clinic-hours"];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }

  await page.setViewportSize({ width: 900, height: 1000 });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "فتح التخصيص" }).click();
  const customizer = page.getByRole("dialog");
  await expect(customizer.locator(".customizer-panel")).toHaveCSS("background-color", "rgb(25, 37, 31)");
  const customizerBox = await customizer.boundingBox();
  expect(customizerBox?.x).toBe(0);
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await page.screenshot({ path: "test-results/rtl-ar-dark-mobile-dashboard.png", fullPage: true });
  await page.getByRole("button", { name: "فتح قائمة التنقل" }).click();
  const drawer = page.getByRole("dialog", { name: "التنقل" });
  await page.waitForTimeout(220);
  expect((await drawer.boundingBox())?.x).toBe(70);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press("Escape");
});

test("French LTR typography and surfaces remain readable in dark theme at each viewport", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ember-v3-customizer-settings", JSON.stringify({ theme: "dark", accent: "teal", density: "spacious", contentWidth: "standard" }));
  });
  await setTestLocale(page, "fr");
  const viewports = [
    { width: 1440, height: 1000 },
    { width: 900, height: 1000 },
    { width: 390, height: 844 },
  ];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const route of ["/dashboard", "/calendar", "/patients/new", "/waiting-room", "/clinic-hours"]) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("lang", "fr");
      await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/dashboard");
  await page.screenshot({ path: "test-results/identity-fr-dark-desktop-dashboard.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/patients/new");
  await page.screenshot({ path: "test-results/identity-fr-dark-mobile-patient-form.png", fullPage: true });
});
