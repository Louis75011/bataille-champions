#!/usr/bin/env node
/*
 * Vérificateur d'accessibilité des arènes (aucune dépendance, Node 18 ou plus).
 *
 * Charge les vraies données (js/jeu-1.js : héros et arènes) et la vraie physique (movePlayer de js/jeu-3.js),
 * puis cherche, pour chaque héros et chaque jeu de réglages, toutes les plateformes qu'on peut atteindre depuis le sol
 * en enchaînant des sauts (départ lancé ou à l'arrêt, une ou deux directions par saut, bloc POW non compté).
 * Sort avec le code 1 si une plateforme reste inaccessible : à relancer à chaque changement d'arène ou de héros.
 *
 *   node outils/verifier_acces.js                     tout vérifier (quelques dizaines de secondes, en parallèle)
 *   node outils/verifier_acces.js --level 1 --hero 0  un seul couple arène (0 à 8) et héros (0 à 11)
 *   node outils/verifier_acces.js --settings arcade   un seul jeu de réglages
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : undefined; };

// Réglages à tenir : le premier lancement (Arcade) et les préréglages du jeu (jeu-2.js)
const SETTINGS = {
    classique: { g: 1, jp: 1, ps: 1 },
    arcade: { g: 1.1, jp: 1, ps: 0.95 },
    detente: { g: 0.9, jp: 1.05, ps: 1 },
    reflexe: { g: 1.2, jp: 1.05, ps: 1.25 }
};

function grab(src, name) {
    const i = src.indexOf('function ' + name + '(');
    if (i < 0) throw new Error('fonction introuvable : ' + name);
    let depth = 0;
    for (let j = src.indexOf('{', i); j < src.length; j++) {
        if (src[j] === '{') depth++;
        else if (src[j] === '}' && --depth === 0) return src.slice(i, j + 1);
    }
    throw new Error('accolades déséquilibrées : ' + name);
}

const PRELUDE = `
const W = 960, H = 640, FLOOR_Y = 584;
let GRAVITY = 0.52;
var S = { playerSpeed: 1, jumpPower: 1, gravity: 1 };
let currentLevel = null;
let powBlock = { x: W / 2 - 26, y: 420, w: 52, h: 34, charges: 0, bumpTimer: 0 };
`;

const SEARCH = `
function surfaceOf(p, level) {
    const feet = p.y + p.h;
    if (feet >= FLOOR_Y - 0.01) return 'F';
    for (let i = 0; i < level.platforms.length; i++) {
        const pl = level.platforms[i];
        if (Math.abs(feet - pl.y) < 0.01 && p.x < pl.x + pl.w && p.x + p.w > pl.x) return i;
    }
    return null;
}
function surfTop(s, level) { return s === 'F' ? FLOOR_Y : level.platforms[s].y; }
function surfRange(s, level) {
    if (s === 'F') return [-16, W - 16];
    const o = level.platforms[s];
    return [o.x - 31, o.x + o.w - 1];
}
var CURH = null;
function mk(x, y, vx) { return { hero: CURH, x, y, w: 32, h: 42, vx, vy: 0, facing: 1, onGround: true }; }

function reach(heroIdx, levelIdx, cfg) {
    const level = LEVELS[levelIdx];
    S.playerSpeed = cfg.ps; S.jumpPower = cfg.jp; S.gravity = cfg.g;
    currentLevel = level;
    GRAVITY = 0.52 * cfg.g * (level.gravity || 1);
    CURH = HEROES[heroIdx];
    const maxV = CURH.speed * cfg.ps;
    const seen = new Set(['F']);
    const queue = ['F'];
    const t1s = [];
    for (let t = 0; t <= 60; t += 10) t1s.push(t);
    const dirs = [-1, 0, 1];
    while (queue.length) {
        const s = queue.shift();
        const top = surfTop(s, level);
        const [x0, x1] = surfRange(s, level);
        for (let x = x0; x <= x1; x += 16) {
            for (const vx0 of [-maxV, 0, maxV]) {
                for (const d1 of dirs) for (const d2 of dirs) {
                    for (const t1 of (d1 === d2 ? [0] : t1s)) {
                        const p = mk(x, top - 42, vx0);
                        const d0 = t1 > 0 ? d1 : d2;
                        movePlayer(p, d0 < 0, d0 > 0, true);
                        let landed = null;
                        for (let f = 1; f < 160; f++) {
                            const d = f < t1 ? d1 : d2;
                            movePlayer(p, d < 0, d > 0, false);
                            if (p.onGround) { landed = surfaceOf(p, level); break; }
                        }
                        if (landed !== null && !seen.has(landed)) { seen.add(landed); queue.push(landed); }
                    }
                }
            }
        }
        // Descente : marcher dans le vide depuis un bord
        for (const sx of [x0 - 1, x1 + 1]) for (const dd of [-1, 1]) {
            const p = mk(sx, top - 42, dd * maxV);
            for (let f = 0; f < 200; f++) {
                movePlayer(p, dd < 0, dd > 0, false);
                if (p.onGround) { const l = surfaceOf(p, level); if (l !== null && !seen.has(l)) { seen.add(l); queue.push(l); } break; }
            }
        }
    }
    return level.platforms.map((_, i) => i).filter((i) => !seen.has(i));
}
`;

function load() {
    const j1 = fs.readFileSync(path.join(ROOT, 'js', 'jeu-1.js'), 'utf8');
    const j3 = fs.readFileSync(path.join(ROOT, 'js', 'jeu-3.js'), 'utf8');
    const funcs = ['checkAABB', 'wrapEntity', 'movePlayer'].map((n) => grab(j3, n)).join('\n');
    const ctx = vm.createContext({ Math });
    vm.runInContext(PRELUDE + j1 + '\n' + funcs + '\n' + SEARCH, ctx);
    return ctx;
}

if (opt('child') !== undefined) {
    // Mode travailleur : un couple arène et héros, tous les réglages demandés, résultat en JSON sur la sortie
    const ctx = load();
    const li = Number(opt('level'));
    const hi = Number(opt('hero'));
    const names = opt('settings') ? [opt('settings')] : Object.keys(SETTINGS);
    const out = {};
    ctx.SETTINGS = SETTINGS;
    for (const n of names) out[n] = vm.runInContext(`reach(${hi}, ${li}, SETTINGS['${n}'])`, ctx);
    process.stdout.write(JSON.stringify(out));
    process.exit(0);
}

(async () => {
    const ctx = load();
    const levels = vm.runInContext('LEVELS.map((l) => l.id)', ctx);
    const heroes = vm.runInContext('HEROES.map((h) => h.id)', ctx);
    const jobs = [];
    levels.forEach((_, li) => heroes.forEach((_, hi) => {
        if (opt('level') !== undefined && Number(opt('level')) !== li) return;
        if (opt('hero') !== undefined && Number(opt('hero')) !== hi) return;
        jobs.push([li, hi]);
    }));
    const results = {};
    let next = 0;
    const workers = Math.max(1, Math.min(require('os').cpus().length, jobs.length));
    const runOne = ([li, hi]) => new Promise((resolve, reject) => {
        const a = [__filename, '--child', '1', '--level', String(li), '--hero', String(hi)];
        if (opt('settings')) a.push('--settings', opt('settings'));
        const p = spawn(process.execPath, a);
        let buf = '';
        p.stdout.on('data', (d) => { buf += d; });
        p.on('close', (code) => { if (code !== 0) return reject(new Error('échec du calcul ' + li + '/' + hi)); results[li + '|' + hi] = JSON.parse(buf); resolve(); });
    });
    await Promise.all(Array.from({ length: workers }, async () => {
        while (next < jobs.length) await runOne(jobs[next++]);
    }));
    let bad = 0;
    for (const [li, hi] of jobs) {
        const r = results[li + '|' + hi];
        for (const [setName, un] of Object.entries(r)) {
            if (un.length) {
                bad++;
                console.log(`INACCESSIBLE  ${levels[li]}  ${heroes[hi]}  réglage ${setName} : plateformes ${un.join(', ')}`);
            }
        }
    }
    console.log(bad ? `\n${bad} combinaison(s) à corriger.` : `Toutes les plateformes sont accessibles (${jobs.length} couples arène et héros).`);
    process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
