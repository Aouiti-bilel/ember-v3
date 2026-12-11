import { expect, test } from "@playwright/test";

const destinations: { path: string; label: string; context?: string; navigationName?: string; expectedPath?: string }[] = [
  { path: "/dashboard", label: "Dashboard" },
  { path: "/calendar", label: "Calendar", context: "Calendar" },
  { path: "/appointments", label: "Appointments", context: "Appointments" },
  { path: "/appointments/new", label: "Appointments", context: "New appointment" },
  { path: "/patients", label: "Patients", context: "Patients" },
  { path: "/patients/new", label: "Patients", context: "Add patient" },
  { path: "/waiting-room", label: "Waiting Room", context: "Waiting Room" },
  { path: "/clinic-hours", label: "Working hours", context: "Clinic settings", navigationName: "Clinic settings" },
];

test("sidebar adapts across desktop and tablet while retaining route states", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/dashboard");
  const sidebar = page.getByRole("complementary", { name: "Ember application sidebar" });
  const pageContext = page.locator(".app-page-context");
  await expect(pageContext).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Notifications" })).toBeVisible();
  await expect(page.locator(".doctor-profile-dropdown")).toBeVisible();
  await expect(page.getByRole("button", { name: "Customize Your Dashboard" })).toBeEnabled();
  await expect(page.locator(".topbar-settings, .topbar-customizer, .topbar-cabinet")).toHaveCount(0);
  await expect(sidebar).toHaveCSS("width", "248px");
  await page.screenshot({ path: "test-results/navigation-desktop.png", fullPage: true });

  for (const route of destinations) {
    await page.goto(route.path);
    if (route.expectedPath) await expect(page).toHaveURL(new RegExp(`${route.expectedPath}$`));
    const navigation = page.getByRole("navigation", { name: route.navigationName ?? "Primary navigation" });
    await expect(navigation.getByRole("link", { name: route.label, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("img", { name: "Notifications" })).toBeVisible();
    await expect(page.locator(".doctor-profile-dropdown")).toBeVisible();
    await expect(page.locator(".doctor-profile-dropdown + .topbar-notifications")).toHaveCount(1);
    if (route.context) await expect(pageContext).toHaveText(route.context);
    else await expect(pageContext).toHaveCount(0);
  }

  await page.setViewportSize({ width: 900, height: 1000 });
  await page.goto("/dashboard");
  await expect(sidebar).toHaveCSS("width", "72px");
  await expect(page.locator(".app-main")).toHaveCSS("width", "828px");
  await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeHidden();
  await expect(pageContext).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/navigation-tablet.png", fullPage: true });
  for (const route of destinations) {
    await page.goto(route.path);
    if (route.expectedPath) await expect(page).toHaveURL(new RegExp(`${route.expectedPath}$`));
    const navigation = page.getByRole("navigation", { name: route.navigationName ?? "Primary navigation" });
    const link = navigation.getByRole("link", { name: route.label, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("title", route.label);
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("img", { name: "Notifications" })).toBeVisible();
    await expect(page.locator(".doctor-profile-dropdown")).toBeVisible();
    await expect(page.locator(".doctor-profile-dropdown + .topbar-notifications")).toHaveCount(1);
    if (route.context) await expect(pageContext).toHaveText(route.context);
    else await expect(pageContext).toHaveCount(0);
  }
  await page.goto("/calendar");
  const appointmentsLink = page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Appointments", exact: true });
  await appointmentsLink.hover();
  await expect.poll(() => appointmentsLink.evaluate((element) => getComputedStyle(element, "::after").opacity)).toBe("1");
});

test("mobile navigation drawer supports keyboard, focus return, scroll lock, and route selection", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await page.screenshot({ path: "test-results/navigation-mobile.png", fullPage: true });

  const sidebar = page.getByRole("complementary", { name: "Ember application sidebar" });
  const menuButton = page.getByRole("button", { name: "Open navigation menu" });
  const pageContext = page.locator(".app-page-context");
  await expect(sidebar).toBeHidden();
  await expect(menuButton).toBeVisible();
  await expect(page.getByRole("link", { name: "Ember dashboard" }).first()).toBeVisible();
  await expect(page.locator(".app-topbar")).toHaveCSS("height", "58px");
  await expect(page.getByRole("img", { name: "Notifications" })).toBeVisible();
  await expect(page.locator(".doctor-profile-trigger")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await menuButton.focus();
  await page.keyboard.press("Enter");

  const drawer = page.getByRole("dialog", { name: "Navigation" });
  const closeButton = drawer.getByRole("button", { name: "Close navigation menu" });
  const brandLink = drawer.getByRole("link", { name: "Ember dashboard" });
  const drawerCustomizer = drawer.getByRole("button", { name: "Customize Your Dashboard" });
  await expect(drawer).toBeVisible();
  await expect(closeButton).toBeVisible();
  await expect(closeButton).toBeFocused();
  await expect(drawer.getByRole("button", { name: "Customize Your Dashboard" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => [document.documentElement.style.overflow, document.body.style.overflow])).toEqual(["hidden", "hidden"]);
  await page.waitForTimeout(220);
  await page.screenshot({ path: "test-results/navigation-mobile-drawer.png", fullPage: true });

  await brandLink.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(drawerCustomizer).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(brandLink).toBeFocused();
  await closeButton.focus();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(menuButton).toBeFocused();
  await expect.poll(() => page.evaluate(() => [document.documentElement.style.overflow, document.body.style.overflow])).toEqual(["", ""]);

  await menuButton.press("Enter");
  let reopenedDrawer = page.getByRole("dialog", { name: "Navigation" });
  await reopenedDrawer.getByRole("button", { name: "Close navigation menu" }).click();
  await expect(reopenedDrawer).toHaveCount(0);
  await expect(menuButton).toBeFocused();

  await menuButton.press("Enter");
  reopenedDrawer = page.getByRole("dialog", { name: "Navigation" });
  await reopenedDrawer.getByRole("link", { name: "Patients", exact: true }).click();
  await expect(page).toHaveURL(/\/patients$/);
  await expect(reopenedDrawer).toHaveCount(0);
  await expect(menuButton).toBeFocused();

  for (const route of destinations.filter((item) => ["/dashboard", "/calendar", "/patients", "/waiting-room", "/clinic-hours"].includes(item.path))) {
    await page.goto(route.path);
    if (route.context) await expect(pageContext).toHaveText(route.context);
    else await expect(pageContext).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
