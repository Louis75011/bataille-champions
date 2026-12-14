/**
 * ============================================================================
 * TEAM MODES: "Défense de zone" and "Capture du drapeau", 1v1 or 2v2, local only
 * Rules, setup screen and drawing. Movement and monsters are those of the duel.
 * ============================================================================
 */
const TEAM_KEY = 'bataille-champions-equipes-v1';
const TEAM_INFO = [
    { name: 'Azur', color: '#38bdf8', dark: '#0c4a6e', skin: 5 },
    { name: 'Rubis', color: '#fb7185', dark: '#881337', skin: 3 }
];
const TEAM_MODES = {
    zone: {
        name: 'Défense de zone', target: 40, seconds: 180,
        desc: 'Soyez seuls dans la zone : 1 point par seconde. À deux équipes dedans, personne ne marque. La zone se déplace. Premier à 40, ou le meilleur score après 3 minutes.'
    },
    flag: {
        name: 'Capture du drapeau', target: 3, seconds: 240,
        desc: 'Rapportez le drapeau adverse à votre base pendant que le vôtre y est. Un porteur touché le lâche. Premier à 3, ou le meilleur score après 4 minutes.'
    }
};
const OVERTIME_SECONDS = 60;
const RESPAWN_FRAMES = 120;
const SPAWN_SHIELD = 90;
const DAZE_FRAMES = 65;
const DAZE_SHIELD = 60;
const ZONE_FRAMES = 25 * 60;
const ZONE_HEIGHT = 90;
const FLAG_RETURN_FRAMES = 6 * 60;
const POW_RECHARGE_FRAMES = 30 * 60;

/* ----- Setup, remembered in the browser ----- */
function loadTeamSetup() {
    const setup = {
        mode: 'zone', format: 1, level: 0,
        slots: [{ who: 'j1', hero: 0 }, { who: 'ai', hero: 1 }, { who: 'ai', hero: 3 }, { who: 'ai', hero: 6 }]
    };
    try {
        const o = JSON.parse(localStorage.getItem(TEAM_KEY) || 'null');
        if (o && typeof o === 'object') {
            if (TEAM_MODES[o.mode]) setup.mode = o.mode;
            setup.format = o.format === 2 ? 2 : 1;
            setup.level = Math.max(-1, Math.min(LEVELS.length - 1, o.level | 0));
            const taken = new Set();
            setup.slots.forEach((slot, i) => {
                const s = Array.isArray(o.slots) ? o.slots[i] : null;
                if (!s) return;
                slot.who = ['j1', 'j2'].includes(s.who) && !taken.has(s.who) ? s.who : 'ai';
                taken.add(slot.who);
                slot.hero = Math.max(0, Math.min(HEROES.length - 1, s.hero | 0));
            });
        }
    } catch (e) { /* storage unavailable */ }
    return setup;
}
let teamSetup = loadTeamSetup();
function saveTeamSetup() {
    try { localStorage.setItem(TEAM_KEY, JSON.stringify(teamSetup)); } catch (e) { /* storage unavailable */ }
}
const activeSlots = () => (teamSetup.format === 2 ? [0, 1, 2, 3] : [0, 1]);

// A player sits in one place only; the previous one goes back to the AI
function seat(index, who) {
    if (who !== 'ai') {
        const other = teamSetup.slots.find((s, i) => i !== index && s.who === who);
        if (other) other.who = teamSetup.slots[index].who;
    }
    teamSetup.slots[index].who = who;
}

