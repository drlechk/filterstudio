import css from "@eslint/css";
import parser from "@typescript-eslint/parser";
import compat from "eslint-plugin-compat";

export default [
  { ignores: ["src/**/*.test.*", "src/**/*.d.ts"] },
  {
    files: ["src/**/*.{js,jsx,ts,tsx}"],
    languageOptions: { parser },
    plugins: { compat },
    settings: { lintAllEsApis: true, ignoreConditionalChecks: true },
    rules: { "compat/compat": "error" },
  },
  {
    files: ["src/**/*.css"],
    language: "css/css",
    plugins: { css },
    rules: {
      "css/use-baseline": ["error", {
        available: "widely",
        // Native controls, scrolling and selection work with default styling.
        allowProperties: ["accent-color", "scrollbar-color", "scrollbar-width", "user-select", "overscroll-behavior"],
        allowSelectors: ["selection", "marker"],
        // Optional wrapping, print hints and decoration over a solid backdrop.
        allowPropertyValues: { "text-wrap": ["balance", "pretty"], "break-after": ["avoid"] },
      }],
    },
  },
];
