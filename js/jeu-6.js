/**
 * ============================================================================
 * MENU COMMUN « SALLE DE JEUX » (js/socle.js) : pause, volume, difficulté, commandes
 * ============================================================================
 */
const SALLE_ID = 'bataille-champions';
const SALLE_STORE = 'salle_reglages_' + SALLE_ID;
const SALLE_SFX_DEFAULT = 0.8; // menu value that keeps the original loudness
const AI_BY_LEVEL = { facile: 1, normal: 2, difficile: 3 };
const LEVEL_BY_AI = ['', 'facile', 'normal', 'difficile'];

// The game settings are the only source of truth for the difficulty (AI level).
// An online guest plays with the host's settings: its own ones are kept aside.
const localSettings = () => savedLocalS || S;
const gameLevel = () => LEVEL_BY_AI[Math.round(localSettings().aiLevel)] || 'normal';

let salleSyncing = false;
let salleSfx = null;

document.getElementById('btn-trailer').onclick = () => { audio.bump(); openTrailer(); };

const salleOptions = {
    id: SALLE_ID,
    music: true, // original themes, in the adventure and against the Champion
    sfx: true,
    difficulty: true,
    onVolume: ({ music, sfx }) => {
        musicLevel = music / 0.8;
        audio.level = sfx / SALLE_SFX_DEFAULT;
        if (salleSfx !== null && sfx !== salleSfx) {
            if (sfx > 0) audio.setMuted(false);
            audio.playTone(660, 880, 0.09, 'square', 0.1); // preview, not sent to the online guest
        }
        salleSfx = sfx;
        renderMuteButton();
    },
    onDifficulty: (level) => {
        if (salleSyncing || !AI_BY_LEVEL[level]) return;
        localSettings().aiLevel = AI_BY_LEVEL[level];
        if (savedLocalS) {
            try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(savedLocalS)); } catch (e) { /* storage unavailable */ }
        } else {
            saveSettings();
            renderSettingsUI();
            syncCfg();
        }
    },
    // Yes/no line of the pause menu, same setting as the title screen (the online guest follows the host)
    toggles: [{
        label: 'Collision entre personnages',
        get: () => Math.round(S.collision) >= 1,
        set: (on) => {
            if (onlineRole === 'guest') return;
            S.collision = on ? 1 : 0;
            saveSettings();
            renderSettingsUI();
            syncCfg();
        }
    }],
    controls: [
        ['Joueur 1 : bouger', 'Q ou A, D', 'Manette 1 : croix ou stick'],
        ['Joueur 1 : sauter', 'Z, W ou Espace', 'A, B, X, Y ou croix haut'],
        ['Joueur 2 : bouger', '← →', 'Manette 2 : croix ou stick'],
        ['Joueur 2 : sauter', '↑ ou Entrée', 'A, B, X, Y ou croix haut'],
        ['En ligne (les deux)', 'Q D Z, Espace ou flèches', 'Manette 1'],
        ['Menus', 'Flèches, Entrée', 'Croix, A (B : retour)'],
        ['Équipes : attaquer', 'Sauter sur la tête', 'ou taper sous la brique'],
        ['Nouveaux modes : attaquer', 'Saut sur la tête : étourdit', 'Second saut : K.O.'],
        ['Zone : marquer', 'Rester seul dedans', '1 point par seconde'],
        ['Drapeau : marquer', 'Rapporter le leur', 'le vôtre à la base'],
        ['Mallette, télécommande', 'Toucher l\'objet pour le porter', 'Étourdir le porteur : il le lâche'],
        ['Marteau frénétique', 'Le toucher : 7 s de coups', 'Il écrase les monstres'],
        ['Aventure : un boss', 'Frapper sous ses pieds', 'puis sauter sur sa tête'],
        ['Pause et réglages', 'Échap', 'Start'],
        ['Plein écran, vue, rendu', 'F, V, G', 'Boutons du haut'],
        ['Difficulté', 'Niveau de l\'IA (1 joueur)', '']
    ],
    onPause: () => {
        releaseHeldInputs();
        // The difficulty may have been changed on the title screen since the last time
        if (Salle.difficulty() !== gameLevel()) initSalle(false);
    },
    onResume: () => releaseHeldInputs(),
    onTitle: () => returnToSetup(),
    canTitle: () => gameState !== 'menu',
    onLeave: () => leaveOnline(),
    leaveWarning: 'La manche en cours (scores, cœurs) n\'est pas sauvegardée et sera perdue ; un duel en ligne sera coupé.\nVos réglages, l\'affichage, le son et les records restent mémorisés.',
    canOpenByKey: () => !trailer && !introActive && performance.now() - introEndedAt > 300 && !subScreen(),
    canOpenByPad: () => !trailer && !introActive && performance.now() - introEndedAt > 300,
    button: { top: '10px', left: '10px', position: 'absolute' },
    saveKeys: [SETTINGS_KEY, DISPLAY_KEY, SOUND_KEY, TEAM_KEY, CUP_KEY, CUP_RUN_KEY, ADV_KEY],
    records: recordRows,
    guide: () => guideSteps()
};

// The common menu has no setter for the difficulty: the game level is written to its
// storage, then it reloads it. Only the first call creates the floating button.
function initSalle(first) {
    try {
        const saved = JSON.parse(localStorage.getItem(SALLE_STORE) || '{}');
        saved.difficulty = gameLevel();
        localStorage.setItem(SALLE_STORE, JSON.stringify(saved));
    } catch (e) { /* storage unavailable */ }
    salleSyncing = true;
    Salle.init(first ? salleOptions : { ...salleOptions, button: false });
    salleSyncing = false;
}
initSalle(true);

document.getElementById('btn-portal').onclick = () => {
    // Short delay so that a gamepad press is seen by the common menu before its dialog opens
    setTimeout(() => Salle.goPortal(), 60);
};
