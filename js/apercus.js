/**
 * Décors des arènes et images des menus : portraits des héros, vignettes des arènes et des boss.
 * Tout est dessiné par le code, avec les mêmes fonctions qu'en jeu.
 */

// Draws with the game functions into another canvas
function paintOn(target, draw) {
    const main = ctx;
    ctx = target.getContext('2d');
    ctx.save();
    try { draw(); } finally {
        ctx.restore();
        ctx = main;
    }
}
function makeCanvas(w, h, className) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.className = className || '';
    c.setAttribute('aria-hidden', 'true');
    return c;
}

/* ---------- Painted background of each arena, behind the platforms ---------- */
const backdropCache = {};
const arch = (x, y, w, h) => {
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
};
const poly = (...pts) => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fill();
};
const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
const fill = (color) => { ctx.fillStyle = color; };
// Same pseudo-random figures on every visit
const seeded = (i) => Math.abs((Math.sin(i * 127.1) * 43758.5453) % 1);

const BACKDROPS = {
    egouts() {
        fill('rgba(96,165,250,.10)');
        for (let x = 20; x < W; x += 240) arch(x, 250, 200, 340);
        fill('rgba(9,13,22,.75)');
        for (let x = 50; x < W; x += 240) arch(x, 282, 140, 310);
        fill('rgba(74,222,128,.20)');
        ctx.fillRect(0, 540, W, 44);
    },
    glace() {
        fill('rgba(165,243,252,.14)');
        poly(-60, 584, 180, 210, 420, 584);
        poly(260, 584, 560, 130, 860, 584);
        poly(640, 584, 860, 260, 1060, 584);
        fill('rgba(240,249,255,.35)');
        poly(132, 285, 180, 210, 228, 285, 196, 268, 170, 292);
        poly(499, 222, 560, 130, 621, 222, 582, 200, 548, 232);
        fill('rgba(224,242,254,.30)');
        for (let i = 0; i < 24; i++) poly(i * 42, 0, i * 42 + 16, 0, i * 42 + 8, 20 + seeded(i) * 55);
    },
    forge() {
        fill('rgba(0,0,0,.45)');
        poly(60, 584, 130, 180, 230, 180, 300, 584);
        poly(660, 584, 730, 240, 830, 240, 900, 584);
        fill('rgba(251,146,60,.45)');
        arch(140, 440, 90, 144);
        arch(735, 460, 80, 124);
        fill('rgba(253,224,71,.5)');
        arch(160, 490, 50, 94);
        arch(753, 505, 44, 79);
        fill('rgba(251,146,60,.14)');
        disc(480, 660, 330);
    },
    orbite() {
        fill('rgba(240,171,252,.8)');
        for (let i = 0; i < 70; i++) ctx.fillRect(seeded(i) * W, seeded(i + 99) * 560, 2, 2);
        fill('#4338ca');
        disc(720, 190, 100);
        fill('rgba(2,6,23,.45)');
        disc(750, 170, 90);
        ctx.strokeStyle = 'rgba(240,171,252,.5)';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.ellipse(720, 190, 165, 34, -0.25, 0, Math.PI * 2); ctx.stroke();
        fill('rgba(148,163,184,.16)');
        disc(200, 900, 420);
    },
    canopee() {
        for (let i = 0; i < 9; i++) {
            const x = 30 + i * 115 + seeded(i) * 30;
            fill('rgba(20,83,45,.55)');
            ctx.fillRect(x, 180, 18 + seeded(i + 7) * 14, 404);
            fill('rgba(77,124,15,.35)');
            disc(x + 10, 170 + seeded(i + 3) * 60, 62 + seeded(i + 5) * 30);
        }
        fill('rgba(190,242,100,.07)');
        poly(300, 0, 390, 0, 240, 584, 120, 584);
        poly(640, 0, 700, 0, 600, 584, 500, 584);
    },
    sables() {
        fill('rgba(253,230,138,.55)');
        disc(760, 150, 55);
        fill('rgba(202,138,4,.22)');
        poly(40, 584, 250, 300, 460, 584);
        poly(300, 584, 450, 380, 600, 584);
        fill('rgba(113,63,18,.65)');
        ctx.fillRect(600, 370, 300, 214);
        [590, 700, 850].forEach((x) => {
            ctx.fillRect(x, 320, 60, 264);
            for (let k = 0; k < 3; k++) ctx.fillRect(x + k * 24, 305, 12, 18);
        });
    },
    aqueduc() {
        fill('rgba(253,186,116,.35)');
        disc(480, 250, 90);
        fill('rgba(214,180,140,.28)');
        ctx.fillRect(0, 250, W, 26);
        ctx.fillRect(0, 410, W, 22);
        for (let x = 0; x < W; x += 160) ctx.fillRect(x, 276, 28, 308);
        for (let x = 28; x < W; x += 160) {
            poly(x, 276, x + 40, 276, x, 330);
            poly(x + 132, 276, x + 92, 276, x + 132, 330);
        }
        for (let x = 6; x < W; x += 80) arch(x, 196, 30, 54);
    },
    cloitre() {
        fill('rgba(254,249,195,.85)');
        disc(170, 130, 48);
        fill('#0b1033');
        disc(190, 116, 44);
        fill('rgba(100,116,139,.30)');
        ctx.fillRect(0, 370, W, 214);
        poly(380, 370, 480, 180, 580, 370);
        ctx.fillRect(477, 140, 6, 50);
        ctx.fillRect(465, 152, 30, 6);
        fill('rgba(15,23,42,.85)');
        for (let x = 30; x < W; x += 118) arch(x, 430, 80, 154);
        fill('rgba(253,224,71,.55)');
        arch(462, 270, 36, 62);
    },
    rempart() {
        fill('rgba(125,211,252,.18)');
        ctx.fillRect(0, 410, W, 174);
        ctx.strokeStyle = 'rgba(224,242,254,.35)';
        ctx.lineWidth = 3;
        for (let y = 430; y < 580; y += 34) {
            ctx.beginPath();
            for (let x = 0; x <= W; x += 24) ctx.lineTo(x, y + Math.sin(x / 34 + y) * 5);
            ctx.stroke();
        }
        [[190, 1], [700, 0.75]].forEach(([x, k]) => {
            fill('rgba(8,15,30,.6)');
            poly(x - 80 * k, 410, x + 90 * k, 410, x + 60 * k, 438, x - 55 * k, 438);
            ctx.fillRect(x, 410 - 170 * k, 5, 170 * k);
            fill('rgba(241,245,249,.55)');
            poly(x + 8, 410 - 160 * k, x + 80 * k, 410 - 90 * k, x + 8, 410 - 30 * k);
            fill('rgba(185,28,28,.8)');
            ctx.fillRect(x + 22 * k, 410 - 102 * k, 26 * k, 7 * k);
            ctx.fillRect(x + 31 * k, 410 - 112 * k, 7 * k, 28 * k);
        });
    }
};

