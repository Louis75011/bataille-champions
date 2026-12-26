/**
 * ============================================================================
 * MOTEUR DE JEU ARCADE 2D (HTML5 CANVAS)
 * ============================================================================
 */
const canvas = document.getElementById('gameCanvas');
let ctx = canvas.getContext('2d'); // swapped for a moment to draw the pictures of the menus

const W = 960;
const H = 640;
const FLOOR_Y = 584;
let GRAVITY = 0.52;
let TARGET_SCORE = 5;

// Duel en ligne : rôle ('host' | 'guest' | null) et événements à rejouer chez l'invité
let onlineRole = null;
let evQueue = [];
let remoteInput = { left: false, right: false, jump: false };

// État global du match
let gameState = 'menu'; // 'menu', 'playing', 'gameover'
let teamMatch = null;   // state of a team mode match (js/equipes.js), null in a duel
const teamSetupOpen = () => !document.getElementById('teams-screen').classList.contains('hidden');
let animationFrameId = null;
let frameCount = 0;
let screenShake = 0;

let currentLevel = LEVELS[0];
let players = [];
let enemies = [];
let coins = [];
let stars = []; // angelic stars wandering around (invincibility)
let hammers = []; // frantic hammers wandering around (monster-crushing blows for a few seconds)
let particles = [];
let floatingTexts = [];
let brickBumps = []; // Ondes de choc visuelles sur les briques

// Bloc POW central
let powBlock = {
    x: W / 2 - 26,
    y: 425,
    w: 52,
    h: 34,
    charges: 3,
    bumpTimer: 0
};

// Tuyaux d'apparition (haut) et de recyclage (bas)
const TOP_PIPES = [
    { x: 0, y: 78, w: 86, h: 46, dir: 1 },
    { x: W - 86, y: 78, w: 86, h: 46, dir: -1 }
];
const BOTTOM_PIPES = [
    { x: 0, y: FLOOR_Y - 54, w: 76, h: 54, dir: 1 },
    { x: W - 76, y: FLOOR_Y - 54, w: 76, h: 54, dir: -1 }
];

// Entrées clavier & tactile
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && gameState === 'playing') {
        e.preventDefault();
    }
});
window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Boutons tactiles mobiles
const bindTouch = (id, keyCode) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('touchstart', (e) => { e.preventDefault(); keys[keyCode] = true; });
    el.addEventListener('touchend', (e) => { e.preventDefault(); keys[keyCode] = false; });
    el.addEventListener('touchcancel', () => { keys[keyCode] = false; });
    el.addEventListener('mousedown', () => { keys[keyCode] = true; });
    el.addEventListener('mouseup', () => { keys[keyCode] = false; });
    el.addEventListener('mouseleave', () => { keys[keyCode] = false; });
};
bindTouch('touch-left', 'KeyA');
bindTouch('touch-right', 'KeyD');
bindTouch('touch-jump', 'Space');
bindTouch('touch2-left', 'ArrowLeft');
bindTouch('touch2-right', 'ArrowRight');
bindTouch('touch2-jump', 'ArrowUp');

/**
 * Création d'un joueur
 */
function createPlayer(id, heroIndex, startX, facing, skin = 0) {
    const hero = HEROES[heroIndex];
    return {
        id,
        name: id === 1 ? 'J1' : (selectedMode === 'ai' ? 'IA' : 'J2'),
        hero,
        skin,
        x: startX,
        y: FLOOR_Y - 42,
        w: 32,
        h: 42,
        vx: 0,
        vy: 0,
        facing,
        onGround: false,
        score: 0,
        hearts: S.hearts,
        invulnTimer: 0,
        starTimer: 0, // frames of invincibility left (angelic star)
        hammerTimer: 0, // frames of frantic hammer left
        stunTimer: 0,
        animFrame: 0,
        isAI: id === 2 && selectedMode === 'ai',
        remote: id === 2 && selectedMode === 'online',
        aiJumpCooldown: 0
    };
}

/**
 * Initialisation d'une partie
 */
function startMatch() {
    race = null;
    if (selectedMode === 'online' && !(onlineRole === 'host' && net.ready())) {
        setOnlineStatus("Aucun invité connecté : partagez le code pour lancer le duel.");
        return;
    }
    if (onlineRole === 'guest') return;
    audio.init();
    teamMatch = null;
    cupMatch = null;
    quest = null;
    resetRecordRound();
    currentLevelIndex = selectedLevelIndex < 0 ? Math.floor(Math.random() * LEVELS.length) : selectedLevelIndex;
    const themeIdx = selectedThemeIndex === -2 ? Math.floor(Math.random() * LEVELS.length) : selectedThemeIndex;
    currentLevel = buildLevel(currentLevelIndex, themeIdx);
    // Deux héros identiques de même coloris : le joueur 2 change de coloris
    const k1 = p1Skin;
    let k2 = p2Skin;
    if (p1HeroIndex === p2HeroIndex && k1 === k2) k2 = (k1 + 1) % SKINS.length;
    GRAVITY = 0.52 * S.gravity * (currentLevel.gravity || 1);
    TARGET_SCORE = S.target;
    evQueue = [];
    remoteInput = { left: false, right: false, jump: false };
    sentPause = false;
    players = [
        createPlayer(1, p1HeroIndex, 220, 1, k1),
        createPlayer(2, p2HeroIndex, W - 252, -1, k2)
    ];
    enemies = [];
    coins = [];
    stars = [];
    hammers = [];
    particles = [];
    floatingTexts = [];
    brickBumps = [];

    powBlock = {
        x: W / 2 - 26,
        y: currentLevel.powY || 420,
        w: 52,
        h: 34,
        charges: S.pow,
        bumpTimer: 0
    };

    frameCount = 0;
    screenShake = 0;
    lastTs = 0;
    accMs = 0;
    gameState = 'playing';
    ['btn-next-arena', 'btn-rematch'].forEach((id) => document.getElementById(id).classList.remove('hidden'));
    document.getElementById('btn-next-arena').textContent = 'Arène Suivante ➔';
    document.getElementById('btn-rematch').textContent = 'Rejouer le Duel ↻';
    document.getElementById('btn-back-setup').textContent = 'Changer Héros / Arène';

    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('victory-overlay').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    document.getElementById('btn-menu-return').classList.remove('hidden');

    document.getElementById('hud-p2-keys').style.display = selectedMode === '2p' ? 'block' : 'none';

    // The bot learns its routes between bricks now rather than in the middle of a match
    players.forEach((p) => {
        if (p.isAI) { p.nav = navFor(p.hero); p.navHero = p.hero; p.brain = newBrain(); }
    });

    // Faire apparaître 2 premiers ennemis immédiatement
    spawnEnemy(1);
    spawnEnemy(-1);

    if (onlineRole === 'host') {
        net.send({ t: 'start', lv: currentLevelIndex, th: themeIdx, h1: p1HeroIndex, h2: p2HeroIndex, k1, k2, S });
    }

    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    gameLoop();
    guideFirstMatch(); // after the first frame: the bubbles point at what is drawn
}

/**
 * Apparition des ennemis depuis les tuyaux supérieurs
 */
