import { fixupPluginRules } from "@eslint/compat";
import js from "@eslint/js";
import agent from "eslint-config-agent/recommended-incremental";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

// Some shared plugins still call APIs that ESLint 10 removed. The compat shim restores them.
// ESLint also rejects two instances of one plugin, so the shared layers use the local ones.
const local = { "@typescript-eslint": tseslint.plugin, "react-hooks": reactHooks };
const fixed = new Map();
const fix = (name, plugin) => {
  if (local[name]) return local[name];
  // unicorn supports ESLint 10 already, and the shim breaks it.
  if (name === "unicorn") return plugin;
  if (!fixed.has(name)) fixed.set(name, fixupPluginRules(plugin));
  return fixed.get(name);
};
const shared = agent.map((entry) =>
  entry.plugins
    ? {
        ...entry,
        plugins: Object.fromEntries(
          Object.entries(entry.plugins).map(([name, plugin]) => [name, fix(name, plugin)]),
        ),
      }
    : entry,
);

export default tseslint.config(
  { ignores: ["dist", "src/api/schema.gen.ts"] },
  // Shared rules report as warnings. The layers below stay errors, so the gate does not get weaker.
  // e2e specs and the Playwright config are outside tsconfig.json, so type-aware rules cannot parse them.
  { extends: shared, ignores: ["e2e/**", "playwright.config.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Keep the gate as before: a stale disable comment warns, it does not fail.
  { linterOptions: { reportUnusedDisableDirectives: "warn" } },
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
);
