
/**
 * ============================================================================
 * RÉGLAGES DE LA PARTIE (vitesses, vies, score...) - mémorisés dans le navigateur
 * ============================================================================
 */
const DEFAULT_SETTINGS = {
    gameSpeed: 1, playerSpeed: 1, jumpPower: 1, gravity: 1,
    monsterSpeed: 1, monsterMax: 1, spawnRate: 1,
    coinRate: 1, coinLife: 1,
    starRate: 1, hammerRate: 1, collision: 1,
    hearts: 3, target: 5, stun: 5.5, pow: 3, invuln: 2, aiLevel: 2
};
// Coins only come out of a pipe when a monster is beaten (coinRate is kept for old saves, no longer used)
// collision: 1 = the fighters bump into each other, 0 = they pass through each other (not part of the presets)
const PRESETS = {
    detente: {
        gameSpeed: 0.9, playerSpeed: 1, jumpPower: 1.05, gravity: 0.9,
        monsterSpeed: 0.7, monsterMax: 0.6, spawnRate: 0.7,
        coinRate: 1.5, coinLife: 1.6,
        hearts: 5, target: 5, stun: 7, pow: 4, invuln: 3, aiLevel: 1
    },
    classique: { ...DEFAULT_SETTINGS },
    arcade: {
        gameSpeed: 1, playerSpeed: 0.95, jumpPower: 1, gravity: 1.1,
        monsterSpeed: 1, monsterMax: 1, spawnRate: 1,
        coinRate: 0.6, coinLife: 1,
        hearts: 3, target: 5, stun: 6, pow: 3, invuln: 2, aiLevel: 2
    },
    reflexe: {
        gameSpeed: 1.3, playerSpeed: 1.25, jumpPower: 1.05, gravity: 1.2,
        monsterSpeed: 1.5, monsterMax: 1.5, spawnRate: 1.8,
        coinRate: 2, coinLife: 0.6,
        hearts: 2, target: 8, stun: 4, pow: 2, invuln: 1, aiLevel: 3
    }
};
const SETTING_DEFS = [
    { key: 'gameSpeed', label: 'Vitesse du jeu', min: 0.8, max: 2.5, step: 0.1, kind: 'x' },
    { key: 'playerSpeed', label: 'Vitesse des personnages', min: 0.6, max: 1.6, step: 0.05, kind: 'x' },
    { key: 'jumpPower', label: 'Puissance de saut', min: 0.8, max: 1.3, step: 0.05, kind: 'x' },
    { key: 'gravity', label: 'Gravité', min: 0.6, max: 1.5, step: 0.05, kind: 'x' },
    { key: 'monsterSpeed', label: 'Vitesse des monstres', min: 0.5, max: 2, step: 0.05, kind: 'x' },
    { key: 'monsterMax', label: 'Nombre de monstres', min: 0.4, max: 2, step: 0.05, kind: 'x' },
    { key: 'spawnRate', label: 'Fréquence des monstres', min: 0.5, max: 2.5, step: 0.05, kind: 'x' },
    { key: 'coinLife', label: 'Durée de vie des pièces', min: 0.4, max: 3, step: 0.1, kind: 'x' },
    { key: 'starRate', label: 'Étoile angélique (rareté)', min: 0, max: 3, step: 0.5, kind: 'star' },
    { key: 'hammerRate', label: 'Marteau frénétique (rareté)', min: 0, max: 3, step: 0.5, kind: 'star' },
    { key: 'collision', label: 'Collision entre personnages', min: 0, max: 1, step: 1, kind: 'bool' },
    { key: 'hearts', label: 'Vies (cœurs)', min: 1, max: 9, step: 1, kind: 'int' },
    { key: 'target', label: 'Points pour gagner', min: 1, max: 20, step: 1, kind: 'int' },
    { key: 'stun', label: 'Étourdissement des monstres', min: 2, max: 10, step: 0.5, kind: 's' },
    { key: 'pow', label: 'Charges du bloc POW', min: 0, max: 6, step: 1, kind: 'int' },
    { key: 'invuln', label: 'Invulnérabilité après blessure', min: 0.5, max: 4, step: 0.5, kind: 's' },
    { key: 'aiLevel', label: "Difficulté (IA)", min: 1, max: 3, step: 1, kind: 'ai' }
];
const SETTINGS_KEY = 'bataille-champions-reglages-v1';

