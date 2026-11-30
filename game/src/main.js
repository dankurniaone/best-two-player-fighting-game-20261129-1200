// Ember Clash — game loop and screens: title, character select, fight, rematch.
// Wires input, engine and renderer together and drives the 60fps loop.
//
// Round 3: matches alternate arenas. A fresh match plays on the stage
// after the last one (rooftops, then bamboo grove, then rooftops), so a
// rematch never looks like the same screenshot twice.
'use strict';

(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var statusEl = document.getElementById('status');
  var W = EC.ARENA.width;
  var H = EC.ARENA.height;

  function fitCanvas() {
    var scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  var shot = EC.shots.fromUrl();
  var screen = shot ? shot.screen : 'title';
  var match = shot ? shot.match : null;
  var sel = shot ? shot.sel : { p1: 0, p2: 2, t: 0 };
  var t = shot ? 120 : 0;
  var shotReady = false;
  var stagePick = 0;

  function announce(text) {
    if (statusEl) statusEl.textContent = text;
  }

  function startMatch() {
    match = EC.newMatch(EC.FIGHTERS[sel.p1], EC.FIGHTERS[sel.p2], stagePick);
    stagePick = (stagePick + 1) % EC.STAGES.length;
    match.message = 'ROUND 1';
    screen = 'fight';
    EC.audio.unlock();
    EC.audio.round();
    announce(match.p1.def.name + ' versus ' + match.p2.def.name + ' on ' + EC.STAGES[match.stage].name + '. Round 1. Fight!');
  }

  function stepTitle(input) {
    if (input.confirm) {
      EC.audio.select();
      screen = 'select';
    }
  }

  function stepSelect(input) {
    if (input.cycleP1 !== 0) { sel.p1 = (sel.p1 + input.cycleP1 + EC.FIGHTERS.length) % EC.FIGHTERS.length; EC.audio.select(); }
    if (input.cycleP2 !== 0) { sel.p2 = (sel.p2 + input.cycleP2 + EC.FIGHTERS.length) % EC.FIGHTERS.length; EC.audio.select(); }
    if (input.confirm) startMatch();
    if (input.back) screen = 'title';
  }

  function stepFight(input) {
    EC.stepMatch(match, input);
    if (match.phase === 'matchEnd') {
      announce(match.winner.def.name + ' wins the arena. Press R for a rematch.');
    }
    if (input.restart && match.phase === 'matchEnd') {
      sel.p1 = (sel.p1 + 1) % EC.FIGHTERS.length;
      startMatch();
    }
  }

  function frame() {
    t++;
    if (sel) sel.t = t;
    var input = EC.input.poll();
    if (input.mute) {
      var muted = EC.audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (!shot) {
      if (screen === 'title') stepTitle(input);
      else if (screen === 'select') stepSelect(input);
      else stepFight(input);
    }
    EC.render.draw(ctx, screen, match, sel, t);
    if (shot && !shotReady) {
      shotReady = true;
      window.__shotReady = true;
      document.title = 'Ember Clash — ' + (shot.screen === 'fight' ? (match.phase === 'matchEnd' ? 'KO' : 'fight') : shot.screen);
    }
    requestAnimationFrame(frame);
  }

  // Expose the live state for play-testing and debugging from the console.
  window.EC.game = {
    screen: function () { return screen; },
    match: function () { return match; },
    startMatch: startMatch,
  };

  announce('Ember Clash. Two player fighting game. Press Enter to fight.');
  requestAnimationFrame(frame);
})();
