/**
 * ============================================================================
 * AI OF THE TEAM MODES
 * Navigation comes from the real physics (movePlayer): at the start of a match every jump and drop
 * is simulated to learn which surface leads to which; during the match a fighter only takes off when
 * the simulation from its exact position and speed lands where it wants to go.
 * Surfaces: index 0 is the floor, then the platforms of the arena, then the top of the POW block.
 * ============================================================================
 */
const NAV_MAX_FRAMES = 150;
const NAV_STEP = 24;

// A script is a short input sequence: jump or not, direction d1 for t steps then d2.
// Without a jump: direction d1 until the fighter leaves the ground (or changes surface), then d2.
const NAV_SCRIPTS = (() => {
    const list = [];
    [-1, 0, 1].forEach((d) => list.push({ jump: true, d1: d, t: 0, d2: d }));
    [-1, 0, 1].forEach((d1) => [-1, 0, 1].forEach((d2) => {
        if (d1 !== d2) [8, 18, 30].forEach((t) => list.push({ jump: true, d1, t, d2 }));
    }));
    [-1, 1].forEach((d1) => [-1, 0, 1].forEach((d2) => list.push({ jump: false, d1, t: 0, d2 })));
    return list;
})();
// Lighter set used to learn the routes of a whole arena (the match itself tries them all)
const LEARN_SCRIPTS = NAV_SCRIPTS.filter((s) => s.jump && s.t !== 8);
const DROP_SCRIPTS = NAV_SCRIPTS.filter((s) => !s.jump);
const scriptDir = (s, f, air) => (s.jump ? (f < s.t ? s.d1 : s.d2) : (air ? s.d2 : s.d1));

const arenaSurfaces = () => [{ x: 0, y: FLOOR_Y, w: W }, ...currentLevel.platforms,
    ...(powBlock.solid ? [{ x: powBlock.x, y: powBlock.y, w: powBlock.w }] : [])];

// Index of the surface a body stands on, -1 if none
function surfaceUnder(b, surfaces) {
    return surfaces.findIndex((s) => Math.abs(b.y + b.h - s.y) < 1 && b.x < s.x + s.w && b.x + b.w > s.x);
}
// Highest allowed surface below a point (the floor if nothing else)
function surfaceBelow(surfaces, cx, feet, allowed) {
    let best = 0;
    surfaces.forEach((s, i) => {
        if (allowed.has(i) && s.y >= feet - 2 && s.y < surfaces[best].y && cx >= s.x - 12 && cx <= s.x + s.w + 12) best = i;
    });
    return best;
}

// Runs a script from a standing start; stops when hit() says so, or on landing
function simulateScript(start, script, surfaces, from, hit) {
    const b = { x: start.x, y: start.y, vx: start.vx, vy: start.vy, w: 32, h: 42, hero: start.hero, facing: 1, onGround: true };
    let air = false;
    for (let f = 0; f < NAV_MAX_FRAMES; f++) {
        const d = scriptDir(script, f, air);
        const prevBottom = b.y + b.h;
        const moved = movePlayer(b, d < 0, d > 0, script.jump && f === 0);
        if (hit && hit(b, moved, prevBottom)) return { hit: true, frames: f };
        if (!b.onGround) {
            air = true;
        } else {
            const s = surfaceUnder(b, surfaces);
            if (s >= 0 && (air || s !== from)) return { surface: s, frames: f };
        }
    }
    return null;
}

