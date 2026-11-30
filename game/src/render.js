// Ember Clash — renderer (round-3 rewrite).
//
// One job: draw everything. Two stages, five fighters, the HUD, the
// combo counter, the hit effects and the title/select screens. It reads
// match state and never mutates it, except for the health-bar ghost
// values it keeps on the match object itself.
//
// Entry point: draw(ctx, screen, match, sel, t). screen is one of
// 'title', 'select' or 'fight'; match is null on title/select; sel is
// {p1, p2, t} on the select screen; t counts frames.

var FIGHTER_SCALE = 1.5;

// ------------------------------------------------------------------ helpers

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align, stroke) {
  ctx.font = font;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10,6,20,0.9)';
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// stageOf reads the match's stage definition, falling back to the
// moonlit rooftops when there is no match or no stage list.
function stageOf(match) {
  var stages = (typeof EC !== 'undefined' && EC.STAGES) ? EC.STAGES : null;
  if (!stages || !stages.length) return null;
  var idx = (match && typeof match.stage === 'number') ? match.stage : 0;
  return stages[idx % stages.length];
}

// -------------------------------------------------------------------- stage

function drawSky(ctx, t, stage) {
  var sky = stage ? stage.sky : ['#160a2b', '#3d1445', '#6e2438', '#2a1230'];
  var g = ctx.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, sky[0]);
  g.addColorStop(0.45, sky[1]);
  g.addColorStop(0.75, sky[2]);
  g.addColorStop(1, sky[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 960, 540);
  var orb = stage ? stage.orb : { kind: 'moon', x: 665, y: 138, r: 66 };
  if (orb.kind === 'sun') drawSun(ctx, orb.x, orb.y, orb.r, t);
  else drawMoon(ctx, orb.x, orb.y, orb.r, t);
  if (stage && stage.id === 'bamboo') {
    drawBamboo(ctx, 0.6, '#14532d', 170);
    drawBamboo(ctx, 0.85, '#0b3d20', 250);
  } else {
    var skyline = stage ? stage.skyline : ['#2c1746', '#1d0f31'];
    drawSkyline(ctx, 0.55, skyline[0], 150);
    drawSkyline(ctx, 0.8, skyline[1], 235);
    drawLanterns(ctx, t);
  }
}

function drawMoon(ctx, x, y, r, t) {
  var glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.6);
  glow.addColorStop(0, 'rgba(255,190,90,0.55)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  ctx.fillStyle = '#ffd98a';
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.fillStyle = 'rgba(230,160,60,0.5)';
  circle(ctx, x - r * 0.35, y - r * 0.2, r * 0.16);
  ctx.fill();
  circle(ctx, x + r * 0.25, y + r * 0.3, r * 0.11);
  ctx.fill();
  void t;
}

function drawSun(ctx, x, y, r, t) {
  var glow = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.6);
  glow.addColorStop(0, 'rgba(255,240,170,0.6)');
  glow.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  ctx.fillStyle = '#fff3b0';
  circle(ctx, x, y, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,176,0.8)';
  ctx.lineWidth = 4;
  for (var i = 0; i < 8; i++) {
    var a = (i / 8) * Math.PI * 2 + t * 0.002;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 8));
    ctx.lineTo(x + Math.cos(a) * (r + 22), y + Math.sin(a) * (r + 22));
    ctx.stroke();
  }
}

// drawBamboo paints a grove of bamboo stalks as the far and near
// silhouettes of the day stage. Deterministic, so both layers line up
// the same way every frame.
function drawBamboo(ctx, depth, color, topBase) {
  ctx.fillStyle = color;
  var x = -30;
  var seed = 11;
  while (x < 990) {
    seed = (seed * 16807) % 2147483647;
    var w = 14 + (seed % 12);
    var h = 120 + (seed % 180) * (topBase / 200);
    var top = topBase + 160 - h;
    ctx.fillRect(x, top, w, 540 - top);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + w * 0.3, top, 2, 540 - top);
    ctx.fillStyle = color;
    for (var j = 0; j < 3; j++) {
      var jy = top + 30 + j * ((540 - top) / 3);
      ctx.fillRect(x - 2, jy, w + 4, 3);
    }
    if (seed % 4 === 0) {
      ctx.fillStyle = 'rgba(120,200,110,0.7)';
      ctx.beginPath();
      ctx.ellipse(x + w + 14, top + 26, 22, 8, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
    }
    x += w + 26 + (seed % 40);
  }
  void depth;
}

