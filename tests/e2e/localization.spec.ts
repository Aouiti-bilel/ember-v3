import { expect, test } from "@playwright/test";

test("patient directory search resets pagination and adapts to French and Arabic screen sizes", async ({ page, context, baseURL }) => {
  for (const locale of ["fr", "ar"] as const) {
    await context.addCookies([{ name: "ember-v3-locale", value: locale, url: baseURL! }]);
    for (const width of [1920, 1366, 390]) {
      await page.setViewportSize({ width, height: 950 });
      await page.goto("/patients?page=3&status=active&pageSize=10");
      await expect(page.locator(".patients-directory-page:not([aria-busy='true'])")).toBeVisible();
      await expect(page.locator(".patient-metrics")).toBeVisible();
      await expect(page.locator(".patient-search-form")).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (width <= 1100) {
        await expect(page.locator(".patient-directory-cards")).toBeVisible();
        await expect(page.locator(".patient-directory-table-wrap")).toBeHidden();
      } else {
        await expect(page.locator(".patient-directory-table-wrap")).toBeVisible();
      }
      await page.getByLabel(locale === "fr" ? "Rechercher des patients" : "البحث عن المرضى").fill(`zz-no-patient-${locale}`);
      await expect(page).toHaveURL(/q=zz-no-patient/);
      await expect(page).not.toHaveURL(/page=3/);
      await expect(page.getByRole("heading", { name: locale === "fr" ? "Aucun patient ne correspond à ces filtres" : "لا يوجد مرضى يطابقون عوامل التصفية" })).toBeVisible();
    }
  }
});

