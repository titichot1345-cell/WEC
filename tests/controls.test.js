import { afterEach, expect, test, vi } from 'vitest';
import { Controls } from '../src/input/controls.js';

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const pads = [];
  const actions = { pause: vi.fn(), camera: vi.fn(), reset: vi.fn(), pit: vi.fn() };
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('navigator', { getGamepads: () => pads });
  const hud = { hidden: false };
  const pause = { id: 'pause-overlay', hidden: true };
  const settings = { id: 'settings-overlay', hidden: true };
  const pedal = Object.assign(new EventTarget(), { dataset: { hold: 'throttle' },
    classList: { add: vi.fn(), remove: vi.fn() }, setPointerCapture: vi.fn() });
  const shift = Object.assign(new EventTarget(), { dataset: { shift: '1' } });
  const root = {
    closest: () => hud,
    ownerDocument: { querySelectorAll: () => [pause, settings] },
    querySelectorAll: selector => ({ '[data-hold]': [pedal], '[data-shift]': [shift] })[selector] ?? []
  };
  const controls = new Controls(root, actions);
  return { controls, pads, actions, hud, pause, settings, pedal, shift };
}

function pad(index, pressed = [], id = 'standard') {
  return {
    connected: true, index, id, axes: [0.5],
    buttons: Array.from({ length: 10 }, (_, i) => ({
      pressed: pressed.includes(i), value: i === 7 ? 0.6 : Number(pressed.includes(i))
    }))
  };
}

function key(code, options = {}) {
  window.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code }, options));
}

test('reconnecting with held buttons restores axes without an unwanted shift, camera or pause', () => {
  const { controls, pads, actions } = setup();
  pads.push(null, pad(1));
  controls.read(false);
  pads[1].connected = false;
  key('KeyA');
  controls.held.set(2, 'brake');
  expect(controls.read(false)).toMatchObject({ throttle: 0, steer: 1, brake: 1 });
  pads[1] = pad(1, [3, 5, 9]);
  expect(controls.read(false)).toMatchObject({ throttle: 0.6, steer: -0.5, brake: 1, shift: 0 });
  expect(actions.pause).not.toHaveBeenCalled();
  expect(actions.camera).not.toHaveBeenCalled();
  pads[1] = pad(1);
  controls.read(false);
  pads[1] = pad(1, [3, 5, 9]);
  expect(controls.read(false).shift).toBe(1);
  expect(controls.read(false).shift).toBe(0);
  expect(actions.pause).toHaveBeenCalledTimes(1);
  expect(actions.camera).toHaveBeenCalledTimes(1);
});

test('switching slots or swapping models in the same slot establishes a new button baseline', () => {
  const { controls, pads } = setup();
  pads.push(pad(0), pad(1, [4]));
  controls.read(false);
  pads[0] = null;
  expect(controls.read(false).shift).toBe(0);
  pads[1] = pad(1, [5], 'replacement');
  expect(controls.read(false).shift).toBe(0);
  pads[1] = pad(1, [4], 'replacement');
  expect(controls.read(false).shift).toBe(-1);
});

test('a disconnect event between frames also covers reconnecting the same model and index', () => {
  const { controls, pads, actions } = setup();
  pads.push(pad(0));
  controls.read(true);
  window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: pads[0] }));
  pads[0] = pad(0, [9]);
  controls.read(true);
  expect(actions.pause).not.toHaveBeenCalled();
});

test('clearing controls rejects old key repeats and held gamepad buttons until a fresh press', () => {
  const { controls, pads, actions } = setup();
  pads.push(pad(0));
  key('KeyW');
  expect(controls.read(true).throttle).toBe(1);
  window.dispatchEvent(new Event('blur'));
  key('KeyW', { repeat: true });
  pads[0] = pad(0, [3]);
  expect(controls.read(true).throttle).toBe(0.6);
  expect(actions.camera).not.toHaveBeenCalled();
  key('KeyW');
  expect(controls.read(true).throttle).toBe(1);
});