function sanitizeSettings(raw) {
    const out = { ...DEFAULT_SETTINGS };
    if (!raw || typeof raw !== 'object') return out;
    SETTING_DEFS.forEach((d) => {
        const v = Number(raw[d.key]);
        if (Number.isFinite(v)) out[d.key] = Math.min(d.max, Math.max(d.min, v));
    });
    return out;
}
function loadSettings() {
    try {
        const txt = localStorage.getItem(SETTINGS_KEY);
        if (txt) return sanitizeSettings(JSON.parse(txt));
    } catch (e) { /* stockage indisponible */ }
    // Premier lancement : le standard est l'« Arcade d'antan », proche du jeu d'origine
    return sanitizeSettings(PRESETS.arcade);
}
function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(S)); } catch (e) { /* ignoré */ }
}
let S = loadSettings();

// Affichage : propre à chaque appareil, jamais synchronisé en duel en ligne
const DISPLAY_KEY = 'bataille-champions-affichage-v1';
const VIEWS = [
    { id: 'full', label: 'Arène entière', short: 'Entière', zoom: 1 },
    { id: 'near', label: 'Rapprochée ×1,5', short: 'Rapprochée', zoom: 1.5 },
    { id: 'close', label: 'Très proche ×2', short: 'Très proche', zoom: 2 },
    { id: 'split', label: 'Écran partagé (duel local)', short: 'Partagée', zoom: 1.5 }
];
// Rendu graphique : 0 = années 90 (sobre), 1 = poussé, 2 = flamboyant
const GFX = [
    { id: 'a90', label: 'Années 90', short: 'Années 90', desc: "Sobre et net, comme sur les bornes d'époque : le rendu d'origine." },
    { id: 'pousse', label: 'Poussé', short: 'Poussé', desc: 'Halos de couleur, accessoires des héros (baguette, marteau, bouclier, arc...), étoiles des monstres étourdis, traînées.' },
    { id: 'flamboyant', label: 'Flamboyant', short: 'Flamboyant', desc: 'Le précédent, plus cheveux de flamme, étincelles, lueurs vives, décor animé et vignettage. Plus gourmand sur un vieux téléphone.' }
];
function loadDisplay() {
    try {
        const o = JSON.parse(localStorage.getItem(DISPLAY_KEY) || 'null');
        if (o && typeof o === 'object') {
            return {
                view: VIEWS.some((v) => v.id === o.view) ? o.view : 'full',
                gfx: Math.max(0, Math.min(GFX.length - 1, o.gfx | 0)),
                intro: o.intro !== false
            };
        }
    } catch (e) { /* stockage indisponible */ }
    // Premier lancement : sur un petit ecran (telephone), la vue rapprochee par defaut
    return { view: Math.min(window.innerWidth, window.innerHeight) < 600 ? 'near' : 'full', gfx: 0, intro: true };
}
function saveDisplay() {
    try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(DISP)); } catch (e) { /* ignoré */ }
}
let DISP = loadDisplay();

function fmtSetting(d, v) {
    if (d.kind === 'bool') return Math.round(v) >= 1 ? 'Oui' : 'Non';
    if (d.kind === 'star') return v <= 0 ? 'Jamais' : (v < 1 ? 'Plus rare' : (v === 1 ? 'Rare' : 'Plus fréquente'));
    if (d.kind === 'x') return '×' + (Math.round(v * 100) / 100);
    if (d.kind === 's') return (Math.round(v * 10) / 10) + ' s';
    if (d.kind === 'ai') return ['', 'Facile', 'Normal', 'Difficile'][Math.round(v)];
    return String(Math.round(v));
}
function heartsStr(n) {
    if (S.hearts > 6) return n > 0 ? `♥ ×${n}` : '♡ ×0';
    let str = '';
    for (let i = 0; i < S.hearts; i++) str += i < n ? '♥ ' : '♡ ';
    return str;
}
function updateTargetLabel() {
    const el = document.getElementById('target-label');
    if (el) el.textContent = `${S.target} point${S.target > 1 ? 's' : ''}`;
}

