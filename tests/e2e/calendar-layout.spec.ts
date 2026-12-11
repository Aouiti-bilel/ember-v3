import { expect, test } from "@playwright/test";
import { Client } from "pg";

test("calendar view controls and bounded layouts adapt to desktop and mobile", async ({ page }) => {
  const databaseUrl = process.env.EMBER_E2E_DATABASE_URL;
  if (!databaseUrl) throw new Error("The isolated E2E database URL is required for synthetic calendar records.");
  const database = new Client({ connectionString: databaseUrl });
  await database.connect();
  try {
  const patientResult = await database.query<{ id: string }>('SELECT "id" FROM "Patient" LIMIT 1');
  const patientId = patientResult.rows[0]?.id;
  if (!patientId) throw new Error("The isolated E2E patient fixture is missing.");
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(Date.UTC(2026, 11, 9, 8 + index, 0));
    const status = index === 5 ? "CONFIRMED" : index === 6 ? "WAITING" : index % 2 === 0 ? "SCHEDULED" : "CONFIRMED";
    await database.query(
      'INSERT INTO "Appointment" ("id", "patientId", "date", "type", "status", "arrivedAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, \'CONSULTATION\', $4::"AppointmentStatus", $5, NOW(), NOW())',
      [`calendar-overflow-${index}`, patientId, date, status, status === "WAITING" ? new Date() : null],
    );
  }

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
    await expect(page.locator(".calendar-metrics")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Manage appointments" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Today" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Previous period" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Next period" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const ninth = page.locator(".calendar-month .calendar-day").filter({ has: page.locator('time[datetime="2026-12-09"]') });
    await expect(ninth.locator(".calendar-day-event")).toHaveCount(5);
    const moreButton = ninth.getByRole("button", { name: "+2 more appointments" });
    await expect(moreButton).toBeVisible();
    await moreButton.click();
    const overflowDialog = page.locator(".calendar-overflow-dialog");
    await expect(overflowDialog).toBeVisible();
    await expect(overflowDialog.locator("a.calendar-event")).toHaveCount(2);
    await expect(overflowDialog.locator(".calendar-event-confirmed")).toHaveCount(1);
    await expect(overflowDialog.locator(".calendar-event-waiting")).toHaveCount(1);
    await page.screenshot({ path: `test-results/calendar-verification/${viewport.width < 768 ? "mobile" : "desktop"}-month-overflow.png` });
    await overflowDialog.getByRole("button", { name: "Close" }).click();
    await expect(overflowDialog).not.toBeVisible();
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
  } finally {
    await database.query('DELETE FROM "Appointment" WHERE "id" LIKE $1', ["calendar-overflow-%"]);
    await database.end();
  }
});

test("documentation is reachable from desktop and mobile navigation", async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/calendar?view=month&date=2026-12-09");
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    if (viewport.width < 768) {
      await page.getByRole("button", { name: "Open navigation menu" }).click();
      await page.getByRole("dialog", { name: "Navigation" }).getByRole("link", { name: "Documentation" }).click();
    } else {
      await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Documentation" }).click();
    }
    await expect(page).toHaveURL(/\/documentation$/);
    await expect(page.getByRole("heading", { name: "Documentation", level: 1 })).toBeVisible();
    const availability = page.getByRole("complementary", { name: "Feature availability" });
    await expect(availability.getByText("Available now", { exact: true })).toBeVisible();
    await expect(availability.getByText("Planned", { exact: true })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Calendar and calendar views" })).toBeVisible();
    await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Patient management" }).click();
    await expect(page).toHaveURL(/#patients$/);
    await expect(page.locator("#patients")).toBeInViewport();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    const device = viewport.width < 768 ? "mobile" : "desktop";
    await page.screenshot({ path: `test-results/documentation-verification/${device}.png`, fullPage: true });
  }
});
