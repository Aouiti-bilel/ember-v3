import { expect, test } from "@playwright/test";

test("calendar view controls and bounded layouts adapt to desktop and mobile", async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/calendar?view=month&date=2026-12-09");
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });

    await expect(page.getByRole("heading", { name: "Appointments calendar" })).toBeVisible();
    const header = await page.locator(".app-topbar").boundingBox();
    const heading = await page.locator(".calendar-page .patient-page-header").boundingBox();
    expect(header).not.toBeNull();
    expect(heading).not.toBeNull();
    expect(heading!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
    await expect(page.getByRole("region", { name: "Calendar overview" }).locator(".calendar-metric")).toHaveCount(4);
    await expect(page.getByRole("link", { name: "Today" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Previous period" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Next period" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const device = viewport.width < 768 ? "mobile" : "desktop";
    await page.screenshot({ path: `test-results/calendar-verification/${device}-month.png`, fullPage: true });
    if (viewport.width < 768) {
      await expect(page.locator(".calendar-month")).toHaveCSS("overflow-x", "visible");
      await expect.poll(() => page.locator(".calendar-month").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    }

    await page.getByRole("link", { name: "7 days" }).click();
    const week = page.locator(".calendar-grid.calendar-week");
    await expect(week.locator(".calendar-day")).toHaveCount(7);
    await expect(week.locator(".calendar-day").first()).toHaveCSS("height", /px$/);
    if (viewport.width < 768) {
      await expect(week).toHaveCSS("overflow-x", "visible");
      const appointmentCounts = await week.locator(".calendar-day ul").evaluateAll((lists) => lists.map((list) => list.querySelectorAll("li").length));
      expect(appointmentCounts.every((count) => count <= 3)).toBe(true);
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/calendar-verification/${device}-week.png`, fullPage: true });

    await page.getByRole("link", { name: "Day", exact: true }).click();
    await expect(page.locator(".calendar-day-view")).toBeVisible();
    await expect(page.locator(".calendar-day-columns")).toBeVisible();
    await expect.poll(() => page.locator(".calendar-slot-time").evaluateAll((labels) => labels.every((label) => label.scrollWidth <= label.clientWidth))).toBe(true);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/calendar-verification/${device}-day.png`, fullPage: true });
  }
});
