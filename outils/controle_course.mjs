#!/usr/bin/env node
/*
 * Controle de la Course au drapeau : chaque piste, dans les deux sens, courue par des IA ; menu, options,
 * ecran partage a deux, chute, caisses, fin de manche. Chromium invisible et sans son.
 *   node outils/controle_course.mjs [dossier-des-captures]
 */
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire('/home/louisrouanet/outils/arx-playwright/package.json');
const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2];
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (file.endsWith('/')) file += 'index.html';
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', types[path.extname(file)] || 'application/octet-stream');
    res.end(data);
  });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => localStorage.setItem('salle_guide_bataille-champions', JSON.stringify({ main: 1, duel: 1, equipes: 1 })));
await page.goto(base + '?intro=0');
await page.waitForFunction(() => typeof startRace === 'function' && document.readyState === 'complete');
await page.evaluate(() => { window.requestAnimationFrame = () => 0; window.steps = (n) => { for (let i = 0; i < n && gameState === 'playing'; i++) stepSim(); renderFrame(); }; });
let failures = 0;
const check = (ok, label) => { console.log(`  ${ok ? 'ok    ' : 'ECHEC '} ${label}`); if (!ok) failures++; };
const shot = async (name) => { if (outDir) await page.screenshot({ path: path.join(outDir, name + '.png') }); };

console.log('Menu');
await page.evaluate(() => { openTeamSetup('course'); });
check(await page.locator('#eq-race .eq-row').count() === 4 && !(await page.locator('#eq-levels').isVisible()), 'quatre reglages de course, pas de choix d\'arene');
await shot('r1-menu');

console.log('Courses entre IA (chaque piste, les deux sens, trois niveaux)');
for (const track of ['cites', 'cimes', 'hasard4', 'hasard6', 'hasard9']) {
  for (const dir of [1, -1]) {
    const res = [];
    for (const ai of [1, 2, 3]) {
      res.push(await page.evaluate(({ track, dir, ai }) => {
        S.aiLevel = ai;
        teamSetup.mode = 'course'; teamSetup.format = 2;
        teamSetup.slots.forEach((s, i) => { s.who = 'ai'; s.hero = (i * 3 + ai) % HEROES.length; });
        teamSetup.race = { track, dir, rounds: 1, monsters: 1 };
        startTeamMatch();
        let n = 0; let falls = 0; const was = players.map(() => 0);
        while (gameState === 'playing' && n < 60 * 200) {
          stepSim(); n++;
          if (race) players.forEach((p, i) => { if (p.fallen && !was[i]) falls++; was[i] = p.fallen; });
        }
        const best = Math.max(...players.map(raceProgress)) / (race.track.L - 260);
        return { sec: Math.round(race.time / 60), falls, done: gameState === 'gameover', flag: race.time < RACE_LIMIT, best: Math.round(best * 100) };
      }, { track, dir, ai }));
    }
    check(res.every((r) => r.done && r.flag), `${track} sens ${dir} : arrivee au drapeau ` + res.map((r) => `${r.sec} s (${r.falls} chutes, ${r.best} %)`).join(', '));
  }
}

console.log('A deux, chute, caisse, manches');
await page.evaluate(() => { returnToSetup(); teamSetup.format = 1; teamSetup.slots[0].who = 'j1'; teamSetup.slots[1].who = 'j2'; teamSetup.race = { track: 'cites', dir: 1, rounds: 2, monsters: 2 }; startTeamMatch(); steps(60); });
await shot('r2-depart');
check(await page.evaluate(() => race.count > 0 && players[0].x < 200 && raceViews().length === 2), 'compte a rebours, ecran partage en deux moities');
await page.evaluate(() => { steps(140); players[0].x = 2300; players[0].y = 300; players[1].x = 500; steps(20); });
await shot('r3-ecran-partage');
check(await page.evaluate(() => { const p = players[0]; p.check = 1020; p.x = 1260; p.y = H + 60; p.vy = 5; steps(1); const fell = p.fallen > 0; steps(75); return fell && Math.abs(p.x + p.w / 2 - 1020) < 80; }), 'une chute renvoie au dernier fanion');
check(await page.evaluate(() => { const c = race.track.crates[0]; const p = players[0]; openCrate(c, p); return c.wait > 0 && (p.boost > 0 || p.starTimer > 0 || players[1].stunTimer > 0); }), 'une caisse donne un bonus');
check(await page.evaluate(() => { players[0].x = race.track.finish; players[0].y = FLOOR_Y - 42; steps(2); const one = race.score[0] === 1 && gameState === 'playing'; steps(160); return one && race.round === 2 && race.count > 0; }), 'premiere manche gagnee, la seconde repart');
check(await page.evaluate(() => { steps(200); players[0].x = race.track.finish; players[0].y = FLOOR_Y - 42; steps(160); return gameState === 'gameover' && /AZUR GAGNE/.test(document.getElementById('victory-title').textContent); }), 'deux manches : la course est gagnee');
await shot('r4-victoire');
check(await page.evaluate(() => { launchLockUntil = 0; document.getElementById('btn-back-setup').click(); return !race && !document.getElementById('teams-screen').classList.contains('hidden'); }), 'retour aux reglages');
for (const [k, track] of [['r5-cimes', 'cimes'], ['r6-gauche', 'cites']]) {
  await page.evaluate(({ track, k }) => { teamSetup.slots[1].who = 'ai'; teamSetup.race = { track, dir: k === 'r6-gauche' ? -1 : 1, rounds: 1, monsters: 1 }; startTeamMatch(); steps(180 + 200); players[0].x = k === 'r6-gauche' ? 2500 : 2100; players[0].y = FLOOR_Y - 42; steps(2); }, { track, k });
  await shot(k);
}
check(await page.evaluate(() => { startMatch(); const ok = !race && gameState === 'playing'; returnToSetup(); return ok; }), 'un duel apres une course repart normalement');

console.log('Console');
check(errors.length === 0, errors.length ? errors.slice(0, 5).join(' || ') : 'aucune erreur');
await browser.close();
server.close();
console.log(failures ? `\n${failures} controle(s) en echec` : '\nTout est vert');
process.exit(failures ? 1 : 0);