function drawBackdrop(key) {
    const paint = BACKDROPS[key];
    if (!paint) return;
    if (!backdropCache[key]) {
        backdropCache[key] = makeCanvas(W, H);
        paintOn(backdropCache[key], paint);
    }
    ctx.drawImage(backdropCache[key], 0, 0);
}

/* ---------- Pictures for the menus ---------- */
function heroPortrait(heroIdx, skin, className) {
    const c = makeCanvas(96, 96, className || 'portrait');
    paintOn(c, () => {
        const team = teamMatch;
        teamMatch = null;
        ctx.translate(48, 88);
        const k = 1.6 / heroScaleNow;
        ctx.scale(k, k);
        drawHero({ id: 1, name: '', hero: HEROES[heroIdx], skin: skin | 0, x: -16, y: -42, w: 32, h: 42,
            vx: 0, vy: 0, facing: 1, onGround: true, animFrame: 0, hearts: S.hearts, score: 0, invulnTimer: 0,
            starTimer: 0, hammerTimer: 0, stunTimer: 0, portrait: true });
        teamMatch = team;
    });
    return c;
}

function arenaPicture(levelIdx, themeIdx, className) {
    const c = makeCanvas(240, 160, className || 'vignette');
    paintOn(c, () => {
        const saved = { level: currentLevel, pow: powBlock, bumps: brickBumps, gfx: DISP.gfx };
        currentLevel = buildLevel(levelIdx, themeIdx === undefined ? -1 : themeIdx);
        powBlock = { x: W / 2 - 26, y: currentLevel.powY || 420, w: 52, h: 34, charges: 1, bumpTimer: 0 };
        brickBumps = [];
        DISP.gfx = 0;
        ctx.scale(c.width / W, c.height / H);
        drawBackgroundAndArena();
        currentLevel = saved.level;
        powBlock = saved.pow;
        brickBumps = saved.bumps;
        DISP.gfx = saved.gfx;
    });
    return c;
}

// The stage of the adventure as it will be met: its arena, its boss if it has one
function stagePicture(stage) {
    const c = arenaPicture(stage.arena, stage.theme, 'vignette vignette-large');
    if (stage.boss) {
        paintOn(c, () => {
            const b = { kind: stage.boss, state: 'perch', t: 0 };
            ctx.translate(122, 66);
            ctx.scale(0.9, 0.9);
            if (b.kind === 'singe') drawApe(b);
            else if (b.kind === 'lezard') drawLizard(b);
            else drawDragon(b);
        });
    }
    return c;
}