function maxEnemiesNow() {
    if (teamMatch) return teamMatch.maxEnemies;
    if (quest) return quest.maxEnemies;
    return Math.max(1, Math.round(currentLevel.maxEnemies * S.monsterMax));
}
function spawnEnemy(forcedDir = null) {
    // The big monster of the Décapsuleur mode does not count among the ordinary ones
    if (enemies.filter((e) => e.type !== 'roi' && e.type !== 'tonneau').length >= maxEnemiesNow()) return;
    const dir = forcedDir !== null ? forcedDir : (Math.random() < 0.5 ? 1 : -1);
    const pipe = dir === 1 ? TOP_PIPES[0] : TOP_PIPES[1];

    // Sélection pondérée des types d'ennemis (la tortue n'apparaît qu'en duel)
    const rand = Math.random();
    let type = 'carapace';
    if (!teamMatch && rand < 0.24) type = 'tortue';
    else if (rand > 0.68) type = 'crabe';
    else if (rand > 0.42) type = 'sphere';
    // The turtle is green most of the time; the red one is faster and hops
    const red = type === 'tortue' && Math.random() < 0.3;

    const baseSpeed = type === 'tortue' ? (red ? RED_TURTLE_SPEED : GREEN_TURTLE_SPEED)
        : (type === 'sphere' ? 2.6 : (type === 'crabe' ? 2.1 : 1.9));

    enemies.push({
        type,
        x: dir === 1 ? pipe.x + pipe.w - 10 : pipe.x - 24,
        y: pipe.y + 10,
        w: 34,
        h: 32,
        vx: dir * baseSpeed,
        vy: 0,
        dir,
        onGround: false,
        state: 'walk', // 'walk', 'stunned', 'sliding'
        stunTimer: 0,
        hp: type === 'crabe' ? 2 : 1,
        angry: false,
        red,
        jumpTimer: 50 + Math.floor(Math.random() * 60),
        kickedBy: null,
        animTimer: 0
    });
}

const GREEN_TURTLE_SPEED = 2.1;
const RED_TURTLE_SPEED = 2.9;
const RED_TURTLE_JUMP = -9.6;

// Walking speed of a monster that gets back on its feet or comes out of a pipe
function walkPace(e, normal, angry) {
    if (e.type === 'tonneau') return 2.4;
    if (e.type === 'tortue') return e.red ? RED_TURTLE_SPEED : GREEN_TURTLE_SPEED;
    if (e.type === 'roi') return KING_SPEEDS[Math.max(1, Math.min(3, e.hp)) - 1];
    return e.angry ? angry : normal;
}

/**
 * The main monster of the Décapsuleur mode (a big armoured crab wearing a bottle cap): three blows from
 * below, each one angrier than the last, then it flips; kicked, it pops its cap, a big coin worth KING_VALUE.
 * Index = hearts left - 1 (the fewer, the faster).
 */
const KING_SPEEDS = [3.3, 2.5, 1.7];
const KING_VALUE = 5;
function spawnKing() {
    if (enemies.some((e) => e.type === 'roi')) return;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const pipe = dir === 1 ? TOP_PIPES[0] : TOP_PIPES[1];
    enemies.push({
        type: 'roi',
        x: dir === 1 ? pipe.x + pipe.w - 12 : pipe.x - 44,
        y: pipe.y - 10,
        w: 56,
        h: 48,
        vx: dir * KING_SPEEDS[2],
        vy: 0,
        dir,
        onGround: false,
        state: 'walk',
        stunTimer: 0,
        hp: 3,
        angry: false,
        red: false,
        value: KING_VALUE,
        jumpTimer: 100,
        kickedBy: null,
        animTimer: 0
    });
    audio.pipe();
    addFloatingText(W / 2 - 60, 100, 'LE MONSTRE-CAPSULE !', '#fb923c');
}

/**
 * A monster is beaten (kicked away, hit by a sliding one, or touched by an angelic star):
 * the only reward is a coin that comes out of one of the two top pipes, picked at random.
 * Only the coin gives a point.
 */
const COIN_CAP = 8;
function spawnCoinFromPipe(value = 1) {
    // Team modes keep their own score, except the Décapsuleur mode where the coin is the only source of points
    if (teamMatch && !teamMatch.coins) return;
    if (quest) quest.beaten++;
    const pipe = TOP_PIPES[Math.random() < 0.5 ? 0 : 1];
    if (coins.length >= COIN_CAP) coins.shift();
    const big = value > 1;
    coins.push({
        x: pipe.dir === 1 ? pipe.x + pipe.w - 10 : pipe.x - 10,
        y: pipe.y + 8,
        w: big ? 34 : 20,
        h: big ? 40 : 24,
        vx: pipe.dir * (1.5 + Math.random() * 1.5),
        vy: -(3 + Math.random() * 2),
        value,
        // A big coin stays longer: it is the prize of a hard fight
        life: Math.round((big ? 1200 : 840) * S.coinLife),
        bob: Math.random() * Math.PI * 2
    });
    audio.pipe();
    addParticles(pipe.dir === 1 ? pipe.x + pipe.w : pipe.x, pipe.y + 20, currentLevel.pipeHighlight, 8, 2.5);
    addParticles(pipe.dir === 1 ? pipe.x + pipe.w : pipe.x, pipe.y + 20, '#fde047', 6, 2.5);
}

/**
 * Apparition rare de l'étoile angélique, par un tuyau du haut : elle se balade en rebondissant
 */
const STAR_FRAMES = 480;       // invincibility lasts 8 seconds
const STAR_WANDER_FRAMES = 1080; // a star nobody takes fades after 18 seconds
function spawnStar() {
    const pipe = TOP_PIPES[Math.random() < 0.5 ? 0 : 1];
    stars.push({
        x: pipe.dir === 1 ? pipe.x + pipe.w - 10 : pipe.x - 18,
        y: pipe.y + 4,
        w: 28,
        h: 28,
        vx: pipe.dir * 1.9,
        vy: -4,
        dir: pipe.dir,
        life: STAR_WANDER_FRAMES
    });
    audio.pipe();
    addParticles(pipe.dir === 1 ? pipe.x + pipe.w : pipe.x, pipe.y + 20, '#fef3c7', 14, 3);
    addFloatingText(W / 2 - 16, 100, 'ÉTOILE ANGÉLIQUE !', '#fde68a');
}

/**
 * Frantic hammer: a rare object that comes out of a top pipe and hops around like the star.
 * Picked up, it gives HAMMER_FRAMES (7 s) of repeated blows: every SWING_FRAMES the hero swings the hammer
 * in front of him, and what the head of the hammer touches during the blow is crushed.
 */
