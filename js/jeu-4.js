/**
 * Rendu graphique : trois niveaux (0 années 90, 1 poussé, 2 flamboyant), propres à chaque appareil.
 * Toutes les couleurs passées à hexA et glowDot sont au format #rrggbb.
 */
function hexA(hex, a) {
    const n = parseInt(String(hex).slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
function glowDot(x, y, r, hex, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(hex, Math.max(0, Math.min(1, a))));
    g.addColorStop(1, hexA(hex, 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}
function drawHeroHalo(cx, cy, look, lvl) {
    const r = lvl >= 2 ? 58 : 42;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, hexA(look.primary, lvl >= 2 ? 0.34 : 0.2));
    g.addColorStop(1, hexA(look.primary, 0));
    ctx.save();
    if (lvl >= 2) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
}
// Accessoires portés dans le dos (dessinés avant le corps)
function heroBack(p, look, lvl, t) {
    const id = p.hero.id;
    if (id === 'ocre') {
        ctx.save();
        ctx.translate(-12, -2);
        ctx.rotate(-0.55);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-2, -30, 4, 32);
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-9, -38, 18, 10);
        ctx.fillStyle = look.visor;
        ctx.fillRect(-9, -38, 18, 3);
        if (lvl >= 2) glowDot(0, -33, 16, '#fb923c', 0.5 + 0.2 * Math.sin(t * 6));
        ctx.restore();
    } else if (id === 'archer') {
        const ex = -2 + 18 * Math.cos(Math.PI - 1.0);
        const ey1 = -2 + 18 * Math.sin(Math.PI - 1.0);
        const ey2 = -2 + 18 * Math.sin(Math.PI + 1.0);
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-2, -2, 18, Math.PI - 1.0, Math.PI + 1.0);
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ex, ey1);
        ctx.lineTo(ex, ey2);
        ctx.stroke();
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-16, -14, 5, 16);
        ctx.fillStyle = look.visor;
        ctx.fillRect(-16, -18, 2, 5);
        ctx.fillRect(-12, -18, 2, 5);
    } else if (id === 'lancelin') {
        // Sword across the back, hilt over the shoulder
        ctx.save();
        ctx.translate(-9, 4);
        ctx.rotate(-0.55);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-2, -24, 4, 30);
        ctx.fillStyle = look.visor;
        ctx.fillRect(-6, -28, 12, 3);
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(-2, -36, 4, 9);
        ctx.restore();
    } else if (id === 'tancrede') {
        // Loose ends of the headband
        const w = Math.sin(t * 8) * 2;
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-22, -18 + w, 11, 3);
        ctx.fillRect(-20, -13 - w, 9, 3);
    } else if (id === 'veloce') {
        // Swept-back crest
        ctx.fillStyle = look.primary;
        [-22, -15, -8].forEach((y, i) => {
            ctx.beginPath();
            ctx.moveTo(-9, y - 4); ctx.lineTo(-26 + i * 2, y + 1); ctx.lineTo(-9, y + 4);
            ctx.closePath();
            ctx.fill();
        });
    } else if (id === 'sentinelle') {
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-18, -12, 7, 16);
    } else if (id === 'argent') {
        ctx.save();
        ctx.translate(-9, 4);
        ctx.rotate(-0.5);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-2, -34, 4, 28);
        ctx.fillStyle = look.visor;
        ctx.fillRect(-7, -8, 14, 3);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-2, -6, 4, 9);
        if (lvl >= 2) {
            const g = (t * 1.3) % 1;
            glowDot(0, -32 + g * 24, 8, '#ffffff', 0.8 * (1 - Math.abs(g - 0.5) * 2));
        }
        ctx.restore();
    }
}
// Accessoires portés devant (dessinés après le corps)
function heroFront(p, look, lvl, t) {
    const id = p.hero.id;
    if (id === 'azur') {
        ctx.fillStyle = look.secondary;
        ctx.beginPath();
        ctx.moveTo(4, -4);
        ctx.lineTo(16, -4);
        ctx.lineTo(16, 6);
        ctx.lineTo(10, 13);
        ctx.lineTo(4, 6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = look.visor;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (lvl >= 2) {
            const g = (t * 0.9) % 1;
            glowDot(6 + g * 8, -2 + g * 10, 6, '#ffffff', 0.8 * (1 - Math.abs(g - 0.5) * 2));
        }
    } else if (id === 'carmin') {
        // Cheveux de flamme : petite crête au niveau 1, brasier animé au niveau 2
        const n = lvl >= 2 ? 5 : 3;
        const passes = lvl >= 2
            ? [['#ef4444', 1, 5], ['#f97316', 0.75, 4], ['#fde047', 0.5, 3]]
            : [['#f97316', 1, 4], ['#fde047', 0.55, 3]];
        if (lvl >= 2) glowDot(0, -28, 24, '#f97316', 0.4 + 0.1 * Math.sin(t * 9));
        passes.forEach(([col, k, w]) => {
            ctx.fillStyle = col;
            for (let i = 0; i < n; i++) {
                const fx = -9 + i * (18 / (n - 1));
                const base = lvl >= 2 ? 16 : 9;
                const h = (base + (lvl >= 2 ? 6 : 2) * Math.sin(t * 11 + i * 1.7)) * k;
                const sway = lvl >= 2 ? Math.sin(t * 9 + i * 2.1) * 3 : 0;
                ctx.beginPath();
                ctx.moveTo(fx - w, -20);
                ctx.quadraticCurveTo(fx - w * 0.4, -20 - h * 0.6, fx + sway, -20 - h);
                ctx.quadraticCurveTo(fx + w * 0.4, -20 - h * 0.6, fx + w, -20);
                ctx.closePath();
                ctx.fill();
            }
        });
    } else if (id === 'jade') {
        // Baguette de mage : orbe lumineux, étincelles au niveau 2
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(8, 4);
        ctx.lineTo(24, -10);
        ctx.stroke();
        ctx.fillStyle = look.visor;
        ctx.beginPath();
        ctx.arc(24, -10, 3.5, 0, Math.PI * 2);
        ctx.fill();
        glowDot(24, -10, lvl >= 2 ? 20 : 12, look.visor, (lvl >= 2 ? 0.6 : 0.38) + 0.15 * Math.sin(t * 7));
        if (lvl >= 2) {
            for (let i = 0; i < 4; i++) {
                const a = t * 4 + i * (Math.PI / 2);
                const r = 10 + 3 * Math.sin(t * 5 + i);
                glowDot(24 + Math.cos(a) * r, -10 + Math.sin(a) * r * 0.7, 3.5, '#ffffff', 0.9);
            }
        }
    } else if (id === 'violet') {
        ctx.save();
        ctx.rotate(Math.max(-0.25, Math.min(0.25, p.vy * 0.03)));
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-26, -2);
        ctx.lineTo(26, -2);
        ctx.stroke();
        ctx.fillStyle = look.visor;
        ctx.fillRect(-29, -5, 4, 6);
        ctx.fillRect(25, -5, 4, 6);
        if (lvl >= 2) {
            glowDot(-27, -2, 10, look.primary, 0.55 + 0.2 * Math.sin(t * 5));
            glowDot(27, -2, 10, look.primary, 0.55 + 0.2 * Math.cos(t * 5));
        }
        ctx.restore();
    } else if (id === 'lancelin') {
        // Round wooden shield with a cross
        ctx.fillStyle = '#92400e';
        ctx.beginPath(); ctx.arc(10, 3, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = look.visor;
        ctx.fillRect(9, -3, 2.4, 12);
        ctx.fillRect(4, 1, 12, 2.4);
    } else if (id === 'sentinelle') {
        // Round shoulder plates and the arm cannon
        ctx.fillStyle = look.primary;
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(-9, -6, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = look.secondary;
        ctx.fillRect(6, -1, 14, 9);
        ctx.fillStyle = look.visor;
        ctx.fillRect(18, 1, 3, 5);
        if (lvl >= 2) glowDot(21, 3.5, 9, look.visor, 0.5 + 0.2 * Math.sin(t * 6));
    } else if (id === 'tancrede') {
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-11, 5, 22, 4);
        ctx.fillStyle = '#fde7c8';
        ctx.beginPath(); ctx.arc(14, 2, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'veloce') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-11, -1, 22, 3);
    } else if (id === 'gaspard') {
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-11, 2, 22, 10);
        ctx.fillRect(-8, -7, 4, 10);
        ctx.fillRect(4, -7, 4, 10);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-7, 2, 2.5, 2.5);
        ctx.fillRect(5, 2, 2.5, 2.5);
    } else if (id === 'archer') {
        ctx.fillStyle = look.visor;
        ctx.fillRect(-7, -28, 3, 8);
        ctx.fillRect(-4, -31, 3, 11);
    } else if (id === 'argent') {
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-3, -30, 6, 6);
        ctx.fillStyle = look.visor;
        ctx.fillRect(-1, -33, 2, 4);
    } else if (id === 'ocre' && lvl >= 2) {
        glowDot(2, -2, 20, '#fb923c', 0.18 + 0.08 * Math.sin(t * 3));
    }
}

