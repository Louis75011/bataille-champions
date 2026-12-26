/**
 * ============================================================================
 * TEAM MODES, 1v1 or 2v2, local only. Rules, setup screen and drawing.
 * Movement and monsters are those of the duel.
 *
 * Two classic modes, unchanged since 4.x (a jump on a head knocks out at once):
 *   zone (Défense de zone), flag (Capture du drapeau).
 * Five modes added in 5.0, which share the "stun" rule (a jump on a head only stuns; a fighter who is already
 * stunned and gets another jump is knocked out) and the frantic hammer:
 *   roi (Roi de la zone), voyageur (Drapeau voyageur), mallette (Tenir la mallette),
 *   hacker (Centre hacker), decap (Décapsuleur).
 * Each mode has a `kind` that selects its rules: zone, flag, neutral (one flag that changes place), case
 * (the briefcase), hack (remote + console), cap (the main monster and its big coin).
 * ============================================================================
 */
const TEAM_KEY = 'bataille-champions-equipes-v1';
const TEAM_INFO = [
    { name: 'Azur', color: '#38bdf8', dark: '#0c4a6e', skin: 5 },
    { name: 'Rubis', color: '#fb7185', dark: '#881337', skin: 3 }
];
const OVERTIME_SECONDS = 60;
const RESPAWN_FRAMES = 120;
const SPAWN_SHIELD = 90;
const DAZE_FRAMES = 65;
const STUN_FRAMES = 110;      // stun of the new modes: long enough for a second jump on the head
const DAZE_SHIELD = 60;
const ZONE_FRAMES = 25 * 60;
const ZONE_HEIGHT = 90;
const FLAG_RETURN_FRAMES = 6 * 60;
const POW_RECHARGE_FRAMES = 30 * 60;
const ITEM_DROP_FRAMES = 10 * 60;   // an item dropped on the ground changes place after 10 s
const HACK_FRAMES = 4 * 60;         // time to stay on the console to hack it
const HACK_HALF = 52;               // half width of the console area
const KING_FIRST_FRAMES = 4 * 60;   // the main monster comes out 4 s after the start...
const KING_RESPAWN_FRAMES = 12 * 60; // ...and 12 s after it has been beaten

