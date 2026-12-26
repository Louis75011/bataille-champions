/**
 * ============================================================================
 * AVENTURE « LA RECONQUÊTE » : un ou deux joueurs côte à côte, trois quartiers, neuf étapes, trois boss.
 * Créations originales, dans le moteur du duel : mêmes héros, mêmes monstres, mêmes briques.
 *
 * Règle commune à tous les boss : l'étourdir (frapper la brique sous ses pieds, ou bloc POW), puis lui
 * sauter sur la tête. Chacun a en plus sa faiblesse : les tonneaux renvoyés (Gorgulus), le repos (Ignivolus).
 * À deux, un héros à terre revient après quelques secondes tant que l'autre tient debout.
 * ============================================================================
 */
const ADV_KEY = 'bataille-champions-aventure-v1';
const ADV_REVIVE = 7 * 60;
const ADV_HEARTS = [0, 5, 4, 3]; // by difficulty
const BOSS_SHIELD = 100;         // invulnerable after a blow
const BOSS_DAZE = [0, 360, 300, 240];

const ADV_WORLDS = ['Les égouts de la ville', 'La forge et le glacier', 'Les cimes', 'Après la victoire'];
const ADV_FINAL = 8;          // the dragon: the city is free
const ADV_HEART_EVERY = 20 * 60; // a heart comes out of a pipe when someone is hurt
const ADV_STAGES = [
    { name: 'La descente', arena: 0, goal: 'purge', target: 6, max: 3 },
    { name: 'Le denier de l\'aqueduc', arena: 6, goal: 'coins', target: 6, max: 4 },
    { name: 'Gorgulus, le singe du beffroi', arena: 0, boss: 'singe', max: 0 },
    { name: 'Le pont de glace', arena: 1, goal: 'survive', target: 60, max: 4 },
    { name: 'La forge', arena: 2, goal: 'purge', target: 10, max: 5 },
    { name: 'Basilic, le roi lézard', arena: 2, boss: 'lezard', max: 2 },
    { name: 'Le cloître de nuit', arena: 7, goal: 'coins', target: 9, max: 5 },
    { name: 'La citadelle', arena: 5, goal: 'purge', target: 12, max: 5 },
    { name: 'Ignivolus, le dragon d\'airain', arena: 5, theme: 3, boss: 'dragon', max: 1 },
    { name: 'La revanche des trois', arena: 8, boss: 'singe', rush: ['lezard', 'dragon'], max: 1 }
];
const BOSSES = {
    singe: { name: 'GORGULUS', hp: 4, w: 70, h: 62, hopEvery: 6 * 60, hint: 'Renvoyez-lui ses tonneaux : frappez dessous, puis poussez !' },
    lezard: { name: 'BASILIC', hp: 4, w: 56, h: 66, hopEvery: 3.5 * 60, hint: 'Frappez sous ses pieds, puis sautez sur sa tête !' },
    dragon: { name: 'IGNIVOLUS', hp: 5, w: 92, h: 54, hopEvery: 8 * 60, hint: 'Attendez qu\'il se pose, puis sautez-lui sur la tête !' }
};
const ADV_STORY = {
    0: [
        { title: 'La ville est prise', text: 'Des bêtes sont sorties de dessous la ville. L\'abbé Dom Anselme vous confie la reconquête : les égouts, la forge, puis les cimes.' },
        { title: 'Côte à côte', text: 'Frappez sous les briques pour retourner les monstres, puis poussez-les. À deux, un héros tombé se relève tant que l\'autre tient.', ok: 'En avant' }
    ],
    3: [{ title: 'La forge', text: '« Les égouts sont libres, dit l\'abbé. Mais le roi lézard tient la forge, au-delà du glacier. »', ok: 'En avant' }],
    6: [{ title: 'Les cimes', text: '« Reste le dragon d\'airain, au-dessus de la citadelle. Allez, et ne laissez personne derrière. »', ok: 'En avant' }]
};
const ADV_END = [
    { title: 'La ville est libre', text: 'Ignivolus s\'abat, et les cloches sonnent. Dom Anselme chante le Te Deum sur le parvis.' },
    { title: 'Fortes fortuna adiuvat', text: 'La fortune sourit aux audacieux. Merci d\'avoir tenu ensemble.', ok: 'Amen' }
];

let quest = null; // the stage being played
let advStage = 0; // the stage selected on the screen (kept for "again" and "next")

