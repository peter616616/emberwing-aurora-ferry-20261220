// Emberwing Aurora Ferry hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json there
// with the vendored make.fun library, so the judge reads exactly the
// files that were handed in. Copies are made in sorted order with fixed
// permissions, and running it twice writes the same bytes both times.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function copyTree(source: string, target: string): void {
  mkdirSync(target, { recursive: true });
  chmodSync(target, 0o755);
  const entries = readdirSync(source, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const from = join(source, entry.name);
    const to = join(target, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
    }
  }
}

mkdirSync(outputDir, { recursive: true });
// Never chmod outputDir itself: in the grader it is a root-owned mount
// point and chmod would fail with EPERM. Only the entries created inside
// it get their permissions set (copyTree and the dossier write below).
copyTree(join(repoRoot, "game"), join(outputDir, "game"));
if (existsSync(join(repoRoot, "screenshots"))) {
  copyTree(join(repoRoot, "screenshots"), join(outputDir, "screenshots"));
} else {
  mkdirSync(join(outputDir, "screenshots"), { recursive: true });
  chmodSync(join(outputDir, "screenshots"), 0o755);
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossierPath = join(outputDir, "dossier.json");
  writeFileSync(dossierPath, buildDossier(outputDir, caps));
  chmodSync(dossierPath, 0o644);
} catch (error) {
  console.error(`main.ts: no dossier.json written: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