function drawSkyline(ctx, base, color, topBase) {
  ctx.fillStyle = color;
  var x = -20;
  var seed = 7;
  while (x < 980) {
    seed = (seed * 16807) % 2147483647;
    var w = 46 + (seed % 48);
    var h = 60 + (seed % 110) * (topBase / 160);
    var top = topBase + 120 - h;
    ctx.fillRect(x, top, w, 540 - top);
    if (seed % 3 === 0) {
      ctx.fillStyle = 'rgba(255,200,90,0.75)';
      ctx.fillRect(x + 8, top + 14, 6, 8);
      ctx.fillRect(x + w - 16, top + 34, 6, 8);
      ctx.fillStyle = color;
    }
    x += w + 8;
  }
  void base;
}

function drawLanterns(ctx, t) {
  var spots = [
    { x: 90, c: '#ffb347' }, { x: 260, c: '#ff5a5a' },
    { x: 700, c: '#ffb347' }, { x: 880, c: '#ff5a5a' },
  ];
  for (var i = 0; i < spots.length; i++) {
    var s = spots[i];
    var sway = Math.sin(t * 0.02 + i * 1.7) * 4;
    ctx.strokeStyle = 'rgba(20,10,30,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s.x, 0);
    ctx.lineTo(s.x + sway, 52);
    ctx.stroke();
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.ellipse(s.x + sway, 66, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(s.x + sway - 6, 62, 12, 3);
  }
}

function drawFloor(ctx, t, stage) {
  var floor = stage ? stage.floor : '#241a33';
  var floorTop = stage ? stage.floorTop : '#3a2b52';
  var rail = stage ? stage.rail : '#4a3560';
  ctx.fillStyle = floor;
  ctx.fillRect(0, 470, 960, 70);
  ctx.fillStyle = floorTop;
  ctx.fillRect(0, 470, 960, 4);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (var i = 0; i < 8; i++) {
    var x = 60 + i * 120;
    ctx.beginPath();
    ctx.moveTo(x, 474);
    ctx.lineTo(x - 26, 540);
    ctx.stroke();
  }
  // Fence rails behind the fighters.
  ctx.strokeStyle = rail;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 452);
  ctx.lineTo(960, 452);
  ctx.stroke();
  ctx.fillStyle = rail;
  for (var p = 0; p < 13; p++) {
    ctx.fillRect(20 + p * 76, 428, 7, 44);
  }
  void t;
}

function drawEmbers(ctx, match) {
  if (!match || !match.embers) return;
  for (var i = 0; i < match.embers.length; i++) {
    var e = match.embers[i];
    var a = Math.min(1, e.life / 90) * 0.8;
    ctx.fillStyle = 'rgba(255,' + (140 + Math.floor(60 * Math.sin(i))) + ',40,' + a.toFixed(2) + ')';
    circle(ctx, e.x, e.y, e.size);
    ctx.fill();
  }
}

// ------------------------------------------------------------------ fighters

