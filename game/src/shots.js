// Ember Clash — screenshot staging (round-3 rewrite).
//
// One job: turn a ?shot= URL into a frozen, photogenic moment of the game
// for the judge's contact sheet. main.js calls EC.shots.fromUrl() once at
// boot and, when it returns a shot, freezes the loop and sets
// window.__shotReady after the first draw.
//
// ?shot=title  — title screen, five fighters under the logo.
// ?shot=select — character select, P1 on Wira, P2 on Sari.
// ?shot=fight  — the cover: Wira mid-Iron-Roll-Grab on the bamboo stage,
//                Sari launched in the air, a 3-hit combo on screen.
// ?shot=ko    — the end of the match: Wira wins the arena on the bamboo
//                stage, Sari down, final score 2–1.
// ?p1= / ?p2= pick the staged fighters by roster index (0-4).
// ?stage= picks the arena: 0 moonlit rooftops, 1 bamboo grove.
// Anything else, or no parameter, returns null and the game runs live.

function _shotParams() {
  var q = {};
  var s = window.location.search.replace(/^\?/, '');
  if (!s) return q;
  var parts = s.split('&');
  for (var i = 0; i < parts.length; i++) {
    var kv = parts[i].split('=');
    if (kv.length === 2) q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1]);
  }
  return q;
}

// _sparks scatters n sparks around a point in the attacker's accent
// colour, with a few white-hot ones in the middle.
function _sparks(match, x, y, color, n) {
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2 + 0.3;
    var sp = 2 + (i % 4);
    match.sparks.push({
      x: x,
      y: y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 1,
      life: 16 + (i % 10),
      color: i % 5 === 0 ? '#ffffff' : color,
    });
  }
}

function _seedEmbers(match) {
  var spots = [80, 190, 320, 470, 610, 760, 890];
  for (var i = 0; i < spots.length; i++) {
    match.embers.push({
      x: spots[i],
      y: 300 + (i % 3) * 60,
      vx: 0.1,
      vy: -0.6,
      life: 200,
      size: 2 + (i % 3),
    });
  }
}

// _def picks a staged value, falling back only when it was not given at
// all. A plain || would swallow a legitimate 0 (a KO'd fighter has 0 hp).
function _def(v, d) {
  return v === undefined ? d : v;
}

// stageFight builds a match and poses both fighters for the camera. The
// scene is frozen — nothing steps — so every value here is exactly what
// the screenshot shows.
function _stageFight(defA, defB, opts) {
  var match = EC.newMatch(defA, defB, _def(opts.stage, 0));
  match.phase = opts.phase || 'fight';
  match.phaseT = _def(opts.phaseT, 30);
  match.round = _def(opts.round, 1);
  match.timer = _def(opts.timer, 41);
  match.message = opts.message || '';
  match.messageT = 0;
  match.shake = 0;
  match.hitstop = 0;
  match.slowmo = 0;
  var p1 = match.p1;
  var p2 = match.p2;
  p1.x = _def(opts.p1x, 400);
  p1.y = _def(opts.p1y, 470);
  p1.hp = _def(opts.p1hp, 58);
  p1.meter = _def(opts.p1meter, 20);
  p1.state = opts.p1state || 'special';
  p1.stateT = _def(opts.p1stateT, 6);
  p1.facing = 1;
  p1.roundsWon = _def(opts.p1won, 0);
  p1.vx = _def(opts.p1vx, 0);
  p1.flash = _def(opts.p1flash, 0);
  p1.onGround = _def(opts.p1ground, true);
  p2.x = _def(opts.p2x, 560);
  p2.y = _def(opts.p2y, 470);
  p2.hp = _def(opts.p2hp, 47);
  p2.meter = _def(opts.p2meter, 64);
  p2.state = opts.p2state || 'hurt';
  p2.stateT = _def(opts.p2stateT, 4);
  p2.facing = -1;
  p2.roundsWon = _def(opts.p2won, 0);
  p2.vx = _def(opts.p2vx, 0);
  p2.flash = _def(opts.p2flash, 3);
  p2.onGround = _def(opts.p2ground, true);
  match.winner = opts.winner ? (opts.winner === 1 ? p1 : p2) : null;
  if (opts.combo) match.combo = { by: opts.combo.by === 2 ? 'p2' : 'p1', hits: opts.combo.hits, dmg: opts.combo.dmg, t: 50 };
  if (opts.sparks) _sparks(match, opts.sparks.x, opts.sparks.y, opts.sparks.color, opts.sparks.n);
  if (opts.floats) {
    for (var i = 0; i < opts.floats.length; i++) {
      var fl = opts.floats[i];
      match.floats.push({ x: fl.x, y: fl.y, vy: -1.1, life: 42, text: fl.text, color: fl.color, size: fl.size });
    }
  }
  if (opts.projectile) {
    match.projectiles.push({
      x: opts.projectile.x,
      y: opts.projectile.y,
      vx: opts.projectile.vx,
      owner: opts.projectile.owner === 1 ? p1 : p2,
      damage: opts.projectile.damage,
      life: 60,
    });
  }
  _seedEmbers(match);
  return match;
}

