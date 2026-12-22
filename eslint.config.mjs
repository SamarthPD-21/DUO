import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Files in `folders` may not import from `banned`. */
const keepApart = (folders, banned) => ({
  files: folders.map((folder) => `${folder}/**`),
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: banned.flatMap((folder) => [`@/${folder}/**`, `**/${folder}/**`]),
            message: "client/ and server/ only meet through the API and shared/.",
          },
        ],
      },
    ],
  },
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  keepApart(["client"], ["server"]),
  keepApart(["server"], ["client"]),
  keepApart(["shared"], ["client", "server"]),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-*/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated test artifacts and local data.
    "playwright-report/**",
    "test-results/**",
    ".e2e-data/**",
    "data/**",
    ".work/**",
    // The phone app has its own toolchain.
    "mobile/**",
  ]),
]);

export default eslintConfig;
