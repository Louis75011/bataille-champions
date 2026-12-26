/**
 * ============================================================================
 * BANDE-ANNONCE : la présentation animée du jeu, ouverte par le bouton de l'en-tête.
 * Rien n'est filmé : chaque image est dessinée par le code, avec les héros, les arènes,
 * les boss et la piste de course du jeu lui-même.
 * ============================================================================
 */
const TRAILER_MODES = [
    ['⚔️', 'Duel', 'seul, à deux ou en ligne'], ['🏆', 'Tournoi', 'jusqu\'au Champion du Colisée'],
    ['🐲', 'Aventure', 'neuf étapes et la revanche'], ['🏁', 'Course', 'le premier au drapeau'],
    ['🚩', 'Drapeaux', 'à voler et à défendre'], ['👑', 'Roi de la zone', 'tenir la place'],
    ['💼', 'Mallette', 'la garder, la reprendre'], ['📡', 'Centre hacker', 'pirater la console'],
    ['🍾', 'Décapsuleur', 'faire sauter le bouchon']
];
// Duration of each scene, in milliseconds
const TRAILER_SCENES = [
    ['title', 4200], ['heroes', 9000], ['arenas', 10800], ['adventure', 8100], ['race', 7000], ['modes', 6500], ['end', 0]
];

let trailer = null; // { el, g (canvas), scene, t0, raf, track }

const ease = (x) => (x <= 0 ? 0 : (x >= 1 ? 1 : 1 - Math.pow(1 - x, 3)));
// An overshooting entrance, for names and cards
const pop = (x) => (x <= 0 ? 0 : (x >= 1 ? 1 : 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2)));

