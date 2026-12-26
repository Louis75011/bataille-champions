/**
 * ============================================================================
 * SYNTHÉTISEUR AUDIO RÉTRO (WEB AUDIO API) - Zéro dépendance externe
 * ============================================================================
 */
const SOUND_KEY = 'bataille-champions-son-v1';

class RetroAudio {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.level = 1; // effects volume from the pause menu, 1 = original loudness
        try { this.muted = localStorage.getItem(SOUND_KEY) === 'coupe'; } catch (e) { /* storage unavailable */ }
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setMuted(muted) {
        this.muted = muted;
        try { localStorage.setItem(SOUND_KEY, muted ? 'coupe' : 'actif'); } catch (e) { /* storage unavailable */ }
    }

    toggleMute() {
        this.setMuted(!this.muted);
        return this.muted;
    }

    playTone(freq, endFreq, duration, type = 'square', volume = 0.12) {
        if (this.muted || this.level <= 0) return;
        try {
            this.init();
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
            if (endFreq !== freq) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), this.ctx.currentTime + duration);
            }
            gain.gain.setValueAtTime(volume * this.level, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        } catch (e) {
            // Ignorer les erreurs audio avant interaction utilisateur
        }
    }

    jump() { this.playTone(220, 560, 0.16, 'square', 0.1); }
    bump() { this.playTone(150, 90, 0.11, 'triangle', 0.18); }
    stun() { this.playTone(320, 640, 0.18, 'square', 0.12); }
    kick() { this.playTone(480, 180, 0.14, 'sawtooth', 0.14); }
    pow() {
        this.playTone(140, 45, 0.45, 'sawtooth', 0.22);
        setTimeout(() => this.playTone(110, 35, 0.4, 'square', 0.18), 80);
    }
    coin() {
        this.playTone(987.77, 987.77, 0.08, 'square', 0.1);
        setTimeout(() => this.playTone(1318.51, 1318.51, 0.22, 'square', 0.1), 75);
    }
    // A coin or a star pops out of a pipe
    pipe() { this.playTone(520, 1180, 0.14, 'triangle', 0.12); }
    // Angelic star picked up: a short rising chime
    star() {
        [1046.5, 1318.5, 1568, 2093].forEach((n, idx) => {
            setTimeout(() => this.playTone(n, n, 0.2, 'sine', 0.1), idx * 70);
        });
    }
    // Frantic hammer: a short, discreet thud at each blow
    hammer() { this.playTone(190, 70, 0.09, 'triangle', 0.1); }
    // Console being hacked / item taken: a small two-tone blip
    blip() {
        this.playTone(760, 760, 0.05, 'square', 0.07);
        setTimeout(() => this.playTone(1010, 1010, 0.07, 'square', 0.07), 55);
    }
    hurt() {
        this.playTone(300, 110, 0.25, 'sawtooth', 0.16);
        setTimeout(() => this.playTone(220, 80, 0.25, 'square', 0.14), 120);
    }
    win() {
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((n, idx) => {
            setTimeout(() => this.playTone(n, n, 0.18, 'square', 0.12), idx * 110);
        });
    }
}

const audio = new RetroAudio();
// En duel en ligne, l'hôte transmet ses bruitages à l'invité
['jump', 'bump', 'stun', 'kick', 'pow', 'coin', 'pipe', 'star', 'hammer', 'hurt', 'win'].forEach((name) => {
    const original = audio[name].bind(audio);
    audio[name] = (...args) => {
        original(...args);
        if (onlineRole === 'host' && gameState === 'playing') evQueue.push({ s: name });
    };
});

/**
 * ============================================================================
 * DONNÉES DE CONFIGURATION : HÉROS, ARÈNES ET ENNEMIS
 * ============================================================================
 */
