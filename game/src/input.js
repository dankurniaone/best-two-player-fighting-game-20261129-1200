// Ember Clash — keyboard input. Tracks held keys and fresh presses per frame,
// so both players' controls answer at the same time on one keyboard.
'use strict';

EC.input = (function () {
  var held = {};
  var pressed = {};
  var anyKey = null;

  window.addEventListener('keydown', function (e) {
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') {
      e.preventDefault();
    }
    if (!held[e.code]) pressed[e.code] = true;
    held[e.code] = true;
    anyKey = e.code;
  });

  window.addEventListener('keyup', function (e) {
    held[e.code] = false;
  });

  window.addEventListener('blur', function () {
    held = {};
  });

  function readPlayer(map) {
    return {
      left: !!held[map.left],
      right: !!held[map.right],
      jump: !!pressed[map.jump],
      block: !!held[map.block],
      punch: !!pressed[map.punch],
      kick: !!pressed[map.kick],
      special: !!pressed[map.special],
    };
  }

  return {
    // Snapshot both players' controls for this frame, then clear fresh presses.
    poll: function () {
      var out = {
        p1: readPlayer(EC.CONTROLS.p1.keys),
        p2: readPlayer(EC.CONTROLS.p2.keys),
        confirm: !!pressed.Enter || !!pressed.Space,
        back: !!pressed.Escape,
        restart: !!pressed.KeyR,
        mute: !!pressed.KeyM,
        // Character-select cycling, read from the same fresh presses.
        cycleP1: (!!pressed.KeyD ? 1 : 0) - (!!pressed.KeyA ? 1 : 0),
        cycleP2: (!!pressed.ArrowRight ? 1 : 0) - (!!pressed.ArrowLeft ? 1 : 0),
      };
      pressed = {};
      return out;
    },
    // A key was pressed since the last poll (for menus that listen directly).
    takeAnyKey: function () {
      var k = anyKey;
      anyKey = null;
      return k;
    },
    isHeld: function (code) { return !!held[code]; },
    wasPressed: function (code) { return !!pressed[code]; },
  };
})();
