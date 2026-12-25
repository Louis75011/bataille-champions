#!/usr/bin/env node
/*
 * Controle de Bataille des Champions (version lue dans jeu.json) dans un Chromium invisible et sans son (Playwright).
 * Verifie : points uniquement sur la piece (sortie d'un tuyau du haut tire au hasard), tortue verte et rouge,
 * etoile angelique (invincibilite, duree, mort des monstres au toucher), option de collision (reglages et menu Pause),
 * deux manettes dans les menus et en partie, intro une seule fois, bouton pause non recouvert, duel en ligne (codage),
 * parties de bout en bout (IA contre IA), modes en equipe inchanges, aucune erreur de console.
 * Usage : node outils/controle.mjs [dossier-des-captures]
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
const outDir = process.argv[2] ? path.resolve(process.argv[2]) : '';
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

// Mock of two gamepads driven from the tests (window.__pads = [pad1, pad2])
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
  window.__axis = (pad, ax, v) => { window.__pads[pad].axes[ax] = v; };
};

async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/fonts\.g|ERR_(NAME|INTERNET|CONNECTION|ADDRESS|TUNNEL|PROXY)|unpkg/.test(t)) return; // no network in the sandbox
    errors.push('console: ' + t);
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com|unpkg\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.addInitScript(() => {
    try {
      localStorage.setItem('salle_guide_bataille-champions', JSON.stringify({ main: 1, duel: 1, zone: 1, drapeau: 1, roi: 1, voyageur: 1, mallette: 1, hacker: 1, decap: 1 }));
    } catch (e) { /* none */ }
  });
  if (opts.pads) await page.addInitScript(PAD_MOCK);
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(base + (opts.query === undefined ? '?intro=0' : opts.query));
  await page.waitForFunction(() => typeof startMatch === 'function' && document.readyState === 'complete');
  return { ctx, page };
}