const HAMMER_FRAMES = 420;
const HAMMER_WANDER_FRAMES = 1080; // a hammer nobody takes fades after 18 seconds
const SWING_FRAMES = 24;           // one blow every 0.4 s
const SWING_STRIKE = [9, 17];      // frames of the cycle during which the head is down and hits
const HAMMER_REACH = 58;           // how far in front of the hero the head hits
function spawnHammer() {
    const pipe = TOP_PIPES[Math.random() < 0.5 ? 0 : 1];
    hammers.push({
        x: pipe.dir === 1 ? pipe.x + pipe.w - 10 : pipe.x - 18,
        y: pipe.y + 4,
        w: 28,
        h: 28,
        vx: pipe.dir * 1.7,
        vy: -4,
        dir: pipe.dir,
        life: HAMMER_WANDER_FRAMES
    });
    audio.pipe();
    addParticles(pipe.dir === 1 ? pipe.x + pipe.w : pipe.x, pipe.y + 20, '#fb923c', 14, 3);
    addFloatingText(W / 2 - 16, 100, 'MARTEAU FRÉNÉTIQUE !', '#fdba74');
}
// Where the hammer head hits during a blow (a box in front of the hero, a little behind too)
function hammerBox(p) {
    const front = HAMMER_REACH;
    return {
        x: p.facing >= 0 ? p.x + p.w - 8 : p.x - front + 8,
        y: p.y - 16,
        w: front,
        h: p.h + 22
    };
}
// Phase of the blow in progress, 0..SWING_FRAMES-1 (a pure function of the timer, so that an online guest can draw it)
const hammerPhase = (p) => (HAMMER_FRAMES - p.hammerTimer) % SWING_FRAMES;
const hammerStriking = (p) => {
    const ph = hammerPhase(p);
    return p.hammerTimer > 0 && ph >= SWING_STRIKE[0] && ph < SWING_STRIKE[1];
};

/**
 * Effets visuels : particules et textes flottants
 */
function addParticles(x, y, color, count = 10, speed = 4) {
    if (onlineRole === 'host') evQueue.push({ p: [Math.round(x), Math.round(y), color, count, speed] });
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const mag = (0.3 + Math.random() * 0.7) * speed;
        particles.push({
            x,
            y,
            vx: Math.cos(angle) * mag,
            vy: Math.sin(angle) * mag - 1.5,
            size: 3 + Math.random() * 4,
            color,
            life: 22 + Math.random() * 14
        });
    }
}

function addFloatingText(x, y, text, color = '#fde047') {
    if (onlineRole === 'host') evQueue.push({ f: [Math.round(x), Math.round(y), text, color] });
    floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 55
    });
}

/**
 * Enveloppement horizontal de l'écran (Wrap-around)
 */
function wrapEntity(ent) {
    if (ent.x + ent.w / 2 < 0) {
        ent.x = W - ent.w / 2;
    } else if (ent.x + ent.w / 2 > W) {
        ent.x = -ent.w / 2;
    }
}

/**
 * Collision AABB standard
 */
function checkAABB(a, b) {
    return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
    );
}

/**
 * Frappe d'une plateforme par le dessous (Onde de choc)
 */
function triggerPlatformBump(player, plat, hitX) {
    audio.bump();
    if (onlineRole === 'host') evQueue.push({ b: [Math.round(hitX), plat.y, player.hero.bumpRadius] });
    brickBumps.push({
        x: hitX,
        y: plat.y,
        radius: player.hero.bumpRadius,
        timer: 14
    });
    addParticles(hitX, plat.y, currentLevel.brickHighlight, 8, 3);

    if (teamMatch) teamShockwave(player, plat, hitX);
    if (quest) questShockwave(player, plat, hitX);

    // Vérifier tous les ennemis posés sur cette plateforme à portée
    enemies.forEach((enemy) => {
        const enemyCenterX = enemy.x + enemy.w / 2;
        const onThisPlat = Math.abs((enemy.y + enemy.h) - plat.y) < 14;
        // Gérer aussi le wrap-around proche des bords
        let dx = Math.abs(enemyCenterX - hitX);
        if (dx > W / 2) dx = W - dx;

        if (onThisPlat && dx <= player.hero.bumpRadius + enemy.w / 2) {
            bumpEnemy(enemy, player);
        }
    });
}

/**
 * Logique de renversement / étourdissement d'un ennemi
 */
function bumpEnemy(enemy, player) {
    enemy.vy = -6.5;
    if (enemy.state === 'stunned') {
        // Un second coup par dessous remet l'ennemi sur pied (règle arcade classique)
        enemy.state = 'walk';
        enemy.stunTimer = 0;
        enemy.vx = enemy.dir * walkPace(enemy, 2.0, 3.2);
        addFloatingText(enemy.x, enemy.y - 10, 'RELEVÉ !', '#94a3b8');
        return;
    }

    if (enemy.type === 'roi' && enemy.hp > 1) {
        // Each blow makes the main monster angrier and faster, the third one flips it
        enemy.hp--;
        enemy.angry = true;
        enemy.vx = enemy.dir * walkPace(enemy, 0, 0);
        audio.stun();
        addParticles(enemy.x + enemy.w / 2, enemy.y, '#ef4444', 12, 4);
        addFloatingText(enemy.x, enemy.y - 12, enemy.hp === 2 ? 'FURIEUX !' : 'ENRAGÉ !', '#f87171');
    } else if (enemy.type === 'crabe' && enemy.hp > 1 && !enemy.angry) {
        enemy.hp = 1;
        enemy.angry = true;
        enemy.vx = enemy.dir * 3.3;
        audio.stun();
        addParticles(enemy.x + enemy.w / 2, enemy.y, '#ef4444', 10, 3.5);
        addFloatingText(enemy.x, enemy.y - 12, 'FURIEUX !', '#f87171');
    } else {
        enemy.state = 'stunned';
        enemy.stunTimer = Math.round(S.stun * 60);
        enemy.vx = 0;
        countFlip(player, enemy);
        audio.stun();
        addParticles(enemy.x + enemy.w / 2, enemy.y, '#fde047', 12, 4);
        addFloatingText(enemy.x, enemy.y - 12, 'ÉTOURDI !', '#fde047');
    }
}

/**
 * Déclenchement du Bloc POW central
 */
function triggerPowBlock(player) {
    if (powBlock.charges <= 0) return;
    powBlock.charges--;
    powBlock.bumpTimer = 15;
    screenShake = 16;
    audio.pow();
    addParticles(powBlock.x + powBlock.w / 2, powBlock.y + powBlock.h / 2, '#38bdf8', 22, 6);
    addFloatingText(powBlock.x, powBlock.y - 15, 'POW !!', '#38bdf8');

    // Étourdit tous les ennemis au sol
    enemies.forEach((enemy) => {
        // The red turtle hops: it counts as grounded for the POW block
        if ((enemy.onGround || enemy.bouncing || (enemy.type === 'tortue' && enemy.red)) && enemy.state === 'walk') {
            enemy.vy = -7;
            enemy.state = 'stunned';
            enemy.stunTimer = Math.round(S.stun * 60);
            enemy.vx = 0;
            countFlip(player, enemy);
        }
    });
    if (teamMatch) teamPow(player);
    if (quest) questPow();
}

/**
 * Attribution de points et vérification de victoire
 */
function awardPoint(player, reasonText = '+1 PT') {
    if (teamMatch) return; // team modes have their own score
    if (quest) { quest.coins++; addFloatingText(player.x, player.y - 24, reasonText, '#4ade80'); return; }
    if (cupMatch && cupMatch.champion) { championCoin(player); return; }
    player.score++;
    addFloatingText(player.x, player.y - 24, reasonText, '#4ade80');
    checkVictoryCondition();
}

