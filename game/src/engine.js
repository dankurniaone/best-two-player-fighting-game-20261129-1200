// Ember Clash — fight engine. Pure fight logic: movement, attacks, blocking,
// meter, rounds, timer and KO. No drawing here; render.js reads this state.
'use strict';

EC.newFighter = function (def, x, facing) {
  return {
    def: def,
    x: x, y: EC.ARENA.floor, vx: 0, vy: 0,
    facing: facing, // 1 = faces right, -1 = faces left
    hp: 100, meter: 0,
    state: 'idle', // idle | walk | jump | punch | kick | block | special | hurt | down
    stateT: 0, attackHasHit: false,
    onGround: true,
    roundsWon: 0,
    flash: 0,
  };
};

EC.newMatch = function (def1, def2) {
  return {
    p1: EC.newFighter(def1, 300, 1),
    p2: EC.newFighter(def2, 660, -1),
    round: 1,
    timer: EC.ARENA.roundTime,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    winner: null,
    sparks: [],
    projectiles: [],
    shake: 0,
    message: '',
    messageT: 0,
  };
};

function moveDef(f) { return f.def; }

function startAttack(f, kind) {
  var mv = kind === 'punch' ? f.def.punch : f.def.kick;
  f.state = kind;
  f.stateT = 0;
  f.attackHasHit = false;
  f.vx = 0;
}

function startSpecial(f, match) {
  var sp = f.def.special;
  if (f.meter < sp.cost) return false;
  f.meter -= sp.cost;
  f.state = 'special';
  f.stateT = 0;
  f.attackHasHit = false;
  EC.audio.special();
  if (sp.kind === 'projectile') {
    match.projectiles.push({
      x: f.x + f.facing * 46, y: f.y - 78, vx: f.facing * 9,
      owner: f, damage: sp.damage, life: 70,
    });
  } else if (sp.kind === 'leap') {
    f.vy = -19;
    f.vx = f.facing * 7;
    f.onGround = false;
  } else if (sp.kind === 'dash') {
    f.vx = f.facing * 14;
  }
  return true;
}

function attackFrame(f, kind) {
  var mv = kind === 'punch' ? f.def.punch : f.def.kick;
  return { startup: mv.startup, active: mv.active, total: mv.startup + mv.active + mv.recover };
}

function hurtDefender(att, def, dmg, match, knock) {
  var blocked = def.state === 'block' && def.onGround && def.facing !== att.facing;
  var dealt = blocked ? 1 : dmg;
  def.hp = Math.max(0, def.hp - dealt);
  att.meter = Math.min(100, att.meter + (blocked ? 4 : 8));
  def.meter = Math.min(100, def.meter + (blocked ? 6 : 4));
  if (blocked) {
    EC.audio.block();
    addSpark(match, def.x - def.facing * 30, def.y - 80, '#9fe8ff', 6);
  } else {
    def.state = 'hurt';
    def.stateT = 0;
    def.vx = att.facing * (knock || 3);
    def.flash = 6;
    match.shake = Math.max(match.shake, 4);
    addSpark(match, def.x - def.facing * 26, def.y - 80, '#ffd23f', 12);
    if (dmg >= 10) EC.audio.kick(); else EC.audio.punch();
  }
  return dealt;
}

function addSpark(match, x, y, color, n) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2;
    var sp = 1 + Math.random() * 4;
    match.sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 14 + Math.random() * 10, color: color });
  }
}

function reachCheck(att, def, mv) {
  var gap = Math.abs(def.x - att.x);
  var facingRight = (def.x - att.x) * att.facing > 0;
  return facingRight && gap < mv.range + 20 && Math.abs(def.y - att.y) < 90;
}