// Take-off positions from every surface to every other, for one hero in the current arena and settings
const navCache = new Map();
function navFor(hero) {
    const key = [currentLevelIndex, hero.id, S.jumpPower, S.gravity, S.playerSpeed, powBlock.solid ? 1 : 0].join('|');
    if (navCache.has(key)) return navCache.get(key);
    const surfaces = arenaSurfaces();
    const max = hero.speed * S.playerSpeed;
    const edges = surfaces.map(() => surfaces.map(() => []));
    const learn = (i) => {
        const s = surfaces[i];
        const x0 = i ? s.x - 20 : 0;
        const x1 = i ? s.x + s.w - 12 : W - 32;
        const spots = [];
        for (let x = x0; x <= x1; x += NAV_STEP) {
            if (surfaceUnder({ x, y: s.y - 42, w: 32, h: 42 }, surfaces) === i) spots.push(x);
        }
        spots.forEach((x, k) => {
            const start = { x, y: s.y - 42, vx: 0, vy: 0, hero };
            // Walking off only differs near the two ends, and counts as a wide take-off
            const drop = i && (k === 0 || k === spots.length - 1);
            for (const script of drop ? LEARN_SCRIPTS.concat(DROP_SCRIPTS) : LEARN_SCRIPTS) {
                for (const vx of script.d1 ? [0, script.d1 * max] : [0]) {
                    start.vx = vx;
                    const r = simulateScript(start, script, surfaces, i, null);
                    if (!r || r.surface === i) continue;
                    const list = edges[i][r.surface];
                    if (list[list.length - 1] !== x) list.push(x);
                    if (!script.jump && list.length < 2) list.push(x);
                }
            }
        });
    };
    // Reachable from the floor with some margin: at least two different take-off positions
    const reach = new Set([0]);
    const queue = [0];
    while (queue.length) {
        const i = queue.shift();
        learn(i);
        edges[i].forEach((list, j) => {
            if (list.length >= 2 && !reach.has(j)) { reach.add(j); queue.push(j); }
        });
    }
    // Surfaces out of reach can still be landed on by chance: know how to leave them
    surfaces.forEach((s, i) => { if (!reach.has(i)) learn(i); });
    const nav = { surfaces, edges, reach };
    navCache.set(key, nav);
    return nav;
}

// First surface to go to on the way from one surface to another, -1 if there is no way
function nextHop(nav, from, to) {
    for (const need of [2, 1]) {
        const first = new Map([[from, -1]]);
        const queue = [from];
        while (queue.length) {
            const i = queue.shift();
            for (let j = 0; j < nav.surfaces.length; j++) {
                if (first.has(j) || nav.edges[i][j].length < need) continue;
                first.set(j, i === from ? j : first.get(i));
                if (j === to) return first.get(j);
                queue.push(j);
            }
        }
    }
    return -1;
}

/* ---------------------------------------------------------------------------- */

// think: goal refresh; plan: how often a take-off is looked for; reach: attack distance
const AI_SKILL = [null,
    { think: 50, plan: 12, attackCd: 180, attackP: 0.2, reach: 85, pause: [60, 150], pauseLen: 50, duty: 0.65, dodge: false, hopOver: 0.015, grab: 90 },
    { think: 30, plan: 6, attackCd: 120, attackP: 0.35, reach: 110, pause: [130, 260], pauseLen: 36, duty: 0.82, dodge: true, hopOver: 0.035, grab: 45 },
    { think: 5, plan: 2, attackCd: 24, attackP: 0.95, reach: 170, pause: null, pauseLen: 0, duty: 1, dodge: true, hopOver: 0.2, grab: 0 }
];
const newBrain = () => ({
    goal: null, think: 0, plan: 0, script: null, f: 0, air: false, from: 0, attackCd: 30,
    pauseLeft: 0, nextPause: 120, carrying: false, hop: '', hopFrames: 0, takeoff: 0, wander: 0, wanderIn: 0, stillX: 0, stillY: 0, stillFrames: 0
});
const noInput = () => ({ left: false, right: false, jump: false });
const dirInput = (d, jump = false) => ({ left: d < 0, right: d > 0, jump });

function startScript(p, script, from) {
    const b = p.brain;
    b.script = script;
    b.from = from;
    b.air = false;
    b.f = 1;
    return dirInput(scriptDir(script, 0, false), script.jump);
}
// Horizontal gap to a point; only the floor is known to wrap without falling
function gapTo(p, x, surface) {
    let d = x - (p.x + p.w / 2);
    if (surface === 0) {
        if (d > W / 2) d -= W;
        if (d < -W / 2) d += W;
    }
    return d;
}
function walkTo(p, x, surface, skill) {
    const d = gapTo(p, x, surface);
    if (Math.abs(d) <= 10) return noInput();
    const dir = d < 0 ? -1 : 1;
    const f = currentLevel.friction;
    if (p.vx * dir > 0 && Math.abs(p.vx) * f / (1 - f) >= Math.abs(d)) return noInput(); // glide to a stop
    if (Math.random() > skill.duty) return noInput();
    return dirInput(dir);
}
// Quickest script that lands on the wanted surface from here
function findHop(p, from, to) {
    let best = null;
    let frames = Infinity;
    for (const script of NAV_SCRIPTS) {
        if (!from && !script.jump) continue;
        const r = simulateScript(p, script, p.nav.surfaces, from, null);
        if (r && r.surface === to && r.frames < frames) { best = script; frames = r.frames; }
    }
    return best;
}
// A jump that lands on the opponent's head, or hits the bricks right under him
function findAttack(p, foe, from) {
    const box = { x: foe.x, y: foe.y, w: foe.w, h: foe.h };
    const hit = (b, moved, prevBottom) =>
        (b.vy > 0 && prevBottom <= box.y + 14 && checkAABB(b, box)) ||
        moved.bumps.some((plat) => Math.abs(box.y + box.h - plat.y) < 2 && Math.abs(b.x - box.x) <= p.hero.bumpRadius);
    for (const script of NAV_SCRIPTS) {
        if (!script.jump) continue;
        const r = simulateScript(p, script, p.nav.surfaces, from, hit);
        if (r && r.hit) return script;
    }
    return null;
}

