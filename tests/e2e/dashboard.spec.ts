import { expect, test } from "@playwright/test";

test("root route keeps Focus as the sole dashboard composition with exactly four approved KPIs", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Good morning, Doctor." })).toBeVisible();
  const summary = page.getByRole("region", { name: "Today's clinic summary" });
  await expect(summary.getByRole("article")).toHaveCount(4);
  for (const label of ["Today's Appointments", "Completed", "Remaining", "Waiting Patients"]) {
    await expect(summary.getByRole("heading", { name: label, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("region", { name: "Weekly appointments" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Visit overview" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Today's appointments" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Next consultation" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Quick actions" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Waiting room" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: /dashboard view/i })).toHaveCount(0);
});
