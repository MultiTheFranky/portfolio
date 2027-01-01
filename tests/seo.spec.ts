import { test, expect } from "@playwright/test";
import { SITE, knowledgeGroups, socials } from "../src/data/site";
import { PUBLIC_PATHS } from "./helpers";

test.describe("SEO", () => {
    for (const path of PUBLIC_PATHS) {
        test(`${path} has unique title, description and social metadata`, async ({
            page
        }) => {
            await page.goto(path);
            await expect(page).toHaveTitle(/\S.{10,}/);
            await expect(page.locator("html")).toHaveAttribute("lang", "en");
            await expect(
                page.locator('meta[name="description"]')
            ).toHaveAttribute("content", /.{50,}/);
            await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
                "href",
                new URL(path, "https://multithefranky.com").href
            );
            for (const property of [
                "og:title",
                "og:description",
                "og:url",
                "og:image"
            ]) {
                await expect(
                    page.locator(`meta[property="${property}"]`)
                ).toHaveAttribute("content", /\S/);
            }
            await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
            await expect(page.getByRole("heading", { level: 1 })).toHaveCount(
                1
            );
        });
    }

    test("public pages have non-empty, distinct titles", async ({ page }) => {
        const titles: string[] = [];
        for (const path of PUBLIC_PATHS) {
            await page.goto(path);
            const title = (await page.title()).trim();
            expect(title, `${path} title`).not.toBe("");
            titles.push(title);
        }
        expect(new Set(titles).size).toBe(titles.length);
    });

    test("/about without trailing slash matches /about/", async ({
        request
    }) => {
        const bare = await request.get("/about", { maxRedirects: 0 });
        const slashed = await request.get("/about/");
        expect(slashed.status()).toBe(200);
        if (bare.status() >= 300 && bare.status() < 400) {
            expect(bare.headers()["location"]).toMatch(/\/about\/$/);
        } else {
            expect(bare.status()).toBe(200);
            expect(await bare.text()).toBe(await slashed.text());
        }
    });

    test("public pages expose a Person JSON-LD schema", async ({ page }) => {
        for (const path of PUBLIC_PATHS) {
            await page.goto(path);
            const raw = await page
                .locator('script[type="application/ld+json"]')
                .first()
                .textContent();
            const schema = JSON.parse(raw ?? "{}");
            expect(schema["@type"]).toBe("Person");
            expect(schema.name).toMatch(/\S/);
            expect(schema.jobTitle).toBe(SITE.jobTitle);
            expect(schema.description).toBe(SITE.description);
            expect(schema.knowsAbout).toEqual(
                knowledgeGroups.map((g) => g.name)
            );
            expect(schema.sameAs).toEqual(socials.map((s) => s.link));
            expect(schema.worksFor).toEqual({
                "@type": "Organization",
                name: "Incentro"
            });
            expect(schema.alumniOf).toEqual({
                "@type": "CollegeOrUniversity",
                name: "University of Cantabria"
            });
        }
    });

    test("home exposes a WebSite JSON-LD block", async ({ page }) => {
        await page.goto("/");
        const blocks = await page
            .locator('script[type="application/ld+json"]')
            .allTextContents();
        const site = blocks
            .map((raw) => JSON.parse(raw))
            .find((s) => s["@type"] === "WebSite");
        expect(site).toBeDefined();
        expect(site.name).toBe(SITE.name);
        expect(site.url).toMatch(/^https?:\/\//);
    });

    test("og:image is reachable", async ({ page, request }) => {
        await page.goto("/");
        const ogImage = await page
            .locator('meta[property="og:image"]')
            .getAttribute("content");
        // Keep the query string: the dev server serves images from /_image?href=...
        const { pathname, search } = new URL(ogImage!);
        const response = await request.get(pathname + search);
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toMatch(/^image\//);
    });

    test("unknown pages return a 404 that is not indexed", async ({ page }) => {
        const response = await page.goto("/this-page-does-not-exist");
        expect(response?.status()).toBe(404);
        await expect(
            page.getByRole("heading", { level: 1, name: "Page not found" })
        ).toBeVisible();
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
            "content",
            /noindex/
        );
        await page.getByRole("link", { name: "Go back home" }).click();
        await expect(page).toHaveURL(/\/$/);
    });

    test("sitemap.xml lists every public page", async ({ request }) => {
        const response = await request.get("/sitemap.xml");
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toMatch(/xml/);
        const body = await response.text();
        expect(body).toContain("<loc>https://multithefranky.com/</loc>");
        expect(body).toContain("<loc>https://multithefranky.com/about/</loc>");
    });

    test("every sitemap URL responds 200", async ({ request }) => {
        const body = await (await request.get("/sitemap.xml")).text();
        const locs = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
            (m) => m[1]
        );
        expect(locs.length).toBeGreaterThan(0);
        for (const loc of locs) {
            const response = await request.get(new URL(loc).pathname);
            expect(response.status(), loc).toBe(200);
        }
    });

    test("robots.txt allows crawling and points to the sitemap", async ({
        request
    }) => {
        const response = await request.get("/robots.txt");
        expect(response.status()).toBe(200);
        const body = await response.text();
        expect(body).toMatch(/^Allow: \/$/m);
        expect(body).toContain(
            "Sitemap: https://multithefranky.com/sitemap.xml"
        );
    });

    test("web manifest and icons are served", async ({ request }) => {
        for (const asset of [
            "/site.webmanifest",
            "/favicon.ico",
            "/favicon-32x32.png",
            "/apple-touch-icon.png"
        ]) {
            const response = await request.get(asset);
            expect(response.status(), asset).toBe(200);
        }
    });

    test("web manifest colours match the page theme", async ({ request }) => {
        const manifestResponse = await request.get("/site.webmanifest");
        expect(manifestResponse.status()).toBe(200);
        const manifest = await manifestResponse.json();
        const html = await (await request.get("/")).text();
        const themeColor = (scheme: string) =>
            html.match(
                new RegExp(
                    `<meta name="theme-color" content="(#[0-9a-fA-F]{6})" media="\\(prefers-color-scheme: ${scheme}\\)"`
                )
            )?.[1];
        expect(manifest.theme_color).toBe(themeColor("light"));
        expect(manifest.background_color).toBe(themeColor("dark"));
    });
});
