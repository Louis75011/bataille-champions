/**
 * ============================================================================
 * RECORDS (entry "Records" of the common menu, "Nouveau record !" on the end screen)
 * Only finished matches count: a quit or abandoned match records nothing.
 * ============================================================================
 */
const LEVEL_SHORT = ['', 'F', 'N', 'D'];
const LEVEL_LONG = ['', 'Facile', 'Normal', 'Difficile'];
// Lowest AI level seen during the match, so that a change just before the end cannot cheat
let roundLevel = 2;

function resetRecordRound() {
    roundLevel = Math.round(S.aiLevel);
    document.getElementById('victory-record').textContent = '';
    document.getElementById('btn-team-title').classList.add('hidden');
}
function trackRecordRound() {
    roundLevel = Math.min(roundLevel, Math.round(S.aiLevel));
}
// One count per monster and per round, whatever happens to it afterwards
function countFlip(player, enemy) {
    if (!player || enemy.flipCounted) return;
    enemy.flipCounted = true;
    player.flips = (player.flips || 0) + 1;
}
const formatTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function announceRecords(news) {
    document.getElementById('victory-record').textContent = news.length ? 'Nouveau record ! ' + news.join(', ') : '';
}

// Classic duel, local only (an online duel is not recorded)
function recordDuel(winner) {
    if (onlineRole || cupMatch) return;
    const news = [];
    const flips = Math.max(0, ...players.filter((p) => !p.isAI).map((p) => p.flips || 0));
    if (flips > 0 && Salle.best('monstres', flips)) news.push(`${flips} monstre${flips > 1 ? 's' : ''} renversé${flips > 1 ? 's' : ''}`);
    if (selectedMode === 'ai') {
        const lv = roundLevel;
        if (winner.id === 1) {
            Salle.add(`duel_v_${lv}`);
            const streak = Salle.add(`duel_cours_${lv}`);
            if (Salle.best(`duel_serie_${lv}`, streak) && streak > 1) news.push(`${streak} victoires d'affilée`);
            // A speed record needs a real match: at least 5 points to win and 3 hearts
            if (TARGET_SCORE >= 5 && S.hearts >= 3) {
                const seconds = Math.round(frameCount / 60);
                if (Salle.best(`duel_rapide_${lv}`, seconds, 'min')) news.push(`victoire en ${formatTime(seconds)}`);
            }
        } else {
            Salle.set(`duel_cours_${lv}`, 0);
        }
    }
    announceRecords(news);
}

// Team modes: counted when the humans all play on the same side, against AI only
function recordTeam(winner) {
    const sides = new Set(players.filter((p) => !p.isAI).map((p) => p.team));
    if (sides.size !== 1 || winner === null) return;
    const mine = [...sides][0];
    const mode = teamMatch.mode;
    const lv = roundLevel;
    if (winner !== mine) {
        Salle.add(`${mode}_d_${lv}`);
        return;
    }
    Salle.add(`${mode}_v_${lv}`);
    const us = teamMatch.score[mine];
    const them = teamMatch.score[1 - mine];
    if (Salle.best(`${mode}_ecart_${lv}`, us - them)) {
        Salle.set(`${mode}_score_${lv}`, `${us} à ${them}`);
        announceRecords([`${us} à ${them} en ${LEVEL_LONG[lv]}`]);
    }
}

function recordRows() {
    const byLevel = (fn) => [1, 2, 3].map(fn).join(' / ');
    const tally = (mode) => [1, 2, 3]
        .map((n) => [n, Salle.stat(`${mode}_v_${n}`), Salle.stat(`${mode}_d_${n}`)])
        .filter(([, v, d]) => v || d)
        .map(([n, v, d]) => `${LEVEL_SHORT[n]} ${v}-${d}`)
        .join(', ') || '-';
    const best = (mode) => {
        const n = [3, 2, 1].find((k) => Salle.stat(`${mode}_score_${k}`, ''));
        return n ? `${Salle.stat(`${mode}_score_${n}`)} (${LEVEL_LONG[n]})` : '-';
    };
    return [
        ['Duel : victoires contre l\'IA (F / N / D)', byLevel((n) => Salle.stat(`duel_v_${n}`) || '-')],
        ['Duel : meilleure série (F / N / D)', byLevel((n) => Salle.stat(`duel_serie_${n}`) || '-')],
        ['Duel : victoire la plus rapide (F / N / D)', byLevel((n) => (Salle.stat(`duel_rapide_${n}`, null) === null ? '-' : formatTime(Salle.stat(`duel_rapide_${n}`))))],
        ['Monstres renversés en une manche', String(Salle.stat('monstres') || '-')],
        ['Zone contre l\'IA (victoires-défaites)', tally('zone')],
        ['Zone : plus belle victoire', best('zone')],
        ['Drapeau contre l\'IA (victoires-défaites)', tally('flag')],
        ['Drapeau : plus belle victoire', best('flag')],
        ['Tournois remportés (F / N / D)', byLevel((n) => Salle.stat(`tournoi_v_${n}`) || '-')],
        ['Aventure : étapes franchies', `${Salle.stat('aventure') || 0} sur ${ADV_STAGES.length}`],
        // The five modes of version 5.0, one line each
        ...Object.keys(TEAM_MODES).filter((id) => !CLASSIC_MODES.includes(id))
            .map((id) => [`${TEAM_MODES[id].name} contre l'IA (victoires-défaites)`, tally(id)])
    ];
}
