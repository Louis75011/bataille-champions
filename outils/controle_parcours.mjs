#!/usr/bin/env node
/*
 * Controle du tournoi et de l'aventure (version 5.2), dans un Chromium invisible et sans son (Playwright).
 * Verifie : les ecrans, le tableau a un et deux joueurs, le Champion du Colisee et ses couronnes, les neuf etapes
 * (objectifs, boss, deblocage), la chute et le releve a deux, la manette dans les menus, et aucune erreur de page.
 * Les matchs sont avances pas a pas (stepSim) : les scores sont forces, seuls les boss sont aussi combattus
 * par un petit automate qui n'utilise que les commandes (droite, gauche, saut).
 * Usage : node outils/controle_parcours.mjs [dossier-des-captures]
 */
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire('/home/louisrouanet/outils/arx-playwright/package.json');
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2] ? path.resolve(process.argv[2]) : '';
if (outDir) fs.mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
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

const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.addInitScript(() => {
  const seen = { main: 1, duel: 1, tournoi: 1, 'aventure-0': 1, 'aventure-3': 1, 'aventure-6': 1 };
  localStorage.setItem('salle_guide_bataille-champions', JSON.stringify(seen));
});
await page.goto(base + '?intro=0');
await page.waitForFunction(() => typeof startStage === 'function' && document.readyState === 'complete');
// The page loop is stopped: the test drives the simulation itself
await page.evaluate(() => {
  window.requestAnimationFrame = () => 0;
  window.steps = (n) => { for (let i = 0; i < n && gameState === 'playing'; i++) stepSim(); renderFrame(); };
});
const shot = async (name) => { if (outDir) await page.screenshot({ path: path.join(outDir, name + '.png') }); };
const visible = (id) => page.evaluate((i) => !document.getElementById(i).classList.contains('hidden'), id);

console.log('Titre et ecrans');
check(await page.locator('#btn-adventure').isVisible() && await page.locator('#btn-cup').isVisible(), 'les deux boutons de parcours sont sur le titre');
await shot('01-titre');
await page.click('#btn-adventure');
check(await visible('adv-screen'), "ecran de l'aventure ouvert");
check(await page.locator('#adv-map button:not([disabled])').count() === 1, 'une seule etape ouverte au depart');
await shot('02-carte');
await page.keyboard.press('Escape');
check(await visible('setup-screen') && !(await visible('adv-screen')), 'Echap revient au titre');

console.log('Tournoi');
await page.click('#btn-cup');
await page.click('#btn-cup-go');
check(await page.evaluate(() => cup.rounds[0].length === 8 && cup.rounds[0].filter((f) => f.human).length === 1), 'tableau de huit, un joueur');
await shot('03-tableau');
for (let round = 0; round < 3; round++) {
  await page.click('#btn-cup-go');
  await page.evaluate(() => steps(30));
  if (round === 0) await shot('04-quart');
  await page.evaluate(() => { const me = players.find((p) => !p.isAI); me.score = TARGET_SCORE - 1; awardPoint(me); renderFrame(); });
  await page.evaluate(() => { launchLockUntil = 0; document.getElementById('btn-next-arena').click(); });
}
check(await page.evaluate(() => cup.stage === 'boss'), 'trois victoires menent au Champion');
await shot('05-defi');
await page.click('#btn-cup-go');
check(await page.evaluate(() => players[1].boss && players[1].hearts === 6 && players[1].hero.id === 'champion'), 'le Champion a six couronnes');
check(await page.evaluate(() => { players[1].invulnTimer = 0; damagePlayer(players[1], null); return players[1].hearts === 6; }), 'un monstre ne le blesse pas seul');
check(await page.evaluate(() => { players[1].invulnTimer = 0; damagePlayer(players[1], players[0]); return players[1].hearts === 5; }), 'un monstre lance le blesse');
check(await page.evaluate(() => { awardPoint(players[1]); return players[1].hearts === 6 && players[1].score === 0; }), 'sa piece lui rend une couronne, sans point');
check(await page.evaluate(() => { steps(60 * 19); return gameState !== 'playing' || players[1].hammerTimer >= 0; }), 'le Champion joue dix-neuf secondes sans erreur');
await page.evaluate(() => {
  if (gameState !== 'playing') { launchLockUntil = 0; cupGo(); }
  steps(30);
});
await shot('06-champion');
await page.evaluate(() => { while (gameState === 'playing') awardPoint(players[0]); });
check(await page.evaluate(() => cup.stage === 'won' && Salle.stat(`tournoi_v_${Math.round(S.aiLevel)}`) === 1), 'sacre enregistre');
await shot('07-sacre');
await page.evaluate(() => { launchLockUntil = 0; document.getElementById('btn-back-setup').click(); });
check(await visible('cup-screen'), 'retour au tableau');
// Then two players
await page.click('#btn-cup-go');
await page.waitForSelector('[data-k="cup-n-2"]', { state: 'visible' });
await page.locator('[data-k="cup-n-2"]').dispatchEvent('click');
await page.click('#btn-cup-go');
check(await page.evaluate(() => cup.rounds[0][0].human === 1 && cup.rounds[0][4].human === 2), 'a deux : chacun dans sa moitie');
await page.click('#btn-cup-go');
await page.evaluate(() => { const ai = players.find((p) => p.isAI); ai.score = TARGET_SCORE - 1; awardPoint(ai); });
await page.evaluate(() => { launchLockUntil = 0; document.getElementById('btn-next-arena').click(); });
check(await page.evaluate(() => cup.stage === 'play' && nextCupMatch().a.human === 2), 'J1 elimine, J2 continue');
await page.click('#btn-cup-go');
check(await page.evaluate(() => players[1].name === 'J2' && !players[1].isAI && players[0].isAI), 'J2 seul joue a droite, aux fleches');
await page.evaluate(() => returnToSetup());
await page.evaluate(() => { cup = null; });