const HEROES = [
    {
        id: 'azur',
        name: "Chevalier d'Azur",
        role: 'Équilibré',
        desc: 'Polyvalent, agile et précis.',
        primary: '#38bdf8',
        secondary: '#1d4ed8',
        visor: '#fde047',
        speed: 4.3,
        jumpForce: -11.8,
        bumpRadius: 46,
        icon: '🛡️'
    },
    {
        id: 'carmin',
        name: 'Éclaireur Carmin',
        role: 'Vitesse & Saut',
        desc: 'Ultra rapide et bondissant.',
        primary: '#fb7185',
        secondary: '#be123c',
        visor: '#a7f3d0',
        speed: 5.3,
        jumpForce: -12.9,
        bumpRadius: 40,
        icon: '⚡'
    },
    {
        id: 'ocre',
        name: "Golem d'Ocre",
        role: 'Onde Large',
        desc: 'Frappe les briques sur une zone élargie.',
        primary: '#fbbf24',
        secondary: '#b45309',
        visor: '#38bdf8',
        speed: 3.7,
        jumpForce: -11.3,
        bumpRadius: 78,
        icon: '🔨'
    },
    {
        id: 'jade',
        name: 'Mage de Jade',
        role: 'Agile',
        desc: 'Vif et souple, frappe moyenne.',
        primary: '#34d399',
        secondary: '#047857',
        visor: '#fef08a',
        speed: 4.7,
        jumpForce: -12.2,
        bumpRadius: 52,
        icon: '🔮'
    },
    {
        id: 'violet',
        name: 'Funambule Violet',
        role: 'Saut géant',
        desc: 'Bondit très haut, frappe précise.',
        primary: '#c084fc',
        secondary: '#6b21a8',
        visor: '#f0abfc',
        speed: 4.0,
        jumpForce: -14.2,
        bumpRadius: 34,
        icon: '🌀'
    },
    {
        id: 'argent',
        name: 'Le Gardien',
        role: 'Solide',
        desc: 'Régulier, frappe large.',
        primary: '#e2e8f0',
        secondary: '#475569',
        visor: '#38bdf8',
        speed: 3.9,
        jumpForce: -11.6,
        bumpRadius: 66,
        icon: '⚔️'
    },
    {
        id: 'archer',
        name: 'Archer Sylvestre',
        role: 'Précis',
        desc: 'Fin tireur : saut sûr, frappe resserrée.',
        primary: '#86efac',
        secondary: '#166534',
        visor: '#fde68a',
        speed: 4.5,
        jumpForce: -12.0,
        bumpRadius: 42,
        icon: '🏹'
    },
    {
        id: 'lancelin',
        name: 'Lancelin des Bois',
        role: 'Lame & écu',
        desc: 'Capuche, épée et bouclier : le héros des vieilles quêtes.',
        primary: '#4ade80',
        secondary: '#14532d',
        visor: '#fde047',
        speed: 4.4,
        jumpForce: -12.1,
        bumpRadius: 56,
        icon: '🗡️'
    },
    {
        id: 'sentinelle',
        name: 'Sentinelle des Astres',
        role: 'Armure',
        desc: 'Scaphandre d’un autre siècle : lourd mais frappe large.',
        primary: '#fb923c',
        secondary: '#9a3412',
        visor: '#4ade80',
        speed: 4.0,
        jumpForce: -11.8,
        bumpRadius: 62,
        icon: '🚀'
    },
    {
        id: 'tancrede',
        name: 'Frère Tancrède',
        role: 'Poings',
        desc: 'Moine lutteur au bandeau rouge, vif et précis.',
        primary: '#f1f5f9',
        secondary: '#b91c1c',
        visor: '#fde68a',
        speed: 4.9,
        jumpForce: -12.0,
        bumpRadius: 40,
        icon: '🥋'
    },
    {
        id: 'veloce',
        name: 'Messire Véloce',
        role: 'Course',
        desc: 'Coursier à houppe : personne ne file plus vite.',
        primary: '#3b82f6',
        secondary: '#1e3a8a',
        visor: '#fecaca',
        speed: 5.8,
        jumpForce: -11.7,
        bumpRadius: 36,
        icon: '💨'
    },
    {
        id: 'gaspard',
        name: 'Maître Gaspard',
        role: 'Artisan',
        desc: 'Béret, moustache et salopette : saute comme au bon vieux temps.',
        primary: '#ef4444',
        secondary: '#1e40af',
        visor: '#fde68a',
        speed: 4.4,
        jumpForce: -12.6,
        bumpRadius: 48,
        icon: '🔧'
    }
];