function damagePlayer(target, attacker = null) {
    if (teamMatch) { teamDamage(target, attacker); return; }
    if (quest) { questDamage(target); return; }
    if (target.boss && !attacker) return; // monsters only hurt the Champion when they are kicked at him
    if (target.invulnTimer > 0 || target.starTimer > 0) return;
    target.hearts--;
    target.invulnTimer = Math.round(S.invuln * 60);
    target.vy = -7.5;
    screenShake = 10;
    audio.hurt();
    addParticles(target.x + target.w / 2, target.y + target.h / 2, '#f43f5e', 18, 5);
    addFloatingText(target.x, target.y - 20, '-1 ♥', '#f43f5e');

    // A hit only costs a heart: points come from coins alone
    checkVictoryCondition();
}

function checkVictoryCondition() {
    if (gameState !== 'playing' || teamMatch || quest) return;
    const p1 = players[0];
    const p2 = players[1];

    let winner = null;
    let reason = '';

    if (p1.score >= TARGET_SCORE) {
        winner = p1;
        reason = `${p1.hero.name} atteint ${TARGET_SCORE} points !`;
    } else if (p2.score >= TARGET_SCORE) {
        winner = p2;
        reason = `${p2.hero.name} atteint ${TARGET_SCORE} points !`;
    } else if (p1.hearts <= 0) {
        winner = p2;
        reason = `${p1.hero.name} n'a plus de cœurs !`;
    } else if (p2.hearts <= 0) {
        winner = p1;
        reason = `${p2.hero.name} n'a plus de cœurs !`;
    }

    if (winner) {
        gameState = 'gameover';
        audio.win();
        const titleEl = document.getElementById('victory-title');
        const subEl = document.getElementById('victory-subtitle');
        titleEl.textContent = `VICTOIRE DE ${winner.name} (${winner.hero.name.toUpperCase()}) !`;
        titleEl.className = `font-arcade text-lg sm:text-2xl mb-2 leading-relaxed ${winner.id === 1 ? 'text-sky-400' : 'text-rose-400'}`;
        subEl.textContent = `${reason} - Score : ${p1.score} à ${p2.score}`;
        document.getElementById('victory-overlay').classList.remove('hidden');
        recordDuel(winner);
        if (cupMatch) cupMatchOver(winner);
        lockVictoryInput();
        if (onlineRole === 'host') {
            net.send({ t: 'over', title: titleEl.textContent, w: winner.id, sub: subEl.textContent });
        }
    }
}

/**
 * Intelligence Artificielle tactique pour le mode 1 Joueur vs IA
 * Facile (1) : le bot d'origine, une décision toutes les 10 images.
 * Normal (2) : esquive seulement ce qui vient vers lui, prend les pièces à sa portée, vise le monstre étourdi le plus proche.
 * Difficile (3) : en plus, prend aussi les pièces en hauteur, choisit le monstre étourdi dont le coup partira vers le joueur,
 *                 et déclenche le bloc POW quand deux monstres au moins marchent au sol.
 */
