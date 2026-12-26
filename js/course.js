/**
 * ============================================================================
 * COURSE AU DRAPEAU, le sixième des nouveaux modes (équipes Azur et Rubis, sur cet appareil).
 * Une longue piste de plusieurs écrans : la première équipe dont un coureur touche le drapeau gagne la manche.
 *
 * Règles : départ au compte de trois ; une chute dans une fosse renvoie au dernier fanion passé ; un saut
 * sur un monstre l'écrase et donne de l'élan, le toucher de côté fait trébucher ; un saut sur la tête d'un
 * adversaire l'étourdit ; les caisses, frappées par dessous, donnent un bonus (élan, étoile ou foudre),
 * les plus forts allant à ceux qui sont derrière. Au bout de trois minutes, le plus avancé l'emporte.
 * Les héros courent presque à la même allure, pour que la course se joue à l'adresse.
 * ============================================================================
 */
// The two courses cross the arenas of the game: each screen takes the decor of one of them, and its ground
// (slippery ice, light gravity of the station). Screens are given as [piece, arena].
const RACE_TRACKS = {
    cites: { name: 'Voie des Cités', screens: [['depart', 0], ['fosses', 6], ['plaine', 1], ['murs', 7], ['pont', 8], ['arrivee', 0]] },
    cimes: { name: 'Voie des Cimes', screens: [['depart', 4], ['hauteurs', 5], ['ressort', 2], ['pont', 3], ['murs', 4], ['arrivee', 5]] },
    hasard4: { name: 'Surprise courte (4 écrans)', length: 4 },
    hasard6: { name: 'Surprise (6 écrans)', length: 6 },
    hasard9: { name: 'Surprise longue (9 écrans)', length: 9 }
};
const RACE_DIRS = { 1: 'Vers la droite ➔', '-1': '⬅ Vers la gauche', 0: 'Au hasard' };
const RACE_ROUNDS = { 1: '1 manche', 2: '2 manches gagnantes', 3: '3 manches gagnantes' };
const RACE_MONSTERS = { 0: 'Sans monstres', 1: 'Quelques monstres', 2: 'Beaucoup de monstres' };
const RACE_LIMIT = 180 * 60;
const RACE_LEDGE_H = 16;

let race = null; // the race in progress

function raceDefaults(o) {
    const pick = (table, v, d) => (v !== undefined && table[v] !== undefined ? Number(v) : d);
    o = o || {};
    return {
        track: RACE_TRACKS[o.track] ? o.track : 'cites', dir: pick(RACE_DIRS, o.dir, 1),
        rounds: pick(RACE_ROUNDS, o.rounds, 2), monsters: pick(RACE_MONSTERS, o.monsters, 1)
    };
}

/* ---------- Track pieces, one screen (960 px) each, written left to right ----------
 * ground: [from, to] stretches of floor; ledges: [x, y, w] crossed from below, landed on from above;
 * walls: [x, w, height] blocks standing on the floor; every piece starts and ends on firm ground.
 */
const RACE_PIECES = {
    depart: { ground: [[0, 960]], ledges: [[520, 484, 200]], boosts: [760] },
    arrivee: { ground: [[0, 960]], ledges: [[140, 484, 180]], walls: [[420, 40, 50]], monsters: [[260, 600]] },
    plaine: { ground: [[0, 960]], ledges: [[320, 470, 260], [640, 370, 160]], crates: [[700, 260]], boosts: [180], monsters: [[240, 560], [600, 900]] },
    fosses: { ground: [[0, 260], [360, 610], [715, 960]], ledges: [[660, 470, 130]], crates: [[470, 440]], monsters: [[380, 590]] },
    murs: { ground: [[0, 960]], walls: [[300, 44, 56], [520, 44, 90], [740, 44, 56]], ledges: [[390, 420, 110]], crates: [[420, 310]], monsters: [[590, 720]] },
    pont: { ground: [[0, 190], [780, 960]], ledges: [[270, 530, 110], [440, 500, 110], [610, 530, 110]], crates: [[470, 390]] },
    hauteurs: { ground: [[0, 960]], ledges: [[220, 484, 130], [390, 390, 320], [760, 484, 130]], boosts: [470], boostY: 390, monsters: [[260, 480], [480, 700], [700, 900]] },
    ressort: { ground: [[0, 520], [660, 960]], springs: [300], ledges: [[400, 330, 300]], crates: [[500, 220], [580, 220]], monsters: [[700, 900]] }
};
const RACE_MIDDLE = ['plaine', 'fosses', 'murs', 'pont', 'hauteurs', 'ressort'];

