import { expect, test } from "@playwright/test";

test("public landing page is localized, responsive, and keeps clinic workspace routes distinct", async ({ page, context, baseURL }) => {
  const locales = [
    { locale: "en", direction: "ltr", title: "Ember — A connected digital home for modern care", heading: "Your practice deserves a digital presence as thoughtful as your care.", join: "Join Ember", request: "Request access with clinic approval" },
    { locale: "fr", direction: "ltr", title: "Ember — Un espace numérique connecté pour les soins", heading: "Votre cabinet mérite une présence numérique aussi soignée que vos soins.", join: "Rejoindre Ember", request: "Demander l’accès avec l’accord du cabinet" },
    { locale: "ar", direction: "rtl", title: "Ember — مساحة رقمية مترابطة للرعاية الحديثة", heading: "تستحق عيادتك حضوراً رقمياً يعبّر عن عنايتك بالمرضى.", join: "انضم إلى Ember", request: "اطلب الوصول بموافقة العيادة" },
  ] as const;

  for (const { locale, direction, title, heading, join, request } of locales) {
    await context.addCookies([{ name: "ember-v3-locale", value: locale, url: baseURL! }]);
    for (const width of [1920, 1366, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.goto("/");
      await expect(page).toHaveTitle(title);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", direction);
      await expect(page.locator(".landing-site")).toBeVisible();
      await expect(page.locator(".app-sidebar")).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.getByRole("link", { name: join }).first()).toHaveAttribute("href", "/sign-up");
      await expect(page.getByRole("link", { name: request }).first()).toHaveAttribute("href", "/sign-up");
      await expect(page.locator("#ecosystem")).toBeVisible();
      await expect(page.locator("#for-doctors")).toBeVisible();
      await expect(page.locator("#for-patients")).toBeVisible();
      await expect(page.locator("#how-it-works")).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  }
});