function fromUrl() {
  var q = _shotParams();
  var shot = q.shot;
  if (!shot) return null;
  var n = EC.FIGHTERS.length;
  var sel = { p1: 4, p2: 2, t: 0 };
  var idxA = parseInt(q.p1, 10);
  var idxB = parseInt(q.p2, 10);
  if (isNaN(idxA) || idxA < 0 || idxA >= n) idxA = 4;
  if (isNaN(idxB) || idxB < 0 || idxB >= n) idxB = 2;
  var stage = parseInt(q.stage, 10);
  if (isNaN(stage) || stage < 0 || stage >= EC.STAGES.length) stage = 1;
  var defA = EC.FIGHTERS[idxA];
  var defB = EC.FIGHTERS[idxB];
  if (shot === 'title') {
    return { screen: 'title', match: null, sel: sel };
  }
  if (shot === 'select') {
    return { screen: 'select', match: null, sel: sel };
  }
  if (shot === 'fight') {
    // The cover: Wira curled into the Iron Roll Grab on the bamboo
    // stage, Sari launched into the air off the throw, a 3-hit combo
    // counting on screen, sparks and a 20-damage float in the air.
    var match = _stageFight(defA, defB, {
      stage: stage,
      phase: 'fight',
      phaseT: 30,
      round: 2,
      timer: 38,
      message: '',
      p1x: 420,
      p1hp: 66,
      p1meter: 14,
      p1state: 'special',
      p1stateT: 6,
      p1vx: 5,
      p2x: 545,
      p2y: 372,
      p2hp: 41,
      p2meter: 64,
      p2state: 'hurt',
      p2stateT: 3,
      p2flash: 4,
      p2vx: 9,
      p2ground: false,
      combo: { by: 1, hits: 3, dmg: 38 },
      sparks: { x: 500, y: 330, color: '#ff9d00', n: 24 },
      floats: [
        { x: 545, y: 250, text: '20', color: '#ffffff', size: 26 },
      ],
    });
    return { screen: 'fight', match: match, sel: sel };
  }
  if (shot === 'ko') {
    // The end of the match: Wira arms-up in the win pose on the bamboo
    // stage, Sari down, final score 2–1, the K.O. banner still on screen.
    var ko = _stageFight(defA, defB, {
      stage: stage,
      phase: 'matchEnd',
      phaseT: 60,
      round: 3,
      timer: 12,
      message: 'K.O.!',
      p1x: 430,
      p1hp: 34,
      p1meter: 78,
      p1state: 'win',
      p1stateT: 40,
      p1won: 2,
      p2x: 600,
      p2hp: 0,
      p2meter: 30,
      p2state: 'down',
      p2stateT: 40,
      p2flash: 0,
      p2won: 1,
      winner: 1,
      sparks: { x: 600, y: 440, color: '#a7f3c9', n: 8 },
      floats: [{ x: 600, y: 380, text: '20', color: '#ffffff', size: 24 }],
    });
    return { screen: 'fight', match: ko, sel: sel };
  }
  return { screen: 'title', match: null, sel: sel };
}

if (typeof EC !== 'undefined') {
  EC.shots = { fromUrl: fromUrl, _sparks: _sparks };
}
