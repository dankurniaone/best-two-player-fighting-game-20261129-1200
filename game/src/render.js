// Ember Clash — canvas renderer. Draws the arena, the fighters, the HUD and
// every screen. All art is drawn here in code: no image files, no borrowed art.
'use strict';

EC.render = (function () {
  var W = EC.ARENA.width;
  var H = EC.ARENA.height;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground(ctx, t) {
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1b1035');
    sky.addColorStop(0.55, '#57244a');
    sky.addColorStop(0.8, '#c65b39');
    sky.addColorStop(1, '#2a1420');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun.
    var sun = ctx.createRadialGradient(480, 300, 10, 480, 300, 190);
    sun.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
    sun.addColorStop(0.5, 'rgba(255, 140, 60, 0.55)');
    sun.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = sun;
    ctx.beginPath(); ctx.arc(480, 300, 190, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd678';
    ctx.beginPath(); ctx.arc(480, 300, 62, 0, Math.PI * 2); ctx.fill();

    // Distant rooftops.
    ctx.fillStyle = '#241231';
    var bx = 0;
    while (bx < W) {
      var bw = 70 + ((bx * 37) % 60);
      var bh = 90 + ((bx * 53) % 80);
      ctx.fillRect(bx, EC.ARENA.floor - 150 - bh + 110, bw, bh + 40);
      bx += bw + 8;
    }
    // Paper lanterns swaying. Kept clear of the centre so they never cover
    // the timer or the title text.
    for (var i = 0; i < 4; i++) {
      var lx = [100, 300, 660, 860][i];
      var sway = Math.sin(t / 40 + i * 1.7) * 5;
      ctx.strokeStyle = '#3a2030';
      ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx + sway, 52); ctx.stroke();
      ctx.fillStyle = i % 2 ? '#ff5a4e' : '#ffb347';
      ctx.beginPath(); ctx.ellipse(lx + sway, 70, 16, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 220, 120, 0.85)';
      ctx.fillRect(lx + sway - 8, 62, 16, 3);
    }

    // Floor.
    var fl = ctx.createLinearGradient(0, EC.ARENA.floor, 0, H);
    fl.addColorStop(0, '#4a2c4f');
    fl.addColorStop(1, '#241126');
    ctx.fillStyle = fl;
    ctx.fillRect(0, EC.ARENA.floor, W, H - EC.ARENA.floor);
    ctx.fillStyle = 'rgba(255, 210, 63, 0.25)';
    ctx.fillRect(0, EC.ARENA.floor, W, 3);
    // Floor planks.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (var p = 0; p < 8; p++) {
      ctx.beginPath(); ctx.moveTo(p * 130, EC.ARENA.floor + 4); ctx.lineTo(p * 130 - 40, H); ctx.stroke();
    }
  }

  // One fighter, drawn as a stylised animal brawler. `f` is engine state.
  function drawFighter(ctx, f, t) {
    var d = f.def;
    var x = f.x;
    var y = f.y;
    var dir = f.facing;
    var bob = f.state === 'idle' ? Math.sin(t / 18 + f.x) * 2 : 0;
    var crouch = f.state === 'block' ? 8 : 0;
    var flash = f.flash > 0 && (t % 6 < 3);

    ctx.save();
    ctx.translate(x, y - crouch);
    if (f.state === 'down') {
      ctx.rotate(dir * Math.PI / 2 * 0.9);
      ctx.translate(0, -6);
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, crouch + 2, 34, 8, 0, 0, Math.PI * 2); ctx.fill();

    var bodyCol = flash ? '#ffffff' : d.body;
    var darkCol = flash ? '#dddddd' : d.dark;
    var lightCol = flash ? '#ffffff' : d.light;

    // Legs.
    ctx.fillStyle = darkCol;
    var legSwing = f.state === 'walk' ? Math.sin(t / 5) * 10 : 0;
    var airTuck = f.onGround ? 0 : 14;
    ctx.fillRect(-16 + legSwing, -34 - airTuck, 12, 34 + airTuck);
    ctx.fillRect(4 - legSwing, -34 - airTuck, 12, 34 + airTuck);
    // Tail (fox / crane / frog / rhino each get their own silhouette).
    ctx.fillStyle = lightCol;
    if (d.id === 'raka') {
      ctx.beginPath(); ctx.moveTo(-dir * 14, -66); ctx.quadraticCurveTo(-dir * 52, -70, -dir * 46, -38); ctx.quadraticCurveTo(-dir * 26, -44, -dir * 14, -52); ctx.closePath(); ctx.fill();
    } else if (d.id === 'bima') {
      ctx.beginPath(); ctx.moveTo(-dir * 16, -60); ctx.lineTo(-dir * 34, -58); ctx.lineTo(-dir * 18, -40); ctx.closePath(); ctx.fill();
    } else if (d.id === 'sari') {
      ctx.beginPath(); ctx.moveTo(-dir * 14, -70); ctx.quadraticCurveTo(-dir * 44, -96, -dir * 58, -72); ctx.quadraticCurveTo(-dir * 34, -66, -dir * 14, -56); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(-dir * 22, -52, 10, 0, Math.PI * 2); ctx.fill();
    }

    // Body.
    ctx.fillStyle = bodyCol;
    rr(ctx, -22, -92, 44, 62, 14);
    ctx.fill();
    ctx.fillStyle = lightCol;
    rr(ctx, -14, -84, 28, 34, 10);
    ctx.fill();

    // Arms — pose by state.
    var armAngle = 0;
    var armLen = 30;
    if (f.state === 'punch') armAngle = -0.1;
    else if (f.state === 'kick') armAngle = 0.5;
    else if (f.state === 'block') armAngle = 1.2;
    else if (f.state === 'hurt') armAngle = -0.7;
    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    // Back arm.
    ctx.beginPath(); ctx.moveTo(-dir * 8, -78); ctx.lineTo(-dir * 8 + dir * -14, -58); ctx.stroke();
    // Front arm.
    ctx.beginPath(); ctx.moveTo(dir * 10, -78); ctx.lineTo(dir * 10 + dir * (Math.cos(armAngle) * armLen), -78 + Math.sin(armAngle) * armLen - 6); ctx.stroke();
    ctx.fillStyle = lightCol;
    ctx.beginPath(); ctx.arc(dir * 10 + dir * (Math.cos(armAngle) * armLen), -78 + Math.sin(armAngle) * armLen - 6, 8, 0, Math.PI * 2); ctx.fill();

    // Kicking leg.
    if (f.state === 'kick') {
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(dir * 6, -34); ctx.lineTo(dir * 52, -58); ctx.stroke();
    }

    // Head.
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.arc(dir * 4, -108, 24, 0, Math.PI * 2); ctx.fill();
    // Ears / horn / crest per fighter.
    ctx.fillStyle = darkCol;
    if (d.id === 'raka') {
      ctx.beginPath(); ctx.moveTo(dir * 4 - 16, -124); ctx.lineTo(dir * 4 - 20, -146); ctx.lineTo(dir * 4 - 2, -130); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(dir * 4 + 12, -126); ctx.lineTo(dir * 4 + 20, -146); ctx.lineTo(dir * 4 + 24, -122); ctx.closePath(); ctx.fill();
    } else if (d.id === 'bima') {
      ctx.beginPath(); ctx.moveTo(dir * 18, -122); ctx.lineTo(dir * 34, -138); ctx.lineTo(dir * 26, -116); ctx.closePath(); ctx.fill();
    } else if (d.id === 'sari') {
      ctx.fillStyle = d.accent;
      ctx.beginPath(); ctx.moveTo(dir * 4 - 4, -130); ctx.quadraticCurveTo(dir * 4 - 26, -152, dir * 4 - 34, -140); ctx.quadraticCurveTo(dir * 4 - 14, -134, dir * 4 - 4, -126); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(dir * 4 - 12, -130, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(dir * 4 + 12, -130, 6, 0, Math.PI * 2); ctx.fill();
    }
    // Muzzle / face.
    ctx.fillStyle = lightCol;
    ctx.beginPath(); ctx.ellipse(dir * 16, -100, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
    // Eye.
    ctx.fillStyle = '#14101c';
    var eyeY = f.state === 'hurt' ? -112 : -114;
    ctx.beginPath(); ctx.arc(dir * 12, eyeY, f.state === 'hurt' ? 2.5 : 4, 0, Math.PI * 2); ctx.fill();
    if (f.state === 'block') {
      ctx.fillStyle = 'rgba(159, 232, 255, 0.5)';
      ctx.beginPath(); ctx.arc(dir * 26, -96, 26, -1.2, 1.2); ctx.fill();
    }
    // Special glow.
    if (f.state === 'special') {
      ctx.strokeStyle = d.accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -70, 52 + Math.sin(t / 4) * 4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHealthBar(ctx, x, y, w, hp, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 3, y - 3, w + 6, 26, 6); ctx.fill();
    ctx.fillStyle = '#3a0d0d';
    rr(ctx, x, y, w, 20, 4); ctx.fill();
    var fw = Math.max(0, w * hp / 100);
    var grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#ffb347');
    grad.addColorStop(0.5, color);
    grad.addColorStop(1, '#7ee081');
    ctx.fillStyle = grad;
    if (flip) { rr(ctx, x + w - fw, y, fw, 20, 4); }
    else { rr(ctx, x, y, fw, 20, 4); }
    ctx.fill();
    if (hp <= 25) {
      ctx.fillStyle = 'rgba(255,60,60,' + (0.4 + 0.4 * Math.sin(Date.now() / 150)) + ')';
      rr(ctx, x, y, w, 20, 4); ctx.fill();
    }
  }

  function drawMeter(ctx, x, y, w, meter, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 2, y - 2, w + 4, 12, 5); ctx.fill();
    ctx.fillStyle = '#101830';
    rr(ctx, x, y, w, 8, 4); ctx.fill();
    var fw = Math.max(0, w * meter / 100);
    ctx.fillStyle = meter >= 50 ? color : '#5a6b8a';
    if (flip) rr(ctx, x + w - fw, y, fw, 8, 4); else rr(ctx, x, y, fw, 8, 4);
    ctx.fill();
  }

  function drawHUD(ctx, match) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Names.
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(match.p1.def.name + ' — ' + match.p1.def.title, 30, 34);
    ctx.textAlign = 'right';
    ctx.fillText(match.p2.def.title + ' — ' + match.p2.def.name, W - 30, 34);
    // Health bars.
    drawHealthBar(ctx, 30, 44, 360, match.p1.hp, '#ff5a4e', false);
    drawHealthBar(ctx, W - 30 - 360, 44, 360, match.p2.hp, '#4da3ff', true);
    // Round pips.
    for (var i = 0; i < EC.ARENA.roundsToWin; i++) {
      ctx.fillStyle = i < match.p1.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(44 + i * 24, 86, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < match.p2.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(W - 44 - i * 24, 86, 8, 0, Math.PI * 2); ctx.fill();
    }
    // Timer.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, W / 2 - 42, 40, 84, 52, 8); ctx.fill();
    ctx.fillStyle = match.timer <= 10 ? '#ff5a4e' : '#fff';
    ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.ceil(Math.max(0, match.timer))), W / 2, 78);
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('ROUND ' + match.round, W / 2, 108);
    // Meters (drawn first, labels below them so nothing is painted over).
    drawMeter(ctx, 30, 104, 160, match.p1.meter, '#ffd23f', false);
    drawMeter(ctx, W - 30 - 160, 104, 160, match.p2.meter, '#ffd23f', true);
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cfe3ff';
    ctx.fillText('SPECIAL [H] ' + (match.p1.meter >= 50 ? 'READY!' : Math.floor(match.p1.meter) + '%'), 30, 128);
    ctx.textAlign = 'right';
    ctx.fillText((match.p2.meter >= 50 ? 'READY! ' : Math.floor(match.p2.meter) + '% ') + 'SPECIAL [;]', W - 30, 128);
  }

  function drawControlsBar(ctx) {
    ctx.fillStyle = 'rgba(10, 8, 20, 0.72)';
    ctx.fillRect(0, H - 34, W, 34);
    ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#e8e0ff';
    ctx.textAlign = 'center';
    ctx.fillText('P1  A/D move · W jump · S block · F punch · G kick · H special      |      P2  ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special      |      M mute · R rematch', W / 2, H - 12);
  }

  function drawSparks(ctx, match) {
    for (var i = 0; i < match.sparks.length; i++) {
      var s = match.sparks[i];
      ctx.globalAlpha = Math.max(0, s.life / 24);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 4, s.y - 4, 8, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    for (var j = 0; j < match.projectiles.length; j++) {
      var pr = match.projectiles[j];
      ctx.fillStyle = pr.owner.def.accent;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function bigText(ctx, text, y, size, color, stroke) {
    ctx.font = 'bold ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = stroke || 'rgba(20,8,20,0.9)';
    ctx.strokeText(text, W / 2, y);
    ctx.fillStyle = color;
    ctx.fillText(text, W / 2, y);
  }

  function drawTitle(ctx, t, sel) {
    ctx.textAlign = 'center';
    bigText(ctx, 'EMBER CLASH', 165, 84, '#ffd23f');
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('Four spirits. One arena. Two players, one keyboard.', W / 2, 208);
    // Fighter parade, drawn slightly smaller so the text above stays clear.
    for (var i = 0; i < EC.FIGHTERS.length; i++) {
      var d = EC.FIGHTERS[i];
      var fx = 180 + i * 200;
      var fake = { def: d, x: fx, y: EC.ARENA.floor - 15, facing: 1, state: 'idle', stateT: 0, flash: 0, onGround: true };
      ctx.save();
      ctx.translate(fx, EC.ARENA.floor - 15);
      ctx.scale(0.75, 0.75);
      ctx.translate(-fx, -(EC.ARENA.floor - 15));
      drawFighter(ctx, fake, t + i * 30);
      ctx.restore();
      ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(d.name, fx, EC.ARENA.floor - 2);
      ctx.font = '14px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = d.light;
      ctx.fillText(d.title, fx, EC.ARENA.floor + 18);
    }
    var blink = (t % 60) < 38;
    if (blink) {
      ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('PRESS ENTER TO FIGHT', W / 2, 252);
    }
    // A dark panel keeps the small print readable over the bright sun.
    ctx.fillStyle = 'rgba(10, 6, 16, 0.55)';
    rr(ctx, 180, 266, 600, 88, 10);
    ctx.fill();
    ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#cfc4e8';
    ctx.fillText('P1: A/D move · W jump · S block · F punch · G kick · H special', W / 2, 288);
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special', W / 2, 312);
    ctx.fillStyle = '#cfc4e8';
    ctx.fillText('Best of 3 rounds · 60 second timer · first to 2 round wins takes the arena', W / 2, 340);
  }

  function drawSelect(ctx, sel) {
    ctx.textAlign = 'center';
    bigText(ctx, 'CHOOSE YOUR FIGHTER', 110, 44, '#fff');
    for (var i = 0; i < EC.FIGHTERS.length; i++) {
      var d = EC.FIGHTERS[i];
      var cx = 130 + i * 230;
      var cy = 150;
      var isP1 = sel.p1 === i;
      var isP2 = sel.p2 === i;
      ctx.fillStyle = isP1 || isP2 ? 'rgba(255,210,63,0.16)' : 'rgba(0,0,0,0.35)';
      rr(ctx, cx - 100, cy - 30, 200, 250, 12); ctx.fill();
      ctx.strokeStyle = isP1 ? '#ff5a4e' : isP2 ? '#4da3ff' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = isP1 || isP2 ? 4 : 2;
      rr(ctx, cx - 100, cy - 30, 200, 250, 12); ctx.stroke();
      var fake = { def: d, x: cx, y: 300, facing: 1, state: 'idle', stateT: 0, flash: 0, onGround: true };
      drawFighter(ctx, fake, sel.t + i * 25);
      ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(d.name, cx, 344);
      ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = d.light;
      ctx.fillText(d.title, cx, 366);
      ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#e8e0ff';
      ctx.fillText(d.special.name + ' — ' + d.special.damage + ' dmg', cx, 390);
      ctx.fillStyle = isP1 ? '#ff8a7a' : '#8fb8ff';
      ctx.font = 'bold 14px "Trebuchet MS", Verdana, sans-serif';
      if (isP1) ctx.fillText('◀ P1 ▶  [F to lock]', cx, 140);
      if (isP2) ctx.fillText('◀ P2 ▶  [K to lock]', cx, 158);
    }
    ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#cfc4e8';
    ctx.fillText('P1 cycles with A / D and locks with F — P2 cycles with ← / → and locks with K — ENTER starts the fight', W / 2, 470);
  }

  function drawFight(ctx, match, t) {
    ctx.save();
    if (match.shake > 0) ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
    drawFighter(ctx, match.p1, t);
    drawFighter(ctx, match.p2, t);
    drawSparks(ctx, match);
    ctx.restore();
    drawHUD(ctx, match);
    if (match.phase === 'intro' || (match.phase === 'fight' && match.messageT < 50)) {
      bigText(ctx, match.phase === 'intro' ? 'ROUND ' + match.round : 'FIGHT!', 250, 64, '#ffd23f');
    }
    if (match.phase === 'roundEnd') {
      ctx.fillStyle = 'rgba(10,6,16,0.55)';
      ctx.fillRect(0, 180, W, 120);
      bigText(ctx, match.message, 250, 52, '#ffd23f');
    }
    if (match.phase === 'matchEnd') {
      ctx.fillStyle = 'rgba(10,6,16,0.6)';
      ctx.fillRect(0, 150, W, 190);
      bigText(ctx, 'K.O.!', 220, 72, '#ff5a4e');
      bigText(ctx, match.winner.def.name + ' WINS THE ARENA', 290, 36, '#ffd23f');
      ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText('Final score  ' + match.p1.roundsWon + ' — ' + match.p2.roundsWon + '   ·   Press R for a rematch', W / 2, 330);
    }
  }

  return {
    draw: function (ctx, screen, match, sel, t) {
      drawBackground(ctx, t);
      if (screen === 'title') drawTitle(ctx, t, sel);
      else if (screen === 'select') drawSelect(ctx, sel);
      else drawFight(ctx, match, t);
      drawControlsBar(ctx);
    },
  };
})();