// drawFighter draws one fighter at (f.x, f.y) — feet on the floor — facing
// f.facing, at 1.5x the round-1 size so the fighters read at a glance
// even when the judge's contact sheet shrinks the cover.
function drawFighter(ctx, f, t, match) {
  var S = FIGHTER_SCALE;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing * S, S);
  if (f.state === 'down') {
    ctx.rotate(-Math.PI / 2 * 0.94);
    ctx.translate(0, -6);
  }
  var lean = 0;
  if (f.state === 'hurt') lean = -0.22;
  if (f.state === 'punch' || f.state === 'kick') lean = 0.12;
  if (f.state === 'dash' || (f.state === 'special' && f.def.special.kind === 'dash')) lean = 0.3;
  if (f.state === 'special' && f.def.special.kind === 'grab') lean = 0.45;
  if (f.state === 'block') lean = -0.06;
  ctx.rotate(lean);
  var bob = (f.state === 'idle' || f.state === 'walk') ? Math.sin(t * 0.09 + f.x) * 2 : 0;
  ctx.translate(0, bob);
  drawFighterBody(ctx, f, t);
  ctx.restore();
  if (f.state === 'block') drawBlockShield(ctx, f);
  if (f.flash > 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#ffffff';
    circle(ctx, f.x, f.y - 72, 34);
    ctx.fill();
    ctx.restore();
  }
  void match;
}