test("appointment picker stays compact at desktop and mobile widths in French and Arabic", async ({ page, context, baseURL }) => {
  for (const locale of ["fr", "ar"] as const) {
    await context.addCookies([{ name: "ember-v3-locale", value: locale, url: baseURL! }]);
    for (const width of [1920, 1366, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto("/appointments/new");
      await expect(page.locator(".booking-page")).toBeVisible();
      await expect(page.locator(".booking-form-card")).toBeVisible();
      await expect(page.locator(".appointment-slot-list")).toBeVisible();
      const columns = await page.locator(".appointment-slot-list").evaluate((element) => {
        const firstEightSlots = Array.from(element.querySelectorAll<HTMLElement>(".appointment-slot")).slice(0, 8);
        return new Set(firstEightSlots.map((slot) => Math.round(slot.getBoundingClientRect().left))).size;
      });
      await page.screenshot({ path: `test-results/appointment-picker-${locale}-${width}.png`, fullPage: true });
      expect(columns, `slot columns at requested ${width}px viewport; actual ${await page.evaluate(() => document.documentElement.clientWidth)}px`).toBe(width === 390 ? 2 : 4);
      if (locale === "ar") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      if (locale === "fr") await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    }
  }
});

test("major application routes render with each supported locale", async ({ page, context, baseURL }) => {
  const routes = [
    ["/dashboard", { en: "Dashboard", fr: "Tableau de bord", ar: "لوحة التحكم" }],
    ["/calendar", { en: "Calendar", fr: "Calendrier", ar: "التقويم" }],
    ["/appointments", { en: "Appointments", fr: "Rendez-vous", ar: "المواعيد" }],
    ["/patients", { en: "Patients", fr: "Patients", ar: "المرضى" }],
    ["/waiting-room", { en: "Waiting Room", fr: "Salle d’attente", ar: "غرفة الانتظار" }],
    ["/clinic-hours", { en: "Clinic settings", fr: "Paramètres du cabinet", ar: "إعدادات العيادة" }],
    ["/appointments/new", { en: "New appointment", fr: "Nouveau rendez-vous", ar: "موعد جديد" }],
    ["/patients/new", { en: "Add patient", fr: "Ajouter un patient", ar: "إضافة مريض" }],
  ] as const;
  const titles = {
    en: "Ember | Clinic dashboard",
    fr: "Ember | Tableau de bord du cabinet",
    ar: "Ember | لوحة تحكم العيادة",
  };
  const landingTitles = {
    en: "Ember — A connected digital home for modern care",
    fr: "Ember — Un espace numérique connecté pour les soins",
    ar: "Ember — مساحة رقمية مترابطة للرعاية الحديثة",
  };
  const landingHeadings = {
    en: "Your practice deserves a digital presence as thoughtful as your care.",
    fr: "Votre cabinet mérite une présence numérique à la hauteur de vos soins.",
    ar: "تستحق عيادتك حضوراً رقمياً يعبّر عن عنايتك بالمرضى.",
  };
  for (const locale of ["en", "fr", "ar"] as const) {
    await context.addCookies([{ name: "ember-v3-locale", value: locale, url: baseURL! }]);
    await page.goto("/");
    await expect(page).toHaveTitle(landingTitles[locale]);
    await expect(page.getByRole("heading", { level: 1, name: landingHeadings[locale] })).toBeVisible();
    await expect(page.locator(".app-sidebar")).toHaveCount(0);
    await expect(page.getByRole("link", { name: locale === "fr" ? "Rejoindre Ember" : locale === "ar" ? "انضم إلى Ember" : "Join Ember" }).first()).toHaveAttribute("href", "/sign-up");
    for (const [route, contextLabel] of routes) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page).toHaveTitle(titles[locale]);
      if (route === "/dashboard") await expect(page.locator(".app-page-context")).toHaveCount(0);
      else await expect(page.locator(".app-page-context")).toHaveText(contextLabel[locale]);
      await expect(page.locator(".app-main > main:not([aria-busy='true']):not([role='status'])")).toBeVisible();
      if (["/dashboard", "/calendar", "/appointments", "/patients", "/waiting-room", "/clinic-hours"].includes(route)) {
        if (locale === "en") {
          await page.setViewportSize({ width: 1440, height: 1000 });
          await page.screenshot({ path: `test-results/priority4-review/${route.slice(1)}-en-desktop.png`, fullPage: true });
        } else if (locale === "ar") {
          await page.setViewportSize({ width: 1440, height: 1000 });
          await page.screenshot({ path: `test-results/priority4-review/${route.slice(1)}-ar-desktop.png`, fullPage: true });
          await page.setViewportSize({ width: 390, height: 844 });
          await page.screenshot({ path: `test-results/priority4-review/${route.slice(1)}-ar-mobile.png`, fullPage: true });
        }
      }
    }
    await page.goto("/patients/new");
    await expect(page.getByLabel(locale === "fr" ? "Nom complet" : locale === "ar" ? "الاسم الكامل" : "Full name")).toBeVisible();
    await page.goto("/appointments/new");
    await expect(page.getByLabel(locale === "fr" ? "Choisir une date" : locale === "ar" ? "اختر التاريخ" : "Choose date")).toBeVisible();
  }

  await context.addCookies([{ name: "ember-v3-locale", value: "en", url: baseURL! }]);
  const patientName = "Élodie D’Ávila Test";
  const appointmentNote = "Follow-up note: preserve this text.";
  await page.goto("/patients/new");
  await page.getByLabel("Full name").fill(patientName);
  await page.getByLabel("Phone").fill("+216 22 345 678");
  await page.getByLabel("Email").fill("elodie@example.test");
  await page.getByLabel("Address").fill("12 rue de la Santé");
  await page.getByRole("button", { name: "Save patient" }).click();
  await expect(page.getByRole("heading", { name: patientName })).toBeVisible();
  const patientPath = new URL(page.url()).pathname;

  await page.goto("/clinic-hours");
  for (const dayForm of await page.locator(".clinic-days > .clinic-day-form:not(.appointment-duration-form)").all()) {
    await dayForm.getByLabel("Open", { exact: true }).check();
    await dayForm.getByLabel("Opens").fill("08:00");
    await dayForm.getByLabel("Closes").fill("17:00");
    await dayForm.getByRole("button", { name: "Save day" }).click();
    await expect(dayForm.getByRole("status")).toHaveText("Saved");
  }

  await page.goto("/appointments/new");
  const appointmentDate = new Date();
  appointmentDate.setDate(appointmentDate.getDate() + 45);
  const pad = (value: number) => String(value).padStart(2, "0");
  const appointmentDateTime = `${appointmentDate.getFullYear()}-${pad(appointmentDate.getMonth() + 1)}-${pad(appointmentDate.getDate())}T10:00`;
  await page.locator('#appointment-date-filter [name="date"]').fill(appointmentDateTime.slice(0, 10));
  await page.getByRole("button", { name: "Show slots" }).click();
  await page.getByRole("radio", { name: /^10:00 Available$/ }).check();
  await page.locator('[name="patientId"]').selectOption({ label: patientName });
  await page.getByLabel("Appointment notes").fill(appointmentNote);
  await page.getByRole("button", { name: "Book appointment" }).click();
  await expect(page.getByText(appointmentNote)).toBeVisible();
  const appointmentPath = new URL(page.url()).pathname;
  const origin = new URL(page.url()).origin;

  const localizedContexts = {
    en: { patient: "Patient record", patientEdit: "Edit patient", appointment: "Appointment", appointmentEdit: "Edit appointment", status: "Pending confirmation" },
    fr: { patient: "Dossier patient", patientEdit: "Modifier le patient", appointment: "Rendez-vous", appointmentEdit: "Modifier le rendez-vous", status: "En attente de confirmation" },
    ar: { patient: "ملف المريض", patientEdit: "تعديل بيانات المريض", appointment: "الموعد", appointmentEdit: "تعديل الموعد", status: "بانتظار التأكيد" },
  } as const;
  for (const locale of ["en", "fr", "ar"] as const) {
    await context.addCookies([{ name: "ember-v3-locale", value: locale, url: origin }]);
    await page.goto(patientPath);
    await expect(page.locator(".app-page-context")).toHaveText(localizedContexts[locale].patient);
    await expect(page.getByRole("heading", { name: patientName })).toBeVisible();
    await expect(page.locator(".patient-details")).toContainText("12 rue de la Santé");
    await expect(page.locator(".patient-details dd").nth(0)).toHaveAttribute("dir", "ltr");
    await expect(page.locator(".patient-details dd").nth(0)).toHaveText("+216 22 345 678");
    await expect(page.locator(".patient-details dd").nth(1)).toHaveText("elodie@example.test");
    await expect(page.locator(".patient-details dd").nth(3)).toHaveAttribute("dir", "auto");
    if (locale === "ar") await expect(page.locator("h1")).toHaveAttribute("dir", "auto");
    await page.goto(`${patientPath}/edit`);
    await expect(page.locator(".app-page-context")).toHaveText(localizedContexts[locale].patientEdit);
    await expect(page.getByLabel(locale === "fr" ? "Nom complet" : locale === "ar" ? "الاسم الكامل" : "Full name")).toHaveValue(patientName);
    await page.goto(appointmentPath);
    await expect(page.locator(".app-page-context")).toHaveText(localizedContexts[locale].appointment);
    await expect(page.getByText(appointmentNote)).toBeVisible();
    await expect(page.locator(".user-entered-value")).toHaveAttribute("dir", "auto");
    await expect(page.locator(".patient-status").first()).toHaveText(localizedContexts[locale].status);
    await page.goto(`${appointmentPath}/edit`);
    await expect(page.locator(".app-page-context")).toHaveText(localizedContexts[locale].appointmentEdit);
  }
});