const TEAM_MODES = {
    zone: {
        name: 'Défense de zone', icon: '🎯', kind: 'zone', stun: false, target: 40, seconds: 180, zoneFrames: ZONE_FRAMES,
        short: 'Tenez la zone, un point par seconde',
        desc: 'Soyez seuls dans la zone : 1 point par seconde. À deux équipes dedans, personne ne marque. La zone se déplace. Premier à 40, ou le meilleur score après 3 minutes.'
    },
    flag: {
        name: 'Capture du drapeau', icon: '🚩', kind: 'flag', stun: false, target: 3, seconds: 240,
        short: 'Volez leur drapeau, gardez le vôtre',
        desc: 'Rapportez le drapeau adverse à votre base pendant que le vôtre y est. Un porteur touché le lâche. Premier à 3, ou le meilleur score après 4 minutes.'
    },
    roi: {
        name: 'Roi de la zone', icon: '👑', kind: 'zone', stun: true, hammer: true, target: 45, seconds: 180, zoneFrames: 20 * 60,
        short: 'La zone change de place, le saut étourdit',
        desc: 'Restez seuls dans la zone : 1 point par seconde ; à deux équipes dedans, personne ne marque. Elle change de place toutes les 20 secondes. Un saut sur la tête étourdit ; sur un adversaire déjà étourdi, il le met K.O. Premier à 45, ou le meilleur score après 3 minutes.'
    },
    voyageur: {
        name: 'Drapeau voyageur', icon: '🏴', kind: 'neutral', stun: true, hammer: true, target: 4, seconds: 240, itemFrames: 25 * 60,
        short: 'Un seul drapeau qui change de place',
        desc: 'Un seul drapeau, au centre. Prenez-le et rapportez-le à votre base : 1 point, et il réapparaît ailleurs. Il change aussi de place s\'il traîne 25 secondes (10 s à terre). Un saut sur la tête étourdit et fait lâcher le drapeau ; un second saut met K.O. Premier à 4, ou le meilleur score après 4 minutes.'
    },
    mallette: {
        name: 'Tenir la mallette', icon: '💼', kind: 'case', stun: true, hammer: true, target: 50, seconds: 180, itemFrames: 15 * 60,
        short: 'Le porteur marque, prenez-la lui',
        desc: 'Une seule mallette. Son porteur rapporte 1 point par seconde à son équipe : étourdissez-le d\'un saut sur la tête pour la lui faire lâcher, puis prenez-la. Elle change de place si elle reste 15 secondes (10 s à terre) sans porteur. Premier à 50, ou le meilleur score après 3 minutes.'
    },
    hacker: {
        name: 'Centre hacker', icon: '📡', kind: 'hack', stun: true, hammer: true, target: 3, seconds: 240, itemFrames: 25 * 60,
        short: 'Télécommande, console, piratage de 4 s',
        desc: 'Prenez la télécommande, portez-la jusqu\'à la console centrale et restez dessus 4 secondes pour la pirater : 1 point. Vous êtes à découvert pendant ce temps : un saut sur la tête vous étourdit et vous fait lâcher la télécommande. Console et télécommande changent de place après chaque piratage. Premier à 3, ou le meilleur score après 4 minutes.'
    },
    decap: {
        name: 'Décapsuleur', icon: '🍾', kind: 'cap', stun: true, hammer: true, coins: true, target: 15, seconds: 210,
        short: 'Le monstre-capsule vaut un bouchon de 5',
        desc: 'Un gros monstre-capsule sort d\'un tuyau : trois coups sous sa brique le retournent, un coup de pied fait sauter son bouchon, une grosse pièce de 5 points. Les autres monstres laissent une pièce de 1 point. Seules les pièces rapportent. Un saut sur la tête étourdit ; sur un étourdi, il met K.O. Premier à 15, ou le meilleur score après 3 minutes 30.'
    },
    course: {
        name: 'Course au drapeau', icon: '🏁', kind: 'race', stun: true,
        short: 'Plusieurs écrans, le premier au drapeau',
        desc: 'Une longue piste à traverser, à travers les arènes du jeu. La première équipe qui touche le drapeau gagne la manche ; au bout de 3 minutes, la plus avancée. Une chute renvoie au dernier fanion. Sautez sur un monstre pour prendre de l\'élan, sur un rival pour l\'étourdir, et frappez les caisses par dessous : élan, étoile ou foudre.'
    }
};
const CLASSIC_MODES = ['zone', 'flag'];
const kindOf = () => teamMatch.kind;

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
            setup.race = raceDefaults(o.race);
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
    // Modes as cards (icon, name, one line), in two groups: the classics, then the modes where a jump on the head stuns
    const modes = document.getElementById('eq-modes');
    modes.textContent = '';
    [['Modes classiques : le saut sur la tête met K.O.', (id) => CLASSIC_MODES.includes(id)],
        ['Nouveaux modes : le saut sur la tête étourdit', (id) => !CLASSIC_MODES.includes(id)]].forEach(([title, test]) => {
        const label = document.createElement('div');
        label.className = 'eq-group';
        label.textContent = title;
        const grid = document.createElement('div');
        grid.className = 'eq-modegrid';
        Object.entries(TEAM_MODES).filter(([id]) => test(id)).forEach(([id, m]) => {
            const card = chip('mode-' + id, '', teamSetup.mode === id, () => { teamSetup.mode = id; });
            card.classList.add('eq-mode');
            const icon = document.createElement('span');
            icon.className = 'eq-mode-icon';
            icon.textContent = m.icon;
            const name = document.createElement('b');
            name.textContent = m.name;
            const sub = document.createElement('small');
            sub.textContent = m.short;
            card.append(icon, name, sub);
            grid.appendChild(card);
        });
        modes.append(label, grid);
    });
    const current = TEAM_MODES[teamSetup.mode];
    document.getElementById('eq-mode-desc').textContent = current.desc;
    fill('eq-formats', [1, 2].map((n) => chip('format-' + n, `${n} contre ${n}`, teamSetup.format === n, () => { teamSetup.format = n; })));
    const arenas = [...LEVELS.map((l, i) => [i, l.name.replace(/^\d+\.\s*/, '')]), [-1, '🎲 Au hasard']];
    // The race has its own choices; its decor follows the track, not the arena
    const racing = current.kind === 'race';
    ['eq-levels', 'eq-levels-title'].forEach((id) => document.getElementById(id).classList.toggle('hidden', racing));
    const raceBox = document.getElementById('eq-race');
    raceBox.textContent = '';
    if (racing) {
        const opts = teamSetup.race = raceDefaults(teamSetup.race);
        [['Piste', 'track', Object.keys(RACE_TRACKS).map((k) => [k, RACE_TRACKS[k].name])],
            ['Sens de la course', 'dir', [1, -1, 0].map((k) => [k, RACE_DIRS[k]])],
            ['Manches', 'rounds', [1, 2, 3].map((k) => [k, RACE_ROUNDS[k]])],
            ['Monstres', 'monsters', [0, 1, 2].map((k) => [k, RACE_MONSTERS[k]])]].forEach(([title, key, choices]) => {
            const h = document.createElement('h3');
            h.textContent = title;
            const row = document.createElement('div');
            row.className = 'eq-row';
            choices.forEach(([v, label]) => row.appendChild(chip(`race-${key}-${v}`, label, opts[key] === v, () => { opts[key] = v; })));
            raceBox.append(h, row);
        });
    }
    fill('eq-levels', arenas.map(([i, name]) => {
        const b = chip('level-' + i, name, teamSetup.level === i, () => { teamSetup.level = i; });
        if (i >= 0) b.prepend(arenaPicture(i, -1, 'vignette-mini'));
        return b;
    }));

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
            const face = heroPortrait(slot.hero, 0, 'portrait portrait-small');
            name.textContent = `${HEROES[slot.hero].icon} ${HEROES[slot.hero].name}`;
            const role = document.createElement('small');
            role.textContent = HEROES[slot.hero].role;
            name.appendChild(role);
            line.append(prev, face, name, next);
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
        'J1 : Q D, Z ou Espace, manette 1 ou boutons tactiles. J2 : flèches et Entrée, manette 2 ou boutons tactiles bordés de rouge. ' +
        (current.kind === 'race'
            ? 'À deux sur le même écran, l\'image se partage en deux moitiés. Au bout du temps, la course revient au plus avancé.'
            : (current.stun
            ? 'Attaquer : sautez sur la tête pour étourdir ; sur un adversaire déjà étourdi, un second saut le met K.O. (toucher un étourdi ne suffit plus). '
            : 'Attaquer : sautez sur la tête (K.O.), ou frappez sous la brique pour étourdir puis touchez. ') +
        'Égalité au temps : une minute de plus, le prochain point gagne, sinon match nul.');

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
    document.querySelectorAll('[data-team-mode], #runs-entry button').forEach((b) => { b.disabled = online; });
    document.getElementById('team-entry-note').textContent = online
        ? 'Quittez le duel en ligne pour jouer en équipe : ces modes ne se jouent pas en ligne.'
        : '1 contre 1 ou 2 contre 2, avec ou sans IA, sur cet appareil uniquement (pas en ligne).';
}
function initTeamUI() {
    // The mode buttons of the title screen come from TEAM_MODES (the classics first)
    const grid = document.querySelector('#team-entry .te-grid');
    grid.textContent = '';
    Object.entries(TEAM_MODES).forEach(([id, m]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.teamMode = id;
        if (!CLASSIC_MODES.includes(id)) b.classList.add('te-new');
        const text = document.createElement('span');
        text.textContent = m.name;
        const sub = document.createElement('small');
        sub.textContent = m.short;
        text.appendChild(sub);
        const icon = document.createElement('span');
        icon.textContent = m.icon;
        b.append(text, icon);
        grid.appendChild(b);
    });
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
    if (teamSetup.mode === 'course') { startRace(); return; }
    race = null;
    audio.init();
    const cfg = teamSetup;
    currentLevelIndex = cfg.level < 0 ? Math.floor(Math.random() * LEVELS.length) : cfg.level;
    const themeIdx = selectedThemeIndex === -2 ? Math.floor(Math.random() * LEVELS.length) : selectedThemeIndex;
    currentLevel = buildLevel(currentLevelIndex, themeIdx);
    GRAVITY = 0.52 * S.gravity * (currentLevel.gravity || 1);
    // The POW block stays solid and recharges, so that the routes of the arena never change
    powBlock = { x: W / 2 - 26, y: currentLevel.powY || 420, w: 52, h: 34, charges: S.pow > 0 ? 1 : 0, bumpTimer: 0, solid: S.pow > 0 };
    enemies = [];
    coins = [];
    stars = [];
    hammers = [];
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
    const def = TEAM_MODES[cfg.mode];
    cupMatch = null;
    quest = null;
    teamMatch = {
        mode: cfg.mode, kind: def.kind, stun: !!def.stun, hammer: !!def.hammer, coins: !!def.coins,
        format: cfg.format, surfaces, common, bases, spots,
        zone: centre, zoneTimer: def.zoneFrames || ZONE_FRAMES, zoneFrames: def.zoneFrames || ZONE_FRAMES,
        held: [0, 0], owner: -1, contested: false,
        flags: bases.map((b) => ({ state: 'home', x: b.x, y: b.y, carrier: null, timer: 0 })),
        // The one item of the neutral modes (flag, briefcase, remote control) and the console of the hacker mode
        item: null, console: null, hack: 0, hackBy: -1, caseTick: 0, itemFrames: def.itemFrames || 0,
        kingTimer: KING_FIRST_FRAMES,
        score: [0, 0], timeLeft: def.seconds * 60, overtime: false,
        maxEnemies: cfg.format === 2 ? 3 : 2, powWait: POW_RECHARGE_FRAMES, message: '', messageColor: '#fde047', messageTimer: 0
    };
    initItems();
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
    teamSay(START_MESSAGES[def.kind]);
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

const START_MESSAGES = {
    zone: 'Tenez la zone !', flag: 'Prenez le drapeau adverse !', neutral: 'Prenez le drapeau et rapportez-le !',
    case: 'Prenez la mallette !', hack: 'Prenez la télécommande !', cap: 'Chassez le monstre-capsule !'
};

/* ----- Hits ----- */
// Whatever a fighter carries falls where he is: a flag, the neutral flag, the briefcase or the remote control
function dropCarry(p) {
    const tm = teamMatch;
    if (tm.kind === 'flag') { dropFlag(p); return; }
    const it = tm.item;
    if (!it || it.carrier !== p) return;
    const cx = p.x + p.w / 2;
    const s = tm.surfaces[surfaceBelow(tm.surfaces, cx, p.y + p.h, tm.common)];
    Object.assign(it, {
        state: 'dropped', carrier: null, timer: ITEM_DROP_FRAMES, lock: p, lockTimer: 50,
        x: Math.max(s.x + 10, Math.min(s.x + s.w - 10, cx)), y: s.y
    });
    tm.hack = 0;
    tm.caseTick = 0;
    teamSay(`${itemName()} lâché${tm.kind === 'hack' ? 'e' : (tm.kind === 'case' ? 'e' : '')} !`, '#fde047');
}
function dropFlag(p) {
    if (teamMatch.kind !== 'flag') return;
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
    dropCarry(p);
    p.out = RESPAWN_FRAMES;
    p.hammerTimer = 0; // a hammer is lost with the fighter
    p.brain.script = null;
    screenShake = 8;
    audio.hurt();
    addParticles(p.x + p.w / 2, p.y + p.h / 2, TEAM_INFO[p.team].color, 20, 5);
    addFloatingText(p.x, p.y - 16, 'K.O. !', TEAM_INFO[p.team].color);
    return true;
}
// Thrown in the air, cannot move, drops the flag; a touch now knocks out
function daze(p) {
    if (p.out > 0 || p.invulnTimer > 0 || p.dazeTimer > 0) return false;
    dropCarry(p);
    p.dazeTimer = teamMatch.stun ? STUN_FRAMES : DAZE_FRAMES;
    p.vy = -6.5;
    p.vx *= 0.3;
    p.brain.script = null;
    audio.stun();
    addFloatingText(p.x, p.y - 16, 'ÉTOURDI !', '#fde047');
    return true;
}
// "Stun" modes: the first hit stuns, a hit on a fighter who is already stunned knocks him out
function stunOrKnockOut(target) {
    if (target.dazeTimer > 0) return knockOut(target);
    return daze(target);
}
// Monsters: a kicked one knocks out opponents (stuns them in the stun modes), a walking one only stuns
function teamDamage(target, attacker) {
    if (!attacker) daze(target);
    else if (attacker.team !== target.team) {
        if (teamMatch.stun) stunOrKnockOut(target);
        else knockOut(target);
    }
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
            // Stun modes: a jump on the head stuns, a second one knocks out; touching a stunned fighter does nothing.
            // Classic modes: a jump on the head knocks out, and so does touching a stunned fighter.
            const hit = (target) => (teamMatch.stun ? stunOrKnockOut(target) : knockOut(target));
            if (stomps(a, b)) { hit(b); a.vy = -8.5; }
            else if (stomps(b, a)) { hit(a); b.vy = -8.5; }
            else if (!teamMatch.stun && a.dazeTimer > 0 && !(b.dazeTimer > 0)) knockOut(a);
            else if (!teamMatch.stun && b.dazeTimer > 0 && !(a.dazeTimer > 0)) knockOut(b);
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
function teamScore(team, points = 1) {
    const tm = teamMatch;
    tm.score[team] += points;
    if (tm.score[team] >= TEAM_MODES[tm.mode].target || tm.overtime) endTeamMatch(team);
}
// Décapsuleur: a coin picked up is worth points to the team of the fighter who took it
function teamCoinTaken(p, value) {
    addFloatingText(p.x, p.y - 20, `+${value} PT${value > 1 ? 'S' : ''}`, TEAM_INFO[p.team].color);
    if (gameState === 'playing') teamScore(p.team, value);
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
        tm.zoneTimer = tm.zoneFrames;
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

/* ----- One neutral item: the flag that changes place, the briefcase, the remote control ----- */
const itemName = () => ({ neutral: 'Drapeau', case: 'Mallette', hack: 'Télécommande' }[teamMatch.kind] || 'Objet');
const ITEM_KINDS = ['neutral', 'case', 'hack'];
const hasItem = () => !!(teamMatch && teamMatch.item);

// A spot for the item or the console, never one of `exclude`; `farFrom` keeps the remote away from the console
function pickSpot(exclude, farFrom) {
    const tm = teamMatch;
    const ok = (z) => !exclude.includes(z) && (!farFrom || z.surface !== farFrom.surface || Math.abs(z.x - farFrom.x) >= 320);
    let pool = tm.spots.filter(ok);
    if (!pool.length) pool = tm.spots.filter((z) => !exclude.includes(z));
    if (!pool.length) pool = tm.spots;
    return pool[Math.floor(Math.random() * pool.length)];
}
function newItem(spot) {
    return { state: 'free', x: spot.x, y: spot.y, carrier: null, timer: teamMatch.itemFrames, lock: null, lockTimer: 0, spot };
}
function initItems() {
    const tm = teamMatch;
    tm.item = null;
    tm.console = null;
    if (!ITEM_KINDS.includes(tm.kind)) return;
    // The first item is in the middle of the arena (the hacker's remote far from the console, which is there)
    if (tm.kind === 'hack') {
        tm.console = { x: tm.zone.x, y: tm.zone.y, half: HACK_HALF, spot: tm.zone };
        tm.item = newItem(pickSpot([tm.zone], tm.zone));
    } else {
        tm.item = newItem(tm.zone);
    }
}
function relocateItem(message) {
    const tm = teamMatch;
    const it = tm.item;
    const spot = pickSpot([it.spot], tm.kind === 'hack' ? tm.console.spot : null);
    Object.assign(it, { state: 'free', carrier: null, x: spot.x, y: spot.y, timer: tm.itemFrames, lock: null, lockTimer: 0, spot });
    tm.hack = 0;
    tm.caseTick = 0;
    addParticles(it.x, it.y - 20, '#fde047', 14, 4);
    if (message) teamSay(message);
}
const onConsole = (p) => {
    const c = teamMatch.console;
    return Math.abs(p.x + p.w / 2 - c.x) <= c.half && Math.abs(p.y + p.h - c.y) <= 6;
};
function stepItem() {
    const tm = teamMatch;
    const it = tm.item;
    if (it.lockTimer > 0 && --it.lockTimer === 0) it.lock = null;
    if (it.state === 'carried') {
        const p = it.carrier;
        it.x = p.x + p.w / 2;
        it.y = p.y + p.h;
        const info = TEAM_INFO[p.team];
        if (tm.kind === 'neutral') {
            const base = tm.bases[p.team];
            if (Math.abs(it.x - base.x) <= 34 && Math.abs(it.y - base.y) <= 30) {
                audio.win();
                addParticles(base.x, base.y - 20, info.color, 24, 5);
                relocateItem(`L'équipe ${info.name} marque ! Le drapeau change de place`);
                teamScore(p.team);
            }
        } else if (tm.kind === 'case') {
            if (++tm.caseTick >= 60) {
                tm.caseTick = 0;
                addFloatingText(p.x, p.y - 20, '+1', info.color);
                teamScore(p.team);
            }
        } else if (tm.kind === 'hack') {
            if (onConsole(p) && !(p.dazeTimer > 0)) {
                tm.hackBy = p.team;
                if (tm.hack % 40 === 0) audio.blip();
                if (++tm.hack >= HACK_FRAMES) {
                    audio.win();
                    addParticles(tm.console.x, tm.console.y - 24, info.color, 28, 6);
                    const msg = `Console piratée par l'équipe ${info.name} !`;
                    // The console and the remote both go somewhere else
                    const spot = pickSpot([tm.console.spot], null);
                    tm.console = { x: spot.x, y: spot.y, half: HACK_HALF, spot };
                    relocateItem(msg);
                    teamScore(p.team);
                }
            } else {
                tm.hack = Math.max(0, tm.hack - 2);
            }
        }
        return;
    }
    // On the ground: it changes place when nobody takes it
    if (--it.timer <= 0) {
        relocateItem(`${itemName()} ${tm.kind === 'neutral' ? 'a changé' : 'a changé'} de place !`);
        return;
    }
    tm.hack = Math.max(0, tm.hack - 2);
    const box = { x: it.x - 14, y: it.y - 44, w: 28, h: 44 };
    for (const p of players) {
        if (p.out > 0 || p.dazeTimer > 0 || p === it.lock || !checkAABB(p, box)) continue;
        it.state = 'carried';
        it.carrier = p;
        audio.blip();
        teamSay(`${itemName()} pris${tm.kind === 'neutral' ? '' : 'e'} par l'équipe ${TEAM_INFO[p.team].name}`, TEAM_INFO[p.team].color);
        break;
    }
}

/* ----- Décapsuleur: the main monster comes back some time after being beaten ----- */
function stepCap() {
    const tm = teamMatch;
    if (enemies.some((e) => e.type === 'roi')) { tm.kingTimer = -1; return; }
    if (tm.kingTimer < 0) tm.kingTimer = KING_RESPAWN_FRAMES;
    else if (--tm.kingTimer <= 0) {
        spawnKing();
        teamSay('Le monstre-capsule arrive !', '#fb923c');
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
    if (tm.kind === 'zone') stepZone();
    else if (tm.kind === 'flag') stepFlags();
    else if (tm.kind === 'cap') stepCap();
    else stepItem();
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
    // team -1: the neutral flag of the "Drapeau voyageur" mode, gold
    const info = team < 0 ? { color: '#fde047' } : TEAM_INFO[team];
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
// The briefcase and the remote control, standing on `feet` (also used to show them in the hands of a carrier)
function drawCase(x, feet, glow) {
    if (glow) glowDot(x, feet - 12, 30, '#fde047', 0.45);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 15, feet - 20, 30, 20);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 15, feet - 20, 30, 5);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 15, feet - 20, 30, 20);
    ctx.beginPath();
    ctx.moveTo(x - 6, feet - 20);
    ctx.lineTo(x - 6, feet - 26);
    ctx.lineTo(x + 6, feet - 26);
    ctx.lineTo(x + 6, feet - 20);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x - 3, feet - 11, 6, 5);
}
function drawRemote(x, feet, glow) {
    const blink = Math.floor(performance.now() / 260) % 2 === 0;
    if (glow) glowDot(x, feet - 16, 30, '#34d399', 0.4);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 9, feet - 30, 18, 30);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 9, feet - 30, 18, 30);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(x - 6, feet - 27, 12, 8);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(x - 6, feet - 14, 5, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 1, feet - 14, 5, 5);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x - 6, feet - 7, 12, 4);
    ctx.strokeStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(x + 4, feet - 30);
    ctx.lineTo(x + 8, feet - 40);
    ctx.stroke();
    ctx.fillStyle = blink ? '#f87171' : '#7f1d1d';
    ctx.fillRect(x + 6, feet - 43, 4, 4);
}
function drawItemGlyph(kind, x, feet, glow) {
    if (kind === 'neutral') drawFlag(x, feet, -1);
    else if (kind === 'case') drawCase(x, feet, glow);
    else drawRemote(x, feet, glow);
}
// The console of the hacker mode: a terminal on a pad, with the hacking progress above it
function drawConsole() {
    const tm = teamMatch;
    const c = tm.console;
    const ready = tm.item && tm.item.state === 'carried';
    const busy = tm.hack > 0;
    const color = busy ? TEAM_INFO[Math.max(0, tm.hackBy)].color : (ready ? '#34d399' : '#94a3b8');
    ctx.globalAlpha = busy ? 0.2 : 0.1;
    ctx.fillStyle = color;
    ctx.fillRect(c.x - c.half, c.y - 12, c.half * 2, 12);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -performance.now() / 70;
    ctx.strokeRect(c.x - c.half, c.y - 12, c.half * 2, 12);
    ctx.setLineDash([]);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(c.x - 20, c.y - 40, 40, 28);
    ctx.strokeStyle = color;
    ctx.strokeRect(c.x - 20, c.y - 40, 40, 28);
    ctx.fillStyle = busy ? color : '#134e4a';
    ctx.fillRect(c.x - 15, c.y - 36, 30, 14);
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 3; i++) ctx.fillRect(c.x - 12 + i * 9, c.y - 34 + ((Math.floor(performance.now() / 120) + i) % 3) * 3, 6, 2);
    ctx.fillStyle = color;
    ctx.font = 'bold 8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(busy ? `PIRATAGE ${Math.round(tm.hack / HACK_FRAMES * 100)} %` : 'CONSOLE', c.x, c.y - 48);
    if (busy) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(c.x - 31, c.y - 70, 62, 9);
        ctx.fillStyle = color;
        ctx.fillRect(c.x - 30, c.y - 69, 60 * tm.hack / HACK_FRAMES, 7);
    }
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
        ctx.fillText(tm.kind === 'flag' || tm.kind === 'neutral' ? 'BASE' : info.name.toUpperCase(), b.x, b.y + 15);
        if (tm.kind === 'flag' && tm.flags[team].state !== 'home') {
            ctx.strokeStyle = info.color;
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(b.x - 18, b.y - 44, 36, 40);
            ctx.setLineDash([]);
        }
    });
    if (tm.item) {
        if (tm.console) drawConsole();
        const it = tm.item;
        if (it.state !== 'carried') {
            drawItemGlyph(tm.kind, it.x, it.y, true);
            // Time left before it changes place
            ctx.fillStyle = '#fde047';
            const share = Math.max(0, it.timer / (it.state === 'dropped' ? ITEM_DROP_FRAMES : tm.itemFrames));
            ctx.globalAlpha = 0.8;
            ctx.fillRect(it.x - 16, it.y - 56, 32 * Math.min(1, share), 3);
            ctx.globalAlpha = 1;
        }
    }
    if (tm.kind === 'zone') {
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
        const name = tm.mode === 'roi' && !tm.contested && tm.owner < 0 ? 'ZONE DU ROI' : label;
        ctx.fillText(tm.zoneTimer < 180 ? `${label} ${Math.ceil(tm.zoneTimer / 60)}` : name, z.x, z.y - ZONE_HEIGHT - 6);
    } else if (tm.kind === 'flag') {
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
    const tm = teamMatch;
    if (tm.kind === 'flag') {
        tm.flags.forEach((f, team) => {
            if (f.state === 'carried') drawFlag(f.carrier.x + f.carrier.w / 2 - f.carrier.facing * 12, f.carrier.y + 6, team);
        });
    } else if (tm.item && tm.item.state === 'carried') {
        // The neutral item is carried behind the shoulder, with a ring that everybody sees
        const c = tm.item.carrier;
        const cx = c.x + c.w / 2;
        if (tm.kind === 'neutral') drawFlag(cx - c.facing * 12, c.y + 6, -1);
        else drawItemGlyph(tm.kind, cx - c.facing * 14, c.y + 26, false);
        const t = performance.now() / 300;
        ctx.save();
        ctx.strokeStyle = TEAM_INFO[c.team].color;
        ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, c.y + c.h / 2, 26 + Math.sin(t) * 2, 34 + Math.sin(t) * 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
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
// Under the banner: who holds the item, or the state of the main monster
function drawTeamStatus() {
    const tm = teamMatch;
    let text = '';
    let color = '#e2e8f0';
    if (tm.item) {
        const it = tm.item;
        const name = itemName().toUpperCase();
        if (it.state === 'carried') {
            text = `${name} : PORTÉ${tm.kind === 'neutral' ? '' : 'E'} PAR ${TEAM_INFO[it.carrier.team].name.toUpperCase()}`;
            color = TEAM_INFO[it.carrier.team].color;
        } else {
            text = `${name} : ${it.state === 'dropped' ? 'À TERRE' : 'LIBRE'} ${Math.ceil(it.timer / 60)}`;
        }
    } else if (tm.kind === 'cap') {
        const king = enemies.find((e) => e.type === 'roi');
        text = king ? 'MONSTRE-CAPSULE : BOUCHON DE 5 POINTS' : `MONSTRE-CAPSULE DANS ${Math.max(0, Math.ceil(tm.kingTimer / 60))} S`;
        color = '#fb923c';
    }
    if (!text) return;
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 22;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(W / 2 - w / 2, 58, w, 18);
    ctx.fillStyle = color;
    ctx.fillText(text, W / 2, 71);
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
        if (tm.kind === 'flag' && tm.flags[team].state !== 'home') {
            ctx.font = 'bold 9px "Press Start 2P", monospace';
            ctx.fillStyle = info.color;
            ctx.fillText(tm.flags[team].state === 'carried' ? 'DRAPEAU PRIS' : 'DRAPEAU À TERRE', right ? W - 150 : 150, 44);
        }
    });
    drawTeamStatus();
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
    let targets;
    if (tm.kind === 'zone') targets = [{ x: tm.zone.x, y: tm.zone.y - ZONE_HEIGHT / 2, color: '#fde047', label: 'Z' }];
    else if (tm.kind === 'flag') targets = tm.flags.map((f, team) => ({ x: f.x, y: f.y - 22, color: TEAM_INFO[team].color, label: 'D' }));
    else if (tm.kind === 'cap') {
        targets = enemies.filter((e) => e.type === 'roi').map((e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2, color: '#fb923c', label: 'M' }));
    } else {
        const label = { neutral: 'D', case: 'M', hack: 'T' }[tm.kind];
        targets = [{ x: tm.item.x, y: tm.item.y - 22, color: '#fde047', label }];
        if (tm.console) targets.push({ x: tm.console.x, y: tm.console.y - 22, color: '#34d399', label: 'C' });
        else if (tm.kind === 'neutral') targets.push(...tm.bases.map((b, team) => ({ x: b.x, y: b.y - 22, color: TEAM_INFO[team].color, label: 'B' })));
    }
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