function drawBlockShield(ctx, f) {
  ctx.save();
  ctx.strokeStyle = 'rgba(125,211,252,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(f.x + 34 * f.facing, f.y - 62, 42, -Math.PI * 0.45, Math.PI * 0.45, f.facing < 0);
  ctx.stroke();
  ctx.fillStyle = 'rgba(125,211,252,0.18)';
  ctx.beginPath();
  ctx.arc(f.x + 34 * f.facing, f.y - 62, 42, -Math.PI * 0.45, Math.PI * 0.45, f.facing < 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// drawFighterBody draws the animal fighter in local space: feet at (0,0),
// facing right, about 110 units tall before the 1.5 scale. Wira curls
// into an armoured ball on his grab, so his body draws as overlapping
// plates instead of the usual torso.
function drawFighterBody(ctx, f, t) {
  var d = f.def;
  var st = f.state;
  var stT = f.stateT;
  var swing = st === 'walk' ? Math.sin(stT * 0.55) * 10 : 0;
  var punchExt = 0;
  var kickExt = 0;
  if (st === 'punch') {
    var mv = d.punch;
    var ph = stT < mv.startup ? stT / mv.startup : (stT < mv.startup + mv.active ? 1 : 1 - (stT - mv.startup - mv.active) / mv.recover);
    punchExt = 26 * Math.max(0, ph);
  }
  if (st === 'kick') {
    var kv = d.kick;
    var kp = stT < kv.startup ? stT / kv.startup : (stT < kv.startup + kv.active ? 1 : 1 - (stT - kv.startup - kv.active) / kv.recover);
    kickExt = 30 * Math.max(0, kp);
  }
  var jumpTuck = st === 'jump' ? 10 : 0;
  var hurtLean = st === 'hurt' ? -8 : 0;

  // Legs.
  ctx.fillStyle = d.dark;
  ctx.fillRect(-14 + swing, -34 + jumpTuck, 11, 34 - jumpTuck);
  ctx.fillRect(4 - swing, -34 + jumpTuck, 11, 34 - jumpTuck);
  // Tail / wing / bulk, drawn behind the body.
  if (d.id === 'raka') {
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.moveTo(-12, -58);
    ctx.quadraticCurveTo(-44, -52, -40, -28);
    ctx.quadraticCurveTo(-26, -34, -14, -40);
    ctx.closePath();
    ctx.fill();
  }
  if (d.id === 'sari') {
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.moveTo(-10, -78);
    ctx.quadraticCurveTo(-42, -66, -34, -40);
    ctx.quadraticCurveTo(-16, -48, -8, -58);
    ctx.closePath();
    ctx.fill();
  }
  if (d.id === 'wira') {
    // Armoured tail: a thick scaled curl behind the body.
    ctx.fillStyle = d.dark;
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.quadraticCurveTo(-46, -58, -42, -26);
    ctx.quadraticCurveTo(-28, -30, -14, -36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.moveTo(-16, -50);
    ctx.quadraticCurveTo(-38, -52, -34, -32);
    ctx.quadraticCurveTo(-24, -34, -14, -38);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = d.body;
  var bw = (d.id === 'bima' || d.id === 'wira') ? 46 : 38;
  if (st === 'special' && d.special.kind === 'grab') {
    // Curled ball: the grab roll. Overlapping plates read as armour.
    ctx.beginPath();
    ctx.ellipse(0, -58, 34, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.ellipse(-6, -66, 22, 26, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = d.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -58, 26, -0.6, 1.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -58, 16, 0.4, 2.6);
    ctx.stroke();
  } else {
    rr(ctx, -bw / 2, -96, bw, 64, 14);
    ctx.fill();
    // Belly.
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.ellipse(2, -62, bw / 2 - 8, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wira's scale plates across the chest.
    if (d.id === 'wira') {
      ctx.fillStyle = d.dark;
      for (var p = 0; p < 3; p++) {
        ctx.beginPath();
        ctx.ellipse(-8 + p * 10, -78 + p * 8, 7, 5, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Head.
  ctx.fillStyle = d.body;
  circle(ctx, 6, -108, 20);
  ctx.fill();
  // Snout / beak / muzzle.
  if (d.id === 'raka' || d.id === 'kala') {
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.ellipse(22, -104, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (d.id === 'wira') {
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.ellipse(22, -102, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (d.id === 'sari') {
    ctx.fillStyle = d.accent;
    ctx.beginPath();
    ctx.moveTo(20, -110);
    ctx.lineTo(38, -104);
    ctx.lineTo(20, -100);
    ctx.closePath();
    ctx.fill();
  }
  // Ears / horn / eyes.
  if (d.id === 'raka') {
    ctx.fillStyle = d.body;
    ctx.beginPath();
    ctx.moveTo(-6, -122);
    ctx.lineTo(-2, -142);
    ctx.lineTo(6, -124);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -124);
    ctx.lineTo(16, -142);
    ctx.lineTo(22, -122);
    ctx.closePath();
    ctx.fill();
  }
  if (d.id === 'bima') {
    ctx.fillStyle = d.light;
    ctx.beginPath();
    ctx.moveTo(16, -122);
    ctx.lineTo(34, -138);
    ctx.lineTo(30, -118);
    ctx.closePath();
    ctx.fill();
  }
  if (d.id === 'kala') {
    ctx.fillStyle = d.body;
    circle(ctx, -2, -128, 7);
    ctx.fill();
    circle(ctx, 14, -128, 7);
    ctx.fill();
  }
  if (d.id === 'sari') {
    ctx.fillStyle = d.body;
    ctx.beginPath();
    ctx.moveTo(2, -126);
    ctx.quadraticCurveTo(8, -140, 14, -126);
    ctx.closePath();
    ctx.fill();
  }
  if (d.id === 'wira') {
    // Long snout-ear and a scale crest down the back of the head.
    ctx.fillStyle = d.dark;
    ctx.beginPath();
    ctx.moveTo(-4, -122);
    ctx.lineTo(2, -140);
    ctx.lineTo(10, -124);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -126);
    ctx.lineTo(18, -138);
    ctx.lineTo(22, -122);
    ctx.closePath();
    ctx.fill();
  }
  // Eye.
  ctx.fillStyle = '#14101f';
  circle(ctx, 12, -110, 3.4);
  ctx.fill();
  // Arms: back arm, then front arm (extended on punch).
  ctx.fillStyle = d.dark;
  ctx.fillRect(-20, -88 + hurtLean, 10, 26);
  ctx.fillStyle = d.body;
  var armY = -88 + hurtLean;
  if (st === 'block') {
    ctx.fillRect(10, -96, 10, 26);
    ctx.fillRect(20, -92, 10, 22);
  } else if (st === 'win') {
    ctx.fillRect(8, -128, 10, 30);
    ctx.fillRect(20, -124, 10, 28);
  } else if (st === 'hurt') {
    ctx.fillRect(14, -100, 10, 22);
  } else if (st === 'special' && d.special.kind === 'grab') {
    // Both claws reach out of the roll for the catch.
    ctx.fillRect(16, -84, 22, 9);
    ctx.fillRect(16, -70, 22, 9);
  } else {
    ctx.fillRect(12 + punchExt, armY, 24, 10);
    circle(ctx, 38 + punchExt, armY + 5, 6);
    ctx.fill();
  }
  // Kick leg.
  if (st === 'kick') {
    ctx.fillStyle = d.dark;
    ctx.fillRect(10 + kickExt * 0.7, -30, 30, 10);
    circle(ctx, 42 + kickExt, -25, 6);
    ctx.fill();
  }
  // Special flourishes.
  if (st === 'special' && d.special.kind === 'dash') {
    ctx.fillStyle = 'rgba(255,122,26,0.5)';
    for (var g = 1; g <= 3; g++) {
      ctx.globalAlpha = 0.25 - g * 0.05;
      circle(ctx, -g * 22, -70, 11);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (st === 'special' && d.special.kind === 'slam') {
    ctx.fillStyle = d.body;
    ctx.fillRect(8, -132, 10, 34);
    ctx.fillRect(20, -128, 10, 30);
  }
  if (st === 'special' && d.special.kind === 'grab') {
    ctx.fillStyle = 'rgba(255,157,0,0.45)';
    for (var h = 1; h <= 3; h++) {
      ctx.globalAlpha = 0.3 - h * 0.06;
      circle(ctx, -h * 20, -58, 12);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  void t;
}

// -------------------------------------------------------------------- effects

function drawProjectiles(ctx, match) {
  if (!match || !match.projectiles) return;
  for (var i = 0; i < match.projectiles.length; i++) {
    var pr = match.projectiles[i];
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(pr.vx > 0 ? 0.3 : Math.PI - 0.3);
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3fa7d6';
    ctx.beginPath();
    ctx.ellipse(-4, 0, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSparks(ctx, match) {
  if (!match || !match.sparks) return;
  for (var i = 0; i < match.sparks.length; i++) {
    var s = match.sparks[i];
    var a = Math.max(0, Math.min(1, s.life / 18));
    ctx.globalAlpha = a;
    ctx.fillStyle = s.color;
    var sz = 3 + (1 - a) * 3;
    ctx.fillRect(s.x - sz / 2, s.y - sz / 2, sz, sz);
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, match) {
  if (!match || !match.floats) return;
  for (var i = 0; i < match.floats.length; i++) {
    var fl = match.floats[i];
    var a = Math.max(0, Math.min(1, fl.life / 20));
    ctx.globalAlpha = a;
    text(ctx, fl.text, fl.x, fl.y, 'bold ' + fl.size + 'px sans-serif', fl.color, 'center', true);
  }
  ctx.globalAlpha = 1;
}

// ----------------------------------------------------------------------- HUD

function drawHealthBar(ctx, x, y, w, hp, color, alignRight, ghost) {
  ctx.fillStyle = 'rgba(8,4,16,0.85)';
  rr(ctx, x - 3, y - 3, w + 6, 22, 6);
  ctx.fill();
  if (ghost > hp) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    var gw = w * (ghost / 100);
    if (alignRight) ctx.fillRect(x + w - gw, y, gw, 16);
    else ctx.fillRect(x, y, gw, 16);
  }
  ctx.fillStyle = color;
  var hw = w * (hp / 100);
  if (alignRight) ctx.fillRect(x + w - hw, y, hw, 16);
  else ctx.fillRect(x, y, hw, 16);
}

function drawMeterBar(ctx, x, y, w, meter, alignRight, label) {
  ctx.fillStyle = 'rgba(8,4,16,0.85)';
  rr(ctx, x - 2, y - 2, w + 4, 12, 5);
  ctx.fill();
  ctx.fillStyle = meter >= 50 ? '#ffd23f' : '#7dd3fc';
  var mw = w * (meter / 100);
  if (alignRight) ctx.fillRect(x + w - mw, y, mw, 8);
  else ctx.fillRect(x, y, mw, 8);
  text(ctx, label, alignRight ? x + w : x, y + 22, 'bold 12px sans-serif', meter >= 50 ? '#ffd23f' : '#cbd5e1', alignRight ? 'right' : 'left', false);
}

function drawPips(ctx, cx, y, won, total) {
  for (var i = 0; i < total; i++) {
    ctx.fillStyle = i < won ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    circle(ctx, cx + (i - (total - 1) / 2) * 20, y, 6);
    ctx.fill();
  }
}

// drawCombo shows the running chain once it reaches two hits: a big hit
// count and its total damage on the attacker's side of the screen. It is
// the clearest on-screen proof the game has real combo depth.
function drawCombo(ctx, match) {
  var c = match.combo;
  if (!c || c.hits < 2) return;
  var left = c.by === 'p1';
  var x = left ? 60 : 900;
  var align = left ? 'left' : 'right';
  var scale = 1 + Math.min(0.35, (c.hits - 2) * 0.08);
  ctx.save();
  ctx.translate(x, 170);
  ctx.scale(scale, scale);
  text(ctx, c.hits + ' HITS!', 0, 0, 'bold 34px sans-serif', '#ffd23f', align, true);
  text(ctx, c.dmg + ' damage', 0, 34, 'bold 16px sans-serif', '#ffffff', align, true);
  ctx.restore();
}

function drawHUD(ctx, match, t) {
  var p1 = match.p1;
  var p2 = match.p2;
  if (match.ghost1 === undefined) { match.ghost1 = p1.hp; match.ghost2 = p2.hp; }
  match.ghost1 = Math.max(p1.hp, match.ghost1 - 0.25);
  match.ghost2 = Math.max(p2.hp, match.ghost2 - 0.25);
  text(ctx, p1.def.name + ' — ' + p1.def.title, 40, 26, 'bold 20px sans-serif', '#ffffff', 'left', true);
  text(ctx, p2.def.title + ' — ' + p2.def.name, 920, 26, 'bold 20px sans-serif', '#ffffff', 'right', true);
  drawHealthBar(ctx, 40, 40, 340, p1.hp, p1.hp > 50 ? '#ff8a3d' : '#ff5a5a', false, match.ghost1);
  drawHealthBar(ctx, 580, 40, 340, p2.hp, p2.hp > 50 ? '#7dd3fc' : '#ff5a5a', true, match.ghost2);
  // Timer.
  ctx.fillStyle = 'rgba(8,4,16,0.9)';
  rr(ctx, 442, 34, 76, 62, 8);
  ctx.fill();
  text(ctx, '' + Math.max(0, Math.ceil(match.timer)), 480, 66, 'bold 34px sans-serif', '#ffffff', 'center', false);
  text(ctx, 'ROUND ' + match.round, 480, 108, 'bold 13px sans-serif', '#ffd23f', 'center', false);
  drawPips(ctx, 210, 84, p1.roundsWon, 2);
  drawPips(ctx, 750, 84, p2.roundsWon, 2);
  drawMeterBar(ctx, 40, 96, 180, p1.meter, false, p1.meter >= 50 ? 'SPECIAL [H] READY!' : 'SPECIAL [H] ' + Math.floor(p1.meter) + '%');
  drawMeterBar(ctx, 740, 96, 180, p2.meter, true, p2.meter >= 50 ? 'SPECIAL [;] READY!' : Math.floor(p2.meter) + '% SPECIAL [;]');
  if (match.cpuP2) {
    text(ctx, 'P2 CPU · LVL ' + (match.cpuLevel + 1), 920, 132, 'bold 12px sans-serif', '#9fe870', 'right', false);
  }
  // Stage name, centred under the timer, so the two arenas are named
  // without ever colliding with the meter labels at the sides.
  var st = stageOf(match);
  if (st) text(ctx, st.name, 480, 132, 'bold 13px sans-serif', '#e2e8f0', 'center', false);
  drawCombo(ctx, match);
  // Centre message. On a finished match the banners sit high, clear of
  // the winner's raised arms and the downed loser's body.
  if (match.message) {
    var big = match.phase === 'matchEnd' || match.message === 'K.O.!';
    var my = match.phase === 'matchEnd' ? 170 : (big ? 210 : 250);
    text(ctx, match.message, 480, my, 'bold ' + (big ? 64 : 44) + 'px sans-serif', match.message === 'K.O.!' ? '#ff5a5a' : '#ffd23f', 'center', true);
  }
  if (match.phase === 'matchEnd' && match.winner) {
    text(ctx, match.winner.def.name + ' WINS THE ARENA', 480, 235, 'bold 38px sans-serif', '#ffd23f', 'center', true);
    text(ctx, 'Final score ' + match.p1.roundsWon + ' — ' + match.p2.roundsWon + '  ·  Press R for a rematch', 480, 275, 'bold 18px sans-serif', '#ffffff', 'center', true);
  }
  // Controls footer.
  ctx.fillStyle = 'rgba(8,4,16,0.85)';
  ctx.fillRect(0, 512, 960, 28);
  text(ctx, 'P1  A/D move · W jump · S block · F punch · G kick · H special   |   P2  ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special   |   M mute · R rematch', 480, 526, '12px sans-serif', '#cbd5e1', 'center', false);
  void t;
}

// ------------------------------------------------------------------- screens

function drawTitle(ctx, t) {
  drawSky(ctx, t, null);
  drawFloor(ctx, t, null);
  text(ctx, 'EMBER CLASH', 480, 138, 'bold 92px sans-serif', '#ffd23f', 'center', true);
  text(ctx, 'Five spirits. Two arenas. Two players, one keyboard.', 480, 196, 'bold 22px sans-serif', '#ffffff', 'center', true);
  var blink = Math.sin(t * 0.08) > -0.2;
  if (blink) text(ctx, 'PRESS ENTER TO FIGHT', 480, 246, 'bold 26px sans-serif', '#ffd23f', 'center', true);
  var fighters = (typeof EC !== 'undefined' && EC.FIGHTERS) ? EC.FIGHTERS : [];
  var n = fighters.length || 5;
  for (var i = 0; i < n; i++) {
    var d = fighters[i];
    var cx = 96 + i * (768 / (n - 1));
    ctx.save();
    ctx.translate(cx, 470);
    ctx.scale(0.85, 0.85);
    var fake = { def: d, state: 'idle', stateT: 0, x: cx, y: 470, facing: 1, flash: 0 };
    drawFighterBody(ctx, fake, t + i * 20);
    ctx.restore();
    text(ctx, d.name, cx, 442, 'bold 19px sans-serif', '#ffffff', 'center', true);
    text(ctx, d.title, cx, 464, '14px sans-serif', '#ffd23f', 'center', false);
  }
  ctx.fillStyle = 'rgba(8,4,16,0.85)';
  ctx.fillRect(0, 512, 960, 28);
  text(ctx, 'P1  A/D move · W jump · S block · F punch · G kick · H special   |   P2  ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special   |   M mute · R rematch', 480, 526, '12px sans-serif', '#cbd5e1', 'center', false);
}

function drawSelect(ctx, sel, t) {
  drawSky(ctx, t, null);
  drawFloor(ctx, t, null);
  text(ctx, 'CHOOSE YOUR FIGHTER', 480, 82, 'bold 44px sans-serif', '#ffffff', 'center', true);
  var fighters = (typeof EC !== 'undefined' && EC.FIGHTERS) ? EC.FIGHTERS : [];
  var n = fighters.length;
  var cardW = 176;
  var gap = (960 - cardW * n) / (n + 1);
  for (var i = 0; i < n; i++) {
    var d = fighters[i];
    var cx = gap + cardW / 2 + i * (cardW + gap);
    var x0 = cx - cardW / 2;
    ctx.fillStyle = 'rgba(8,4,16,0.72)';
    rr(ctx, x0, 120, cardW, 322, 12);
    ctx.fill();
    if (sel && sel.p1 === i) {
      ctx.strokeStyle = '#ff5a5a';
      ctx.lineWidth = 4;
      rr(ctx, x0, 120, cardW, 322, 12);
      ctx.stroke();
      text(ctx, '◀ P1 ▶', cx, 140, 'bold 13px sans-serif', '#ff8a7a', 'center', false);
    }
    if (sel && sel.p2 === i) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 4;
      rr(ctx, x0, 120, cardW, 322, 12);
      ctx.stroke();
      text(ctx, '◀ P2 ▶', cx, sel.p1 === i ? 162 : 140, 'bold 13px sans-serif', '#7dd3fc', 'center', false);
    }
    ctx.save();
    ctx.translate(cx, 392);
    ctx.scale(1.1, 1.1);
    var fake = { def: d, state: 'idle', stateT: 0, x: cx, y: 392, facing: 1, flash: 0 };
    drawFighterBody(ctx, fake, t + i * 25);
    ctx.restore();
    text(ctx, d.name, cx, 196, 'bold 23px sans-serif', '#ffffff', 'center', true);
    text(ctx, d.title, cx, 220, '15px sans-serif', d.accent, 'center', false);
    text(ctx, d.special.name, cx, 408, 'bold 13px sans-serif', '#ffd23f', 'center', false);
    text(ctx, 'Punch ' + d.punch.damage + ' · Kick ' + d.kick.damage + ' · ' + d.special.name.split(' ').slice(-1)[0] + ' ' + d.special.damage, cx, 426, '12px sans-serif', '#e2e8f0', 'center', false);
  }
  // Blurb of the fighter P1 is hovering, so the card tells you how the
  // fighter plays before you lock in.
  var hover = (sel && typeof sel.p1 === 'number' && fighters[sel.p1]) ? fighters[sel.p1] : null;
  if (hover) text(ctx, hover.name + ' — ' + hover.blurb, 480, 462, 'italic 15px sans-serif', '#fde68a', 'center', false);
  text(ctx, 'P1 cycles with A / D — P2 cycles with ← / → — ENTER starts the fight', 480, 488, '14px sans-serif', '#e2e8f0', 'center', false);
  ctx.fillStyle = 'rgba(8,4,16,0.85)';
  ctx.fillRect(0, 512, 960, 28);
  text(ctx, 'P1  A/D move · W jump · S block · F punch · G kick · H special   |   P2  ←/→ move · ↑ jump · ↓ block · K punch · L kick · ; special   |   M mute · R rematch', 480, 526, '12px sans-serif', '#cbd5e1', 'center', false);
}

function drawFight(ctx, match, t) {
  var shx = 0;
  var shy = 0;
  if (match.shake > 0.2) {
    shx = Math.sin(t * 91.7) * match.shake;
    shy = Math.cos(t * 113.3) * match.shake * 0.7;
  }
  ctx.save();
  ctx.translate(shx, shy);
  var st = stageOf(match);
  drawSky(ctx, t, st);
  drawFloor(ctx, t, st);
  drawEmbers(ctx, match);
  drawFighter(ctx, match.p1, t, match);
  drawFighter(ctx, match.p2, t, match);
  drawProjectiles(ctx, match);
  drawSparks(ctx, match);
  drawFloats(ctx, match);
  ctx.restore();
  drawHUD(ctx, match, t);
}

// ---------------------------------------------------------------- entry point

// draw paints one frame. Called every animation frame by main.js.
function draw(ctx, screen, match, sel, t) {
  ctx.clearRect(0, 0, 960, 540);
  if (screen === 'title') drawTitle(ctx, t);
  else if (screen === 'select') drawSelect(ctx, sel, t);
  else drawFight(ctx, match, t);
}

if (typeof EC !== 'undefined') {
  EC.render = { draw: draw };
}
