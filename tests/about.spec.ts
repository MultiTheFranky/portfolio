import { test, expect } from "@playwright/test";

test.describe("About page responsive and accessibility", () => {
    test.beforeEach(async ({ page }) => {
        await page.goto("/about/");
    });

    test("has accessible social links with aria-labels", async ({ page }) => {
        const links = page.locator('main a[rel~="noopener"]');
        const count = await links.count();
        expect(count).toBeGreaterThan(0);

        for (let index = 0; index < count; index += 1) {
            const link = links.nth(index);
            await expect(link).toHaveAttribute("aria-label", /.+/);
        }
    });

    test("renders properly on mobile and desktop (screenshots)", async ({
        page
    }, testInfo) => {
        const portrait = page.locator(".profile-image img");
        const expectLayout = async (width: number) => {
            // Wait until the portrait is loaded and decoded before measuring
            await expect
                .poll(
                    () =>
                        portrait.evaluate((img) => {
                            const image = img as HTMLImageElement;
                            return image.complete && image.naturalWidth > 0;
                        }),
                    { message: "portrait image loaded and decoded" }
                )
                .toBe(true);
            const scrollWidth = await page.evaluate(
                () => document.documentElement.scrollWidth
            );
            expect(scrollWidth).toBeLessThanOrEqual(width);
            await expect(portrait).toBeVisible();
            const box = await portrait.boundingBox();
            expect(
                box?.width ?? 0,
                "portrait bounding box width (image not laid out)"
            ).toBeGreaterThan(0);
            const naturalWidth = await portrait.evaluate(async (img) => {
                const image = img as HTMLImageElement;
                try {
                    await image.decode();
                } catch {
                    // decode() rejects for broken images; naturalWidth stays 0
                }
                return image.naturalWidth;
            });
            expect(
                naturalWidth,
                "portrait naturalWidth (image failed to load or decode)"
            ).toBeGreaterThan(0);
        };

        await page.setViewportSize({ width: 375, height: 667 });
        await expectLayout(375);
        await testInfo.attach("about-mobile", {
            body: await page.screenshot({ fullPage: true }),
            contentType: "image/png"
        });

        await page.setViewportSize({ width: 1280, height: 800 });
        await expectLayout(1280);
        await testInfo.attach("about-desktop", {
            body: await page.screenshot({ fullPage: true }),
            contentType: "image/png"
        });
    });
});