/**
 * Visages des héros : chaque héros a sa tête (visière, lunettes de chantier, casquette, heaume, capuche...),
 * et une expression qui suit l'état du jeu (normal, yeux écarquillés en l'air, croix après un coup, sourire du vainqueur).
 * Tout se dessine dans le repère du héros, tourné vers la droite.
 */
const FACE_INK = '#0b1020';

// Les héros sont dessinés un peu plus grands que leur boîte de collision (32x42) : cela ne change rien au jeu.
let heroScaleNow = 1.2;
function updateHeroScale() {
    const w = canvas.clientWidth || W;
    heroScaleNow = w < 700 ? 1.4 : (w < 1100 ? 1.25 : 1.15);
}

function faceExpression(p) {
    if (gameState === 'gameover' && !teamMatch && players.length === 2) {
        const other = players[0] === p ? players[1] : players[0];
        if (p.hearts > 0 && (p.score > other.score || other.hearts <= 0)) return 'win';
        if (p.hearts <= 0) return 'hurt';
    }
    if (p.dazeTimer > 0) return 'hurt';
    if (!teamMatch && p.hearts < S.hearts && p.invulnTimer > Math.round(S.invuln * 60) - 40) return 'hurt';
    if (!p.onGround) return 'wide';
    return 'normal';
}

