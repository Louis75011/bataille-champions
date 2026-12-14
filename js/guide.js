/**
 * ============================================================================
 * ON-SCREEN TUTORIAL: the bubbles of the common guide (js/socle.js) for each screen
 * The common menu draws them and pauses the game; this file only says what and where.
 * ============================================================================
 */

// Viewport rectangle of an area given in canvas pixels (HUD)
function canvasBox(x, y, w, h) {
    const c = canvas.getBoundingClientRect();
    const k = c.width / W;
    return { x: c.left + x * k, y: c.top + y * k, w: w * k, h: h * k };
}
// Viewport rectangle of an area of the arena, through the camera of the last frame
// (frameCameras, js/jeu-4.js). Null when it is off screen: the bubble is then centred.
function arenaBox(x, y, w, h) {
    for (const cam of frameCameras) {
        const sx = cam.x0 + cam.vw / 2 + (x - cam.cx) * cam.zoom;
        const sy = cam.y0 + cam.vh / 2 + (y - cam.cy) * cam.zoom;
        const left = Math.max(cam.x0, sx);
        const top = Math.max(cam.y0, sy);
        const right = Math.min(cam.x0 + cam.vw, sx + w * cam.zoom);
        const bottom = Math.min(cam.y0 + cam.vh, sy + h * cam.zoom);
        if (right - left > 12 && bottom - top > 12) return canvasBox(left, top, right - left, bottom - top);
    }
    return null;
}

const fighterBox = (p) => (p && !(p.out > 0) ? arenaBox(p.x - 8, p.y - 22, p.w + 16, p.h + 24) : null);

// The brick a fighter can hit from where he stands: the lowest one above his head
function brickBox(p) {
    if (!p) return null;
    const cx = p.x + p.w / 2;
    const above = currentLevel.platforms.filter((s) => cx > s.x && cx < s.x + s.w && s.y < p.y);
    const plat = (above.length ? above : currentLevel.platforms).slice().sort((a, b) => b.y - a.y)[0];
    const w = Math.min(190, plat.w);
    const x = Math.max(plat.x, Math.min(plat.x + plat.w - w, cx - w / 2));
    return arenaBox(x, plat.y - 4, w, plat.h + 8);
}

function monsterBox() {
    for (const e of enemies) {
        const box = arenaBox(e.x - 8, e.y - 10, e.w + 16, e.h + 18);
        if (box) return box;
    }
    return null;
}

// The controls named in the bubbles are those of the device in use
function guideDevice() {
    if (support.touchPref) return 'touch';
    if (listPads().length) return 'pad';
    return !support.kb && support.touch ? 'touch' : 'kb';
}

// who: 'ai' (duel against the AI), 'online', '2p' (two humans here), 'solo' (one human in a team mode), 'second' (J2 alone)
function controlsText(who) {
    const device = guideDevice();
    if (who === '2p') {
        if (device === 'touch') return 'J1 : ◀ ▶ et SAUT à l\'écran. J2 : un clavier (← → ↑) ou une seconde manette.';
        if (device === 'pad') {
            return listPads().length > 1
                ? 'Chacun sa manette. Stick ou croix pour bouger, A pour sauter.'
                : 'J1 : la manette, stick et A. J2 : ← → pour bouger, ↑ pour sauter.';
        }
        return 'J1 : Q et D, Espace pour sauter. J2 : ← et →, ↑ pour sauter.';
    }
    if (device === 'touch') return '◀ et ▶ pour bouger, SAUT pour sauter.';
    if (device === 'pad') return 'Stick ou croix pour bouger, A pour sauter.';
    if (who === 'second') return '← et → pour bouger, ↑ pour sauter.';
    if (who === 'online') return 'Flèches, ou Q et D, pour bouger. Espace pour sauter.';
    if (who === 'solo') return 'Flèches, ou Q et D, pour bouger. Espace pour sauter.';
    return 'Q et D pour bouger, Espace ou Z pour sauter.';
}

function duelSteps() {
    const guest = onlineRole === 'guest';
    const me = () => players[guest ? 1 : 0];
    const both = !onlineRole && selectedMode === '2p';
    return [
        {
            title: both ? 'J1 à gauche, J2 à droite' : `C'est vous : ${guest ? 'J2' : 'J1'}`,
            text: controlsText(onlineRole ? 'online' : (both ? '2p' : 'ai')),
            at: () => fighterBox(me())
        },
        {
            title: 'Tapez par-dessous',
            text: 'Sautez sous la brique d\'un monstre pour le retourner (le crabe : deux coups), puis touchez-le pour l\'éjecter. Il laisse une pièce, qui sort d\'un tuyau du haut.',
            at: () => brickBox(me())
        },
        {
            title: 'Attention !',
            text: 'Un monstre debout coûte un cœur, même si vous lui sautez dessus. La tortue rouge est plus rapide et saute. Un second coup sous un monstre retourné le relève.',
            at: monsterBox
        },
        {
            title: 'Pour gagner',
            text: `Premier à ${TARGET_SCORE} point${TARGET_SCORE > 1 ? 's' : ''}, ou privez l'adversaire de ses cœurs. Seule une pièce rapporte 1 point. Rare, l'étoile angélique rend invincible et élimine les monstres au toucher.`,
            at: () => canvasBox(0, 0, W, 56)
        }
    ];
}

