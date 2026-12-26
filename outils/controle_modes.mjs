#!/usr/bin/env node
/*
 * Controle de la version 5.0 de Bataille des Champions : marteau frenetique et cinq nouveaux modes en equipe
 * (Roi de la zone, Drapeau voyageur, Tenir la mallette, Centre hacker, Decapsuleur), dans un Chromium invisible et sans son.
 * Verifie : le marteau (ramassage, duree, coups, ecrasement, collision, etourdi, bot, en ligne, rendu), la regle d'etourdissement
 * (un saut etourdit, un second tue ; modes classiques inchanges), les regles de chaque mode, les menus (cartes, descriptions,
 * manettes), l'aide, le menu Pause, et des parties simulees bots contre bots (plusieurs graines, 1 contre 1 et 2 contre 2),
 * plus une partie a deux manettes simulees.
 * Usage : node outils/controle_modes.mjs [rapide] [dossier-des-captures]
 *   rapide : moins de parties simulees
 */
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const VERSION = JSON.parse(fs.readFileSync(new URL('../jeu.json', import.meta.url), 'utf8')).version;
const require = createRequire('/home/louisrouanet/outils/arx-playwright/package.json');
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const quick = args.includes('rapide');
const outArg = args.find((a) => a !== 'rapide');
const outDir = outArg ? path.resolve(outArg) : '';
if (outDir) fs.mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const base = 'http://localhost:' + server.address().port + '/';

const exe = fs.readdirSync('/home/louisrouanet/.cache/ms-playwright').filter((d) => d.startsWith('chromium_headless_shell'))[0];
const browser = await chromium.launch({
  executablePath: '/home/louisrouanet/.cache/ms-playwright/' + exe + '/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--mute-audio']
});