function loadAdventure() {
    const save = { humans: 2, heroes: [0, 1], open: 0, done: false, stars: [], times: [] };
    try {
        const o = JSON.parse(localStorage.getItem(ADV_KEY) || 'null');
        if (o) {
            save.humans = o.humans === 1 ? 1 : 2;
            save.heroes = [0, 1].map((i) => clampHero(o.heroes && o.heroes[i]));
            save.open = Math.max(0, Math.min(ADV_STAGES.length - 1, o.open | 0));
            save.done = !!o.done;
            // Finished before the rematch existed: it is open
            if (save.done) save.open = Math.max(save.open, ADV_FINAL + 1);
            save.stars = ADV_STAGES.map((s, i) => Math.max(0, Math.min(3, (o.stars && o.stars[i]) | 0)));
            save.times = ADV_STAGES.map((s, i) => Math.max(0, (o.times && o.times[i]) | 0));
        }
    } catch (e) { /* storage unavailable */ }
    return save;
}
let advSave = loadAdventure();
function saveAdventure() {
    try { localStorage.setItem(ADV_KEY, JSON.stringify(advSave)); } catch (e) { /* storage unavailable */ }
}

/* ----- The screen: heroes and the nine stages ----- */
function renderAdventure() {
    const root = document.getElementById('adv-screen');
    // The saved game may have been replaced by a save code since the page was loaded
    advSave = loadAdventure();
    keepFocus(root, () => {
        const n = document.getElementById('adv-humans');
        n.textContent = '';
        [1, 2].forEach((k) => n.appendChild(parcoursChip(`adv-n-${k}`, k === 1 ? '1 joueur' : '2 joueurs', advSave.humans === k, () => {
            advSave.humans = k;
            saveAdventure();
            renderAdventure();
        })));
        const heroes = document.getElementById('adv-heroes');
        heroes.textContent = '';
        for (let i = 0; i < advSave.humans; i++) {
            heroes.appendChild(heroPicker(`adv-h${i}`, `JOUEUR ${i + 1}`, TEAM_INFO[i].color, advSave.heroes[i], (h) => {
                advSave.heroes[i] = h;
                saveAdventure();
                renderAdventure();
            }));
        }
        difficultyRow(document.getElementById('adv-difficulty'), renderAdventure);
        const map = document.getElementById('adv-map');
        map.textContent = '';
        ADV_WORLDS.forEach((world, w) => {
            const col = document.createElement('div');
            col.className = 'cup-round';
            const h = document.createElement('h3');
            h.textContent = world;
            col.appendChild(h);
            ADV_STAGES.slice(w * 3, w * 3 + 3).forEach((stage, k) => {
                const i = w * 3 + k;
                const locked = i > advSave.open;
                const b = parcoursChip(`adv-s-${i}`, `${locked ? '🔒' : (stage.boss ? '👑' : '⚔️')} ${w + 1}-${k + 1} ${stage.name}${starsText(advSave.stars[i])}`, i === advStage, () => {
                    advStage = i;
                    renderAdventure();
                });
                b.disabled = locked;
                col.appendChild(b);
            });
            map.appendChild(col);
        });
        document.getElementById('adv-preview').replaceChildren(stagePicture(ADV_STAGES[advStage]));
        document.getElementById('adv-goal').textContent = goalText(ADV_STAGES[advStage])
            + (advSave.times[advStage] ? ` Meilleur temps : ${formatTime(advSave.times[advStage])}.` : '')
            + (advSave.done ? ' Aventure accomplie.' : '');
    });
}
const starsText = (n) => (n ? ' ' + '★'.repeat(n) + '☆'.repeat(3 - n) : '');
function goalText(stage) {
    if (stage.rush) return 'Les trois boss à la suite, avec les mêmes cœurs : un seul est rendu entre deux combats.';
    if (stage.boss) return BOSSES[stage.boss].hint;
    if (stage.goal === 'coins') return `Ramassez ${stage.target} pièces (battez des monstres pour les faire sortir des tuyaux).`;
    if (stage.goal === 'survive') return `Tenez ${stage.target} secondes sur la glace.`;
    return `Chassez ${stage.target} monstres.`;
}
function openAdventure() {
    if (onlineRole) return;
    advSave = loadAdventure();
    advStage = advSave.open;
    renderAdventure();
    openSubScreen('adv-screen');
}