function renderTeamSetup() {
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    const keyboardFocus = document.activeElement && document.activeElement.classList.contains('nav-focus');
    const chip = (key, label, on, pick) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'eq-chip' + (on ? ' on' : '');
        b.dataset.k = key;
        b.textContent = label;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.onclick = () => { pick(); saveTeamSetup(); audio.bump(); renderTeamSetup(); };
        return b;
    };
    const fill = (id, items) => {
        const el = document.getElementById(id);
        el.textContent = '';
        items.forEach((item) => el.appendChild(item));
    };
    fill('eq-modes', Object.entries(TEAM_MODES).map(([id, m]) => chip('mode-' + id, m.name, teamSetup.mode === id, () => { teamSetup.mode = id; })));
    document.getElementById('eq-mode-desc').textContent = TEAM_MODES[teamSetup.mode].desc;
    fill('eq-formats', [1, 2].map((n) => chip('format-' + n, `${n} contre ${n}`, teamSetup.format === n, () => { teamSetup.format = n; })));
    const arenas = [...LEVELS.map((l, i) => [i, l.name.replace(/^\d+\.\s*/, '')]), [-1, '🎲 Au hasard']];
    fill('eq-levels', arenas.map(([i, name]) => chip('level-' + i, name, teamSetup.level === i, () => { teamSetup.level = i; })));

    const teams = document.getElementById('eq-teams');
    teams.textContent = '';
    TEAM_INFO.forEach((info, team) => {
        const box = document.createElement('div');
        box.className = 'eq-team';
        box.style.borderColor = info.color;
        const title = document.createElement('h4');
        title.style.color = info.color;
        title.textContent = 'ÉQUIPE ' + info.name.toUpperCase();
        box.appendChild(title);
        activeSlots().filter((i) => i % 2 === team).forEach((i) => {
            const slot = teamSetup.slots[i];
            const row = document.createElement('div');
            row.className = 'eq-slot';
            const who = document.createElement('div');
            who.className = 'eq-row';
            [['j1', 'Joueur 1'], ['j2', 'Joueur 2'], ['ai', 'IA']].forEach(([id, label]) => {
                who.appendChild(chip(`who-${i}-${id}`, label, slot.who === id, () => seat(i, id)));
            });
            const line = document.createElement('div');
            line.className = 'eq-hero';
            const turn = (step) => () => { slot.hero = (slot.hero + step + HEROES.length) % HEROES.length; };
            const prev = chip(`prev-${i}`, '◀', false, turn(-1));
            prev.setAttribute('aria-label', 'Héros précédent');
            const next = chip(`next-${i}`, '▶', false, turn(1));
            next.setAttribute('aria-label', 'Héros suivant');
            const name = document.createElement('span');
            name.textContent = `${HEROES[slot.hero].icon} ${HEROES[slot.hero].name}`;
            const role = document.createElement('small');
            role.textContent = HEROES[slot.hero].role;
            name.appendChild(role);
            line.append(prev, name, next);
            row.append(who, line);
            box.appendChild(row);
        });
        teams.appendChild(box);
    });

    fill('eq-difficulty', [1, 2, 3].map((n) => chip('ai-' + n, LEVEL_LONG[n], Math.round(S.aiLevel) === n, () => {
        S.aiLevel = n;
        saveSettings();
        renderSettingsUI();
    })));
    document.getElementById('eq-controls').textContent =
        'J1 : Q D, Z ou Espace, manette 1 ou boutons tactiles. J2 : flèches et Entrée, ou manette 2 (pas de tactile). ' +
        'Attaquer : sautez sur la tête (K.O.), ou frappez sous la brique pour étourdir puis touchez. ' +
        'Égalité au temps : une minute de plus, le prochain point gagne, sinon match nul.';

    if (focused && keyboardFocus) {
        const again = document.querySelector(`#teams-screen [data-k="${focused}"]`);
        if (again) markNav(again);
    }
}