console.log('Aventure : objectifs, boss, deblocage');
await page.evaluate(() => { advSave.humans = 2; saveAdventure(); openAdventure(); });
for (let i = 0; i < 10; i++) {
  const r = await page.evaluate((i) => {
    startStage(i);
    steps(20);
    const boss = !!quest.boss;
    let guard = 0;
    while (gameState === 'playing' && guard++ < 400) {
      players.forEach((p) => { p.invulnTimer = 600; });
      if (quest.boss) {
        const b = quest.boss;
        if (b.state !== 'dead') { b.shield = 0; hurtBoss(b); }
      } else if (quest.stage.goal === 'coins') awardPoint(players[0]);
      else if (quest.stage.goal === 'survive') quest.left = 1;
      else spawnCoinFromPipe();
      steps(10);
    }
    return { boss, won: document.getElementById('victory-title').textContent, open: advSave.open };
  }, i);
  check(r.open === Math.min(9, i + 1) && !/TOMB/.test(r.won), `etape ${i + 1}${r.boss ? ' (boss)' : ''} : ${r.won}`);
}
check(await page.evaluate(() => advSave.done === true), "fin de l'aventure enregistree");
await shot('08-fin');
check(await page.evaluate(() => advSave.stars.filter(Boolean).length === 10 && advSave.times.filter(Boolean).length === 10), 'etoiles et temps gardes pour les dix etapes');
await page.evaluate(() => Salle.close());

console.log('Chute, releve, echec');
check(await page.evaluate(() => {
  startStage(0);
  const [a] = players;
  enemies = [];
  a.invulnTimer = 0; a.hearts = 1; questDamage(a);
  const down = a.out > 0;
  players[1].invulnTimer = 9999;
  enemies = [];
  quest.maxEnemies = 0;
  steps(ADV_REVIVE + 5);
  return down && !(a.out > 0) && a.hearts === 1;
}), 'a deux, le heros a terre se releve');
check(await page.evaluate(() => {
  players.forEach((p) => { p.invulnTimer = 0; p.hearts = 1; questDamage(p); });
  return gameState === 'gameover' && /TOMB/.test(document.getElementById('victory-title').textContent);
}), "les deux a terre : l'etape est perdue");
check(await page.evaluate(() => { launchLockUntil = 0; document.getElementById('btn-rematch').click(); return gameState === 'playing' && players.every((p) => p.hearts > 1); }), 'Reessayer repart avec les coeurs pleins');