/* ----- A stage ----- */
function startStage(index = advStage) {
    const stage = ADV_STAGES[index];
    advStage = index;
    prepareArena(stage.arena, stage.theme === undefined ? stage.arena : stage.theme);
    const level = Math.round(S.aiLevel);
    powBlock = { x: W / 2 - 26, y: currentLevel.powY || 420, w: 52, h: 34, charges: 1, bumpTimer: 0, solid: true };
    const hearts = ADV_HEARTS[level];
    const duo = advSave.humans === 2;
    players = [];
    for (let i = 0; i < advSave.humans; i++) {
        const twin = i === 1 && advSave.heroes[1] === advSave.heroes[0];
        const p = createPlayer(i + 1, advSave.heroes[i], 0, i ? -1 : 1, twin ? 1 : 0);
        Object.assign(p, { isAI: false, remote: false, name: `J${i + 1}`, hearts, x: i ? W - 252 : 220, invulnTimer: 90 });
        players.push(p);
    }
    quest = {
        index, stage, level, hearts, beaten: 0, coins: 0, left: stage.goal === 'survive' ? stage.target * 60 : 0,
        maxEnemies: stage.max + (duo && stage.max > 1 ? 1 : 0), powWait: 0, shots: [], boss: null,
        message: stage.boss ? BOSSES[stage.boss].hint : goalText(stage), messageTimer: 300, outro: 0, ended: false,
        rush: stage.rush ? stage.rush.slice() : [], pickups: [], heartIn: ADV_HEART_EVERY, hurt: 0, time: 0,
        secondWind: !duo // alone, one fall is forgiven
    };
    // Perches of the boss: wide platforms every hero of the game can reach
    const surfaces = arenaSurfaces();
    const navs = players.map((p) => navFor(p.hero));
    quest.perches = surfaces
        .filter((s, i) => i < surfaces.length - 1 && navs.every((v) => v.reach.has(i)) && s.w >= 150)
        .map((s) => ({ x: s.x, y: s.y, w: s.w }));
    if (stage.boss) quest.boss = newBoss(stage.boss, duo, level);
    TARGET_SCORE = 999;
    if (!stage.boss) { spawnEnemy(1); spawnEnemy(-1); }
    runArena();
    if (ADV_STORY[index]) Salle.firstGuide(`aventure-${index}`, ADV_STORY[index]);
}

function newBoss(kind, duo, level) {
    const def = BOSSES[kind];
    const hp = def.hp + (duo ? 1 : 0) - (level === 1 ? 1 : 0);
    // Highest perch at the start, away from the heroes
    const perch = quest.perches.filter((s) => s.y < FLOOR_Y).sort((a, b) => a.y - b.y)[0] || quest.perches[0];
    const x = Math.min(W - def.w - 90, Math.max(90, perch.x + perch.w / 2 - def.w / 2));
    return {
        kind, def, hp, maxHp: hp, w: def.w, h: def.h, x, y: perch.y - def.h, perch, dir: -1,
        state: 'perch', timer: 0, shield: 60, attack: 150, hop: def.hopEvery, t: 0, from: null, to: null
    };
}

const questSay = (text) => { quest.message = text; quest.messageTimer = 180; };
const standing = () => players.filter((p) => !(p.out > 0));

function hurtBoss(b) {
    if (b.shield > 0 || b.state === 'dead') return false;
    b.hp--;
    b.shield = BOSS_SHIELD;
    screenShake = 14;
    audio.pow();
    addParticles(b.x + b.w / 2, b.y + b.h / 2, '#fde047', 30, 6);
    addFloatingText(b.x + b.w / 2 - 16, b.y - 16, b.hp > 0 ? `TOUCHÉ ! ${b.hp}` : 'VAINCU !', '#fde047');
    if (b.hp <= 0) {
        b.state = 'dead';
        b.vy = -8;
        quest.shots = [];
        enemies.forEach((e) => addParticles(e.x + e.w / 2, e.y + e.h / 2, '#cbd5e1', 6, 3));
        enemies = [];
        quest.outro = 120;
    } else {
        if (!b.fury && b.hp <= Math.floor(b.maxHp / 2)) {
            b.fury = true;
            addFloatingText(b.x + b.w / 2 - 16, b.y - 36, 'FURIEUX !', '#f87171');
            questSay(`${b.def.name} est furieux !`);
        }
        hopBoss(b);
    }
    return true;
}
function dazeBoss(b) {
    if (b.shield > 0 || b.state === 'dead' || b.state === 'dazed' || b.state === 'fly' || b.state === 'hop') return;
    b.state = 'dazed';
    b.timer = BOSS_DAZE[quest.level];
    audio.stun();
    addFloatingText(b.x + b.w / 2 - 16, b.y - 16, 'ÉTOURDI !', '#fde047');
    questSay('Sautez-lui sur la tête !');
}
// A leap along an arc to another perch: no collision on the way, so that the boss can never be stuck
function hopBoss(b, forced) {
    const others = quest.perches.filter((s) => s !== b.perch);
    const near = standing()[0];
    const perch = forced || others[Math.floor(Math.random() * others.length)] || b.perch;
    let cx = perch.x + 30 + Math.random() * Math.max(1, perch.w - 60);
    cx = Math.min(W - b.w / 2 - 80, Math.max(b.w / 2 + 80, cx));
    cx = Math.min(perch.x + perch.w - 10, Math.max(perch.x + 10, cx));
    // Never land on a hero
    if (near && Math.abs(near.x - cx) < 90 && Math.abs(near.y + near.h - perch.y) < 20) cx = perch.x + (near.x < perch.x + perch.w / 2 ? perch.w - 30 : 30);
    b.perch = perch;
    b.state = 'hop';
    b.t = 0;
    b.from = { x: b.x, y: b.y };
    b.to = { x: cx - b.w / 2, y: perch.y - b.h };
    b.dir = b.to.x >= b.from.x ? 1 : -1;
}

