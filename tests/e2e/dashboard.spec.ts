import { expect, test } from "@playwright/test";
import { localDateTimeToInstant } from "@/lib/appointment-domain";
import { queryTestDatabase } from "./database";

function shiftDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

async function expectedDashboardCounts() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const today = `${values.year}-${values.month}-${values.day}`;
  const todayStart = localDateTimeToInstant(`${today}T00:00`);
  const tomorrowStart = localDateTimeToInstant(`${shiftDateKey(today, 1)}T00:00`);
  const weekStart = localDateTimeToInstant(`${shiftDateKey(today, -6)}T00:00`);
  const [todayRows, waiting, weekly] = await Promise.all([
    queryTestDatabase<{ status: string }>('SELECT "status" FROM "Appointment" WHERE "date" >= $1 AND "date" < $2', [todayStart, tomorrowStart]),
    queryTestDatabase<{ count: number }>('SELECT COUNT(*)::int AS count FROM "Appointment" WHERE "status" = $1', ["WAITING"]),
    queryTestDatabase<{ count: number }>('SELECT COUNT(*)::int AS count FROM "Appointment" WHERE "date" >= $1 AND "date" < $2', [weekStart, tomorrowStart]),
  ]);
  return {
    today: todayRows.rows.length,
    completed: todayRows.rows.filter(({ status }) => status === "COMPLETED").length,
    remaining: todayRows.rows.filter(({ status }) => !["COMPLETED", "CANCELLED", "NO_SHOW", "LEFT"].includes(status)).length,
    waiting: waiting.rows[0].count,
    weekly: weekly.rows[0].count,
  };
}

test("dashboard shows the clinic overview with four data-backed KPIs and a responsive composition", async ({ page }) => {
  const expected = await expectedDashboardCounts();
  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { name: "Good morning, Doctor." })).toBeVisible();
  await expect(page.getByRole("img", { name: "Notifications" })).toBeVisible();
  await expect(page.locator(".doctor-profile-dropdown")).toBeVisible();
  await expect(page.locator(".topbar-customizer, .topbar-settings, .topbar-cabinet")).toHaveCount(0);
  const summary = page.getByRole("region", { name: "Today's clinic summary" });
  await expect(summary.getByRole("article")).toHaveCount(4);
  await expect(summary.locator(".metric-value")).toHaveText([expected.today, expected.completed, expected.remaining, expected.waiting].map(String));
  for (const label of ["Today's Appointments", "Completed", "Upcoming", "Waiting Patients"]) {
    await expect(summary.getByRole("heading", { name: label, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("region", { name: "Weekly appointments" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Today's appointments" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Today's appointments" }).locator(".appointment-total")).toContainText(String(expected.today));
  await expect(page.getByRole("region", { name: "Today's appointments" }).locator(".appointment-row")).toHaveCount(expected.today);
  if (expected.weekly === 0) {
    await expect(page.locator(".dashboard-chart-empty")).toBeVisible();
    await expect(page.locator(".weekly-chart")).toHaveCount(0);
  } else {
    await expect(page.getByRole("region", { name: "Weekly appointments" }).locator(".chart-footnote-total")).toContainText(String(expected.weekly));
  }
  await expect(page.getByRole("region", { name: "Next consultation" })).toBeVisible();
  if (await page.locator(".next-card-empty").count()) await expect(page.locator(".next-card-empty .dashboard-empty-art")).toBeVisible();
  await expect(page.getByRole("region", { name: "Waiting room" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Waiting room" }).locator(".waiting-count")).toHaveText(String(expected.waiting));
  if (expected.waiting === 0) await expect(page.locator(".waiting-empty-state .dashboard-empty-art")).toBeVisible();
  else await expect(page.getByRole("region", { name: "Waiting room" }).locator(".waiting-person")).toHaveCount(expected.waiting);
  if (expected.today === 0) await expect(page.locator(".dashboard-empty-state-appointments .dashboard-empty-art")).toBeVisible();
  else await expect(page.getByRole("region", { name: "Today's appointments" }).locator(".appointment-row")).toHaveCount(expected.today);
  await expect(page.locator(".app-shell-dashboard .app-sidebar")).toBeVisible();
  await expect(page.locator(".dashboard-feature-grid .chart-panel")).toBeVisible();
  await expect(page.locator(".dashboard-feature-grid .next-card")).toBeVisible();
  await expect(page.locator(".hero-date-icon")).toBeVisible();
  const desktopHero = await page.locator(".medical-hero").evaluate((element) => ({ copy: element.querySelector(".hero-copy")!.getBoundingClientRect().toJSON(), date: element.querySelector(".hero-date")!.getBoundingClientRect().toJSON() }));
  expect(desktopHero.date.x).toBeGreaterThan(desktopHero.copy.right);
  expect(Math.abs((desktopHero.date.y + desktopHero.date.height / 2) - (desktopHero.copy.y + desktopHero.copy.height / 2))).toBeLessThan(24);
  const desktopMetricTops = await page.locator(".metric-card").evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().top));
  expect(Math.max(...desktopMetricTops) - Math.min(...desktopMetricTops)).toBeLessThan(2);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".mobile-brand")).toBeVisible();
  await expect(page.locator(".app-shell-dashboard .app-sidebar")).toBeHidden();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const mobileMetricRects = await page.locator(".metric-card").evaluateAll((cards) => cards.map((card) => { const rect = card.getBoundingClientRect(); return { top: rect.top, width: rect.width, height: rect.height }; }));
  expect(mobileMetricRects).toHaveLength(4);
  expect(mobileMetricRects.every((rect) => rect.height <= 75 && rect.width > 340)).toBe(true);
  const mobilePositions = await page.locator(".metric-card, .chart-panel, .next-card, .appointments-panel, .waiting-panel").evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().top));
  expect(mobilePositions).toEqual([...mobilePositions].sort((a, b) => a - b));
  const mobileHero = await page.locator(".medical-hero").evaluate((element) => ({ copy: element.querySelector(".hero-copy")!.getBoundingClientRect().toJSON(), date: element.querySelector(".hero-date")!.getBoundingClientRect().toJSON() }));
  expect(mobileHero.date.y).toBeGreaterThanOrEqual(mobileHero.copy.bottom);
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await page.getByRole("button", { name: "Customize Your Dashboard" }).click();
  const customizer = page.getByRole("dialog", { name: "Customize Ember" });
  await expect(customizer).toBeVisible();
  await customizer.getByRole("button", { name: "Close Customizer" }).click();
});
