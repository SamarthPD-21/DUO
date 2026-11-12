import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { extname } from "node:path";
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !extname(specifier)
    ) {
      const candidate = `${
        context.parentURL?.startsWith("file:")
          ? new URL(specifier, context.parentURL).pathname
          : specifier
      }.ts`;
      if (existsSync(candidate)) {
        return nextResolve(`${specifier}.ts`, context);
      }
    }
    return nextResolve(specifier, context);
  },
});