/* ----- Duel bot: travel along the learned routes ----- */
// Input of a jump route that is under way (null when there is none, or when it has just ended)
function duelScript(p) {
    const b = p.brain;
    if (!b || !b.script) return null;
    if (!p.onGround) b.air = true;
    const done = b.f >= NAV_MAX_FRAMES || (p.onGround && (b.air || surfaceUnder(p, p.nav.surfaces) !== b.from));
    if (done) { b.script = null; return null; }
    const input = dirInput(scriptDir(b.script, b.f, b.air), false);
    b.f++;
    return input;
}
// Every surface of an arena, reachable or not (a coin can lie on a brick that is hard to reach)
const navAll = (nav) => nav.all || (nav.all = new Set(nav.surfaces.map((s, i) => i)));
// One step toward a point {x: centre, y: feet} lying on another brick: walk to a take-off position, jump, land, repeat.
// Returns null when no route is known (the caller then falls back to its simple behaviour).
function duelTravel(p, point) {
    if (!p.nav || p.navHero !== p.hero) {
        p.nav = navFor(p.hero);
        p.navHero = p.hero;
        p.brain = newBrain();
    }
    const b = p.brain;
    const surfaces = p.nav.surfaces;
    const skill = AI_SKILL[Math.round(S.aiLevel)] || AI_SKILL[2];
    b.point = point;
    const running = duelScript(p);
    if (running) return running;
    if (!p.onGround) {
        const d = gapTo(p, point.x, 0);
        return Math.abs(d) > 12 ? dirInput(d < 0 ? -1 : 1) : noInput();
    }
    const here = surfaceUnder(p, surfaces);
    if (here < 0) return null;
    const target = surfaceBelow(surfaces, point.x, point.y, navAll(p.nav));
    if (target === here) return walkTo(p, point.x, here, skill);
    const hop = nextHop(p.nav, here, target);
    if (hop < 0) return null;
    // Safety net: stuck for a while at a take-off position that does not work, try a random jump
    if (Math.abs(p.x - b.stillX) > 30 || Math.abs(p.y - b.stillY) > 30) {
        b.stillX = p.x;
        b.stillY = p.y;
        b.stillFrames = 0;
    } else if (++b.stillFrames > 45) {
        b.stillFrames = 0;
        const jumps = NAV_SCRIPTS.filter((s) => s.jump && s.d1);
        return startScript(p, jumps[Math.floor(Math.random() * jumps.length)], here);
    }
    if (--b.plan <= 0) {
        b.plan = skill.plan;
        const script = findHop(p, here, hop);
        if (script) return startScript(p, script, here);
    }
    const spots = p.nav.edges[here][hop];
    const key = here + '>' + hop;
    if (b.hop !== key || ++b.hopFrames > 150) {
        const sorted = spots.slice().sort((a, c) => Math.abs(gapTo(p, a + 16, here)) - Math.abs(gapTo(p, c + 16, here)));
        b.takeoff = b.hop !== key ? sorted[0] : spots[Math.floor(Math.random() * spots.length)];
        b.hop = key;
        b.hopFrames = 0;
    }
    return walkTo(p, b.takeoff + 16, here, skill);
}

/* ----- What to do ----- */
const feetOf = (p) => p.y + p.h;
const spread = (a, b) => {
    let dx = Math.abs(a.x - b.x);
    if (dx > W / 2) dx = W - dx;
    return Math.hypot(dx, a.y - b.y);
};
const fighterPoint = (p) => ({ x: p.x + p.w / 2, y: feetOf(p) });
// Goal on a point {x: centre, y: feet}
const goalAt = (p, point, enemy = null) => ({ surface: surfaceBelow(p.nav.surfaces, point.x, point.y, p.nav.reach), x: point.x, enemy });
const goalHunt = (p, foe) => goalAt(p, fighterPoint(foe), foe);

