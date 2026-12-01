import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // src/components/pixel is vendored from the Pixel React library
  // (ai-gateway-fe); keep it byte-close to upstream rather than refactoring it
  // to rules that repo does not run.
  {
    files: ["src/components/pixel/**"],
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "@next/next/no-img-element": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