function drawEye(cx, cy, s, expr) {
    ctx.save();
    if (expr === 'hurt') {
        ctx.strokeStyle = FACE_INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - s / 2, cy - s / 2); ctx.lineTo(cx + s / 2, cy + s / 2);
        ctx.moveTo(cx + s / 2, cy - s / 2); ctx.lineTo(cx - s / 2, cy + s / 2);
        ctx.stroke();
    } else if (expr === 'win') {
        ctx.strokeStyle = FACE_INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - s / 2, cy + s / 3); ctx.lineTo(cx, cy - s / 3); ctx.lineTo(cx + s / 2, cy + s / 3);
        ctx.stroke();
    } else {
        const r = expr === 'wide' ? s * 0.62 : s * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx, cy, r + 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = FACE_INK;
        ctx.beginPath(); ctx.arc(cx + r * 0.35, cy + 0.2, r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
}

function drawMouth(x, y, w, expr) {
    ctx.save();
    ctx.strokeStyle = FACE_INK;
    ctx.fillStyle = FACE_INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (expr === 'hurt') {
        ctx.ellipse(x + w / 2, y + 1.5, w * 0.28, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
    } else if (expr === 'wide') {
        ctx.rect(x + w * 0.25, y, w * 0.5, 2.4);
        ctx.fill();
    } else if (expr === 'win') {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + w / 2, y + 4, x + w, y);
        ctx.stroke();
    } else {
        ctx.moveTo(x, y + 1);
        ctx.lineTo(x + w, y + 1);
        ctx.stroke();
    }
    ctx.restore();
}

function drawFace(p, look, expr) {
    const id = p.hero.id;
    if (id === 'azur') {
        // Chevalier : visière à fente éclairée
        ctx.fillStyle = FACE_INK;
        ctx.fillRect(1, -18, 11, 7);
        ctx.strokeStyle = look.visor;
        ctx.lineWidth = 1;
        ctx.strokeRect(1.5, -17.5, 10, 6);
        drawEye(4.6, -14.5, 3.4, expr);
        drawEye(9, -14.5, 3.4, expr);
        drawMouth(4, -9.2, 5, expr);
    } else if (id === 'carmin') {
        // Éclaireur : lunettes de chantier sur un bandeau
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-12, -17, 24, 3);
        [4.3, 9.9].forEach((gx) => {
            ctx.fillStyle = FACE_INK;
            ctx.beginPath(); ctx.arc(gx, -14.5, 3.9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = look.visor;
            ctx.beginPath(); ctx.arc(gx, -14.5, 3, 0, Math.PI * 2); ctx.fill();
            drawEye(gx, -14.5, 2.6, expr);
        });
        drawMouth(4.5, -9.2, 5.5, expr);
    } else if (id === 'ocre') {
        // Golem : arcade sourcilière de pierre, yeux qui brillent, bouche en fissure
        ctx.fillStyle = FACE_INK;
        ctx.beginPath();
        ctx.moveTo(0, -19.5); ctx.lineTo(12, -17.5); ctx.lineTo(12, -15.7); ctx.lineTo(0, -17.7);
        ctx.closePath();
        ctx.fill();
        if (expr === 'hurt' || expr === 'win') {
            drawEye(3.5, -13.6, 3, expr);
            drawEye(8.5, -13.2, 3, expr);
        } else {
            ctx.fillStyle = look.visor;
            const s = expr === 'wide' ? 4 : 3;
            ctx.fillRect(2, -15 + (4 - s) / 2, s, s);
            ctx.fillRect(7, -14.6 + (4 - s) / 2, s, s);
        }
        drawMouth(2, -10, 9, expr === 'normal' ? 'normal' : expr);
    } else if (id === 'jade') {
        // Mage : lunettes rondes
        ctx.strokeStyle = FACE_INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0.8, -14.5); ctx.lineTo(-12, -14.5);
        ctx.moveTo(7.7, -14.5); ctx.lineTo(6, -14.5);
        ctx.stroke();
        [4.3, 9.7].forEach((gx) => {
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath(); ctx.arc(gx, -14.5, 3.5, 0, Math.PI * 2); ctx.fill();
            ctx.stroke();
            ctx.beginPath(); ctx.arc(gx, -14.5, 3.5, 0, Math.PI * 2); ctx.stroke();
            drawEye(gx, -14.5, 2.4, expr);
        });
        drawMouth(4.5, -9.2, 5, expr);
    } else if (id === 'violet') {
        // Funambule : casquette à large visière
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-12, -22, 24, 5);
        ctx.fillRect(1, -18, 16, 2.6);
        ctx.fillStyle = look.visor;
        ctx.fillRect(1, -18, 16, 0.9);
        drawEye(4.6, -13.2, 3.2, expr);
        drawEye(9.2, -13.2, 3.2, expr);
        drawMouth(4.5, -9.2, 5, expr);
    } else if (id === 'argent') {
        // Gardien : heaume à fente en T
        ctx.fillStyle = FACE_INK;
        ctx.fillRect(5, -20, 3, 12);
        ctx.fillRect(1, -16, 11, 3.2);
        if (expr === 'hurt' || expr === 'win') {
            drawEye(3.5, -14.4, 2.6, expr);
            drawEye(9.5, -14.4, 2.6, expr);
        } else {
            ctx.fillStyle = look.visor;
            const s = expr === 'wide' ? 2.8 : 2;
            ctx.fillRect(2.2, -14.6 + (2.8 - s) / 2, s, s);
            ctx.fillRect(8.8, -14.6 + (2.8 - s) / 2, s, s);
        }
    } else if (id === 'archer') {
        // Archer : capuche, visage clair, traits de peinture sur les joues
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-12, -21, 24, 3.5);
        ctx.fillStyle = '#fde7c8';
        ctx.fillRect(0, -17.5, 12, 10);
        drawEye(4, -14, 3, expr);
        drawEye(9, -14, 3, expr);
        ctx.fillStyle = look.secondary;
        ctx.fillRect(1.5, -11, 3, 1);
        ctx.fillRect(7.5, -11, 3, 1);
        drawMouth(4, -9, 4.5, expr);
    } else if (id === 'lancelin') {
        // Long pointed hood, fair forelock
        ctx.fillStyle = look.secondary;
        ctx.beginPath();
        ctx.moveTo(-12, -19); ctx.lineTo(13, -20); ctx.lineTo(4, -29); ctx.lineTo(-22, -17); ctx.lineTo(-12, -13);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde7c8';
        ctx.fillRect(-1, -18.5, 13, 11);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-1, -19.5, 13, 3);
        ctx.fillRect(-1, -17, 3, 6);
        drawEye(4.5, -14, 3, expr);
        drawEye(9.5, -14, 3, expr);
        drawMouth(4.5, -9.5, 5, expr);
    } else if (id === 'sentinelle') {
        // Round helmet with a wide visor
        ctx.fillStyle = look.primary;
        ctx.beginPath(); ctx.arc(0, -15, 12.5, Math.PI, 0); ctx.fill();
        ctx.fillStyle = FACE_INK;
        ctx.beginPath(); ctx.roundRect(-2, -20, 15, 10, 4); ctx.fill();
        ctx.fillStyle = look.visor;
        ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.roundRect(-1, -19, 13, 8, 3); ctx.fill();
        ctx.globalAlpha = 1;
        drawEye(3.5, -15, 3, expr);
        drawEye(8.8, -15, 3, expr);
    } else if (id === 'tancrede') {
        ctx.fillStyle = '#fde7c8';
        ctx.fillRect(-11, -20, 23, 13);
        ctx.fillStyle = '#44403c';
        ctx.fillRect(-12, -23, 24, 5);
        ctx.fillStyle = look.secondary;
        ctx.fillRect(-12, -19, 24, 3.5);
        ctx.fillStyle = FACE_INK;
        ctx.fillRect(2, -15.5, 10, 1.4);
        drawEye(4.5, -12.8, 3, expr);
        drawEye(9.5, -12.8, 3, expr);
        drawMouth(4.5, -9, 5, expr);
    } else if (id === 'veloce') {
        ctx.fillStyle = '#fde7c8';
        ctx.beginPath(); ctx.ellipse(7, -11, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
        drawEye(4, -16, 4.4, expr);
        drawEye(10, -16, 4.4, expr);
        drawMouth(5, -10, 5, expr);
    } else if (id === 'gaspard') {
        ctx.fillStyle = '#fde7c8';
        ctx.fillRect(-4, -19, 16, 12);
        ctx.fillStyle = look.secondary;
        ctx.beginPath(); ctx.ellipse(-1, -21, 14, 5.5, -0.12, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-2, -28, 3, 3);
        drawEye(4, -15, 3.2, expr);
        drawEye(9.5, -15, 3.2, expr);
        ctx.fillStyle = '#e7a977';
        ctx.beginPath(); ctx.arc(12.5, -12, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#44403c';
        ctx.beginPath(); ctx.ellipse(9, -9.3, 7, 2.6, 0.08, 0, Math.PI * 2); ctx.fill();
    } else {
        ctx.fillStyle = look.visor;
        ctx.fillRect(2, -16, 10, 5);
    }
}

function drawHero(p) {
    // Spawn blinking, except on a frozen screen: the bubbles must show the hero they point at.
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer / 4) % 2 === 0 && !Salle.isOpen()) return;

    const lvl = DISP.gfx;
    const t = performance.now() / 1000;
    const look = heroLook(p.hero, p.skin);
    if (teamMatch) drawTeamMarker(p);
    if (lvl >= 1) drawHeroHalo(p.x + p.w / 2, p.y + p.h / 2, look, lvl);
    drawStarAura(p, true);

    ctx.save();
    // Echelle autour des pieds : le heros est dessine plus grand que sa boite de collision
    const k = heroScaleNow * (p.big || 1);
    ctx.translate(p.x + p.w / 2, p.y + p.h);
    ctx.scale(p.facing * k, k);
    ctx.translate(0, -p.h / 2);

    const walkOffset = p.onGround ? Math.sin(p.animFrame) * 3 : -2;

    // Cape / Aura arrière
    ctx.fillStyle = look.secondary;
    ctx.fillRect(-14, -10, 8, 22);

    if (lvl >= 1) heroBack(p, look, lvl, t);

    // Corps / Armure
    ctx.fillStyle = look.primary;
    ctx.fillRect(-11, -8, 22, 20);

    // Casque
    ctx.fillStyle = look.primary;
    ctx.fillRect(-12, -21, 24, 14);
    // Cimier
    ctx.fillStyle = look.visor;
    ctx.fillRect(-4, -25, 10, 4);

    // Contour clair : le heros reste lisible sur un fond sombre, meme tout petit
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-12, -21, 24, 14);
    ctx.strokeRect(-11, -8, 22, 20);

    // Bottes animées
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-9, 12 + walkOffset, 8, 9);
    ctx.fillRect(2, 12 - walkOffset, 8, 9);
    ctx.strokeRect(-9, 12 + walkOffset, 8, 9);
    ctx.strokeRect(2, 12 - walkOffset, 8, 9);

    // Visage : visiere, lunettes, casquette... selon le heros, et expression
    drawFace(p, look, faceExpression(p));

    if (lvl >= 1) heroFront(p, look, lvl, t);

    ctx.restore();

    if (p.portrait) return; // a picture for the menus: no hammer, no badge
    drawHeroHammer(p);
    // Badge joueur au-dessus de la tête
    if (teamMatch) { drawTeamBadge(p); return; }
    drawStarAura(p, false);
    ctx.font = (k > 1.3 ? 'bold 12px' : 'bold 10px') + ' "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = p.id === 1 ? '#38bdf8' : '#fb7185';
    ctx.fillText(p.name, p.x + p.w / 2, p.y + p.h - 46 * k - 6);
}