function chooseGoal(p) {
    const tm = teamMatch;
    const b = p.brain;
    const mates = players.filter((q) => q.team === p.team);
    const foes = players.filter((q) => q.team !== p.team && !(q.out > 0));
    const me = fighterPoint(p);
    const nearestTo = (point) => foes.slice().sort((a, c) => spread(fighterPoint(a), point) - spread(fighterPoint(c), point))[0] || null;
    if (--b.wanderIn <= 0) {
        b.wander = Math.round((Math.random() - 0.5) * 70);
        b.wanderIn = 4 + Math.floor(Math.random() * 6);
    }

    if (tm.mode === 'zone') {
        const z = tm.zone;
        const second = mates.indexOf(p) === 1;
        const spot = { x: z.x + (mates.length > 1 ? (second ? 34 : -34) : 0) + b.wander * 0.6, y: z.y };
        const near = nearestTo({ x: z.x, y: z.y });
        const close = near && spread(fighterPoint(near), { x: z.x, y: z.y }) < 230;
        // In a pair, the second one goes after intruders while the first holds the ground
        if (second && close && mates[0] !== p && insideZone(mates[0])) return goalHunt(p, near);
        const inside = foes.find(insideZone);
        if (inside && insideZone(p)) return goalHunt(p, inside);
        return goalAt(p, spot, close ? near : null);
    }

    const own = tm.flags[p.team];
    const theirs = tm.flags[1 - p.team];
    const home = tm.bases[p.team];
    const mate = mates.find((q) => q !== p);
    if (theirs.carrier === p) {
        if (own.state === 'home') return goalAt(p, home);
        if (own.state === 'dropped') return goalAt(p, own);
        // Both flags are out: someone has to get ours back
        if (!mate || mate.out > 0) return goalHunt(p, own.carrier);
        return goalAt(p, home, own.carrier);
    }
    let role = 'attack';
    if (mate) {
        if (mate.isAI) role = mates.indexOf(p) === 0 ? 'attack' : 'defend';
        else role = spread(fighterPoint(mate), home) < spread(fighterPoint(mate), tm.bases[1 - p.team]) ? 'attack' : 'defend';
    }
    if (own.state === 'carried') {
        const closer = spread(me, fighterPoint(own.carrier)) < spread(me, theirs);
        if (role === 'defend' || theirs.state === 'carried' || closer) return goalHunt(p, own.carrier);
    }
    if (own.state === 'dropped' && (role === 'defend' || spread(me, own) < 280)) return goalAt(p, own);
    if (role === 'defend') {
        const intruder = nearestTo(home);
        if (intruder && spread(fighterPoint(intruder), home) < 280) return goalHunt(p, intruder);
        return goalAt(p, { x: home.x + b.wander, y: home.y });
    }
    if (theirs.state === 'carried') {
        const near = nearestTo(me);
        return near ? goalHunt(p, near) : goalAt(p, home);
    }
    return goalAt(p, theirs);
}

