/**
 * ============================================================================
 * AFFICHAGE, PLEIN ÉCRAN ET MANETTES
 * ============================================================================
 */
// Manettes : la première pour le joueur 1, la seconde pour le joueur 2 (duel local)
let padNow = [null, null];
function listPads() {
    return navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
}
function readPad(i) {
    const g = listPads()[i];
    if (!g) return null;
    const ax = g.axes && g.axes.length ? g.axes[0] : 0;
    const down = (n) => !!(g.buttons[n] && g.buttons[n].pressed);
    return {
        l: ax < -0.4 || down(14),
        r: ax > 0.4 || down(15),
        j: down(0) || down(1) || down(2) || down(3) || down(12),
        start: down(9)
    };
}
function pollPads() {
    padNow = [readPad(0), readPad(1)];
}
function updatePadInfo() {
    const n = listPads().length;
    const el = document.getElementById('pad-info');
    if (el) {
        el.textContent = n === 0 ? '' : (n === 1
            ? '🎮 1 manette détectée : joueur 1. A lance la partie, Start ouvre la pause.'
            : `🎮 ${n} manettes détectées : une par joueur en duel local. A lance la partie, Start ouvre la pause.`);
    }
    if (support.pads !== n) {
        support.pads = n;
        renderControlsHelp();
    }
    document.body.classList.toggle('has-pad', n > 0 && !support.touchPref);
}
window.addEventListener('gamepadconnected', updatePadInfo);
window.addEventListener('gamepaddisconnected', updatePadInfo);

// Supports pris en charge : clavier, manette, tactile
const mq = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
const support = { kb: mq('(any-pointer: fine)') || mq('(any-hover: hover)'), touch: mq('(any-pointer: coarse)'), pads: 0, touchPref: false };
let introActive = false;
let introTimer = 0;

window.addEventListener('keydown', () => {
    if (!support.kb) { support.kb = true; renderControlsHelp(); }
});
window.addEventListener('touchstart', () => {
    const changed = !support.touchPref || !support.touch;
    support.touchPref = true;
    support.touch = true;
    if (changed) { document.body.classList.remove('has-pad'); renderControlsHelp(); }
}, { passive: true, capture: true });

