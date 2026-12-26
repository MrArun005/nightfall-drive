import test from 'node:test';
import assert from 'node:assert/strict';
import { ScreenPixels } from '../src/core/screenPixels.js';
import { PixelLadder } from '../src/phone/pixels.js';

for (const mobile of [false, true]) {
  const make = () => {
    const store = { getItem: () => '{"at":2,"t":0}', setItem() {} };
    return mobile ? new PixelLadder(store, 0) : new ScreenPixels({ store, now: 0 });
  };
  function frames(controller, ms, count) {
    controller.scale?.(3840, 2160, 1);
    for (let i = 0; i < count; i++) {
      if (controller.frame(ms, 0)) controller.scale?.(3840, 2160, 1);
    }
  }
  const device = mobile ? 'phone' : 'desktop';
  test(device + ' recovers from a cached low resolution after stable frames', () => {
    const c = make();
    frames(c, 16.67, 400);
    assert.equal(c.at, 2);
    frames(c, 16.67, 1000);
    assert.equal(c.at, 0);
  });
  test(device + ' restores the last smooth resolution and delays retry', () => {
    const c = make();
    frames(c, 16.67, 650);
    assert.equal(c.at, 1);
    frames(c, 35, 160);
    assert.equal(c.at, 2);
    frames(c, 16.67, 1000);
    assert.equal(c.at, 2);
  });
}
