import { test, expect } from "@playwright/test";

test.describe("ELECTI branding", () => {
  test("login shows ELECTI logo mark without title text", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("img", { name: "ELECTI" })).toBeVisible();
    await expect(page.getByText("ELECTI", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Master Key HR360")).toHaveCount(0);
    await expect(page.getByText("HR360", { exact: true })).toHaveCount(0);
  });

  test("authenticated shell shows logo without ELECTI title text", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: /demo login/i }).click();
    await page.getByRole("button", { name: /continue/i }).click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.getByRole("img", { name: "ELECTI" }).first()).toBeVisible();
    await expect(page.getByText("ELECTI", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Master Key HR360")).toHaveCount(0);
  });
});
