import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { AppointmentStatus } from "@/generated/prisma/enums";
import { instantToLocalDateTime, localDateTimeToInstant } from "@/lib/appointment-domain";
import { queryTestDatabase } from "./database";

test("appointments management defaults to today, filters and stays usable on desktop and mobile", async ({ page }) => {
  const databaseUrl = process.env.EMBER_E2E_DATABASE_URL;
  if (!databaseUrl) throw new Error("The isolated E2E database URL is required for synthetic appointment records.");
  const { Client } = await import("pg");
  const database = new Client({ connectionString: databaseUrl });
  await database.connect();
  const idPrefix = `appointments-page-${randomUUID()}`;
  const patientId = `${idPrefix}-patient`;
  const patientName = `Appointments fixture ${randomUUID().slice(0, 8)}`;
  const today = instantToLocalDateTime(new Date()).slice(0, 10);
  try {
    await database.query(
      'INSERT INTO "Patient" ("id", "fullName", "normalizedFullName", "createdAt", "updatedAt") VALUES ($1, $2, $3, NOW(), NOW())',
      [patientId, patientName, patientName.toLocaleLowerCase()],
    );
    const statuses = [AppointmentStatus.SCHEDULED, AppointmentStatus.WAITING, AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED];
    for (let index = 0; index < statuses.length; index += 1) {
      await database.query(
        'INSERT INTO "Appointment" ("id", "patientId", "date", "durationMinutes", "type", "status", "arrivedAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, 30, \'CONSULTATION\', $4::"AppointmentStatus", $5, NOW(), NOW())',
        [`${idPrefix}-${index}`, patientId, localDateTimeToInstant(`${today}T${String(8 + index).padStart(2, "0")}:00`), statuses[index], statuses[index] === AppointmentStatus.WAITING || statuses[index] === AppointmentStatus.COMPLETED ? new Date() : null],
      );
    }
  } finally {
    await database.end();
  }

  const expected = await queryTestDatabase<{ status: string; count: number }>(
    'SELECT "status", COUNT(*)::int AS count FROM "Appointment" WHERE "date" >= $1 AND "date" < $2 GROUP BY "status"',
    [localDateTimeToInstant(`${today}T00:00`), localDateTimeToInstant(`${new Date(Date.parse(`${today}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)}T00:00`)],
  );
  const countFor = (status: string) => expected.rows.find((row) => row.status === status)?.count ?? 0;
  const total = expected.rows.reduce((sum, row) => sum + row.count, 0);

  try {
    for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      await page.goto("/appointments");
      await expect(page.getByRole("heading", { name: "Appointments", exact: true })).toBeVisible();
      await expect(page.getByRole("region", { name: "Appointment summary" }).locator("article strong")).toHaveText([
        String(total), String(countFor("SCHEDULED")), String(countFor("WAITING") + countFor("IN_CONSULTATION")), String(countFor("COMPLETED")),
      ]);
      await expect(page.locator('input[name="startDate"]')).toHaveValue(today);
      await expect(page.locator('input[name="endDate"]')).toHaveValue(today);
      const rows = page.locator(".appointments-management-row");
      await expect(rows).toHaveCount(total);
      const dateTimes = await rows.locator(".appointments-management-time time").evaluateAll((elements) => elements.map((element) => element.getAttribute("datetime") ?? ""));
      expect(dateTimes).toEqual([...dateTimes].sort());
      await expect(rows.filter({ hasText: patientName })).toHaveCount(4);

      await page.locator('select[name="status"]').selectOption(AppointmentStatus.WAITING);
      await page.getByRole("button", { name: "Apply filters" }).click();
      await expect(rows).toHaveCount(1);
      await expect(rows.first()).toContainText("Waiting");

      await page.goto("/appointments");
      await page.locator('input[name="patientSearch"]').fill(patientName);
      await page.getByRole("button", { name: "Apply filters" }).click();
      await expect(rows).toHaveCount(4);
      await expect(page.getByRole("link", { name: "View calendar" })).toHaveAttribute("href", `/calendar?view=day&date=${today}`);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const device = viewport.width < 768 ? "mobile" : "desktop";
      await page.screenshot({ path: `test-results/appointments-verification/${device}.png`, fullPage: true });
    }
  } finally {
    const cleanup = new Client({ connectionString: databaseUrl });
    await cleanup.connect();
    try {
      await cleanup.query('DELETE FROM "Appointment" WHERE "id" LIKE $1', [`${idPrefix}-%`]);
      await cleanup.query('DELETE FROM "Patient" WHERE "id" = $1', [patientId]);
    } finally {
      await cleanup.end();
    }
  }
});