// Effets autour des monstres (niveaux 1 et 2)
function drawEnemyFX(e, lvl, t) {
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    if (e.state === 'stunned') {
        for (let i = 0; i < 3; i++) {
            const a = t * 5 + i * 2.094;
            const sx = cx + Math.cos(a) * 14;
            const sy = cy - 22 + Math.sin(a) * 4;
            ctx.fillStyle = '#fde047';
            ctx.fillRect(sx - 2, sy - 2, 4, 4);
            if (lvl >= 2) glowDot(sx, sy, 8, '#fde047', 0.55);
        }
    } else if (e.state === 'sliding') {
        const sgn = (e.vx || e.dir) < 0 ? -1 : 1;
        ctx.save();
        ctx.fillStyle = '#38bdf8';
        for (let k = 1; k <= 3; k++) {
            ctx.globalAlpha = Math.max(0, 0.26 - k * 0.06);
            ctx.beginPath();
            ctx.arc(cx - sgn * k * 14, cy, 15 - k * 2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        if (lvl >= 2) glowDot(cx, cy, 32, '#38bdf8', 0.4);
    } else if (lvl >= 2) {
        const col = e.type === 'tortue' ? (e.red ? '#ef4444' : '#16a34a')
            : (e.type === 'crabe' ? (e.angry ? '#ef4444' : '#f97316') : (e.type === 'sphere' ? '#a855f7' : '#22c55e'));
        glowDot(cx, cy, 28, col, 0.2);
    }
}

// Particules d'ambiance du décor (niveau 2), calculées sans état à partir du temps
function drawAmbient() {
    const kind = currentLevel.ambient || 'dust';
    const t = performance.now() / 1000;
    ctx.save();
    for (let i = 0; i < 36; i++) {
        const a = Math.abs((Math.sin(i * 127.1) * 43758.5453) % 1);
        const b = Math.abs((Math.sin(i * 311.7) * 12345.678) % 1);
        const c = Math.abs((Math.sin(i * 74.7) * 9876.543) % 1);
        let x, y, size, color, alpha;
        if (kind === 'snow') {
            x = a * W + Math.sin(t * 0.6 + i) * 18; y = (b * H + t * (18 + c * 22)) % H;
            size = 1.5 + c * 2.5; color = '#e0f2fe'; alpha = 0.55;
        } else if (kind === 'ember') {
            x = a * W + Math.sin(t + i) * 14; y = H - ((b * H + t * (22 + c * 40)) % H);
            size = 1.5 + c * 2.5; color = c > 0.5 ? '#fb923c' : '#fde047'; alpha = 0.25 + 0.5 * (y / H);
        } else if (kind === 'stars') {
            x = a * W; y = b * H;
            size = 1 + c * 2; color = '#f5d0fe'; alpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.5 + i));
        } else if (kind === 'leaves') {
            x = (a * W + t * (10 + c * 14)) % W; y = (b * H + t * (14 + c * 16)) % H;
            size = 2 + c * 2.5; color = c > 0.5 ? '#a3e635' : '#65a30d'; alpha = 0.5;
        } else if (kind === 'sand') {
            x = (a * W + t * (40 + c * 60)) % W; y = b * H + Math.sin(t * 2 + i) * 6;
            size = 1 + c * 1.8; color = '#fde68a'; alpha = 0.35;
        } else {
            x = a * W + Math.sin(t * 0.4 + i) * 10; y = (((b * H - t * (6 + c * 10)) % H) + H) % H;
            size = 1 + c * 2; color = '#94a3b8'; alpha = 0.25;
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, size, size);
    }
    ctx.restore();
}

function drawVignette(x0, y0, vw, vh) {
    const cx = x0 + vw / 2;
    const cy = y0 + vh / 2;
    const g = ctx.createRadialGradient(cx, cy, Math.min(vw, vh) * 0.45, cx, cy, Math.max(vw, vh) * 0.75);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, vw, vh);
}