/**
 * ============================================================================
 * GESTION DE L'INTERFACE DE CONFIGURATION
 * ============================================================================
 */
let selectedMode = 'ai'; // 'ai', '2p' ou 'online'
let p1HeroIndex = 0;
let p2HeroIndex = 1;
let selectedLevelIndex = 0; // -1 = arène au hasard
let currentLevelIndex = 0;
let p1Skin = 0;
let p2Skin = 0;
let selectedThemeIndex = -1; // -1 = fond d'origine de l'arène, -2 = au hasard

const MODE_ON = {
    ai: 'border-sky-400 bg-sky-950/70',
    '2p': 'border-rose-400 bg-rose-950/70',
    online: 'border-emerald-400 bg-emerald-950/70'
};
const MODE_OFF = 'border-slate-700 bg-slate-800/60 hover:border-slate-500';

function heroCard(hero, idx, selected, selClass, badgeColor, locked, onPick) {
    const card = document.createElement('button');
    card.className = `p-2.5 rounded-xl border-2 text-left transition ${
        selected ? selClass : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
    } ${locked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`;
    card.innerHTML = `
        <div class="flex items-center justify-between mb-1">
            <span class="text-lg">${hero.icon}</span>
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 ${badgeColor}">${hero.role}</span>
        </div>
        <div class="font-bold text-xs text-white leading-tight">${hero.name}</div>
        <div class="text-[11px] text-slate-400 mt-1 leading-snug">${hero.desc}</div>
    `;
    card.prepend(heroPortrait(idx, 0));
    card.onclick = () => {
        if (locked) return;
        audio.coin();
        onPick(idx);
    };
    return card;
}

function renderSkinRow(id, heroIdx, current, locked, onPick) {
    const row = document.getElementById(id);
    row.innerHTML = '<span class="text-[11px] text-slate-400 mr-1">Coloris :</span>';
    SKINS.forEach((sk, i) => {
        const look = heroLook(HEROES[heroIdx], i);
        const b = document.createElement('button');
        b.title = sk.name;
        b.setAttribute('aria-label', 'Coloris ' + sk.name);
        b.className = `w-7 h-7 rounded-full border-2 ${i === current ? 'border-white scale-110' : 'border-slate-700'} ${locked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`;
        b.style.background = `linear-gradient(135deg, ${look.primary} 55%, ${look.secondary} 55%)`;
        b.onclick = () => {
            if (locked) return;
            audio.coin();
            onPick(i);
        };
        row.appendChild(b);
    });
}

function renderThemeRow(locked) {
    const row = document.getElementById('theme-list');
    row.innerHTML = '';
    const chips = [[-1, "D'origine"], ...LEVELS.map((l, i) => [i, l.name.replace(/^\d+\.\s*/, '')]), [-2, '🎲 Au hasard']];
    chips.forEach(([idx, label]) => {
        const b = document.createElement('button');
        const on = idx === selectedThemeIndex;
        b.className = `px-3 py-1.5 rounded-lg text-xs font-semibold border ${
            on ? 'border-amber-400 bg-amber-950/40 text-amber-200' : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500'
        } ${locked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`;
        b.textContent = label;
        if (idx >= 0) b.prepend(arenaPicture(idx, -1, 'vignette-mini'));
        b.onclick = () => {
            if (locked) return;
            selectedThemeIndex = idx;
            audio.bump();
            renderSetupUI();
        };
        row.appendChild(b);
    });
}