// Coloris : n'importe quel héros peut porter n'importe quel coloris (le premier garde ses couleurs d'origine)
const SKINS = [
    { id: 'origine', name: 'Origine', c: null },
    { id: 'or', name: 'Or', c: { primary: '#fbbf24', secondary: '#92400e', visor: '#fef3c7' } },
    { id: 'argent', name: 'Argent', c: { primary: '#e2e8f0', secondary: '#475569', visor: '#38bdf8' } },
    { id: 'rubis', name: 'Rubis', c: { primary: '#f43f5e', secondary: '#9f1239', visor: '#fecdd3' } },
    { id: 'emeraude', name: 'Émeraude', c: { primary: '#34d399', secondary: '#065f46', visor: '#d1fae5' } },
    { id: 'saphir', name: 'Saphir', c: { primary: '#60a5fa', secondary: '#1e3a8a', visor: '#dbeafe' } },
    { id: 'amethyste', name: 'Améthyste', c: { primary: '#c084fc', secondary: '#581c87', visor: '#f5d0fe' } },
    { id: 'onyx', name: 'Onyx', c: { primary: '#475569', secondary: '#0f172a', visor: '#f472b6' } }
];
function heroLook(hero, skinIdx) {
    const sk = SKINS[skinIdx | 0];
    return sk && sk.c ? { ...hero, ...sk.c } : hero;
}

