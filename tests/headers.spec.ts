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