function updateFighter(f, foe, input, match) {
  var A = EC.ARENA;
  f.flash = Math.max(0, f.flash - 1);
  if (f.stateT !== undefined) f.stateT++;

  // Face the foe while standing.
  if ((f.state === 'idle' || f.state === 'walk' || f.state === 'block') && f.onGround) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  switch (f.state) {
    case 'idle':
    case 'walk': {
      if (input.block && f.onGround) { f.state = 'block'; f.stateT = 0; f.vx = 0; break; }
      if (input.jump && f.onGround) {
        f.state = 'jump'; f.stateT = 0; f.vy = f.def.jump; f.onGround = false;
        EC.audio.jump();
        break;
      }
      if (input.punch) { startAttack(f, 'punch'); break; }
      if (input.kick) { startAttack(f, 'kick'); break; }
      if (input.special) { startSpecial(f, match); break; }
      var dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (dir !== 0) { f.state = 'walk'; f.vx = dir * f.def.speed; }
      else { f.state = 'idle'; f.vx = 0; }
      break;
    }
    case 'block': {
      f.vx = 0;
      if (!input.block) { f.state = 'idle'; f.stateT = 0; }
      else if (input.jump && f.onGround) { f.state = 'jump'; f.stateT = 0; f.vy = f.def.jump; f.onGround = false; }
      break;
    }
    case 'jump': {
      var jd = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      f.vx = jd * f.def.speed * 0.9;
      if (input.punch) { startAttack(f, 'punch'); break; }
      if (input.kick) { startAttack(f, 'kick'); break; }
      if (f.onGround) { f.state = 'idle'; f.stateT = 0; }
      break;
    }
    case 'punch':
    case 'kick': {
      var fr = attackFrame(f, f.state);
      var mv = f.state === 'punch' ? f.def.punch : f.def.kick;
      if (!f.attackHasHit && f.stateT >= fr.startup && f.stateT < fr.startup + fr.active) {
        if (foe.state !== 'down' && reachCheck(f, foe, mv)) {
          f.attackHasHit = true;
          hurtDefender(f, foe, mv.damage, match, mv.damage >= 10 ? 5 : 3);
        }
      }
      if (f.stateT >= fr.total) { f.state = f.onGround ? 'idle' : 'jump'; f.stateT = 0; }
      break;
    }
    case 'special': {
      var sp = f.def.special;
      if (sp.kind === 'dash') {
        if (f.stateT < 10) f.vx = f.facing * 14; else f.vx = 0;
        if (!f.attackHasHit && f.stateT >= 3 && foe.state !== 'down' && reachCheck(f, foe, sp)) {
          f.attackHasHit = true;
          hurtDefender(f, foe, sp.damage, match, 7);
        }
        if (f.stateT >= 22) { f.state = 'idle'; f.stateT = 0; }
      } else if (sp.kind === 'slam') {
        if (f.stateT === 12) {
          match.shake = 9;
          EC.audio.kick();
          if (foe.state !== 'down' && Math.abs(foe.x - f.x) < sp.range + 20 && foe.onGround) {
            hurtDefender(f, foe, sp.damage, match, 6);
          }
          for (var i = 0; i < 16; i++) addSpark(match, f.x + (Math.random() - 0.5) * 160, A.floor, '#c9a227', 1);
        }
        if (f.stateT >= 30) { f.state = 'idle'; f.stateT = 0; }
      } else if (sp.kind === 'projectile') {
        if (f.stateT >= 18) { f.state = 'idle'; f.stateT = 0; }
      } else if (sp.kind === 'leap') {
        if (f.onGround && f.stateT > 4) {
          // Landed: shockwave hit.
          match.shake = 8;
          EC.audio.kick();
          if (foe.state !== 'down' && Math.abs(foe.x - f.x) < sp.range + 20) {
            hurtDefender(f, foe, sp.damage, match, 6);
          }
          for (var j = 0; j < 14; j++) addSpark(match, f.x + (Math.random() - 0.5) * 140, A.floor, '#a7f3c9', 1);
          f.state = 'idle'; f.stateT = 0;
        }
        if (f.stateT >= 70) { f.state = 'idle'; f.stateT = 0; }
      }
      break;
    }
    case 'hurt': {
      if (f.stateT >= 12) { f.state = f.onGround ? 'idle' : 'jump'; f.stateT = 0; }
      break;
    }
    case 'down': {
      f.vx = 0;
      break;
    }
  }

  // Physics.
  if (!f.onGround) f.vy += A.gravity;
  f.x += f.vx;
  f.y += f.vy;
  if (f.y >= A.floor) {
    f.y = A.floor;
    f.vy = 0;
    if (!f.onGround) { f.onGround = true; if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; } }
  }
  if (f.state === 'hurt' || f.state === 'down') f.vx *= 0.86;
  f.x = Math.max(56, Math.min(A.width - 56, f.x));

  // Body push: fighters cannot pass through each other.
  var gap = f.x - foe.x;
  if (Math.abs(gap) < 52 && Math.abs(f.y - foe.y) < 100) {
    var push = (52 - Math.abs(gap)) / 2 * (gap >= 0 ? 1 : -1);
    f.x += push;
    foe.x -= push;
    f.x = Math.max(56, Math.min(A.width - 56, f.x));
    foe.x = Math.max(56, Math.min(A.width - 56, foe.x));
  }
}

function updateProjectiles(match) {
  for (var i = match.projectiles.length - 1; i >= 0; i--) {
    var pr = match.projectiles[i];
    pr.x += pr.vx;
    pr.life--;
    var foe = pr.owner === match.p1 ? match.p2 : match.p1;
    if (foe.state !== 'down' && Math.abs(foe.x - pr.x) < 34 && Math.abs((foe.y - 80) - pr.y) < 70) {
      hurtDefender(pr.owner, foe, pr.damage, match, 5);
      match.projectiles.splice(i, 1);
      continue;
    }
    if (pr.life <= 0 || pr.x < 0 || pr.x > EC.ARENA.width) match.projectiles.splice(i, 1);
  }
}

