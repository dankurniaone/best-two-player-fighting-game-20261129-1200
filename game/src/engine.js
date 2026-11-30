// Ember Clash — combat engine (round-3 rewrite).
//
// One job: the fight itself. Fighter state machines, attacks, specials,
// blocking, dashes, counter hits, hitstop, damage numbers, combos and
// juggles, the CPU opponent with its difficulty curve, round flow and the
// headless match simulator. Rendering lives in render.js; staging for
// screenshots lives in shots.js.
//
// Round 3 adds three things on top of round 2: a combo counter that
// chains hits inside a 50-frame window and shows on screen, juggles —
// a foe launched by a slam, a leap or a grab stays hittable in the air
// and pops up again on the next hit — and a fifth fighter, Wira, whose
// Iron Roll Grab is unblockable up close and throws the foe across the
// arena. The CPU also gets a difficulty curve: it sharpens every round
// player one wins.
//
// The engine only talks to the outside world through the EC object and a
// handful of globals main.js assembles: newFighter, newMatch, stepMatch,
// simulateMatch, moveDef, startAttack, startSpecial, attackFrame,
// hurtDefender, addSpark, reachCheck, updateFighter, updateProjectiles,
// updateSparks, endRound, resetRound. Their names and call shapes are
// the contract — keep them stable.

// ---------------------------------------------------------------- arena

function arena() {
  if (typeof EC !== 'undefined' && EC.ARENA) return EC.ARENA;
  return { width: 960, height: 540, floor: 470, gravity: 0.9, roundTime: 60, roundsToWin: 2 };
}

function stageDef(match) {
  var stages = (typeof EC !== 'undefined' && EC.STAGES) ? EC.STAGES : null;
  if (!stages || !stages.length) return null;
  var idx = (match && typeof match.stage === 'number') ? match.stage : 0;
  return stages[idx % stages.length];
}

// ------------------------------------------------------- deterministic rng

// Tiny LCG hung off the match, so a scripted fight replays frame for frame
// and the simulator never depends on Math.random.
function nextRandom(match) {
  match.rng = (match.rng * 1664525 + 1013904223) >>> 0;
  return match.rng / 4294967296;
}

function pickRandom(match, n) {
  return Math.floor(nextRandom(match) * n);
}

// ------------------------------------------------------------- move lookup

// moveDef returns the fighter's own definition object: stats, normals and
// the one special that makes the fighter play differently.
function moveDef(f) {
  return f.def;
}

// ------------------------------------------------------------ fighter data

function newFighter(def, x, facing) {
  return {
    def: def,
    x: x,
    y: arena().floor,
    vx: 0,
    vy: 0,
    facing: facing,
    hp: 100,
    meter: 0,
    state: 'idle',
    stateT: 0,
    attackHasHit: false,
    onGround: true,
    roundsWon: 0,
    flash: 0,
    // dash input tracking: last frame each direction was pressed.
    tapL: -999,
    tapR: -999,
    dashCd: 0,
    // per-fighter special bookkeeping.
    specialDone: false,
    landed: false,
    cpu: false,
    // one buffered attack input, so a press during recovery still fires
    // the moment the fighter is free again instead of being eaten.
    buffer: null,
  };
}

// stage is the index into EC.STAGES: 0 moonlit rooftops, 1 bamboo grove.
// A match without a stage plays on the rooftops, as before.
function newMatch(defA, defB, stage) {
  var A = arena();
  var match = {
    p1: newFighter(defA, 300, 1),
    p2: newFighter(defB, 660, -1),
    round: 1,
    timer: A.roundTime,
    phase: 'intro',
    phaseT: 0,
    winner: null,
    sparks: [],
    projectiles: [],
    floats: [],
    embers: [],
    shake: 0,
    message: 'ROUND 1',
    messageT: 0,
    hitstop: 0,
    slowmo: 0,
    frame: 0,
    rng: 1234567,
    cpuP2: false,
    cpuLevel: 0,
    p2Idle: 0,
    prevInp: null,
    log: [],
    stage: (typeof stage === 'number') ? stage : 0,
    // combo: the running chain on one foe. by is 'p1' or 'p2', hits counts
    // the chain, dmg totals it, t is the frames left to extend it.
    combo: { by: null, hits: 0, dmg: 0, t: 0 },
  };
  return match;
}