function barrel(b) {
    if (enemies.filter((e) => e.type === 'tonneau').length >= (advSave.humans === 2 ? 3 : 2) + (b.fury ? 1 : 0)) return;
    const target = standing()[0];
    const dir = target && target.x < b.x ? -1 : 1;
    enemies.push({
        type: 'tonneau', x: b.x + b.w / 2 - 17 + dir * 30, y: b.y + 8, w: 34, h: 32,
        vx: dir * (b.fury ? 3.2 : 2.4), vy: -3, dir, onGround: false, state: 'walk', stunTimer: 0, hp: 1,
        angry: false, red: false, jumpTimer: 0, kickedBy: null, animTimer: 0
    });
    audio.pipe();
}
function fireball(b) {
    const targets = standing();
    const target = targets[Math.floor(Math.random() * targets.length)];
    if (!target) return;
    b.dir = target.x + target.w / 2 >= b.x + b.w / 2 ? 1 : -1;
    const speed = [0, 3.2, 4, 4.8][quest.level];
    quest.shots.push({ x: b.x + b.w / 2 + b.dir * 34, y: b.y + b.h - 22, vx: b.dir * speed, vy: 0, g: 0, r: 10, life: 260 });
    audio.kick();
    // Furious, a second ball follows the first: two jumps in a row
    b.again = b.fury && !b.again ? 34 : 0;
}
function ember(b) {
    (b.fury ? [-1.8, 0, 1.8] : [0]).forEach((spread) => {
        quest.shots.push({ x: b.x + b.w / 2, y: b.y + b.h - 6, vx: b.dir * 0.8 + spread, vy: 0.5, g: 0.09, r: 9, life: 260 });
    });
}

function stepBoss() {
    const b = quest.boss;
    if (b.shield > 0) b.shield--;
    if (b.state === 'dead') {
        b.vy += 0.4;
        b.y += b.vy;
        return;
    }
    const rage = 1 + (b.maxHp - b.hp) / b.maxHp * 0.6; // faster as it gets hurt
    if (b.state === 'hop') {
        b.t++;
        const k = Math.min(1, b.t / 48);
        const lift = b.kind === 'dragon' ? 40 : 110;
        b.x = b.from.x + (b.to.x - b.from.x) * k;
        b.y = b.from.y + (b.to.y - b.from.y) * k - Math.sin(k * Math.PI) * lift;
        if (k >= 1) {
            b.state = b.kind === 'dragon' && b.landing ? 'rest' : 'perch';
            b.landing = false;
            b.hop = b.def.hopEvery;
            b.timer = 4.5 * 60;
            screenShake = Math.max(screenShake, 6);
        }
    } else if (b.state === 'dazed') {
        if (--b.timer <= 0) {
            b.state = 'perch';
            b.shield = 30;
            hopBoss(b);
        }
    } else if (b.state === 'fly') {
        b.t++;
        b.x += b.dir * 2.1 * rage;
        if (b.x < 90) b.dir = 1;
        if (b.x + b.w > W - 90) b.dir = -1;
        b.y += (96 + Math.sin(b.t / 22) * 22 - b.y) * 0.04;
        if (--b.attack <= 0) {
            ember(b);
            b.attack = Math.round([0, 100, 80, 62][quest.level] / rage);
        }
        if (--b.hop <= 0) {
            const low = quest.perches.filter((s) => s.y < FLOOR_Y && s.y > 250);
            b.landing = true;
            hopBoss(b, low[Math.floor(Math.random() * low.length)] || quest.perches[0]);
        }
    } else {
        // perch or rest
        const near = standing().slice().sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0];
        if (near) b.dir = near.x + near.w / 2 >= b.x + b.w / 2 ? 1 : -1;
        if (b.kind === 'dragon') {
            if (b.state === 'perch' || --b.timer <= 0) {
                b.state = 'fly';
                b.hop = b.def.hopEvery;
                b.attack = 80;
            }
        } else {
            // A slow walk within its platform
            const edge = b.x + b.w / 2 + b.dir * 40;
            if (b.kind === 'lezard' && edge > b.perch.x && edge < b.perch.x + b.perch.w) b.x += b.dir * 0.9 * rage;
            if (b.again > 0 && --b.again === 0) { b.again = 1; fireball(b); }
            if (--b.attack <= 0) {
                b.again = 0;
                if (b.kind === 'singe') barrel(b);
                else fireball(b);
                b.attack = Math.round([0, 190, 150, 120][quest.level] / rage);
            }
            if (--b.hop <= 0) hopBoss(b);
        }
    }

    // Heroes against the boss
    for (const p of standing()) {
        if (!checkAABB(p, b)) continue;
        const stomp = p.vy > 0 && p.prevBottom <= b.y + 20;
        if (p.starTimer > 0) { hurtBoss(b); continue; }
        if (stomp) {
            p.vy = -10;
            if (b.state === 'dazed' || b.state === 'rest') hurtBoss(b);
            else if (b.shield <= 0) addFloatingText(p.x, p.y - 16, 'TROP VIF !', '#94a3b8');
        } else if (b.state !== 'dazed' && b.shield <= 0) {
            questDamage(p);
            p.vx = p.x + p.w / 2 < b.x + b.w / 2 ? -6 : 6;
        }
    }
    // A kicked monster or barrel that hits the boss hurts it, a hammer blow too
    for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.state !== 'sliding' || b.shield > 0 || !checkAABB(e, b)) continue;
        enemies.splice(i, 1);
        hurtBoss(b);
    }
    if (players.some((p) => hammerStriking(p) && !(p.out > 0) && checkAABB(hammerBox(p), b))) hurtBoss(b);
}