// One step of AI input
function teamAI(p) {
    const b = p.brain;
    const skill = AI_SKILL[Math.round(S.aiLevel)] || AI_SKILL[2];
    if (b.attackCd > 0) b.attackCd--;
    if (p.dazeTimer > 0) { b.script = null; return noInput(); }
    const surfaces = p.nav.surfaces;

    if (b.script) {
        if (!p.onGround) b.air = true;
        const done = b.f >= NAV_MAX_FRAMES || (p.onGround && (b.air || surfaceUnder(p, surfaces) !== b.from));
        if (!done) {
            const input = dirInput(scriptDir(b.script, b.f, b.air), false);
            b.f++;
            return input;
        }
        b.script = null;
        b.think = Math.min(b.think, 1);
    }

    if (!b.goal || --b.think <= 0 || (b.goal.enemy && b.goal.enemy.out > 0)) {
        b.goal = chooseGoal(p);
        b.think = skill.think;
    }
    const goal = b.goal;
    if (!p.onGround) {
        const d = gapTo(p, goal.x, 0);
        return Math.abs(d) > 12 ? dirInput(d < 0 ? -1 : 1) : noInput();
    }
    const here = surfaceUnder(p, surfaces);
    if (here < 0) return dirInput(gapTo(p, goal.x, 0) < 0 ? -1 : 1);

    // Face to face with an opponent, walking only shoves: jump on him or over him
    const blocker = players.find((q) => q.team !== p.team && !(q.out > 0) && Math.abs(q.x - p.x) < 40 && Math.abs(q.y - p.y) < 20);
    if (blocker && Math.random() < skill.hopOver) {
        const d = blocker.x < p.x ? -1 : 1;
        const script = findAttack(p, blocker, here) || { jump: true, d1: Math.random() < 0.7 ? d : -d, t: 14, d2: d };
        return startScript(p, script, here);
    }

    // Just after taking the flag, the weaker levels take a moment before turning back
    const carrying = teamMatch.mode === 'flag' && teamMatch.flags[1 - p.team].carrier === p;
    if (carrying && !b.carrying) { b.pauseLeft = Math.max(b.pauseLeft, skill.grab); b.goal = null; }
    b.carrying = carrying;
    if (b.pauseLeft > 0) { b.pauseLeft--; return noInput(); }
    if (skill.pause) {
        if (--b.nextPause <= 0) {
            b.pauseLeft = skill.pauseLen;
            b.nextPause = skill.pause[0] + Math.floor(Math.random() * (skill.pause[1] - skill.pause[0]));
        }
    }

    // Attack the targeted opponent, or any one passing close by
    const me = fighterPoint(p);
    let foe = goal.enemy && !(goal.enemy.out > 0) ? goal.enemy : null;
    if (!foe) foe = players.find((q) => q.team !== p.team && !(q.out > 0) && spread(fighterPoint(q), me) < skill.reach) || null;
    if (foe && foe.invulnTimer <= 0 && spread(fighterPoint(foe), me) < skill.reach) {
        // A dazed opponent only needs to be touched
        if (foe.dazeTimer > 0 && Math.abs(feetOf(foe) - feetOf(p)) < 20) return dirInput(foe.x < p.x ? -1 : 1);
        if (b.attackCd === 0) {
            b.attackCd = skill.attackCd;
            if (Math.random() < skill.attackP) {
                const script = findAttack(p, foe, here);
                if (script) return startScript(p, script, here);
            }
        }
    }

    // Hop over a monster coming close
    if (skill.dodge) {
        const monster = enemies.find((e) => e.state !== 'stunned' && Math.abs(e.y + e.h - feetOf(p)) < 18 &&
            Math.abs(e.x + e.w / 2 - me.x) < 60 && (me.x - (e.x + e.w / 2)) * (e.vx || e.dir) > 0);
        if (monster) {
            const d = monster.x + monster.w / 2 < me.x ? -1 : 1;
            return startScript(p, { jump: true, d1: d, t: 0, d2: d }, here);
        }
    }

    // Safety net: nothing has moved for a while although the goal is elsewhere
    const away = goal.surface !== here || Math.abs(gapTo(p, goal.x, here)) > 60;
    if (!away || Math.abs(p.x - b.stillX) > 30 || Math.abs(p.y - b.stillY) > 30) {
        b.stillX = p.x;
        b.stillY = p.y;
        b.stillFrames = 0;
    } else if (++b.stillFrames > 150) {
        b.stillFrames = 0;
        const jumps = NAV_SCRIPTS.filter((s) => s.jump && s.d1);
        return startScript(p, jumps[Math.floor(Math.random() * jumps.length)], here);
    }

    if (goal.surface !== here) {
        const hop = nextHop(p.nav, here, goal.surface);
        if (hop >= 0) {
            if (--b.plan <= 0) {
                b.plan = skill.plan;
                const script = findHop(p, here, hop);
                if (script) return startScript(p, script, here);
            }
            // Walk to a known take-off position, another one if this one does not work
            const spots = p.nav.edges[here][hop];
            const key = here + '>' + hop;
            if (b.hop !== key || ++b.hopFrames > 150) {
                const sorted = spots.slice().sort((a, c) => Math.abs(gapTo(p, a + 16, here)) - Math.abs(gapTo(p, c + 16, here)));
                b.takeoff = b.hop !== key ? sorted[0] : spots[Math.floor(Math.random() * spots.length)];
                b.hop = key;
                b.hopFrames = 0;
            }
            return walkTo(p, b.takeoff + 16, here, skill);
        }
    }
    return walkTo(p, goal.x, here, skill);
}