test("language preference updates document metadata and persists in a browser cookie", async ({ page, context }) => {
  await page.goto("/dashboard");

  const root = page.locator("html");
  await expect(root).toHaveAttribute("lang", "en");
  await expect(root).toHaveAttribute("dir", "ltr");

  await page.getByRole("button", { name: "Customize Your Dashboard" }).click();
  const dialog = page.getByRole("dialog", { name: "Customize Ember" });
  const language = dialog.locator("#workspace-language");
  await expect(language).toHaveValue("en");
  await expect(language).toHaveAttribute("aria-label", "Language");
  await language.selectOption("fr");
  await expect(root).toHaveAttribute("lang", "fr");
  await expect(root).toHaveAttribute("dir", "ltr");
  await expect.poll(async () => (await context.cookies()).find((cookie) => cookie.name === "ember-v3-locale")?.value).toBe("fr");

  await page.goto("/calendar");
  await expect(root).toHaveAttribute("lang", "fr");
  await expect(root).toHaveAttribute("dir", "ltr");
  await page.reload();
  await expect(root).toHaveAttribute("lang", "fr");

  await page.getByRole("button", { name: "Ouvrir la personnalisation" }).click();
  const frenchDialog = page.getByRole("dialog");
  const frenchLanguage = frenchDialog.locator("#workspace-language");
  await expect(frenchLanguage).toHaveAttribute("aria-label", "Langue");
  await frenchLanguage.selectOption("ar");
  await expect(root).toHaveAttribute("lang", "ar");
  await expect(root).toHaveAttribute("dir", "rtl");
  await expect(frenchDialog.locator("#workspace-language")).toHaveAttribute("aria-label", "اللغة");
  await expect.poll(async () => (await context.cookies()).find((cookie) => cookie.name === "ember-v3-locale")?.value).toBe("ar");

  await page.goto("/waiting-room");
  await expect(root).toHaveAttribute("lang", "ar");
  await expect(root).toHaveAttribute("dir", "rtl");
  await page.reload();
  await expect(root).toHaveAttribute("lang", "ar");
  await expect(root).toHaveAttribute("dir", "rtl");
});
