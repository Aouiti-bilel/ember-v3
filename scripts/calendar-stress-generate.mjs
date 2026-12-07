import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

const baseUrl = "https://ember-v3.vercel.app";
const date = "2026-12-14";
const marker = "EMBER_CALENDAR_STRESS_20261214_V1";
const names = ["Lina Ben Salem", "Karim Haddad", "Maya Trabelsi", "Omar Gharbi", "Nour Baccouche", "Adam Jaziri", "Salma Ben Youssef", "Yanis Mansour", "Ines Charfi", "Sami Kallel", "Leila Saidi", "Rayan Mezni", "Amira Kacem", "Hatem Dridi", "Sarra Tlili", "Fares Chatti"];
const root = process.cwd();
const outputDir = path.join(root, "test-results", "production-calendar");
const manifestPath = path.join(outputDir, "full-booked-2026-12-14-manifest.json");
const apply = process.argv.includes("--apply");

if (!apply) throw new Error("This writes fictional records to the production account. Review the preflight, then rerun with --apply.");
const email = process.env.EMBER_TEST_EMAIL;
const password = process.env.EMBER_TEST_PASSWORD;
if (!email || !password) throw new Error("Set EMBER_TEST_EMAIL and EMBER_TEST_PASSWORD in the process environment.");
mkdirSync(outputDir, { recursive: true });

function saveManifest(manifest) {
  const temporaryPath = `${manifestPath}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(manifest, null, 2)}\n`, { encoding: "utf8", flag: "w" });
  renameSync(temporaryPath, manifestPath);
}

function readManifest() {
  if (!existsSync(manifestPath)) return null;
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (manifest.owner !== marker || manifest.date !== date) throw new Error("Manifest ownership/date check failed; refusing to add or change records.");
  return manifest;
}

function patientName(index) {
  return `TEST_PATIENT_202612_${String(index + 1).padStart(3, "0")} · ${names[index]}`;
}

async function authenticate(page) {
  const signIn = await page.request.post(`${baseUrl}/api/auth/sign-in/email`, {
    data: { email, password, rememberMe: true },
    headers: { origin: baseUrl, "content-type": "application/json" },
  });
  if (signIn.status() !== 200) throw new Error(`Sign-in failed with HTTP ${signIn.status()}.`);
  const session = await page.request.get(`${baseUrl}/api/auth/get-session`);
  if (session.status() !== 200 || (await session.json()).user?.email !== email) throw new Error("Authenticated session verification failed.");
}

async function availableTimes(page) {
  await page.goto(`${baseUrl}/appointments/new?date=${date}`, { waitUntil: "networkidle" });
  return page.locator('input[name="dateTime"]:not([disabled])').evaluateAll((items) => items.map((item) => item.value));
}

async function waitForCreatedRecord(page, prefix, routeName) {
  await page.waitForURL((url) => {
    const segments = url.pathname.split("/").filter(Boolean);
    return segments[0] === prefix && segments.at(-1) !== routeName && url.pathname !== `/${prefix}/${routeName}`;
  }, { timeout: 30000 });
}

