import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PUBLIC_ROUTES = ["/login", "/reset-password", "/documents/verify/audit-ref"] as const;

const VIEWPORTS = [
  { name: "phone-375", width: 375, height: 812 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "laptop-1280", width: 1280, height: 800 },
  { name: "desktop-1920", width: 1920, height: 1080 },
] as const;

async function setLocale(page: Page, locale: "en" | "ar") {
  await page.addInitScript((loc) => {
    localStorage.setItem(
      "electi.locale",
      JSON.stringify({ state: { locale: loc }, version: 0 }),
    );
  }, locale);
}

test.describe("public audit matrix", () => {
  for (const locale of ["en", "ar"] as const) {
    for (const vp of VIEWPORTS) {
      test(`login ${locale} @${vp.name}`, async ({ page }) => {
        await setLocale(page, locale);
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const res = await page.goto("/login");
        expect(res?.ok()).toBeTruthy();
        await expect(page.locator("html")).toHaveAttribute(
          "dir",
          locale === "ar" ? "rtl" : "ltr",
        );
        await expect(page.locator("body")).toBeVisible();
        // No horizontal page scroll
        const overflowX = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        );
        expect(overflowX).toBeFalsy();
        await page.screenshot({
          path: `test-results/audit/login-${locale}-${vp.name}.png`,
          fullPage: true,
        });
      });
    }
  }

  test("login axe (en desktop)", async ({ page }) => {
    await setLocale(page, "en");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const serious = results.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  });

  test("login axe (ar desktop)", async ({ page }) => {
    await setLocale(page, "ar");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const serious = results.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious",
    );
    expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  });

  for (const route of PUBLIC_ROUTES) {
    test(`public route loads: ${route}`, async ({ page }) => {
      const res = await page.goto(route);
      expect(res?.status() ?? 500).toBeLessThan(500);
      await expect(page.locator("body")).toBeVisible();
    });
  }
});

test.describe("interactive controls — login", () => {
  test("language toggle + form fields", async ({ page }) => {
    await page.goto("/login");
    const langBtn = page.getByRole("button", { name: /العربية|English|ع|EN/i }).first();
    await langBtn.click();
    await expect(page.locator("html")).toHaveAttribute("dir", /rtl|ltr/);
    await page.locator('input[type="email"]').fill("qa@example.com");
    await page.locator('input[type="password"]').fill("secret");
    await expect(page.locator('input[type="email"]')).toHaveAttribute("dir", "ltr");
  });
});
