import astroPlugin from "eslint-plugin-astro";
import tsParser from "@typescript-eslint/parser";
import airbnbBase from "eslint-config-airbnb-base";
import airbnbTs from "eslint-config-airbnb-typescript";
import prettierConfig from "eslint-config-prettier";
import importPlugin from "eslint-plugin-import";

// airbnb-typescript still sets a React rule; the React plugin is not installed
const withoutReactRules = (rules) =>
    Object.fromEntries(
        Object.entries(rules).filter(([name]) => !name.startsWith("react/"))
    );

export default [
    // Ignore node_modules and build outputs
    {
        ignores: ["node_modules/**", "dist/**"]
    },

    // Base config for JS/TS files using Airbnb + Prettier
    {
        files: ["**/*.{js,jsx,ts,tsx}", "**/*.d.ts"],
        // apply Airbnb base parserOptions and rules
        languageOptions: {
            parser: tsParser,
            parserOptions: airbnbBase.parserOptions || {}
        },
        plugins: {
            import: importPlugin
        },
        rules: {
            ...airbnbBase.rules,
            ...withoutReactRules(airbnbTs.rules),
            ...prettierConfig.rules
        }
    },

    // Astro files (and their <script> tags), parsed as TypeScript
    ...astroPlugin.configs["flat/recommended"],
    {
        files: ["**/*.astro"],
        rules: prettierConfig.rules
    }
];