const errors = [];
let failed = 0;
const check = (ok, msg) => { console.log((ok ? '  ok     ' : '  ECHEC  ') + msg); if (!ok) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NEW_MODES = ['roi', 'voyageur', 'mallette', 'hacker', 'decap'];
const ALL_MODES = ['zone', 'flag', ...NEW_MODES];
// Names of the new modes (for the records lines)
const TEAM_NAMES_FR = { roi: 'Roi de la zone', voyageur: 'Drapeau voyageur', mallette: 'Tenir la mallette', hacker: 'Centre hacker', decap: 'Décapsuleur' };

const PAD_MOCK = () => {
  const blank = (i) => ({ id: 'Mock pad ' + i, index: i, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  window.__pads = [blank(0), blank(1)];
  window.__padCount = 2;
  navigator.getGamepads = () => {
    const out = [null, null, null, null];
    for (let i = 0; i < window.__padCount; i++) out[i] = window.__pads[i];
    return out;
  };
  window.__press = (pad, btn, down) => { window.__pads[pad].buttons[btn] = { pressed: !!down, value: down ? 1 : 0 }; };
};

async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/fonts\.g|ERR_(NAME|INTERNET|CONNECTION|ADDRESS|TUNNEL|PROXY)|unpkg/.test(t)) return;
    errors.push('console: ' + t);
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com|unpkg\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.addInitScript(() => {
    try {
      // The on-screen bubbles are already seen: they would freeze the matches
      const seen = { main: 1, duel: 1, zone: 1, drapeau: 1 };
      ['roi', 'voyageur', 'mallette', 'hacker', 'decap'].forEach((k) => { seen[k] = 1; });
      localStorage.setItem('salle_guide_bataille-champions', JSON.stringify(seen));
    } catch (e) { /* none */ }
  });
  if (opts.pads) await page.addInitScript(PAD_MOCK);
  await page.goto(base + '?intro=0');
  await page.waitForFunction(() => typeof startMatch === 'function' && document.readyState === 'complete');
  return { ctx, page };
}

/* ------------------------------------------------------------------ */
console.log('Version, titre et ecran de choix des modes');
{
  const { ctx, page } = await open();
  check((await page.evaluate(() => document.getElementById('version').textContent)).includes(VERSION), 'version affichee ' + VERSION);
  const srcs = await page.evaluate(() => Array.from(document.scripts).map((s) => s.getAttribute('src')).filter((s) => s && s.startsWith('js/')));
  check(srcs.length >= 10 && srcs.every((s) => s.includes('?v=' + VERSION)), 'tous les scripts portent ?v=' + VERSION);
  check(await page.evaluate(() => document.querySelector('link[href*="tailwind"]').getAttribute('href').includes('v=')), 'la feuille de style porte ?v=' + VERSION);
  const title = await page.evaluate(() => Array.from(document.querySelectorAll('#team-entry button')).map((b) => b.dataset.teamMode + ':' + b.querySelector('span').childNodes[0].textContent));
  check(title.length === 8 && title[0].startsWith('zone') && title[1].startsWith('flag'), 'le titre propose 8 boutons de mode, les classiques d\'abord (' + title.join(', ') + ')');
  await page.evaluate(() => openTeamSetup('hacker'));
  const ui = await page.evaluate(() => ({
    cards: Array.from(document.querySelectorAll('#eq-modes .eq-mode')).map((c) => c.dataset.k + '|' + c.querySelector('b').textContent + '|' + c.querySelector('small').textContent.length),
    groups: Array.from(document.querySelectorAll('#eq-modes .eq-group')).map((g) => g.textContent),
    on: document.querySelector('#eq-modes .eq-mode.on').dataset.k,
    desc: document.getElementById('eq-mode-desc').textContent,
    controls: document.getElementById('eq-controls').textContent,
    noTiret: !/[–—]/.test(document.getElementById('teams-screen').textContent + document.getElementById('team-entry').textContent)
  }));
  check(ui.cards.length === 8 && ui.cards.every((c) => Number(c.split('|')[2]) > 10), '8 cartes de mode avec nom et courte description');
  check(ui.groups.length === 2 && /classiques/.test(ui.groups[0]) && /Nouveaux/.test(ui.groups[1]), 'deux groupes : classiques, puis nouveaux modes');
  check(ui.on === 'mode-hacker' && /télécommande/i.test(ui.desc) && /étourdir/.test(ui.controls), 'la carte choisie est marquee, sa description et la regle d\'etourdissement s\'affichent');
  check(ui.noTiret, 'aucun tiret long dans les textes des ecrans de modes');
  // Every description and short line is free of long dashes; the rules are given in full
  const dash = await page.evaluate(() => Object.values(TEAM_MODES).some((m) => /[–—]/.test(m.name + m.short + m.desc)));
  check(!dash, 'aucun tiret long dans les descriptions de modes');
  // The classic mode shows the classic rule
  await page.evaluate(() => { teamSetup.mode = 'zone'; renderTeamSetup(); });
  check(await page.evaluate(() => /K\.O\./.test(document.getElementById('eq-controls').textContent) && !/second saut/.test(document.getElementById('eq-controls').textContent)), 'mode classique : la regle d\'origine est annoncee');
  // Choosing with a click keeps the choice
  await page.evaluate(() => document.querySelector('[data-k="mode-decap"]').click());
  check(await page.evaluate(() => teamSetup.mode === 'decap' && JSON.parse(localStorage.getItem(TEAM_KEY)).mode === 'decap'), 'choisir une carte memorise le mode');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Marteau frenetique : ramassage, duree, coups, ecrasement');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const out = {};
    selectedMode = '2p'; startMatch(); enemies = []; coins = []; stars = []; hammers = [];
    // From a top pipe, hops like the star
    spawnHammer();
    const h = hammers[0];
    out.fromPipe = (h.x < 100 || h.x > 830) && h.y < 130;
    let hops = 0; let lastVy = h.vy; const xs = new Set();
    for (let n = 0; n < 600; n++) {
      updateCoinsAndParticles();
      if (lastVy > 0 && h.vy < 0) hops++;
      lastVy = h.vy; xs.add(Math.round(h.x / 100));
      if (!hammers.length) break;
    }
    out.hops = hops; out.span = xs.size;
    // pick it up
    hammers = []; spawnHammer();
    const p = players[0]; p.x = hammers[0].x; p.y = hammers[0].y;
    updateCoinsAndParticles();
    out.picked = p.hammerTimer; out.left = hammers.length;
    // A fading hammer nobody takes
    hammers = []; spawnHammer(); hammers[0].life = 2;
    updateCoinsAndParticles(); updateCoinsAndParticles(); updateCoinsAndParticles();
    out.faded = hammers.length === 0;
    return out;
  });
  check(r.fromPipe, 'le marteau sort d\'un tuyau du haut');
  check(r.hops >= 3 && r.span >= 3, `il se balade en rebondissant (${r.hops} rebonds, ${r.span} zones)`);
  check(r.picked === 420 && r.left === 0, 'le toucher donne 420 images de marteau (7 s)');
  check(r.faded, 'un marteau que personne ne prend disparait');

  const blows = await page.evaluate(() => {
    const out = {};
    selectedMode = '2p'; startMatch(); enemies = []; coins = []; stars = []; hammers = [];
    players.forEach((p) => { p.hearts = 99; p.invulnTimer = 1e9; });
    const p = players[0]; const q = players[1];
    p.x = 300; p.y = FLOOR_Y - 42; p.facing = 1; q.x = 800; q.y = FLOOR_Y - 42; p.vx = 0; p.vy = 0;
    p.hammerTimer = HAMMER_FRAMES;
    let thuds = 0; const orig = audio.hammer; audio.hammer = function () { thuds++; return orig.call(audio); };
    const mk = (x, state) => ({ type: 'carapace', x, y: FLOOR_Y - 32, w: 34, h: 32, vx: 0, vy: 0, dir: 1, onGround: true, state, stunTimer: 999, hp: 1, angry: false, kickedBy: null, animTimer: 0 });
    const frames = [];
    // a monster in front and one behind
    enemies = [mk(p.x + p.w + 6, 'walk'), mk(p.x - 90, 'walk')];
    let crushedAt = -1;
    for (let n = 0; n < 40; n++) {
      p.x = 300; p.vx = 0;
      updatePlayers(); updateHammerBlows(); updateEnemies(); updateCoinsAndParticles();
      if (crushedAt < 0 && enemies.length === 1) crushedAt = n;
    }
    out.crushedAt = crushedAt; out.remaining = enemies.length; out.remainingX = enemies[0] && Math.round(enemies[0].x);
    out.coins = coins.length; out.score = p.score;
    // the whole duration
    p.hammerTimer = HAMMER_FRAMES; thuds = 0; enemies = []; p.x = 300;
    let n = 0;
    for (; p.hammerTimer > 0 && n < 2000; n++) { p.x = 300; p.vx = 0; updatePlayers(); updateHammerBlows(); }
    out.duration = n; out.thuds = thuds;
    audio.hammer = orig;
    // only after the hammer is gone: a monster in front is no longer crushed
    enemies = [mk(p.x + p.w + 6, 'stunned')]; coins = [];
    updatePlayers(); updateHammerBlows();
    out.noHammerNoCrush = enemies.length;
    return out;
  });
  check(blows.crushedAt >= 0 && blows.crushedAt < 26 && blows.remaining === 1 && blows.remainingX < 250, `le monstre devant est ecrase en un coup (image ${blows.crushedAt}), celui de derriere reste`);
  check(blows.coins === 1 && blows.score === 0, 'l\'ecrasement fait sortir une piece par un tuyau, sans point direct');
  check(blows.duration === 420, `la duree est de 420 images (${blows.duration})`);
  check(blows.thuds >= 16 && blows.thuds <= 18, `un coup toutes les 24 images : ${blows.thuds} coups en 7 s`);
  check(blows.noHammerNoCrush === 1, 'sans marteau, un monstre touche n\'est pas ecrase');

  // collision option: the blow shoves an opponent only with the option on; no damage
  const shove = await page.evaluate(() => {
    const res = {};
    for (const v of [1, 0]) {
      S.collision = v;
      selectedMode = '2p'; startMatch(); enemies = []; coins = [];
      const p = players[0]; const q = players[1];
      p.x = 300; p.y = FLOOR_Y - 42; p.facing = 1; p.hammerTimer = HAMMER_FRAMES; q.x = 350; q.y = FLOOR_Y - 42; q.vx = 0; q.vy = 0;
      q.hearts = 3; q.invulnTimer = 0;
      // advance to the strike
      for (let n = 0; n < 12; n++) { p.x = 300; updateHammerBlows(); }
      res[v] = { vx: q.vx, hearts: q.hearts };
    }
    S.collision = 1;
    return res;
  });
  check(shove[1].vx >= 5 && shove[1].hearts === 3, 'collision oui : le coup repousse l\'adversaire sans lui faire de mal');
  check(shove[0].vx === 0 && shove[0].hearts === 3, 'collision non : le coup ne touche pas l\'adversaire');
  // The monsters are crushed with or without the collision option
  const both = await page.evaluate(() => {
    const res = {};
    for (const v of [1, 0]) {
      S.collision = v;
      selectedMode = '2p'; startMatch(); enemies = []; coins = [];
      players.forEach((p) => { p.invulnTimer = 1e9; });
      const p = players[0]; p.x = 300; p.y = FLOOR_Y - 42; p.facing = 1; p.hammerTimer = HAMMER_FRAMES;
      enemies = [{ type: 'sphere', x: 340, y: FLOOR_Y - 32, w: 34, h: 32, vx: 0, vy: 0, dir: 1, onGround: true, state: 'walk', stunTimer: 0, hp: 1, angry: false, kickedBy: null, animTimer: 0 }];
      for (let n = 0; n < 30; n++) { p.x = 300; updatePlayers(); updateHammerBlows(); updateEnemies(); }
      res[v] = enemies.length;
    }
    S.collision = 1;
    return res;
  });
  check(both[1] === 0 && both[0] === 0, 'le marteau ecrase les monstres, collision activee ou non');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Marteau frenetique : bot, rarete, reseau, rendu');
{
  const { ctx, page } = await open();
  const bot = await page.evaluate(() => {
    const out = {};
    S = sanitizeSettings(PRESETS.arcade); S.aiLevel = 3; S.hammerRate = 0;
    selectedMode = 'ai'; startMatch();
    const ai = players[1];
    ai.hearts = 99; players[0].hearts = 99; players[0].invulnTimer = 1e9;
    players[0].x = 60; players[0].y = 100;
    enemies = []; coins = []; hammers = [];
    ai.x = 200; ai.y = FLOOR_Y - 42;
    spawnHammer(); hammers[0].x = 520; hammers[0].y = FLOOR_Y - 40; hammers[0].vx = 0; hammers[0].vy = 0; hammers[0].life = 99999;
    let got = -1; let crushed = 0;
    const o = spawnCoinFromPipe; window.spawnCoinFromPipe = function (v) { return o(v); };
    for (let n = 0; n < 900 && gameState === 'playing'; n++) {
      stepSim();
      if (got < 0 && ai.hammerTimer > 0) { got = n; spawnEnemy(1); spawnEnemy(-1); }
      if (hammers.length) { hammers[0].vx = 0; }
    }
    window.spawnCoinFromPipe = o;
    out.got = got; out.coins = coins.length; out.enemiesLeft = enemies.length;
    return out;
  });
  check(bot.got >= 0 && bot.got < 700, `le bot Difficile va chercher le marteau (ramasse a l'image ${bot.got})`);

  const crushBot = await page.evaluate(() => {
    S = sanitizeSettings(PRESETS.arcade); S.aiLevel = 2; S.hammerRate = 0; S.spawnRate = 1;
    let crushedTotal = 0; let armedFrames = 0;
    const o = updateHammerBlows;
    for (let g = 0; g < 4; g++) {
      selectedMode = 'ai'; startMatch();
      const ai = players[1];
      ai.hearts = 99; players[0].hearts = 99; players[0].invulnTimer = 1e9; players[0].x = 30; players[0].y = 80;
      ai.hammerTimer = HAMMER_FRAMES; ai.swingHit = [];
      const before = enemies.length;
      let n0 = 0;
      for (let n = 0; n < 420; n++) {
        const had = enemies.length;
        stepSim();
        if (ai.hammerTimer > 0) armedFrames++;
      }
      // coins made by crushes show the bot used the hammer on monsters (kicks need a stunned monster, rarer for it)
      crushedTotal += (ai.flips || 0);
    }
    return { crushedTotal, armedFrames };
  });
  check(crushBot.crushedTotal >= 1, `le bot armee s'en sert sur les monstres (${crushBot.crushedTotal} monstres ecrases en 4 x 7 s)`);

  const rare = await page.evaluate(() => {
    let spawns = 0; const orig = window.spawnHammer; window.spawnHammer = function () { spawns++; return orig(); };
    S = sanitizeSettings(PRESETS.arcade); S.starRate = 0;
    let frames = 0;
    for (let m = 0; m < 12; m++) {
      selectedMode = 'ai'; startMatch(); players.forEach((p) => { p.hearts = 999; p.invulnTimer = 0; });
      players[0].isAI = true;
      for (let n = 0; n < 7200 && gameState === 'playing'; n++) { stepSim(); frames++; }
      gameState = 'menu';
    }
    window.spawnHammer = orig;
    return { spawns, minutes: Math.round(frames / 3600) };
  });
  const perMin = rare.spawns / rare.minutes;
  check(rare.spawns > 0 && perMin > 0.3 && perMin < 3, `apparition rare : ${rare.spawns} marteaux en ${rare.minutes} minutes de jeu (${perMin.toFixed(1)} par minute)`);
  const off = await page.evaluate(() => {
    S.hammerRate = 0; let spawns = 0; const orig = window.spawnHammer; window.spawnHammer = function () { spawns++; return orig(); };
    selectedMode = 'ai'; startMatch(); players.forEach((p) => { p.hearts = 999; });
    for (let n = 0; n < 9000; n++) stepSim();
    window.spawnHammer = orig; S.hammerRate = 1; gameState = 'menu';
    return spawns;
  });
  check(off === 0, 'le curseur « Marteau frénétique » sur « Jamais » le supprime');
  check(await page.evaluate(() => { const d = SETTING_DEFS.find((x) => x.key === 'hammerRate'); return d && fmtSetting(d, 0) === 'Jamais' && fmtSetting(d, 1) === 'Rare' && sanitizeSettings({ hammerRate: 9 }).hammerRate === 3 && DEFAULT_SETTINGS.hammerRate === 1; }), 'le curseur existe, se formate et se borne');
  await page.evaluate(() => returnToSetup());
  check(await page.evaluate(() => !!Array.from(document.querySelectorAll('#settings-list label, #settings-list span, #settings-list div')).find((e) => /Marteau frénétique/.test(e.textContent))), 'le curseur apparait dans les reglages avances');

  // Online: encoded and decoded state
  const net = await page.evaluate(() => {
    selectedMode = '2p'; startMatch(); enemies = []; coins = []; stars = []; hammers = [];
    spawnHammer(); players[1].hammerTimer = 205;
    const sent = [];
    net.conn = { open: true, send: (m) => sent.push(JSON.parse(JSON.stringify(m))), dataChannel: null };
    sendSnapshot(); net.conn = null;
    const m = sent[0];
    hammers = []; players[1].hammerTimer = 0;
    applySnapshot(m);
    return { hm: hammers.length, timer: players[1].hammerTimer, life: hammers[0] && hammers[0].life > 0, ok: Array.isArray(m.hm) && m.p[1].length >= 13, thud: (() => { let c = 0; const o = audio.hammer; audio.hammer = () => { c++; }; applySnapshot({ p: m.p, ev: [{ s: 'hammer' }] }); audio.hammer = o; return c; })() };
  });
  check(net.hm === 1 && net.timer === 205 && net.life && net.ok, 'duel en ligne : le marteau au sol et celui du heros sont transmis a l\'invite');
  check(net.thud === 1, 'duel en ligne : le bruit du coup est rejoue chez l\'invite');

  // Rendering: every gfx level and every view, with hammers on the ground and in hands, in a duel and in each team mode
  const res = await page.evaluate(() => {
    const errs = [];
    const draw = (label) => {
      for (const gfx of [0, 1, 2]) {
        DISP.gfx = gfx;
        for (const v of VIEWS) { DISP.view = v.id; try { renderFrame(); } catch (e) { errs.push(`${label} ${gfx}/${v.id}: ${e.message}`); } }
      }
    };
    selectedMode = '2p'; startMatch(); enemies = []; coins = []; hammers = [];
    spawnHammer(); hammers[0].x = 450; hammers[0].y = 380;
    players[0].hammerTimer = 300; players[0].x = 200; players[0].y = 420;
    players[1].hammerTimer = 90; players[1].x = 700; players[1].y = 420; players[1].starTimer = 200;
    draw('duel');
    for (let ph = 0; ph < 24; ph++) { players[0].hammerTimer = 420 - ph; try { renderFrame(); } catch (e) { errs.push('phase ' + ph + ': ' + e.message); } }
    for (const id of ['zone', 'flag', 'roi', 'voyageur', 'mallette', 'hacker', 'decap']) {
      teamSetup.mode = id; teamSetup.format = 2; teamSetup.slots.forEach((s) => { s.who = 'ai'; }); teamSetup.slots[0].who = 'j1';
      startTeamMatch();
      spawnHammer(); hammers[0].x = 450; hammers[0].y = 380;
      players[0].hammerTimer = 250;
      if (teamMatch.kind === 'cap') { spawnKing(); spawnCoinFromPipe(5); spawnCoinFromPipe(1); }
      if (teamMatch.item) { teamMatch.item.state = 'carried'; teamMatch.item.carrier = players[1]; teamMatch.hack = 100; teamMatch.hackBy = 1; }
      players[2].dazeTimer = 50;
      draw(id);
      returnToSetup();
    }
    DISP.gfx = 1; DISP.view = 'full';
    return errs;
  });
  check(res.length === 0, 'aucune exception de rendu (marteau, objets, console, monstre-capsule, tous rendus et toutes vues) ' + res.slice(0, 3).join(' | '));
  if (outDir) {
    await page.evaluate(() => {
      selectedMode = '2p'; startMatch(); enemies = []; coins = []; hammers = []; players.forEach((p) => { p.invulnTimer = 1e9; });
      players[0].hammerTimer = 400; players[0].x = 300; players[0].y = FLOOR_Y - 42; players[0].facing = 1;
      enemies = [{ type: 'carapace', x: 350, y: FLOOR_Y - 32, w: 34, h: 32, vx: 0, vy: 0, dir: 1, onGround: true, state: 'walk', stunTimer: 0, hp: 1, angry: false, kickedBy: null, animTimer: 0 }];
      spawnHammer(); hammers[0].x = 650; hammers[0].y = 500; hammers[0].vx = 0;
      DISP.gfx = 1; DISP.view = 'full';
      for (let n = 0; n < 12; n++) { players[0].x = 300; updatePlayers(); updateHammerBlows(); }
      gameState = 'menu'; renderFrame();
    });
    await (await page.$('#gameCanvas')).screenshot({ path: path.join(outDir, 'marteau.png') });
  }
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Regle d\'etourdissement : un saut etourdit, un second tue (modes classiques inchanges)');
{
  const { ctx, page } = await open();
  const r = await page.evaluate((modes) => {
    const out = {};
    const stomp = (a, b) => { a.x = b.x; a.y = b.y - 30; a.vy = 6; a.prevBottom = b.y - 6; a.dazeTimer = 0; teamContacts(); };
    for (const id of modes) {
      teamSetup.mode = id; teamSetup.format = 1; teamSetup.level = 0; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'ai';
      startTeamMatch();
      const a = players[0]; const b = players[1];
      players.forEach((p) => { p.invulnTimer = 0; p.out = 0; });
      b.x = 400; b.y = FLOOR_Y - 42; b.vy = 0; b.dazeTimer = 0; a.vx = 0;
      stomp(a, b);
      const first = { daze: b.dazeTimer, out: b.out };
      const bounced = a.vy < -5;
      // second stomp on the stunned one
      b.x = 400; b.y = FLOOR_Y - 42; b.vy = 0;
      stomp(a, b);
      const second = { daze: b.dazeTimer, out: b.out };
      // touching a stunned fighter from the side
      b.out = 0; b.dazeTimer = 60; b.invulnTimer = 0; b.x = 400; b.y = FLOOR_Y - 42; a.x = 410; a.y = FLOOR_Y - 42; a.vy = 0; a.prevBottom = FLOOR_Y; a.invulnTimer = 0; a.dazeTimer = 0;
      teamContacts();
      const touch = { out: b.out };
      // a kicked monster of the other team
      b.out = 0; b.dazeTimer = 0; b.invulnTimer = 0;
      teamDamage(b, a);
      const kicked = { daze: b.dazeTimer, out: b.out };
      // a walking monster only stuns
      b.out = 0; b.dazeTimer = 0; b.invulnTimer = 0;
      teamDamage(b, null);
      const walker = { daze: b.dazeTimer, out: b.out };
      out[id] = { first, second, bounced, touch, kicked, walker };
      returnToSetup();
    }
    return out;
  }, ALL_MODES);
  for (const id of NEW_MODES) {
    const m = r[id];
    check(m.first.daze === 110 && m.first.out === 0 && m.bounced, `${id} : un saut sur la tete etourdit (110 images) sans tuer`);
    check(m.second.out > 0, `${id} : un second saut sur l'etourdi le met K.O.`);
    check(m.touch.out === 0, `${id} : toucher un etourdi sans lui sauter dessus ne le tue pas`);
    check(m.kicked.daze > 0 && m.kicked.out === 0 && m.walker.daze > 0 && m.walker.out === 0, `${id} : un monstre lance etourdit d'abord, un monstre qui marche etourdit`);
  }
  for (const id of ['zone', 'flag']) {
    const m = r[id];
    check(m.first.out > 0 && m.first.daze === 0, `${id} (classique) : un saut sur la tete met K.O. d'emblee`);
    check(m.touch.out > 0, `${id} (classique) : toucher un etourdi le met K.O.`);
    check(m.kicked.out > 0 && m.walker.daze === 65 && m.walker.out === 0, `${id} (classique) : monstre lance = K.O., monstre qui marche = etourdi 65 images`);
  }
  // A stunned fighter is helpless and a stunned bot does nothing
  const frozen = await page.evaluate(() => {
    teamSetup.mode = 'roi'; teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'ai'; startTeamMatch();
    const b = players[1]; b.dazeTimer = 80; const c = teamInput(b);
    keys.KeyD = true; const a = players[0]; a.dazeTimer = 50; const d = teamInput(a); keys.KeyD = false;
    returnToSetup();
    return { bot: c, human: d };
  });
  check(!frozen.bot.left && !frozen.bot.right && !frozen.bot.jump && !frozen.human.right, 'un etourdi (bot ou humain) ne peut plus bouger');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Roi de la zone');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const out = {};
    teamSetup.mode = 'roi'; teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'ai'; startTeamMatch();
    const tm = teamMatch; const a = players[0]; const b = players[1];
    out.def = { target: TEAM_MODES.roi.target, zoneFrames: tm.zoneFrames, stun: tm.stun, hammer: tm.hammer };
    const z = tm.zone;
    // alone in the zone: 1 point per second
    a.x = z.x - a.w / 2; a.y = z.y - a.h; a.vy = 0; a.onGround = true; b.x = 20; b.y = FLOOR_Y - 42;
    for (let n = 0; n < 185; n++) teamStep();
    out.alone = tm.score[0];
    // both inside: nothing
    b.x = z.x - b.w / 2 + 10; b.y = z.y - b.h; b.onGround = true; b.out = 0; b.dazeTimer = 0;
    const s0 = tm.score.slice();
    for (let n = 0; n < 130; n++) teamStep();
    out.contested = [tm.score[0] - s0[0], tm.score[1] - s0[1]];
    // zone moves after 20 s
    b.x = 20; b.y = FLOOR_Y - 42;
    const first = tm.zone;
    let moved = -1;
    tm.zoneTimer = tm.zoneFrames;
    for (let n = 0; n < tm.zoneFrames + 5; n++) { teamStep(); if (moved < 0 && tm.zone !== first) moved = n; }
    out.moved = moved; out.zoneOtherSide = (tm.zone.x - W / 2) * (first.x - W / 2) <= 0;
    return out;
  });
  check(r.def.target === 45 && r.def.zoneFrames === 1200 && r.def.stun && r.def.hammer, 'Roi de la zone : 45 points, zone changeant toutes les 20 s, etourdissement, marteau');
  check(r.alone === 3, `seul dans la zone : 1 point par seconde (${r.alone} en 3 s)`);
  check(r.contested[0] === 0 && r.contested[1] === 0, 'a deux equipes dans la zone : personne ne marque');
  check(r.moved >= 1195 && r.moved <= 1205 && r.zoneOtherSide, `la zone change de place apres 20 s (image ${r.moved}), de l'autre cote`);
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Drapeau voyageur');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const out = {};
    teamSetup.mode = 'voyageur'; teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'ai'; startTeamMatch();
    const tm = teamMatch; const a = players[0]; const b = players[1];
    players.forEach((p) => { p.invulnTimer = 0; p.x = 10; p.y = 100; p.vy = 0; });
    const it = tm.item;
    out.start = { state: it.state, centre: Math.abs(it.x - tm.zone.x) < 1, kind: tm.kind };
    // taken by team 0
    a.x = it.x - a.w / 2; a.y = it.y - a.h;
    teamStep();
    out.taken = { state: it.state, carrier: it.carrier === a };
    // an opponent who is dazed cannot take it, a stomp on the carrier makes him drop it
    b.x = a.x; b.y = a.y - 30; b.vy = 6; b.prevBottom = a.y - 6; b.dazeTimer = 0;
    teamContacts();
    out.afterStomp = { state: it.state, daze: a.dazeTimer > 0, locked: it.lock === a };
    // the stunned one cannot pick it up at once
    a.x = it.x - a.w / 2 + 2; a.y = it.y - a.h; b.x = 10; b.y = 100; teamStep();
    out.noRetake = it.state;
    // after the stun and the lock, team 0 takes it again and brings it home
    a.dazeTimer = 0; it.lockTimer = 0; it.lock = null; a.invulnTimer = 0; a.x = it.x - a.w / 2; a.y = it.y - a.h; teamStep();
    const oldSpot = it.spot;
    const base = tm.bases[0];
    a.x = base.x - a.w / 2; a.y = base.y - a.h;
    // the carried flag does not count at the opponent base
    const opp = tm.bases[1]; a.x = opp.x - a.w / 2; a.y = opp.y - a.h; teamStep(); out.atOpponentBase = tm.score[0];
    a.x = base.x - a.w / 2; a.y = base.y - a.h; teamStep();
    out.scored = { score: tm.score[0], state: it.state, moved: it.spot !== oldSpot };
    // untouched: it changes place after 25 s
    a.x = 10; a.y = 100;
    const spot1 = it.spot; let at = -1;
    for (let n = 0; n < 1600; n++) { teamStep(); if (at < 0 && it.spot !== spot1) at = n; }
    out.relocated = at;
    // dropped on the ground: 10 s
    a.x = it.x - a.w / 2; a.y = it.y - a.h; teamStep();
    dropCarry(a);
    const spot2 = it.spot; out.droppedState = it.state; let at2 = -1;
    a.x = 10; a.y = 100;
    for (let n = 0; n < 700; n++) { teamStep(); if (at2 < 0 && it.spot !== spot2) at2 = n; }
    out.droppedRelocated = at2;
    return out;
  });
  check(r.start.state === 'free' && r.start.centre && r.start.kind === 'neutral', 'un seul drapeau, libre au centre au depart');
  check(r.taken.state === 'carried' && r.taken.carrier, 'toucher le drapeau le fait porter');
  check(r.afterStomp.state === 'dropped' && r.afterStomp.daze && r.afterStomp.locked, 'un saut sur le porteur l\'etourdit : il lache le drapeau');
  check(r.noRetake === 'dropped', 'le porteur etourdi ne peut pas le reprendre aussitot');
  check(r.atOpponentBase === 0, 'la base adverse ne rapporte rien');
  check(r.scored.score === 1 && r.scored.state === 'free' && r.scored.moved, 'rapporte a sa base : 1 point, le drapeau reapparait ailleurs');
  check(r.relocated >= 1495 && r.relocated <= 1505, `non pris, il change de place au bout de 25 s (image ${r.relocated})`);
  check(r.droppedState === 'dropped' && r.droppedRelocated >= 595 && r.droppedRelocated <= 605, `a terre, il change de place au bout de 10 s (image ${r.droppedRelocated})`);
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Tenir la mallette');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const out = {};
    teamSetup.mode = 'mallette'; teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'ai'; startTeamMatch();
    const tm = teamMatch; const a = players[0]; const b = players[1];
    players.forEach((p) => { p.invulnTimer = 0; p.x = 10; p.y = 100; p.vy = 0; });
    const it = tm.item;
    a.x = it.x - a.w / 2; a.y = it.y - a.h; a.onGround = true;
    teamStep();
    out.carried = it.state === 'carried';
    for (let n = 0; n < 300; n++) { a.x = it.x - a.w / 2; teamStep(); }
    out.points = tm.score[0];
    // the opponent stuns the carrier: he drops it
    b.x = a.x; b.y = a.y - 30; b.vy = 6; b.prevBottom = a.y - 6;
    teamContacts();
    out.dropped = it.state; out.locked = it.lock === a;
    const s = tm.score[0];
    for (let n = 0; n < 120; n++) { tm.item.state === 'dropped' && a.dazeTimer > 0 ? 0 : 0; teamStep(); }
    out.noPointsOnGround = tm.score[0] - s;
    // the opponent takes it and scores
    b.invulnTimer = 0; b.dazeTimer = 0; b.x = it.x - b.w / 2; b.y = it.y - b.h; teamStep();
    out.takenByOpponent = it.state === 'carried' && it.carrier === b;
    const s1 = tm.score[1];
    for (let n = 0; n < 180; n++) { b.x = it.x - b.w / 2; teamStep(); }
    out.opponentPoints = tm.score[1] - s1;
    // untouched on the ground 15 s: new place
    dropCarry(b); const spot = it.spot; let at = -1; b.x = 10; b.y = 100; a.x = 10; a.y = 100; it.lock = null;
    for (let n = 0; n < 1000; n++) { a.x = 10; a.y = 100; b.x = 10; b.y = 100; teamStep(); if (at < 0 && it.spot !== spot) at = n; }
    out.relocateAt = at;
    // a free case relocates after 15 s
    out.def = { target: TEAM_MODES.mallette.target, frames: tm.itemFrames };
    return out;
  });
  check(r.carried, 'toucher la mallette la fait porter');
  check(r.points === 5, `le porteur rapporte 1 point par seconde (${r.points} en 5 s)`);
  check(r.dropped === 'dropped' && r.locked, 'un saut sur la tete du porteur l\'etourdit : il lache la mallette');
  check(r.noPointsOnGround === 0, 'une mallette a terre ne rapporte rien');
  check(r.takenByOpponent && r.opponentPoints === 3, `l\'adversaire la ramasse et marque (${r.opponentPoints} en 3 s)`);
  check(r.relocateAt >= 595 && r.relocateAt <= 605, `a terre sans porteur, elle change de place apres 10 s (image ${r.relocateAt})`);
  check(r.def.target === 50 && r.def.frames === 900, 'cible 50 points, mallette libre : 15 s avant de changer de place');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Centre hacker');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const out = {};
    teamSetup.mode = 'hacker'; teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'ai'; startTeamMatch();
    const tm = teamMatch; const a = players[0]; const b = players[1];
    players.forEach((p) => { p.invulnTimer = 0; p.x = 10; p.y = 100; p.vy = 0; });
    const it = tm.item; const con = tm.console;
    out.setup = { console: !!con, centre: con && Math.abs(con.x - tm.zone.x) < 1, far: Math.abs(it.x - con.x) >= 300 || it.spot.surface !== con.spot.surface };
    // without the remote, standing on the console does nothing
    a.x = con.x - a.w / 2; a.y = con.y - a.h; a.onGround = true;
    for (let n = 0; n < 60; n++) teamStep();
    out.noRemote = tm.hack;
    // take the remote, go to the console
    a.x = it.x - a.w / 2; a.y = it.y - a.h; teamStep();
    out.carried = it.state === 'carried';
    a.x = con.x - a.w / 2; a.y = con.y - a.h;
    for (let n = 0; n < 120; n++) teamStep();
    out.half = tm.hack;
    // leaving the console lowers the gauge
    a.x = con.x + 400 > W ? con.x - 400 : con.x + 400; a.y = FLOOR_Y - 42;
    for (let n = 0; n < 30; n++) teamStep();
    out.afterLeaving = tm.hack;
    // back, then a stomp stuns the hacker: remote dropped, gauge reset
    a.x = con.x - a.w / 2; a.y = con.y - a.h;
    for (let n = 0; n < 40; n++) teamStep();
    const before = tm.hack;
    b.x = a.x; b.y = a.y - 30; b.vy = 6; b.prevBottom = a.y - 6;
    teamContacts();
    out.stunned = { dropped: it.state === 'dropped', gauge: tm.hack, before };
    // a full hack: 4 s
    a.dazeTimer = 0; a.invulnTimer = 0; it.lock = null; it.lockTimer = 0; b.x = 10; b.y = 100; b.vy = 0;
    a.x = it.x - a.w / 2; a.y = it.y - a.h; teamStep();
    const oldConsole = con.spot; const oldItemSpot = it.spot;
    const oldCon = tm.console;
    a.x = oldCon.x - a.w / 2; a.y = oldCon.y - a.h;
    let done = -1; const sc = tm.score[0];
    for (let n = 0; n < 400; n++) { a.x = oldCon.x - a.w / 2; a.y = oldCon.y - a.h; teamStep(); if (done < 0 && tm.score[0] > sc) { done = n; break; } }
    out.hackDone = done; out.score = tm.score[0];
    out.moved = { console: tm.console.spot !== oldConsole, item: it.spot !== oldItemSpot, itemFree: it.state === 'free', gauge: tm.hack };
    out.newFar = Math.abs(it.x - tm.console.x) >= 300 || it.spot.surface !== tm.console.spot.surface;
    out.def = { target: TEAM_MODES.hacker.target };
    return out;
  });
  check(r.setup.console && r.setup.centre && r.setup.far, 'console au centre, telecommande loin de la console au depart');
  check(r.noRemote === 0, 'sans la telecommande, rester sur la console ne pirate rien');
  check(r.carried, 'toucher la telecommande la fait porter');
  check(r.half >= 118 && r.half <= 122, `sur la console avec la telecommande, la jauge monte (${r.half}/240 apres 2 s)`);
  check(r.afterLeaving < r.half, `quitter la console fait redescendre la jauge (${r.afterLeaving})`);
  check(r.stunned.dropped && r.stunned.gauge === 0 && r.stunned.before > 0, 'etourdi sur la console : telecommande lachee, jauge remise a zero');
  check(r.hackDone >= 238 && r.hackDone <= 242 && r.score === 1, `piratage complet apres 4 s (image ${r.hackDone}) : 1 point`);
  check(r.moved.console && r.moved.item && r.moved.itemFree && r.moved.gauge === 0 && r.newFar, 'apres le piratage, console et telecommande changent de place');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Decapsuleur');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const out = {};
    teamSetup.mode = 'decap'; teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'ai'; startTeamMatch();
    const tm = teamMatch; const a = players[0]; const b = players[1];
    players.forEach((p) => { p.invulnTimer = 1e9; p.x = 10; p.y = 100; p.vy = 0; });
    out.flags = { coins: tm.coins, stun: tm.stun, target: TEAM_MODES.decap.target };
    // the main monster comes out 4 s after the start
    let at = -1;
    enemies = [];
    for (let n = 0; n < 400; n++) { stepSim(); if (at < 0 && enemies.some((e) => e.type === 'roi')) at = n; players.forEach((p) => { p.invulnTimer = 1e9; }); }
    out.kingAt = at;
    const king = enemies.find((e) => e.type === 'roi');
    out.king = king && { w: king.w, hp: king.hp, value: king.value };
    // three blows: faster each time, then flipped
    enemies = [king]; king.onGround = true; king.state = 'walk';
    const speeds = [Math.abs(king.vx)];
    bumpEnemy(king, a); speeds.push(Math.abs(king.vx)); const s1 = king.state;
    bumpEnemy(king, a); speeds.push(Math.abs(king.vx)); const s2 = king.state;
    bumpEnemy(king, a); const s3 = king.state;
    out.blows = { speeds: speeds.map((v) => Math.round(v * 10) / 10), states: [s1, s2, s3] };
    // kick: the cap becomes a big coin, the monster is gone
    coins = []; a.x = king.x; a.y = king.y; a.vy = 0;
    updateEnemies();
    out.kicked = { enemies: enemies.filter((e) => e.type === 'roi').length, coin: coins.length === 1 && coins[0].value === 5, w: coins[0] && coins[0].w };
    // taking the coin: +5 for the team, not for the other one
    const c = coins[0]; a.x = c.x; a.y = c.y;
    updateCoinsAndParticles();
    out.bigCoin = { a: tm.score[0], b: tm.score[1], left: coins.length };
    // a normal monster: 1 point coin
    enemies = []; coins = [];
    enemies.push({ type: 'carapace', x: 400, y: FLOOR_Y - 32, w: 34, h: 32, vx: 0, vy: 0, dir: 1, onGround: true, state: 'stunned', stunTimer: 300, hp: 1, angry: false, kickedBy: null, animTimer: 0 });
    a.x = 405; a.y = FLOOR_Y - 42; a.vy = 0;
    updateEnemies();
    const small = coins[0]; out.small = small && small.value;
    const s0 = tm.score[0]; b.x = small.x; b.y = small.y; updateCoinsAndParticles();
    out.smallPoint = [tm.score[0] - s0, tm.score[1]];
    // the king is back 12 s after
    tm.kingTimer = -1; enemies = []; coins = [];
    let back = -1; players.forEach((p) => { p.x = 10; p.y = 100; });
    for (let n = 0; n < 900; n++) { teamStep(); if (back < 0 && enemies.some((e) => e.type === 'roi')) back = n; }
    out.backAt = back;
    // a hammer blow on the standing king is a blow from below, on a flipped one it crushes
    enemies = []; coins = []; spawnKing(); const k2 = enemies[0]; k2.onGround = true; k2.y = FLOOR_Y - k2.h; k2.x = 600; k2.vx = 0;
    a.x = 560; a.y = FLOOR_Y - 42; a.facing = 1; a.hammerTimer = HAMMER_FRAMES; a.swingHit = []; a.invulnTimer = 1e9;
    let blowsTaken = 0; let crushedAt = -1; let wasFlipped = false;
    for (let n = 0; n < 300; n++) {
      a.x = 560; k2.vx = 0; const hp = k2.hp; const st = k2.state;
      updatePlayers(); updateHammerBlows(); updateEnemies(); updateCoinsAndParticles();
      // the third blow flips the king without lowering hp further
      if (k2.hp < hp || (st !== 'stunned' && k2.state === 'stunned')) blowsTaken++;
      if (k2.state === 'stunned') wasFlipped = true;
      if (!enemies.includes(k2)) { crushedAt = n; break; }
      k2.x = 600; if (k2.state === 'stunned') k2.stunTimer = 999;
    }
    out.hammerKing = { blowsTaken, crushedAt, wasFlipped, coin: coins.filter((c2) => c2.value === 5).length };
    return out;
  });
  check(r.flags.coins && r.flags.stun && r.flags.target === 15, 'Decapsuleur : pieces comptees, etourdissement, premier a 15');
  check(r.kingAt >= 235 && r.kingAt <= 250 && r.king && r.king.w >= 50 && r.king.hp === 3 && r.king.value === 5, `le monstre-capsule sort 4 s apres le depart (image ${r.kingAt}), gros, trois coups, bouchon de 5`);
  check(r.blows.speeds[1] > r.blows.speeds[0] && r.blows.speeds[2] > r.blows.speeds[1] && r.blows.states.join() === 'walk,walk,stunned', `trois coups : de plus en plus rapide (${r.blows.speeds.join(' > ')}), puis retourne`);
  check(r.kicked.enemies === 0 && r.kicked.coin && r.kicked.w > 25, 'un coup de pied sur le retourne fait sauter le bouchon : grosse piece de 5, le monstre disparait');
  check(r.bigCoin.a === 5 && r.bigCoin.b === 0 && r.bigCoin.left === 0, 'ramasser la grosse piece : +5 pour son equipe');
  check(r.small === 1 && r.smallPoint[0] === 0 && r.smallPoint[1] === 1, 'un monstre ordinaire laisse une piece de 1 point (prise par l\'autre equipe : +1 pour elle)');
  check(r.backAt >= 715 && r.backAt <= 730, `le monstre-capsule revient 12 s apres sa defaite (image ${r.backAt})`);
  check(r.hammerKing.blowsTaken >= 3 && r.hammerKing.wasFlipped && r.hammerKing.crushedAt >= 0 && r.hammerKing.coin === 1, `le marteau : trois coups sur le monstre debout (${r.hammerKing.blowsTaken}) le retournent, puis il est ecrase, bouchon de 5`);
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Menu Pause, aide a l\'ecran, records');
{
  const { ctx, page } = await open();
  const r = await page.evaluate((modes) => {
    const out = {};
    for (const id of modes) {
      teamSetup.mode = id; teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'ai'; startTeamMatch();
      const steps = guideSteps();
      let boxes = 0; let err = '';
      steps.forEach((s) => { try { if (typeof s.at === 'function') { renderFrame(); s.at(); } boxes++; } catch (e) { err += e.message + ' '; } });
      Salle.open();
      const frozen = matchHalted() === true;
      Salle.close();
      const frozenAfter = matchHalted() === true;
      out[id] = { n: steps.length, texts: steps.every((s) => s.title && s.text && !/[–—]/.test(s.title + s.text)), err, frozen: frozen && !frozenAfter };
      returnToSetup();
    }
    // records lines
    const rows = recordRows().map((x) => x[0]);
    out.rows = rows;
    return out;
  }, ALL_MODES);
  for (const id of ALL_MODES) check(r[id].n >= 4 && r[id].texts && !r[id].err && r[id].frozen, `${id} : ${r[id].n} bulles d'aide sans erreur, sans tiret long, partie figee pendant le menu Pause ${r[id].err}`);
  check(NEW_MODES.every((id) => r.rows.some((x) => x.startsWith(TEAM_NAMES_FR[id]))), 'le menu Records a une ligne par nouveau mode');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Deux manettes simulees : choix du mode et partie');
{
  const { ctx, page } = await open({ pads: true });
  await sleep(300);
  const press = async (pad, btn, ms = 220) => { await page.evaluate(([p, b]) => window.__press(p, b, true), [pad, btn]); await sleep(ms); await page.evaluate(([p, b]) => window.__press(p, b, false), [pad, btn]); await sleep(150); };
  await page.evaluate(() => { const b = document.querySelector('#team-entry button[data-team-mode="mallette"]'); b.scrollIntoView(); markNav(b); });
  await press(1, 0);
  check(await page.evaluate(() => teamSetupOpen() && teamSetup.mode === 'mallette'), 'manette 2 : A ouvre le mode « Tenir la mallette » depuis le titre');
  await page.evaluate(() => markNav(document.querySelector('[data-k="mode-hacker"]')));
  await press(0, 0);
  check(await page.evaluate(() => teamSetup.mode === 'hacker'), 'manette 1 : A choisit la carte « Centre hacker »');
  // Down/right with the cross reaches another card
  await page.evaluate(() => markNav(document.querySelector('[data-k="mode-roi"]')));
  await press(1, 15);
  check(await page.evaluate(() => document.activeElement && /mode-/.test(document.activeElement.dataset.k || '') && document.activeElement.dataset.k !== 'mode-roi'), 'manette 2 : la croix passe d\'une carte de mode a une autre');
  // J1 vs J2 on separate teams, Roi de la zone
  await page.evaluate(() => {
    teamSetup.mode = 'roi'; teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'j2'; saveTeamSetup(); renderTeamSetup();
    document.activeElement.blur();
  });
  await page.evaluate(() => markNav(document.getElementById('btn-teams-start')));
  await press(1, 0);
  check(await page.evaluate(() => gameState === 'playing' && teamMatch && teamMatch.mode === 'roi'), 'manette 2 : A lance la partie en Roi de la zone');
  await page.evaluate(() => { players.forEach((p) => { p.invulnTimer = 1e9; }); });
  const x0 = await page.evaluate(() => players.map((p) => p.x));
  await page.evaluate(() => { window.__press(0, 15, true); window.__press(1, 14, true); });
  await page.waitForFunction((n) => frameCount > n + 40, await page.evaluate(() => frameCount), { timeout: 8000 });
  await page.evaluate(() => { window.__press(0, 15, false); window.__press(1, 14, false); });
  const x1 = await page.evaluate(() => players.map((p) => p.x));
  check(x1[0] > x0[0] + 15 && x1[1] < x0[1] - 15, `en partie : manette 1 pilote le joueur 1 (${Math.round(x1[0] - x0[0])} px), manette 2 le joueur 2 (${Math.round(x1[1] - x0[1])} px)`);
  // pad 2 picks up a hammer and crushes a monster by walking into it
  const hm = await page.evaluate(() => {
    enemies = []; coins = []; hammers = [];
    const q = players[1]; q.x = 600; q.y = FLOOR_Y - q.h; q.vx = 0; q.invulnTimer = 1e9; q.facing = -1;
    spawnHammer(); hammers[0].x = 560; hammers[0].y = FLOOR_Y - 30; hammers[0].vx = 0; hammers[0].vy = 0; hammers[0].life = 99999;
    return true;
  });
  await page.evaluate(() => window.__press(1, 14, true));
  await page.waitForFunction(() => players[1].hammerTimer > 0, null, { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => { window.__press(1, 14, false); });
  const took = await page.evaluate(() => players[1].hammerTimer > 0);
  check(took, 'manette 2 : en marchant sur le marteau, le joueur 2 le ramasse');
  await page.evaluate(() => {
    const q = players[1];
    enemies = [{ type: 'sphere', x: q.x - 60, y: FLOOR_Y - 32, w: 34, h: 32, vx: 0, vy: 0, dir: 1, onGround: true, state: 'walk', stunTimer: 0, hp: 1, angry: false, kickedBy: null, animTimer: 0 }];
    q.facing = -1; window.__press(1, 14, true);
  });
  await page.waitForFunction(() => enemies.length === 0 || players[1].hammerTimer <= 0, null, { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => window.__press(1, 14, false));
  check(await page.evaluate(() => enemies.length === 0), 'manette 2 : le marteau ecrase le monstre sur son chemin');
  // Pause with Start (pad 2) freezes the match; Start again resumes
  await press(1, 9);
  const f0 = await page.evaluate(() => ({ open: Salle.isOpen(), f: frameCount }));
  await sleep(300);
  const f1 = await page.evaluate(() => frameCount);
  check(f0.open && f1 === f0.f, 'manette 2 : Start ouvre le menu Pause et fige la partie');
  await press(1, 9);
  check(await page.evaluate(() => !Salle.isOpen()), 'manette 2 : Start referme le menu Pause');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Parties simulees : bots contre bots, plusieurs graines, chaque mode');
{
  const { ctx, page } = await open();
  const seeds = quick ? [1, 2] : [1, 2, 3, 4];
  const rows = [];
  for (const mode of ALL_MODES) {
    for (const fmt of [1, 2]) {
      for (const seed of (fmt === 1 ? seeds : seeds.slice(0, quick ? 1 : 2))) {
        const ai = [2, 3, 1][seed % 3];
        const row = await page.evaluate(({ mode, fmt, seed, ai }) => {
          // Seeded random numbers: the same seed replays the same match
          let a = seed * 2654435761 >>> 0;
          Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
          S = sanitizeSettings(PRESETS.arcade); S.aiLevel = ai;
          teamSetup.mode = mode; teamSetup.format = fmt; teamSetup.level = seed % LEVELS.length;
          teamSetup.slots.forEach((s, i) => { s.who = 'ai'; s.hero = (seed + i * 2) % HEROES.length; });
          startTeamMatch();
          const stats = { dazes: 0, kos: 0, hammers: 0, pickups: 0, coinsTaken: 0, hacks: 0, zoneMoves: 0 };
          const wrap = (name, fn) => { const o = window[name]; window[name] = function (...args) { const r = fn(...args); return o.apply(this, args) ?? r; }; return o; };
          const origs = {
            daze: wrap('daze', () => { stats.dazes++; }), knockOut: wrap('knockOut', () => { stats.kos++; })
          };
          const odaze = window.daze; // keep counting simple: the wrappers call the originals
          let lastItem = teamMatch.item ? teamMatch.item.state : null; let lastHammer = 0; let lastConsole = teamMatch.console && teamMatch.console.spot;
          let n = 0; let err = '';
          const limit = 60 * 60 * 8;
          try {
            for (; n < limit && gameState === 'playing'; n++) {
              stepSim();
              const tm = teamMatch;
              if (tm.item) { if (tm.item.state === 'carried' && lastItem !== 'carried') stats.pickups++; lastItem = tm.item.state; }
              if (tm.console && tm.console.spot !== lastConsole) { stats.hacks++; lastConsole = tm.console.spot; }
              const holders = players.filter((p) => p.hammerTimer > 0).length;
              if (holders > lastHammer) stats.hammers += holders - lastHammer;
              lastHammer = holders;
            }
          } catch (e) { err = e.message; }
          window.daze = origs.daze; window.knockOut = origs.knockOut;
          const tm = teamMatch;
          const res = { mode, fmt, seed, ai, level: currentLevelIndex, ended: gameState === 'gameover', sec: Math.round(n / 60), score: tm.score.slice(), overtime: tm.overtime, title: document.getElementById('victory-title').textContent, err, stats };
          gameState = 'menu';
          return res;
        }, { mode, fmt, seed, ai });
        rows.push(row);
      }
    }
  }
  const byMode = {};
  rows.forEach((r) => { (byMode[r.mode] = byMode[r.mode] || []).push(r); });
  for (const mode of ALL_MODES) {
    const set = byMode[mode];
    const ended = set.filter((r) => r.ended).length;
    const errs = set.filter((r) => r.err);
    check(errs.length === 0 && ended === set.length, `${mode} : ${ended}/${set.length} parties se terminent sans erreur ` + (errs[0] ? errs[0].err : ''));
    const avg = Math.round(set.reduce((s, r) => s + r.sec, 0) / set.length);
    const scored = set.filter((r) => r.score[0] + r.score[1] > 0).length;
    const sum = (k) => set.reduce((s, r) => s + r.stats[k], 0);
    console.log(`         ${mode} : duree moyenne ${avg} s (max ${Math.max(...set.map((r) => r.sec))} s), parties avec des points ${scored}/${set.length}, scores ${set.map((r) => r.score.join('-')).join(' ')}, marteaux pris ${sum('hammers')}, objets pris ${sum('pickups')}, piratages ${sum('hacks')}, etourdis ${sum('dazes')}, K.O. ${sum('kos')}`);
    check(scored === set.length, `${mode} : les bots marquent dans chaque partie (${scored}/${set.length})`);
    if (['voyageur', 'mallette', 'hacker'].includes(mode)) check(sum('pickups') >= set.length, `${mode} : les bots vont chercher l'objet (${sum('pickups')} prises en ${set.length} parties)`);
    if (mode === 'hacker') check(sum('hacks') >= 1, `hacker : au moins un piratage mene a terme par les bots (${sum('hacks')})`);
  }
  const hammerAny = rows.reduce((s, r) => s + r.stats.hammers, 0);
  check(hammerAny >= 1, `des marteaux sont ramasses pendant les parties de bots (${hammerAny})`);
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Console');
check(errors.length === 0, errors.length ? 'erreurs : ' + errors.slice(0, 5).join(' || ') : 'aucune erreur de console ni exception');

await browser.close();
server.close();
console.log(failed ? `\n${failed} controle(s) en echec` : '\nTout est vert');
process.exit(failed ? 1 : 0);