function openTeamSetup(mode) {
    if (onlineRole) return;
    if (TEAM_MODES[mode]) teamSetup.mode = mode;
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('teams-screen').classList.remove('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    renderTeamSetup();
    window.scrollTo(0, 0);
}
function closeTeamSetup() {
    document.getElementById('teams-screen').classList.add('hidden');
    document.getElementById('setup-screen').classList.remove('hidden');
    renderSetupUI();
    window.scrollTo(0, 0);
}
function renderTeamEntry() {
    const online = !!onlineRole;
    document.querySelectorAll('[data-team-mode]').forEach((b) => { b.disabled = online; });
    document.getElementById('team-entry-note').textContent = online
        ? 'Quittez le duel en ligne pour jouer en équipe : ces modes ne se jouent pas en ligne.'
        : '1 contre 1 ou 2 contre 2, avec ou sans IA, sur cet appareil uniquement (pas en ligne).';
}
function initTeamUI() {
    document.querySelectorAll('[data-team-mode]').forEach((b) => {
        b.onclick = () => { audio.coin(); openTeamSetup(b.dataset.teamMode); };
    });
    document.getElementById('btn-teams-back').onclick = closeTeamSetup;
    document.getElementById('btn-teams-start').onclick = () => startTeamMatch();
    document.getElementById('btn-team-title').onclick = () => returnToSetup();
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape' && !e.repeat && teamSetupOpen() && !Salle.isOpen()) {
            e.preventDefault();
            closeTeamSetup();
        }
    });
}

/* ----- Match ----- */

// Mirrored pair of platforms every fighter can reach, as far apart as possible (the arena wraps)
function pickBases(surfaces, common) {
    let best = { score: 0, left: 0, right: 0, x: 240 };
    surfaces.forEach((s, i) => {
        if (!i || !common.has(i) || s.w < 100 || s.x + s.w / 2 >= W / 2) return;
        const j = surfaces.findIndex((t, k) => k && t.y === s.y && t.w === s.w && t.x === W - s.x - s.w);
        if (j < 0 || !common.has(j)) return;
        const x = Math.max(s.x + 40, Math.min(s.x + s.w - 40, 240));
        const apart = Math.min(2 * x, W - 2 * x);
        const score = apart + (FLOOR_Y - s.y) * 0.5;
        if (apart >= 300 && score > best.score) best = { score, left: i, right: j, x };
    });
    return [
        { surface: best.left, x: best.x, y: surfaces[best.left].y },
        { surface: best.right, x: W - best.x, y: surfaces[best.right].y }
    ];
}
function zoneSpots(surfaces, common, bases) {
    const spots = [240, 480, 720].map((x) => ({ surface: 0, x, y: FLOOR_Y, half: 85 }));
    surfaces.forEach((s, i) => {
        if (!i || !common.has(i) || s.w < 140) return;
        spots.push({ surface: i, x: s.x + s.w / 2, y: s.y, half: Math.min(85, s.w / 2) });
    });
    return spots.filter((z) => !bases.some((b) => b.surface === z.surface && Math.abs(b.x - z.x) < z.half + 20));
}
function insideZone(p) {
    const z = teamMatch.zone;
    const cx = p.x + p.w / 2;
    const feet = p.y + p.h;
    if (p.out > 0 || Math.abs(cx - z.x) > z.half || feet > z.y + 2 || feet < z.y - ZONE_HEIGHT) return false;
    // Standing on another floor of the arena is not being in the zone
    return !p.onGround || surfaceUnder(p, p.nav.surfaces) === z.surface || Math.abs(feet - z.y) < 2;
}

function placeFighter(p) {
    const base = teamMatch.bases[p.team];
    const s = p.nav.surfaces[base.surface];
    const mates = teamMatch.format;
    const offset = mates > 1 ? (p.id > 2 ? -24 : 24) * (p.team ? -1 : 1) : 0;
    p.x = Math.max(s.x, Math.min(s.x + s.w - p.w, base.x + offset - p.w / 2));
    p.y = base.y - p.h;
    p.prevBottom = base.y;
    p.vx = 0;
    p.vy = 0;
    p.onGround = true;
    p.facing = p.team ? -1 : 1;
    p.invulnTimer = SPAWN_SHIELD;
    p.dazeTimer = 0;
    p.out = 0;
    const brain = newBrain();
    brain.attackCd = p.brain ? p.brain.attackCd : brain.attackCd;
    p.brain = brain;
}

