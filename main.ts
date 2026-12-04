// Starlight Survey — the entrypoint. One job: hand the game in.
// Copies game/ and screenshots/ into the output directory, then writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts, so the
// sealed scorer can compare it byte for byte. Node standard library only;
// runs with `node main.ts` (Node 22.18+). The output directory is /output,
// or $MAKEFUN_OUTPUT_DIR when set (local runs use the latter).
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

async function main() {
  // Start clean so a stale file can never leak into the entry.
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  await cp(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  await cp(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outDir, CAPS);
  await writeFile(join(outDir, 'dossier.json'), dossier);
  console.log(`Starlight Survey handed in: ${outDir} (dossier ${dossier.length} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