console.log('Second souffle, coeurs, fureur, reprise, tactile a deux');
check(await page.evaluate(() => {
  advSave.humans = 1; saveAdventure();
  startStage(0);
  const [a] = players;
  a.invulnTimer = 0; a.hearts = 1; questDamage(a);
  const spared = gameState === 'playing' && a.hearts === 1;
  a.invulnTimer = 0; questDamage(a);
  return spared && gameState === 'gameover';
}), 'seul : une chute pardonnee, pas deux');
check(await page.evaluate(() => {
  startStage(0);
  const [a] = players;
  enemies = []; quest.maxEnemies = 0; a.hearts = 2; quest.heartIn = 1;
  stepPickups();
  const born = quest.pickups.length === 1;
  Object.assign(quest.pickups[0], { x: a.x, y: a.y, vx: 0, vy: 0 });
  stepPickups();
  return born && a.hearts === 3 && !quest.pickups.length;
}), 'un coeur sort du tuyau et rend une vie');
check(await page.evaluate(() => {
  startStage(2);
  const b = quest.boss;
  while (!b.fury && b.hp > 0) { b.shield = 0; hurtBoss(b); }
  steps(600);
  return b.fury && b.hp > 0;
}), 'a mi-vie le boss devient furieux, sans erreur');
await page.evaluate(() => { returnToSetup(); advSave.humans = 2; saveAdventure(); cup = null; saveCup(); cupSetup.humans = 1; openCup(); cupGo(); Salle.close(); cupGo(); });
await page.evaluate(() => { const me = players.find((p) => !p.isAI); me.score = TARGET_SCORE - 1; awardPoint(me); });
await page.reload();
await page.waitForFunction(() => typeof startStage === 'function' && document.readyState === 'complete');
await page.evaluate(() => { window.requestAnimationFrame = () => 0; window.steps = (n) => { for (let i = 0; i < n && gameState === 'playing'; i++) stepSim(); renderFrame(); }; });
check(await page.evaluate(() => cup && cup.round === 1 && cup.stage === 'play' && nextCupMatch().a.human === 1 && cup.rounds[1][0] === cup.results[0][0]), 'le tournoi se reprend apres rechargement');
check(await page.evaluate(() => { openCup(); cupGo(); return players[1].isAI && players[1].aiLevel === Math.round(S.aiLevel); }), 'la demie se joue au niveau choisi');
await page.evaluate(() => { returnToSetup(); cup = null; saveCup(); });
{
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const p2 = await phone.newPage();
  p2.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await p2.addInitScript(() => localStorage.setItem('salle_guide_bataille-champions', JSON.stringify({ main: 1, duel: 1, 'aventure-0': 1 })));
  await p2.goto(base + '?intro=0');
  await p2.waitForFunction(() => typeof startStage === 'function' && document.readyState === 'complete');
  for (const [w, h, name] of [[390, 844, '13-tactile-portrait'], [844, 390, '14-tactile-paysage']]) {
    await p2.setViewportSize({ width: w, height: h });
    await p2.evaluate(() => { advSave.humans = 2; startStage(0); });
    await p2.waitForTimeout(400);
    const ok = await p2.evaluate(() => ['touch-left', 'touch-right', 'touch-jump', 'touch2-left', 'touch2-right', 'touch2-jump'].every((id) => {
      const r = document.getElementById(id).getBoundingClientRect();
      return r.width >= 40 && r.left >= 0 && r.right <= window.innerWidth + 1;
    }));
    check(ok, `six boutons tactiles dans l'ecran (${w} x ${h})`);
    if (outDir) await p2.screenshot({ path: path.join(outDir, name + '.png') });
  }
  check(await p2.evaluate(() => { document.getElementById('touch2-right').dispatchEvent(new Event('touchstart', { cancelable: true })); const held = keys.ArrowRight === true; keys.ArrowRight = false; return held; }), 'le bouton du joueur 2 agit');
  check(await p2.evaluate(() => { returnToSetup(); advSave.humans = 1; startStage(0); renderFrame(); return getComputedStyle(document.getElementById('touch2')).display === 'none'; }), 'seul : un seul jeu de boutons');
  await phone.close();
}

console.log('Musiques');
check(await page.evaluate(() => {
  const want = [];
  for (const i of [0, 2, 5, 8]) { startStage(i); want.push(musicWanted()); returnToSetup(); }
  return want.join() === 'marche,singe,lezard,dragon' && musicWanted() === null;
}), 'un theme original pour chaque boss, le silence au titre');
check(await page.evaluate(() => {
  startStage(2);
  Salle.close();
  audio.muted = false;
  const before = musicStep;
  musicTick();
  const played = musicName === 'singe' && musicStep !== before;
  returnToSetup();
  musicTick();
  return played && musicName === null;
}), 'la musique se programme en jeu et cesse au titre (navigateur muet)');
check(await page.evaluate(() => Object.values(MUSIC_THEMES).every((t) => t.melody.length === MUSIC_STEPS && t.bass.length === 8)), 'themes complets');