// Turtle: round dome with plates and a cream belly rim. Green is the usual one, red is faster and hops.
// Drawn around the centre of its box, facing right (the caller mirrors it and flips it when it is on its back).
function drawTurtle(e) {
    const red = !!e.red;
    const shell = red ? '#b91c1c' : '#15803d';
    const plate = red ? '#fca5a5' : '#86efac';
    const skin = '#fde68a';
    const inShell = e.state === 'sliding';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#f8fafc';
    if (!inShell) {
        // Tail, legs and head come out of the shell
        const leg = Math.sin(e.animTimer) * 3;
        ctx.fillStyle = skin;
        ctx.fillRect(-19, 2, 6, 5);
        ctx.fillRect(-10, 8 + leg * 0.6, 7, 7);
        ctx.fillRect(3, 8 - leg * 0.6, 7, 7);
        ctx.beginPath();
        ctx.arc(14, -3, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(16.5, -5, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(17, -6, 2, 2.6);
        if (red) {
            // Frown of the red turtle
            ctx.strokeStyle = '#7f1d1d';
            ctx.beginPath();
            ctx.moveTo(12.5, -9.5);
            ctx.lineTo(19, -7.2);
            ctx.stroke();
            ctx.strokeStyle = '#f8fafc';
        }
    }
    // Belly rim, then the dome
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.roundRect(-16, 2, 30, 8, 4);
    ctx.fill();
    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.bezierCurveTo(-16, -18, 14, -18, 14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = plate;
    ctx.fillRect(-4, -9, 6, 5);
    ctx.fillRect(-12, -4, 5, 5);
    ctx.fillRect(6, -4, 5, 5);
    if (inShell) {
        // Spinning shell: motion marks
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.8)';
        ctx.beginPath();
        ctx.moveTo(-20, -6); ctx.lineTo(-27, -6);
        ctx.moveTo(-20, 1); ctx.lineTo(-29, 1);
        ctx.stroke();
    }
}

// Angelic star: a gold star with a halo ring, small wings and a soft glow (drawn even at the plainest rendering)
function drawAngelStar(cx, cy, size, t) {
    glowDot(cx, cy, size * 2.6 + Math.sin(t * 6) * 4, '#fde68a', 0.6);
    glowDot(cx, cy, size * 1.2, '#ffffff', 0.55);
    ctx.save();
    ctx.translate(cx, cy);
    // Wings
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    [-1, 1].forEach((sgn) => {
        ctx.save();
        ctx.rotate(sgn * (0.45 + Math.sin(t * 9) * 0.18));
        ctx.beginPath();
        ctx.ellipse(sgn * size * 0.85, -size * 0.1, size * 0.6, size * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    });
    // Halo ring
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.85, size * 0.42, size * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Star
    ctx.rotate(Math.sin(t * 3) * 0.12);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? size * 0.68 : size * 0.3;
        const a = -Math.PI / 2 + i * Math.PI / 5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    // Sparkles
    ctx.fillStyle = '#fffbeb';
    for (let i = 0; i < 4; i++) {
        const a = t * 2.2 + i * Math.PI / 2;
        const r = size * (1.15 + 0.2 * Math.sin(t * 5 + i));
        ctx.fillRect(cx + Math.cos(a) * r - 1.5, cy + Math.sin(a) * r - 1.5, 3, 3);
    }
}

function drawStars() {
    const t = performance.now() / 1000;
    stars.forEach((s) => {
        // Blinks when it is about to leave
        if (s.life < 180 && Math.floor(s.life / 6) % 2 === 0) return;
        drawAngelStar(s.x + s.w / 2, s.y + s.h / 2, 17, t);
    });
}

// Invincible hero: golden aura, halo ring and sparkles (blinking in the last two seconds)
function drawStarAura(p, back) {
    if (!(p.starTimer > 0)) return;
    if (p.starTimer < 120 && Math.floor(p.starTimer / 6) % 2 === 0) return;
    const t = performance.now() / 1000;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    if (back) {
        glowDot(cx, cy, 56 + Math.sin(t * 8) * 4, '#fde68a', 0.6);
        return;
    }
    const k = heroScaleNow * (p.big || 1);
    ctx.save();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, p.y + p.h - 52 * k, 11, 3.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    for (let i = 0; i < 4; i++) {
        const a = t * 3 + i * Math.PI / 2;
        ctx.fillRect(cx + Math.cos(a) * 30 - 2, cy + Math.sin(a) * 26 - 2, 4, 4);
    }
    ctx.restore();
}

function drawEnemies() {
    const fxLvl = DISP.gfx;
    const fxT = performance.now() / 1000;
    enemies.forEach((e) => {
        if (fxLvl >= 1) drawEnemyFX(e, fxLvl, fxT);
        ctx.save();
        ctx.translate(e.x + e.w / 2, e.y + e.h / 2);
        if (e.state === 'stunned') {
            ctx.scale(1, -1); // Retourné sur le dos !
        } else {
            ctx.scale(e.dir, 1);
        }

        if (e.type === 'carapace') {
            // Carapace verte / dorée
            ctx.fillStyle = e.state === 'sliding' ? '#38bdf8' : '#22c55e';
            ctx.beginPath();
            ctx.roundRect(-15, -12, 30, 22, 8);
            ctx.fill();
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Tête et pattes si pas en glissade
            if (e.state !== 'sliding') {
                ctx.fillStyle = '#fde047';
                ctx.fillRect(10, -6, 8, 10);
                const leg = Math.sin(e.animTimer) * 3;
                ctx.fillRect(-10, 10 + leg, 6, 6);
                ctx.fillRect(4, 10 - leg, 6, 6);
            }
        } else if (e.type === 'tonneau') {
            ctx.rotate(e.animTimer * 1.6);
            drawBarrel();
        } else if (e.type === 'tortue') {
            drawTurtle(e);
        } else if (e.type === 'crabe') {
            // Crabe blindé (devient rouge vif quand furieux)
            ctx.fillStyle = e.angry ? '#ef4444' : '#f97316';
            ctx.beginPath();
            ctx.roundRect(-16, -10, 32, 20, 6);
            ctx.fill();
            // Pinces
            ctx.fillStyle = '#fde047';
            ctx.fillRect(-19, -15, 7, 8);
            ctx.fillRect(12, -15, 7, 8);
            // Yeux
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-7, -5, 4, 4);
            ctx.fillRect(4, -5, 4, 4);
        } else if (e.type === 'roi') {
            // The main monster of the Décapsuleur mode: a big armoured crab with a bottle cap on its head
            ctx.scale(1.7, 1.6);
            ctx.fillStyle = e.hp >= 3 ? '#c2410c' : (e.hp === 2 ? '#dc2626' : '#991b1b');
            ctx.beginPath();
            ctx.roundRect(-16, -10, 32, 20, 6);
            ctx.fill();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.fillRect(-19, -15, 7, 8);
            ctx.fillRect(12, -15, 7, 8);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-7, -5, 4, 4);
            ctx.fillRect(4, -5, 4, 4);
            // The cap: a round lid with a serrated edge
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            for (let k = 0; k < 20; k++) {
                const a = k * Math.PI / 10;
                const r = k % 2 === 0 ? 8.6 : 7;
                ctx.lineTo(Math.cos(a) * r, -17 + Math.sin(a) * r * 0.6);
            }
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fffbeb';
            ctx.stroke();
            ctx.fillStyle = '#fffbeb';
            ctx.fillRect(-2.5, -18.5, 5, 2.4);
        } else {
            // Sphère bondissante violette
            ctx.fillStyle = '#a855f7';
            ctx.beginPath();
            ctx.arc(0, 0, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#f3e8ff';
            ctx.lineWidth = 2;
            ctx.stroke();
            // Oeil central
            ctx.fillStyle = '#fde047';
            ctx.fillRect(2, -4, 6, 6);
        }

        ctx.restore();
        if (e.type === 'roi') {
            // Blows left before it flips: three pips above its head
            for (let k = 0; k < 3; k++) {
                ctx.fillStyle = k < e.hp ? '#fb923c' : 'rgba(15, 23, 42, 0.7)';
                ctx.fillRect(e.x + e.w / 2 - 15 + k * 11, e.y - 22, 8, 5);
                ctx.strokeStyle = '#fffbeb';
                ctx.lineWidth = 1;
                ctx.strokeRect(e.x + e.w / 2 - 15 + k * 11, e.y - 22, 8, 5);
            }
        }
    });
}

// Frantic hammer: a wooden mallet with an iron head. angle 0 = pointing forward, negative = raised.
function drawMallet(angle, scale = 1) {
    ctx.save();
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-4, -2.5, 38, 5);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-4, -2.5, 38, 1.6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(28, -10, 18, 20);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(28, 5, 18, 5);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(28, -10, 5, 20);
    ctx.fillRect(41, -10, 5, 20);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(28, -10, 18, 20);
    ctx.restore();
}
function drawHammers() {
    const t = performance.now() / 1000;
    hammers.forEach((h) => {
        // Blinks when it is about to leave
        if (h.life < 180 && Math.floor(h.life / 6) % 2 === 0) return;
        const cx = h.x + h.w / 2;
        const cy = h.y + h.h / 2;
        glowDot(cx, cy, 36 + Math.sin(t * 7) * 4, '#fb923c', 0.5);
        ctx.save();
        ctx.translate(cx - 10, cy + 8);
        drawMallet(-0.9 + Math.sin(t * 6) * 0.25, 0.75);
        ctx.restore();
        ctx.fillStyle = '#fff7ed';
        for (let i = 0; i < 3; i++) {
            const a = t * 2.6 + i * 2.09;
            ctx.fillRect(cx + Math.cos(a) * 22 - 1.5, cy + Math.sin(a) * 20 - 1.5, 3, 3);
        }
    });
}
// The hammer in the hands of a hero: raised, struck, raised again, every SWING_FRAMES
function drawHeroHammer(p) {
    if (!(p.hammerTimer > 0)) return;
    // Blinks during its last two seconds
    if (p.hammerTimer < 120 && Math.floor(p.hammerTimer / 6) % 2 === 0) return;
    const ph = hammerPhase(p);
    let a;
    if (p.dazeTimer > 0) a = -1.4;
    else if (ph < SWING_STRIKE[0]) a = -1.1 - (ph / SWING_STRIKE[0]) * 0.9;
    else if (ph < SWING_STRIKE[1]) a = -2.0 + ((ph - SWING_STRIKE[0]) / (SWING_STRIKE[1] - SWING_STRIKE[0])) * 3.3;
    else a = 1.3 - ((ph - SWING_STRIKE[1]) / (SWING_FRAMES - SWING_STRIKE[1])) * 2.4;
    const k = heroScaleNow * (p.big || 1);
    ctx.save();
    ctx.translate(p.x + p.w / 2 + p.facing * 10, p.y + p.h * 0.5);
    ctx.scale(p.facing, 1);
    if (DISP.gfx >= 1 && hammerStriking(p)) glowDot(40, 8, 30, '#fb923c', 0.5);
    drawMallet(a, 0.9 + (k - 1) * 0.3);
    ctx.restore();
}
// Time left with the hammer (and, in a duel, with the star), under the top banner
function drawPickupBars() {
    players.forEach((p, i) => {
        if (!(p.hammerTimer > 0)) return;
        const right = teamMatch ? p.team === 1 : i === 1;
        const barW = 130;
        const x = right ? W - 100 - barW : 100;
        const y = p.starTimer > 0 ? 100 : 76;
        ctx.textAlign = right ? 'right' : 'left';
        ctx.font = 'bold 11px "Press Start 2P", monospace';
        ctx.fillStyle = '#fdba74';
        ctx.fillText(`MARTEAU ${Math.ceil(p.hammerTimer / 60)} s`, right ? W - 100 : 100, y);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(x - 1, y + 6, barW + 2, 9);
        ctx.fillStyle = p.hammerTimer < 120 ? '#f87171' : '#fb923c';
        ctx.fillRect(x, y + 7, barW * p.hammerTimer / HAMMER_FRAMES, 7);
    });
}

function drawCoinsAndFX() {
    drawStars();
    drawHammers();
    // Pièces
    coins.forEach((c) => {
        // A coin about to vanish blinks
        if (c.life !== undefined && c.life < 120 && Math.floor(c.life / 6) % 2 === 0) return;
        const offsetY = Math.sin(c.bob) * 3;
        if (DISP.gfx >= 1) glowDot(c.x + c.w / 2, c.y + c.h / 2 + offsetY, DISP.gfx >= 2 ? 28 : 18, '#fbbf24', 0.4);
        const big = c.value > 1;
        ctx.fillStyle = big ? '#f97316' : '#fbbf24';
        ctx.beginPath();
        ctx.ellipse(c.x + c.w / 2, c.y + c.h / 2 + offsetY, big ? 16 : 9, big ? 19 : 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = big ? '#fff7ed' : '#fef08a';
        ctx.lineWidth = big ? 3 : 2;
        ctx.stroke();
        if (big) {
            // The cap of the main monster: a big coin worth several points
            ctx.fillStyle = '#fff7ed';
            ctx.font = 'bold 14px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(String(c.value), c.x + c.w / 2, c.y + c.h / 2 + offsetY + 6);
        }
    });

    // Particules (additives au niveau flamboyant)
    ctx.save();
    if (DISP.gfx >= 2) ctx.globalCompositeOperation = 'lighter';
    particles.forEach((pt) => {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    });
    ctx.restore();

    // Textes flottants
    floatingTexts.forEach((ft) => {
        ctx.font = 'bold 11px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x + 16, ft.y);
    });
}

function drawHUD() {
    if (teamMatch) { drawTeamHUD(); drawPickupBars(); return; }
    if (quest) { drawQuestHUD(); return; }
    // Bandeau HUD supérieur semi-transparent
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, 0, W, 56);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 56); ctx.lineTo(W, 56); ctx.stroke();

    const p1 = players[0];
    const p2 = players[1];

    // HUD Joueur 1 (Gauche)
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px "Press Start 2P", monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`${p1.name} • ${p1.hero.name}`, 18, 22);

    ctx.font = 'bold 13px "Press Start 2P", monospace';
    ctx.fillStyle = '#fde047';
    if (!(cupMatch && cupMatch.champion)) ctx.fillText(`PTS: ${p1.score}/${TARGET_SCORE}`, 18, 44);

    // Cœurs J1
    const hearts1 = heartsStr(p1.hearts);
    ctx.fillStyle = '#fb7185';
    ctx.fillText(hearts1, 175, 44);

    // Indicateur d'arène au centre
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px "Press Start 2P", monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(currentLevel.name.toUpperCase(), W / 2, 22);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`POW: ${powBlock.charges}` + (S.gameSpeed !== 1 ? `  ×${Math.round(S.gameSpeed * 10) / 10}` : ''), W / 2, 43);

    // HUD Joueur 2 / IA (Droite)
    ctx.textAlign = 'right';
    ctx.font = 'bold 11px "Press Start 2P", monospace';
    ctx.fillStyle = '#fb7185';
    ctx.fillText(`${p2.hero.name} • ${p2.name}`, W - 18, 22);

    ctx.font = 'bold 13px "Press Start 2P", monospace';
    ctx.fillStyle = '#fde047';
    if (!p2.boss) ctx.fillText(`PTS: ${p2.score}/${TARGET_SCORE}`, W - 18, 44);

    const hearts2 = p2.boss ? `COURONNES ${Math.max(0, p2.hearts)}` : heartsStr(p2.hearts);
    ctx.fillStyle = '#fb7185';
    ctx.fillText(hearts2, W - 175, 44);

    // Angelic star: time left, for each invincible player
    players.forEach((p, i) => {
        if (!(p.starTimer > 0)) return;
        const left = p.starTimer / STAR_FRAMES;
        const barW = 130;
        const right = i === 1;
        const x = right ? W - 100 - barW : 100;
        ctx.textAlign = right ? 'right' : 'left';
        ctx.font = 'bold 11px "Press Start 2P", monospace';
        ctx.fillStyle = '#fde68a';
        ctx.fillText(`ÉTOILE ${Math.ceil(p.starTimer / 60)} s`, right ? W - 100 : 100, 76);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(x - 1, 82, barW + 2, 9);
        ctx.fillStyle = p.starTimer < 120 ? '#f87171' : '#fbbf24';
        ctx.fillRect(x, 83, barW * left, 7);
    });
    drawPickupBars();
}

