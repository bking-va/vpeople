import { test, expect, type Page } from "@playwright/test";

const EMAIL = "ethan.thomas@vendasta.com";

const ROUTES = [
  "/",
  "/people",
  "/people/directory",
  "/org-chart",
  "/time-off",
  "/time-off/request",
  "/time-off/calendar",
  "/hiring",
  "/hiring/board",
  "/ops",
  "/ops/checklists",
  "/reports",
  "/reports/custom",
  "/settings",
  "/files",
  "/tasks",
];

async function signIn(page: Page) {
  await page.goto("/auth/signin");
  await page.locator('input[type="email"]').fill(EMAIL);
  await page.getByRole("button", { name: "Dev Login" }).click();
  await page.waitForURL((url) => !url.pathname.includes("/auth/signin"), {
    timeout: 20000,
  });
}

async function pageOverflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
    };
  });
}

test.describe("Mobile overflow", () => {
  test.describe.configure({ mode: "serial" });
  test.use({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });

  test("key routes do not scroll horizontally", async ({ page }) => {
    await signIn(page);

    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(250);
      const { scrollWidth, clientWidth } = await pageOverflow(page);
      expect(
        scrollWidth,
        `${page.url()} overflow ${scrollWidth} > ${clientWidth}`
      ).toBeLessThanOrEqual(clientWidth + 1);
    }
  });

  test("hamburger opens navigation on small screens", async ({ page }) => {
    await signIn(page);
    await page.goto("/people");
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Org chart" }).first()
    ).toBeVisible();
  });
});