function computeAIInputs(ai) {
    const input = { left: false, right: false, jump: false };
    // A jump route is followed to its end, whatever happens around
    const underway = duelScript(ai);
    if (underway) return underway;
    if (ai.aiJumpCooldown > 0) ai.aiJumpCooldown--;
    if (ai.aiPowCd > 0) ai.aiPowCd--;
    const level = Math.round(ai.aiLevel || S.aiLevel);
    const smart = level >= 2;
    const hard = level >= 3;
    const aiCx = ai.x + ai.w / 2;
    const wrapDx = (fromX, toX) => {
        let d = toX - fromX;
        if (d > W / 2) d -= W;
        if (d < -W / 2) d += W;
        return d;
    };
    const foe = players.find((q) => q !== ai && !(q.out > 0)) || null;

    // 1. Priorité : éviter un monstre glissant ou qui marche tout près (dès le niveau Normal, seulement s'il vient vers le bot)
    // Difficile : plus prudent, et sans crainte pendant l'invulnérabilité qui suit une blessure
    // With an angelic star the bot fears nothing
    // With the frantic hammer it only avoids what comes from behind: the monsters in front get crushed
    const dodgeR = hard ? 115 : 85;
    const feared = ai.hammerTimer > 0
        ? enemies.filter((e) => !(((e.x + e.w / 2) - aiCx) * ai.facing > 0 && Math.abs((e.x + e.w / 2) - aiCx) < 110))
        : enemies;
    for (const e of ((hard && ai.invulnTimer > 30) || ai.starTimer > 0 ? [] : feared)) {
        const dx = (e.x + e.w / 2) - aiCx;
        const dy = Math.abs(e.y - ai.y);
        // Un monstre lancé arrive vite (8 px par image) : le bot saute dès qu'il le voit venir
        if (smart && e.state === 'sliding' && dy < 45 && Math.abs(dx) < (hard ? 210 : 170) && dx * e.vx < 0) {
            if (ai.onGround && ai.aiJumpCooldown === 0) {
                input.jump = true;
                ai.aiJumpCooldown = 28;
            }
            return input;
        }
        if (dy < 45 && Math.abs(dx) < dodgeR) {
            if (e.state === 'sliding' || e.state === 'walk') {
                if (smart && Math.abs(dx) >= 60 && dx * e.vx > 0) continue; // il s'éloigne
                if (ai.onGround && ai.aiJumpCooldown === 0) {
                    input.jump = true;
                    ai.aiJumpCooldown = 28;
                }
                if (dx > 0) input.left = true;
                else input.right = true;
                return input;
            }
        }
    }

    // 2. Chercher une cible : monstre étourdi à pousser, pièce, bloc POW, monstre à frapper par dessous
    let targetX = W / 2;
    let targetY = FLOOR_Y;
    let action = 'patrol';

    let stunned = null;
    if (!smart) {
        stunned = enemies.find((e) => e.state === 'stunned') || null;
    } else {
        let bestScore = Infinity;
        for (const e of enemies) {
            if (e.state !== 'stunned') continue;
            const ecx = e.x + e.w / 2;
            let score = Math.hypot(e.x - ai.x, e.y - ai.y);
            // Difficile : un coup qui part vers le joueur peut le toucher (point de KO)
            if (hard && foe && wrapDx(ecx, foe.x + foe.w / 2) * wrapDx(aiCx, ecx) > 0 && Math.abs(foe.y - e.y) < 80) score -= 160;
            if (score < bestScore) { bestScore = score; stunned = e; }
        }
    }

    // Pièce (ou étoile) à prendre. Les pièces sont la seule source de points : dès le niveau Normal le bot va les chercher
    // sur une autre brique en suivant les trajets appris (duelTravel), l'étoile passe avant.
    let coin = null;
    let coinRoute = false;
    // Facile y va aussi, mais hésite (sa marche est celle du niveau Facile) et ignore l'étoile.
    if (coins.length > 0 || (smart && (stars.length > 0 || hammers.length > 0))) {
        if (!ai.nav || ai.navHero !== ai.hero) { ai.nav = navFor(ai.hero); ai.navHero = ai.hero; ai.brain = newBrain(); }
        const here = ai.onGround ? surfaceUnder(ai, ai.nav.surfaces) : -1;
        let bestCost = Infinity;
        for (const c of (smart ? coins.concat(stars, hammers) : coins)) {
            const rise = (ai.y + ai.h) - (c.y + c.h);
            const dxc = Math.abs(wrapDx(aiCx, c.x + c.w / 2));
            let cost = Infinity;
            let route = false;
            if (Math.abs(rise) < 40 && dxc < (hard ? 520 : 380)) cost = dxc;
            else if (here >= 0) {
                const cs = surfaceBelow(ai.nav.surfaces, c.x + c.w / 2, c.y + c.h, navAll(ai.nav));
                if (cs !== here && nextHop(ai.nav, here, cs) >= 0) { cost = dxc + 160; route = true; }
            } else if (rise >= 40 && rise < 100 && dxc < (hard ? 160 : 110)) cost = dxc;
            if (stars.includes(c)) cost -= 150;
            else if (hammers.includes(c)) cost -= 110;
            if (cost < bestCost) { bestCost = cost; coin = c; coinRoute = route; }
        }
    }
    // Invincible or armed with the hammer: hunt the nearest monster, each one beaten leaves a coin
    let hunted = null;
    if ((ai.starTimer > 0 || ai.hammerTimer > 0) && enemies.length > 0) {
        let bestD = Infinity;
        for (const e of enemies) {
            const d = Math.hypot(e.x - ai.x, e.y - ai.y);
            if (d < bestD) { bestD = d; hunted = e; }
        }
    }

    const stunnedDist = stunned ? Math.abs(wrapDx(aiCx, stunned.x + stunned.w / 2)) : Infinity;
    const walkers = hard ? enemies.filter((e) => e.state === 'walk' && (e.onGround || e.bouncing)).length : 0;
    const onFloor = ai.y + ai.h >= FLOOR_Y - 2;

    if (hunted) {
        targetX = hunted.x + hunted.w / 2;
        targetY = hunted.y;
        action = 'hunt';
    } else if (stunned && !(coin && stunnedDist > 200)) {
        targetX = stunned.x + stunned.w / 2;
        targetY = stunned.y;
        action = 'kick';
    } else if (coin) {
        if (coinRoute) {
            const step = duelTravel(ai, { x: coin.x + coin.w / 2, y: coin.y + coin.h });
            if (step) return step;
        }
        targetX = coin.x + coin.w / 2;
        targetY = coin.y;
        action = 'coin';
    } else if (hard && walkers >= 2 && powBlock.charges > 0 && ai.aiPowCd === 0 && onFloor) {
        targetX = powBlock.x + powBlock.w / 2;
        targetY = powBlock.y + powBlock.h;
        action = 'pow';
    } else if (enemies.length > 0) {
        // Choisir l'ennemi le plus proche
        let best = enemies[0];
        let bestDist = 9999;
        for (const e of enemies) {
            const d = Math.hypot(e.x - ai.x, e.y - ai.y);
            if (d < bestDist) {
                bestDist = d;
                best = e;
            }
        }
        targetX = best.x + best.w / 2;
        targetY = best.y + 52; // Se placer juste sous la plateforme de l'ennemi
        action = 'bump';
    } else if (coins.length > 0) {
        targetX = coins[0].x;
        targetY = coins[0].y;
    }

    // Déplacement horizontal vers la cible (avec gestion simple du wrap-around)
    const diffX = wrapDx(aiCx, targetX);

    if (diffX < -14) input.left = true;
    else if (diffX > 14) input.right = true;

    // Saut si la cible est plus haute ou si on est juste sous un ennemi à frapper
    if (ai.onGround && ai.aiJumpCooldown === 0) {
        if (action === 'pow') {
            if (Math.abs(diffX) < 14) {
                input.jump = true;
                ai.aiJumpCooldown = 25;
                ai.aiPowCd = 900; // une seule tentative à la fois
            }
        } else if (action === 'bump' && Math.abs(diffX) < 35 && ai.y > targetY - 15 && ai.y < targetY + 85) {
            input.jump = true;
            ai.aiJumpCooldown = 25;
        } else if (targetY < ai.y - 45 && Math.abs(diffX) < 140) {
            input.jump = true;
            ai.aiJumpCooldown = 30;
        }
    }

    return input;
}

let playerBumpCooldown = 0;

/**
 * Movement of one fighter for one step, without any side effect: also used by the AI planner
 */
function movePlayer(p, moveLeft, moveRight, wantJump) {
    const moved = { jumped: false, pow: false, bumps: [], feet: 0 };

    // Accélération horizontale et friction (adaptée à l'arène, ex: glace)
    if (moveLeft) {
        p.vx -= currentLevel.accel;
        p.facing = -1;
    }
    if (moveRight) {
        p.vx += currentLevel.accel;
        p.facing = 1;
    }

    // Limite de vitesse max du héros
    const maxSpeed = p.hero.speed * S.playerSpeed;
    if (p.vx > maxSpeed) p.vx = maxSpeed;
    if (p.vx < -maxSpeed) p.vx = -maxSpeed;

    if (!moveLeft && !moveRight) {
        p.vx *= currentLevel.friction;
        if (Math.abs(p.vx) < 0.1) p.vx = 0;
    }

    // Saut
    if (wantJump && p.onGround) {
        p.vy = p.hero.jumpForce * S.jumpPower;
        p.onGround = false;
        moved.jumped = true;
        moved.feet = p.y + p.h;
    }

    // Gravité
    p.vy += GRAVITY;
    if (p.vy > 13) p.vy = 13;

    // Déplacement horizontal + wrap
    p.x += p.vx;
    wrapEntity(p);

    // Déplacement vertical & collisions plateformes
    const prevY = p.y;
    p.y += p.vy;
    p.onGround = false;

    // Collision avec le sol principal
    if (p.y + p.h >= FLOOR_Y) {
        p.y = FLOOR_Y - p.h;
        p.vy = 0;
        p.onGround = true;
    }

    // Collision avec le Bloc POW central (in team modes the block stays solid while recharging)
    if ((powBlock.charges > 0 || powBlock.solid) && checkAABB(p, powBlock)) {
        if (p.vy < 0 && prevY >= powBlock.y + powBlock.h - 8) {
            p.y = powBlock.y + powBlock.h;
            p.vy = 1.5;
            moved.pow = true;
        } else if (p.vy > 0 && prevY + p.h <= powBlock.y + 10) {
            p.y = powBlock.y - p.h;
            p.vy = 0;
            p.onGround = true;
        }
    }

    // Collisions avec les plateformes de briques
    for (const plat of currentLevel.platforms) {
        if (checkAABB(p, plat)) {
            // Atterrissage par le dessus
            if (p.vy >= 0 && prevY + p.h <= plat.y + 12) {
                p.y = plat.y - p.h;
                p.vy = 0;
                p.onGround = true;
            }
            // Frappe par le dessous avec la tête !
            else if (p.vy < 0 && prevY >= plat.y + plat.h - 12) {
                p.y = plat.y + plat.h;
                p.vy = 2.0;
                moved.bumps.push(plat);
            }
        }
    }
    return moved;
}