// ------------------------------------------------------------------ sparks

// addSpark sprays n sparks from a point. Colour defaults to the attacker's
// accent so every hit reads in the fighter's own colour.
function addSpark(x, y, color, n, match) {
  if (!match) {
    try {
      match = (typeof EC !== 'undefined' && EC.game) ? EC.game.match() : null;
    } catch (e) { match = null; }
    if (!match || !match.sparks) return;
  }
  for (var i = 0; i < n; i++) {
    var a = nextRandom(match) * Math.PI * 2;
    var sp = 1.5 + nextRandom(match) * 4.5;
    match.sparks.push({
      x: x,
      y: y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 1.5,
      life: 14 + pickRandom(match, 14),
      color: color || '#ffd23f',
    });
  }
  if (match.sparks.length > 240) match.sparks.splice(0, match.sparks.length - 240);
}

// addFloat drops a floating damage number over the fighter that took the
// hit. Counters get a bigger, gold treatment.
function addFloat(match, x, y, text, color, size) {
  match.floats.push({ x: x, y: y, vy: -1.1, life: 42, text: text, color: color || '#ffffff', size: size || 22 });
  if (match.floats.length > 24) match.floats.shift();
}

function applyHitstop(match, frames) {
  if (frames > match.hitstop) match.hitstop = frames;
}

// ------------------------------------------------------------------ combos

// noteHit feeds the combo counter. A hit within 50 frames of the last one
// on the same foe extends the chain; a hit on the other foe, or after the
// window, starts a fresh one. The renderer shows chains of 2 or more.
function noteHit(match, att, def, damage) {
  var side = att === match.p1 ? 'p1' : 'p2';
  var c = match.combo;
  if (c.by === side && c.t > 0) {
    c.hits++;
    c.dmg += damage;
  } else {
    c.by = side;
    c.hits = 1;
    c.dmg = damage;
  }
  c.t = 50;
}

function tickCombo(match) {
  var c = match.combo;
  if (c.t > 0) {
    c.t--;
    if (c.t === 0) {
      c.by = null;
      c.hits = 0;
      c.dmg = 0;
    }
  }
}

// ------------------------------------------------------------------ combat

function startAttack(f, kind) {
  if (f.state === 'hurt' || f.state === 'down' || f.state === 'special') return;
  if (!f.onGround && f.state !== 'jump') return;
  f.state = kind;
  f.stateT = 0;
  f.attackHasHit = false;
  f.vx = 0;
}

// startSpecial spends 50 meter and opens the fighter's signature move.
// Each kind plays differently: dash drives through guards, slam shakes the
// whole arena, projectile throws a storm feather, leap arcs overhead and
// splashes down on the foe, grab catches the foe up close through any
// guard and hurls them across the arena.
function startSpecial(f) {
  if (f.meter < 50) return;
  if (f.state === 'hurt' || f.state === 'down' || f.state === 'special') return;
  f.meter -= 50;
  f.state = 'special';
  f.stateT = 0;
  f.attackHasHit = false;
  f.specialDone = false;
  f.landed = false;
  if (f.def.special.kind === 'leap') {
    f.vy = -19;
    f.vx = 4.5 * f.facing;
    f.onGround = false;
  }
  if (f.def.special.kind === 'dash') {
    f.vx = 13 * f.facing;
  }
  if (f.def.special.kind === 'grab') {
    f.vx = 6.5 * f.facing;
  }
}

// reachCheck answers the only question an attack asks: is the foe close
// enough, in front, and on roughly the same height to be hit. A foe
// launched in the air counts too, so juggles connect.
function reachCheck(att, def, move) {
  if (!def || def.state === 'down') return false;
  var dx = (def.x - att.x) * att.facing;
  if (dx < -20 || dx > move.range) return false;
  var dy = Math.abs(def.y - att.y);
  return dy < 110;
}