function renderSetupUI() {
    const online = selectedMode === 'online';
    const host = onlineRole === 'host';
    const guest = onlineRole === 'guest';

    // Boutons de mode
    [['mode-ai', 'ai'], ['mode-2p', '2p'], ['mode-online', 'online']].forEach(([id, m]) => {
        document.getElementById(id).className =
            `btn-retro p-3 rounded-xl border-2 text-left flex items-center justify-between ${selectedMode === m ? MODE_ON[m] : MODE_OFF}`;
    });
    if (selectedMode === 'ai') {
        document.getElementById('p2-header-label').textContent = 'RIVAL IA (DROITE)';
        document.getElementById('p2-controls-badge').textContent = 'IA Tactique';
    } else if (selectedMode === '2p') {
        document.getElementById('p2-header-label').textContent = 'JOUEUR 2 (DROITE)';
        document.getElementById('p2-controls-badge').textContent = 'Flèches + Entrée';
    } else {
        document.getElementById('p2-header-label').textContent = 'INVITÉ EN LIGNE (DROITE)';
        document.getElementById('p2-controls-badge').textContent = guest ? 'Vous' : (net.ready() ? 'Connecté' : 'En attente');
    }

    // Panneau du duel en ligne
    document.getElementById('online-panel').classList.toggle('hidden', !online);
    document.getElementById('online-choice').classList.toggle('hidden', !!onlineRole);
    document.getElementById('online-lobby').classList.toggle('hidden', !onlineRole);

    // Héros J1 : verrouillés pour l'invité ; héros J2 : verrouillés pour l'hôte en ligne
    const p1Container = document.getElementById('p1-hero-list');
    p1Container.innerHTML = '';
    HEROES.forEach((hero, idx) => {
        p1Container.appendChild(heroCard(hero, idx, idx === p1HeroIndex, 'card-selected', 'text-sky-300', guest, (i) => {
            p1HeroIndex = i;
            renderSetupUI();
        }));
    });

    const p2Container = document.getElementById('p2-hero-list');
    p2Container.innerHTML = '';
    HEROES.forEach((hero, idx) => {
        p2Container.appendChild(heroCard(hero, idx, idx === p2HeroIndex, 'card-selected-p2', 'text-rose-300', host, (i) => {
            p2HeroIndex = i;
            if (guest) net.send({ t: 'hero', i, k: p2Skin });
            renderSetupUI();
        }));
    });

    renderSkinRow('p1-skin-list', p1HeroIndex, p1Skin, guest, (i) => { p1Skin = i; renderSetupUI(); });
    renderSkinRow('p2-skin-list', p2HeroIndex, p2Skin, host, (i) => {
        p2Skin = i;
        if (guest) net.send({ t: 'hero', i: p2HeroIndex, k: p2Skin });
        renderSetupUI();
    });

    // Arènes (plus une carte « Au hasard »)
    const levelContainer = document.getElementById('level-list');
    levelContainer.innerHTML = '';
    const levelCard = (idx, name, badge, desc) => {
        const isSelected = idx === selectedLevelIndex;
        const card = document.createElement('button');
        card.className = `p-3 rounded-xl border-2 text-left transition ${
            isSelected
                ? 'border-amber-400 bg-amber-950/30 shadow-[0_0_15px_rgba(251,191,36,0.25)]'
                : 'border-slate-800 bg-slate-900/80 hover:border-slate-600'
        } ${guest ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`;
        card.innerHTML = `
            <div class="flex items-center justify-between mb-1">
                <span class="font-bold text-xs sm:text-sm text-white">${name}</span>
                <span class="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-300">${badge}</span>
            </div>
            <p class="text-xs text-slate-400 leading-snug">${desc}</p>
        `;
        if (idx >= 0) card.prepend(arenaPicture(idx, selectedThemeIndex >= 0 ? selectedThemeIndex : -1));
        card.onclick = () => {
            if (guest) return;
            selectedLevelIndex = idx;
            audio.bump();
            renderSetupUI();
        };
        levelContainer.appendChild(card);
    };
    LEVELS.forEach((lvl, idx) => levelCard(idx, lvl.name, lvl.badge, lvl.desc));
    levelCard(-1, '🎲 Au hasard', 'Surprise', 'Une arène tirée au sort à chaque manche.');
    renderThemeRow(guest);

    // Bouton de lancement
    const startBtn = document.getElementById('btn-start-match');
    startBtn.classList.toggle('hidden', guest);
    document.getElementById('guest-wait').classList.toggle('hidden', !guest);
    startBtn.textContent = online ? 'LANCER LE DUEL EN LIGNE !' : 'LANCER LA BATAILLE !';
    startBtn.classList.toggle('opacity-50', online && !net.ready());

    updateTargetLabel();
    renderControlsHelp();
    renderTeamEntry();
    if (host) syncCfg();
}

