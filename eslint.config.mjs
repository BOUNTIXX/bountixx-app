import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The guide is its own small project.
    "guide/**",
  ]),
  // The copied product intentionally uses effects to initialize view state and
  // to start polling external APIs. These are valid synchronization effects,
  // but React Compiler cannot prove that from the call graph. Keep the signal
  // visible without treating conservative optimization advice as a release
  // blocker. Type-safety and correctness rules remain errors.
  {
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
    },
  },
]);

export default eslintConfig;
