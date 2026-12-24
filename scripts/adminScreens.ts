import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

/**
 * Every screen the admin page draws: the page itself and each screen it pulls in, however deep.
 * The imports are followed, so a new screen is read here without anyone adding it to a list.
 */
export function screensFrom(start: string): string[] {
  const reached = new Set<string>();
  const follow = (file: string) => {
    if (reached.has(file)) return;
    reached.add(file);
    for (const { fileName } of ts.preProcessFile(readFileSync(file, "utf8")).importedFiles) {
      if (!fileName.startsWith(".")) continue;
      const base = path.posix.join(path.posix.dirname(file), fileName);
      const real = [base, `${base}.tsx`, `${base}.ts`].find((f) => existsSync(f) && statSync(f).isFile());
      if (real && /\.tsx?$/.test(real)) follow(real);
    }
  };
  follow(start);
  return [...reached].filter((f) => f.endsWith(".tsx")).sort();
}