function buildTrack(cfg) {
    const def = RACE_TRACKS[cfg.track];
    let screens = def.screens;
    if (!screens) {
        const bag = [];
        while (bag.length < def.length - 2) bag.push(...RACE_MIDDLE.slice().sort(() => Math.random() - 0.5));
        const arena = () => Math.floor(Math.random() * LEVELS.length);
        screens = ['depart', ...bag.slice(0, def.length - 2), 'arrivee'].map((name) => [name, arena()]);
    }
    const L = screens.length * W;
    const t = { L, zones: [], ground: [], ledges: [], walls: [], crates: [], springs: [], boosts: [], monsters: [], checks: [] };
    screens.forEach(([name, arena], i) => {
        t.zones.push({ x: i * W, w: W, level: LEVELS[arena] });
        const piece = RACE_PIECES[name];
        const x0 = i * W;
        (piece.ground || []).forEach(([a, b]) => {
            const last = t.ground[t.ground.length - 1];
            if (last && last.x + last.w >= x0 + a) last.w = x0 + b - last.x;
            else t.ground.push({ x: x0 + a, w: b - a });
        });
        (piece.ledges || []).forEach(([x, y, w]) => t.ledges.push({ x: x0 + x, y, w, h: RACE_LEDGE_H }));
        (piece.walls || []).forEach(([x, w, h]) => t.walls.push({ x: x0 + x, y: FLOOR_Y - h, w, h }));
        (piece.crates || []).forEach(([x, y]) => t.crates.push({ x: x0 + x, y, w: 36, h: 32, wait: 0, bump: 0 }));
        (piece.springs || []).forEach((x) => t.springs.push({ x: x0 + x, y: FLOOR_Y - 14, w: 44, h: 14, press: 0 }));
        (piece.boosts || []).forEach((x) => t.boosts.push({ x: x0 + x, y: (piece.boostY || FLOOR_Y) - 8, w: 60, h: 8 }));
        const density = cfg.monsters === 0 ? [] : (cfg.monsters === 2 ? (piece.monsters || []).concat((piece.monsters || []).map(([a, b]) => [a + 60, b])) : (piece.monsters || []));
        density.forEach(([a, b], k) => {
            const red = (i + k) % 3 === 0;
            t.monsters.push({ x: x0 + (k % 2 ? b - 40 : a), y: FLOOR_Y - 30, w: 34, h: 30, min: x0 + a, max: x0 + b, vx: (k % 2 ? -1 : 1) * (red ? 1.7 : 1.1), red, animTimer: 0, state: 'walk', dead: 0 });
        });
        if (i > 0) t.checks.push(x0 + 60);
    });
    // Monsters on a stretch with pits walk on their own side of them
    t.finish = L - 260;
    return t;
}

function mirrorTrack(t) {
    const flip = (o) => { o.x = t.L - o.x - o.w; };
    [t.zones, t.ground, t.ledges, t.walls, t.crates, t.springs, t.boosts].forEach((list) => list.forEach(flip));
    t.monsters.forEach((m) => {
        flip(m);
        [m.min, m.max] = [t.L - m.max, t.L - m.min];
        m.vx = -m.vx;
    });
    t.checks = t.checks.map((x) => t.L - x);
    t.finish = t.L - t.finish;
}