/**
 * Mise à jour de la physique des joueurs
 */
function updatePlayers() {
    players.forEach((p) => {
        if (p.out > 0) return; // knocked out in a team mode, waiting to respawn
        if (p.invulnTimer > 0) p.invulnTimer--;
        if (p.starTimer > 0) p.starTimer--;

        // Lecture des commandes
        let moveLeft = false;
        let moveRight = false;
        let wantJump = false;

        if (teamMatch) {
            const cmd = teamInput(p);
            moveLeft = cmd.left;
            moveRight = cmd.right;
            wantJump = cmd.jump;
        } else if (p.isAI) {
            // Facile hesite, Normal decide toutes les 2 images, Difficile a chaque image ; a jump route is followed image by image
            const delay = (p.brain && p.brain.script) ? 1 : ([1, 10, 2, 1][Math.round(p.aiLevel || S.aiLevel)] || 2);
            if (!p.aiCmd || frameCount % delay === 0) p.aiCmd = computeAIInputs(p);
            moveLeft = p.aiCmd.left;
            moveRight = p.aiCmd.right;
            wantJump = p.aiCmd.jump;
        } else if (p.remote) {
            moveLeft = remoteInput.left;
            moveRight = remoteInput.right;
            wantJump = remoteInput.jump;
        } else if (p.id === 1) {
            // Alone on the keyboard (online, or a solo run), the arrows drive J1 too
            const arrows = (cupMatch || quest) ? !players.some((q) => q !== p && !q.isAI) : selectedMode === 'online';
            const pd = padNow[0];
            moveLeft = keys['KeyA'] || keys['KeyQ'] || (arrows && keys['ArrowLeft']) || !!(pd && pd.l);
            moveRight = keys['KeyD'] || (arrows && keys['ArrowRight']) || !!(pd && pd.r);
            wantJump = keys['KeyW'] || keys['KeyZ'] || keys['Space'] || (arrows && (keys['ArrowUp'] || keys['Enter'])) || !!(pd && pd.j);
        } else {
            const pd = padNow[1];
            moveLeft = keys['ArrowLeft'] || !!(pd && pd.l);
            moveRight = keys['ArrowRight'] || !!(pd && pd.r);
            wantJump = keys['ArrowUp'] || keys['Enter'] || !!(pd && pd.j);
        }

        p.prevBottom = p.y + p.h;
        const moved = movePlayer(p, moveLeft, moveRight, wantJump);
        if (moved.jumped) {
            audio.jump();
            addParticles(p.x + p.w / 2, moved.feet, '#cbd5e1', 5, 2);
        }
        if (moved.pow) triggerPowBlock(p);
        moved.bumps.forEach((plat) => triggerPlatformBump(p, plat, p.x + p.w / 2));

        if (Math.abs(p.vx) > 0.4) p.animFrame += 0.25;
        else p.animFrame = 0;
    });

    // Rebond amical si les deux joueurs se percutent en l'air (option « Collision entre personnages »)
    if (!teamMatch && !quest && players.length === 2 && Math.round(S.collision) >= 1 && checkAABB(players[0], players[1])) {
        const p1 = players[0];
        const p2 = players[1];
        const push = p1.x < p2.x ? -3.5 : 3.5;
        p1.vx = push;
        p2.vx = -push;
        // One sound per contact: re-armed once the players have been apart for a while
        if (playerBumpCooldown === 0) audio.bump();
        playerBumpCooldown = 20;
    } else if (playerBumpCooldown > 0) {
        playerBumpCooldown--;
    }
}

/**
 * Frantic hammer: blows of every hero who carries one. Whatever the head of the hammer touches while it is down
 * is crushed (a coin comes out of a pipe, as for any beaten monster). The main monster of the Décapsuleur mode
 * only takes a blow from below per swing and is crushed once it is flipped. With the "collision between
 * characters" option on, a blow also shoves the opponent it touches (no damage, whatever the mode).
 */
function updateHammerBlows() {
    players.forEach((p) => {
        if (!(p.hammerTimer > 0) || p.out > 0) return;
        p.hammerTimer--;
        if (p.dazeTimer > 0 || p.hammerTimer <= 0) return; // a dazed hero cannot swing
        const ph = hammerPhase(p);
        if (ph === SWING_STRIKE[0]) {
            p.swingHit = [];
            audio.hammer();
            addParticles(p.x + p.w / 2 + p.facing * 40, p.y + p.h - 4, '#fdba74', 5, 2.5);
        }
        if (!hammerStriking(p)) return;
        if (!p.swingHit) p.swingHit = [];
        const box = hammerBox(p);
        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            if (!checkAABB(box, e) || p.swingHit.includes(e)) continue;
            if (e.type === 'roi' && e.state !== 'stunned') {
                p.swingHit.push(e);
                bumpEnemy(e, p);
                screenShake = Math.max(screenShake, 6);
                continue;
            }
            countFlip(p, e);
            audio.kick();
            screenShake = Math.max(screenShake, 5);
            addParticles(e.x + e.w / 2, e.y + e.h / 2, '#fdba74', 16, 5);
            addFloatingText(e.x, e.y - 12, e.type === 'roi' ? 'BOUCHON SAUTÉ !' : 'ÉCRASÉ !', '#fdba74');
            spawnCoinFromPipe(e.value || 1);
            enemies.splice(i, 1);
        }
        if (Math.round(S.collision) >= 1) {
            players.forEach((q) => {
                if (q === p || q.out > 0 || p.swingHit.includes(q) || (teamMatch && q.team === p.team) || quest) return;
                if (!checkAABB(box, q)) return;
                p.swingHit.push(q);
                q.vx = p.facing * 7;
                q.vy = Math.min(q.vy, -3);
                audio.bump();
            });
        }
    });
}

// A kicked monster counts down from KICK_FRAMES while it slides
const KICK_FRAMES = 160;
const KICK_SAFE_FRAMES = 20;

/**
 * Mise à jour des ennemis et interactions
 */
