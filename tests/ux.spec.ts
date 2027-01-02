import { test, expect } from "@playwright/test";
import { visibleThemeToggle } from "./helpers";

test.describe("Navigation and UX", () => {
    test("skip link moves focus to the main content", async ({
        page,
        browserName
    }) => {
        // WebKit only tabs to links when "Press Tab to highlight each item" is on
        test.skip(browserName === "webkit", "WebKit skips links on Tab");
        await page.goto("/");
        const skipLink = page.getByRole("link", { name: "Skip to content" });
        // The dev server can reload the page right after load (dependency
        // optimization), dropping a Tab pressed too early; retry from a
        // clean focus state until the first Tab lands on the skip link
        await expect(async () => {
            await page.evaluate(() => {
                (document.activeElement as HTMLElement | null)?.blur();
            });
            await page.keyboard.press("Tab");
            await expect(skipLink).toBeFocused({ timeout: 1000 });
        }).toPass({ timeout: 10000 });
        await expect(skipLink).toBeVisible();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/#main-content$/);
        await expect(page.locator("#main-content")).toBeFocused();
    });

    test("header navigation reaches every page and section", async ({
        page
    }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/");
        const nav = page.getByRole("navigation", { name: "Main navigation" });

        await nav.getByRole("link", { name: "About", exact: true }).click();
        await expect(page).toHaveURL(/\/about\/?$/);
        await expect(
            nav.getByRole("link", { name: "About", exact: true })
        ).toHaveAttribute("aria-current", "page");

        await nav.getByRole("link", { name: "Timeline" }).click();
        await expect(page).toHaveURL(/\/#timeline$/);
        await expect(page.locator("#timeline")).toBeInViewport();

        await nav.getByRole("link", { name: "Skills" }).click();
        await expect(page).toHaveURL(/\/#knowledge$/);
        await expect(page.locator("#knowledge")).toBeInViewport();
    });

    test("mobile menu closes after picking a link", async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto("/");
        const toggle = page.locator("#menu-toggle");
        const menu = page.locator("#navbar-default");

        await toggle.click();
        await expect(menu).toBeVisible();
        await menu.getByRole("link", { name: "Timeline" }).click();
        await expect(menu).toBeHidden();
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
    });

    test("mobile menu scrolls to the last link on a short viewport", async ({
        page
    }) => {
        await page.setViewportSize({ width: 375, height: 500 });
        await page.goto("/");
        await page.locator("#menu-toggle").click();
        const menu = page.locator("#navbar-default");
        await expect(menu.getByRole("link").first()).toBeFocused();
        const last = menu.getByRole("link").last();
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport({ ratio: 1 });
    });

    test("Escape closes the mobile menu and refocuses the toggle", async ({
        page
    }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto("/");
        const toggle = page.locator("#menu-toggle");
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", "true");
        await page.keyboard.press("Escape");
        await expect(page.locator("#navbar-default")).toBeHidden();
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        await expect(toggle).toBeFocused();
    });

    test("header stays visible while scrolling", async ({ page }) => {
        await page.goto("/");
        await page.evaluate(() =>
            window.scrollTo(0, document.body.scrollHeight / 2)
        );
        await expect(
            page.getByRole("navigation", { name: "Main navigation" })
        ).toBeInViewport();
    });

    test("keeps spaces between inline elements", async ({ page }) => {
        await page.goto("/about/");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
            /Francisco\sFranky.*\sÁlamo García/
        );
        await expect(page.locator("footer")).toContainText(
            `© ${new Date().getFullYear()} Francisco Álamo García.`
        );
    });

    test("contact links use the site email", async ({ page }) => {
        await page.goto("/");
        const contactLinks = page.locator('a[href^="mailto:"]');
        expect(await contactLinks.count()).toBeGreaterThan(0);
        for (const href of await contactLinks.evaluateAll((links) =>
            links.map((link) => link.getAttribute("href"))
        )) {
            expect(href).toBe("mailto:me@multithefranky.com");
        }
    });

    test("footer GitHub link announces that it opens a new tab", async ({
        page
    }) => {
        await page.goto("/");
        const link = page
            .locator("footer")
            .getByRole("link", { name: /View source on GitHub/ });
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute(
            "aria-label",
            "View source on GitHub (opens in a new tab)"
        );
    });
});