function stepShots() {
    for (let i = quest.shots.length - 1; i >= 0; i--) {
        const s = quest.shots[i];
        s.vy += s.g;
        s.x += s.vx;
        s.y += s.vy;
        const box = { x: s.x - s.r + 2, y: s.y - s.r + 2, w: s.r * 2 - 4, h: s.r * 2 - 4 };
        let gone = --s.life <= 0 || s.x < -20 || s.x > W + 20 || s.y > FLOOR_Y;
        if (!gone && players.some((p) => !(p.out > 0) && hammerStriking(p) && checkAABB(hammerBox(p), box))) gone = true;
        const hit = !gone && standing().find((p) => checkAABB(p, box));
        if (hit) {
            questDamage(hit);
            gone = true;
        }
        if (gone) {
            addParticles(s.x, s.y, '#fb923c', 6, 2.5);
            quest.shots.splice(i, 1);
        }
    }
}

// Every hit of the adventure: one heart, a moment of safety, down at zero
function questDamage(p) {
    if (!quest || quest.ended || quest.outro > 0 || p.out > 0 || p.invulnTimer > 0 || p.starTimer > 0) return;
    p.hearts--;
    quest.hurt++;
    p.invulnTimer = Math.round(Math.max(1.5, S.invuln) * 60);
    p.vy = -7.5;
    screenShake = 10;
    audio.hurt();
    addParticles(p.x + p.w / 2, p.y + p.h / 2, '#f43f5e', 18, 5);
    addFloatingText(p.x, p.y - 20, '-1 ♥', '#f43f5e');
    if (p.hearts > 0) return;
    if (quest.secondWind) {
        quest.secondWind = false;
        p.hearts = 1;
        p.invulnTimer = 3 * 60;
        addFloatingText(p.x - 20, p.y - 36, 'SECOND SOUFFLE !', '#fde047');
        questSay('Second souffle : il ne reviendra pas !');
        return;
    }
    p.hammerTimer = 0;
    p.out = ADV_REVIVE;
    addFloatingText(p.x, p.y - 36, `${p.name} À TERRE`, TEAM_INFO[p.id - 1].color);
    if (!standing().length) endStage(false);
}

// A head-butt under a brick, or the POW block, stuns a boss standing on it
function questShockwave(player, plat, hitX) {
    const b = quest.boss;
    if (b && Math.abs(b.y + b.h - plat.y) < 4 && Math.abs(b.x + b.w / 2 - hitX) <= player.hero.bumpRadius + b.w / 2) dazeBoss(b);
}
function questPow() {
    if (quest.boss) dazeBoss(quest.boss);
}