function startTeamMatch() {
    if (onlineRole) return;
    audio.init();
    const cfg = teamSetup;
    currentLevelIndex = cfg.level < 0 ? Math.floor(Math.random() * LEVELS.length) : cfg.level;
    const themeIdx = selectedThemeIndex === -2 ? Math.floor(Math.random() * LEVELS.length) : selectedThemeIndex;
    currentLevel = buildLevel(currentLevelIndex, themeIdx);
    GRAVITY = 0.52 * S.gravity * (currentLevel.gravity || 1);
    // The POW block stays solid and recharges, so that the routes of the arena never change
    powBlock = { x: W / 2 - 26, y: 420, w: 52, h: 34, charges: S.pow > 0 ? 1 : 0, bumpTimer: 0, solid: S.pow > 0 };
    enemies = [];
    coins = [];
    stars = [];
    particles = [];
    floatingTexts = [];
    brickBumps = [];
    evQueue = [];

    const slots = activeSlots();
    const navs = slots.map((i) => navFor(HEROES[cfg.slots[i].hero]));
    const surfaces = arenaSurfaces();
    // Objectives only go where every fighter of the match can get
    const common = new Set(surfaces.map((s, i) => i).filter((i) => navs.every((n) => n.reach.has(i))));
    const bases = pickBases(surfaces, common);
    const spots = zoneSpots(surfaces, common, bases);
    const centre = spots.slice().sort((a, b) => Math.abs(a.x - W / 2) - Math.abs(b.x - W / 2) || a.y - b.y)[0];
    resetRecordRound();
    teamMatch = {
        mode: cfg.mode, format: cfg.format, surfaces, common, bases, spots,
        zone: centre, zoneTimer: ZONE_FRAMES, held: [0, 0], owner: -1, contested: false,
        flags: bases.map((b) => ({ state: 'home', x: b.x, y: b.y, carrier: null, timer: 0 })),
        score: [0, 0], timeLeft: TEAM_MODES[cfg.mode].seconds * 60, overtime: false,
        maxEnemies: cfg.format === 2 ? 3 : 2, powWait: POW_RECHARGE_FRAMES, message: '', messageColor: '#fde047', messageTimer: 0
    };
    players = slots.map((i, k) => {
        const slot = cfg.slots[i];
        const p = createPlayer(i + 1, slot.hero, 0, 1, TEAM_INFO[i % 2].skin);
        Object.assign(p, {
            team: i % 2, ctrl: slot.who, isAI: slot.who === 'ai', remote: false,
            name: slot.who === 'ai' ? 'IA' : slot.who.toUpperCase(), nav: navs[k], brain: null
        });
        return p;
    });
    players.forEach(placeFighter);

    frameCount = 0;
    screenShake = 0;
    lastTs = 0;
    accMs = 0;
    gameState = 'playing';
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('teams-screen').classList.add('hidden');
    document.getElementById('victory-overlay').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    document.getElementById('btn-menu-return').classList.remove('hidden');
    document.getElementById('hud-p2-keys').style.display = players.some((p) => p.ctrl === 'j2') ? 'block' : 'none';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    teamSay(cfg.mode === 'zone' ? 'Tenez la zone !' : 'Prenez le drapeau adverse !');
    window.scrollTo(0, 0);

    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    gameLoop();
    guideFirstMatch();
}

function teamSay(text, color = '#fde047') {
    teamMatch.message = text;
    teamMatch.messageColor = color;
    teamMatch.messageTimer = 150;
}