test('browser shortcuts leave race controls alone', () => {
  const { controls, actions } = setup();
  key('KeyW', { ctrlKey: true });
  key('KeyR', { metaKey: true });
  key('KeyC', { altKey: true });
  expect(controls.read(false).throttle).toBe(0);
  expect(actions.reset).not.toHaveBeenCalled();
  expect(actions.camera).not.toHaveBeenCalled();
  key('KeyC');
  expect(actions.camera).toHaveBeenCalledOnce();
});

test('a pause that clears controls cancels same-frame commands and isolates a swapped pad', () => {
  const { controls, pads, actions } = setup();
  // The real pause callback synchronously clears the current input frame.
  actions.pause.mockImplementation(controls.clear);
  pads.push(pad(0));
  controls.read(false);
  key('KeyA');
  pads[0] = pad(0, [3, 5, 9]);
  const paused = controls.read(false);
  expect(actions.pause).toHaveBeenCalledOnce();
  expect(actions.camera).not.toHaveBeenCalled();
  expect(paused).toEqual({ throttle: 0, brake: 0, steer: 0, shift: 0, autoShift: false });

  pads[0] = pad(0, [3, 4, 9], 'another model');
  controls.clear(); // resume
  expect(controls.read(false)).toMatchObject({ shift: 0, throttle: 0.6, steer: -0.5 });
  expect(actions.camera).not.toHaveBeenCalled();
  expect(actions.pause).toHaveBeenCalledOnce();
  pads[0] = pad(0, [], 'another model');
  controls.read(false);
  pads[0] = pad(0, [3, 4], 'another model');
  expect(controls.read(false).shift).toBe(-1);
  expect(actions.camera).toHaveBeenCalledOnce();
});

test('pause blocks camera, shifts and throttle but leaves resume and menu buttons usable', () => {
  const { controls, actions, pause } = setup();
  pause.hidden = false;
  for (const code of ['KeyC', 'KeyE', 'KeyW', 'KeyR', 'KeyB']) key(code);
  const space = Object.assign(new Event('keydown', { cancelable: true }), { code: 'Space' });
  window.dispatchEvent(space);
  expect(space.defaultPrevented).toBe(false);
  expect(actions.pit).not.toHaveBeenCalled();
  expect(actions.camera).not.toHaveBeenCalled();
  expect(actions.reset).not.toHaveBeenCalled();
  expect(controls.read(false)).toMatchObject({ throttle: 0, brake: 0, shift: 0 });
  key('Escape');
  expect(actions.pause).toHaveBeenCalledOnce();
  pause.hidden = true;
  key('KeyW', { repeat: true });
  expect(controls.read(false).throttle).toBe(0);
  key('KeyC');
  key('KeyE');
  expect(actions.camera).toHaveBeenCalledOnce();
  expect(controls.read(false).shift).toBe(1);
});

test('garage and settings reject mouse or touch driving commands', () => {
  const { controls, actions, hud, settings, pedal, shift } = setup();
  function press() {
    for (const button of [pedal, shift]) {
      button.dispatchEvent(Object.assign(new Event('pointerdown', { cancelable: true }), { pointerId: 3 }));
    }
    key('KeyC');
  }
  hud.hidden = true;
  press();
  expect(controls.read(false)).toMatchObject({ throttle: 0, shift: 0 });
  hud.hidden = false;
  settings.hidden = false;
  key('KeyP');
  expect(actions.pause).not.toHaveBeenCalled();
  press();
  expect(controls.read(false)).toMatchObject({ throttle: 0, shift: 0 });
  expect(actions.camera).not.toHaveBeenCalled();
  expect(pedal.setPointerCapture).not.toHaveBeenCalled();
  settings.hidden = true;
  press();
  expect(controls.read(false)).toMatchObject({ throttle: 1, shift: 1 });
});