/* ---------- Start and rounds ---------- */
function startRace() {
    if (onlineRole) return;
    audio.init();
    const cfg = teamSetup;
    const opts = raceDefaults(cfg.race);
    currentLevelIndex = cfg.level < 0 ? Math.floor(Math.random() * LEVELS.length) : cfg.level;
    currentLevel = buildLevel(currentLevelIndex, -1);
    GRAVITY = 0.52 * S.gravity;
    teamMatch = null;
    cupMatch = null;
    quest = null;
    resetRecordRound();
    enemies = []; coins = []; stars = []; hammers = []; particles = []; floatingTexts = []; brickBumps = []; evQueue = [];
    powBlock = { x: -100, y: -100, w: 0, h: 0, charges: 0, bumpTimer: 0 };
    race = { opts, score: [0, 0], round: 0, level: Math.round(S.aiLevel) };
    players = activeSlots().map((i) => {
        const slot = cfg.slots[i];
        const p = createPlayer(i + 1, slot.hero, 0, 1, TEAM_INFO[i % 2].skin);
        Object.assign(p, { team: i % 2, ctrl: slot.who, isAI: slot.who === 'ai', remote: false, name: slot.who === 'ai' ? 'IA' : slot.who.toUpperCase() });
        return p;
    });
    newRound();
    frameCount = 0;
    screenShake = 0;
    lastTs = 0;
    accMs = 0;
    gameState = 'playing';
    ['setup-screen', 'teams-screen', 'victory-overlay'].forEach((id) => document.getElementById(id).classList.add('hidden'));
    document.getElementById('game-screen').classList.remove('hidden');
    document.getElementById('btn-menu-return').classList.remove('hidden');
    document.getElementById('hud-p2-keys').style.display = players.some((p) => p.ctrl === 'j2') ? 'block' : 'none';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.scrollTo(0, 0);
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    gameLoop();
}

function newRound() {
    const track = buildTrack(race.opts);
    const dir = race.opts.dir || (Math.random() < 0.5 ? -1 : 1);
    if (dir < 0) mirrorTrack(track);
    Object.assign(race, { track, dir, round: race.round + 1, count: 3 * 60, time: 0, over: 0, winner: null, message: '', messageTimer: 0, cams: [] });
    players.forEach((p, i) => {
        const back = 70 + Math.floor(i / 2) * 46 + (i % 2) * 23;
        Object.assign(p, {
            x: dir > 0 ? 40 + back : track.L - 40 - back - p.w, y: FLOOR_Y - p.h, vx: 0, vy: 0, facing: dir, onGround: true,
            stunTimer: 0, dazeTimer: 0, invulnTimer: 0, starTimer: 0, boost: 0, fallen: 0, check: null, aiCmd: null
        });
    });
}

const raceZone = (x) => (race.track.zones.find((z) => x >= z.x && x < z.x + z.w) || race.track.zones[0]).level;
const raceSay = (text) => { race.message = text; race.messageTimer = 120; };
// Distance run toward the flag, the same measure in both directions
const raceProgress = (p) => (race.dir > 0 ? p.x : race.track.L - p.x - p.w);

/* ---------- Physics of a runner ---------- */
// Speeds and jumps of the heroes, brought close to one another
function runnerStats(p) {
    const ai = p.isAI ? [1, 0.86, 0.94, 1][race.level] || 0.94 : 1;
    let speed = (4.6 + (p.hero.speed - 4.6) * 0.25) * S.playerSpeed * ai;
    if (p.boost > 0) speed *= 1.4;
    if (p.starTimer > 0) speed *= 1.2;
    const jump = -Math.max(11.9, 11.9 + (-p.hero.jumpForce - 11.9) * 0.4) * S.jumpPower;
    return { speed, jump };
}

