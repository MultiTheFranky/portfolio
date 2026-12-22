import type { APIRoute } from "astro";
import { SITE } from "../data/site";

export const prerender = true;

const routes = [
    { path: "/" },
    { path: "/about/" }
];

export const GET: APIRoute = ({ site }) => {
    const base = site ?? new URL(SITE.url);
    const urls = routes
        .map(
            ({ path }) =>
                `  <url>\n    <loc>${new URL(path, base).href}</loc>\n  </url>`
        )
        .join("\n");

    return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        { headers: { "Content-Type": "application/xml; charset=utf-8" } }
    );
};