function updateSparks(match) {
  for (var i = match.sparks.length - 1; i >= 0; i--) {
    var s = match.sparks[i];
    s.x += s.vx; s.y += s.vy; s.vy += 0.25; s.life--;
    if (s.life <= 0) match.sparks.splice(i, 1);
  }
  match.shake = Math.max(0, match.shake - 0.5);
}

function endRound(match, roundWinner) {
  roundWinner.roundsWon++;
  match.phase = 'roundEnd';
  match.phaseT = 0;
  var loser = roundWinner === match.p1 ? match.p2 : match.p1;
  loser.state = 'down';
  loser.stateT = 0;
  loser.vx = 0;
  if (roundWinner.roundsWon >= EC.ARENA.roundsToWin) {
    match.phase = 'matchEnd';
    match.winner = roundWinner;
    match.message = 'K.O.!';
    EC.audio.ko();
  } else {
    match.message = 'ROUND ' + match.round + ' — ' + roundWinner.def.name + ' WINS';
    EC.audio.ko();
  }
  match.messageT = 0;
}

function resetRound(match) {
  match.p1 = EC.newFighter(match.p1.def, 300, 1);
  match.p2 = EC.newFighter(match.p2.def, 660, -1);
  match.p1.roundsWon = match._w1 || 0;
  match.p2.roundsWon = match._w2 || 0;
  match.timer = EC.ARENA.roundTime;
  match.projectiles = [];
  match.sparks = [];
  match.phase = 'intro';
  match.phaseT = 0;
  match.message = 'ROUND ' + match.round;
  match.messageT = 0;
}

// Advance the match one frame (60fps). `input` is { p1, p2 } from EC.input.poll().
EC.stepMatch = function (match, input) {
  match.phaseT++;
  match.messageT++;
  updateSparks(match);

  if (match.phase === 'intro') {
    if (match.phaseT === 1) EC.audio.round();
    if (match.phaseT > 70) { match.phase = 'fight'; match.phaseT = 0; match.message = 'FIGHT!'; match.messageT = 0; }
    return;
  }
  if (match.phase === 'roundEnd') {
    if (match.phaseT > 110) {
      match._w1 = match.p1.roundsWon;
      match._w2 = match.p2.roundsWon;
      match.round++;
      resetRound(match);
    }
    return;
  }
  if (match.phase === 'matchEnd') return;

  // Fight phase.
  match.timer -= 1 / 60;
  updateFighter(match.p1, match.p2, input.p1, match);
  updateFighter(match.p2, match.p1, input.p2, match);
  updateProjectiles(match);

  if (match.p1.hp <= 0) endRound(match, match.p2);
  else if (match.p2.hp <= 0) endRound(match, match.p1);
  else if (match.timer <= 0) {
    match.timer = 0;
    if (match.p1.hp === match.p2.hp) {
      // Draw: both take the round as a loss-free reset with full health.
      match._w1 = match.p1.roundsWon;
      match._w2 = match.p2.roundsWon;
      match.round++;
      match.message = 'TIME UP — DRAW';
      match.phase = 'roundEnd';
      match.phaseT = 0;
    } else {
      endRound(match, match.p1.hp > match.p2.hp ? match.p1 : match.p2);
    }
  }
};

// Headless self-test: run a scripted match with no browser. Returns a report.
EC.simulateMatch = function (def1, def2) {
  var match = EC.newMatch(def1, def2);
  var log = [];
  var frames = 0;
  var idle = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
  function aiInput(f, foe, tick) {
    var inp = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
    var gap = foe.x - f.x;
    if (Math.abs(gap) > 70) inp.right = gap > 0;
    if (Math.abs(gap) > 70) inp.left = gap < 0;
    if (Math.abs(gap) <= 80 && tick % 17 === 0) inp.punch = true;
    if (Math.abs(gap) <= 95 && tick % 29 === 0) inp.kick = true;
    if (f.meter >= 50 && tick % 53 === 0) inp.special = true;
    if (tick % 41 === 0) inp.jump = true;
    return inp;
  }
  while (match.phase !== 'matchEnd' && frames < 60 * 60 * 4) {
    var tick = frames;
    EC.stepMatch(match, { p1: aiInput(match.p1, match.p2, tick), p2: aiInput(match.p2, match.p1, tick + 7) });
    frames++;
    if (match.phase === 'roundEnd' && match.phaseT === 1) {
      log.push('round ' + match.round + ' ended: P1 hp ' + match.p1.hp + ' P2 hp ' + match.p2.hp +
        ' score ' + match.p1.roundsWon + '-' + match.p2.roundsWon);
    }
  }
  return {
    frames: frames,
    roundsPlayed: match.round,
    score: match.p1.roundsWon + '-' + match.p2.roundsWon,
    winner: match.winner ? match.winner.def.name : null,
    p1hp: match.p1.hp,
    p2hp: match.p2.hp,
    log: log,
    finished: match.phase === 'matchEnd',
  };
};