// Moves one body through the track. Shared by the runners and by the AI, which tries its moves in advance.
function raceMove(b, dir, jump, stats) {
    const t = race.track;
    const out = { jumped: false, spring: false, crate: null, fell: false };
    const zone = raceZone(b.x + b.w / 2);
    const ice = zone.friction > 0.93;
    if (dir) { b.vx += dir * (ice ? 0.45 : 0.9); b.facing = dir; }
    else b.vx *= ice ? 0.96 : 0.8;
    b.vx = Math.max(-stats.speed, Math.min(stats.speed, b.vx));
    if (jump && b.onGround) { b.vy = stats.jump; b.onGround = false; out.jumped = true; }
    b.vy = Math.min(13, b.vy + GRAVITY * (zone.gravity || 1));

    b.x = Math.max(0, Math.min(t.L - b.w, b.x + b.vx));
    for (const w of t.walls) {
        if (checkAABB(b, w)) {
            b.x = b.x + b.w / 2 < w.x + w.w / 2 ? w.x - b.w : w.x + w.w;
            b.vx = 0;
        }
    }

    const prevBottom = b.y + b.h;
    b.y += b.vy;
    b.onGround = false;
    const land = (top) => { b.y = top - b.h; b.vy = 0; b.onGround = true; };
    const cx = b.x + b.w / 2;
    if (b.vy >= 0) {
        for (const l of t.ledges) if (b.x + b.w > l.x && b.x < l.x + l.w && prevBottom <= l.y + 1 && b.y + b.h >= l.y) land(l.y);
        for (const w of t.walls) if (b.x + b.w > w.x && b.x < w.x + w.w && prevBottom <= w.y + 1 && b.y + b.h >= w.y) land(w.y);
    }
    for (const c of t.crates) {
        if (!checkAABB(b, c)) continue;
        if (b.vy < 0 && b.y >= c.y + c.h - 16) { b.y = c.y + c.h; b.vy = 2; out.crate = c; }
        else if (b.vy >= 0 && prevBottom <= c.y + 10) land(c.y);
    }
    if (b.y + b.h >= FLOOR_Y && prevBottom <= FLOOR_Y + 1 && t.ground.some((g) => cx >= g.x && cx <= g.x + g.w)) land(FLOOR_Y);
    if (b.vy >= 0) {
        for (const s of t.springs) {
            if (checkAABB(b, s)) { b.y = s.y - b.h; b.vy = -18; b.onGround = false; out.spring = true; s.press = 12; }
        }
    }
    if (b.y > H + 40) out.fell = true;
    return out;
}

/* ---------- Commands ---------- */
function raceHumanInput(p) {
    const has = (who) => players.some((q) => q.ctrl === who);
    if (p.ctrl === 'j1') {
        const pd = padNow[0];
        const arrows = !has('j2');
        return {
            left: !!(keys.KeyA || keys.KeyQ || (arrows && keys.ArrowLeft) || (pd && pd.l)),
            right: !!(keys.KeyD || (arrows && keys.ArrowRight) || (pd && pd.r)),
            jump: !!(keys.KeyW || keys.KeyZ || keys.Space || (arrows && (keys.ArrowUp || keys.Enter)) || (pd && pd.j))
        };
    }
    const pd = padNow[1] || (has('j1') ? null : padNow[0]);
    return {
        left: !!(keys.ArrowLeft || (pd && pd.l)),
        right: !!(keys.ArrowRight || (pd && pd.r)),
        jump: !!(keys.ArrowUp || keys.Enter || (pd && pd.j))
    };
}

// Tries a move in advance: where does it end? Returns the ground gained, or null for a fall
function raceTry(p, stats, plan, frames) {
    const b = { x: p.x, y: p.y, w: p.w, h: p.h, vx: p.vx, vy: p.vy, facing: p.facing, onGround: p.onGround };
    const start = raceProgress(b);
    const springs = race.track.springs.map((s) => s.press);
    // Followed until the feet are on something again: a step into the void is not a good move
    let fell = false;
    for (let f = 0; f < frames + 90; f++) {
        const step = plan(f);
        const air = !b.onGround;
        const out = raceMove(b, step.dir, step.jump, stats);
        if (out.fell) { fell = true; break; }
        if (b.onGround && ((air && f > 4) || f >= frames)) break;
    }
    race.track.springs.forEach((s, i) => { s.press = springs[i]; });
    return fell ? null : raceProgress(b) - start + (b.onGround ? 0 : -20) + (FLOOR_Y - b.y - b.h) * 0.15;
}

