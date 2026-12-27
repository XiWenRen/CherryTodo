#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const dexId = process.argv[2];
if (!dexId || !/^\d+$/.test(dexId)) {
  console.error('Usage: node verify_pokemon_assets.mjs <dexId>');
  process.exit(1);
}

const root = process.cwd();
const pokeDir = path.join(root, 'public', 'assets', 'pokemon');
const audioDir = path.join(root, 'public', 'assets', 'audio', 'pokemon');

const STANDARD_FRAMES = [
  'idle-0', 'idle-1', 'idle-2', 'idle-3', 'idle-4', 'idle-5',
  'runjump-0', 'runjump-1', 'runjump-2', 'runjump-3', 'runjump-4', 'runjump-5',
  'skill-0', 'skill-1', 'skill-2', 'skill-3', 'skill-4', 'skill-5',
  'sleep-0', 'sleep-1', 'sleep-2',
];
const HEAD_MOODS = ['wait', 'magnet', 'fed'];

let errors = 0;
function fail(msg) {
  console.error(`[FAIL] ${msg}`);
  errors++;
}
function ok(msg) {
  console.log(`[OK]   ${msg}`);
}

function readViewBox(svgPath) {
  const content = fs.readFileSync(svgPath, 'utf8');
  const m = content.match(/viewBox="([^"]+)"/);
  return m ? m[1] : null;
}

// 1. Base & sleep SVG
const baseSvg = path.join(pokeDir, `${dexId}.svg`);
const sleepSvg = path.join(pokeDir, `${dexId}-sleep.svg`);
fs.existsSync(baseSvg) ? ok(`${dexId}.svg exists`) : fail(`Missing ${baseSvg}`);
fs.existsSync(sleepSvg) ? ok(`${dexId}-sleep.svg exists`) : fail(`Missing ${sleepSvg}`);

// 2. 21 frames + shared viewBox
const framesDir = path.join(pokeDir, `${dexId}-frames`);
const frameViewBoxes = new Set();
let missingFrames = 0;
for (const frame of STANDARD_FRAMES) {
  const p = path.join(framesDir, `${frame}.svg`);
  if (!fs.existsSync(p)) {
    fail(`Missing frame: ${dexId}-frames/${frame}.svg`);
    missingFrames++;
  } else {
    const vb = readViewBox(p);
    if (!vb) fail(`Missing viewBox in ${dexId}-frames/${frame}.svg`);
    else frameViewBoxes.add(vb);
  }
}
if (missingFrames === 0 && frameViewBoxes.size === 1) {
  ok(`All 21 frames present with shared viewBox="${[...frameViewBoxes][0]}"`);
} else if (frameViewBoxes.size > 1) {
  fail(`Frames do not share a single viewBox: ${[...frameViewBoxes].join(' | ')}`);
}

// 3. 3 mood heads + shared viewBox
const headsDir = path.join(pokeDir, `${dexId}-heads`);
const headViewBoxes = new Set();
let missingHeads = 0;
for (const mood of HEAD_MOODS) {
  const p = path.join(headsDir, `${mood}.svg`);
  if (!fs.existsSync(p)) {
    fail(`Missing head portrait: ${dexId}-heads/${mood}.svg`);
    missingHeads++;
  } else {
    const vb = readViewBox(p);
    if (!vb) fail(`Missing viewBox in ${dexId}-heads/${mood}.svg`);
    else headViewBoxes.add(vb);
  }
}
if (missingHeads === 0 && headViewBoxes.size === 1) {
  ok(`All 3 head portraits present with shared viewBox="${[...headViewBoxes][0]}"`);
} else if (headViewBoxes.size > 1) {
  fail(`Head portraits do not share a single viewBox: ${[...headViewBoxes].join(' | ')}`);
}

// 4. Audio files
const audioExts = ['mp3', 'wav', 'ogg', 'm4a'];
const hasAudio = (suffix) => audioExts.some((ext) => fs.existsSync(path.join(audioDir, `${dexId}-${suffix}.${ext}`)));
const hasCry = audioExts.some((ext) => fs.existsSync(path.join(audioDir, `${dexId}-cry.${ext}`)));
(hasAudio('feed') || hasCry) ? ok(`Feed audio exists for #${dexId}`) : fail(`Missing feed audio: ${dexId}-feed.*`);
(hasAudio('skill') || hasCry) ? ok(`Skill audio exists for #${dexId}`) : fail(`Missing skill audio: ${dexId}-skill.*`);

// 5. Code registrations
const codeChecks = [
  { file: 'src/components/companions/PokemonPets.tsx', pattern: new RegExp(`createStandardPokemonAnimationPack\\(${dexId}\\)`) },
  { file: 'src/plugins/skins/packs/PokemonSkins.tsx', pattern: new RegExp(`dexId:\\s*${dexId}\\b`) },
  { file: 'src/components/PokemonSkillAttackOverlay.tsx', pattern: new RegExp(`\\b${dexId}:\\s*(?:\\w+Canvas|EXPANDED_SKILL_CANVAS_MAP\\.|TIERED_SKILL_CANVAS_MAP\\.)`) },
  { file: 'src/utils/pokemonAudio.ts', pattern: new RegExp(`\\b${dexId}:\\s*\\{`) },
];
for (const check of codeChecks) {
  const full = path.join(root, check.file);
  if (!fs.existsSync(full)) {
    fail(`Missing source file: ${check.file}`);
    continue;
  }
  const txt = fs.readFileSync(full, 'utf8');
  check.pattern.test(txt) ? ok(`Registered in ${check.file}`) : fail(`Missing #${dexId} registration in ${check.file}`);
}

if (errors > 0) {
  console.error(`\nVerification failed with ${errors} error(s).`);
  process.exit(1);
}
console.log(`\nAll checks passed for Pokémon #${dexId}!`);