// hurtDefender applies one landed hit. Blocking still hurts a little
// (chip), a counter hit during the foe's startup pays half as much again,
// and a slam, a leap or a grab launches the foe off the floor. A foe
// already airborne pops up again instead of falling, which is what makes
// juggles possible: the next hit lands while they are still in the air.
function hurtDefender(att, def, move, opts) {
  opts = opts || {};
  var match = opts.match;
  var damage = move.damage;
  var counter = false;
  if ((def.state === 'punch' || def.state === 'kick' || def.state === 'special') && def.stateT < 6) {
    counter = true;
    damage = Math.round(damage * 1.5);
  }
  var blocked = !opts.unblockable && def.state === 'block' && def.facing === -att.facing;
  if (blocked) {
    var chip = move.kind === 'special' ? 4 : 2;
    def.hp = Math.max(0, def.hp - chip);
    def.vx = 3.5 * att.facing / def.def.weight;
    addSpark(def.x - 20 * att.facing, def.y - 70, '#7dd3fc', 6, match);
    if (match) {
      match.shake = Math.max(match.shake, 1);
      def.meter = Math.min(100, def.meter + 2);
    }
    return { blocked: true, damage: chip, counter: false };
  }
  def.hp = Math.max(0, def.hp - damage);
  // Knockback slides the foe away, but not so far that the attacker's own
  // next move whiffs: a punch still leaves the foe inside kick range, so
  // a basic two-hit string connects for every fighter.
  def.vx = (4 + damage * 0.4) * att.facing / def.def.weight;
  if (move.kind === 'slam' || move.kind === 'leap') {
    def.vy = -7.5;
    def.onGround = false;
  }
  if (move.kind === 'grab') {
    def.vy = -9;
    def.vx = 10 * att.facing / def.def.weight;
    def.onGround = false;
  }
  if (!def.onGround) {
    // Juggle pop: an airborne foe rises again on the hit instead of
    // dropping, so the attacker can keep the chain going in the air.
    def.vy = Math.min(def.vy, -5.5);
  }
  def.state = 'hurt';
  def.stateT = 0;
  def.flash = 6;
  att.meter = Math.min(100, att.meter + damage);
  def.meter = Math.min(100, def.meter + Math.round(damage * 0.5));
  if (match) {
    noteHit(match, att, def, damage);
    var cx = def.x - 24 * att.facing;
    var cy = def.y - 78;
    addSpark(cx, cy, att.def.accent, counter ? 22 : 10 + damage, match);
    addSpark(cx, cy, '#ffffff', 4, match);
    addFloat(match, def.x, def.y - 108, counter ? 'COUNTER ' + damage : '' + damage, counter ? '#ffd23f' : '#ffffff', counter ? 30 : 22);
    applyHitstop(match, 3 + Math.floor(damage / 4) + (counter ? 3 : 0));
    match.shake = Math.max(match.shake, Math.min(6, 1 + Math.floor(damage / 6) + (counter ? 2 : 0)));
  }
  return { blocked: false, damage: damage, counter: counter };
}

// attackFrame runs on every frame of an attack's active window. A move
// only lands once; the rest of the window is recovery the foe can punish.
function attackFrame(f, move, match, opp) {
  if (f.attackHasHit) return;
  if (!reachCheck(f, opp, move)) return;
  f.attackHasHit = true;
  hurtDefender(f, opp, move, { match: match });
}

// startDash fires on a double-tap of a direction: a short burst of speed
// that closes distance or escapes a corner. It never cancels an attack.
function startDash(f, dir) {
  if (f.state !== 'idle' && f.state !== 'walk') return;
  if (f.dashCd > 0) return;
  f.state = 'dash';
  f.stateT = 0;
  f.vx = 9 * dir;
  f.dashCd = 22;
}

// ------------------------------------------------------------ cpu opponent