/**
 * Caméra : vue entière, zoom qui suit le joueur local, ou écran partagé (duel local à deux)
 */
function currentView() {
    return VIEWS.find((v) => v.id === DISP.view) || VIEWS[0];
}
function followedPlayers() {
    if (teamMatch) {
        const humans = players.filter((p) => !p.isAI);
        return humans.length ? humans : players;
    }
    if (onlineRole === 'guest') return [players[1]];
    if (quest) return players.filter((p) => !(p.out > 0));
    if (cupMatch) return players.filter((p) => !p.isAI);
    if (onlineRole === 'host' || selectedMode === 'ai') return [players[0]];
    return players;
}
function drawWorld() {
    drawBackgroundAndArena();
    if (teamMatch) drawTeamObjects();
    drawCoinsAndFX();
    drawEnemies();
    if (quest) drawQuestObjects();
    players.forEach((p) => { if (!(p.out > 0)) drawHero(p); });
    if (teamMatch) drawTeamTop();
}
// Camera of each viewport of the last frame, read by the on-screen tutorial (js/guide.js)
let frameCameras = [];

function drawViewport(x0, y0, vw, vh, fx, fy, zoom, shakeX, shakeY) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, vw, vh);
    ctx.clip();
    const halfW = vw / zoom / 2;
    const halfH = vh / zoom / 2;
    const cx = Math.min(W - halfW, Math.max(halfW, fx));
    const cy = Math.min(H - halfH, Math.max(halfH, fy));
    frameCameras.push({ x0, y0, vw, vh, cx, cy, zoom });
    ctx.translate(x0 + vw / 2 + shakeX, y0 + vh / 2 + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
    drawWorld();
    if (DISP.gfx >= 2) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawVignette(x0, y0, vw, vh);
    }
    if (teamMatch) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawTeamArrows(x0, y0, vw, vh, cx, cy, zoom);
    }
    ctx.restore();
}
function renderFrame() {
    updateHeroScale();
    // Two players on a touch screen: the second set of buttons comes out
    document.body.classList.toggle('duo', !onlineRole && players.some((p) => !p.isAI && (teamMatch || race ? p.ctrl === 'j2' : p.id === 2)));
    if (race) { drawRace(); return; }
    const view = currentView();
    const sx = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
    const sy = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
    frameCameras = [];
    if (view.id === 'full' || !players.length) {
        frameCameras.push({ x0: 0, y0: 0, vw: W, vh: H, cx: W / 2, cy: H / 2, zoom: 1 });
        ctx.save();
        ctx.translate(sx, sy);
        drawWorld();
        if (DISP.gfx >= 2) drawVignette(-10, -10, W + 20, H + 20);
        drawHUD();
        ctx.restore();
        return;
    }
    const duo = teamMatch ? players.filter((p) => !p.isAI) : players;
    const split = view.id === 'split' && (teamMatch ? duo.length === 2 : (quest || cupMatch ? players.every((p) => !p.isAI) : selectedMode === '2p')) && !onlineRole && duo.length === 2;
    if (split) {
        // Côte à côte en paysage, l'un au-dessus de l'autre en portrait
        const side = window.innerWidth >= window.innerHeight;
        const z = Math.max(1, view.zoom);
        duo.forEach((p, i) => {
            const fx = p.x + p.w / 2;
            const fy = p.y + p.h / 2;
            if (side) drawViewport(i * (W / 2), 0, W / 2, H, fx, fy, z, sx, sy);
            else drawViewport(0, i * (H / 2), W, H / 2, fx, fy, z, sx, sy);
        });
        ctx.fillStyle = '#0b0f19';
        if (side) ctx.fillRect(W / 2 - 2, 0, 4, H);
        else ctx.fillRect(0, H / 2 - 2, W, 4);
    } else {
        const group = followedPlayers().filter(Boolean);
        if (!group.length) return;
        const fx = group.reduce((a, p) => a + p.x + p.w / 2, 0) / group.length;
        const fy = group.reduce((a, p) => a + p.y + p.h / 2, 0) / group.length;
        let z = view.zoom;
        if (group.length > 1) {
            // Deux joueurs suivis : on dézoome tant qu'ils sont éloignés
            const xs = group.map((p) => p.x);
            const ys = group.map((p) => p.y);
            const spanX = Math.max(...xs) - Math.min(...xs);
            const spanY = Math.max(...ys) - Math.min(...ys);
            z = Math.max(1, Math.min(z, W / (spanX + 320), H / (spanY + 260)));
        }
        drawViewport(0, 0, W, H, fx, fy, z, sx, sy);
    }
    drawHUD();
}

