/**
 * ============================================================================
 * TOURNOI DES CHAMPIONS : un ou deux joueurs, huit combattants, quarts, demies, finale,
 * puis le duel contre le Champion du Colisée, qui a ses propres règles.
 * Chaque match est un duel ordinaire (pièces, cœurs, points des réglages) sur cet appareil.
 * ============================================================================
 */
const CUP_KEY = 'bataille-champions-tournoi-v1';
const CUP_RUN_KEY = 'bataille-champions-tournoi-en-cours-v1'; // the tournament in progress
const CUP_ROUNDS = ['Quart de finale', 'Demi-finale', 'Finale'];
const CROWNS = 6;                       // the Champion's crowns: one falls with each coin his challenger takes
const CHAMPION_HAMMER_EVERY = 18 * 60;  // he seizes the frantic hammer by himself
const CHAMPION_FURY_EVERY = 12 * 60;  // down to half his crowns, he grows furious: faster, the hammer more often
const CHAMPION_HERO = {
    id: 'champion', name: 'Champion du Colisée', role: 'Invaincu', desc: '', icon: '👑',
    primary: '#dc2626', secondary: '#7f1d1d', visor: '#fde047',
    speed: 4.5, jumpForce: -12.4, bumpRadius: 70
};

let cupMatch = null; // the tournament match on screen: { champion: bool, entrants: [left, right] }
let cup = null;      // the tournament in progress, remembered in the browser
const FURIOUS_HERO = { ...CHAMPION_HERO, id: 'champion-furieux', speed: 5.2, jumpForce: -13 };

function loadCupSetup() {
    const setup = { humans: 1, heroes: [0, 1] };
    try {
        const o = JSON.parse(localStorage.getItem(CUP_KEY) || 'null');
        if (o) {
            setup.humans = o.humans === 2 ? 2 : 1;
            setup.heroes = [0, 1].map((i) => clampHero(o.heroes && o.heroes[i]));
        }
    } catch (e) { /* storage unavailable */ }
    return setup;
}
let cupSetup = loadCupSetup();
function saveCupSetup() {
    try { localStorage.setItem(CUP_KEY, JSON.stringify(cupSetup)); } catch (e) { /* storage unavailable */ }
}

function saveCup() {
    try {
        if (cup) localStorage.setItem(CUP_RUN_KEY, JSON.stringify(cup));
        else localStorage.removeItem(CUP_RUN_KEY);
    } catch (e) { /* storage unavailable */ }
}
// The bracket is compared by reference: after reading it back, winners point again to the fighters of their match
function loadCup() {
    try {
        const o = JSON.parse(localStorage.getItem(CUP_RUN_KEY) || 'null');
        if (!o || !Array.isArray(o.rounds) || !o.rounds.length || !Array.isArray(o.rounds[0]) || o.rounds[0].length !== 8) return null;
        const same = (a, b) => a && b && a.name === b.name && a.hero === b.hero && a.skin === b.skin && a.human === b.human;
        o.rounds.forEach((fighters, r) => {
            fighters.forEach((x) => { x.hero = clampHero(x.hero); });
            o.results[r] = (o.results[r] || []).map((w, m) => (w ? [fighters[m * 2], fighters[m * 2 + 1]].find((x) => same(x, w)) || null : w));
            if (r + 1 < o.rounds.length) o.rounds[r + 1] = o.rounds[r + 1].map((x, k) => o.results[r][k] || x);
        });
        if (!['play', 'boss', 'won', 'out'].includes(o.stage)) return null;
        return o;
    } catch (e) { return null; }
}