console.log('Boss combattus aux seules commandes (un joueur, Facile)');
for (const i of [2, 5, 8]) {
  const r = await page.evaluate((i) => {
    advSave.humans = 1; saveAdventure();
    S.aiLevel = 1;
    startStage(i);
    const me = players[0];
    me.isAI = true;
    me.nav = navFor(me.hero); me.navHero = me.hero; me.brain = newBrain();
    // A bot that knows the rule: under the boss to stun it, then onto its head; it jumps over what comes at it
    computeAIInputs = (p) => {
      const b = quest.boss;
      const cx = p.x + p.w / 2;
      const tx = b.x + b.w / 2;
      const feet = b.y + b.h;
      const open = b.state === 'dazed' || b.state === 'rest';
      const danger = quest.shots.some((s) => Math.abs(s.x - cx) < 90 && Math.abs(s.y - (p.y + 20)) < 40)
        || enemies.some((e) => e.state === 'walk' && Math.abs(e.x + e.w / 2 - cx) < 80 && Math.abs(e.y - p.y) < 40);
      const stunned = enemies.find((e) => e.state === 'stunned' && Math.abs(e.y + e.h - (p.y + p.h)) < 20);
      let goal = { x: tx, y: open || Math.abs(feet - (p.y + p.h)) < 4 ? feet : p.y + p.h };
      if (!open && b.state === 'perch') goal = { x: tx, y: Math.min(FLOOR_Y, ...currentLevel.platforms.map((s) => s.y).filter((y) => y > feet + 40)) };
      if (!open && stunned) goal = { x: stunned.x + stunned.w / 2, y: p.y + p.h };
      const step = duelTravel(p, goal);
      let input = step || { left: goal.x < cx - 10, right: goal.x > cx + 10, jump: false };
      const near = Math.abs(tx - cx) < 90;
      if (p.onGround && ((danger && !open) || (near && open && Math.abs(feet - (p.y + p.h)) < 8) || (near && !open && feet < p.y - 20))) input = { ...input, jump: true };
      return input;
    };
    let frames = 0;
    let dazes = 0;
    let was = '';
    while (gameState === 'playing' && frames < 60 * 240) {
      me.hearts = 5; // the test is about reaching the boss, not about surviving
      stepSim();
      if (quest && quest.boss.state === 'dazed' && was !== 'dazed') dazes++;
      was = quest.boss.state;
      frames++;
    }
    renderFrame();
    return { hp: quest.boss.hp, max: quest.boss.maxHp, s: Math.round(frames / 60), dazes };
  }, i);
  console.log(`         ${['', '', 'Gorgulus', '', '', 'Basilic', '', '', 'Ignivolus'][i]} : ${r.max - r.hp}/${r.max} coups portes en ${r.s} s, ${r.dazes} etourdissements`);
  check(r.hp < r.max, `le boss de l'etape ${i + 1} est atteignable`);
}

console.log('Images de jeu');
await page.reload();
await page.waitForFunction(() => typeof startStage === 'function' && document.readyState === 'complete');
await page.evaluate(() => {
  window.requestAnimationFrame = () => 0;
  window.steps = (n) => { for (let i = 0; i < n && gameState === 'playing'; i++) stepSim(); renderFrame(); };
  advSave.humans = 2; saveAdventure();
});
for (const [i, name] of [[0, '09-egouts'], [2, '10-singe'], [5, '11-lezard'], [8, '12-dragon']]) {
  await page.evaluate((i) => { startStage(i); players.forEach((p) => { p.invulnTimer = 0; p.hearts = 5; }); steps(230); players.forEach((p) => { p.invulnTimer = 0; }); renderFrame(); }, i);
  await shot(name);
}

console.log('Console');
check(errors.length === 0, 'aucune erreur' + (errors.length ? ' : ' + errors.slice(0, 5).join(' | ') : ''));
await browser.close();
server.close();
console.log(failed ? `\n${failed} echec(s)` : '\nTout est vert');
process.exit(failed ? 1 : 0);