function teamSteps() {
    const mode = TEAM_MODES[teamMatch.mode];
    const humans = players.filter((p) => !p.isAI);
    const me = humans.find((p) => p.ctrl === 'j1') || humans[0] || players[0];
    const foe = () => players.find((p) => p.team !== me.team && !(p.out > 0));
    const first = {
        title: !humans.length ? 'Les IA jouent seules'
            : (humans.length > 1 ? 'Vos héros' : `C'est vous : équipe ${TEAM_INFO[me.team].name}`),
        text: !humans.length ? 'Aucune place humaine : regardez le match.'
            : controlsText(humans.length > 1 ? '2p' : (me.ctrl === 'j2' ? 'second' : 'solo')),
        at: () => fighterBox(me)
    };
    const minutes = mode.seconds / 60;
    if (teamMatch.mode === 'zone') {
        return [first, {
            title: 'La zone',
            text: `Restez-y sans adversaire : 1 point par seconde, premier à ${mode.target}. Elle change de place toutes les ${ZONE_FRAMES / 60} secondes.`,
            at: () => arenaBox(teamMatch.zone.x - teamMatch.zone.half, teamMatch.zone.y - ZONE_HEIGHT - 18, teamMatch.zone.half * 2, ZONE_HEIGHT + 20)
        }, {
            title: 'Chassez l\'adversaire',
            text: 'Sautez-lui sur la tête : K.O. Ou frappez sous sa brique pour l\'étourdir, puis touchez-le.',
            at: () => fighterBox(foe())
        }, {
            title: 'Méfiez-vous',
            text: `Un monstre debout vous étourdit, et l'adversaire peut alors vous mettre K.O. Après ${minutes} minutes, le meilleur score gagne.`,
            at: () => monsterBox() || canvasBox(W / 2 - 130, 0, 260, 56)
        }];
    }
    return [first, {
        title: 'Leur drapeau',
        text: `Touchez-le et rapportez-le à votre base. Premier à ${mode.target}, ou le meilleur score après ${minutes} minutes.`,
        at: () => {
            const f = teamMatch.flags[1 - me.team];
            return arenaBox(f.x - 18, f.y - 48, 48, 52);
        }
    }, {
        title: 'Gardez le vôtre',
        text: 'Vous ne marquez que si votre drapeau est à votre base. S\'il traîne à terre, touchez-le pour le renvoyer.',
        at: () => {
            const b = teamMatch.bases[me.team];
            return arenaBox(b.x - 36, b.y - 48, 72, 68);
        }
    }, {
        title: 'Stoppez le voleur',
        text: 'Sautez sur sa tête : K.O. Un coup sous sa brique l\'étourdit et lui fait lâcher le drapeau.',
        at: () => fighterBox(foe())
    }];
}

const matchSteps = () => (teamMatch ? teamSteps() : duelSteps());

// Overview from the title screen. It forgets the bubbles already seen: the next match shows them again.
function overviewSteps() {
    Salle.resetGuides();
    window.scrollTo(0, 0);
    const device = guideDevice();
    const keysText = device === 'touch' ? '◀ et ▶ pour bouger, SAUT pour sauter. Le bouton pause est en haut à gauche.'
        : (device === 'pad' ? 'Stick ou croix pour bouger, A pour sauter. Start ouvre la pause.'
            : 'Q et D pour bouger, Espace pour sauter. Échap ouvre la pause.');
    return [
        {
            title: 'Le but',
            text: `Un duel contre l'IA, à deux ici ou en ligne. Premier à ${S.target} point${S.target > 1 ? 's' : ''}, ou dernier survivant.`,
            at: () => document.getElementById('mode-ai').parentElement
        },
        { title: 'Les commandes', text: keysText },
        {
            title: 'L\'astuce',
            text: 'Sautez sous la brique d\'un monstre pour le retourner, puis touchez-le : il laisse une pièce, qui sort d\'un tuyau du haut. Seule la pièce rapporte un point. Debout, un monstre vous coûte un cœur.'
        },
        {
            title: 'Et en équipe',
            text: 'La zone à tenir ou le drapeau à voler. L\'aide à l\'écran reviendra à votre prochaine partie.',
            // Below the fold on a phone held sideways: bring it clear of the sticky start button
            at: () => {
                const el = document.getElementById('team-entry');
                if (el.getBoundingClientRect().bottom > window.innerHeight - 90) el.scrollIntoView({ block: 'start' });
                return el;
            }
        }
    ];
}

function teamSetupSteps() {
    return [
        { title: 'Le mode', text: 'Zone à tenir ou drapeau à voler. Choisissez ensuite 1 contre 1 ou 2 contre 2.', at: '#eq-modes' },
        { title: 'Les places', text: 'Chaque place va au Joueur 1, au Joueur 2 ou à l\'IA. ◀ et ▶ changent de héros.', at: '#eq-teams .eq-team' },
        { title: 'En piste', text: 'Appuyez sur JOUER ! Le match se joue sur cet appareil, pas en ligne.', at: '#btn-teams-start' }
    ];
}

// "Comment jouer" of the pause menu: the bubbles of the screen the player is on
function guideSteps() {
    if (gameState === 'playing') return matchSteps();
    if (teamSetupOpen()) return teamSetupSteps();
    if (gameState === 'gameover') return matchSteps().map((step) => ({ title: step.title, text: step.text }));
    return overviewSteps();
}

// Called once a local match is on screen: one set of bubbles per kind of play, never online
function guideFirstMatch() {
    if (onlineRole || !players.some((p) => !p.isAI)) return;
    window.scrollTo(0, 0);
    const key = teamMatch ? (teamMatch.mode === 'zone' ? 'zone' : 'drapeau') : 'duel';
    Salle.firstGuide(key, matchSteps());
}

document.getElementById('btn-howto').onclick = () => Salle.guide(overviewSteps());