// Eight fighters. The two players sit in opposite halves, so that they can only meet in the final.
function drawCup() {
    const humans = [];
    for (let i = 0; i < cupSetup.humans; i++) {
        const hero = cupSetup.heroes[i];
        const twin = i === 1 && hero === cupSetup.heroes[0];
        humans.push({ name: `J${i + 1}`, human: i + 1, hero, skin: twin ? 1 : 0 });
    }
    const taken = new Set(humans.map((h) => h.hero));
    const rivals = HEROES.map((h, i) => i).filter((i) => !taken.has(i))
        .map((i) => ({ name: HEROES[i].name, human: 0, hero: i, skin: 0 }));
    const shuffle = (list) => {
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    };
    shuffle(rivals);
    // Knights errant (a known hero in black) fill the bracket up to eight
    while (humans.length + rivals.length < 8) {
        const hero = Math.floor(Math.random() * HEROES.length);
        rivals.push({ name: 'Chevalier errant', human: 0, hero, skin: 7 });
    }
    rivals.length = 8 - humans.length;
    const slots = new Array(8).fill(null);
    slots[0] = humans[0];
    if (humans[1]) slots[4] = humans[1];
    for (let i = 0; i < 8; i++) if (!slots[i]) slots[i] = rivals.pop();
    return { rounds: [slots], results: [[]], round: 0, stage: 'play', champion: null };
}

// Plays out the matches without a human, then returns the next match to fight (or null when the round is over)
function nextCupMatch() {
    const fighters = cup.rounds[cup.round];
    const results = cup.results[cup.round];
    for (let m = 0; m < fighters.length / 2; m++) {
        if (results[m]) continue;
        const a = fighters[m * 2];
        const b = fighters[m * 2 + 1];
        if (a.human || b.human) return { index: m, a, b };
        results[m] = Math.random() < 0.5 ? a : b;
    }
    return null;
}
// Moves on through the rounds until a human has to fight, or the tournament is decided
function advanceCup() {
    while (cup.stage === 'play') {
        if (nextCupMatch()) return;
        const winners = cup.results[cup.round];
        if (winners.length === 1) {
            cup.champion = winners[0];
            cup.stage = cup.champion.human ? 'boss' : 'out';
            return;
        }
        if (!winners.some((w) => w.human)) { cup.stage = 'out'; return; }
        cup.rounds.push(winners.slice());
        cup.results.push([]);
        cup.round++;
    }
}

function renderCup() {
    // A save code may have replaced the tournament since the page was loaded
    cup = loadCup() || cup;
    const root = document.getElementById('cup-screen');
    keepFocus(root, () => {
        const setup = document.getElementById('cup-setup');
        const bracket = document.getElementById('cup-bracket');
        setup.classList.toggle('hidden', !!cup);
        bracket.classList.toggle('hidden', !cup);
        const go = document.getElementById('btn-cup-go');
        if (!cup) {
            const n = document.getElementById('cup-humans');
            n.textContent = '';
            [1, 2].forEach((k) => n.appendChild(parcoursChip(`cup-n-${k}`, k === 1 ? '1 joueur' : '2 joueurs', cupSetup.humans === k, () => {
                cupSetup.humans = k;
                saveCupSetup();
                renderCup();
            })));
            const heroes = document.getElementById('cup-heroes');
            heroes.textContent = '';
            for (let i = 0; i < cupSetup.humans; i++) {
                heroes.appendChild(heroPicker(`cup-h${i}`, `JOUEUR ${i + 1}`, TEAM_INFO[i].color, cupSetup.heroes[i], (h) => {
                    cupSetup.heroes[i] = h;
                    saveCupSetup();
                    renderCup();
                }));
            }
            difficultyRow(document.getElementById('cup-difficulty'), renderCup);
            go.textContent = 'ENTRER EN LICE !';
            return;
        }
        const next = cup.stage === 'play' ? nextCupMatch() : null;
        const tree = document.getElementById('cup-tree');
        tree.textContent = '';
        cup.rounds.forEach((fighters, r) => {
            const col = document.createElement('div');
            col.className = 'cup-round';
            const h = document.createElement('h3');
            h.textContent = CUP_ROUNDS[r];
            col.appendChild(h);
            for (let m = 0; m < fighters.length / 2; m++) {
                const box = document.createElement('div');
                box.className = 'cup-match' + (next && r === cup.round && next.index === m ? ' now' : '');
                const win = cup.results[r][m];
                [fighters[m * 2], fighters[m * 2 + 1]].forEach((f) => {
                    const line = document.createElement('div');
                    line.textContent = `${HEROES[f.hero].icon} ${f.name}`;
                    if (f.human) line.className = 'me';
                    if (win && win !== f) line.classList.add('lost');
                    box.appendChild(line);
                });
                col.appendChild(box);
            }
            tree.appendChild(col);
        });
        const note = document.getElementById('cup-note');
        if (cup.stage === 'play') {
            note.textContent = `${CUP_ROUNDS[cup.round]} : ${next.a.name} contre ${next.b.name}.`;
            go.textContent = 'COMBATTRE !';
        } else if (cup.stage === 'boss') {
            note.textContent = `${cup.champion.name} remporte la finale. Reste le Champion du Colisée : ${CROWNS} couronnes, `
                + 'et chaque pièce que vous prenez en fait tomber une. Les siennes lui en rendent une. '
                + 'Les monstres ne le blessent que si vous les lui lancez. Il saisit seul le marteau frénétique, '
                + 'et à mi-couronnes il devient furieux.';
            go.textContent = 'DÉFIER LE CHAMPION !';
        } else if (cup.stage === 'won') {
            note.textContent = `${cup.champion.name} est le nouveau Champion du Colisée. Fortes fortuna adiuvat.`;
            go.textContent = 'NOUVEAU TOURNOI';
        } else {
            note.textContent = 'Le tournoi s\'arrête ici. La prochaine fois sera la bonne.';
            go.textContent = 'NOUVEAU TOURNOI';
        }
    });
}