test.describe("Theme", () => {
    test("follows the system color scheme by default", async ({ page }) => {
        await page.emulateMedia({ colorScheme: "dark" });
        await page.goto("/");
        await expect(page.locator("html")).toHaveClass(/\bdark\b/);

        await page.emulateMedia({ colorScheme: "light" });
        await page.reload();
        await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    });

    test("remembers the chosen theme across pages and reloads", async ({
        page
    }) => {
        await page.emulateMedia({ colorScheme: "light" });
        await page.goto("/");
        const html = page.locator("html");
        await expect(html).not.toHaveClass(/\bdark\b/);

        await visibleThemeToggle(page).click();
        await expect(html).toHaveClass(/\bdark\b/);

        await page.reload();
        await expect(html).toHaveClass(/\bdark\b/);

        await page.goto("/about/");
        await expect(html).toHaveClass(/\bdark\b/);
    });

    test("theme-color follows the manual theme toggle", async ({ page }) => {
        const activeThemeColor = () =>
            page.evaluate(
                () =>
                    [
                        ...document.querySelectorAll<HTMLMetaElement>(
                            'meta[name="theme-color"]'
                        )
                    ].find(
                        (meta) =>
                            !meta.media || window.matchMedia(meta.media).matches
                    )?.content
            );

        await page.emulateMedia({ colorScheme: "light" });
        await page.goto("/");
        expect(await activeThemeColor()).toBe("#f8fafc");

        await visibleThemeToggle(page).click();
        await expect(page.locator("html")).toHaveClass(/\bdark\b/);
        expect(await activeThemeColor()).toBe("#0b1120");

        await page.reload();
        expect(await activeThemeColor()).toBe("#0b1120");

        await visibleThemeToggle(page).click();
        await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
        expect(await activeThemeColor()).toBe("#f8fafc");
    });

    test("theme toggle is keyboard accessible", async ({ page }) => {
        await page.emulateMedia({ colorScheme: "light" });
        await page.goto("/");
        const toggle = visibleThemeToggle(page);
        await expect(toggle).toHaveAccessibleName(/dark mode/i);
        await toggle.focus();
        await page.keyboard.press("Enter");
        await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    });
});

test.describe("Footer link hover contraste", () => {
    for (const scheme of ["light", "dark"] as const) {
        test(`footer link hover contraste is at least 4.5:1 (${scheme})`, async ({
            page
        }) => {
            await page.emulateMedia({ colorScheme: scheme });
            await page.goto("/");
            const link = page
                .locator("footer .footer-link")
                .locator("visible=true")
                .first();
            await link.hover();
            // The footer link animates its color for 0.3s: wait for the
            // running CSS transitions on it to finish.
            await link.evaluate((el) =>
                Promise.allSettled(el.getAnimations().map((a) => a.finished))
            );
            const ratio = await link.evaluate((el) => {
                const parse = (css: string) => {
                    const ctx = document
                        .createElement("canvas")
                        .getContext("2d")!;
                    ctx.clearRect(0, 0, 1, 1);
                    ctx.fillStyle = css;
                    ctx.fillRect(0, 0, 1, 1);
                    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
                    return { r, g, b, a: a / 255 };
                };
                const text = parse(getComputedStyle(el).color);
                let bg = { r: 255, g: 255, b: 255, a: 1 };
                const layers = [];
                for (let n: Element | null = el; n; n = n.parentElement) {
                    const c = parse(getComputedStyle(n).backgroundColor);
                    if (c.a > 0) layers.push(c);
                    if (c.a === 1) break;
                }
                for (const c of layers.reverse()) {
                    bg = {
                        r: c.r * c.a + bg.r * (1 - c.a),
                        g: c.g * c.a + bg.g * (1 - c.a),
                        b: c.b * c.a + bg.b * (1 - c.a),
                        a: 1
                    };
                }
                const lum = ({
                    r,
                    g,
                    b
                }: {
                    r: number;
                    g: number;
                    b: number;
                }) => {
                    const f = (v: number) => {
                        const s = v / 255;
                        return s <= 0.03928
                            ? s / 12.92
                            : ((s + 0.055) / 1.055) ** 2.4;
                    };
                    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
                };
                const [hi, lo] = [lum(text), lum(bg)].sort((x, y) => y - x);
                return (hi + 0.05) / (lo + 0.05);
            });
            console.log(
                `footer-link hover contrast (${scheme}): ${ratio.toFixed(2)}:1`
            );
            expect(ratio).toBeGreaterThanOrEqual(4.5);
        });
    }
});

