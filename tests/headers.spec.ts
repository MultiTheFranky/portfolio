import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test.describe("security headers", () => {
    const headers = readFileSync(
        join(process.cwd(), "public", "_headers"),
        "utf8"
    );

    test("all routes restrict powerful features", () => {
        const block = headers
            .split(/\n(?=\S)/)
            .find((section) => section.split("\n")[0].trim() === "/*");
        expect(block, "/* rule").toBeDefined();
        expect(block).toContain(
            "Permissions-Policy: camera=(), microphone=(), geolocation=()"
        );
    });

    test("all routes limit cross-origin resource loading", () => {
        const block = headers
            .split(/\n(?=\S)/)
            .find((section) => section.split("\n")[0].trim() === "/*");
        expect(block, "/* rule").toBeDefined();
        expect(block).toContain("Cross-Origin-Resource-Policy: same-origin");
    });
});

test.describe("served security headers", () => {
    // The dev server does not apply public/_headers; only the production
    // build served by preview does (always in CI, or via PREVIEW_URL locally)
    test.skip(
        !process.env.CI && !process.env.PREVIEW_URL,
        "needs the production build served by preview"
    );

    test("/ is served with restrictive headers", async ({ request }) => {
        const response = await request.get(process.env.PREVIEW_URL ?? "/");
        expect(response.ok()).toBeTruthy();
        const served = response.headers();
        expect(served["permissions-policy"]).toBe(
            "camera=(), microphone=(), geolocation=()"
        );
        expect(served["cross-origin-resource-policy"]).toBe("same-origin");
    });

    test("/ ships a CSP that blocks form submissions", async ({ request }) => {
        const response = await request.get(process.env.PREVIEW_URL ?? "/");
        expect(response.ok()).toBeTruthy();
        const html = await response.text();
        const meta = html.match(
            /<meta http-equiv="content-security-policy" content="([^"]*)"/i
        );
        expect(meta, "CSP meta tag").not.toBeNull();
        expect(meta?.[1]).toContain("form-action 'none'");
    });

    for (const asset of ["/logos/github.svg", "/socials/github.svg"]) {
        test(`${asset} is served with a one day revalidating cache`, async ({
            request
        }) => {
            const url = process.env.PREVIEW_URL
                ? new URL(asset, process.env.PREVIEW_URL).toString()
                : asset;
            const response = await request.get(url);
            expect(response.ok()).toBeTruthy();
            const cacheControl = response.headers()["cache-control"];
            expect(cacheControl).toContain("max-age=86400");
            expect(cacheControl).toContain("must-revalidate");
        });
    }
});

test.describe("cache headers", () => {
    const headers = readFileSync(
        join(process.cwd(), "public", "_headers"),
        "utf8"
    );

    for (const rule of ["/logos/*", "/socials/*"]) {
        test(`${rule} revalidates after one day`, () => {
            const block = headers
                .split(/\n(?=\S)/)
                .find((section) => section.split("\n")[0].trim() === rule);
            expect(block, `${rule} rule`).toBeDefined();
            expect(block).toContain(
                "Cache-Control: public, max-age=86400, must-revalidate"
            );
        });
    }

    test("/_astro/* is cached forever", () => {
        expect(headers).toContain(
            "/_astro/*\n  Cache-Control: public, max-age=31536000, immutable"
        );
    });
});
