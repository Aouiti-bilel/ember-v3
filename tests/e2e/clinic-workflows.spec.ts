import { expect, test } from "@playwright/test";

function nextMondayAtTen() {
  const now = new Date();
  const daysUntilMonday = ((8 - now.getDay()) % 7) || 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilMonday, 10, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}T10:00`;
}

test("patient, scheduled appointment, emergency arrival, queue priority, and terminal history workflow", async ({ page }) => {
  const unique = `E2E ${Date.now()}`;
  const browserErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(`[console] ${message.text()}`);
  });
  page.on("pageerror", (error) => browserErrors.push(`[pageerror] ${error.stack ?? error.message}`));
  page.on("requestfailed", (request) => console.error(`[browser requestfailed] ${request.method()} ${request.url()}: ${request.failure()?.errorText ?? "unknown error"}`));
  page.on("response", (response) => {
    if (response.status() >= 400) console.error(`[browser http ${response.status()}] ${response.request().method()} ${response.url()}`);
  });

  console.log("[e2e step] apply dark theme and create patient");
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Customize Your Dashboard" }).click();
  const customizer = page.getByRole("dialog", { name: "Customize Ember" });
  await customizer.locator("label.theme-option").filter({ hasText: "Dark" }).click();
  await customizer.getByRole("button", { name: "Close Customizer" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.goto("/patients/new");
  await expect(page.locator(".app-page-context")).toHaveText("Add patient");
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Patients", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByLabel(/Full name/).fill(`${unique} Patient`);
  await page.getByLabel("Phone").fill("+21620123456");
  await page.getByLabel("Date of birth").fill("1990-04-03");
  await page.getByRole("button", { name: "Save patient" }).click();
  await expect(page.getByRole("heading", { name: `${unique} Patient` })).toBeVisible();
  const patientPath = new URL(page.url()).pathname;
  await expect(page.locator(".app-page-context")).toHaveText("Patient record");
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Patients", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".patient-detail-card").first()).toHaveCSS("background-color", "rgb(25, 37, 31)");
  await page.goto(`${patientPath}/edit`);
  await expect(page.locator(".app-page-context")).toHaveText("Edit patient");
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Patients", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".patient-form-card")).toHaveCSS("background-color", "rgb(25, 37, 31)");
  await page.goto(patientPath);

  await page.goto("/patients/new");
  await page.getByLabel(/Full name/).fill(`${unique.toLowerCase()} patient`);
  await page.getByLabel("Phone").fill("20 123 456");
  await page.getByLabel("Date of birth").fill("1990-04-03");
  await page.getByRole("button", { name: "Save patient" }).click();
  await expect(page.locator(".duplicate-warning")).toContainText("Possible matches found");
  await page.getByRole("button", { name: "Create separate patient record" }).click();
  await expect(page.getByRole("heading", { name: new RegExp(`${unique.toLowerCase()} patient`, "i") })).toBeVisible();

  console.log("[e2e step] configure clinic hours");
  await page.goto("/clinic-hours");
  await expect(page.locator(".app-page-context")).toHaveText("Clinic settings");
  await expect(page.getByRole("navigation", { name: "Clinic settings" }).getByRole("link", { name: "Working hours", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".clinic-day-form").first()).toHaveCSS("background-color", "rgb(25, 37, 31)");
  const mondayCard = page.locator(".clinic-day-form").filter({ has: page.getByRole("heading", { name: "Monday" }) });
  await mondayCard.getByRole("checkbox", { name: "Open" }).check();
  await mondayCard.getByLabel("Opens").fill("09:00");
  await mondayCard.getByLabel("Closes").fill("17:00");
  await mondayCard.getByRole("button", { name: "Save day" }).click();
  await expect(mondayCard.getByRole("status")).toHaveText("Saved");
  await page.reload();
  const savedMondayCard = page.locator(".clinic-day-form").filter({ has: page.getByRole("heading", { name: "Monday" }) });
  await expect(savedMondayCard.getByRole("checkbox", { name: "Open" })).toBeChecked();
  await expect(savedMondayCard.getByLabel("Opens")).toHaveValue("09:00");
  await expect(savedMondayCard.getByLabel("Closes")).toHaveValue("17:00");

  console.log("[e2e step] book and complete scheduled appointment");
  const appointmentDateTime = nextMondayAtTen();
  const appointmentDate = appointmentDateTime.slice(0, 10);
  await page.goto(`/appointments/new?date=${appointmentDate}`);
  await expect(page.locator(".app-page-context")).toHaveText("New appointment");
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Appointments", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".patient-form-card")).toHaveCSS("background-color", "rgb(25, 37, 31)");
  await page.locator('select[name="patientId"]').selectOption({ label: `${unique} Patient` });
  await page.getByRole("radio", { name: /10:00 Available/ }).check();
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(page.getByRole("heading", { name: `${unique} Patient` })).toBeVisible();
  const appointmentPath = new URL(page.url()).pathname;
  await expect(page.locator(".app-page-context")).toHaveText("Appointment");
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Appointments", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".patient-detail-card").first()).toHaveCSS("background-color", "rgb(25, 37, 31)");
  await page.goto(`${appointmentPath}/edit`);
  await expect(page.locator(".app-page-context")).toHaveText("Edit appointment");
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Appointments", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".patient-form-card")).toHaveCSS("background-color", "rgb(25, 37, 31)");
  await page.goto(appointmentPath);
  await page.getByRole("button", { name: "Waiting" }).click();
  await page.getByRole("button", { name: "In consultation" }).click();
  await page.getByRole("button", { name: "Completed" }).click();
  await expect(page.getByText("Completed", { exact: true })).toBeVisible();

  console.log("[e2e step] register prioritized emergency and mark LEFT");
  await page.goto("/waiting-room");
  await expect(page.locator(".app-page-context")).toHaveText("Waiting Room");
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Waiting Room", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".waiting-queue-panel")).toHaveCSS("background-color", "rgb(25, 37, 31)");
  await expect(page.locator(".patient-empty p")).toHaveCSS("color", "rgb(160, 177, 168)");
  await expect(page.locator(".walk-in-panel > p")).toHaveCSS("color", "rgb(160, 177, 168)");
  await page.getByLabel("Register during arrival").check();
  await page.getByLabel(/Full name/).fill(`${unique} Emergency`);
  await page.getByLabel("Visit type").selectOption("EMERGENCY");
  await page.getByLabel("Prioritize in the waiting queue").check();
  await page.getByRole("button", { name: "Record arrival" }).click();
  await expect(page.getByRole("link", { name: `${unique} Emergency` })).toBeVisible();
  await expect(page.getByText("Priority ↑")).toBeVisible();
  await page.getByRole("link", { name: `${unique} Emergency` }).click();
  await page.getByRole("button", { name: "In consultation" }).click();
  await page.getByRole("button", { name: "Left before consultation" }).click();
  await expect(page.locator(".patient-status")).toHaveText("Left before consultation");

  console.log("[e2e step] archive terminal patient and verify preserved history");
  await page.goto("/patients");
  await page.getByRole("link", { name: `${unique} Emergency` }).click();
  await page.getByRole("button", { name: "Archive patient" }).click();
  await expect(page.getByRole("status")).toHaveText("Patient archived. Appointment history is preserved.");
  await expect(page.getByRole("heading", { name: "Appointment history" })).toBeVisible();
  expect(browserErrors).toEqual([]);
});