test.describe("Reduced motion", () => {
    test("content is visible without animations", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto("/");
        await expect(
            page.getByRole("heading", { level: 1, name: /Francisco/ })
        ).toBeVisible();
        // scrollIntoViewIfNeeded() waits for the section to be stable, which
        // never happens in WebKit (Playwright 1.64+) because of its animations
        await page
            .locator("#knowledge")
            .evaluate((el) => el.scrollIntoView({ block: "center" }));
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        [
                            ...document.querySelectorAll(
                                ".scroll-reveal, .scroll-reveal-left, .scroll-reveal-right, .scroll-reveal-scale, .reveal"
                            )
                        ].filter(
                            (el) => Number(getComputedStyle(el).opacity) < 0.99
                        ).length
                )
            )
            .toBe(0);
    });

    for (const viewport of [
        { width: 1280, height: 800, name: "desktop" },
        { width: 375, height: 667, name: "phone" }
    ]) {
        test(`keyboard focus shows a visible outline on links and buttons (${viewport.name})`, async ({
            page,
            browserName
        }) => {
            // WebKit only tabs to links when "Press Tab to highlight each item" is on
            test.skip(browserName === "webkit", "WebKit skips links on Tab");
            await page.setViewportSize(viewport);
            await page.goto("/");
            const focused: string[] = [];
            for (let i = 0; i < 60; i += 1) {
                await page.keyboard.press("Tab");
                const insidePage = await page.evaluate(
                    () =>
                        !!document.activeElement &&
                        document.activeElement !== document.body
                );
                if (!insidePage) break;
                const info = await page.evaluate(() => {
                    const el = document.activeElement;
                    if (!el || (el.tagName !== "A" && el.tagName !== "BUTTON"))
                        return null;
                    const style = getComputedStyle(el);
                    return {
                        name:
                            el.tagName === "BUTTON"
                                ? `button#${el.id}`
                                : (el.getAttribute("href") ?? ""),
                        outlineStyle: style.outlineStyle,
                        outlineWidth: style.outlineWidth
                    };
                });
                if (info) {
                    expect(info.outlineStyle, info.name).not.toBe("none");
                    expect(info.outlineWidth, info.name).not.toBe("0px");
                    focused.push(info.name);
                }
            }
            expect(focused.length).toBeGreaterThan(2);
            if (viewport.name === "phone") {
                expect(focused).toContain("button#menu-toggle");
            }
        });
    }
});

test.describe("About heading hierarchy", () => {
    for (const width of [375, 1280]) {
        test(`h1 is at least as large as the section h2 at ${width}px`, async ({
            page
        }) => {
            await page.setViewportSize({ width, height: 800 });
            await page.goto("/about/");
            const fontSize = (selector: string) =>
                page
                    .locator(selector)
                    .first()
                    .evaluate((el) =>
                        parseFloat(getComputedStyle(el).fontSize)
                    );
            const h1 = await fontSize("main h1");
            const h2 = await fontSize("main h2");
            expect(h1).toBeGreaterThanOrEqual(h2);
        });
    }
});

test.describe("Hero social chips touch target", () => {
    test("social chips are at least 44px at 375px", async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto("/");
        const chips = page.locator("a.social-chip");
        const count = await chips.count();
        expect(count).toBeGreaterThan(0);
        for (let i = 0; i < count; i++) {
            const box = await chips.nth(i).boundingBox();
            expect(box).not.toBeNull();
            expect(box!.width).toBeGreaterThanOrEqual(44);
            expect(box!.height).toBeGreaterThanOrEqual(44);
        }
    });
});