// Aide aux commandes : n'affiche que ce qui concerne l'appareil
function renderControlsHelp() {
    document.body.classList.toggle('no-kb', !support.kb);
    const padHelp = document.getElementById('pad-help');
    if (padHelp) {
        padHelp.classList.toggle('hidden', support.pads === 0);
        padHelp.textContent = support.pads >= 2
            ? '🎮 Manettes : croix ou stick pour bouger, A / B / X / Y pour sauter (manette 1 = J1, manette 2 = J2).'
            : '🎮 Manette : croix ou stick pour bouger, A / B / X / Y pour sauter.';
    }
    const el = document.getElementById('controls-list');
    if (!el) return;
    const k = (s) => `<kbd class="px-1.5 py-0.5 bg-slate-800 rounded border border-slate-700">${s}</kbd>`;
    const card = (title, badge, lines) => `
        <div class="bg-slate-900/80 border ${badge ? 'border-emerald-700/70' : 'border-slate-700'} rounded-lg p-3">
            <div class="flex items-center justify-between mb-1.5">
                <span class="font-bold text-slate-100">${title}</span>
                ${badge ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-900/60 text-emerald-300">${badge}</span>` : ''}
            </div>
            <ul class="space-y-1 text-slate-300 leading-snug">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>
        </div>`;
    const cards = [];
    if (support.kb) {
        const lines = [`<b class="text-sky-400">Joueur 1</b> : ${k('Q')} ${k('D')} déplacer, ${k('Z')} ${k('W')} ${k('Espace')} sauter` + (selectedMode === 'online' ? ` (ou ${k('←')} ${k('→')} ${k('↑')})` : '')];
        if (selectedMode === '2p') lines.push(`<b class="text-rose-400">Joueur 2</b> : ${k('←')} ${k('→')} déplacer, ${k('↑')} ou ${k('Entrée')} sauter`);
        lines.push(`Raccourcis : ${k('F')} plein écran, ${k('V')} vue, ${k('G')} rendu`);
        lines.push(`Menus : ${k('←')} ${k('↑')} ${k('→')} ${k('↓')} pour naviguer, ${k('Entrée')} pour valider`);
        lines.push(`Pause et réglages : ${k('Échap')}`);
        cards.push(card('⌨️ Clavier', 'Prêt', lines));
    }
    const n = support.pads;
    cards.push(card('🎮 Manette', n ? (n >= 2 ? '2 détectées' : '1 détectée') : '', [
        n ? (n >= 2 ? 'Manette 1 = joueur 1, manette 2 = joueur 2.' : 'Manette 1 = joueur 1.') : 'Aucune détectée : appuyez sur un bouton pour la réveiller.',
        'Stick gauche ou croix : déplacer. A, B, X, Y ou croix haut : sauter.',
        'Start : pause et réglages. Dans les menus : croix pour naviguer, A pour valider (lancer, rejouer).',
        `Steam Deck : fonctionne avec le modèle de commandes « Manette » de Steam, ou « Clavier WASD ».`
    ]));
    if (support.touch) {
        cards.push(card('👆 Tactile', 'Prêt', [
            'Boutons ◀ ▶ et SAUT affichés à l\'écran (joueur 1).',
            'Un seul écran tactile : duel contre l\'IA ou en ligne ; à deux sur place, ajoutez une manette ou un clavier.',
            'Plein écran sur iPhone : « Sur l\'écran d\'accueil ».'
        ]));
    }
    el.innerHTML = cards.join('');
}

// Navigation dans les menus au clavier et à la manette (croix : déplacer, A ou Entrée : valider)
function visibleFocusables() {
    const over = document.getElementById('victory-overlay');
    const setup = document.getElementById('setup-screen');
    const roots = [];
    if (!over.classList.contains('hidden')) roots.push(over);
    else if (subScreen()) roots.push(subScreen());
    else if (!setup.classList.contains('hidden')) roots.push(setup);
    if (!roots.length) return [];
    roots.push(document.querySelector('header'));
    const out = [];
    roots.forEach((r) => r.querySelectorAll('button:not([disabled]), input:not([disabled]), summary').forEach((el) => {
        if (el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') out.push(el);
    }));
    return out;
}
function markNav(el) {
    document.querySelectorAll('.nav-focus').forEach((n) => n.classList.remove('nav-focus'));
    el.classList.add('nav-focus');
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center' });
}
document.addEventListener('focusout', (e) => { if (e.target.classList) e.target.classList.remove('nav-focus'); });
function menuNav(dx, dy) {
    const items = visibleFocusables();
    if (!items.length) return;
    const cur = document.activeElement;
    if (!items.includes(cur)) {
        markNav(items.find((el) => el.getBoundingClientRect().top >= 0) || items[0]);
        return;
    }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2;
    const ay = a.top + a.height / 2;
    let best = null;
    let bestScore = Infinity;
    items.forEach((el) => {
        if (el === cur) return;
        const b = el.getBoundingClientRect();
        const ddx = b.left + b.width / 2 - ax;
        const ddy = b.top + b.height / 2 - ay;
        if (dx > 0 && ddx <= 4) return;
        if (dx < 0 && ddx >= -4) return;
        if (dy > 0 && ddy <= 4) return;
        if (dy < 0 && ddy >= -4) return;
        const main = dx ? Math.abs(ddx) : Math.abs(ddy);
        const cross = dx ? Math.abs(ddy) : Math.abs(ddx);
        const score = main + cross * 2.5;
        if (score < bestScore) { bestScore = score; best = el; }
    });
    if (best) markNav(best);
}
function launchOrRematch() {
    const setupVisible = !document.getElementById('setup-screen').classList.contains('hidden');
    const screen = subScreen();
    const id = screen ? { 'teams-screen': 'btn-teams-start', 'cup-screen': 'btn-cup-go', 'adv-screen': 'btn-adv-go' }[screen.id] : (setupVisible ? 'btn-start-match' : (gameState === 'gameover' ? 'btn-rematch' : 'none'));
    let btn = document.getElementById(id);
    // In a tournament or an adventure, Enter goes on when there is a next step
    const next = document.getElementById('btn-next-arena');
    if (id === 'btn-rematch' && (cupMatch || quest) && !next.classList.contains('hidden')) btn = next;
    if (btn && !btn.classList.contains('hidden')) btn.click();
}
// At the end of a round, jump keys (Enter, arrows, pad A) must not restart at once:
// they are ignored for a moment, and mashing them keeps the lock on
let launchLockUntil = 0;
function lockVictoryInput() {
    launchLockUntil = performance.now() + 1200;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}
function victoryLocked() {
    const now = performance.now();
    if (gameState !== 'gameover' || now >= launchLockUntil) return false;
    launchLockUntil = Math.max(launchLockUntil, now + 600);
    return true;
}
const LOCKED_KEYS = ['Enter', 'NumpadEnter', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
window.addEventListener('keydown', (e) => {
    if (introActive || gameState === 'playing') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (LOCKED_KEYS.includes(e.code) && victoryLocked()) {
        e.preventDefault();
        return;
    }
    const a = document.activeElement;
    if (e.code === 'Enter' && !e.repeat && a && a.type === 'checkbox') {
        e.preventDefault();
        a.click();
        return;
    }
    if (e.code === 'Enter' && !e.repeat && (!a || a === document.body)) {
        e.preventDefault();
        launchOrRematch();
        return;
    }
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const v = dirs[e.code];
    if (!v) return;
    // Dans un curseur ou un champ de texte, gauche et droite gardent leur rôle d'origine
    if (a && a.tagName === 'INPUT' && (a.type === 'range' || a.type === 'text') && v[1] === 0) return;
    e.preventDefault();
    menuNav(v[0], v[1]);
});
function padStep(v) {
    const a = document.activeElement;
    if (a && a.tagName === 'INPUT' && a.type === 'range' && v[1] === 0 && !a.disabled) {
        const step = Number(a.step) || 1;
        a.value = Math.min(Number(a.max), Math.max(Number(a.min), Number(a.value) + v[0] * step));
        a.dispatchEvent(new Event('input', { bubbles: true }));
        return;
    }
    menuNav(v[0], v[1]);
}

// Interrogation des manettes pour l'intro et les menus (la partie lit les siennes à chaque pas)
const padPrev = { up: false, down: false, left: false, right: false, a: false, b: false, start: false, any: false };
const padHold = { up: null, down: null, left: null, right: null };
const PAD_DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
setInterval(() => {
    updatePadInfo();
    const st = { up: false, down: false, left: false, right: false, a: false, b: false, start: false, any: false };
    listPads().forEach((g) => {
        const bp = (n) => !!(g.buttons[n] && g.buttons[n].pressed);
        const ax = g.axes && g.axes.length > 0 ? g.axes[0] : 0;
        const ay = g.axes && g.axes.length > 1 ? g.axes[1] : 0;
        if (bp(14) || ax < -0.6) st.left = true;
        if (bp(15) || ax > 0.6) st.right = true;
        if (bp(12) || ay < -0.6) st.up = true;
        if (bp(13) || ay > 0.6) st.down = true;
        if (bp(0)) st.a = true;
        if (bp(1)) st.b = true;
        if (bp(9)) st.start = true;
        for (let i = 0; i < g.buttons.length; i++) if (g.buttons[i] && g.buttons[i].pressed) st.any = true;
    });
    const now = performance.now();
    if (Salle.isOpen()) {
        // The common menu owns the gamepad
        Object.keys(padHold).forEach((d) => { padHold[d] = null; });
    } else if (introActive) {
        if (st.any && !padPrev.any) endIntro();
    } else if (typeof trailer !== 'undefined' && trailer) {
        // A: next scene, B or Start: close
        if (st.a && !padPrev.a) trailerNext();
        else if ((st.b && !padPrev.b) || (st.start && !padPrev.start)) closeTrailer();
    } else if (gameState !== 'playing') {
        const pressedA = st.a && !padPrev.a;
        const pressedDir = Object.keys(PAD_DIRS).some((d) => st[d] && !padPrev[d]);
        if ((pressedA || pressedDir) && victoryLocked()) {
            Object.assign(padPrev, st);
            return;
        }
        Object.keys(PAD_DIRS).forEach((d) => {
            if (!st[d]) { padHold[d] = null; return; }
            const h = padHold[d];
            if (!h) { padHold[d] = { t0: now, last: now }; padStep(PAD_DIRS[d]); }
            else if (now - h.t0 > 380 && now - h.last > 110) { h.last = now; padStep(PAD_DIRS[d]); }
        });
        if (st.b && !padPrev.b && teamSetupOpen()) closeTeamSetup();
        else if (st.b && !padPrev.b && subScreen()) document.getElementById(subScreen().id === 'cup-screen' ? 'btn-cup-back' : 'btn-adv-back').click();
        else if (pressedA) {
            const a = document.activeElement;
            if (!a || a === document.body) launchOrRematch();
            else if ((a.tagName !== 'INPUT' || a.type === 'checkbox') && visibleFocusables().includes(a)) a.click();
        }
    }
    Object.assign(padPrev, st);
}, 70);

// Intro : deux signatures puis le menu (passer : touche, clic, toucher ou bouton de manette)
let introEndedAt = -1000;
function endIntro() {
    if (!introActive) return;
    introActive = false;
    introEndedAt = performance.now();
    clearTimeout(introTimer);
    const el = document.getElementById('intro');
    if (!el) return;
    el.classList.add('out');
    setTimeout(() => el.remove(), 700);
}
function startIntro() {
    const el = document.getElementById('intro');
    if (!el) return;
    const params = new URLSearchParams(location.search);
    if (!DISP.intro || params.get('intro') === '0' || params.get('join')) { el.remove(); return; }
    introActive = true;
    el.classList.add('run');
    introTimer = setTimeout(endIntro, mq('(prefers-reduced-motion: reduce)') ? 2800 : 4700);
    const skip = () => setTimeout(endIntro, 0);
    el.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', skip, { once: true });
}

// Plein écran
function canFullscreen() {
    return !!(document.fullscreenEnabled && document.documentElement.requestFullscreen);
}
function toggleFullscreen() {
    if (!canFullscreen()) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => { /* refusé par le navigateur */ });
}
document.addEventListener('fullscreenchange', () => {
    document.body.classList.toggle('fs', !!document.fullscreenElement);
});

// Vue (zoom / caméra)
function renderViewUI() {
    const list = document.getElementById('view-list');
    list.innerHTML = '';
    VIEWS.forEach((v) => {
        const b = document.createElement('button');
        const on = v.id === DISP.view;
        b.className = `px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
            on ? 'border-sky-400 bg-sky-950/60 text-sky-200' : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500'
        }`;
        b.textContent = v.label;
        b.onclick = () => {
            DISP.view = v.id;
            saveDisplay();
            renderViewUI();
            audio.bump();
        };
        list.appendChild(b);
    });
    document.getElementById('btn-view').textContent = '🔍 Vue : ' + currentView().short;
}
function cycleView() {
    const i = VIEWS.findIndex((v) => v.id === DISP.view);
    DISP.view = VIEWS[(i + 1) % VIEWS.length].id;
    saveDisplay();
    renderViewUI();
}

document.getElementById('btn-view').onclick = cycleView;

function renderGfxUI() {
    const list = document.getElementById('gfx-list');
    list.innerHTML = '';
    GFX.forEach((g, i) => {
        const b = document.createElement('button');
        const on = i === DISP.gfx;
        b.className = `px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
            on ? 'border-amber-400 bg-amber-950/40 text-amber-200' : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500'
        }`;
        b.textContent = g.label;
        b.onclick = () => { DISP.gfx = i; saveDisplay(); renderGfxUI(); audio.bump(); };
        list.appendChild(b);
    });
    document.getElementById('gfx-desc').textContent = GFX[DISP.gfx].desc;
    document.getElementById('btn-gfx').textContent = '✨ Rendu : ' + GFX[DISP.gfx].short;
    document.getElementById('intro-toggle').checked = DISP.intro;
}
function cycleGfx() {
    DISP.gfx = (DISP.gfx + 1) % GFX.length;
    saveDisplay();
    renderGfxUI();
}
document.getElementById('btn-gfx').onclick = cycleGfx;
document.getElementById('intro-toggle').onchange = (e) => { DISP.intro = !!e.target.checked; saveDisplay(); };
document.getElementById('btn-fullscreen').onclick = toggleFullscreen;
if (canFullscreen()) document.getElementById('btn-fullscreen').classList.remove('hidden');
// Évite qu'une pression sur Espace réactive le dernier bouton cliqué
['btn-mute', 'btn-view', 'btn-gfx', 'btn-fullscreen', 'btn-menu-return'].forEach((id) => {
    document.getElementById(id).addEventListener('click', (e) => e.currentTarget.blur());
});
window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (introActive) return;
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (e.code === 'KeyF') toggleFullscreen();
    else if (e.code === 'KeyV') cycleView();
    else if (e.code === 'KeyG') cycleGfx();
});

/**
 * ============================================================================
 * DUEL EN LIGNE (WebRTC via PeerJS) - l'hôte simule, l'invité envoie ses touches
 * et affiche l'état reçu. Le courtier public de PeerJS ne sert qu'à la mise en relation.
 * ============================================================================
 */
const PEER_PREFIX = 'bataille-champions-';
const PEER_SRC = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
const net = {
    peer: null,
    conn: null,
    code: '',
    ready() { return !!(this.conn && this.conn.open); },
    send(obj) { try { if (this.ready()) this.conn.send(obj); } catch (e) { /* lien coupé */ } }
};
let savedLocalS = null;
let lastSentInput = '';
let inputBeat = 0;

function setOnlineStatus(msg) {
    const el = document.getElementById('online-status');
    if (el) el.textContent = msg;
}
function showCode(code) {
    document.getElementById('online-code').textContent = code;
}
function loadPeerJS() {
    return new Promise((resolve, reject) => {
        if (window.Peer) return resolve();
        const tag = document.createElement('script');
        tag.src = PEER_SRC;
        tag.onload = () => resolve();
        tag.onerror = () => reject(new Error('PeerJS indisponible'));
        document.head.appendChild(tag);
    });
}
function makeCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 5; i++) c += alphabet[Math.floor(Math.random() * alphabet.length)];
    return c;
}
const clampHero = (v) => Math.max(0, Math.min(HEROES.length - 1, (Number(v) | 0)));
const clampSkin = (v) => Math.max(0, Math.min(SKINS.length - 1, (Number(v) | 0)));

function leaveOnline() {
    if (net.conn) { try { net.conn.close(); } catch (e) { /* déjà fermé */ } }
    if (net.peer) { try { net.peer.destroy(); } catch (e) { /* déjà détruit */ } }
    net.conn = null;
    net.peer = null;
    net.code = '';
    if (savedLocalS) { S = savedLocalS; savedLocalS = null; }
    if (onlineRole) { onlineRole = null; renderSettingsUI(); }
    evQueue = [];
}

function syncCfg() {
    if (onlineRole !== 'host' || !net.ready()) return;
    net.send({ t: 'cfg', p1: p1HeroIndex, k1: p1Skin, th: selectedThemeIndex, lvl: selectedLevelIndex, S });
}

async function hostOnline() {
    leaveOnline();
    selectedMode = 'online';
    onlineRole = 'host';
    setOnlineStatus('Connexion au service de mise en relation...');
    renderSetupUI();
    renderSettingsUI();
    try { await loadPeerJS(); } catch (e) {
        setOnlineStatus('Service de mise en relation inaccessible (hors ligne ?).');
        onlineRole = null;
        renderSetupUI();
        return;
    }
    const open = (attempt) => {
        const code = makeCode();
        const peer = new window.Peer(PEER_PREFIX + code);
        net.peer = peer;
        peer.on('open', () => {
            net.code = code;
            showCode(code);
            setOnlineStatus("Partie créée. Partagez le code ou le lien : en attente de l'invité...");
            renderSetupUI();
        });
        peer.on('connection', (c) => {
            if (net.ready()) { c.on('open', () => c.close()); return; }
            attachConn(c);
        });
        peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { /* ignoré */ } });
        peer.on('error', (err) => {
            if (err && err.type === 'unavailable-id' && attempt < 5) {
                try { peer.destroy(); } catch (e) { /* ignoré */ }
                open(attempt + 1);
            } else {
                setOnlineStatus('Erreur réseau : ' + ((err && err.type) || err));
            }
        });
    };
    open(0);
}

async function joinOnline(codeRaw) {
    const code = String(codeRaw || '').trim().toUpperCase();
    if (code.length !== 5) { setOnlineStatus('Saisissez le code à 5 caractères.'); return; }
    leaveOnline();
    selectedMode = 'online';
    onlineRole = 'guest';
    savedLocalS = { ...S };
    setOnlineStatus('Connexion à la partie ' + code + '...');
    renderSetupUI();
    renderSettingsUI();
    try { await loadPeerJS(); } catch (e) {
        setOnlineStatus('Service de mise en relation inaccessible (hors ligne ?).');
        leaveOnline();
        renderSetupUI();
        return;
    }
    const peer = new window.Peer();
    net.peer = peer;
    peer.on('open', () => {
        net.code = code;
        showCode(code);
        attachConn(peer.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' }));
        setTimeout(() => {
            if (onlineRole === 'guest' && !net.ready()) {
                setOnlineStatus("Impossible de joindre cette partie : vérifiez le code, ou réessayez (certains réseaux bloquent le lien direct).");
            }
        }, 15000);
    });
    peer.on('error', (err) => {
        setOnlineStatus(err && err.type === 'peer-unavailable'
            ? 'Aucune partie ne correspond à ce code.'
            : 'Erreur réseau : ' + ((err && err.type) || err));
    });
}

function attachConn(c) {
    net.conn = c;
    const onOpen = () => {
        if (onlineRole === 'host') {
            setOnlineStatus('Invité connecté. Vous pouvez lancer le duel.');
            syncCfg();
        } else {
            setOnlineStatus("Connecté à l'hôte. Choisissez votre héros ; l'hôte lance la partie.");
            net.send({ t: 'hero', i: p2HeroIndex, k: p2Skin });
        }
        renderSetupUI();
    };
    c.on('open', onOpen);
    c.on('data', handleNetMessage);
    c.on('close', onConnClosed);
    c.on('error', onConnClosed);
    if (c.open) onOpen();
}

function onConnClosed() {
    if (!net.conn) return;
    net.conn = null;
    if (onlineRole === 'host') {
        setOnlineStatus("L'invité s'est déconnecté. En attente d'un nouvel invité...");
        if (gameState !== 'menu') returnToSetup();
        renderSetupUI();
    } else if (onlineRole === 'guest') {
        if (gameState !== 'menu') returnToSetup();
        leaveOnline();
        setOnlineStatus("Connexion perdue avec l'hôte.");
        renderSetupUI();
    }
}

function handleNetMessage(m) {
    if (!m || typeof m !== 'object') return;
    if (onlineRole === 'host') {
        if (m.t === 'hero') { p2HeroIndex = clampHero(m.i); p2Skin = clampSkin(m.k); renderSetupUI(); }
        else if (m.t === 'i') { remoteInput = { left: !!m.l, right: !!m.r, jump: !!m.j }; }
        else if (m.t === 'lobby') onGuestBackToLobby();
    } else if (onlineRole === 'guest') {
        if (m.t === 'cfg') {
            p1HeroIndex = clampHero(m.p1);
            p1Skin = clampSkin(m.k1);
            selectedThemeIndex = Math.max(-2, Math.min(LEVELS.length - 1, (Number(m.th) | 0)));
            selectedLevelIndex = Math.max(-1, Math.min(LEVELS.length - 1, (Number(m.lvl) | 0)));
            S = sanitizeSettings(m.S);
            renderSetupUI();
            renderSettingsUI();
        } else if (m.t === 'start') startGuestMatch(m);
        else if (m.t === 's') { if (gameState !== 'menu') applySnapshot(m); }
        else if (m.t === 'over') { if (gameState !== 'menu') showGuestVictory(m); }
        else if (m.t === 'pause') hostPaused = !!m.on;
        else if (m.t === 'back') returnToSetup(true);
    }
}

function onGuestBackToLobby() {
    if (gameState === 'playing') {
        returnToSetup(true);
        setOnlineStatus("L'invité est revenu au salon : la manche est interrompue. Vous pouvez relancer le duel.");
    } else if (gameState === 'gameover') {
        document.getElementById('victory-subtitle').textContent += " (L'invité est revenu au salon.)";
    }
}

// ----- Pause en ligne : l'hôte fige la partie des deux côtés, l'invité ne peut pas -----
let hostPaused = false;      // guest side: the host has paused the match
let sentPause = false;       // host side: last pause state sent to the guest

// True when the match must not advance on this device
function matchHalted() {
    if (onlineRole === 'guest') return hostPaused && gameState === 'playing';
    return Salle.isOpen();
}
function showNetBanner(text) {
    let el = document.getElementById('net-banner');
    if (!el) {
        if (!text) return;
        el = document.createElement('div');
        el.id = 'net-banner';
        el.setAttribute('role', 'status');
        document.body.appendChild(el);
    }
    if (el.textContent !== text) el.textContent = text;
    el.style.display = text ? 'block' : 'none';
}
// Called once per frame while a match is on screen
function updateNetPause() {
    const playing = gameState === 'playing';
    if (onlineRole === 'host') {
        const on = playing && Salle.isOpen();
        if (on !== sentPause) {
            net.send({ t: 'pause', on });
            sentPause = on;
        }
    }
    let text = '';
    if (playing && onlineRole === 'guest') {
        if (hostPaused) text = "L'hôte a mis la partie en pause.";
        else if (Salle.isOpen()) text = "Duel en ligne : la partie continue pendant ce menu (seul l'hôte peut la mettre en pause).";
    } else if (playing && onlineRole === 'host' && Salle.isOpen()) {
        text = 'Duel en ligne : la partie est en pause pour les deux joueurs.';
    }
    showNetBanner(text);
}

// ----- Touches maintenues : relâchées à la pause et à la perte de focus -----
function releaseHeldInputs() {
    Object.keys(keys).forEach((k) => { keys[k] = false; });
    if (onlineRole === 'guest') {
        // Sent at once: a hidden tab stops its loop and would leave the host with held keys
        net.send({ t: 'i', l: false, r: false, j: false });
        lastSentInput = '000';
    }
}
window.addEventListener('blur', releaseHeldInputs);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseHeldInputs(); });

// ----- Hôte : envoi de l'état -----
function sendSnapshot() {
    if (!net.ready()) { evQueue = []; return; }
    const dc = net.conn.dataChannel;
    if (dc && dc.bufferedAmount > 200000) return; // lien saturé : on saute ce pas
    const r1 = (v) => Math.round(v * 10) / 10;
    const TY = { carapace: 0, crabe: 1, sphere: 2, tortue: 3 };
    const ST = { walk: 0, stunned: 1, sliding: 2 };
    net.send({
        t: 's',
        p: players.map((p) => [r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), p.facing, p.onGround ? 1 : 0, p.score, p.hearts, p.invulnTimer, r1(p.animFrame), HEROES.indexOf(p.hero), p.starTimer | 0, p.hammerTimer | 0]),
        e: enemies.map((e) => [TY[e.type], r1(e.x), r1(e.y), e.dir, ST[e.state], e.angry ? 1 : 0, r1(e.animTimer), e.vx < 0 ? -1 : 1, e.red ? 1 : 0]),
        c: coins.map((c) => [r1(c.x), r1(c.y), r1(c.bob), c.life | 0]),
        st: stars.map((s) => [r1(s.x), r1(s.y), s.life | 0]),
        hm: hammers.map((s) => [r1(s.x), r1(s.y), s.life | 0]),
        w: [powBlock.charges, powBlock.bumpTimer],
        sh: screenShake,
        ev: evQueue
    });
    evQueue = [];
}

// ----- Invité : réception et affichage -----
function startGuestMatch(m) {
    if (Salle.isOpen()) Salle.close(); // a menu or bubbles left open must not hide the duel
    audio.init();
    S = sanitizeSettings(m.S);
    currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, (Number(m.lv) | 0)));
    currentLevel = buildLevel(currentLevelIndex, Math.max(-1, Math.min(LEVELS.length - 1, (Number(m.th) | 0))));
    p1HeroIndex = clampHero(m.h1);
    p2HeroIndex = clampHero(m.h2);
    TARGET_SCORE = S.target;
    players = [
        createPlayer(1, p1HeroIndex, 220, 1, clampSkin(m.k1)),
        createPlayer(2, p2HeroIndex, W - 252, -1, clampSkin(m.k2))
    ];
    enemies = [];
    coins = [];
    stars = [];
    hammers = [];
    particles = [];
    floatingTexts = [];
    brickBumps = [];
    powBlock = { x: W / 2 - 26, y: currentLevel.powY || 420, w: 52, h: 34, charges: S.pow, bumpTimer: 0 };
    frameCount = 0;
    screenShake = 0;
    lastTs = 0;
    accMs = 0;
    lastSentInput = '';
    hostPaused = false;
    gameState = 'playing';
    teamMatch = null;
    resetRecordRound();

    document.getElementById('teams-screen').classList.add('hidden');
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('victory-overlay').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    document.getElementById('btn-menu-return').classList.remove('hidden');
    document.getElementById('hud-p2-keys').style.display = 'none';
    ['btn-next-arena', 'btn-rematch'].forEach((id) => document.getElementById(id).classList.add('hidden'));
    document.getElementById('btn-back-setup').textContent = 'Retour au salon';

    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    gameLoop();
}

function applySnapshot(m) {
    if (!Array.isArray(m.p) || !players.length) return;
    const TYPES = ['carapace', 'crabe', 'sphere', 'tortue'];
    const STATES = ['walk', 'stunned', 'sliding'];
    m.p.forEach((a, i) => {
        const p = players[i];
        if (!p || !Array.isArray(a)) return;
        p.x = a[0]; p.y = a[1]; p.vx = a[2]; p.vy = a[3]; p.facing = a[4] < 0 ? -1 : 1;
        p.onGround = !!a[5]; p.score = a[6] | 0; p.hearts = a[7] | 0; p.invulnTimer = a[8] | 0; p.animFrame = a[9];
        p.hero = HEROES[clampHero(a[10])];
        p.starTimer = a[11] | 0;
        p.hammerTimer = a[12] | 0;
    });
    enemies = (m.e || []).map((a) => ({
        type: TYPES[a[0]] || 'carapace', x: a[1], y: a[2], w: 34, h: 32, dir: a[3] < 0 ? -1 : 1,
        state: STATES[a[4]] || 'walk', angry: !!a[5], animTimer: a[6], vx: a[7] < 0 ? -1 : 1, red: !!a[8]
    }));
    coins = (m.c || []).map((a) => ({ x: a[0], y: a[1], w: 20, h: 24, bob: a[2], life: a[3] | 0 }));
    stars = (m.st || []).map((a) => ({ x: a[0], y: a[1], w: 28, h: 28, life: a[2] | 0 }));
    hammers = (m.hm || []).map((a) => ({ x: a[0], y: a[1], w: 28, h: 28, life: a[2] | 0 }));
    if (Array.isArray(m.w)) { powBlock.charges = m.w[0] | 0; powBlock.bumpTimer = m.w[1] | 0; }
    if ((m.sh | 0) > screenShake) screenShake = m.sh | 0;
    (m.ev || []).forEach((ev) => {
        if (ev.s && ['jump', 'bump', 'stun', 'kick', 'pow', 'coin', 'pipe', 'star', 'hammer', 'hurt', 'win'].includes(ev.s)) audio[ev.s]();
        else if (ev.p) addParticles(ev.p[0], ev.p[1], String(ev.p[2]), ev.p[3] | 0, Number(ev.p[4]) || 4);
        else if (ev.f) addFloatingText(ev.f[0], ev.f[1], String(ev.f[2]), String(ev.f[3]));
        else if (ev.b) brickBumps.push({ x: ev.b[0], y: ev.b[1], radius: ev.b[2], timer: 14 });
    });
}

function showGuestVictory(m) {
    gameState = 'gameover';
    const titleEl = document.getElementById('victory-title');
    titleEl.textContent = String(m.title || '');
    titleEl.className = `font-arcade text-lg sm:text-2xl mb-2 leading-relaxed ${m.w === 1 ? 'text-sky-400' : 'text-rose-400'}`;
    document.getElementById('victory-subtitle').textContent = String(m.sub || '');
    document.getElementById('victory-overlay').classList.remove('hidden');
    hostPaused = false;
    lockVictoryInput();
    audio.win(); // the host's sound events stop with the match: play it here
}

function sendGuestInput() {
    // Nothing goes to the host while the common menu is open
    const pd = Salle.isOpen() ? null : padNow[0];
    const l = !!(keys['KeyA'] || keys['KeyQ'] || keys['ArrowLeft'] || (pd && pd.l));
    const r = !!(keys['KeyD'] || keys['ArrowRight'] || (pd && pd.r));
    const j = !!(keys['KeyW'] || keys['KeyZ'] || keys['Space'] || keys['ArrowUp'] || keys['Enter'] || (pd && pd.j));
    const sig = `${l ? 1 : 0}${r ? 1 : 0}${j ? 1 : 0}`;
    if (sig !== lastSentInput || ++inputBeat >= 20) {
        net.send({ t: 'i', l, r, j });
        lastSentInput = sig;
        inputBeat = 0;
    }
}

function updateEffectsOnly() {
    coins.forEach((c) => { c.bob += 0.1; });
    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.15; pt.life--;
        if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y -= 0.8; ft.life--;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
    for (let i = brickBumps.length - 1; i >= 0; i--) {
        brickBumps[i].timer--;
        if (brickBumps[i].timer <= 0) brickBumps.splice(i, 1);
    }
    if (powBlock.bumpTimer > 0) powBlock.bumpTimer--;
    if (screenShake > 0) screenShake--;
}

document.getElementById('btn-online-host').onclick = () => hostOnline();
document.getElementById('btn-online-join').onclick = () => joinOnline(document.getElementById('online-code-input').value);
document.getElementById('btn-online-leave').onclick = () => {
    leaveOnline();
    setOnlineStatus('Vous avez quitté le duel en ligne.');
    renderSetupUI();
};
document.getElementById('btn-online-copy').onclick = async () => {
    const link = `${location.origin}${location.pathname}?join=${net.code}`;
    try { await navigator.clipboard.writeText(link); setOnlineStatus('Lien copié : ' + link); }
    catch (e) { setOnlineStatus('Lien à partager : ' + link); }
};

// Initialisation au chargement
window.onload = () => {
    renderSettingsUI();
    renderViewUI();
    renderGfxUI();
    updatePadInfo();
    initTeamUI();
    renderSetupUI();
    const joinCode = new URLSearchParams(location.search).get('join');
    if (joinCode) {
        document.getElementById('online-code-input').value = joinCode.toUpperCase().slice(0, 5);
        joinOnline(joinCode);
    }
};

startIntro();
