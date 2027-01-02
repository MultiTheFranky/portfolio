import { test, expect } from "@playwright/test";

test.describe("Internal links", () => {
    test("internal header and footer links respond 200", async ({
        page,
        request
    }) => {
        await page.goto("/");

        const hrefs = await page
            .locator('header a[href^="/"], footer a[href^="/"]')
            .evaluateAll((anchors) =>
                anchors.map((a) => a.getAttribute("href") ?? "")
            );

        // The server never sees the fragment, so drop it before de-duplicating.
        // Empty anchors ("/#") point at the page itself and are ignored.
        const paths = [
            ...new Set(
                hrefs
                    .filter((href) => href !== "/#")
                    .map((href) => href.split("#")[0])
            )
        ];

        expect(paths.length).toBeGreaterThan(0);
        for (const path of paths) {
            const response = await request.get(path);
            expect(response.status(), path).toBe(200);
        }
    });
});
