import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server" || specifier === "next/headers") {
      return nextResolve(`${specifier}.js`, context);
    }
    if (specifier.startsWith("@/")) {
      const aliased = resolve(projectRoot, specifier.slice(2));
      const path = [aliased, `${aliased}.ts`, `${aliased}/index.ts`].find(
        (file) => extname(file) && existsSync(file),
      );
      if (path) return nextResolve(path, context);
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !extname(specifier)) {
      const candidate = `${
        context.parentURL?.startsWith("file:") ? new URL(specifier, context.parentURL).pathname : specifier
      }.ts`;
      if (existsSync(candidate)) {
        return nextResolve(`${specifier}.ts`, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
