const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const runtime = fs.readFileSync(path.join(root, 'watchface/index.js'), 'utf8');

test('manifest keeps the registered face identity', () => {
  assert.equal(manifest.app.appType, 'watchface');
  assert.equal(manifest.app.appId, 1138265);
  assert.equal(manifest.app.version.name, require('../package.json').version);
  assert.deepEqual(manifest.targets['active-max'].platforms.map(p => p.deviceSource).sort(),
    [9568512, 9568513, 9568515, 9572608, 9572609, 9572611]);
});

test('runtime keeps the paired timer protocol', () => {
  assert.match(runtime, /balance21-timer/);
  assert.match(runtime, /readSharedTimer/);
  assert.match(runtime, /timer-tap\.png/);
  assert.match(runtime, /TIMER_APP_ID/);
  assert.match(runtime, /countdownTemplate/);
  assert.match(runtime, /updateWorldOrTimer/);
});

test('the timer tap target asset is packaged', () => {
  assert.ok(fs.existsSync(path.join(root, 'assets/active-max/timer-tap.png')));
});
