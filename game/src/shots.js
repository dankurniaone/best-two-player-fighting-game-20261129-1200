// Ember Clash — deterministic screenshot scenes for ?shot=.
// Each scene sets the match up exactly, so a screenshot is a real render of the
// game's own code in a fixed, readable state. Not used during normal play.
'use strict';

EC.shots = (function () {
  function applyShot(name) {
    var m = EC.newMatch(EC.FIGHTERS[0], EC.FIGHTERS[2]);
    if (name === 'fight') {
      m.phase = 'fight';
      m.phaseT = 200;
      m.timer = 47;
      m.p1.hp = 62;
      m.p2.hp = 41;
      m.p1.meter = 74;
      m.p2.meter = 38;
      m.p1.x = 400; m.p1.state = 'kick'; m.p1.stateT = 9; m.p1.facing = 1;
      m.p2.x = 500; m.p2.state = 'hurt'; m.p2.stateT = 4; m.p2.facing = -1; m.p2.flash = 4;
      m.p1.roundsWon = 1;
      m.message = '';
      m.messageT = 999;
      EC.shots._sparks(m);
      return { screen: 'fight', match: m, sel: null };
    }
    if (name === 'ko') {
      m.phase = 'matchEnd';
      m.phaseT = 60;
      m.timer = 23;
      m.p1.hp = 34;
      m.p2.hp = 0;
      m.p1.meter = 20;
      m.p2.meter = 0;
      m.p1.x = 420; m.p1.state = 'idle'; m.p1.facing = 1;
      m.p2.x = 560; m.p2.state = 'down'; m.p2.facing = -1;
      m.p1.roundsWon = 2;
      m.p2.roundsWon = 1;
      m.winner = m.p1;
      m.message = 'K.O.!';
      return { screen: 'fight', match: m, sel: null };
    }
    if (name === 'select') {
      return { screen: 'select', match: null, sel: { p1: 0, p2: 2, t: 0 } };
    }
    // Default: title.
    return { screen: 'title', match: null, sel: null };
  }

  return {
    // Read ?shot= from the page URL. Returns null during normal play.
    fromUrl: function () {
      try {
        var q = new URLSearchParams(window.location.search).get('shot');
        if (!q) return null;
        return applyShot(q);
      } catch (e) {
        return null;
      }
    },
    // A burst of hit sparks for the fight screenshot.
    _sparks: function (m) {
      for (var i = 0; i < 22; i++) {
        var a = Math.random() * Math.PI * 2;
        m.sparks.push({ x: 492 + (Math.random() - 0.5) * 30, y: 380 + (Math.random() - 0.5) * 30, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4 - 1, life: 24, color: i % 2 ? '#ffd23f' : '#ff8a3d' });
      }
    },
  };
})();