// A heart comes out of a pipe from time to time, as long as somebody is missing one
function stepPickups() {
    if (--quest.heartIn <= 0) {
        quest.heartIn = ADV_HEART_EVERY;
        if (!quest.pickups.length && standing().some((p) => p.hearts < quest.hearts)) {
            const pipe = TOP_PIPES[Math.random() < 0.5 ? 0 : 1];
            quest.pickups.push({ x: pipe.dir === 1 ? pipe.x + pipe.w - 10 : pipe.x - 12, y: pipe.y + 8, w: 24, h: 22, vx: pipe.dir * 2.2, vy: -4, life: 14 * 60 });
            audio.pipe();
        }
    }
    for (let i = quest.pickups.length - 1; i >= 0; i--) {
        const h = quest.pickups[i];
        moveCoin(h);
        const who = standing().find((p) => p.hearts < quest.hearts && checkAABB(p, h));
        if (who) {
            who.hearts++;
            audio.star();
            addFloatingText(who.x, who.y - 24, '+1 ♥', '#fb7185');
        }
        if (who || --h.life <= 0) quest.pickups.splice(i, 1);
    }
}

function questStep() {
    if (quest.ended || gameState !== 'playing') return;
    if (quest.messageTimer > 0) quest.messageTimer--;
    if (quest.outro === 0) quest.time++;
    if (powBlock.charges === 0) {
        if (++quest.powWait >= 20 * 60) { powBlock.charges = 1; quest.powWait = 0; }
    }
    players.forEach((p) => {
        if (!(p.out > 0) || --p.out > 0) return;
        const mate = standing().find((q) => q !== p);
        Object.assign(p, { hearts: 1, vx: 0, vy: 0, invulnTimer: 150, x: mate ? mate.x : 220, y: mate ? mate.y - 30 : 100 });
        addFloatingText(p.x, p.y - 20, `${p.name} SE RELÈVE`, TEAM_INFO[p.id - 1].color);
    });
    if (quest.outro > 0) {
        if (quest.boss) stepBoss();
        if (--quest.outro === 0) {
            if (quest.rush.length) nextBoss();
            else endStage(true);
        }
        return;
    }
    if (quest.boss) stepBoss();
    stepShots();
    stepPickups();
    if (quest.ended) return;
    const stage = quest.stage;
    if (stage.goal === 'purge' && quest.beaten >= stage.target) quest.outro = 60;
    else if (stage.goal === 'coins' && quest.coins >= stage.target) quest.outro = 60;
    else if (stage.goal === 'survive' && --quest.left <= 0) quest.outro = 30;
}

// The rematch: the next boss comes in, and everybody gets one heart back
function nextBoss() {
    quest.boss = newBoss(quest.rush.shift(), advSave.humans === 2, quest.level);
    players.forEach((p) => {
        if (!(p.out > 0)) p.hearts = Math.min(quest.hearts, p.hearts + 1);
        p.invulnTimer = Math.max(p.invulnTimer, 90);
    });
    questSay(`${quest.boss.def.name} arrive !`);
}

function endStage(won) {
    if (quest.ended) return;
    quest.ended = true;
    const i = quest.index;
    const last = i === ADV_FINAL;
    const rush = !!quest.stage.rush;
    let stars = 0;
    const boss = quest.boss;
    quest.won = won;
    if (won) {
        audio.win();
        advSave = loadAdventure();
        advSave.open = Math.max(advSave.open, Math.min(ADV_STAGES.length - 1, i + 1));
        if (last) advSave.done = true;
        // Three stars without a scratch, two with a few, one for getting through
        stars = quest.hurt === 0 ? 3 : (quest.hurt <= 2 + (advSave.humans === 2 ? 1 : 0) ? 2 : 1);
        const seconds = Math.max(1, Math.round(quest.time / 60));
        advSave.stars[i] = Math.max(advSave.stars[i] | 0, stars);
        advSave.times[i] = advSave.times[i] ? Math.min(advSave.times[i], seconds) : seconds;
        saveAdventure();
        const reached = i + 1;
        Salle.best('aventure', reached);
        announceRecords([`${starsText(stars).trim()} en ${formatTime(seconds)}`]);
    }
    endScreen(
        won ? (rush ? 'LA REVANCHE EST À VOUS !' : (last ? 'LA VILLE EST LIBRE !' : (boss ? `${boss.def.name} EST VAINCU !` : 'ÉTAPE FRANCHIE !'))) : 'TOMBÉS AU COMBAT',
        won ? 'text-amber-300' : 'text-rose-400',
        won ? quest.stage.name : 'Relevez-vous : l\'étape reprend du début.',
        won && !rush ? (last ? 'La revanche des trois ➔' : 'Étape suivante ➔') : null,
        won ? 'Rejouer l\'étape ↻' : 'Réessayer ↻',
        'Carte de l\'aventure'
    );
    if (won && last) Salle.guide(ADV_END);
}
function backToAdventure() {
    const i = quest ? Math.min(advSave.open, quest.index + (quest.won ? 1 : 0)) : advSave.open;
    returnToSetup();
    openAdventure();
    advStage = Math.max(0, i);
    renderAdventure();
}

