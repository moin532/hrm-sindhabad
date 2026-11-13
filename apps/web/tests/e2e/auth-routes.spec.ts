import { expect, test, type Page } from "@playwright/test";

const DEMO_EMAIL = "admin@hr360.local";
const DEMO_PASSWORD = "ChangeMe123!";

/** Major nav routes from apps/web/src/config/nav.ts */
const NAV_ROUTES = [
  "/dashboard",
  "/analytics",
  "/tickets",
  "/companies",
  "/employees",
  "/recruitment",
  "/onboarding",
  "/attendance",
  "/leave",
  "/payroll",
  "/compliance",
  "/finance",
  "/documents",
  "/knowledge",
  "/workflows",
  "/self-service",
  "/performance",
  "/training",
  "/assets",
  "/employee-relations",
  "/offboarding",
  "/ai",
  "/settings",
] as const;

async function loginAsAdmin(page: Page) {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(DEMO_EMAIL);
  await page.locator('input[type="password"]').fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /continue/i }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
}

function softNoNextOverlay(page: Page) {
  // nextjs-portal exists even when healthy; only fail on the error dialog overlay
  return expect.soft(page.locator("[data-nextjs-dialog-overlay]")).toHaveCount(0);
}

test.describe("auth routes", () => {
  test("login then visit major nav routes (200 / no crash)", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await loginAsAdmin(page);

    for (const route of NAV_ROUTES) {
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      const status = res?.status() ?? 0;
      expect.soft(status, `${route} HTTP status`).toBeLessThan(500);
      expect.soft(status === 0 || (status >= 200 && status < 400), `${route} ok-ish`).toBeTruthy();
      await expect.soft(page.locator("body")).toBeVisible();
      await softNoNextOverlay(page);
    }
  });
});
