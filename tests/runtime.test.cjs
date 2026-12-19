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

test('clock swaps font and colon on both display layers', () => {
  const vm=require('node:vm');
  const normal=Array.from({length:4},()=>({})),aod=Array.from({length:4},()=>({}));
  const scope={digits:normal,aod,colonLayers:[null,null],balance3Positions:[56,144,252,340],clockFont:0,
    N:1,A:2,time:{hour:10,minute:9},pad:n=>String(n).padStart(2,'0'),DESIGN:require('../metrics.json'),
    img:(x,y,src,layer)=>({x,y,src,layer}),hmUI:{prop:{MORE:1,VISIBLE:2}},
    set:(w,p,v)=>p===1?Object.assign(w,v):w.visible=v};
  const clock=runtime.slice(runtime.indexOf('  function clock(isAod)'),runtime.indexOf('  // Frame zero'));
  vm.runInNewContext(clock,scope);
  scope.clock(false);assert.equal(normal[0].src,'time/hour/1.png');assert.equal(scope.colonLayers[0],null);
  scope.clockFont=1;scope.clock(false);scope.clock(true);
  assert.equal(normal[0].src,'time/balance3/hour/1.png');assert.equal(normal[2].src,'time/balance3/minute/0.png');
  assert.equal(aod[3].src,'time/balance3/aod/9.png');
  assert.equal(scope.colonLayers[0].visible,true);assert.equal(scope.colonLayers[1].visible,true);
  assert.ok(normal[1].x+normal[1].w<=scope.colonLayers[0].x&&normal[2].x>=scope.colonLayers[0].x+16,'Leave room for the colon');
  scope.clockFont=0;scope.clock(false);scope.clock(true);
  assert.equal(scope.colonLayers[0].visible,false);assert.equal(scope.colonLayers[1].visible,false);
});

test('countdown redraw and previous callback counts survive delegate stop and resume', () => {
  const vm=require('node:vm');
  let seconds=300, tick, banner='', redraws=0, visible=true;
  const scope={active:()=>visible,N:1,readSharedTimer:()=>({durationSeconds:300}),timerRemaining:()=>seconds,
    label(){},pad:n=>String(n).padStart(2,'0'),timer:{createTimer(a,b,cb){tick=cb;return 1},stopTimer(){tick=null}},
    hmUI:{widget:{TEXT:1},align:{},prop:{TEXT:1},createWidget:()=>({setProperty:(p,v)=>banner=v}),redraw(){redraws++}}};
  vm.runInNewContext(runtime.slice(runtime.indexOf('  let countdownPoll='),runtime.indexOf("  img(0,0,'background.png')")),scope);
  scope.updateWorldOrTimer(true);seconds--;tick();tick();assert.equal(redraws,3);
  scope.stopCountdownPoll();scope.stopCountdownPoll();assert.equal(tick,null);
  scope.updateWorldOrTimer(true);assert.match(banner,/Ticks 0\/0 +Prev 2\/1/);
  visible=false;tick();assert.equal(redraws,4);
  visible=true;scope.hmUI.redraw=()=>{throw Error('unsupported')};seconds--;tick();seconds--;tick();assert.match(banner,/Ticks 3\/2 .*error/);
});