/* ----- Drawing ----- */
function drawApe(b) {
    ctx.fillStyle = '#5b4636';
    ctx.beginPath(); ctx.roundRect(-30, -28, 60, 46, 18); ctx.fill();
    // Long arms
    ctx.fillRect(-36, -16, 12, 40);
    ctx.fillRect(24, -16, 12, 40);
    ctx.fillRect(-20, 16, 14, 15);
    ctx.fillRect(6, 16, 14, 15);
    // Head and bare face, turned to the right
    ctx.beginPath(); ctx.arc(8, -30, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a27e';
    ctx.beginPath(); ctx.ellipse(12, -26, 12, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(7, -33, 4, 4);
    ctx.fillRect(17, -33, 4, 4);
    ctx.fillRect(8, -23, 11, 3);
    // Golden collar and its little bell
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-10, -14, 34, 5);
    ctx.beginPath(); ctx.arc(8, -5, 5, 0, Math.PI * 2); ctx.fill();
}
function drawLizard(b) {
    const step = Math.sin(performance.now() / 130) * 3;
    // Curled tail
    ctx.strokeStyle = '#3f6212';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, 18); ctx.quadraticCurveTo(-44, 30, -40, -2); ctx.stroke();
    ctx.fillStyle = '#65a30d';
    ctx.beginPath(); ctx.ellipse(0, 6, 20, 24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ecfccb';
    ctx.beginPath(); ctx.ellipse(8, 10, 9, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f6212';
    ctx.fillRect(-12, 26 + step, 10, 7);
    ctx.fillRect(6, 26 - step, 10, 7);
    // Long head
    ctx.fillStyle = '#65a30d';
    ctx.beginPath(); ctx.roundRect(-8, -30, 36, 22, 9); ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(9, -22, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(9, -25, 2.5, 6);
    ctx.fillRect(12, -13, 16, 2);
    // Cock's crest and crown (the basilisk of the bestiaries)
    ctx.fillStyle = '#dc2626';
    [-6, 1].forEach((x) => { ctx.beginPath(); ctx.arc(x, -30, 5, Math.PI, 0); ctx.fill(); });
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(6, -30); ctx.lineTo(6, -42); ctx.lineTo(11, -35); ctx.lineTo(15, -44); ctx.lineTo(19, -35); ctx.lineTo(24, -42); ctx.lineTo(24, -30);
    ctx.closePath(); ctx.fill();
}
function drawDragon(b) {
    const flying = b.state === 'fly' || b.state === 'hop';
    const flap = flying ? Math.sin(performance.now() / 110) * 18 : -4;
    ctx.fillStyle = '#92400e';
    ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(-46, -26 - flap); ctx.lineTo(-34, -6); ctx.lineTo(-50, 2 - flap / 2); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.beginPath(); ctx.ellipse(0, 8, 28, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(-54, 22); ctx.lineTo(-22, 20); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, 4); ctx.lineTo(28, -20); ctx.lineTo(36, -12); ctx.lineTo(28, 14); ctx.fill();
    ctx.beginPath(); ctx.roundRect(22, -28, 28, 18, 7); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(26, -36, 4, 10);
    ctx.fillRect(34, -36, 4, 10);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(37, -23, 4, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.ellipse(2, 14, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-12, 22, 9, 6);
    ctx.fillRect(8, 22, 9, 6);
}
function drawQuestObjects() {
    const b = quest.boss;
    if (b && b.y < H + 80) {
        // Blinks while it cannot be hurt
        if (!(b.shield > 0 && b.state !== 'dead' && Math.floor(b.shield / 5) % 2 === 0)) {
            ctx.save();
            ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
            ctx.scale(b.dir, 1);
            if (b.kind === 'singe') drawApe(b);
            else if (b.kind === 'lezard') drawLizard(b);
            else drawDragon(b);
            ctx.restore();
        }
        if (b.state === 'dazed' || b.state === 'rest') {
            // Stars over a stunned boss, an arrow over a resting one: now is the time
            const t = performance.now() / 1000;
            ctx.fillStyle = '#fde047';
            if (b.state === 'dazed') {
                for (let i = 0; i < 3; i++) {
                    const a = t * 5 + i * 2.094;
                    ctx.fillRect(b.x + b.w / 2 + Math.cos(a) * 24 - 3, b.y - 18 + Math.sin(a) * 6 - 3, 6, 6);
                }
            } else {
                const y = b.y - 24 + Math.sin(t * 8) * 4;
                ctx.beginPath(); ctx.moveTo(b.x + b.w / 2 - 9, y); ctx.lineTo(b.x + b.w / 2 + 9, y); ctx.lineTo(b.x + b.w / 2, y + 12); ctx.fill();
            }
        }
    }
    if (b && b.fury && b.state !== 'dead') glowDot(b.x + b.w / 2, b.y + b.h / 2, b.w, '#ef4444', 0.28);
    quest.pickups.forEach((h) => {
        if (h.life < 180 && Math.floor(h.life / 8) % 2 === 0) return;
        const x = h.x + h.w / 2;
        glowDot(x, h.y + h.h / 2, 26, '#fb7185', 0.45);
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(x, h.y + h.h);
        ctx.bezierCurveTo(x - 20, h.y + 10, x - 9, h.y - 6, x, h.y + 6);
        ctx.bezierCurveTo(x + 9, h.y - 6, x + 20, h.y + 10, x, h.y + h.h);
        ctx.fill();
    });
    quest.shots.forEach((s) => {
        glowDot(s.x, s.y, s.r * 2.6, '#f97316', 0.55);
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.5, 0, Math.PI * 2); ctx.fill();
    });
}
function drawBarrel() {
    ctx.fillStyle = '#92400e';
    ctx.beginPath(); ctx.roundRect(-15, -15, 30, 30, 10); ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-15, -8, 30, 3);
    ctx.fillRect(-15, 6, 30, 3);
}
function drawQuestHUD() {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(0, 0, W, 56);
    players.forEach((p, i) => {
        const right = i === 1;
        ctx.textAlign = right ? 'right' : 'left';
        ctx.font = 'bold 11px "Press Start 2P", monospace';
        ctx.fillStyle = TEAM_INFO[i].color;
        ctx.fillText(`${p.name} • ${p.hero.name}`, right ? W - 18 : 18, 22);
        ctx.font = 'bold 13px "Press Start 2P", monospace';
        ctx.fillStyle = '#fb7185';
        const hearts = p.out > 0 ? `À TERRE ${Math.ceil(p.out / 60)}` : '♥ '.repeat(Math.max(0, p.hearts)) + '♡ '.repeat(Math.max(0, quest.hearts - p.hearts));
        ctx.fillText(hearts.trim(), right ? W - 18 : 18, 44);
    });
    const stage = quest.stage;
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`${Math.floor(quest.index / 3) + 1}-${quest.index % 3 + 1} ${quest.boss ? quest.boss.def.name : stage.name.toUpperCase()}`, W / 2, 22);
    ctx.font = 'bold 12px "Press Start 2P", monospace';
    if (quest.boss) {
        const b = quest.boss;
        const w = 220;
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(W / 2 - w / 2, 32, w, 14);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(W / 2 - w / 2, 32, w * Math.max(0, b.hp) / b.maxHp, 14);
        ctx.fillStyle = '#0f172a';
        for (let k = 1; k < b.maxHp; k++) ctx.fillRect(W / 2 - w / 2 + w * k / b.maxHp - 1, 32, 2, 14);
    } else {
        ctx.fillStyle = '#fde047';
        const goal = stage.goal === 'coins' ? `PIÈCES ${quest.coins}/${stage.target}`
            : (stage.goal === 'survive' ? `TENEZ ${Math.ceil(quest.left / 60)} S` : `MONSTRES ${Math.min(quest.beaten, stage.target)}/${stage.target}`);
        ctx.fillText(goal, W / 2, 44);
    }
    if (quest.messageTimer > 0) {
        ctx.font = 'bold 9px "Press Start 2P", monospace';
        const w = ctx.measureText(quest.message.toUpperCase()).width + 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(W / 2 - w / 2, 60, w, 20);
        ctx.fillStyle = '#fde047';
        ctx.fillText(quest.message.toUpperCase(), W / 2, 74);
    }
}

function questSteps() {
    return [
        { title: 'Le but', text: goalText(quest.stage) },
        { title: 'Les boss', text: 'Frappez la brique sous leurs pieds (ou le bloc POW) pour les étourdir, puis sautez-leur sur la tête.', ok: 'Compris' }
    ];
}

document.getElementById('btn-adventure').onclick = () => { audio.coin(); openAdventure(); };
document.getElementById('btn-adv-go').onclick = () => startStage();
document.getElementById('btn-adv-back').onclick = closeSubScreen;
window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || e.repeat || Salle.isOpen() || gameState === 'playing') return;
    const screen = subScreen();
    if (!screen || screen.id === 'teams-screen') return;
    e.preventDefault();
    document.getElementById(screen.id === 'cup-screen' ? 'btn-cup-back' : 'btn-adv-back').click();
});