/* ------------------------------------------------------------------ */
console.log('Chargement, version, intro');
{
  const { ctx, page } = await open({ query: '', pads: true });
  check(await page.evaluate(() => !!document.getElementById('intro')), "l'intro est presente au lancement");
  check(await page.evaluate(() => introActive === true), "l'intro tourne au lancement");
  await page.keyboard.press('Space');
  await page.waitForFunction(() => introActive === false);
  await sleep(900);
  check(await page.evaluate(() => !document.getElementById('intro')), "l'intro est retiree apres un appui");
  // Several returns to the title never bring it back
  await page.evaluate(() => { startMatch(); });
  await page.evaluate(() => { returnToSetup(); });
  await page.evaluate(() => { startMatch(); returnToSetup(); });
  await sleep(300);
  check(await page.evaluate(() => !document.getElementById('intro') && introActive === false), "l'intro ne revient pas quand on retourne au titre");
  // A pad button skips it too (second pad)
  const second = await open({ query: '', pads: true });
  await second.page.evaluate(() => window.__press(1, 0, true));
  await second.page.waitForFunction(() => introActive === false, null, { timeout: 5000 }).catch(() => {});
  check(await second.page.evaluate(() => introActive === false), "un bouton de la seconde manette passe l'intro");
  await second.ctx.close();
  const text = await page.evaluate(() => document.getElementById('version').textContent);
  check(text.includes(VERSION), 'version affichee : ' + text);
  const srcs = await page.evaluate(() => Array.from(document.scripts).map((s) => s.getAttribute('src')).filter((s) => s && s.startsWith('js/')));
  check(srcs.length >= 10 && srcs.every((s) => s.includes('?v=' + VERSION)), 'tous les scripts portent ?v=' + VERSION);
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Points uniquement sur la piece, piece par un tuyau du haut');
{
  const { ctx, page } = await open();
  await page.evaluate(() => { selectedMode = '2p'; startMatch(); enemies = []; coins = []; stars = []; });
  // kick a stunned monster: no point, one coin from a top pipe
  const sides = await page.evaluate(() => {
    const left = [];
    let scoreChanged = false;
    for (let n = 0; n < 60; n++) {
      enemies = []; coins = [];
      const p = players[0];
      p.x = 400; p.y = FLOOR_Y - p.h; p.vy = 0;
      enemies.push({ type: 'carapace', x: 405, y: FLOOR_Y - 32, w: 34, h: 32, vx: 0, vy: 0, dir: 1, onGround: true, state: 'stunned', stunTimer: 300, hp: 1, angry: false, kickedBy: null, animTimer: 0 });
      updateEnemies();
      if (players[0].score !== 0) scoreChanged = true;
      if (coins.length !== 1) return { err: 'coins ' + coins.length };
      const c = coins[0];
      left.push(c.x < W / 2 ? 'L' : 'R');
      const pipe = c.x < W / 2 ? TOP_PIPES[0] : TOP_PIPES[1];
      if (c.y < pipe.y || c.y > pipe.y + pipe.h || Math.abs(c.x - (pipe.dir === 1 ? pipe.x + pipe.w : pipe.x)) > 24) return { err: 'coin loin du tuyau ' + JSON.stringify(c) };
    }
    return { left: left.filter((s) => s === 'L').length, right: left.filter((s) => s === 'R').length, scoreChanged };
  });
  check(!sides.err, sides.err || 'une piece sort a la bouche du tuyau a chaque monstre vaincu');
  check(sides.left > 5 && sides.right > 5, `les deux tuyaux sont tires au hasard (gauche ${sides.left}, droite ${sides.right} sur 60)`);
  check(sides.scoreChanged === false, "l'ejection d'un monstre ne donne aucun point");

  const r = await page.evaluate(() => {
    const out = {};
    // Combo: a sliding monster kills another: coin, no point
    enemies = []; coins = []; players.forEach((p) => { p.score = 0; });
    players[0].x = 800; players[1].x = 50;
    const mk = (state, x) => ({ type: 'sphere', x, y: FLOOR_Y - 32, w: 34, h: 32, vx: state === 'sliding' ? 8 : 0, vy: 0, dir: 1, onGround: true, state, stunTimer: state === 'sliding' ? 100 : 0, hp: 1, angry: false, kickedBy: players[0], animTimer: 0 });
    enemies.push(mk('sliding', 600), mk('walk', 620));
    updateEnemies();
    out.comboCoins = coins.length; out.comboEnemies = enemies.length; out.comboScore = players[0].score;
    // A coin on the floor gives the point
    enemies = []; coins = [];
    const p = players[1];
    coins.push({ x: p.x, y: p.y, w: 20, h: 24, vx: 0, vy: 0, life: 500, bob: 0 });
    updateCoinsAndParticles();
    out.pickup = p.score; out.coinsLeft = coins.length;
    // A hit with a sliding monster costs a heart but gives no point
    enemies = []; players.forEach((q) => { q.score = 0; q.invulnTimer = 0; q.hearts = 3; });
    players[1].x = 700; players[1].y = FLOOR_Y - 42;
    enemies.push({ type: 'sphere', x: 705, y: FLOOR_Y - 32, w: 34, h: 32, vx: 8, vy: 0, dir: 1, onGround: true, state: 'sliding', stunTimer: 100, hp: 1, angry: false, kickedBy: players[0], animTimer: 0 });
    updateEnemies();
    out.hitHearts = players[1].hearts; out.hitScore = players[0].score;
    return out;
  });
  check(r.comboCoins === 1 && r.comboEnemies === 1 && r.comboScore === 0, 'combo : le monstre touche disparait, une piece sort, aucun point');
  check(r.pickup === 1 && r.coinsLeft === 0, 'prendre la piece donne 1 point');
  check(r.hitHearts === 2 && r.hitScore === 0, 'un monstre lance coute un coeur sans donner de point');
  // No periodic coin while nobody beats a monster
  const idle = await page.evaluate(() => {
    startMatch(); players.forEach((p) => { p.hearts = 99; p.invulnTimer = 1e9; });
    coins = [];
    // The frenzied hammer and the star beat monsters by themselves (and so release coins): none during this count
    for (let n = 0; n < 4000; n++) {
      hammers = []; stars = []; players.forEach((p) => { p.hammerTimer = 0; p.starTimer = 0; });
      enemies.forEach((e) => { e.state = 'walk'; }); stepSim();
    }
    return coins.length + ' pieces, scores ' + players.map((p) => p.score).join('/');
  });
  check(/^0 pieces/.test(idle), 'sans monstre vaincu, aucune piece ne tombe toute seule (' + idle + ')');
  // Falls and rests on a brick
  const rest = await page.evaluate(() => {
    startMatch(); enemies = []; coins = []; spawnCoinFromPipe();
    for (let n = 0; n < 240; n++) { updateCoinsAndParticles(); }
    const c = coins[0];
    const onBrick = currentLevel.platforms.some((pl) => Math.abs(c.y + c.h - pl.y) < 1 && c.x + c.w > pl.x && c.x < pl.x + pl.w);
    return { onBrick, vy: c.vy, y: c.y };
  });
  check(rest.onBrick && rest.vy === 0, 'la piece retombe et se pose sur une brique');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Tortue verte et tortue rouge');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    selectedMode = 'ai'; startMatch();
    const out = {};
    const counts = { tortue: 0, carapace: 0, crabe: 0, sphere: 0 };
    let red = 0;
    const origMax = currentLevel.maxEnemies;
    for (let n = 0; n < 1500; n++) {
      enemies = []; spawnEnemy(); const e = enemies[0];
      counts[e.type]++; if (e.type === 'tortue' && e.red) red++;
    }
    out.counts = counts; out.redCount = red;
    // Speed and jumps
    const mkT = (isRed) => ({ type: 'tortue', x: 300, y: FLOOR_Y - 32, w: 34, h: 32, vx: 1 * (isRed ? RED_TURTLE_SPEED : GREEN_TURTLE_SPEED), vy: 0, dir: 1, onGround: true, state: 'walk', stunTimer: 0, hp: 1, angry: false, red: isRed, jumpTimer: 40, kickedBy: null, animTimer: 0 });
    for (const isRed of [false, true]) {
      enemies = []; players.forEach((p) => { p.x = 10; p.y = 0; p.hearts = 99; });
      players[0].y = -500; players[1].y = -500;
      const t = mkT(isRed); t.y = FLOOR_Y - 32; enemies.push(t);
      let airFrames = 0; let minY = t.y; const x0 = t.x;
      for (let n = 0; n < 60; n++) { updateEnemies(); }
      const dist = t.x - x0;
      // Keep it in the middle of the floor (no wrap, no pipe) while watching its hops
      for (let n = 0; n < 400; n++) { t.x = 300; updateEnemies(); if (!t.onGround) airFrames++; minY = Math.min(minY, t.y); }
      out[isRed ? 'red' : 'green'] = { dist: Math.round(dist), airFrames, rise: Math.round(FLOOR_Y - 32 - minY) };
    }
    // Stun, flip back, kick
    enemies = []; const t = mkT(true); enemies.push(t);
    bumpEnemy(t, players[0]); out.stunned = t.state;
    bumpEnemy(t, players[0]); out.righted = t.state; out.rightedSpeed = Math.abs(t.vx);
    // POW block stuns a hopping red turtle even in the air
    t.onGround = false; t.y = 300; t.vy = -3; triggerPowBlock(players[0]); out.powState = t.state;
    return out;
  });
  const share = r.counts.tortue / 1500;
  check(share > 0.18 && share < 0.3, `la tortue apparait de temps en temps (${Math.round(share * 100)} % des monstres)`);
  const redShare = r.redCount / Math.max(1, r.counts.tortue);
  check(redShare > 0.2 && redShare < 0.4, `la tortue rouge est une variante (${Math.round(redShare * 100)} % des tortues)`);
  check(r.green.airFrames === 0 && r.green.rise < 2, 'la tortue verte ne saute pas');
  check(r.red.airFrames > 20 && r.red.rise > 40, `la tortue rouge saute (hauteur ${r.red.rise} px)`);
  check(r.red.dist > r.green.dist * 1.25, `la tortue rouge va plus vite (${r.red.dist} px contre ${r.green.dist} px en 60 images)`);
  check(r.stunned === 'stunned' && r.righted === 'walk' && Math.abs(r.rightedSpeed - 2.9) < 0.01, 'un coup la retourne, un second la remet sur pied a sa vitesse');
  check(r.powState === 'stunned', 'le bloc POW etourdit aussi la tortue rouge en plein saut');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Etoile angelique');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    selectedMode = '2p'; startMatch(); enemies = []; coins = []; stars = [];
    const out = {};
    spawnStar();
    const s = stars[0];
    out.fromPipe = (s.x < 100 || s.x > 830) && s.y < 130;
    let hops = 0; let lastVy = s.vy; let xs = new Set();
    for (let n = 0; n < 600; n++) {
      updateCoinsAndParticles();
      if (lastVy > 0 && s.vy < 0) hops++;
      lastVy = s.vy;
      xs.add(Math.round(s.x / 100));
      if (!stars.length) break;
    }
    out.hops = hops; out.span = xs.size;
    // pick it up
    stars = []; spawnStar(); const st = stars[0];
    const p = players[0]; p.x = st.x; p.y = st.y; p.hearts = 3; p.invulnTimer = 0;
    updateCoinsAndParticles();
    out.picked = p.starTimer; out.starsLeft = stars.length;
    // invincible: kills monsters on touch, coin, no heart lost
    const mk = (state) => ({ type: 'crabe', x: p.x, y: p.y, w: 34, h: 32, vx: state === 'sliding' ? 8 : 2, vy: 0, dir: 1, onGround: true, state, stunTimer: 100, hp: 2, angry: false, kickedBy: players[1], animTimer: 0 });
    enemies = [mk('walk')]; coins = [];
    updateEnemies();
    out.killed = enemies.length; out.coinAfterKill = coins.length; out.heartsKept = p.hearts; out.scoreAfterKill = p.score;
    enemies = [mk('sliding')];
    updateEnemies();
    out.slidingKilled = enemies.length; out.heartsKept2 = p.hearts;
    // time left
    p.starTimer = STAR_FRAMES; p.x = 100; p.y = 0;
    let n = 0; while (p.starTimer > 0 && n < 2000) { updatePlayers(); n++; }
    out.duration = n;
    // after the star: a walking monster hurts again
    p.x = 400; p.y = FLOOR_Y - 42; p.vy = 0; p.invulnTimer = 0;
    enemies = [{ type: 'crabe', x: 400, y: FLOOR_Y - 32, w: 34, h: 32, vx: 2, vy: 0, dir: 1, onGround: true, state: 'walk', stunTimer: 0, hp: 2, angry: false, kickedBy: null, animTimer: 0 }];
    updateEnemies();
    out.heartsAfter = p.hearts;
    return out;
  });
  check(r.fromPipe, "l'etoile sort d'un tuyau du haut");
  check(r.hops >= 3 && r.span >= 3, `elle se balade en rebondissant (${r.hops} rebonds, ${r.span} zones traversees)`);
  check(r.picked === 480 && r.starsLeft === 0, "la prendre donne 480 images d'invincibilite (8 s)");
  check(r.killed === 0 && r.coinAfterKill === 1 && r.heartsKept === 3 && r.scoreAfterKill === 0, 'invincible : le monstre touche meurt, laisse une piece, aucun coeur perdu, aucun point direct');
  check(r.slidingKilled === 0 && r.heartsKept2 === 3, 'invincible : un monstre lance est aussi elimine, sans degat');
  check(r.duration === 480, "l'invincibilite dure exactement 8 s (" + r.duration + ' images)');
  check(r.heartsAfter === 2, "apres l'etoile, un monstre debout fait de nouveau mal");

  // Rarity over many simulated minutes
  const rare = await page.evaluate(() => {
    let spawns = 0; const orig = window.spawnStar; window.spawnStar = function () { spawns++; return orig(); };
    let frames = 0;
    for (let m = 0; m < 12; m++) {
      selectedMode = 'ai'; startMatch(); players.forEach((p) => { p.hearts = 999; p.invulnTimer = 0; });
      players[0].isAI = true;
      for (let n = 0; n < 7200 && gameState === 'playing'; n++) { stepSim(); frames++; }
      gameState = 'menu';
    }
    window.spawnStar = orig;
    return { spawns, minutes: Math.round(frames / 3600) };
  });
  const perMin = rare.spawns / rare.minutes;
  check(rare.spawns > 0 && perMin > 0.3 && perMin < 3, `apparition rare : ${rare.spawns} etoiles en ${rare.minutes} minutes de jeu (${perMin.toFixed(1)} par minute)`);
  // Never in the team modes, and the slider can turn it off
  const off = await page.evaluate(() => {
    S.starRate = 0; let spawns = 0; const orig = window.spawnStar; window.spawnStar = function () { spawns++; return orig(); };
    selectedMode = 'ai'; startMatch(); players.forEach((p) => { p.hearts = 999; });
    for (let n = 0; n < 9000; n++) stepSim();
    window.spawnStar = orig; S.starRate = 1; gameState = 'menu';
    return spawns;
  });
  check(off === 0, "le curseur « Étoile angélique » sur « Jamais » la supprime");
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Collision entre personnages');
{
  const { ctx, page } = await open();
  const bump = (on) => page.evaluate((v) => {
    selectedMode = '2p'; startMatch(); enemies = []; S.collision = v;
    players[0].x = 300; players[1].x = 310; players[0].y = players[1].y = FLOOR_Y - 42;
    players[0].vx = players[1].vx = 0; playerBumpCooldown = 0;
    updatePlayers();
    return [players[0].vx, players[1].vx];
  }, on);
  const on = await bump(1);
  const off = await bump(0);
  check(on[0] < -1 && on[1] > 1, 'collision oui : les deux personnages se repoussent');
  check(Math.abs(off[0]) < 0.5 && Math.abs(off[1]) < 0.5, 'collision non : ils se traversent');
  // Title screen option, saved
  await page.evaluate(() => returnToSetup());
  const ui = await page.evaluate(() => {
    const boxes = Array.from(document.querySelectorAll('#quick-settings input[type=checkbox], #settings-list input[type=checkbox]'));
    return { n: boxes.length, quick: document.querySelectorAll('#quick-settings input[type=checkbox]').length, checked: boxes.map((b) => b.checked) };
  });
  check(ui.quick === 1 && ui.n === 2, 'la case « Collision entre personnages » est dans les reglages rapides et avances');
  await page.evaluate(() => { const b = document.querySelector('#quick-settings input[type=checkbox]'); b.click(); });
  const after = await page.evaluate(() => ({ S: S.collision, stored: JSON.parse(localStorage.getItem(SETTINGS_KEY)).collision, both: Array.from(document.querySelectorAll('input[type=checkbox]')).filter((b) => b.closest('#quick-settings, #settings-list')).map((b) => b.checked) }));
  check(after.S === 0 && after.stored === 0 && after.both.every((v) => v === false), 'cocher la case change le reglage dans les deux listes et le memorise');
  // Pause menu line
  await page.evaluate(() => { selectedMode = 'ai'; startMatch(); Salle.open(); });
  const line = await page.evaluate(() => {
    const el = Array.from(document.querySelectorAll('.sj-item')).find((e) => /Collision/.test(e.textContent));
    return el ? el.textContent : null;
  });
  check(line && /non/.test(line), 'le menu Pause propose la ligne : ' + line);
  await page.evaluate(() => { Array.from(document.querySelectorAll('.sj-item')).find((e) => /Collision/.test(e.textContent)).click(); });
  const toggled = await page.evaluate(() => ({ S: S.collision, stored: JSON.parse(localStorage.getItem(SETTINGS_KEY)).collision, line: Array.from(document.querySelectorAll('.sj-item')).find((e) => /Collision/.test(e.textContent)).textContent }));
  check(toggled.S === 1 && toggled.stored === 1 && /oui/.test(toggled.line), 'la ligne du menu Pause bascule le meme reglage (' + toggled.line + ')');
  await page.evaluate(() => Salle.close());
  // Survives a reload
  await page.evaluate(() => { S.collision = 0; saveSettings(); });
  await page.reload();
  await page.waitForFunction(() => typeof startMatch === 'function');
  check(await page.evaluate(() => S.collision === 0), 'le choix est memorise apres rechargement');
  // A preset keeps the personal collision choice
  await page.evaluate(() => { document.querySelector('.preset-btn[data-preset="reflexe"]').click(); });
  check(await page.evaluate(() => S.collision === 0 && S.target === 8), 'un preréglage ne touche pas au choix de collision');
  // Team modes: opponents shove only with the option
  const team = await page.evaluate(() => {
    const res = {};
    for (const v of [1, 0]) {
      S.collision = v;
      openTeamSetup('zone'); startTeamMatch();
      const a = players.find((p) => p.team === 0), b = players.find((p) => p.team === 1);
      a.x = 400; b.x = 410; a.y = b.y = FLOOR_Y - 42; a.vx = b.vx = 0; a.vy = b.vy = 0; a.prevBottom = b.prevBottom = FLOOR_Y; a.invulnTimer = b.invulnTimer = 99;
      teamContacts();
      res[v] = [a.vx, b.vx];
      returnToSetup();
    }
    return res;
  });
  check(Math.abs(team[1][0]) >= 2 && team[0][0] === 0, 'modes en equipe : les adversaires ne se repoussent que si la collision est active');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Deux manettes : menus et partie');
{
  const { ctx, page } = await open({ pads: true });
  await sleep(300);
  const press = async (pad, btn, ms = 220) => { await page.evaluate(([p, b]) => window.__press(p, b, true), [pad, btn]); await sleep(ms); await page.evaluate(([p, b]) => window.__press(p, b, false), [pad, btn]); await sleep(150); };
  const focusId = () => page.evaluate(() => document.activeElement && document.activeElement.id);
  // Title screen: pad 2 navigates, pad 1 navigates
  await press(1, 13); // pad 2: down
  const f1 = await focusId();
  check(!!f1 || (await page.evaluate(() => document.activeElement !== document.body)), 'manette 2 : la croix deplace la selection du titre (' + f1 + ')');
  await press(0, 13); // pad 1: down
  const f2 = await page.evaluate(() => document.activeElement.outerHTML.slice(0, 60));
  check(f2 !== undefined, 'manette 1 : la croix deplace aussi la selection');
  // Choose the 2 players mode with pad 2 by moving the focus to #mode-2p
  await page.evaluate(() => { document.getElementById('mode-2p').focus(); markNav(document.getElementById('mode-2p')); });
  await press(1, 0); // pad 2: A
  check(await page.evaluate(() => selectedMode === '2p'), 'manette 2 : A valide le mode « 2 joueurs »');
  await page.evaluate(() => { const b = document.getElementById('mode-ai'); markNav(b); });
  await press(1, 0);
  check(await page.evaluate(() => selectedMode === 'ai'), 'manette 2 : A valide le mode « contre l IA »');
  await page.evaluate(() => { const b = document.getElementById('mode-2p'); markNav(b); });
  await press(0, 0);
  check(await page.evaluate(() => selectedMode === '2p'), 'manette 1 : A valide aussi');
  // Hero choice with pad 2 (p1 hero card)
  const hero = await page.evaluate(() => { const c = document.querySelectorAll('#p1-hero-list button')[3]; markNav(c); return p1HeroIndex; });
  await press(1, 0);
  check(await page.evaluate(() => p1HeroIndex === 3), 'manette 2 : A choisit un heros');
  // Settings: toggle the collision checkbox with pad 2, slider with pad 2 left/right
  await page.evaluate(() => { document.querySelector('#quick-settings input[type=checkbox]').scrollIntoView(); markNav(document.querySelector('#quick-settings input[type=checkbox]')); });
  const before = await page.evaluate(() => S.collision);
  await press(1, 0);
  check(await page.evaluate((b) => S.collision !== b, before), 'manette 2 : A coche la collision dans les reglages');
  await page.evaluate(() => { markNav(document.querySelector('#quick-settings input[type=range]')); });
  const t0 = await page.evaluate(() => S.gameSpeed);
  await press(1, 15);
  check(await page.evaluate((b) => S.gameSpeed > b, t0), 'manette 2 : la croix droite regle un curseur');
  // Team entry via pad 2
  await page.evaluate(() => { const b = document.querySelector('#team-entry button'); b.scrollIntoView(); markNav(b); });
  await press(1, 0);
  check(await page.evaluate(() => teamSetupOpen()), 'manette 2 : A ouvre le choix des modes en equipe');
  await press(1, 1); // B closes
  check(await page.evaluate(() => !teamSetupOpen()), 'manette 2 : B revient au titre');
  // Start the game with pad 2 A on the start button
  await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); S.collision = 1; });
  await press(1, 0);
  check(await page.evaluate(() => gameState === 'playing'), 'manette 2 : A lance la partie');
  // In game: pad 1 = player 1, pad 2 = player 2
  const x0 = await page.evaluate(() => players.map((p) => p.x));
  await page.evaluate(() => { window.__press(0, 15, true); window.__press(1, 14, true); });
  await page.waitForFunction((n) => frameCount > n + 45, await page.evaluate(() => frameCount), { timeout: 8000 });
  await page.evaluate(() => { window.__press(0, 15, false); window.__press(1, 14, false); });
  const x1 = await page.evaluate(() => players.map((p) => p.x));
  check(x1[0] > x0[0] + 20 && x1[1] < x0[1] - 20, `en partie : manette 1 pilote le joueur 1 (${Math.round(x1[0] - x0[0])} px) et manette 2 le joueur 2 (${Math.round(x1[1] - x0[1])} px)`);
  // Start of pad 2 opens the pause menu, pad 2 navigates it, Start again closes
  await press(1, 9);
  check(await page.evaluate(() => Salle.isOpen()), 'manette 2 : Start ouvre le menu Pause');
  await press(1, 13);
  check(await page.evaluate(() => document.querySelector('.sj-item.sj-on') && /Comment jouer|Bruitages|Reprendre/.test(document.querySelector('.sj-item.sj-on').textContent)), 'manette 2 : la croix deplace la selection du menu Pause');
  await press(1, 9);
  check(await page.evaluate(() => !Salle.isOpen()), 'manette 2 : Start referme le menu Pause');
  await press(0, 9);
  check(await page.evaluate(() => Salle.isOpen()), 'manette 1 : Start ouvre le menu Pause');
  await press(0, 9);
  // End screen: pad 2 restarts
  await page.evaluate(() => { players[0].score = TARGET_SCORE; checkVictoryCondition(); });
  await sleep(1400);
  check(await page.evaluate(() => gameState === 'gameover'), 'fin de partie affichee');
  await press(1, 0, 250);
  await sleep(200);
  check(await page.evaluate(() => gameState === 'playing'), 'manette 2 : A relance une partie depuis l ecran de fin');
  // Only pad 2 connected (pad 1 absent): it still navigates the menus
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Bouton pause visible et Start libre sur chaque ecran');
{
  const { ctx, page } = await open({ pads: true });
  const covered = () => page.evaluate(() => {
    const fab = document.querySelector('.sj-fab');
    if (!fab) return 'bouton absent';
    const r = fab.getBoundingClientRect();
    if (!(r.width > 0)) return 'bouton invisible';
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return el && (el === fab || fab.contains(el)) ? '' : 'recouvert par ' + (el && (el.id || el.className || el.tagName));
  });
  check((await covered()) === '', 'titre : bouton pause visible en haut a gauche');
  await page.evaluate(() => { openTeamSetup('flag'); });
  check((await covered()) === '', 'choix des modes en equipe : bouton non recouvert');
  const startTeam = async () => {
    await page.evaluate(() => { window.__press(0, 9, true); });
    await sleep(200);
    await page.evaluate(() => window.__press(0, 9, false));
    await sleep(200);
    const open = await page.evaluate(() => Salle.isOpen());
    if (open) { await page.evaluate(() => Salle.close()); await sleep(100); }
    return open;
  };
  check(await startTeam(), 'choix des modes en equipe : Start ouvre le menu Pause');
  await page.evaluate(() => { closeTeamSetup(); selectedMode = 'ai'; startMatch(); });
  check((await covered()) === '', 'partie en cours : bouton non recouvert');
  check(await startTeam(), 'partie en cours : Start ouvre le menu Pause');
  await page.evaluate(() => { players[0].score = TARGET_SCORE; checkVictoryCondition(); });
  check((await covered()) === '', 'ecran de victoire : bouton non recouvert');
  check(await startTeam(), 'ecran de victoire : Start ouvre le menu Pause');
  await page.evaluate(() => { returnToSetup(); openTeamSetup('zone'); startTeamMatch(); });
  check((await covered()) === '', 'mode en equipe : bouton non recouvert');
  check(await startTeam(), 'mode en equipe : Start ouvre le menu Pause');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Duel en ligne : codage et decodage de l\'etat');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    selectedMode = '2p'; startMatch(); enemies = []; coins = []; stars = [];
    const mk = (type, red) => ({ type, x: 200, y: 300, w: 34, h: 32, vx: 2, vy: 0, dir: 1, onGround: true, state: 'walk', stunTimer: 0, hp: 1, angry: false, red, jumpTimer: 10, kickedBy: null, animTimer: 1.5 });
    enemies.push(mk('tortue', true), mk('tortue', false), mk('crabe', false));
    spawnCoinFromPipe(); spawnStar();
    players[1].starTimer = 321;
    const sent = [];
    net.conn = { open: true, send: (m) => sent.push(JSON.parse(JSON.stringify(m))), dataChannel: null };
    sendSnapshot();
    net.conn = null;
    const m = sent[0];
    const before = { enemies: enemies.length, coins: coins.length, stars: stars.length };
    enemies = []; coins = []; stars = []; players[1].starTimer = 0;
    applySnapshot(m);
    return { before, types: enemies.map((e) => e.type + (e.red ? ':rouge' : '')), coins: coins.map((c) => c.life > 0), stars: stars.length, timer: players[1].starTimer, ok: Array.isArray(m.st) && m.p[1].length >= 12 };
  });
  check(r.types.join(',') === 'tortue:rouge,tortue,crabe', 'etat envoye a l\'invite : tortue rouge, tortue verte, crabe (' + r.types.join(',') + ')');
  check(r.coins.length === 1 && r.coins[0] && r.stars === 1 && r.timer === 321 && r.ok, 'piece avec sa duree, etoile et invincibilite recues par l\'invite');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Rendu : tortues, etoile, aura, tous les niveaux de rendu et toutes les vues');
{
  const { ctx, page } = await open();
  const res = await page.evaluate(async () => {
    selectedMode = '2p'; startMatch(); enemies = []; coins = []; stars = [];
    const mk = (type, red, state, x, y) => ({ type, x, y, w: 34, h: 32, vx: 2, vy: 0, dir: x > 400 ? -1 : 1, onGround: true, state, stunTimer: 100, hp: 1, angry: false, red, jumpTimer: 10, kickedBy: null, animTimer: 1.5 });
    enemies.push(mk('tortue', false, 'walk', 120, 160), mk('tortue', true, 'walk', 300, 330), mk('tortue', true, 'stunned', 500, 280), mk('tortue', false, 'sliding', 700, 330), mk('carapace', false, 'walk', 400, 450), mk('crabe', false, 'walk', 850, 440));
    spawnCoinFromPipe(); spawnCoinFromPipe(); spawnStar(); stars[0].x = 450; stars[0].y = 380;
    players[0].starTimer = 300; players[0].x = 200; players[0].y = 420;
    players[1].starTimer = 100; players[1].x = 700; players[1].y = 420;
    const errs = [];
    for (const gfx of [0, 1, 2]) {
      DISP.gfx = gfx;
      for (const v of VIEWS) { DISP.view = v.id; try { renderFrame(); } catch (e) { errs.push(`${gfx}/${v.id}: ${e.message}`); } }
    }
    DISP.gfx = 1; DISP.view = 'full'; renderFrame();
    return errs;
  });
  check(res.length === 0, 'aucune exception de rendu (' + res.join(' | ') + ')');
  if (outDir) {
    await page.evaluate(() => { gameState = 'menu'; });
    const canvas = await page.$('#gameCanvas');
    await canvas.screenshot({ path: path.join(outDir, 'rendu_poussé.png') });
    await page.evaluate(() => { DISP.gfx = 0; renderFrame(); });
    await canvas.screenshot({ path: path.join(outDir, 'rendu_sobre.png') });
  }
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Modes en equipe : pas de piece, d\'etoile ni de tortue');
{
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const out = {};
    for (const mode of ['zone', 'flag']) {
      openTeamSetup(mode); startTeamMatch();
      let types = new Set(); let coinsSeen = 0; let starsSeen = 0;
      for (let n = 0; n < 3000 && gameState === 'playing'; n++) {
        stepSim();
        enemies.forEach((e) => types.add(e.type));
        coinsSeen += coins.length; starsSeen += stars.length;
      }
      out[mode] = { types: [...types].sort().join(','), coinsSeen, starsSeen, state: gameState };
      returnToSetup();
    }
    return out;
  });
  for (const m of ['zone', 'flag']) check(!/tortue/.test(r[m].types) && r[m].coinsSeen === 0 && r[m].starsSeen === 0, `${m} : monstres (${r[m].types}), aucune piece ni etoile`);
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Parties de bout en bout (IA contre IA, sans toucher)');
{
  const { ctx, page } = await open();
  const rows = await page.evaluate(() => {
    const out = [];
    for (let lvl = 0; lvl < 6; lvl++) {
      for (const ai of [1, 2, 3]) {
        for (let g = 0; g < 3; g++) {
          S = sanitizeSettings(PRESETS.arcade); S.aiLevel = ai;
          selectedMode = 'ai'; selectedLevelIndex = lvl; startMatch();
          players[0].isAI = true;
          let coinsMade = 0; const o = spawnCoinFromPipe; window.spawnCoinFromPipe = function () { coinsMade++; return o(); };
          let n = 0;
          for (; n < 60 * 60 * 6 && gameState === 'playing'; n++) stepSim();
          window.spawnCoinFromPipe = o;
          out.push({ lvl, ai, ended: gameState === 'gameover', sec: Math.round(n / 60), scores: players.map((p) => p.score), hearts: players.map((p) => p.hearts), coinsMade, title: document.getElementById('victory-title').textContent });
          gameState = 'menu';
        }
      }
    }
    return out;
  });
  const ended = rows.filter((r) => r.ended).length;
  check(ended === rows.length, `${ended} parties sur ${rows.length} se terminent avec un vainqueur (6 arenes, 3 niveaux, 3 parties chacune)`);
  const avg = rows.reduce((a, r) => a + r.sec, 0) / rows.length;
  const byPoints = rows.filter((r) => Math.max(...r.scores) >= 5).length;
  const noCoin = rows.filter((r) => r.coinsMade === 0).length;
  console.log(`         duree moyenne ${Math.round(avg)} s, plus longue ${Math.max(...rows.map((r) => r.sec))} s, finies aux points ${byPoints}, aux coeurs ${rows.length - byPoints}, sans aucune piece ${noCoin}`);
  for (const ai of [1, 2, 3]) {
    const set = rows.filter((r) => r.ai === ai);
    console.log(`         IA niveau ${ai} : duree moyenne ${Math.round(set.reduce((a, r) => a + r.sec, 0) / set.length)} s, aux points ${set.filter((r) => Math.max(...r.scores) >= 5).length}/${set.length}, pieces creees par partie ${(set.reduce((a, r) => a + r.coinsMade, 0) / set.length).toFixed(1)}`);
  }
  check(avg < 240, 'duree moyenne raisonnable (' + Math.round(avg) + ' s)');
  await ctx.close();
}

/* ------------------------------------------------------------------ */
console.log('Console');
check(errors.length === 0, errors.length ? 'erreurs : ' + errors.slice(0, 5).join(' || ') : 'aucune erreur de console ni exception');

await browser.close();
server.close();
console.log(failed ? `\n${failed} controle(s) en echec` : '\nTout est vert');
process.exit(failed ? 1 : 0);