function raceAI(p, stats) {
    const d = race.dir;
    const plans = p.onGround
        ? [
            { dir: d, jump: false, frames: 16, plan: () => ({ dir: d, jump: false }), bias: 12 },
            { dir: d, jump: true, frames: 70, plan: (f) => ({ dir: d, jump: f === 0 }), bias: 0 },
            { dir: d, jump: true, frames: 70, plan: (f) => ({ dir: f < 30 ? d : 0, jump: f === 0 }), bias: -5, later: true },
            { dir: -d, jump: false, frames: 16, plan: () => ({ dir: -d, jump: false }), bias: -60 },
            { dir: 0, jump: false, frames: 10, plan: () => ({ dir: 0, jump: false }), bias: -30 }
        ]
        : [d, 0, -d].map((dir, i) => ({ dir, jump: false, frames: 80, plan: () => ({ dir, jump: false }), bias: -i * 8 }));
    // A monster just ahead on the same floor: jump on it
    const threat = p.onGround && race.track.monsters.some((m) => !m.dead && Math.abs(m.y + m.h - p.y - p.h) < 20
        && (m.x - p.x) * d > 0 && (m.x - p.x) * d < 78);
    let best = null;
    plans.forEach((c) => {
        const gain = raceTry(p, stats, c.plan, c.frames);
        if (gain === null) return;
        // Jumping is compared over the same time as walking
        let score = (c.jump ? gain * 0.3 : gain) + c.bias + (threat && c.jump ? 80 : 0);
        if (c.jump && gain < 40) score -= 40;
        if (!best || score > best.score) best = { score, c };
    });
    const c = best ? best.c : plans[0];
    return { left: c.dir < 0, right: c.dir > 0, jump: c.jump };
}

/* ---------- One step of the race ---------- */
function raceStep() {
    const r = race;
    const t = r.track;
    if (r.messageTimer > 0) r.messageTimer--;
    if (screenShake > 0) screenShake--;
    updateEffectsOnly();
    if (r.count > 0) {
        if (r.count % 60 === 0) audio.blip();
        if (--r.count === 0) { audio.pipe(); raceSay('PARTEZ !'); }
        return;
    }
    if (r.over > 0) {
        if (--r.over === 0) {
            const need = r.opts.rounds;
            if (r.winner === null || r.score[r.winner] >= need || need === 1) endRace();
            else newRound();
        }
        return;
    }
    r.time++;
    t.crates.forEach((c) => { if (c.wait > 0) c.wait--; if (c.bump > 0) c.bump--; });
    t.springs.forEach((s) => { if (s.press > 0) s.press--; });
    t.monsters.forEach((m) => {
        if (m.dead > 0) { m.dead--; return; }
        m.animTimer += 0.2;
        m.x += m.vx;
        const blocked = t.walls.some((w) => checkAABB(m, w)) || !t.ground.some((g) => m.x + m.w / 2 >= g.x && m.x + m.w / 2 <= g.x + g.w);
        if (m.x < m.min || m.x + m.w > m.max || blocked) { m.x -= m.vx; m.vx = -m.vx; }
    });
    for (const p of players) runnerStep(p);
    // Flag
    const first = players.filter((p) => !p.fallen && (r.dir > 0 ? p.x + p.w / 2 >= t.finish : p.x + p.w / 2 <= t.finish))
        .sort((a, b) => raceProgress(b) - raceProgress(a))[0];
    if (first) roundWon(first.team, first);
    else if (r.time >= RACE_LIMIT) {
        const lead = players.slice().sort((a, b) => raceProgress(b) - raceProgress(a));
        const tie = lead.find((p) => p.team !== lead[0].team);
        roundWon(tie && Math.abs(raceProgress(tie) - raceProgress(lead[0])) < 8 ? null : lead[0].team, lead[0]);
    }
}