function trailerText(text, x, y, size, color, pixel = true) {
    ctx.font = pixel ? `${size}px "Press Start 2P", monospace` : `700 ${size}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = Math.max(4, size / 4);
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
}

// A hero of the game standing with its feet at (x, y)
function trailerHero(index, x, y, scale, opts = {}) {
    ctx.save();
    ctx.translate(x, y);
    const k = scale / heroScaleNow;
    ctx.scale(k, k);
    drawHero({ id: 1, name: '', hero: HEROES[index], skin: opts.skin | 0, x: -16, y: -42, w: 32, h: 42,
        vx: 0, vy: opts.vy || 0, facing: opts.facing || 1, onGround: !opts.air, animFrame: opts.step || 0,
        hearts: S.hearts, score: 0, invulnTimer: 0, starTimer: 0, hammerTimer: 0, stunTimer: 0, portrait: true });
    ctx.restore();
}

// An arena of the game, drawn whole (or zoomed toward its middle)
function trailerArena(index, zoom = 1, theme = -1) {
    currentLevel = buildLevel(index, theme);
    powBlock = { x: W / 2 - 26, y: currentLevel.powY || 420, w: 52, h: 34, charges: 1, bumpTimer: 0 };
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-W / 2, -H / 2);
    drawBackgroundAndArena();
    ctx.restore();
}
function veil(alpha) {
    ctx.fillStyle = `rgba(2,6,23,${alpha})`;
    ctx.fillRect(0, 0, W, H);
}

const TRAILER_DRAW = {
    title(ms) {
        trailerArena(0, 1.15 - ease(ms / 4200) * 0.15);
        veil(0.55);
        [0, 7, 10, 11].forEach((h, i) => {
            const from = i < 2 ? -80 - i * 110 : W + 80 + (i - 2) * 110;
            const to = [200, 320, 640, 760][i];
            const a = ease((ms - 200) / 1500);
            trailerHero(h, from + (to - from) * a, FLOOR_Y, 2.4, { facing: i < 2 ? 1 : -1, step: a < 1 ? ms / 60 : 0 });
        });
        const s = pop((ms - 500) / 700);
        if (s > 0) {
            ctx.save();
            ctx.translate(W / 2, 210);
            ctx.scale(s, s);
            trailerText('BATAILLE', 0, 0, 58, '#fbbf24');
            trailerText('DES CHAMPIONS', 0, 70, 46, '#38bdf8');
            ctx.restore();
        }
        if (ms > 2000) trailerText('Fortes fortuna adiuvat', W / 2, 350, 22, '#fde68a', false);
    },
    heroes(ms) {
        trailerArena(5, 1, 7);
        veil(0.72);
        trailerText(`${HEROES.length} CHAMPIONS`, W / 2, 62, 28, '#fbbf24');
        HEROES.forEach((h, i) => {
            const s = pop((ms - 300 - i * 450) / 420);
            if (s <= 0) return;
            const x = 90 + (i % 6) * 156;
            const y = 260 + Math.floor(i / 6) * 240;
            const hop = Math.max(0, Math.sin((ms - i * 450) / 260)) * (ms - 300 - i * 450 < 1200 ? 22 : 0);
            ctx.fillStyle = 'rgba(15,23,42,.8)';
            ctx.fillRect(x - 70, y - 150, 140, 200);
            ctx.fillStyle = h.primary;
            ctx.fillRect(x - 70, y + 46, 140, 4);
            trailerHero(i, x, y - hop, 2.1 * s, { air: hop > 4 });
            const words = h.name.split(' ');
            const half = Math.ceil(words.length / 2);
            trailerText(words.slice(0, half).join(' '), x, y + 20, 13, '#ffffff', false);
            trailerText(words.slice(half).join(' '), x, y + 37, 13, '#ffffff', false);
        });
    },
    arenas(ms) {
        const each = 10800 / LEVELS.length;
        const i = Math.min(LEVELS.length - 1, Math.floor(ms / each));
        const k = (ms - i * each) / each;
        trailerArena(i, 1 + k * 0.08);
        // Two champions cross the arena while it is shown
        const floor = FLOOR_Y + 2;
        const jump = Math.max(0, Math.sin(k * Math.PI)) * 170;
        trailerHero((i * 2) % HEROES.length, 80 + k * 520, floor - jump, 1.6, { air: jump > 8, step: ms / 60 });
        trailerHero((i * 2 + 1) % HEROES.length, W - 90 - k * 420, floor, 1.6, { facing: -1, step: ms / 60 });
        const x = W * 0.66 - k * 190;
        ctx.save();
        ctx.translate(x, FLOOR_Y - 16);
        ctx.scale(-1, 1);
        drawTurtle({ red: i % 3 === 2, state: 'walk', animTimer: ms / 90, w: 34, h: 30 });
        ctx.restore();
        ctx.fillStyle = 'rgba(2,6,23,.78)';
        ctx.fillRect(0, 0, W, 66);
        trailerText(currentLevel.name.replace(/^\d+\.\s*/, '').toUpperCase(), W / 2, 45, 22, '#fde047');
        trailerText(`${i + 1} / ${LEVELS.length}`, W - 60, 42, 12, '#94a3b8');
        if (k < 0.12) veil(1 - k / 0.12);
    },
    adventure(ms) {
        const bosses = [['singe', 0, -1, 'GORGULUS, LE SINGE DU BEFFROI'], ['lezard', 2, -1, 'BASILIC, LE ROI LÉZARD'], ['dragon', 5, 3, 'IGNIVOLUS, LE DRAGON D\'AIRAIN']];
        const each = 8100 / bosses.length;
        const i = Math.min(2, Math.floor(ms / each));
        const k = (ms - i * each) / each;
        const [kind, arena, theme, name] = bosses[i];
        trailerArena(arena, 1, theme);
        veil(0.25);
        ctx.save();
        const drop = ease(k / 0.3);
        ctx.translate(W * 0.64, -120 + drop * (FLOOR_Y - 62 + 120));
        ctx.scale(-2, 2);
        const b = { kind, state: k < 0.3 ? 'hop' : 'perch', t: ms / 16 };
        if (kind === 'singe') drawApe(b);
        else if (kind === 'lezard') drawLizard(b);
        else drawDragon(b);
        ctx.restore();
        const shake = k > 0.3 && k < 0.4 ? Math.sin(ms) * 5 : 0;
        trailerHero(0, 170 + ease(k / 0.6) * 80 + shake, FLOOR_Y, 2.2, { step: k < 0.6 ? ms / 60 : 0 });
        trailerHero(1, 90 + ease(k / 0.6) * 70 - shake, FLOOR_Y, 2.2, { step: k < 0.6 ? ms / 60 : 0 });
        ctx.fillStyle = 'rgba(2,6,23,.8)';
        ctx.fillRect(0, 0, W, 118);
        trailerText('L\'AVENTURE : LA RECONQUÊTE', W / 2, 44, 20, '#38bdf8');
        if (k > 0.3) trailerText(name, W / 2, 92, 20, '#f87171');
        if (k < 0.1) veil(1 - k / 0.1);
    },
    race(ms) {
        // The real track of the game, scrolled past the camera
        const t = trailer.track;
        const saved = race;
        race = { track: t, dir: 1, time: ms / 16 };
        const camX = ease(ms / 7000 * 0.9) * (t.L - W);
        ctx.save();
        ctx.translate(-camX, 0);
        drawTrack(camX, W);
        const lead = camX + 260 + Math.sin(ms / 700) * 90;
        [[3, 0, 1], [9, -110, 1.3], [7, -200, 0.6]].forEach(([h, dx, phase]) => {
            const jump = Math.max(0, Math.sin(ms / 330 * phase + dx)) * 120;
            trailerHero(h, lead + dx + 60, FLOOR_Y - jump, 1.7, { air: jump > 8, step: ms / 50 });
        });
        ctx.restore();
        race = saved;
        ctx.fillStyle = 'rgba(2,6,23,.8)';
        ctx.fillRect(0, 0, W, 90);
        trailerText('LA COURSE AU DRAPEAU', W / 2, 42, 24, '#fbbf24');
        trailerText('À travers toutes les arènes', W / 2, 74, 18, '#e2e8f0', false);
    },
    modes(ms) {
        trailerArena(7);
        veil(0.7);
        trailerText('CHOISISSEZ VOTRE COMBAT', W / 2, 66, 24, '#fbbf24');
        TRAILER_MODES.forEach(([icon, name, line], i) => {
            const s = pop((ms - 200 - i * 260) / 380);
            if (s <= 0) return;
            ctx.save();
            ctx.translate(180 + (i % 3) * 300, 180 + Math.floor(i / 3) * 160);
            ctx.scale(s, s);
            ctx.fillStyle = 'rgba(15,23,42,.92)';
            ctx.strokeStyle = i < 4 ? '#fbbf24' : '#38bdf8';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(-135, -66, 270, 132, 14);
            ctx.fill();
            ctx.stroke();
            ctx.font = '40px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fff';
            ctx.fillText(icon, 0, -12);
            trailerText(name, 0, 26, 20, '#ffffff', false);
            trailerText(line, 0, 50, 14, '#94a3b8', false);
            ctx.restore();
        });
    },
    end(ms) {
        trailerArena(8);
        veil(0.55);
        HEROES.forEach((h, i) => {
            const x = 52 + i * (W - 104) / (HEROES.length - 1);
            const jump = Math.max(0, Math.sin(ms / 260 - i * 0.55)) * 36;
            trailerHero(i, x, FLOOR_Y - jump, 1.5, { air: jump > 4 });
        });
        const s = pop(ms / 600);
        ctx.save();
        ctx.translate(W / 2, 230);
        ctx.scale(s, s);
        trailerText('À VOUS DE JOUER !', 0, 0, 40, '#fbbf24');
        trailerText('BATAILLE DES CHAMPIONS', 0, 70, 22, '#38bdf8');
        ctx.restore();
    }
};

function drawTrailer(now) {
    if (!trailer) return;
    let ms = now - trailer.t0;
    const [name, length] = TRAILER_SCENES[trailer.scene];
    if (length && ms >= length) { trailerScene(trailer.scene + 1); ms = 0; }
    const scene = length && ms === 0 ? TRAILER_SCENES[trailer.scene][0] : name;
    // Borrow the game's own drawing functions, then give everything back
    const saved = { ctx, level: currentLevel, pow: powBlock, bumps: brickBumps, gfx: DISP.gfx, team: teamMatch };
    ctx = trailer.g;
    brickBumps = [];
    teamMatch = null;
    DISP.gfx = 1;
    ctx.save();
    try { TRAILER_DRAW[scene](Math.max(0, ms)); } finally {
        ctx.restore();
        ({ ctx, level: currentLevel, pow: powBlock, bumps: brickBumps, team: teamMatch } = saved);
        DISP.gfx = saved.gfx;
    }
    const total = TRAILER_SCENES.reduce((s, x) => s + x[1], 0);
    const done = TRAILER_SCENES.slice(0, trailer.scene).reduce((s, x) => s + x[1], 0) + Math.min(ms, TRAILER_SCENES[trailer.scene][1]);
    trailer.bar.style.width = `${Math.min(100, done / total * 100)}%`;
}
function trailerLoop(now) {
    if (!trailer) return;
    drawTrailer(now);
    trailer.raf = requestAnimationFrame(trailerLoop);
}
function trailerScene(i) {
    trailer.scene = Math.max(0, Math.min(TRAILER_SCENES.length - 1, i));
    trailer.t0 = performance.now();
    const end = TRAILER_SCENES[trailer.scene][0] === 'end';
    trailer.next.textContent = end ? '↻ Revoir' : 'Suite ▶';
    trailer.close.textContent = end ? 'Jouer' : 'Fermer ✕';
}
const trailerNext = () => trailerScene(trailer.scene === TRAILER_SCENES.length - 1 ? 0 : trailer.scene + 1);

function openTrailer() {
    if (trailer || gameState === 'playing' || onlineRole) return;
    audio.init();
    const el = document.createElement('div');
    el.id = 'trailer';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Bande-annonce de la Bataille des Champions');
    el.innerHTML = '<canvas width="960" height="640"></canvas><div class="trailer-progress"><i></i></div>'
        + '<div class="trailer-actions"><button type="button" id="trailer-next"></button><button type="button" id="trailer-close"></button></div>';
    document.body.appendChild(el);
    document.body.classList.add('trailer');
    // One fixed track for the race scene: the first course of the game
    const track = buildTrack(raceDefaults({ track: 'cites', monsters: 1 }));
    trailer = {
        el, g: el.querySelector('canvas').getContext('2d'), bar: el.querySelector('i'), track,
        next: el.querySelector('#trailer-next'), close: el.querySelector('#trailer-close'), scene: 0, t0: 0, raf: 0,
        back: document.activeElement
    };
    trailer.next.onclick = trailerNext;
    trailer.close.onclick = closeTrailer;
    el.querySelector('canvas').onclick = () => { if (trailer.scene < TRAILER_SCENES.length - 1) trailerNext(); };
    trailerScene(0);
    trailer.next.focus();
    trailer.raf = requestAnimationFrame(trailerLoop);
}
function closeTrailer() {
    if (!trailer) return;
    cancelAnimationFrame(trailer.raf);
    trailer.el.remove();
    document.body.classList.remove('trailer');
    const back = trailer.back;
    trailer = null;
    if (back && back.focus) back.focus();
}

// While it plays, the keyboard belongs to the trailer: nothing behind it moves
window.addEventListener('keydown', (e) => {
    if (!trailer) return;
    e.stopImmediatePropagation();
    if (e.code === 'Tab') return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') closeTrailer();
    else if (e.code === 'ArrowLeft') trailerScene(trailer.scene - 1);
    else if (e.code === 'ArrowRight' || e.code === 'Space') trailerNext();
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (document.activeElement === trailer.close) closeTrailer();
        else trailerNext();
    }
}, true);