function updateEnemies() {
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.animTimer += 0.15;

        // Gestion de l'étourdissement
        if (e.state === 'stunned') {
            e.stunTimer--;
            e.vx *= 0.85;
            if (e.stunTimer <= 0) {
                e.state = 'walk';
                e.vx = e.dir * walkPace(e, 2.0, 3.2);
            }
        }

        // The red turtle hops now and then while it walks
        if (e.type === 'tortue' && e.red && e.state === 'walk' && e.onGround) {
            e.jumpTimer--;
            if (e.jumpTimer <= 0) {
                e.vy = RED_TURTLE_JUMP;
                e.onGround = false;
                e.jumpTimer = 55 + Math.floor(Math.random() * 70);
            }
        }

        // Gravité
        e.vy += GRAVITY;
        if (e.vy > 12) e.vy = 12;

        e.x += (e.state === 'sliding' ? e.vx : e.vx * S.monsterSpeed);
        wrapEntity(e);

        const prevY = e.y;
        e.y += e.vy;
        e.onGround = false;

        // Sol principal
        let floorContact = false;
        if (e.y + e.h >= FLOOR_Y) {
            e.y = FLOOR_Y - e.h;
            e.onGround = true;
            floorContact = true;
            if (e.type === 'sphere' && e.state === 'walk') {
                e.vy = -8.2; // La sphère rebondit en continu
                e.onGround = false;
                e.bouncing = true;
            } else {
                e.vy = 0;
            }
        }

        // Plateformes
        for (const plat of currentLevel.platforms) {
            if (e.vy >= 0 && prevY + e.h <= plat.y + 12 && checkAABB(e, plat)) {
                e.y = plat.y - e.h;
                e.onGround = true;
                if (e.type === 'sphere' && e.state === 'walk') {
                    e.vy = -8.2;
                    e.onGround = false;
                    e.bouncing = true;
                } else {
                    e.vy = 0;
                }
            }
        }

        if (e.type === 'tonneau' && floorContact && e.state === 'walk' && BOTTOM_PIPES.some((b) => checkAABB(e, b))) {
            enemies.splice(i, 1);
            continue;
        }

        // Recyclage par les tuyaux du bas vers le haut (mécanique emblématique)
        if (floorContact && e.state === 'walk') {
            for (const bPipe of BOTTOM_PIPES) {
                if (checkAABB(e, bPipe)) {
                    const topPipe = bPipe.dir === 1 ? TOP_PIPES[0] : TOP_PIPES[1];
                    e.x = bPipe.dir === 1 ? topPipe.x + topPipe.w - 10 : topPipe.x - 24;
                    e.y = topPipe.y + 10;
                    e.dir = bPipe.dir;
                    e.vx = e.dir * walkPace(e, 2.1, 3.3);
                    e.vy = 0;
                    e.bouncing = false;
                    addParticles(bPipe.x + bPipe.w / 2, bPipe.y + 20, currentLevel.pipeHighlight, 6, 2);
                }
            }
        }

        // Collision d'un ennemi glissant avec d'autres ennemis (Combo !)
        if (e.state === 'sliding') {
            for (let j = enemies.length - 1; j >= 0; j--) {
                if (i === j) continue;
                const other = enemies[j];
                if (checkAABB(e, other)) {
                    addParticles(other.x + other.w / 2, other.y + other.h / 2, '#fb923c', 14, 4.5);
                    audio.kick();
                    // The beaten monster releases a coin: no point for the combo itself
                    addFloatingText(other.x, other.y - 12, 'COMBO !', '#fb923c');
                    if (other.type !== 'tonneau') spawnCoinFromPipe(other.value || 1);
                    enemies.splice(j, 1);
                    if (j < i) i--;
                }
            }
        }

        // Interactions Joueurs <-> Ennemis
        let enemyRemoved = false;
        for (const p of players) {
            if (p.out > 0) continue;
            if (checkAABB(p, e)) {
                if (p.starTimer > 0) {
                    // Invincible hero: the monster is beaten on touch and leaves a coin
                    countFlip(p, e);
                    audio.kick();
                    addParticles(e.x + e.w / 2, e.y + e.h / 2, '#fde68a', 16, 5);
                    addFloatingText(e.x, e.y - 12, 'ÉLIMINÉ !', '#fde68a');
                    spawnCoinFromPipe(e.value || 1);
                    enemies.splice(i, 1);
                    enemyRemoved = true;
                    break;
                }
                if (e.state === 'stunned') {
                    // Le joueur donne un coup de pied dans l'ennemi étourdi !
                    const kickDir = (e.x + e.w / 2) >= (p.x + p.w / 2) ? 1 : -1;
                    if (e.type === 'roi') {
                        // The main monster is beaten for good: its cap pops off as a big coin
                        countFlip(p, e);
                        audio.kick();
                        addParticles(e.x + e.w / 2, e.y + e.h / 2, '#fb923c', 26, 6);
                        addParticles(e.x + e.w / 2, e.y + e.h / 2, '#fde047', 14, 5);
                        addFloatingText(e.x - 20, e.y - 12, 'BOUCHON SAUTÉ !', '#fb923c');
                        spawnCoinFromPipe(e.value || KING_VALUE);
                        enemies.splice(i, 1);
                        enemyRemoved = true;
                        break;
                    }
                    e.state = 'sliding';
                    e.vx = kickDir * 8.2;
                    e.vy = -2.5;
                    e.kickedBy = p;
                    e.stunTimer = KICK_FRAMES;
                    audio.kick();
                    addParticles(e.x + e.w / 2, e.y + e.h / 2, '#38bdf8', 12, 4);
                    // Beaten: a coin comes out of a top pipe, the point is on the coin
                    addFloatingText(e.x, e.y - 12, 'ÉJECTÉ !', '#38bdf8');
                    if (e.type !== 'tonneau') spawnCoinFromPipe(e.value || 1);
                } else if (e.state === 'sliding') {
                    // Un ennemi glissant blesse l'adversaire (mais pas celui qui vient de le lancer pendant 20 frames)
                    // In team modes a kicked monster never hurts the kicker's own team
                    if (teamMatch && e.kickedBy && e.kickedBy.team === p.team) {
                        // No friendly fire
                    } else if (quest && e.kickedBy && e.kickedBy !== p) {
                        // No friendly fire in the adventure
                    } else if (e.kickedBy && e.kickedBy.id === p.id && KICK_FRAMES - e.stunTimer < KICK_SAFE_FRAMES) {
                        // Protection courte au moment du tir
                    } else {
                        damagePlayer(p, e.kickedBy);
                    }
                } else {
                    // Contact direct avec un monstre actif : le joueur perd un cœur
                    damagePlayer(p, null);
                    // Turn away only once: no flip-flop while overlapping an invulnerable player
                    if (((p.x + p.w / 2) - (e.x + e.w / 2)) * e.dir > 0) {
                        e.dir *= -1;
                        e.vx = -e.vx;
                    }
                }
            }
        }

        // Supprimer un projectile glissant après un tour complet ou s'il sort après combo
        if (!enemyRemoved && e.state === 'sliding') {
            e.stunTimer--;
            if (e.stunTimer < -160) {
                addParticles(e.x + e.w / 2, e.y + e.h / 2, '#cbd5e1', 8, 3);
                enemies.splice(i, 1);
            }
        }
    }
}

/**
 * Mise à jour des pièces et particules
 */
// A coin that came out of a pipe falls, bounces on the bricks and slows down on the ground
function moveCoin(c) {
    c.vy += GRAVITY * 0.85;
    if (c.vy > 10) c.vy = 10;
    c.x += c.vx;
    if (c.x < 0) { c.x = 0; c.vx = Math.abs(c.vx); }
    if (c.x + c.w > W) { c.x = W - c.w; c.vx = -Math.abs(c.vx); }
    const prevY = c.y;
    c.y += c.vy;
    let landed = false;
    if (c.y + c.h >= FLOOR_Y) {
        c.y = FLOOR_Y - c.h;
        landed = true;
    } else if (c.vy >= 0) {
        for (const plat of currentLevel.platforms) {
            if (prevY + c.h <= plat.y + 12 && checkAABB(c, plat)) {
                c.y = plat.y - c.h;
                landed = true;
                break;
            }
        }
    }
    if (landed) {
        if (c.vy > 2.5) c.vy = -c.vy * 0.45;
        else c.vy = 0;
        c.vx *= 0.9;
        if (Math.abs(c.vx) < 0.05) c.vx = 0;
    }
}