// cpuBrain plays player two when nobody is holding its keys. It reads the
// opponent instead of mashing: walk in when far, strike when in range,
// block when the foe winds up, jump over feathers, grab up close when it
// can, and spend a full meter on a special. Decisions refresh every few
// frames so it feels human, not frame-perfect.
//
// Difficulty curve: match.cpuLevel (0-2) rises by one every round player
// one wins, so the CPU blocks more, hesitates less and spends meter more
// eagerly the further the human gets.
function cpuBrain(match, me, foe) {
  var out = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
  var dx = foe.x - me.x;
  var dist = Math.abs(dx);
  var dir = dx > 0 ? 1 : -1;
  var r = nextRandom(match);
  var lvl = match.cpuLevel || 0;
  me.cpu = true;
  var foeAttacking = (foe.state === 'punch' || foe.state === 'kick' || foe.state === 'special') && foe.stateT < 8;
  if (foeAttacking && dist < 130 && r < 0.55 + 0.1 * lvl) {
    out.block = true;
    return out;
  }
  for (var i = 0; i < match.projectiles.length; i++) {
    var pr = match.projectiles[i];
    if (pr.owner !== me && Math.abs(pr.x - me.x) < 150 && ((pr.vx > 0) === (me.x > pr.x))) {
      if (r < 0.6) out.jump = true;
      else if (r < 0.85) out.block = true;
      return out;
    }
  }
  if (me.meter >= 50 && dist < me.def.special.range && r < 0.5 + 0.15 * lvl) {
    out.special = true;
    return out;
  }
  if (dist > me.def.kick.range) {
    if (dir > 0) out.right = true; else out.left = true;
    if (r < 0.06) out.jump = true;
    return out;
  }
  if (dist < 40 && me.hp < 30 && r < 0.3) {
    if (dir > 0) out.left = true; else out.right = true;
    return out;
  }
  if (r < 0.45 + 0.1 * lvl) out.punch = true;
  else if (r < 0.75) out.kick = true;
  else if (r < 0.85) out.block = true;
  return out;
}

// ----------------------------------------------------------- per-frame sim

