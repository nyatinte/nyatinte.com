/** @type {import("stylelint").Config} */
export default {
  extends: ["stylelint-config-standard"],
  ignoreFiles: [
    ".agents/**",
    ".wrangler/**",
    "build/**",
    "dist/**",
    "legacy-svelte/**",
    "node_modules/**",
  ],
  rules: {
    "at-rule-empty-line-before": null,
    "declaration-empty-line-before": null,
    "rule-empty-line-before": null,
  },
};