const LEVELS = [
    {
        id: 'egouts',
        name: '1. Égouts Classiques',
        badge: 'Standard',
        desc: 'Adhérence parfaite, quatre étages reliés d\'un saut.',
        bgTop: '#090d16',
        bgBottom: '#111827',
        brickColor: '#2563eb',
        brickHighlight: '#60a5fa',
        brickShadow: '#1e3a8a',
        pipeColor: '#16a34a',
        pipeHighlight: '#4ade80',
        friction: 0.82,
        accel: 0.95,
        spawnInterval: 290,
        maxEnemies: 5,
        powY: 466,
        platforms: [
            // Quatre étages à 100 px d'écart : chacun s'atteint d'un saut depuis celui du dessous
            { x: 350, y: 188, w: 260, h: 24 },
            { x: 0, y: 284, w: 300, h: 24 },
            { x: 660, y: 284, w: 300, h: 24 },
            { x: 330, y: 384, w: 300, h: 24 },
            { x: 0, y: 484, w: 290, h: 24 },
            { x: 670, y: 484, w: 290, h: 24 }
        ]
    },
    {
        id: 'glace',
        name: '2. Bastion Glacé',
        badge: 'Glissant',
        desc: 'Surface gelée avec forte inertie : maîtrisez vos glissades !',
        bgTop: '#082f49',
        bgBottom: '#0f172a',
        brickColor: '#06b6d4',
        brickHighlight: '#a5f3fc',
        brickShadow: '#155e75',
        pipeColor: '#0284c7',
        pipeHighlight: '#7dd3fc',
        friction: 0.955,
        accel: 0.42,
        spawnInterval: 260,
        maxEnemies: 6,
        platforms: [
            { x: 0, y: 170, w: 380, h: 24 },
            { x: 580, y: 170, w: 380, h: 24 },
            { x: 210, y: 320, w: 540, h: 24 },
            { x: 0, y: 470, w: 370, h: 24 },
            { x: 590, y: 470, w: 370, h: 24 },
            // Marches : jamais plus de 118 px entre deux etages (voir outils/verifier_acces.js)
            { x: 0, y: 395, w: 150, h: 24 },
            { x: 810, y: 395, w: 150, h: 24 },
            { x: 405, y: 245, w: 150, h: 24 }
        ]
    },
    {
        id: 'forge',
        name: '3. Forge Souterraine',
        badge: 'Intense',
        desc: 'Plateformes étroites, vagues rapides et rythme effréné.',
        bgTop: '#2a0a0a',
        bgBottom: '#140c0c',
        brickColor: '#ea580c',
        brickHighlight: '#fdba74',
        brickShadow: '#7c2d12',
        pipeColor: '#b91c1c',
        pipeHighlight: '#f87171',
        friction: 0.84,
        accel: 1.0,
        spawnInterval: 210,
        maxEnemies: 7,
        platforms: [
            { x: 0, y: 180, w: 310, h: 24 },
            { x: 650, y: 180, w: 310, h: 24 },
            { x: 310, y: 295, w: 340, h: 24 },
            { x: 0, y: 370, w: 190, h: 24 },
            { x: 770, y: 370, w: 190, h: 24 },
            { x: 140, y: 485, w: 230, h: 24 },
            { x: 590, y: 485, w: 230, h: 24 }
        ]
    },
    {
        id: 'orbite',
        name: '4. Station Orbitale',
        badge: 'Apesanteur',
        desc: 'Gravité réduite : les sauts flottent, les monstres rebondissent haut.',
        bgTop: '#1e1b4b',
        bgBottom: '#020617',
        brickColor: '#c026d3',
        brickHighlight: '#f0abfc',
        brickShadow: '#701a75',
        pipeColor: '#4f46e5',
        pipeHighlight: '#a5b4fc',
        friction: 0.9,
        accel: 0.8,
        gravity: 0.78,
        spawnInterval: 270,
        maxEnemies: 6,
        platforms: [
            { x: 0, y: 170, w: 300, h: 24 },
            { x: 660, y: 170, w: 300, h: 24 },
            { x: 290, y: 300, w: 380, h: 24 },
            { x: 0, y: 330, w: 120, h: 24 },
            { x: 840, y: 330, w: 120, h: 24 },
            { x: 120, y: 455, w: 220, h: 24 },
            { x: 620, y: 455, w: 220, h: 24 },
            // Petites marches vers l etage du milieu (le Golem ne franchit pas le fosse de 170 px)
            { x: 165, y: 330, w: 90, h: 24 },
            { x: 705, y: 330, w: 90, h: 24 }
        ]
    },
    {
        id: 'canopee',
        name: '5. Canopée Sauvage',
        badge: 'Vertical',
        desc: 'Plateformes en escalier, sol accrochant, ascension rapide.',
        bgTop: '#052e16',
        bgBottom: '#0a0f0a',
        brickColor: '#65a30d',
        brickHighlight: '#bef264',
        brickShadow: '#365314',
        pipeColor: '#92400e',
        pipeHighlight: '#fbbf24',
        friction: 0.78,
        accel: 1.05,
        spawnInterval: 250,
        maxEnemies: 6,
        platforms: [
            { x: 0, y: 175, w: 260, h: 24 },
            { x: 700, y: 175, w: 260, h: 24 },
            { x: 380, y: 215, w: 200, h: 24 },
            { x: 200, y: 290, w: 200, h: 24 },
            { x: 560, y: 290, w: 200, h: 24 },
            { x: 0, y: 400, w: 170, h: 24 },
            { x: 790, y: 400, w: 170, h: 24 },
            { x: 170, y: 490, w: 180, h: 24 },
            { x: 610, y: 490, w: 180, h: 24 }
        ]
    },
    {
        id: 'sables',
        name: '6. Citadelle des Sables',
        badge: 'Compact',
        desc: 'Étages serrés, monstres nombreux : on ne chôme pas.',
        bgTop: '#422006',
        bgBottom: '#0c0a04',
        brickColor: '#ca8a04',
        brickHighlight: '#fde68a',
        brickShadow: '#713f12',
        pipeColor: '#0f766e',
        pipeHighlight: '#5eead4',
        friction: 0.84,
        accel: 1.0,
        spawnInterval: 200,
        maxEnemies: 7,
        platforms: [
            { x: 0, y: 185, w: 200, h: 24 },
            { x: 760, y: 185, w: 200, h: 24 },
            { x: 280, y: 185, w: 400, h: 24 },
            { x: 120, y: 300, w: 260, h: 24 },
            { x: 580, y: 300, w: 260, h: 24 },
            { x: 0, y: 410, w: 120, h: 24 },
            { x: 840, y: 410, w: 120, h: 24 },
            { x: 200, y: 480, w: 160, h: 24 },
            { x: 600, y: 480, w: 160, h: 24 }
        ]
    },
    {
        id: 'aqueduc',
        name: '7. Aqueduc des Césars',
        badge: 'Arches',
        desc: 'Trois piliers au ras du sol, deux galeries et le canal en haut.',
        bgTop: '#1e3a5f',
        bgBottom: '#2b1d14',
        brickColor: '#b08968',
        brickHighlight: '#e6ccb2',
        brickShadow: '#6f4e37',
        pipeColor: '#1d4e89',
        pipeHighlight: '#90caf9',
        friction: 0.82,
        accel: 0.95,
        spawnInterval: 250,
        maxEnemies: 6,
        powY: 466,
        platforms: [
            { x: 0, y: 484, w: 220, h: 24 },
            { x: 370, y: 484, w: 220, h: 24 },
            { x: 740, y: 484, w: 220, h: 24 },
            { x: 150, y: 384, w: 180, h: 24 },
            { x: 630, y: 384, w: 180, h: 24 },
            { x: 330, y: 286, w: 300, h: 24 },
            { x: 0, y: 190, w: 240, h: 24 },
            { x: 720, y: 190, w: 240, h: 24 }
        ]
    },
    {
        id: 'cloitre',
        name: '8. Cloître de Nuit',
        badge: 'Feutré',
        desc: 'Sous la lune de l’abbaye : des paliers courts et réguliers.',
        bgTop: '#0b1033',
        bgBottom: '#161225',
        brickColor: '#64748b',
        brickHighlight: '#cbd5e1',
        brickShadow: '#334155',
        pipeColor: '#4c1d95',
        pipeHighlight: '#a78bfa',
        friction: 0.8,
        accel: 1.0,
        spawnInterval: 250,
        maxEnemies: 6,
        powY: 466,
        platforms: [
            { x: 120, y: 486, w: 240, h: 24 },
            { x: 600, y: 486, w: 240, h: 24 },
            { x: 0, y: 388, w: 150, h: 24 },
            { x: 400, y: 388, w: 160, h: 24 },
            { x: 810, y: 388, w: 150, h: 24 },
            { x: 180, y: 290, w: 200, h: 24 },
            { x: 580, y: 290, w: 200, h: 24 },
            { x: 400, y: 195, w: 160, h: 24 }
        ]
    },
    {
        id: 'rempart',
        name: '9. Remparts du Port',
        badge: 'Embruns',
        desc: 'Créneaux face à la mer, pavés mouillés un peu glissants.',
        bgTop: '#0c4a6e',
        bgBottom: '#082032',
        brickColor: '#94a3b8',
        brickHighlight: '#e2e8f0',
        brickShadow: '#475569',
        pipeColor: '#7c2d12',
        pipeHighlight: '#fdba74',
        friction: 0.9,
        accel: 0.7,
        spawnInterval: 250,
        maxEnemies: 6,
        powY: 466,
        platforms: [
            { x: 0, y: 482, w: 300, h: 24 },
            { x: 660, y: 482, w: 300, h: 24 },
            { x: 340, y: 382, w: 280, h: 24 },
            { x: 80, y: 284, w: 220, h: 24 },
            { x: 660, y: 284, w: 220, h: 24 },
            { x: 370, y: 186, w: 220, h: 24 }
        ]
    }
];

// Ambiance du décor (particules du rendu flamboyant), portée par le fond choisi
const AMBIENTS = { egouts: 'dust', glace: 'snow', forge: 'ember', orbite: 'stars', canopee: 'leaves', sables: 'sand', aqueduc: 'dust', cloitre: 'stars', rempart: 'snow' };
LEVELS.forEach((l) => { l.ambient = AMBIENTS[l.id] || 'dust'; l.backdrop = l.id; });

// Le fond (couleurs des briques, des tuyaux, du décor) se choisit indépendamment de la disposition
const THEME_KEYS = ['bgTop', 'bgBottom', 'brickColor', 'brickHighlight', 'brickShadow', 'pipeColor', 'pipeHighlight', 'ambient', 'backdrop'];
function buildLevel(idx, themeIdx) {
    const base = LEVELS[idx];
    if (themeIdx < 0 || !LEVELS[themeIdx] || themeIdx === idx) return base;
    const out = { ...base };
    THEME_KEYS.forEach((k) => { out[k] = LEVELS[themeIdx][k]; });
    return out;
}
