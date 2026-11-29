// Ember Clash — roster and arena constants.
// Every fighter is an original character: own name, colours, reach and special move.
'use strict';

var EC = window.EC || (window.EC = {});

EC.ARENA = {
  width: 960,
  height: 540,
  floor: 470,
  gravity: 0.9,
  roundTime: 60,
  roundsToWin: 2,
};

EC.FIGHTERS = [
  {
    id: 'raka',
    name: 'RAKA',
    title: 'Ember Fox',
    body: '#e8641f', dark: '#8f2f06', light: '#ffb347', accent: '#ffd23f',
    speed: 4.6, jump: -16.5, weight: 1.0,
    punch: { damage: 6, range: 64, reach: 46, startup: 4, active: 4, recover: 9 },
    kick:  { damage: 10, range: 84, reach: 58, startup: 8, active: 5, recover: 14 },
    special: { name: 'Foxfire Dash', kind: 'dash', cost: 50, damage: 16, range: 120 },
    blurb: 'Fast paws, faster fire. Dashes through guards.',
  },
  {
    id: 'bima',
    name: 'BIMA',
    title: 'Stone Rhino',
    body: '#7d8aa0', dark: '#39445a', light: '#c3d2e8', accent: '#9fe870',
    speed: 3.1, jump: -14.0, weight: 1.5,
    punch: { damage: 9, range: 62, reach: 44, startup: 6, active: 5, recover: 12 },
    kick:  { damage: 14, range: 82, reach: 56, startup: 11, active: 6, recover: 18 },
    special: { name: 'Quake Slam', kind: 'slam', cost: 50, damage: 18, range: 130 },
    blurb: 'Slow, heavy, unstoppable. Shakes the whole arena.',
  },
  {
    id: 'sari',
    name: 'SARI',
    title: 'Storm Crane',
    body: '#3fa7d6', dark: '#14486b', light: '#a5e3ff', accent: '#f4f1de',
    speed: 3.9, jump: -17.5, weight: 0.9,
    punch: { damage: 6, range: 78, reach: 56, startup: 5, active: 4, recover: 10 },
    kick:  { damage: 9, range: 98, reach: 68, startup: 9, active: 5, recover: 13 },
    special: { name: 'Gale Feather', kind: 'projectile', cost: 50, damage: 14, range: 320 },
    blurb: 'Long reach, longer temper. Throws storm feathers.',
  },
  {
    id: 'kala',
    name: 'KALA',
    title: 'Tide Frog',
    body: '#4caf6d', dark: '#14532d', light: '#a7f3c9', accent: '#fde047',
    speed: 4.1, jump: -20.0, weight: 0.95,
    punch: { damage: 7, range: 60, reach: 44, startup: 4, active: 4, recover: 9 },
    kick:  { damage: 11, range: 80, reach: 56, startup: 8, active: 5, recover: 13 },
    special: { name: 'Bubble Burst', kind: 'leap', cost: 50, damage: 17, range: 110 },
    blurb: 'Leaps over everything, lands on everyone.',
  },
];

EC.CONTROLS = {
  p1: {
    label: 'PLAYER 1',
    left: 'A', right: 'D', jump: 'W', block: 'S',
    punch: 'F', kick: 'G', special: 'H',
    keys: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  },
  p2: {
    label: 'PLAYER 2',
    left: '←', right: '→', jump: '↑', block: '↓',
    punch: 'K', kick: 'L', special: ';',
    keys: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'KeyK', kick: 'KeyL', special: 'Semicolon' },
  },
};
