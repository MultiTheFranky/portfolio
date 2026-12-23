import type { APIRoute } from "astro";
import { SITE } from "../data/site";

export const prerender = true;

export const GET: APIRoute = ({ site }) => {
    const base = site ?? new URL(SITE.url);

    return new Response(
        `User-agent: *\nAllow: /\n\nSitemap: ${new URL("/sitemap.xml", base).href}\n`,
        { headers: { "Content-Type": "text/plain; charset=utf-8" } }
    );
};