function runnerStep(p) {
    const t = race.track;
    if (p.invulnTimer > 0) p.invulnTimer--;
    if (p.starTimer > 0) p.starTimer--;
    if (p.boost > 0) p.boost--;
    if (p.fallen > 0) {
        if (--p.fallen === 0) {
            const x = p.check === null ? (race.dir > 0 ? 60 : t.L - 90) : p.check - p.w / 2;
            Object.assign(p, { x, y: FLOOR_Y - p.h - 60, vx: 0, vy: 0, facing: race.dir, onGround: false, invulnTimer: 90 });
        }
        return;
    }
    const stats = runnerStats(p);
    let cmd;
    if (p.stunTimer > 0) { p.stunTimer--; cmd = { left: false, right: false, jump: false }; }
    else if (p.isAI) {
        const every = [1, 5, 2, 1][race.level] || 2;
        if (!p.aiCmd || p.onGround || race.time % every === 0) p.aiCmd = raceAI(p, stats);
        cmd = p.aiCmd;
    } else cmd = raceHumanInput(p);
    p.prevBottom = p.y + p.h;
    const out = raceMove(p, (cmd.right ? 1 : 0) - (cmd.left ? 1 : 0), cmd.jump, stats);
    if (out.jumped) audio.jump();
    if (out.spring) audio.stun();
    if (out.crate) openCrate(out.crate, p);
    if (Math.abs(p.vx) > 0.4) p.animFrame += 0.25;
    else p.animFrame = 0;
    if (out.fell) {
        p.fallen = 70;
        audio.hurt();
        if (!p.isAI) raceSay(`${p.name} est tombé : retour au fanion`);
        return;
    }
    t.checks.forEach((x) => {
        const passed = race.dir > 0 ? p.x + p.w / 2 >= x : p.x + p.w / 2 <= x;
        const further = p.check === null || (x - p.check) * race.dir > 0;
        if (passed && further && p.onGround) p.check = x;
    });
    if (t.boosts.some((b) => checkAABB(p, b))) p.boost = Math.max(p.boost, 45);

    for (const m of t.monsters) {
        if (m.dead > 0 || !checkAABB(p, m)) continue;
        const stomp = p.vy > 0 && p.prevBottom <= m.y + 12;
        if (stomp || p.starTimer > 0) {
            m.dead = 10 * 60;
            if (stomp) { p.vy = -8; p.boost = Math.max(p.boost, 50); }
            addParticles(m.x + m.w / 2, m.y + m.h / 2, '#4ade80', 10, 3);
            audio.kick();
        } else if (p.invulnTimer === 0) {
            trip(p, p.x < m.x ? -1 : 1, 40);
        }
    }
    for (const q of players) {
        if (q === p || q.team === p.team || q.fallen > 0 || !checkAABB(p, q)) continue;
        const stomp = p.vy > 0 && p.prevBottom <= q.y + 14;
        if (q.invulnTimer === 0 && q.starTimer === 0 && (stomp || p.starTimer > 0)) {
            trip(q, p.x < q.x ? 1 : -1, 45);
            if (stomp) p.vy = -8;
        }
    }
}

function trip(p, push, frames) {
    p.stunTimer = frames;
    p.invulnTimer = frames + 60;
    p.vx = push * 4;
    p.vy = -4;
    p.onGround = false;
    p.boost = 0;
    screenShake = 6;
    audio.hurt();
    addFloatingText(p.x, p.y - 24, 'OUPS !', '#fca5a5');
}

// The further behind the runner is, the better the crate
function openCrate(c, p) {
    c.bump = 12;
    audio.bump();
    if (c.wait > 0) return;
    c.wait = 8 * 60;
    const lead = Math.max(...players.filter((q) => q.team !== p.team).map(raceProgress));
    const behind = lead - raceProgress(p) > 320;
    const roll = Math.random();
    const gift = behind ? (roll < 0.35 ? 'etoile' : (roll < 0.7 ? 'foudre' : 'elan')) : (roll < 0.1 ? 'etoile' : 'elan');
    if (gift === 'elan') { p.boost = 4 * 60; audio.coin(); addFloatingText(p.x, p.y - 24, 'ÉLAN !', '#fde047'); }
    else if (gift === 'etoile') { p.starTimer = 6 * 60; audio.star(); addFloatingText(p.x, p.y - 24, 'ÉTOILE !', '#f0abfc'); }
    else {
        audio.pow();
        players.filter((q) => q.team !== p.team && q.starTimer === 0 && !q.fallen).forEach((q) => trip(q, 0, 50));
        raceSay(`Foudre de l'équipe ${TEAM_INFO[p.team].name} !`);
    }
}

function roundWon(team, p) {
    const r = race;
    r.winner = team;
    r.over = 150;
    if (team === null) { raceSay('Ex aequo !'); return; }
    r.score[team]++;
    audio.win();
    addParticles(p.x + p.w / 2, p.y, TEAM_INFO[team].color, 40, 6);
    r.message = `${TEAM_INFO[team].name.toUpperCase()} TOUCHE LE DRAPEAU !`;
    r.messageTimer = 150;
}

