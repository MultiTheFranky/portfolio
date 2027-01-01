import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";

// When running in CI (or GitHub Actions) prefer a static build to avoid
// generating server entrypoints that some CI environments (or adapters)
// may not handle. Locally we keep the Cloudflare adapter for deployment.
const isCI = !!process.env.CI || !!process.env.GITHUB_ACTIONS;

// The e2e tests set PREVIEW_HEADERS to serve the build with the Cloudflare
// adapter, the only preview that applies public/_headers. Production
// builds never set it.
const previewHeaders = !!process.env.PREVIEW_HEADERS;
const useAdapter = !isCI || previewHeaders;

const config = {
    site: "https://multithefranky.com",
    trailingSlash: "ignore",
    security: {
        // Hash every inline script and style so only our own code can run.
        csp: {
            directives: [
                "object-src 'none'",
                "base-uri 'self'",
                "form-action 'none'"
            ],
            scriptDirective: {
                // Cloudflare Web Analytics injects its beacon at the edge
                resources: ["'self'", "https://static.cloudflareinsights.com"]
            },
            styleDirective: {
                // Components set animation delays with inline style attributes
                resources: [
                    "'self'",
                    { resource: "'unsafe-inline'", kind: "attribute" }
                ]
            }
        }
    },
    build: {
        // Inline the stylesheets so they don't block the first render with
        // extra requests; the pages are small and few, so caching them
        // separately buys little.
        inlineStylesheets: "always"
    },
    vite: {
        plugins: [tailwindcss()]
    },
    devToolbar: {
        enabled: false
    },
    // Use a static output in CI to keep the build simple and portable.
    output: useAdapter ? "server" : "static"
};

if (useAdapter) {
    // Only attach the Cloudflare adapter when not in CI (or for the headers preview).
    // Pages are prerendered, so optimise images at build time with sharp
    // instead of relying on a Cloudflare Images binding at runtime.
    config.adapter = cloudflare({ imageService: "compile" });
}

export default defineConfig(config);