const QUICK_KEYS = ['gameSpeed', 'playerSpeed', 'jumpPower', 'hearts', 'target', 'aiLevel', 'collision'];
const sliderReg = {};

function buildSlider(d, container, locked) {
    const wrap = document.createElement('label');
    wrap.className = 'block text-xs text-slate-300';
    wrap.innerHTML = `<div class="flex justify-between mb-1"><span>${d.label}</span><span class="font-bold text-amber-300"></span></div>`;
    const valueEl = wrap.querySelector('span.font-bold');
    valueEl.textContent = fmtSetting(d, S[d.key]);
    const input = document.createElement('input');
    const isBool = d.kind === 'bool';
    // A yes/no setting is a checkbox: Enter and A (gamepad) toggle it in the menus
    input.type = isBool ? 'checkbox' : 'range';
    if (isBool) input.checked = Math.round(S[d.key]) >= 1;
    input.min = d.min;
    input.max = d.max;
    input.step = d.step;
    input.value = S[d.key];
    input.disabled = locked;
    input.className = isBool ? 'accent-amber-400 cursor-pointer' : 'w-full accent-amber-400';
    if (isBool) { input.style.width = '20px'; input.style.height = '20px'; }
    const onChange = () => {
        S[d.key] = isBool ? (input.checked ? 1 : 0) : parseFloat(input.value);
        // Les deux listes (rapide et avancée) restent synchronisées sans être reconstruites
        (sliderReg[d.key] || []).forEach((r) => {
            if (r.input !== input) { r.input.value = S[d.key]; r.input.checked = Math.round(S[d.key]) >= 1; }
            r.valueEl.textContent = fmtSetting(d, S[d.key]);
        });
        saveSettings();
        updateTargetLabel();
        markPresets();
        syncCfg();
    };
    input.oninput = onChange;
    if (isBool) input.onchange = onChange;
    (sliderReg[d.key] = sliderReg[d.key] || []).push({ input, valueEl });
    wrap.appendChild(input);
    container.appendChild(wrap);
}

function markPresets() {
    document.querySelectorAll('.preset-btn').forEach((b) => {
        const P = sanitizeSettings(PRESETS[b.dataset.preset]);
        // The collision choice is a personal option: no preset sets it
        const same = SETTING_DEFS.every((d) => d.key === 'collision' || Math.abs(P[d.key] - S[d.key]) < 1e-6);
        b.style.boxShadow = same ? '0 0 0 2px #fbbf24' : '';
    });
}

function renderSettingsUI() {
    const locked = onlineRole === 'guest';
    Object.keys(sliderReg).forEach((k) => delete sliderReg[k]);
    const quick = document.getElementById('quick-settings');
    const list = document.getElementById('settings-list');
    quick.innerHTML = '';
    list.innerHTML = '';
    QUICK_KEYS.forEach((k) => buildSlider(SETTING_DEFS.find((d) => d.key === k), quick, locked));
    SETTING_DEFS.forEach((d) => buildSlider(d, list, locked));
    document.querySelectorAll('.preset-btn').forEach((b) => {
        b.disabled = locked;
        b.classList.toggle('opacity-50', locked);
        b.onclick = () => {
            if (onlineRole === 'guest') return;
            S = sanitizeSettings({ ...PRESETS[b.dataset.preset], collision: S.collision });
            saveSettings();
            renderSettingsUI();
            updateTargetLabel();
            syncCfg();
            audio.coin();
        };
    });
    markPresets();
    document.getElementById('settings-note').textContent = locked
        ? "Réglages imposés par l'hôte pour cette partie."
        : 'Réglages mémorisés dans ce navigateur.';
}

document.getElementById('mode-ai').onclick = () => { leaveOnline(); selectedMode = 'ai'; audio.bump(); renderSetupUI(); };
document.getElementById('mode-2p').onclick = () => { leaveOnline(); selectedMode = '2p'; audio.bump(); renderSetupUI(); };
document.getElementById('mode-online').onclick = () => { selectedMode = 'online'; audio.bump(); renderSetupUI(); };