function endRace() {
    const [a, b] = race.score;
    const w = a === b ? null : (a > b ? 0 : 1);
    endScreen(
        w === null ? 'MATCH NUL' : `L'ÉQUIPE ${TEAM_INFO[w].name.toUpperCase()} GAGNE LA COURSE !`,
        w === null ? 'text-amber-300' : (w === 0 ? 'text-sky-400' : 'text-rose-400'),
        `Manches : Azur ${a} - ${b} Rubis`,
        null, 'Nouvelle course ↻', 'Réglages de l\'équipe'
    );
}

/* ---------- Drawing ---------- */
// One window on the track: its place on the canvas, its zoom, the runner it follows
function raceViews() {
    const humans = players.filter((p) => !p.isAI).sort((a, b) => a.ctrl.localeCompare(b.ctrl));
    const leader = players.slice().sort((a, b) => raceProgress(b) - raceProgress(a))[0];
    // Two players on one screen: each one has a half, so that nobody is left out of the picture
    if (humans.length === 2) return humans.map((p, i) => ({ p, x0: 0, y0: i * (H / 2), vw: W, vh: H / 2, zoom: 0.75 }));
    return [{ p: humans[0] || leader, x0: 0, y0: 0, vw: W, vh: H, zoom: 1 }];
}

function drawTrack(camX, viewW) {
    const t = race.track;
    const seen = (o) => o.x + o.w > camX - 40 && o.x < camX + viewW + 40;
    // Sky and painted background, one screen for each arena crossed
    t.zones.filter(seen).forEach((z) => {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, z.level.bgTop);
        grad.addColorStop(1, z.level.bgBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(z.x, 0, z.w + 1, H + 40);
        ctx.save();
        ctx.beginPath();
        ctx.rect(z.x, 0, z.w, H);
        ctx.clip();
        ctx.translate(z.x, 0);
        drawBackdrop(z.level.backdrop);
        ctx.restore();
    });
    const block = (o, lv, seams) => {
        ctx.fillStyle = lv.brickColor;
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.fillStyle = lv.brickHighlight;
        ctx.fillRect(o.x, o.y, o.w, 4);
        ctx.fillStyle = lv.brickShadow;
        ctx.fillRect(o.x, o.y + o.h - 4, o.w, 4);
        for (let x = o.x + seams; x < o.x + o.w; x += seams) ctx.fillRect(x, o.y + 4, 1.5, o.h - 8);
    };
    t.zones.filter(seen).forEach((z) => {
        t.ground.forEach((g) => {
            const x = Math.max(g.x, z.x);
            const w = Math.min(g.x + g.w, z.x + z.w) - x;
            if (w > 0) block({ x, y: FLOOR_Y, w, h: H - FLOOR_Y + 40 }, z.level, 32);
        });
    });
    t.ledges.filter(seen).concat(t.walls.filter(seen)).forEach((o) => block(o, raceZone(o.x + o.w / 2), 24));
    t.boosts.filter(seen).forEach((b) => {
        ctx.fillStyle = '#fde047';
        const d = race.dir;
        for (let k = 0; k < 3; k++) {
            const x = b.x + 8 + k * 18 + ((race.time / 3) % 8) * d;
            ctx.beginPath();
            ctx.moveTo(x - 5 * d, b.y - 6); ctx.lineTo(x + 6 * d, b.y + 1); ctx.lineTo(x - 5 * d, b.y + 8);
            ctx.closePath();
            ctx.fill();
        }
    });
    t.springs.filter(seen).forEach((s) => {
        const h = s.press > 0 ? 6 : 14;
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(s.x + 8, FLOOR_Y - h, s.w - 16, h);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(s.x, FLOOR_Y - h - 6, s.w, 6);
    });
    t.crates.filter(seen).forEach((c) => {
        const y = c.y - (c.bump > 6 ? 6 : 0);
        ctx.fillStyle = c.wait > 0 ? '#475569' : '#d97706';
        ctx.fillRect(c.x, y, c.w, c.h);
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x, y, c.w, c.h);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(c.wait > 0 ? '·' : '?', c.x + c.w / 2, y + 24);
    });
    // Checkpoint pennants and the finish flag
    t.checks.forEach((x) => {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x - 2, FLOOR_Y - 54, 4, 54);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.moveTo(x, FLOOR_Y - 54); ctx.lineTo(x + 20 * race.dir, FLOOR_Y - 46); ctx.lineTo(x, FLOOR_Y - 38); ctx.fill();
    });
    const fx = t.finish;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(fx - 3, 180, 6, FLOOR_Y - 180);
    for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 4; j++) {
            ctx.fillStyle = (i + j) % 2 ? '#0f172a' : '#f8fafc';
            ctx.fillRect(fx + (race.dir > 0 ? i * 14 + 3 : -(i + 1) * 14 - 3), 186 + j * 14, 14, 14);
        }
    }
    t.monsters.filter((m) => !m.dead && seen(m)).forEach((m) => {
        ctx.save();
        ctx.translate(m.x + m.w / 2, m.y + m.h / 2);
        ctx.scale(m.vx < 0 ? -1 : 1, 1);
        drawTurtle(m);
        ctx.restore();
    });
}

