import { expect, test } from "@playwright/test";

test.describe("smoke", () => {
  test("login page loads", async ({ page }) => {
    const res = await page.goto("/login");
    expect(res?.ok()).toBeTruthy();
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /continue/i })).toBeVisible();
    await expect(page.locator("#nextjs-portal, [data-nextjs-dialog]")).toHaveCount(0);
  });

  test("unauth /dashboard redirects or shows login", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForURL(/\/(login|dashboard)/, { timeout: 10000 });
    const url = page.url();
    const onLogin = url.includes("/login");
    const onDashboard = url.includes("/dashboard");
    expect(onLogin || onDashboard).toBeTruthy();
    if (onDashboard) {
      // Client-side guard may briefly show shell then redirect
      await expect
        .poll(async () => page.url(), { timeout: 8000 })
        .toMatch(/\/login/);
    } else {
      await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
    }
  });

  test("public verify route loads", async ({ page }) => {
    const res = await page.goto("/documents/verify/smoke-ref-not-found");
    expect(res?.status()).toBeLessThan(500);
    await expect(page.locator("body")).toBeVisible();
    // Should not crash with Next overlay
    await expect(page.locator("[data-nextjs-dialog-overlay]")).toHaveCount(0);
  });
});