async function existingCalendarBooking(page, time) {
  await page.goto(`${baseUrl}/calendar?view=day&date=${date}`, { waitUntil: "networkidle" });
  const eventLinks = await page.locator(".calendar-day-view .calendar-event").evaluateAll((events) => events.map((event) => ({
    text: event.innerText.trim().replace(/\s+/g, " "), href: event.getAttribute("href") ?? event.querySelector("a")?.getAttribute("href"),
  })));
  const [hours, minutes] = time.slice(11).split(":").map(Number);
  const expectedTime = `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
  const event = eventLinks.find((entry) => entry.text.startsWith(expectedTime));
  if (!event?.href) return null;
  await page.goto(new URL(event.href, baseUrl).toString(), { waitUntil: "networkidle" });
  const details = await page.locator("main").innerText();
  const id = new URL(page.url()).pathname.split("/").at(-1);
  const patientName = (await page.locator("h1").textContent())?.trim();
  if (!details.includes(`${marker}|${time}`)) throw new Error(`Slot ${time} is occupied by a non-owned appointment; refusing to overwrite or duplicate it.`);
  return { id, dateTime: time, patientFullName: patientName, status: details.includes("Booked") ? "CONFIRMED" : "SCHEDULED" };
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  try {
    await authenticate(page);
    await context.addCookies([{ name: "ember-v3-locale", value: "en", url: baseUrl }]);

    const manifest = readManifest() ?? { owner: marker, date, timezone: "Africa/Tunis", createdAt: new Date().toISOString(), patients: [], appointments: [] };
    await page.goto(`${baseUrl}/appointments/new?date=${date}`, { waitUntil: "networkidle" });
    const currentOptions = await page.locator('select[name="patientId"] option').evaluateAll((options) => options.map((option) => ({ id: option.value, name: option.textContent?.trim() ?? "" })));
    for (let index = 0; index < names.length; index += 1) {
      const name = patientName(index);
      const recorded = manifest.patients.find((patient) => patient.fullName === name);
      if (recorded && recorded.id !== "new" && currentOptions.some((option) => option.id === recorded.id && option.name === name)) continue;
      if (recorded) manifest.patients = manifest.patients.filter((patient) => patient.fullName !== name);
      const found = currentOptions.find((option) => option.name === name && option.id);
      if (found) manifest.patients.push({ id: found.id, fullName: name, email: `test_patient_202612_${String(index + 1).padStart(3, "0")}@example.test` });
    }
    if (manifest.patients.length === 0 && currentOptions.some((option) => option.name.includes("TEST_PATIENT_202612_"))) throw new Error("Tagged patients exist without recoverable manifest identity; refusing to guess ownership.");
    saveManifest(manifest);

    const times = await availableTimes(page);
    const expectedTimes = manifest.expectedTimes?.slice().sort() ?? times.slice().sort();
    if (expectedTimes.length !== 16) throw new Error(`Preflight found ${expectedTimes.length} target slots, expected 16. No new record was created.`);
    if (manifest.expectedTimes && times.some((time) => !expectedTimes.includes(time))) throw new Error("Availability has changed outside the recorded test slots; refusing to continue.");
    manifest.expectedTimes = expectedTimes;
    saveManifest(manifest);
    console.log(JSON.stringify({ phase: "preflight", date, timezone: manifest.timezone, slots: expectedTimes.length, appointmentDurationMinutes: 30, marker }));

    for (let index = 0; index < names.length; index += 1) {
      const expectedName = patientName(index);
      if (manifest.patients.some((patient) => patient.fullName === expectedName)) continue;
      await page.goto(`${baseUrl}/appointments/new?date=${date}`, { waitUntil: "networkidle" });
      const matchingOption = await page.locator('select[name="patientId"] option').evaluateAll((options, target) => {
        const option = options.find((candidate) => candidate.textContent?.trim() === target);
        return option ? { id: option.value, name: option.textContent.trim() } : null;
      }, expectedName);
      if (matchingOption) {
        manifest.patients.push({ id: matchingOption.id, fullName: expectedName, email: `test_patient_202612_${String(index + 1).padStart(3, "0")}@example.test` });
        saveManifest(manifest);
        continue;
      }
      await page.goto(`${baseUrl}/patients/new`, { waitUntil: "networkidle" });
      await page.locator('input[name="fullName"]').fill(expectedName);
      await page.locator('input[name="email"]').fill(`test_patient_202612_${String(index + 1).padStart(3, "0")}@example.test`);
      await page.getByRole("button", { name: "Save patient" }).click();
      await waitForCreatedRecord(page, "patients", "new");
      const id = new URL(page.url()).pathname.split("/").at(-1);
      if (!id) throw new Error(`Patient ${expectedName} was created but its ID could not be captured.`);
      manifest.patients.push({ id, fullName: expectedName, email: `test_patient_202612_${String(index + 1).padStart(3, "0")}@example.test` });
      saveManifest(manifest);
      console.log(JSON.stringify({ phase: "patient", index: index + 1, id }));
    }

    const patientByIndex = new Map(names.map((_, index) => [index, manifest.patients.find((patient) => patient.fullName === patientName(index))]));
    for (let slotIndex = 0; slotIndex < expectedTimes.length; slotIndex += 1) {
      const dateTime = expectedTimes[slotIndex];
      if (manifest.appointments.some((appointment) => appointment.dateTime === dateTime)) continue;
      const recovered = await existingCalendarBooking(page, dateTime);
      if (recovered) {
        const patient = manifest.patients.find(({ fullName }) => fullName === recovered.patientFullName);
        if (!patient) throw new Error(`Recovered test appointment ${recovered.id} references an unrecognized patient; refusing to continue.`);
        manifest.appointments.push({ ...recovered, patientId: patient.id, notesMarker: `${marker}|${dateTime}` });
        saveManifest(manifest);
        continue;
      }
      const currentlyAvailable = await availableTimes(page);
      if (!currentlyAvailable.includes(dateTime)) throw new Error(`Slot ${dateTime} is no longer available; stopping without touching existing bookings.`);
      const patient = patientByIndex.get(slotIndex % names.length);
      await page.locator('select[name="patientId"]').selectOption(patient.id);
      await page.locator(`input[name="dateTime"][value="${dateTime}"]`).check();
      await page.locator('textarea[name="notes"]').fill(`${marker}|${dateTime}`);
      await page.getByRole("button", { name: "Book appointment" }).click();
      await waitForCreatedRecord(page, "appointments", "new");
      const id = new URL(page.url()).pathname.split("/").at(-1);
      const record = { id, dateTime, patientId: patient.id, notesMarker: `${marker}|${dateTime}`, status: "SCHEDULED" };
      if (slotIndex % 2 === 1) {
        await page.getByRole("button", { name: "Booked", exact: true }).click();
        await page.waitForLoadState("networkidle");
        record.status = "CONFIRMED";
      }
      manifest.appointments.push(record);
      saveManifest(manifest);
      console.log(JSON.stringify({ phase: "appointment", slot: dateTime, id, status: record.status }));
    }

    if (manifest.appointments.length !== expectedTimes.length || manifest.patients.length !== names.length) {
      throw new Error("Manifest counts do not match the target; kept the checkpoint for a safe resume.");
    }
    console.log(JSON.stringify({ phase: "complete", manifestPath, patientCount: manifest.patients.length, appointmentCount: manifest.appointments.length }));
  } finally {
    await browser.close();
  }
}

await main();