test.describe("Hero stats layout", () => {
    test("stat labels fit inside their cards at 320px", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto("/");
        const cards = page.locator(".stat-card");
        await expect(cards).toHaveCount(3);
        const count = await cards.count();
        expect(count).toBeGreaterThan(0);
        for (let i = 0; i < count; i++) {
            const overflow = await cards.nth(i).evaluate((card) => {
                const cardRight = card.getBoundingClientRect().right;
                return [...card.children].map(
                    (el) =>
                        el.scrollWidth -
                        el.clientWidth +
                        Math.max(
                            0,
                            el.getBoundingClientRect().right - cardRight
                        )
                );
            });
            for (const extra of overflow) expect(extra).toBeLessThanOrEqual(0);
        }
    });

    test("stat labels fit inside their cards at 360px", async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 667 });
        await page.goto("/");
        const cards = page.locator(".stat-card");
        const count = await cards.count();
        expect(count).toBeGreaterThan(0);
        for (let i = 0; i < count; i++) {
            const overflow = await cards.nth(i).evaluate((card) => {
                const cardRight = card.getBoundingClientRect().right;
                return [...card.children].map(
                    (el) =>
                        el.scrollWidth -
                        el.clientWidth +
                        Math.max(
                            0,
                            el.getBoundingClientRect().right - cardRight
                        )
                );
            });
            for (const extra of overflow) expect(extra).toBeLessThanOrEqual(0);
        }
    });
});

test.describe("Header nav touch target", () => {
    test("desktop nav links are at least 44px tall at 1280px", async ({
        page
    }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/");
        const links = page.locator("#navbar-default a.nav-link");
        const count = await links.count();
        expect(count).toBeGreaterThan(0);
        for (let i = 0; i < count; i++) {
            const box = await links.nth(i).boundingBox();
            expect(box).not.toBeNull();
            expect(box!.height).toBeGreaterThanOrEqual(43.99);
        }
    });
});

test.describe("Header nav keyboard focus", () => {
    test("desktop nav link shows underline and colour on keyboard focus", async ({
        page,
        browserName
    }) => {
        // WebKit only tabs to links when "Press Tab to highlight each item" is on
        test.skip(browserName === "webkit", "WebKit skips links on Tab");
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto("/");
        const link = page.getByRole("link", { name: "Skills" });
        const underline = () =>
            link.evaluate((el) => getComputedStyle(el, "::before").transform);
        // Unfocused: underline is translated out of view (translateX(-100%))
        await expect.poll(underline).not.toBe("none");
        const before = await underline();
        const colorBefore = await link.evaluate(
            (el) => getComputedStyle(el).color
        );
        await expect(async () => {
            await page.evaluate(() => {
                (document.activeElement as HTMLElement | null)?.blur();
            });
            for (let i = 0; i < 15; i++) {
                await page.keyboard.press("Tab");
                if (await link.evaluate((el) => el === document.activeElement))
                    return;
            }
            throw new Error("Skills link never received keyboard focus");
        }).toPass({ timeout: 10000 });
        await expect(link).toBeFocused();
        await expect.poll(underline).not.toBe(before);
        await expect
            .poll(() => link.evaluate((el) => getComputedStyle(el).color))
            .not.toBe(colorBefore);
    });

    test("skill names fit inside their cards at 320px", async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto("/");
        const names = page.locator(".skill-name");
        await expect(names.first()).toBeVisible();
        const overflow = await names.evaluateAll((els) =>
            els.map((el) => el.scrollWidth - el.clientWidth)
        );
        expect(overflow.length).toBeGreaterThan(0);
        for (const extra of overflow) expect(extra).toBeLessThanOrEqual(0);
    });

    test("skill names fit inside their cards at 375px", async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 667 });
        await page.goto("/");
        const names = page.locator(".skill-name");
        await expect(names.first()).toBeVisible();
        const overflow = await names.evaluateAll((els) =>
            els.map((el) => el.scrollWidth - el.clientWidth)
        );
        expect(overflow.length).toBeGreaterThan(0);
        for (const extra of overflow) expect(extra).toBeLessThanOrEqual(0);
    });
});
