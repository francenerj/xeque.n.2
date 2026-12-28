import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const pkgDir = path.join(rootDir, "node_modules", "stockfish");
const outDir = path.join(rootDir, "public", "stockfish");

if (!fs.existsSync(pkgDir)) {
  console.log("[copy-stockfish] node_modules/stockfish não encontrado, pulando.");
  process.exit(0);
}

function collectFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, acc);
    } else if (/\.(js|wasm|nnue)$/i.test(entry.name)) {
      acc.push({ name: entry.name, fullPath, size: fs.statSync(fullPath).size });
    }
  }
  return acc;
}

const candidates = collectFiles(pkgDir);
const binCandidates = candidates.filter(
  (f) => f.fullPath.includes(`${path.sep}bin${path.sep}`) || f.fullPath.includes(`${path.sep}src${path.sep}`)
);
const pool = binCandidates.length > 0 ? binCandidates : candidates;

const singleJs =
  pool.find((f) => /lite-single\.js$/i.test(f.name)) ||
  pool.find((f) => /single\.js$/i.test(f.name)) ||
  pool.find((f) => /^stockfish.*lite.*\.js$/i.test(f.name)) ||
  pool.find((f) => /^stockfish.*\.js$/i.test(f.name) && !/cli/i.test(f.name));

const multiJs =
  pool.find((f) => /lite\.js$/i.test(f.name) && !/single/i.test(f.name)) ||
  pool.find((f) => /^stockfish-\d+\.js$/i.test(f.name) && !/single|lite|asm/i.test(f.name));

const asmJs = pool.find((f) => /asm\.js$/i.test(f.name));

const toCopy = new Map();

function addPair(jsFile) {
  if (!jsFile) return null;
  const baseName = jsFile.name.replace(/\.js$/i, "");
  toCopy.set(jsFile.name, jsFile.fullPath);

  const companionWasm = pool.find((f) => f.name === `${baseName}.wasm`);
  if (companionWasm) {
    toCopy.set(companionWasm.name, companionWasm.fullPath);
  }
  // Alguns builds multi-thread referenciam part files (.wasm) com prefixo igual
  for (const f of pool) {
    if (f.name.startsWith(`${baseName}-part-`) && f.name.endsWith(".wasm")) {
      toCopy.set(f.name, f.fullPath);
    }
  }
  return jsFile.name;
}

const singleFile = addPair(singleJs);
// Só copia multi-thread se for a variante lite (<= 15 MB por arquivo) para custo/banda próximos de zero
const multiSizeOk = multiJs && multiJs.size < 15 * 1024 * 1024;
const multiWasm = multiJs
  ? pool.find((f) => f.name === `${multiJs.name.replace(/\.js$/i, "")}.wasm`)
  : null;
const multiWasmOk = !multiWasm || multiWasm.size < 15 * 1024 * 1024;
const multiFile = multiSizeOk && multiWasmOk ? addPair(multiJs) : null;
const asmFile = asmJs && asmJs.size < 15 * 1024 * 1024 ? addPair(asmJs) : null;

fs.mkdirSync(outDir, { recursive: true });

// Remove sobras antigas
for (const existing of fs.readdirSync(outDir)) {
  if (!toCopy.has(existing) && existing !== "manifest.json") {
    fs.rmSync(path.join(outDir, existing), { force: true });
  }
}

for (const [name, srcPath] of toCopy.entries()) {
  const destPath = path.join(outDir, name);
  fs.copyFileSync(srcPath, destPath);
}

const manifest = {
  single: singleFile ? `/stockfish/${singleFile}` : null,
  multi: multiFile ? `/stockfish/${multiFile}` : null,
  asm: asmFile ? `/stockfish/${asmFile}` : null,
  generatedAt: new Date().toISOString(),
  files: Array.from(toCopy.keys()).map((name) => ({
    name,
    bytes: fs.statSync(path.join(outDir, name)).size,
  })),
};

fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));

const totalMb = (manifest.files.reduce((sum, f) => sum + f.bytes, 0) / (1024 * 1024)).toFixed(2);
console.log(
  `[copy-stockfish] Copiados ${manifest.files.length} arquivos (${totalMb} MB) para public/stockfish/.`,
  `single=${singleFile ?? "none"}`,
  `multi=${multiFile ?? "none"}`,
  `asm=${asmFile ?? "none"}`
);
