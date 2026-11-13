import { test, expect } from "@playwright/test";

test.describe("Arabic RTL localization", () => {
  test("login language toggle sets dir=rtl and Arabic chrome", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.getByRole("heading", { name: "تسجيل الدخول" })).toBeVisible();
    await expect(page.getByRole("img", { name: "ELECTI" })).toBeVisible();
    await expect(page.getByRole("button", { name: "تسجيل تجريبي" })).toBeVisible();
  });

  test("dashboard after Arabic login keeps RTL", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "العربية" }).click();
    await page.getByRole("button", { name: "تسجيل تجريبي" }).click();
    await page.getByRole("button", { name: /متابعة|Continue/i }).click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("img", { name: "ELECTI" }).first()).toBeVisible();
    await expect(page.getByText("لوحة التحكم").first()).toBeVisible();
  });
});