/**
 * Boucle principale de jeu : simulation à pas fixe (60 pas par seconde) quel que soit
 * le taux de rafraîchissement de l'écran, puis rendu.
 */
let lastTs = 0;
let accMs = 0;
let snapDirty = false;

function stepSim() {
    pollPads();
    if (onlineRole === 'guest') {
        // L'invité ne simule rien : il envoie ses touches et affiche l'état reçu
        if (gameState === 'playing') sendGuestInput();
        updateEffectsOnly();
        return;
    }
    if (gameState !== 'playing') {
        // After a victory the shake and the particles must still die down
        if (gameState === 'gameover') updateEffectsOnly();
        return;
    }
    frameCount++;
    if (race) { raceStep(); snapDirty = true; return; }
    trackRecordRound();

    // Apparition périodique des ennemis (selon les réglages) ; fewer monsters in team modes.
    // Coins no longer appear by themselves: a beaten monster releases one (spawnCoinFromPipe).
    const pace = teamMatch ? 2 : (quest ? (quest.boss ? 2.5 : 0.7) : 1);
    if (maxEnemiesNow() && !(quest && quest.maxEnemies === 0)
        && frameCount % Math.max(30, Math.round(currentLevel.spawnInterval * pace / S.spawnRate)) === 0) {
        spawnEnemy();
    }
    // The angelic star is rare: a draw every 5 seconds after the first 20 seconds, never twice at once
    if (!teamMatch && !(quest && quest.boss) && S.starRate > 0 && frameCount > 1200 && frameCount % 300 === 0 && !stars.length
        && !players.some((p) => p.starTimer > 0) && Math.random() < 0.13 * S.starRate) {
        spawnStar();
    }
    // The frantic hammer: a draw every 5 seconds after the first 15 seconds, one at a time; in the team modes
    // only where the rules call for it (monsters to crush)
    if (S.hammerRate > 0 && !(quest && quest.boss) && frameCount > 900 && frameCount % 300 === 0 && !hammers.length && (!teamMatch || teamMatch.hammer)
        && !players.some((p) => p.hammerTimer > 0) && Math.random() < 0.12 * S.hammerRate) {
        spawnHammer();
    }

    updatePlayers();
    updateHammerBlows();
    updateEnemies();
    updateCoinsAndParticles();
    if (teamMatch && gameState === 'playing') teamStep();
    if (quest) questStep();
    if (cupMatch) cupStep();

    snapDirty = true;
}

