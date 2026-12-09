import { expect, test } from "@playwright/test";

const majorRoutes = ["/dashboard", "/calendar", "/patients", "/waiting-room", "/clinic-hours"];
const themedSurfaces = [
  { path: "/dashboard", selector: ".metric-card" },
  { path: "/calendar", selector: ".calendar-grid" },
  { path: "/appointments/new", selector: ".patient-form-card" },
  { path: "/patients", selector: ".patient-table" },
  { path: "/patients/new", selector: ".patient-form-card" },
  { path: "/waiting-room", selector: ".waiting-queue-panel" },
  { path: "/clinic-hours", selector: ".clinic-day-form" },
];

test("Customizer applies theme, accent, density, and layout preferences accessibly", async ({ page }) => {
  const browserErrors: string[] = [];
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/dashboard");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(root).toHaveAttribute("data-accent", "teal");
  await expect(root).toHaveAttribute("data-density", "spacious");
  await page.screenshot({ path: "test-results/customizer-light-dashboard.png", fullPage: true });

  const trigger = page.getByRole("button", { name: "Customize Your Dashboard" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Customize Ember" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("radio", { name: /System/ })).toBeChecked();
  await expect(dialog.getByText("Teal")).toBeVisible();
  await expect(dialog.getByText("Spacious")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Standard" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => root.evaluate((element) => getComputedStyle(element).getPropertyValue("--density-scale").trim())).toBe("1");
  await dialog.getByRole("radio", { name: /System/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("radio", { name: /Light/ })).toBeChecked();
  await expect(root).toHaveAttribute("data-theme", "light");
  await dialog.locator("label.theme-option").filter({ hasText: "System" }).click();
  await expect(dialog.getByRole("radio", { name: /System/ })).toBeChecked();
  await page.setViewportSize({ width: 2200, height: 1100 });
  await expect.poll(() => page.locator(".dashboard-shell").evaluate((element) => getComputedStyle(element).width)).toBe("1512px");

  await dialog.locator("label.theme-option").filter({ hasText: "Dark" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("data-theme-preference", "dark");
  await expect.poll(() => root.evaluate((element) => getComputedStyle(element).getPropertyValue("--paper").trim())).toBe("#19251f");
  await dialog.getByRole("button", { name: "Wide" }).click();
  await expect(root).toHaveAttribute("data-content-width", "wide");
  await expect(dialog.getByRole("button", { name: "Wide" })).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: "test-results/customizer-dark-panel.png", fullPage: true });
  await dialog.getByRole("button", { name: "Close Customizer" }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect.poll(() => page.locator(".dashboard-shell").evaluate((element) => getComputedStyle(element).width)).toBe("1680px");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: "test-results/customizer-dark-dashboard.png", fullPage: true });

  for (const route of themedSurfaces) {
    await page.goto(route.path);
    await expect(root).toHaveAttribute("data-theme", "dark");
    await expect(root).toHaveAttribute("data-content-width", "wide");
    await expect(root).toHaveAttribute("data-accent", "teal");
    await expect.poll(() => root.evaluate((element) => getComputedStyle(element).getPropertyValue("--accent").trim())).toBe("#69b5a4");
    await expect.poll(() => page.locator(route.selector).first().evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(25, 37, 31)");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/customizer-dark-${route.path.slice(1).replaceAll("/", "-") || "dashboard"}.png`, fullPage: true });
  }

  for (const route of majorRoutes) {
    await page.goto(route);
    await expect(root).toHaveAttribute("data-theme", "dark");
  }

  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("data-content-width", "wide");
  await trigger.click();
  await expect(dialog.getByRole("radio", { name: /Dark/ })).toBeChecked();
  await expect(dialog.getByRole("button", { name: "Wide" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(browserErrors).toEqual([]);
});

test("saved theme bootstrap runs in the document head before first paint", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ember-v3-customizer-settings", JSON.stringify({ theme: "dark", accent: "teal", density: "spacious", contentWidth: "standard" }));
    (window as Window & { emberFirstPaintTheme?: string | null }).emberFirstPaintTheme = null;
    const observer = new PerformanceObserver((list) => {
      if (list.getEntries().some((entry) => entry.name === "first-contentful-paint")) {
        (window as Window & { emberFirstPaintTheme?: string | null }).emberFirstPaintTheme = document.documentElement.dataset.theme ?? null;
        observer.disconnect();
      }
    });
    observer.observe({ type: "paint", buffered: true });
  });
  await page.goto("/dashboard");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => page.evaluate(() => (window as Window & { emberFirstPaintTheme?: string | null }).emberFirstPaintTheme)).toBe("dark");
  await expect(page.locator("head #ember-customizer-bootstrap")).toHaveCount(1);
});

test("system theme follows the device until an explicit theme is selected", async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dashboard");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("data-theme-preference", "system");

  const trigger = page.getByRole("button", { name: "Customize Your Dashboard" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Customize Ember" });
  await dialog.locator("label.theme-option").filter({ hasText: "Light" }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(root).toHaveAttribute("data-theme-preference", "light");
  await dialog.locator("label.theme-option").filter({ hasText: "System" }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveAttribute("data-theme", "light");
});

test("Customizer remains usable on mobile and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 1000 });
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Open Customizer" }).click();
  const tabletDialog = page.getByRole("dialog", { name: "Customize Ember" });
  await expect(tabletDialog).toBeVisible();
  await expect(tabletDialog).toHaveCSS("width", "440px");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(tabletDialog).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  await page.goto("/clinic-hours");
  await page.getByRole("button", { name: "Open Customizer" }).click();
  const dialog = page.getByRole("dialog", { name: "Customize Ember" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("width", "390px");
  await expect(dialog.getByRole("button", { name: "Wide" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect.poll(() => dialog.locator(".customizer-panel").evaluate((element) => getComputedStyle(element).animationDuration)).toBe("1e-05s");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
