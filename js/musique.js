/**
 * Musiques originales de la Bataille des Champions, écrites pour le jeu et jouées par le code.
 * Elles ne s'entendent que dans les parcours : l'aventure et le défi du Champion.
 */
const MUSIC_STEPS = 32;
// Notes are semitones above the root of the theme, null is a rest; one note per half beat
const _ = null;
const MUSIC_THEMES = {
    marche: { root: 196.0, beat: 0.165, lead: 'square',
        melody: [0, _, 3, 5, 7, _, 5, 3, 2, _, 5, 8, 7, _, _, _, 0, _, 3, 5, 10, _, 8, 7, 5, 3, 2, _, 0, _, _, _],
        bass: [0, 0, -2, -2, -4, -4, -5, -5] },
    singe: { root: 146.8, beat: 0.135, lead: 'square', drum: true,
        melody: [0, 0, _, 0, 3, _, 2, _, 0, 0, _, 7, 6, _, 5, _, 0, 0, _, 0, 3, _, 5, _, 8, 7, 5, 3, 2, _, -1, _],
        bass: [0, 0, 0, -2, 0, 0, -4, -5] },
    lezard: { root: 174.6, beat: 0.15, lead: 'triangle',
        melody: [0, 1, 4, 1, 0, _, -2, _, 0, 1, 4, 5, 7, _, 5, 4, 8, 7, 5, 7, 4, _, 1, _, 4, 1, 0, -2, 0, _, _, _],
        bass: [0, 0, 1, 1, -4, -4, -2, 0] },
    dragon: { root: 130.8, beat: 0.125, lead: 'sawtooth', drum: true,
        melody: [12, _, 7, _, 8, 7, 5, _, 3, 5, 7, _, 12, _, 14, _, 15, _, 14, 12, 8, _, 10, _, 12, 10, 8, 7, 8, 11, 12, _],
        bass: [0, 0, -4, -4, -7, -7, -5, -1] },
    bande: { root: 174.6, beat: 0.13, lead: 'square', drum: true,
        melody: [0, _, 4, 7, 12, _, 7, _, 9, _, 7, 4, 5, _, _, _, 2, _, 5, 9, 14, _, 12, _, 11, 9, 7, 11, 12, _, _, _],
        bass: [0, 0, -3, -3, -7, -7, -5, -5] },
    champion: { root: 164.8, beat: 0.14, lead: 'square', drum: true,
        melody: [7, 7, _, 7, 12, _, 10, _, 7, _, 3, 5, 7, _, _, _, 8, 8, _, 8, 12, _, 15, _, 14, 12, 10, 8, 11, _, _, _],
        bass: [0, 0, -2, -2, -4, -4, -5, -5] }
};

let musicLevel = 1;   // music volume from the pause menu, 1 = as written
let musicName = null; // theme being played
let musicStep = 0;
let musicNext = 0;

// Which theme the moment calls for, if any
function musicWanted() {
    if (typeof trailer !== 'undefined' && trailer) return 'bande';
    if (gameState !== 'playing') return null;
    if (race) return 'marche';
    if (quest) return quest.boss && quest.boss.state !== 'dead' ? quest.boss.kind : 'marche';
    return cupMatch && cupMatch.champion ? 'champion' : null;
}

const musicPitch = (theme, semitones) => theme.root * Math.pow(2, semitones / 12);

// One half beat of a theme, at the given time of the audio clock
function musicNote(theme, step, at, beat) {
    const play = (freq, end, length, type, volume) => {
        const osc = audio.ctx.createOscillator();
        const gain = audio.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, at);
        if (end !== freq) osc.frequency.exponentialRampToValueAtTime(end, at + length);
        gain.gain.setValueAtTime(volume * musicLevel, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + length);
        osc.connect(gain);
        gain.connect(audio.ctx.destination);
        osc.start(at);
        osc.stop(at + length);
    };
    const note = theme.melody[step];
    if (note !== null) play(musicPitch(theme, note), musicPitch(theme, note), beat * 1.6, theme.lead, 0.035);
    if (step % 2 === 0) {
        const low = musicPitch(theme, theme.bass[Math.floor(step / 4)] - 12);
        play(low, low, beat * 1.4, 'triangle', 0.09);
    }
    if (theme.drum && step % 4 === 0) play(110, 45, 0.12, 'sine', 0.14);
}

// Called on a short timer: writes the notes of the next fifth of a second
function musicTick() {
    const name = audio.muted || musicLevel <= 0 || document.hidden || Salle.isOpen() ? null : musicWanted();
    if (name !== musicName) {
        musicName = name;
        musicStep = 0;
        musicNext = 0;
    }
    if (!name) return;
    try {
        audio.init();
        const theme = MUSIC_THEMES[name];
        // Furious, the boss hurries the music
        const fury = (quest && quest.boss && quest.boss.fury) || (cupMatch && cupMatch.fury);
        const beat = theme.beat * (fury ? 0.85 : 1);
        const now = audio.ctx.currentTime;
        if (musicNext < now) musicNext = now + 0.05;
        while (musicNext < now + 0.2) {
            musicNote(theme, musicStep, musicNext, beat);
            musicStep = (musicStep + 1) % MUSIC_STEPS;
            musicNext += beat;
        }
    } catch (e) { /* no sound before the first gesture */ }
}
setInterval(musicTick, 60);