function updateFighter(f, opp, inp, match) {
  var A = arena();
  var def = f.def;
  if (f.flash > 0) f.flash--;
  if (f.dashCd > 0) f.dashCd--;
  f.stateT++;

  // Input buffer: an attack pressed while the fighter is still busy is
  // remembered and fires the moment the fighter is free, so a human
  // rhythm of presses never feels eaten by recovery.
  if (inp && (f.state === 'punch' || f.state === 'kick' || f.state === 'special')) {
    if (inp.punch) f.buffer = { kind: 'punch', frame: match.frame };
    else if (inp.kick) f.buffer = { kind: 'kick', frame: match.frame };
    else if (inp.special) f.buffer = { kind: 'special', frame: match.frame };
  }
  function fireBuffered() {
    // No expiry: the buffered press waits for the fighter's next free
    // frame however long the current move runs, so a press during Bima's
    // long kick still lands instead of vanishing.
    if (!f.buffer) return;
    var kind = f.buffer.kind;
    f.buffer = null;
    if (kind === 'special') startSpecial(f);
    else startAttack(f, kind);
  }

  // Double-tap dash: a fresh press of a direction within 14 frames of the
  // last press of the same direction bursts forward.
  var side = f === match.p1 ? 'p1' : 'p2';
  var prevSide = match.prevInp && match.prevInp[side];
  if (inp) {
    if (inp.left && !(prevSide && prevSide.left)) {
      if (match.frame - f.tapL < 14) startDash(f, -1);
      f.tapL = match.frame;
    }
    if (inp.right && !(prevSide && prevSide.right)) {
      if (match.frame - f.tapR < 14) startDash(f, 1);
      f.tapR = match.frame;
    }
  }

  switch (f.state) {
    case 'idle':
    case 'walk': {
      f.facing = opp.x >= f.x ? 1 : -1;
      if (inp && inp.block && f.onGround) {
        f.state = 'block';
        f.stateT = 0;
        f.vx = 0;
        break;
      }
      var mv = 0;
      if (inp && inp.left) mv -= 1;
      if (inp && inp.right) mv += 1;
      f.vx = mv * def.speed;
      f.state = mv !== 0 ? 'walk' : 'idle';
      if (inp && inp.jump && f.onGround) {
        f.vy = def.jump;
        f.onGround = false;
        f.state = 'jump';
        f.stateT = 0;
      } else if (inp && inp.punch) {
        startAttack(f, 'punch');
      } else if (inp && inp.kick) {
        startAttack(f, 'kick');
      } else if (inp && inp.special) {
        startSpecial(f);
      }
      break;
    }
    case 'jump': {
      var mv2 = 0;
      if (inp && inp.left) mv2 -= 1;
      if (inp && inp.right) mv2 += 1;
      f.vx = mv2 * def.speed * 0.85;
      if (inp && inp.punch) startAttack(f, 'punch');
      else if (inp && inp.kick) startAttack(f, 'kick');
      break;
    }
    case 'block': {
      f.vx = 0;
      if (!inp || !inp.block || !f.onGround) {
        f.state = 'idle';
        f.stateT = 0;
      }
      break;
    }
    case 'dash': {
      if (f.stateT >= 10) {
        f.state = 'idle';
        f.stateT = 0;
        f.vx = 0;
      } else {
        addSpark(f.x, f.y - 40, f.def.light, 1, match);
      }
      break;
    }
    case 'punch':
    case 'kick': {
      var move = def[f.state];
      if (f.stateT >= move.startup && f.stateT < move.startup + move.active) {
        attackFrame(f, move, match, opp);
      }
      if (f.stateT >= move.startup + move.active + move.recover) {
        f.state = 'idle';
        f.stateT = 0;
        fireBuffered();
      }
      break;
    }
    case 'special': {
      var sp = def.special;
      if (sp.kind === 'dash') {
        if (f.stateT < 12) {
          addSpark(f.x, f.y - 50, '#ff7a1a', 2, match);
          if (!f.attackHasHit && reachCheck(f, opp, sp)) {
            f.attackHasHit = true;
            hurtDefender(f, opp, { damage: sp.damage, range: sp.range, kind: 'special' }, { match: match, unblockable: true });
          }
        } else {
          f.state = 'idle';
          f.stateT = 0;
          f.vx = 0;
          fireBuffered();
        }
      } else if (sp.kind === 'slam') {
        if (f.stateT === 10 && !f.specialDone) {
          f.specialDone = true;
          match.shake = 6;
          for (var s = 0; s < 18; s++) {
            var ang = (s / 18) * Math.PI * 2;
            match.sparks.push({ x: f.x, y: A.floor - 6, vx: Math.cos(ang) * (3 + s % 3), vy: -2 - (s % 3), life: 20, color: '#c9a86a' });
          }
          if (opp.onGround && Math.abs(opp.x - f.x) < sp.range) {
            hurtDefender(f, opp, { damage: sp.damage, range: sp.range, kind: 'slam' }, { match: match });
          }
        }
        if (f.stateT >= 22) {
          f.state = 'idle';
          f.stateT = 0;
          fireBuffered();
        }
      } else if (sp.kind === 'projectile') {
        if (f.stateT === 8 && !f.specialDone) {
          f.specialDone = true;
          match.projectiles.push({
            x: f.x + 42 * f.facing,
            y: f.y - 82,
            vx: 9 * f.facing,
            owner: f,
            damage: sp.damage,
            life: 70,
          });
          addSpark(f.x + 42 * f.facing, f.y - 82, f.def.accent, 8, match);
        }
        if (f.stateT >= 18) {
          f.state = 'idle';
          f.stateT = 0;
          fireBuffered();
        }
      } else if (sp.kind === 'leap') {
        if (!f.onGround) {
          addSpark(f.x, f.y - 30, '#7ef0c1', 1, match);
        } else if (!f.landed) {
          f.landed = true;
          match.shake = Math.max(match.shake, 4);
          for (var b = 0; b < 14; b++) {
            match.sparks.push({ x: f.x + (b - 7) * 8, y: A.floor - 4, vx: (b - 7) * 0.9, vy: -2 - (b % 3), life: 18, color: '#a7f3c9' });
          }
          if (Math.abs(opp.x - f.x) < sp.range && opp.onGround) {
            hurtDefender(f, opp, { damage: sp.damage, range: sp.range, kind: 'leap' }, { match: match });
          }
          f.state = 'idle';
          f.stateT = 0;
          f.vx = 0;
          fireBuffered();
        }
      } else if (sp.kind === 'grab') {
        // Iron Roll Grab: Wira curls and rolls into the foe. The catch
        // frame is stateT 6: if the foe is inside grab range the throw
        // lands through any guard and hurls them across the arena.
        if (f.stateT < 6) {
          addSpark(f.x, f.y - 50, '#ff9d00', 2, match);
        } else if (f.stateT === 6 && !f.specialDone) {
          f.specialDone = true;
          if (reachCheck(f, opp, sp)) {
            f.attackHasHit = true;
            match.shake = Math.max(match.shake, 6);
            hurtDefender(f, opp, { damage: sp.damage, range: sp.range, kind: 'grab' }, { match: match, unblockable: true });
          }
        } else if (f.stateT >= 20) {
          f.state = 'idle';
          f.stateT = 0;
          f.vx = 0;
          fireBuffered();
        }
      }
      break;
    }
    case 'hurt': {
      if (f.stateT >= 12) {
        f.state = 'idle';
        f.stateT = 0;
      }
      break;
    }
    case 'down':
    case 'win': {
      f.vx = 0;
      break;
    }
  }

  // Friction: a knockback slide stops on the ground instead of carrying
  // the fighter to the wall. Airborne fighters keep their velocity, and
  // walkers, dashers and leapers set their own speed every frame.
  if (f.onGround && f.state !== 'walk' && f.state !== 'dash' &&
      !(f.state === 'special' && (f.def.special.kind === 'dash' || f.def.special.kind === 'leap' || f.def.special.kind === 'grab'))) {
    f.vx *= 0.8;
    if (Math.abs(f.vx) < 0.3) f.vx = 0;
  }

  // Gravity and the floor.
  if (!f.onGround) {
    f.vy += A.gravity;
    f.y += f.vy;
    if (f.y >= A.floor) {
      f.y = A.floor;
      f.vy = 0;
      f.onGround = true;
      if (f.state === 'jump') {
        f.state = 'idle';
        f.stateT = 0;
      }
    }
  }
  f.x += f.vx;
  if (f.x < 40) f.x = 40;
  if (f.x > A.width - 40) f.x = A.width - 40;

  // Bodies cannot pass through each other.
  var push = 46;
  var gap = f.x - opp.x;
  if (Math.abs(gap) < push && Math.abs(f.y - opp.y) < 100) {
    var shove = (push - Math.abs(gap)) / 2;
    if (gap >= 0) {
      f.x += shove;
      opp.x -= shove;
    } else {
      f.x -= shove;
      opp.x += shove;
    }
  }
}