// Called by updatePlayers for every fighter
function teamInput(p) {
    if (p.isAI) return teamAI(p);
    if (p.dazeTimer > 0) return noInput();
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

/* ----- Hits ----- */
function dropFlag(p) {
    if (teamMatch.mode !== 'flag') return;
    const f = teamMatch.flags[1 - p.team];
    if (f.carrier !== p) return;
    const cx = p.x + p.w / 2;
    const i = surfaceBelow(teamMatch.surfaces, cx, p.y + p.h, teamMatch.common);
    const s = teamMatch.surfaces[i];
    f.state = 'dropped';
    f.carrier = null;
    f.timer = FLAG_RETURN_FRAMES;
    f.x = Math.max(s.x + 10, Math.min(s.x + s.w - 10, cx));
    f.y = s.y;
    teamSay(`Drapeau ${TEAM_INFO[1 - p.team].name} lâché !`, TEAM_INFO[1 - p.team].color);
}
// Out of the arena for a moment, back at the base
function knockOut(p) {
    if (p.out > 0 || p.invulnTimer > 0) return false;
    dropFlag(p);
    p.out = RESPAWN_FRAMES;
    p.brain.script = null;
    screenShake = 8;
    audio.hurt();
    addParticles(p.x + p.w / 2, p.y + p.h / 2, TEAM_INFO[p.team].color, 20, 5);
    addFloatingText(p.x, p.y - 16, 'K.O. !', TEAM_INFO[p.team].color);
    return true;
}
// Thrown in the air, cannot move, drops the flag; a touch now knocks out
function daze(p) {
    if (p.out > 0 || p.invulnTimer > 0 || p.dazeTimer > 0) return;
    dropFlag(p);
    p.dazeTimer = DAZE_FRAMES;
    p.vy = -6.5;
    p.vx *= 0.3;
    p.brain.script = null;
    audio.stun();
    addFloatingText(p.x, p.y - 16, 'ÉTOURDI !', '#fde047');
}
// Monsters: a kicked one knocks out opponents, a walking one only dazes
function teamDamage(target, attacker) {
    if (!attacker) daze(target);
    else if (attacker.team !== target.team) knockOut(target);
}
function teamShockwave(player, plat, hitX) {
    players.forEach((p) => {
        if (p.team === player.team || !p.onGround || Math.abs(p.y + p.h - plat.y) > 2) return;
        let dx = Math.abs(p.x + p.w / 2 - hitX);
        if (dx > W / 2) dx = W - dx;
        if (dx <= player.hero.bumpRadius + p.w / 2) daze(p);
    });
}
function teamPow(player) {
    players.forEach((p) => { if (p.team !== player.team && p.onGround) daze(p); });
}
// Between opponents: landing on a head, touching a dazed one, or a simple shove. Teammates pass through.
function teamContacts() {
    const stomps = (a, b) => a.vy > 0 && a.prevBottom <= b.y + 14 && !(a.dazeTimer > 0) && !(b.invulnTimer > 0);
    for (let i = 0; i < players.length; i++) {
        for (let j = i + 1; j < players.length; j++) {
            const a = players[i];
            const b = players[j];
            if (a.team === b.team || a.out > 0 || b.out > 0 || !checkAABB(a, b)) continue;
            if (stomps(a, b)) { knockOut(b); a.vy = -8.5; }
            else if (stomps(b, a)) { knockOut(a); b.vy = -8.5; }
            else if (a.dazeTimer > 0 && !(b.dazeTimer > 0)) knockOut(a);
            else if (b.dazeTimer > 0 && !(a.dazeTimer > 0)) knockOut(b);
            else if (Math.round(S.collision) >= 1) {
                // Option « Collision entre personnages » : sans elle, les adversaires se traversent
                const push = a.x < b.x ? -3 : 3;
                a.vx = push;
                b.vx = -push;
            }
        }
    }
}

/* ----- Objectives ----- */
function teamScore(team) {
    const tm = teamMatch;
    tm.score[team]++;
    if (tm.score[team] >= TEAM_MODES[tm.mode].target || tm.overtime) endTeamMatch(team);
}
function stepZone() {
    const tm = teamMatch;
    const present = [0, 1].map((team) => players.some((p) => p.team === team && insideZone(p)));
    tm.contested = present[0] && present[1];
    tm.owner = tm.contested ? -1 : present.indexOf(true);
    if (tm.owner >= 0 && ++tm.held[tm.owner] >= 60) {
        tm.held[tm.owner] = 0;
        teamScore(tm.owner);
    }
    if (--tm.zoneTimer <= 0) {
        const others = tm.spots.filter((z) => z !== tm.zone);
        // Alternate sides so that neither team is favoured
        const other = others.filter((z) => (z.x - W / 2) * (tm.zone.x - W / 2) <= 0);
        const pool = other.length ? other : others;
        tm.zone = pool[Math.floor(Math.random() * pool.length)] || tm.zone;
        tm.zoneTimer = ZONE_FRAMES;
        audio.coin();
        teamSay('La zone se déplace !');
    }
}
function sendFlagHome(team) {
    const base = teamMatch.bases[team];
    Object.assign(teamMatch.flags[team], { state: 'home', x: base.x, y: base.y, carrier: null, timer: 0 });
}
function stepFlags() {
    const tm = teamMatch;
    tm.flags.forEach((f, team) => {
        const info = TEAM_INFO[team];
        if (f.state === 'carried') {
            f.x = f.carrier.x + f.carrier.w / 2;
            f.y = f.carrier.y + f.carrier.h;
            return;
        }
        if (f.state === 'dropped' && --f.timer <= 0) {
            sendFlagHome(team);
            teamSay(`Drapeau ${info.name} de retour`, info.color);
        }
        const box = { x: f.x - 14, y: f.y - 44, w: 28, h: 44 };
        for (const p of players) {
            if (p.out > 0 || p.dazeTimer > 0 || !checkAABB(p, box)) continue;
            if (p.team !== team) {
                f.state = 'carried';
                f.carrier = p;
                audio.coin();
                teamSay(`Drapeau ${info.name} volé !`, info.color);
                break;
            }
            if (f.state === 'dropped') {
                sendFlagHome(team);
                audio.coin();
                teamSay(`Drapeau ${info.name} récupéré`, info.color);
                break;
            }
        }
    });
    for (const p of players) {
        const base = tm.bases[p.team];
        if (p.out > 0 || tm.flags[1 - p.team].carrier !== p || tm.flags[p.team].state !== 'home') continue;
        if (Math.abs(p.x + p.w / 2 - base.x) > 30 || Math.abs(p.y + p.h - base.y) > 30) continue;
        sendFlagHome(1 - p.team);
        audio.win();
        teamSay(`L'équipe ${TEAM_INFO[p.team].name} marque !`, TEAM_INFO[p.team].color);
        addParticles(base.x, base.y - 20, TEAM_INFO[p.team].color, 24, 5);
        teamScore(p.team);
        if (gameState !== 'playing') return;
    }
}

// One step of the team rules, after fighters and monsters have moved
function teamStep() {
    const tm = teamMatch;
    if (tm.messageTimer > 0) tm.messageTimer--;
    players.forEach((p) => {
        if (p.out > 0) {
            if (--p.out === 0) {
                placeFighter(p);
                addParticles(p.x + p.w / 2, p.y + p.h / 2, TEAM_INFO[p.team].color, 12, 3);
            }
        } else if (p.dazeTimer > 0 && --p.dazeTimer === 0) {
            p.invulnTimer = DAZE_SHIELD;
        }
    });
    teamContacts();
    if (powBlock.solid && powBlock.charges === 0 && --tm.powWait <= 0) {
        powBlock.charges = 1;
        tm.powWait = POW_RECHARGE_FRAMES;
    }
    if (tm.mode === 'zone') stepZone();
    else stepFlags();
    if (gameState !== 'playing' || --tm.timeLeft > 0) return;
    if (tm.overtime) endTeamMatch(null);
    else if (tm.score[0] !== tm.score[1]) endTeamMatch(tm.score[0] > tm.score[1] ? 0 : 1);
    else {
        tm.overtime = true;
        tm.timeLeft = OVERTIME_SECONDS * 60;
        teamSay('Égalité : le prochain point gagne !');
    }
}

function endTeamMatch(winner) {
    const tm = teamMatch;
    gameState = 'gameover';
    audio.win();
    const title = document.getElementById('victory-title');
    title.textContent = winner === null ? 'MATCH NUL !' : `VICTOIRE DE L'ÉQUIPE ${TEAM_INFO[winner].name.toUpperCase()} !`;
    title.className = `font-arcade text-lg sm:text-2xl mb-2 leading-relaxed ${winner === null ? 'text-amber-300' : (winner ? 'text-rose-400' : 'text-sky-400')}`;
    document.getElementById('victory-subtitle').textContent =
        `${TEAM_MODES[tm.mode].name} : Azur ${tm.score[0]}, Rubis ${tm.score[1]}${tm.overtime ? ' (après prolongation)' : ''}`;
    document.getElementById('btn-next-arena').classList.add('hidden');
    document.getElementById('btn-rematch').classList.remove('hidden');
    document.getElementById('btn-rematch').textContent = 'Revanche ↻';
    document.getElementById('btn-back-setup').textContent = 'Changer les équipes';
    document.getElementById('victory-overlay').classList.remove('hidden');
    recordTeam(winner);
    document.getElementById('btn-team-title').classList.remove('hidden');
    lockVictoryInput();
}

/* ----- Drawing ----- */
function drawFlag(x, feet, team) {
    const info = TEAM_INFO[team];
    const wave = Math.sin(performance.now() / 160 + team * 2) * 2;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x - 2, feet - 42, 3, 42);
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.moveTo(x + 1, feet - 42);
    ctx.lineTo(x + 25, feet - 35 + wave);
    ctx.lineTo(x + 1, feet - 25);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.stroke();
}
function drawTeamObjects() {
    const tm = teamMatch;
    ctx.save();
    ctx.textAlign = 'center';
    tm.bases.forEach((b, team) => {
        const info = TEAM_INFO[team];
        ctx.fillStyle = info.color;
        ctx.fillRect(b.x - 32, b.y - 4, 64, 6);
        ctx.fillStyle = info.dark;
        ctx.fillRect(b.x - 34, b.y + 4, 68, 15);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px "Press Start 2P", monospace';
        ctx.fillText(tm.mode === 'flag' ? 'BASE' : info.name.toUpperCase(), b.x, b.y + 15);
        if (tm.mode === 'flag' && tm.flags[team].state !== 'home') {
            ctx.strokeStyle = info.color;
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(b.x - 18, b.y - 44, 36, 40);
            ctx.setLineDash([]);
        }
    });
    if (tm.mode === 'zone') {
        const z = tm.zone;
        const color = tm.contested ? '#fde047' : (tm.owner >= 0 ? TEAM_INFO[tm.owner].color : '#e2e8f0');
        const moving = tm.zoneTimer < 180 && Math.floor(tm.zoneTimer / 12) % 2 === 0;
        ctx.globalAlpha = moving ? 0.08 : 0.24;
        ctx.fillStyle = color;
        ctx.fillRect(z.x - z.half, z.y - ZONE_HEIGHT, z.half * 2, ZONE_HEIGHT);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.lineDashOffset = -performance.now() / 60;
        ctx.strokeRect(z.x - z.half, z.y - ZONE_HEIGHT, z.half * 2, ZONE_HEIGHT);
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.font = 'bold 10px "Press Start 2P", monospace';
        const label = tm.contested ? 'DISPUTÉE' : (tm.owner >= 0 ? TEAM_INFO[tm.owner].name.toUpperCase() : 'ZONE');
        ctx.fillText(tm.zoneTimer < 180 ? `${label} ${Math.ceil(tm.zoneTimer / 60)}` : label, z.x, z.y - ZONE_HEIGHT - 6);
    } else {
        tm.flags.forEach((f, team) => {
            if (f.state === 'carried') return;
            drawFlag(f.x, f.y, team);
            if (f.state === 'dropped') {
                ctx.fillStyle = TEAM_INFO[team].color;
                ctx.fillRect(f.x - 16, f.y - 52, 32 * f.timer / FLAG_RETURN_FRAMES, 4);
            }
        });
    }
    ctx.restore();
}
// Drawn over the fighters: carried flags and dizzy stars
function drawTeamTop() {
    if (teamMatch.mode === 'flag') {
        teamMatch.flags.forEach((f, team) => {
            if (f.state === 'carried') drawFlag(f.carrier.x + f.carrier.w / 2 - f.carrier.facing * 12, f.carrier.y + 6, team);
        });
    }
    players.forEach((p) => {
        if (p.out > 0 || !(p.dazeTimer > 0)) return;
        const t = performance.now() / 200;
        ctx.fillStyle = '#fde047';
        for (let i = 0; i < 3; i++) {
            const a = t + i * 2.094;
            ctx.fillRect(p.x + p.w / 2 + Math.cos(a) * 17 - 3, p.y - 26 + Math.sin(a) * 4 - 3, 5, 5);
        }
    });
}
function drawTeamMarker(p) {
    ctx.save();
    ctx.strokeStyle = TEAM_INFO[p.team].color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + p.h - 1, 21, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}