function openCup() {
    if (onlineRole) return;
    renderCup();
    openSubScreen('cup-screen');
}

function cupGo() {
    if (!cup) {
        cup = drawCup();
        advanceCup();
        saveCup();
        renderCup();
        Salle.firstGuide('tournoi', cupSteps());
    } else if (cup.stage === 'play') {
        const next = nextCupMatch();
        // A human always sits on the side of his number (J2 alone against the AI plays with the arrows, on the right)
        let pair = [next.a, next.b];
        if (pair[0].human === 2 || pair[1].human === 1) pair = [next.b, next.a];
        startCupMatch(pair, false);
    } else if (cup.stage === 'boss') {
        const me = cup.champion;
        startCupMatch([me, { name: 'CHAMPION', human: 0, hero: 2, skin: 0 }], true);
    } else {
        cup = null;
        saveCup();
        renderCup();
    }
}

function startCupMatch(pair, champion) {
    const level = Math.floor(Math.random() * LEVELS.length);
    if (champion) prepareArena(5, 2); // the sands of the arena, under the red sky of the forge
    else prepareArena(level, level);
    cupMatch = { champion, entrants: pair, hammerIn: CHAMPION_HAMMER_EVERY };
    TARGET_SCORE = champion ? 999 : S.target;
    players = [
        createPlayer(1, pair[0].hero, 220, 1, pair[0].skin),
        createPlayer(2, pair[1].hero, W - 252, -1, pair[1].skin)
    ];
    players.forEach((p, i) => {
        p.isAI = !pair[i].human;
        p.remote = false;
        p.name = pair[i].human ? `J${pair[i].human}` : 'IA';
    });
    if (champion) {
        const boss = players[1];
        boss.hero = CHAMPION_HERO;
        boss.boss = true;
        boss.big = 1.3;
        boss.name = 'CHAMPION';
        boss.hearts = CROWNS;
        boss.aiLevel = Math.max(2, Math.round(S.aiLevel));
    }
    // The opponents get sharper round after round
    const chosen = Math.round(S.aiLevel);
    players.forEach((p) => { if (p.isAI && !p.boss) p.aiLevel = cup.round === 0 ? Math.max(1, chosen - 1) : chosen; });
    if (champion) navFor(FURIOUS_HERO); // learnt before the match, not in the middle of it
    players.forEach((p) => {
        if (p.isAI) { p.nav = navFor(p.hero); p.navHero = p.hero; p.brain = newBrain(); }
    });
    spawnEnemy(1);
    spawnEnemy(-1);
    runArena();
    Salle.firstGuide('duel', duelSteps());
}