// ------------------------------------------------------------- fx updates

function updateProjectiles(match) {
  for (var i = match.projectiles.length - 1; i >= 0; i--) {
    var pr = match.projectiles[i];
    pr.x += pr.vx;
    pr.life--;
    addSpark(pr.x, pr.y, '#a5e3ff', 1, match);
    var foe = pr.owner === match.p1 ? match.p2 : match.p1;
    if (foe.state !== 'down' && Math.abs(pr.x - foe.x) < 42 && Math.abs(pr.y - (foe.y - 70)) < 90) {
      hurtDefender(pr.owner, foe, { damage: pr.damage, range: 60, kind: 'projectile' }, { match: match });
      match.projectiles.splice(i, 1);
      continue;
    }
    if (pr.life <= 0 || pr.x < -40 || pr.x > arena().width + 40) match.projectiles.splice(i, 1);
  }
}

function updateSparks(match) {
  for (var i = match.sparks.length - 1; i >= 0; i--) {
    var s = match.sparks[i];
    s.x += s.vx;
    s.y += s.vy;
    s.vy += 0.12;
    s.life--;
    if (s.life <= 0) match.sparks.splice(i, 1);
  }
}

function updateFloats(match) {
  for (var i = match.floats.length - 1; i >= 0; i--) {
    var fl = match.floats[i];
    fl.y += fl.vy;
    fl.life--;
    if (fl.life <= 0) match.floats.splice(i, 1);
  }
}

