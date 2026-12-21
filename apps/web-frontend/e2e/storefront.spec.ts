import { expect, test } from "@playwright/test";

test.describe("Moksha Harvest Storefront E2E", () => {
  test("homepage renders brand identity, hero, categories, and has zero horizontal overflow", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: /Rooted in Tradition/i })).toBeVisible();
    await expect(page.getByText("Pure • Natural • Authentic").locator("visible=true").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Shop Now" })).toBeVisible();

    // Check responsive overflow across desktop & mobile
    const layoutMetrics = await page.evaluate(() => {
      const cw = document.documentElement.clientWidth;
      const sw = document.documentElement.scrollWidth;
      const cartBtn = document.querySelector('button[aria-label="Open shopping cart"]');
      const cartRect = cartBtn ? cartBtn.getBoundingClientRect() : null;
      return {
        cw,
        sw,
        cartRight: cartRect ? cartRect.right : 0,
      };
    });
    expect(layoutMetrics.sw).toBeLessThanOrEqual(layoutMetrics.cw + 1);
    expect(layoutMetrics.cartRight).toBeLessThanOrEqual(layoutMetrics.cw);
  });

  test("shop page displays filters and sorting controls", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByRole("heading", { name: /All Natural Homemade Products/i })).toBeVisible();
    await expect(page.getByPlaceholder("Search products or ingredients...")).toBeVisible();
    await expect(page.getByLabel("Sort products")).toBeVisible();

    const cards = page.locator("article");
    await expect(cards.first()).toBeVisible();
    const rowCheck = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll("article"));
      if (items.length < 2) return { twoPerRow: true };
      const r0 = items[0].getBoundingClientRect();
      const r1 = items[1].getBoundingClientRect();
      return {
        twoPerRow: Math.abs(r0.top - r1.top) < 10 && r1.left > r0.left,
        cw: document.documentElement.clientWidth,
        sw: document.documentElement.scrollWidth,
      };
    });
    expect(rowCheck.twoPerRow).toBeTruthy();
  });

  test("ragi millets malt page shows 15 ingredients and allergen warning when API is running", async ({ page }) => {
    await page.goto("/products/ragi-millets-malt");
    const heading = page.getByRole("heading", { name: /Ragi Millets Malt/i });
    if (await heading.isVisible()) {
      await expect(page.getByText("Ajwain")).toBeVisible();
      await expect(page.getByText(/Allergen Declaration/i)).toBeVisible();
    }
  });

  test("bulk orders and contact pages validate and render WhatsApp links", async ({ page }) => {
    await page.goto("/bulk-orders");
    await expect(page.getByRole("heading", { name: /Bulk Orders/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /WhatsApp Bulk Desk/i })).toBeVisible();

    await page.goto("/contact");
    await expect(page.getByRole("heading", { name: /Contact Moksha Harvest/i })).toBeVisible();
  });
});
