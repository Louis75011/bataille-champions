/**
 * ============================================================================
 * PARCOURS : éléments communs au tournoi (js/tournoi.js) et à l'aventure (js/aventure.js)
 * Écrans de préparation, choix du héros, mise en place d'une arène.
 * ============================================================================
 */
const SUB_SCREENS = ['teams-screen', 'cup-screen', 'adv-screen'];
// The preparation screen on display (teams, tournament or adventure), or null
const subScreen = () => SUB_SCREENS.map((id) => document.getElementById(id))
    .find((el) => el && !el.classList.contains('hidden')) || null;

function openSubScreen(id) {
    SUB_SCREENS.forEach((s) => document.getElementById(s).classList.toggle('hidden', s !== id));
    document.getElementById('setup-screen').classList.add('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.scrollTo(0, 0);
}
function closeSubScreen() {
    SUB_SCREENS.forEach((s) => document.getElementById(s).classList.add('hidden'));
    document.getElementById('setup-screen').classList.remove('hidden');
    renderSetupUI();
    window.scrollTo(0, 0);
}

function parcoursChip(key, label, on, pick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'eq-chip' + (on ? ' on' : '');
    b.dataset.k = key;
    b.textContent = label;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.onclick = () => { audio.bump(); pick(); };
    return b;
}
// Rebuilds a screen without losing the focus of the keyboard or gamepad player
function keepFocus(root, rebuild) {
    const active = document.activeElement;
    const key = active && active.dataset ? active.dataset.k : null;
    const nav = active && active.classList.contains('nav-focus');
    rebuild();
    if (!key || !nav) return;
    const again = root.querySelector(`[data-k="${key}"]`);
    if (again && !again.disabled) markNav(again);
}
function heroPicker(prefix, label, color, index, change) {
    const box = document.createElement('div');
    box.className = 'eq-team';
    box.style.borderColor = color;
    const title = document.createElement('h4');
    title.style.color = color;
    title.textContent = label;
    const line = document.createElement('div');
    line.className = 'eq-hero';
    const step = (d) => () => change((index + d + HEROES.length) % HEROES.length);
    const prev = parcoursChip(`${prefix}-prev`, '◀', false, step(-1));
    prev.setAttribute('aria-label', 'Héros précédent');
    const next = parcoursChip(`${prefix}-next`, '▶', false, step(1));
    next.setAttribute('aria-label', 'Héros suivant');
    const name = document.createElement('span');
    name.textContent = `${HEROES[index].icon} ${HEROES[index].name}`;
    const role = document.createElement('small');
    role.textContent = HEROES[index].role;
    name.appendChild(role);
    line.append(prev, heroPortrait(index, 0, 'portrait portrait-small'), name, next);
    box.append(title, line);
    return box;
}
function difficultyRow(el, rerender) {
    el.textContent = '';
    [1, 2, 3].forEach((n) => el.appendChild(parcoursChip(`ai-${n}`, LEVEL_LONG[n], Math.round(S.aiLevel) === n, () => {
        S.aiLevel = n;
        saveSettings();
        renderSettingsUI();
        rerender();
    })));
}

// Empties the arena and puts the game screen on: the caller then creates the fighters and calls runArena()
function prepareArena(levelIdx, themeIdx) {
    audio.init();
    teamMatch = null;
    cupMatch = null;
    quest = null;
    race = null;
    resetRecordRound();
    currentLevelIndex = levelIdx;
    currentLevel = buildLevel(levelIdx, themeIdx);
    GRAVITY = 0.52 * S.gravity * (currentLevel.gravity || 1);
    evQueue = [];
    enemies = [];
    coins = [];
    stars = [];
    hammers = [];
    particles = [];
    floatingTexts = [];
    brickBumps = [];
    powBlock = { x: W / 2 - 26, y: currentLevel.powY || 420, w: 52, h: 34, charges: S.pow, bumpTimer: 0 };
}
function runArena() {
    frameCount = 0;
    screenShake = 0;
    lastTs = 0;
    accMs = 0;
    gameState = 'playing';
    SUB_SCREENS.forEach((s) => document.getElementById(s).classList.add('hidden'));
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('victory-overlay').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    document.getElementById('btn-menu-return').classList.remove('hidden');
    document.getElementById('hud-p2-keys').style.display = players.some((p) => p.id === 2 && !p.isAI) ? 'block' : 'none';
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.scrollTo(0, 0);
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    gameLoop();
}
// End screen: the three buttons take the labels of the current run (null hides one)
function endScreen(title, color, subtitle, next, again, back) {
    gameState = 'gameover';
    const el = document.getElementById('victory-title');
    el.textContent = title;
    el.className = `font-arcade text-lg sm:text-2xl mb-2 leading-relaxed ${color}`;
    document.getElementById('victory-subtitle').textContent = subtitle;
    [['btn-next-arena', next], ['btn-rematch', again], ['btn-back-setup', back]].forEach(([id, label]) => {
        const b = document.getElementById(id);
        b.classList.toggle('hidden', !label);
        if (label) b.textContent = label;
    });
    document.getElementById('victory-overlay').classList.remove('hidden');
    document.getElementById('btn-team-title').classList.remove('hidden');
    lockVictoryInput();
}
