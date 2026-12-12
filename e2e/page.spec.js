import { test, expect } from "@playwright/test";

// The demo replay takes about 15 seconds to reach the plan.
const runDemo = async (page) => {
  await page.goto("/");
  await expect(page.locator("#modePill")).toHaveText("Demo");
  await page.locator("#go").click();
  await expect(page.locator(".card")).toHaveCount(6, { timeout: 30_000 });
};

test("an example fills in the situation", async ({ page }) => {
  await page.goto("/");
  const first = page.locator("#examples button").first();
  await first.click();
  await expect(page.locator("#situation")).toHaveValue(await first.textContent());
});

test("the loading panel shows the stage and the search log while it runs", async ({ page }) => {
  await page.goto("/");
  await page.locator("#go").click();
  await expect(page.locator("#loading h2")).toHaveText("Finding help near 30030");
  await expect(page.locator(".ld-stages li.done").first()).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("#research")).toHaveAttribute("open", "");
  await expect(page.locator("#researchSum")).toContainText("Searching now");
});

test("the demo run shows the plan, map and checklist", async ({ page }) => {
  await runDemo(page);
  await expect(page.locator("#loading")).toHaveCount(0);
  // The search log folds into one line once the plan is ready.
  await expect(page.locator("#research")).not.toHaveAttribute("open", "");
  await expect(page.locator("#researchSum")).toContainText("How we found this");
  await expect(page.locator("#trace li.step.done")).toHaveCount(1);
  await page.locator("#showResearch").click();
  await expect(page.locator("#trace .fav.official").first()).toBeVisible();
  await expect(page.locator(".card .srcs .fav.official").first()).toBeVisible();

  // Today's steps are in the bold block, the rest under it, numbered 1 to 6.
  await expect(page.locator(".today .st-row")).toHaveCount(2);
  await expect(page.locator(".st-row")).toHaveCount(6);
  await page.locator(".today .st-check").first().click();
  await expect(page.locator("#stepCount")).toContainText("1 of 6 steps done");

  // Each card leads with one main action: a call when there's a number, else the website.
  await expect(page.locator(".card .btn.primary")).toHaveCount(6);
  await expect(page.locator(".card a.btn.primary[href='tel:211']")).toHaveText("Call 211");
  await expect(page.locator(".card .details li", { hasText: "Phone or online only" })).toHaveCount(1);
  await expect(page.locator(".pin")).toHaveCount(5, { timeout: 5_000 });

  await page.locator(".doc").first().click();
  await expect(page.locator("#ring .rl b")).toHaveText("1/6");

  await page.locator("[data-draft]").first().click();
  await expect(page.locator(".drawer .draft")).toContainText("rent");
  await page.locator(".drawer #cl").click();
  await expect(page.locator(".drawer")).toHaveCount(0);
});

test("on a phone the plan comes before the map and nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await runDemo(page);
  const top = (sel) => page.locator(sel).evaluate((el) => el.getBoundingClientRect().top + scrollY);
  expect(await top(".today")).toBeLessThan(await top("#map"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(page.locator('[data-lang="es"] .short')).toBeVisible();
});

test("Español switches the page and the plan", async ({ page }) => {
  await runDemo(page);
  await page.locator('[data-lang="es"]').click();
  await expect(page.locator(".plan-head h1")).toHaveText("Tu plan");
  await expect(page.locator(".card h3").first()).toContainText("renta");
  await expect(page.locator('[data-share="copy"]')).toHaveText(/Copiar plan/);
});

test("Copy plan puts a text version on the clipboard", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await runDemo(page);
  await page.locator('[data-share="copy"]').click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("Your plan");
  expect(text).toContain("Today:");
  expect(text).toContain("Call or text 211: 211");
});

test("a crisis phrase in Spanish shows crisis lines at once", async ({ page }) => {
  await page.goto("/");
  await page.locator("#situation").fill("Mi pareja me golpea y tengo miedo por mi vida");
  await page.locator("#go").click();
  await expect(page.locator(".crisis a[href='tel:988']")).toBeVisible();
});

test("Start over returns to the form", async ({ page }) => {
  await runDemo(page);
  await page.locator("#newBtn").click();
  await expect(page.locator("#intake")).toBeVisible();
  await expect(page.locator("#results")).toBeHidden();
});

// Live mode, with the server's answers faked in the browser.
const live = (page) => page.route("**/api/health", (r) => r.fulfill({ json: { ok: true, live: true } }));

test("live mode: sources attach to their own search when searches overlap", async ({ page }) => {
  await live(page);
  const events = [
    { type: "step", id: 1, kind: "search", text: "Rent help", query: "rent" },
    { type: "step", id: 2, kind: "search", text: "Food help", query: "food" },
    { type: "sources", step: 1, sources: [{ title: "County", url: "https://dekalbcountyga.gov/rent", host: "dekalbcountyga.gov", official: true }] },
    { type: "sources", step: 2, sources: [{ title: "Food bank", url: "https://acfb.org/", host: "acfb.org", official: false }] },
  ];
  await page.route("**/api/plan", (r) => r.fulfill({
    headers: { "content-type": "text/event-stream" },
    body: events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""),
  }));
  await page.goto("/");
  await expect(page.locator("#modePill")).toHaveText("Live");
  await page.locator("#go").click();
  const steps = page.locator("#trace li.step.search");
  await expect(steps.nth(0).locator(".fav.official")).toContainText("dekalbcountyga.gov");
  await expect(steps.nth(1).locator(".fav")).toContainText("acfb.org");
  await expect(steps.nth(0).locator(".fav")).toHaveCount(1);
});

test("live mode: the rate limit message is shown", async ({ page }) => {
  await live(page);
  await page.route("**/api/plan", (r) => r.fulfill({ status: 429, json: { error: "You've reached the limit of 20 requests an hour." } }));
  await page.goto("/");
  await page.locator("#go").click();
  await expect(page.locator(".err")).toContainText("limit of 20 requests");
});

test("in demo mode, the other languages say they need live mode", async ({ page }) => {
  await page.goto("/");
  await page.locator("#moreLang").click();
  await expect(page.locator("#langMenu button")).toHaveCount(9);
  await page.locator('#langMenu [data-lang="vi"]').click();
  await expect(page.locator(".toast")).toContainText("need live mode");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("live mode: More languages translates the page, and Arabic reads right to left", async ({ page }) => {
  await page.route("/api/health", (r) => r.fulfill({ json: { ok: true, live: true } }));
  await page.route("/api/ui", async (r) => {
    const { language } = r.request().postDataJSON();
    const h1 = { vi: "Hãy cho chúng tôi biết chuyện gì đang xảy ra.", ar: "أخبرنا بما يحدث." }[language];
    await r.fulfill({ json: { strings: { h1, moreLangs: "…" } } });
  });
  await page.goto("/");
  await expect(page.locator("#modePill")).toHaveText("Live");
  await page.locator("#moreLang").click();
  await page.locator('#langMenu [data-lang="vi"]').click();
  await expect(page.locator("h1")).toHaveText(/Hãy cho/);
  await expect(page.locator("#moreLang")).toContainText("Tiếng Việt");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  // Strings the translation left out fall back to English.
  await expect(page.locator("#go")).toContainText("Find help");
  await expect(page.locator("#moreLang")).toHaveClass(/on/);
  await page.locator("#moreLang").click();
  await page.locator('#langMenu [data-lang="ar"]').click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.locator('[data-lang="en"]').click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("#moreLang")).not.toHaveClass(/on/);
});