function updateEmbers(match) {
  var st = stageDef(match);
  if (st && !st.ember) return;
  if (match.frame % 4 === 0 && match.embers.length < 60) {
    match.embers.push({
      x: 20 + nextRandom(match) * (arena().width - 40),
      y: arena().floor + 10,
      vx: (nextRandom(match) - 0.5) * 0.4,
      vy: -0.5 - nextRandom(match) * 0.7,
      life: 200 + pickRandom(match, 120),
      size: 1.5 + nextRandom(match) * 2.5,
    });
  }
  for (var i = match.embers.length - 1; i >= 0; i--) {
    var e = match.embers[i];
    e.x += e.vx + Math.sin((match.frame + i * 7) * 0.02) * 0.3;
    e.y += e.vy;
    e.life--;
    if (e.life <= 0 || e.y < -10) match.embers.splice(i, 1);
  }
}

// ---------------------------------------------------------------- round flow

function endRound(match, winner) {
  winner.roundsWon++;
  winner.state = 'win';
  winner.stateT = 0;
  var loser = winner === match.p1 ? match.p2 : match.p1;
  loser.state = 'down';
  loser.stateT = 0;
  loser.hp = 0;
  match.winner = winner;
  match.message = 'K.O.!';
  match.messageT = 0;
  match.slowmo = 26;
  match.combo.by = null;
  match.combo.hits = 0;
  match.combo.dmg = 0;
  match.combo.t = 0;
  // Difficulty curve: every round player one takes, the CPU sharpens one
  // notch (cap 2), so a rematch is never the same fight twice.
  if (winner === match.p1 && match.cpuLevel < 2) match.cpuLevel++;
  match.log.push('round ' + match.round + ' ended: P1 hp ' + match.p1.hp + ' P2 hp ' + match.p2.hp + ' score ' + match.p1.roundsWon + '-' + match.p2.roundsWon + ' cpuLevel ' + match.cpuLevel);
  if (winner.roundsWon >= arena().roundsToWin) {
    match.phase = 'matchEnd';
    match.phaseT = 0;
  } else {
    match.phase = 'ko';
    match.phaseT = 0;
  }
}

function resetRound(match) {
  var A = arena();
  match.round++;
  match.timer = A.roundTime;
  match.phase = 'intro';
  match.phaseT = 0;
  match.message = 'ROUND ' + match.round;
  match.messageT = 0;
  match.sparks.length = 0;
  match.projectiles.length = 0;
  match.floats.length = 0;
  match.combo.by = null;
  match.combo.hits = 0;
  match.combo.dmg = 0;
  match.combo.t = 0;
  match.hitstop = 0;
  match.slowmo = 0;
  var p1 = match.p1;
  var p2 = match.p2;
  p1.x = 300; p1.y = A.floor; p1.vx = 0; p1.vy = 0; p1.facing = 1;
  p2.x = 660; p2.y = A.floor; p2.vx = 0; p2.vy = 0; p2.facing = -1;
  p1.hp = 100; p2.hp = 100;
  p1.meter = 0; p2.meter = 0;
  p1.state = 'idle'; p2.state = 'idle';
  p1.stateT = 0; p2.stateT = 0;
  p1.onGround = true; p2.onGround = true;
  p1.flash = 0; p2.flash = 0;
  p1.buffer = null; p2.buffer = null;
}