function drawRace() {
    const r = race;
    const t = r.track;
    r.cams.length = 0;
    raceViews().forEach((v, i) => {
        const vw = v.vw / v.zoom;
        const vh = v.vh / v.zoom;
        // The camera looks ahead of the runner, in the direction of the race
        const want = v.p.x + v.p.w / 2 - vw * (r.dir > 0 ? 0.35 : 0.65);
        const camX = Math.max(0, Math.min(t.L - vw, want));
        const camY = Math.max(0, Math.min(H - vh, v.p.y - vh * 0.55));
        r.cams[i] = { camX, camY, view: v };
        ctx.save();
        ctx.beginPath();
        ctx.rect(v.x0, v.y0, v.vw, v.vh);
        ctx.clip();
        ctx.fillStyle = '#020617';
        ctx.fillRect(v.x0, v.y0, v.vw, v.vh);
        ctx.translate(v.x0, v.y0);
        ctx.scale(v.zoom, v.zoom);
        ctx.translate(-camX, -camY);
        drawTrack(camX, vw);
        players.forEach((p) => {
            if (p.fallen > 0) return;
            const inv = p.invulnTimer;
            if (p.stunTimer === 0) p.invulnTimer = 0;
            drawHero(p);
            p.invulnTimer = inv;
        });
        drawCoinsAndFX();
        ctx.restore();
    });
    if (r.cams.length === 2) {
        ctx.fillStyle = '#0b0f19';
        ctx.fillRect(0, H / 2 - 3, W, 6);
    }
    drawRaceHUD();
}

function drawRaceHUD() {
    const r = race;
    const t = r.track;
    ctx.save();
    ctx.fillStyle = 'rgba(2,6,23,.72)';
    ctx.fillRect(0, 0, W, 46);
    ctx.font = '12px "Press Start 2P", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAM_INFO[0].color;
    ctx.fillText(`AZUR ${r.score[0]}`, 14, 28);
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAM_INFO[1].color;
    ctx.fillText(`${r.score[1]} RUBIS`, W - 14, 28);
    // Map of the track: every runner and the flag
    const x0 = 190;
    const span = W - 380;
    ctx.fillStyle = '#475569';
    ctx.fillRect(x0, 22, span, 4);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x0 + (t.finish / t.L) * span - 2, 10, 4, 28);
    players.forEach((p, i) => {
        const x = x0 + ((p.x + p.w / 2) / t.L) * span;
        ctx.fillStyle = TEAM_INFO[p.team].color;
        ctx.beginPath();
        ctx.arc(x, 17 + (i % 2) * 14, p.isAI ? 4 : 6, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    if (r.count > 0) {
        ctx.font = '84px "Press Start 2P", monospace';
        ctx.fillText(String(Math.ceil(r.count / 60)), W / 2, H / 2 + 30);
        ctx.font = '13px "Press Start 2P", monospace';
        ctx.fillText(r.dir > 0 ? 'COUREZ VERS LA DROITE ➔' : '⬅ COUREZ VERS LA GAUCHE', W / 2, H / 2 + 70);
    } else if (r.messageTimer > 0) {
        ctx.font = '16px "Press Start 2P", monospace';
        ctx.fillText(r.message, W / 2, 76);
    }
    ctx.restore();
}