function drawTeamBadge(p) {
    const cx = p.x + p.w / 2;
    const info = TEAM_INFO[p.team];
    const w = p.isAI ? 24 : 28;
    ctx.fillStyle = p.isAI ? info.dark : info.color;
    ctx.fillRect(cx - w / 2, p.y - 19, w, 13);
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.isAI ? '#ffffff' : '#020617';
    ctx.fillText(p.name, cx, p.y - 9);
}
function drawTeamHUD() {
    const tm = teamMatch;
    const mode = TEAM_MODES[tm.mode];
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, 0, W, 56);
    TEAM_INFO.forEach((info, team) => {
        const right = team === 1;
        const x = right ? W - 18 : 18;
        ctx.fillStyle = info.color;
        ctx.fillRect(right ? W - 6 : 0, 0, 6, 56);
        ctx.textAlign = right ? 'right' : 'left';
        ctx.font = 'bold 11px "Press Start 2P", monospace';
        ctx.fillText('ÉQUIPE ' + info.name.toUpperCase(), x, 22);
        ctx.font = 'bold 18px "Press Start 2P", monospace';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`${tm.score[team]}/${mode.target}`, x, 47);
        if (tm.mode === 'flag' && tm.flags[team].state !== 'home') {
            ctx.font = 'bold 9px "Press Start 2P", monospace';
            ctx.fillStyle = info.color;
            ctx.fillText(tm.flags[team].state === 'carried' ? 'DRAPEAU PRIS' : 'DRAPEAU À TERRE', right ? W - 150 : 150, 44);
        }
    });
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px "Press Start 2P", monospace';
    ctx.fillStyle = tm.overtime ? '#fb923c' : '#f8fafc';
    ctx.fillText((tm.overtime ? 'PROLONG. ' : '') + formatTime(Math.ceil(tm.timeLeft / 60)), W / 2, 25);
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    const saying = tm.messageTimer > 0;
    ctx.fillStyle = saying ? tm.messageColor : '#94a3b8';
    ctx.fillText(saying ? tm.message.toUpperCase() : `${mode.name} : ${currentLevel.name.replace(/^\d+\.\s*/, '')}`.toUpperCase(), W / 2, 46);
}
// Zoomed views: point to the objectives that are off screen
function drawTeamArrows(x0, y0, vw, vh, cx, cy, zoom) {
    const tm = teamMatch;
    const targets = tm.mode === 'zone'
        ? [{ x: tm.zone.x, y: tm.zone.y - ZONE_HEIGHT / 2, color: '#fde047', label: 'Z' }]
        : tm.flags.map((f, team) => ({ x: f.x, y: f.y - 22, color: TEAM_INFO[team].color, label: 'D' }));
    targets.forEach((t) => {
        const sx = x0 + vw / 2 + (t.x - cx) * zoom;
        const sy = y0 + vh / 2 + (t.y - cy) * zoom;
        const top = Math.max(y0 + 24, 80);
        if (sx >= x0 && sx <= x0 + vw && sy >= Math.max(y0, 56) && sy <= y0 + vh) return;
        const ax = Math.max(x0 + 28, Math.min(x0 + vw - 28, sx));
        const ay = Math.max(top, Math.min(y0 + vh - 28, sy));
        ctx.save();
        ctx.translate(ax, ay);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.color;
        ctx.font = 'bold 11px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(t.label, 1, 5);
        ctx.rotate(Math.atan2(sy - ay, sx - ax));
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(16, -9);
        ctx.lineTo(16, 9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    });
}