// stepMatch advances one frame. inp is the poll object: p1/p2 action maps
// plus confirm/back/restart/mute and the select cursors.
function stepMatch(match, inp) {
  match.frame++;
  inp = inp || { p1: {}, p2: {} };
  var p1in = inp.p1 || {};
  var p2in = inp.p2 || {};

  // Player two drifts onto the CPU when nobody has touched its keys for
  // ten seconds, so a solo player always has a fight. Any real input
  // takes the pad straight back.
  var p2HasInput = p2in.left || p2in.right || p2in.jump || p2in.block || p2in.punch || p2in.kick || p2in.special;
  if (p2HasInput) {
    match.cpuP2 = false;
    match.p2Idle = 0;
  } else if (match.phase === 'fight') {
    match.p2Idle++;
    if (match.p2Idle > 600) match.cpuP2 = true;
  }
  if (match.cpuP2) p2in = cpuBrain(match, match.p2, match.p1);

  // Hitstop freezes the fighters for a few frames after a heavy hit, so
  // every blow lands with weight. Sparks and floats keep ageing.
  if (match.hitstop > 0) {
    match.hitstop--;
    updateSparks(match);
    updateFloats(match);
    updateEmbers(match);
    tickCombo(match);
    match.prevInp = inp;
    return;
  }

  if (match.messageT < 999) match.messageT++;
  if (match.shake > 0) match.shake = Math.max(0, match.shake - 0.4);

  if (match.phase === 'intro') {
    match.phaseT++;
    if (match.phaseT === 1) match.message = 'ROUND ' + match.round;
    if (match.phaseT === 60) match.message = 'FIGHT!';
    if (match.phaseT >= 90) {
      match.phase = 'fight';
      match.phaseT = 0;
      match.message = '';
    }
    updateEmbers(match);
    match.prevInp = inp;
    return;
  }

  if (match.phase === 'ko' || match.phase === 'matchEnd') {
    match.phaseT++;
    if (match.slowmo > 0) {
      match.slowmo--;
      if (match.frame % 2 === 0) {
        updateSparks(match);
        updateFloats(match);
      }
    } else {
      updateSparks(match);
      updateFloats(match);
    }
    updateEmbers(match);
    if (match.phase === 'ko' && match.phaseT >= 110) resetRound(match);
    match.prevInp = inp;
    return;
  }

  // Fight phase.
  match.timer -= 1 / 60;
  if (match.slowmo > 0) {
    match.slowmo--;
    if (match.frame % 2 === 0) {
      updateFighter(match.p1, match.p2, p1in, match);
      updateFighter(match.p2, match.p1, p2in, match);
    }
  } else {
    updateFighter(match.p1, match.p2, p1in, match);
    updateFighter(match.p2, match.p1, p2in, match);
  }
  updateProjectiles(match);
  updateSparks(match);
  updateFloats(match);
  updateEmbers(match);
  tickCombo(match);

  if (match.p1.hp <= 0 || match.p2.hp <= 0) {
    endRound(match, match.p1.hp <= 0 ? match.p2 : match.p1);
  } else if (match.timer <= 0) {
    var w = match.p1.hp === match.p2.hp ? null : (match.p1.hp > match.p2.hp ? match.p1 : match.p2);
    if (w) endRound(match, w);
    else resetRound(match);
  }
  match.prevInp = inp;
}

// ------------------------------------------------------- headless simulator

// simulateMatch plays a full CPU-vs-CPU match with no human input, so a
// balance check or a playtest can run without a browser. Deterministic:
// the same pair always plays the same match.
function simulateMatch(defA, defB, stage) {
  var match = newMatch(defA, defB, stage);
  var frames = 0;
  var lastRound = 1;
  while (match.phase !== 'matchEnd' && frames < 14400) {
    var inp = {
      p1: cpuBrain(match, match.p1, match.p2),
      p2: cpuBrain(match, match.p2, match.p1),
      confirm: false, back: false, restart: false, mute: false, cycleP1: 0, cycleP2: 0,
    };
    stepMatch(match, inp);
    frames++;
    if (match.round !== lastRound) lastRound = match.round;
  }
  var winner = match.winner ? match.winner.def.id.toUpperCase() : null;
  return {
    frames: frames,
    roundsPlayed: match.round,
    score: match.p1.roundsWon + '-' + match.p2.roundsWon,
    winner: winner,
    p1hp: match.p1.hp,
    p2hp: match.p2.hp,
    log: match.log.slice(),
    finished: match.phase === 'matchEnd',
  };
}

// ------------------------------------------------------------- EC assembly

// Attach the engine's entry points to EC when it already exists; main.js
// assembles the same names from these globals when it owns EC.
if (typeof EC !== 'undefined') {
  EC.newFighter = newFighter;
  EC.newMatch = newMatch;
  EC.stepMatch = stepMatch;
  EC.simulateMatch = simulateMatch;
}