let haltDrawn = false;

function gameLoop(ts) {
    if (typeof ts !== 'number') ts = performance.now();
    updateNetPause();
    if (matchHalted()) {
        // Paused: nothing is simulated or redrawn, and no time is caught up afterwards
        lastTs = ts;
        accMs = 0;
        // One still frame when the freeze begins, so that nobody is caught in a blink
        if (!haltDrawn && Salle.isOpen()) {
            const shake = screenShake;
            screenShake = 0;
            renderFrame();
            screenShake = shake;
            haltDrawn = true;
        }
        animationFrameId = requestAnimationFrame(gameLoop);
        return;
    }
    haltDrawn = false;
    if (!lastTs) lastTs = ts;
    accMs += Math.min(100, ts - lastTs);
    lastTs = ts;
    // Vitesse du jeu : multiplie le nombre de pas de simulation par seconde (60 pas à ×1)
    const stepMs = 1000 / (60 * (S.gameSpeed || 1));
    let steps = 0;
    while (accMs >= stepMs && steps < 8) {
        stepSim();
        accMs -= stepMs;
        steps++;
    }
    if (steps === 8) accMs = 0;
    // En ligne, l'hôte n'envoie l'état qu'une fois par image, quelle que soit la vitesse
    if (snapDirty && onlineRole === 'host') { sendSnapshot(); }
    snapDirty = false;

    renderFrame();

    animationFrameId = requestAnimationFrame(gameLoop);
}

/**
 * ============================================================================
 * ÉVÉNEMENTS DES BOUTONS DE NAVIGATION
 * ============================================================================
 */
document.getElementById('btn-start-match').onclick = startMatch;
document.getElementById('btn-rematch').onclick = () => {
    if (quest) startStage(quest.index);
    else if (cupMatch) cupGo();
    else if (teamMatch || race) startTeamMatch();
    else startMatch();
};

document.getElementById('btn-next-arena').onclick = () => {
    if (quest) { startStage(Math.min(ADV_STAGES.length - 1, quest.index + 1)); return; }
    if (cupMatch) { backToCup(); return; }
    if (selectedLevelIndex >= 0) selectedLevelIndex = (currentLevelIndex + 1) % LEVELS.length;
    startMatch();
};

// fromPeer is true when the other side asked: do not answer back
const returnToSetup = (fromPeer) => {
    if (fromPeer !== true) {
        if (onlineRole === 'host') net.send({ t: 'back' });
        else if (onlineRole === 'guest' && gameState !== 'menu') net.send({ t: 'lobby' });
    }
    hostPaused = false;
    showNetBanner('');
    evQueue = [];
    gameState = 'menu';
    teamMatch = null;
    race = null;
    cupMatch = null;
    quest = null;
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    SUB_SCREENS.forEach((id) => document.getElementById(id).classList.add('hidden'));
    document.getElementById('game-screen').classList.add('hidden');
    document.getElementById('victory-overlay').classList.add('hidden');
    document.getElementById('btn-menu-return').classList.add('hidden');
    document.getElementById('setup-screen').classList.remove('hidden');
    renderSetupUI();
};

document.getElementById('btn-back-setup').onclick = () => {
    if (quest) { backToAdventure(); return; }
    if (cupMatch) { backToCup(); return; }
    const team = !!(teamMatch || race);
    returnToSetup();
    if (team) openTeamSetup();
};
// Leaving a match in progress asks first
document.getElementById('btn-menu-return').onclick = async () => {
    if (gameState === 'playing') {
        releaseHeldInputs();
        // Let a gamepad press be seen by the common menu before its dialog opens
        await new Promise((resolve) => setTimeout(resolve, 60));
        const yes = await Salle.confirm('Revenir au menu principal ?\nLa manche en cours (scores et cœurs) sera perdue et ne comptera dans aucun record.', { ok: 'Abandonner la manche', cancel: 'Continuer' });
        if (!yes) return;
    }
    returnToSetup();
};

function renderMuteButton() {
    const silent = audio.muted || audio.level <= 0;
    document.getElementById('mute-icon').textContent = silent ? '🔇' : '🔊';
    document.getElementById('mute-label').textContent = audio.muted ? 'Son : Coupé' : (silent ? 'Son : Volume à 0' : 'Son : Activé');
}
document.getElementById('btn-mute').onclick = () => {
    audio.toggleMute();
    renderMuteButton();
};
renderMuteButton();