// A coin in the duel against the Champion moves a crown instead of giving a point
function championCoin(player) {
    const boss = players[1];
    if (player === boss) {
        if (boss.hearts < CROWNS) {
            boss.hearts++;
            addFloatingText(boss.x, boss.y - 30, '+1 COURONNE', '#f87171');
        }
        return;
    }
    boss.hearts--;
    boss.invulnTimer = 45;
    screenShake = 10;
    audio.hurt();
    addParticles(boss.x + boss.w / 2, boss.y, '#fde047', 18, 5);
    addFloatingText(boss.x, boss.y - 30, '-1 COURONNE', '#fde047');
    checkVictoryCondition();
}

// Called at each step of a tournament match
function cupStep() {
    if (!cupMatch.champion || gameState !== 'playing') return;
    const boss = players[1];
    if (!cupMatch.fury && boss.hearts <= CROWNS / 2) {
        cupMatch.fury = true;
        boss.hero = FURIOUS_HERO;
        cupMatch.hammerIn = Math.min(cupMatch.hammerIn, 90);
        screenShake = 14;
        audio.pow();
        addFloatingText(W / 2 - 60, 130, 'LE CHAMPION EST FURIEUX !', '#f87171');
    }
    if (--cupMatch.hammerIn <= 0) {
        cupMatch.hammerIn = cupMatch.fury ? CHAMPION_FURY_EVERY : CHAMPION_HAMMER_EVERY;
        players[1].hammerTimer = HAMMER_FRAMES;
        players[1].swingHit = [];
        audio.star();
        addFloatingText(W / 2 - 60, 100, 'LE CHAMPION LÈVE SON MARTEAU !', '#f87171');
    }
}

// Called by checkVictoryCondition once the end screen of a duel is up
function cupMatchOver(winner) {
    const champion = cupMatch.champion;
    const entrant = cupMatch.entrants[winner.id - 1];
    let next = 'Suite du tournoi ➔';
    let again = null;
    if (champion) {
        const title = document.getElementById('victory-title');
        if (winner.id === 1) {
            cup.stage = 'won';
            title.textContent = `${cup.champion.name} EST SACRÉ CHAMPION !`;
            document.getElementById('victory-subtitle').textContent = 'La dernière couronne est tombée.';
            Salle.add(`tournoi_v_${roundLevel}`);
            announceRecords(['tournoi remporté']);
        } else {
            title.textContent = 'LE CHAMPION GARDE SA COURONNE';
            next = null;
            again = 'Le défier à nouveau ↻';
        }
    } else {
        cup.results[cup.round][nextCupMatch().index] = entrant;
        advanceCup();
    }
    const show = (id, label) => {
        const b = document.getElementById(id);
        b.classList.toggle('hidden', !label);
        if (label) b.textContent = label;
    };
    saveCup();
    show('btn-next-arena', next);
    show('btn-rematch', again);
    show('btn-back-setup', 'Tableau du tournoi');
    document.getElementById('btn-team-title').classList.remove('hidden');
}

function backToCup() {
    returnToSetup();
    openCup();
}

function cupSteps() {
    return [
        { title: 'Le tournoi', text: 'Huit combattants : quart, demie, finale. Chaque match est un duel : retournez les monstres, poussez-les, ramassez les pièces.', ok: 'Suivant' },
        { title: 'Le dernier rempart', text: 'Le vainqueur de la finale défie le Champion du Colisée, qui ne joue pas selon les mêmes règles.', ok: 'En lice' }
    ];
}

cup = loadCup();

document.getElementById('btn-cup').onclick = () => { audio.coin(); openCup(); };
document.getElementById('btn-cup-go').onclick = () => cupGo();
document.getElementById('btn-cup-back').onclick = async () => {
    // Back from a tournament in progress: it is abandoned, after confirmation
    if (cup && (cup.stage === 'play' || cup.stage === 'boss')) {
        const yes = await Salle.confirm('Abandonner ce tournoi ?', { ok: 'Abandonner', cancel: 'Continuer' });
        if (!yes) return;
    }
    cup = null;
    saveCup();
    closeSubScreen();
};