// The wandering angelic star hops along the bricks like a ball
function moveStar(s) {
    s.vy += GRAVITY * 0.85;
    if (s.vy > 11) s.vy = 11;
    s.x += s.vx;
    wrapEntity(s);
    const prevY = s.y;
    s.y += s.vy;
    if (s.y + s.h >= FLOOR_Y) {
        s.y = FLOOR_Y - s.h;
        s.vy = -9.4;
        return;
    }
    if (s.vy < 0) return;
    for (const plat of currentLevel.platforms) {
        if (prevY + s.h <= plat.y + 12 && checkAABB(s, plat)) {
            s.y = plat.y - s.h;
            s.vy = -9.4;
            return;
        }
    }
}

function updateCoinsAndParticles() {
    for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.life--;
        c.bob += 0.1;
        if (c.life <= 0) {
            coins.splice(i, 1);
            continue;
        }
        moveCoin(c);
        for (const p of players) {
            if (p.out > 0) continue;
            if (checkAABB(p, c)) {
                audio.coin();
                addParticles(c.x + c.w / 2, c.y + c.h / 2, '#fde047', c.value > 1 ? 24 : 10, 3.5);
                if (teamMatch) teamCoinTaken(p, c.value || 1);
                else awardPoint(p, '+1 PIÈCE !');
                coins.splice(i, 1);
                break;
            }
        }
    }

    for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        s.life--;
        if (s.life <= 0) {
            addParticles(s.x + s.w / 2, s.y + s.h / 2, '#fef3c7', 10, 3);
            stars.splice(i, 1);
            continue;
        }
        moveStar(s);
        for (const p of players) {
            if (p.out > 0) continue;
            if (checkAABB(p, s)) {
                p.starTimer = STAR_FRAMES;
                audio.star();
                addParticles(p.x + p.w / 2, p.y + p.h / 2, '#fde68a', 22, 5);
                addFloatingText(p.x, p.y - 24, 'INVINCIBLE !', '#fde68a');
                stars.splice(i, 1);
                break;
            }
        }
    }

    for (let i = hammers.length - 1; i >= 0; i--) {
        const h = hammers[i];
        h.life--;
        if (h.life <= 0) {
            addParticles(h.x + h.w / 2, h.y + h.h / 2, '#fdba74', 10, 3);
            hammers.splice(i, 1);
            continue;
        }
        moveStar(h);
        for (const p of players) {
            if (p.out > 0) continue;
            if (checkAABB(p, h)) {
                p.hammerTimer = HAMMER_FRAMES;
                p.swingHit = [];
                audio.star();
                addParticles(p.x + p.w / 2, p.y + p.h / 2, '#fdba74', 20, 5);
                addFloatingText(p.x - 14, p.y - 24, 'MARTEAU !', '#fdba74');
                hammers.splice(i, 1);
                break;
            }
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.15;
        pt.life--;
        if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y -= 0.8;
        ft.life--;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    for (let i = brickBumps.length - 1; i >= 0; i--) {
        brickBumps[i].timer--;
        if (brickBumps[i].timer <= 0) brickBumps.splice(i, 1);
    }

    if (powBlock.bumpTimer > 0) powBlock.bumpTimer--;
    if (screenShake > 0) screenShake--;
}

/**
 * ============================================================================
 * RENDU PIXEL-ART PROCÉDURAL SUR CANVAS
 * ============================================================================
 */
function drawBackgroundAndArena() {
    // Dégradé de fond
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, currentLevel.bgTop);
    grad.addColorStop(1, currentLevel.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Grille rétro subtile en arrière-plan
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    drawBackdrop(currentLevel.backdrop);
    if (DISP.gfx >= 2) drawAmbient();

    // Sol principal pavé
    ctx.fillStyle = currentLevel.brickShadow;
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.fillStyle = currentLevel.brickColor;
    ctx.fillRect(0, FLOOR_Y, W, 10);
    for (let x = 0; x < W; x += 32) {
        ctx.fillStyle = currentLevel.brickHighlight;
        ctx.fillRect(x + 2, FLOOR_Y + 2, 28, 3);
        ctx.strokeStyle = '#090d16';
        ctx.strokeRect(x, FLOOR_Y + 10, 32, 22);
    }

    // Plateformes de briques (avec effet de soulèvement lorsqu'elles sont frappées)
    for (const plat of currentLevel.platforms) {
        const tileW = 24;
        const cols = Math.floor(plat.w / tileW);
        for (let c = 0; c < cols; c++) {
            const bx = plat.x + c * tileW;
            let by = plat.y;

            // Décalage vertical si une onde de choc est proche
            for (const bump of brickBumps) {
                const dist = Math.abs((bx + tileW / 2) - bump.x);
                if (Math.abs(plat.y - bump.y) < 5 && dist < bump.radius) {
                    by -= Math.sin((bump.timer / 14) * Math.PI) * 9 * (1 - dist / bump.radius);
                }
            }

            ctx.fillStyle = currentLevel.brickColor;
            ctx.fillRect(bx, by, tileW - 1, plat.h);
            ctx.fillStyle = currentLevel.brickHighlight;
            ctx.fillRect(bx, by, tileW - 1, 4);
            ctx.fillStyle = currentLevel.brickShadow;
            ctx.fillRect(bx, by + plat.h - 4, tileW - 1, 4);
        }
    }

    // Bloc POW central
    if (powBlock.charges > 0 || powBlock.solid) {
        const py = powBlock.y - (powBlock.bumpTimer > 0 ? 8 : 0);
        ctx.fillStyle = powBlock.charges > 0 ? '#0284c7' : '#334155';
        ctx.fillRect(powBlock.x, py, powBlock.w, powBlock.h);
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 3;
        ctx.strokeRect(powBlock.x, py, powBlock.w, powBlock.h);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('POW', powBlock.x + powBlock.w / 2, py + 21);

        // Indicateur de charges restantes
        for (let c = 0; c < powBlock.charges; c++) {
            ctx.fillStyle = '#fde047';
            ctx.fillRect(powBlock.x + 10 + c * 12, py + powBlock.h + 4, 8, 4);
        }
    }

    // Tuyaux (Haut & Bas)
    const drawPipe = (pipe) => {
        ctx.fillStyle = currentLevel.pipeColor;
        ctx.fillRect(pipe.x, pipe.y, pipe.w, pipe.h);
        ctx.fillStyle = currentLevel.pipeHighlight;
        ctx.fillRect(pipe.x, pipe.y + 5, pipe.w, 8);
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 2;
        ctx.strokeRect(pipe.x, pipe.y, pipe.w, pipe.h);

        // Embout du tuyau
        const lipX = pipe.dir === 1 ? pipe.x + pipe.w - 14 : pipe.x;
        ctx.fillStyle = currentLevel.pipeColor;
        ctx.fillRect(lipX, pipe.y - 4, 14, pipe.h + 8);
        ctx.strokeRect(lipX, pipe.y - 4, 14, pipe.h + 8);
    };
    TOP_PIPES.forEach(drawPipe);
    BOTTOM_PIPES.forEach(drawPipe);
}
