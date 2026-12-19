// API 3 bridge for the frozen, approved Balance 2.1 rendering code.
const hmUI = __$$R$$__('@zos/ui')
const modernSensors = __$$R$$__('@zos/sensor')
const modernApp = __$$R$$__('@zos/app')
const modernRouter = __$$R$$__('@zos/router')
const modernFS = __$$R$$__('@zos/fs')
const sharedAPI = __$$R$$__('@zos/share-storage')
const hmSetting = {getScreenType: modernApp.getScene, screen_type: {WATCHFACE: modernApp.SCENE_WATCHFACE, AOD: modernApp.SCENE_AOD}}
const hmApp = {startApp: p => modernRouter.launchApp({appId: p.appid, url: p.url, native: false})}
const hmFS = {
  O_RDONLY: modernFS.O_RDONLY, O_WRONLY: modernFS.O_WRONLY, O_CREAT: modernFS.O_CREAT, O_TRUNC: modernFS.O_TRUNC,
  open: (path, flag) => modernFS.openSync({path, flag}), close: fd => modernFS.closeSync({fd}),
  read: (fd, buffer, offset, length) => modernFS.readSync({fd, buffer, options: {offset, length}}),
  write: (fd, buffer, offset, length) => modernFS.writeSync({fd, buffer, options: {offset, length}})
}
const hmSensor = {
  id: {TIME:'TIME',BATTERY:'BATTERY',STEP:'STEP',DISTANCE:'DISTANCE',HEART:'HEART',WEATHER:'WEATHER',WORLD_CLOCK:'WORLD_CLOCK'},
  event: {CHANGE:'CHANGE',LAST:'LAST',MINUTEEND:'MINUTE'},
  createSensor(name) {
    const types = {TIME:'Time',BATTERY:'Battery',STEP:'Step',DISTANCE:'Distance',HEART:'HeartRate',WEATHER:'Weather',WORLD_CLOCK:'WorldClock'}
    let native
    try {native = new modernSensors[types[name]]()} catch (error) {
      // Some firmware does not expose WorldClock to watch faces. The approved
      // renderer already has its Washington/DST fallback for this case.
      if (name === 'WORLD_CLOCK') return {init(){},uninit(){},getWorldClockInfo(){return null}}
      throw error
    }
    const callbacks = new Map()
    let minuteCallback = null, minuteRegistered = false
    const sensor = {
      event: {CHANGE:'CHANGE',LAST:'LAST',MINUTEEND:'MINUTE'},
      addEventListener(event, callback) {
        if (event === 'MINUTE') {
          minuteCallback = callback
          if (!minuteRegistered) {native.onPerMinute(() => {if (minuteCallback) minuteCallback()}); minuteRegistered = true}
        } else {callbacks.set(event,callback); native[event === 'LAST' ? 'onLastChange' : 'onChange'](callback)}
      },
      removeEventListener(event, callback) {
        if (event === 'MINUTE') minuteCallback = null
        else {native[event === 'LAST' ? 'offLastChange' : 'offChange'](callback); callbacks.delete(event)}
      }
    }
    if (name === 'TIME') {
      const getters = {hour:'getHours',minute:'getMinutes',week:'getDay',day:'getDate',month:'getMonth',utc:'getTime'}
      Object.keys(getters).forEach(key => Object.defineProperty(sensor,key,{get:()=>native[getters[key]]()}))
    } else if (name === 'HEART') Object.defineProperty(sensor,'last',{get:()=>native.getLast()})
    else if (name === 'WEATHER') sensor.getForecastWeather = () => typeof native.getForecastWeather === 'function' ? native.getForecastWeather() : native.getForecast()
    else if (name === 'WORLD_CLOCK') {sensor.init = () => {}; sensor.uninit = () => {}; sensor.getWorldClockInfo = i => native.getInfo(i)}
    else Object.defineProperty(sensor,'current',{get:()=>native.getCurrent()})
    return sensor
  }
}
const timer = {createTimer: (_, repeat, callback) => setInterval(callback,repeat), stopTimer: id => clearInterval(id)}

const TIMER_APP_ID = 1139772
let timerStorage = null, timerFiles = null
try {timerStorage = new sharedAPI.TypedStorage(TIMER_APP_ID,'balance21-timer'); timerFiles = new sharedAPI.FileSystem(TIMER_APP_ID)} catch (_) {}
let lastTimerRaw = '', lastTimerState = null
function readSharedTimer(fromFile = false) {
  // The app can only change its state while it is open. Capture its durable
  // state on entry/normal refresh; countdown ticks only need the cached deadline.
  if (!fromFile) return lastTimerState
  let raw = ''
  // A shared-storage reader may still hold the previous running value after
  // Stop/Done. The JSON file written by the app is authoritative on resume.
  try {if (timerFiles) raw = timerFiles.readFileSync({path:'timer-state.json',options:{encoding:'utf8'}})} catch (_) {}
  if (!raw) try {if (timerStorage) raw = timerStorage.getString('timer','')} catch (_) {}
  if (raw !== lastTimerRaw) {
    lastTimerRaw = raw; lastTimerState = null
    try {const s = JSON.parse(raw); if (s.version === 1 && s.state === 'running' && Number.isFinite(s.endMs) && Number.isInteger(s.durationSeconds) && s.durationSeconds > 0 && s.durationSeconds <= 86399 && typeof s.token === 'string') lastTimerState = s} catch (_) {}
  }
  return lastTimerState
}
function timerRemaining(state) {return state ? Math.max(0,Math.ceil((state.endMs-Date.now())/1000)) : 0}


// Balance 2.1: fixed layout, passive sensors, native current-weather binding.
const DESIGN = {"chars":" 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.:%-","rimWidths":[6.79443359375,13.95947265625,8.412744140625,13.07001953125,13.378857421875,14.391845703125,13.774169921875,12.983544921875,12.736474609375,14.231250000000001,12.983544921875,16.38076171875,16.33134765625,15.651904296875001,16.603125000000002,15.120703125,14.144775390625,16.356054687500002,17.17138671875,6.9673828125,12.785888671875,16.232519531250002,14.50302734375,19.7162109375,17.714941406250002,16.33134765625,15.750732421875,16.62783203125,16.491943359375,15.577783203125,12.18056640625,16.57841796875,14.848925781250001,21.420996093750002,14.354785156250001,12.72412109375,13.76181640625,5.73203125,5.73203125,17.381396484375,12.131152343750001],"numberWidths":[16,8,16,16,18,16,16,16,16,16],"time":[{"x":0,"y":201,"w":84,"h":82},{"x":11.68,"y":201,"w":87,"h":84},{"x":0,"y":201,"w":84,"h":82},{"x":0,"y":201,"w":84,"h":82},{"x":0,"y":201,"w":84,"h":82},{"x":0,"y":201,"w":84,"h":82},{"x":0,"y":201,"w":84,"h":82},{"x":0,"y":201,"w":84,"h":82},{"x":0,"y":201,"w":84,"h":82},{"x":0.37,"y":200,"w":83,"h":87}],"weatherCrop":{"x":126,"y":80,"w":228,"h":65},"minusWidth":13,"degreeWidth":9} // GENERATED_DESIGN
const pad=n=>('0'+n).slice(-2)
const font=prefix=>Array.from({length:10},(_,i)=>prefix+i+'.png')
const polar=(r,a)=>({x:240+r*Math.sin(a*Math.PI/180),y:240-r*Math.cos(a*Math.PI/180)})
const clamp=v=>Math.max(0,Math.min(1,v))
function temperatureValue(value){
  if(typeof value==='number')return isFinite(value)&&value>=-100&&value<=150?value:null
  if(typeof value!=='string'||!/^\s*-?\d{1,3}(?:[°uCF])?\s*$/.test(value))return null
  return temperatureValue(parseInt(value,10))
}
function readNativeTemperature(widget){
  try{const v=temperatureValue(widget.getProperty(hmUI.prop.TEXT));if(v!==null)return v}catch(_){}
  try{const p=widget.getProperty(hmUI.prop.MORE,{});if(p&&typeof p==='object')return temperatureValue(p.text)}catch(_){}
  return null
}
function washingtonTime(utc){
  if(!(utc>0)||!isFinite(utc))return null
  const year=new Date(utc).getUTCFullYear()
  const march=1+(7-new Date(Date.UTC(year,2,1)).getUTCDay())%7+7
  const november=1+(7-new Date(Date.UTC(year,10,1)).getUTCDay())%7
  const dst=utc>=Date.UTC(year,2,march,7)&&utc<Date.UTC(year,10,november,6)
  const d=new Date(utc+(dst?-4:-5)*3600000)
  return {hour:d.getUTCHours(),minute:d.getUTCMinutes()}
}
function readWorldClock(world,utc){
  for(const method of ['getWorldClockCountInfo','getWorldClockInfo'])try{
    if(typeof world[method]!=='function')continue
    const c=world[method](0)
    if(c&&Number.isInteger(c.hour)&&Number.isInteger(c.minute)&&c.hour>=0&&c.hour<24&&c.minute>=0&&c.minute<60)return c
  }catch(_){}
  return washingtonTime(utc)
}
function validSun(v){return v&&Number.isInteger(v.hour)&&Number.isInteger(v.minute)&&v.hour>=0&&v.hour<24&&v.minute>=0&&v.minute<60}
function weatherIconIndex(index,tides,minutes){
  if(index>=26&&index<=28)return index
  const day=Array.isArray(tides)&&tides[0]
  if(!day||!validSun(day.sunrise)||!validSun(day.sunset))return index
  const rise=day.sunrise.hour*60+day.sunrise.minute,set=day.sunset.hour*60+day.sunset.minute
  if(rise>=set||minutes>=rise&&minutes<set)return index
  return index===3?28:index===0?26:index===1?27:index
}
function nextSun(tides,now){
  let next=null
  ;(Array.isArray(tides)?tides:[]).slice(0,2).forEach((day,d)=>{
    for(const kind of ['sunrise','sunset']){
      const v=day&&day[kind]
      if(validSun(v)){const at=d*1440+v.hour*60+v.minute;if(at>now&&(!next||at<next.at))next={at,label:(kind==='sunrise'?'RISE ':'SET ')+pad(v.hour)+':'+pad(v.minute)}}
    }
  })
  return next?next.label:'SUN --:--'
}
function formatDistance(v){return 'DIST '+(typeof v==='number'&&isFinite(v)&&v>=0?(v/1000).toFixed(1):'--')+' KM'}
WatchFace({
 build(){
  const sensors={},sensor=name=>sensors[name]=hmSensor.createSensor(hmSensor.id[name])
  const time=sensor('TIME'),battery=sensor('BATTERY'),step=sensor('STEP'),distance=sensor('DISTANCE'),heart=sensor('HEART'),weather=sensor('WEATHER'),world=sensor('WORLD_CLOCK')
  const N=hmUI.show_level.ONLY_NORMAL,A=hmUI.show_level.ONLY_AOD
  let paused=false,listening=false,worldReady=false
  let aodStyle=0,clockFont=0,settingsRead=false,fullRendered=false,aodTicks=null,lastSavedSnapshot=''
  const snapshotFields=Array(6).fill(''),aodFields=Array.from({length:6},()=>[])
  const active=()=>!paused&&hmSetting.getScreenType()===hmSetting.screen_type.WATCHFACE
  const cache=new Map(),normalListeners=[]
  const set=(w,p,v)=>{let c=cache.get(w);if(!c){c=new Map();cache.set(w,c)}const key=JSON.stringify(v);if(c.get(p)!==key){w.setProperty(p,v);c.set(p,key)}}
  const img=(x,y,src,layer=N)=>hmUI.createWidget(hmUI.widget.IMG,{x,y,src,show_level:layer})
  let countdownPoll=null,countdownTemplate='00:00'
  // RAM counters survive delegate pause/resume even if the display never repaints.
  let tickCount=0,changedCount=0,lastSeconds=null,previous='-',probe=null
  let redrawStatus=typeof hmUI.redraw==='function'?'ready':'unavailable'
  function drawProbe(){
    if(!probe)probe=hmUI.createWidget(hmUI.widget.TEXT,{x:65,y:284,w:350,h:20,text:'',text_size:14,color:0xffffff,align_h:hmUI.align.CENTER_H,align_v:hmUI.align.CENTER_V,show_level:N})
    probe.setProperty(hmUI.prop.TEXT,'Ticks '+tickCount+'/'+changedCount+'   Prev '+previous+'   '+redrawStatus)
    if(redrawStatus==='ready'||redrawStatus==='ok'){
      try{hmUI.redraw();redrawStatus='ok'}catch(_){redrawStatus='error'}
    }
  }
  function showWorldClock(){
    if(probe)probe.setProperty(hmUI.prop.TEXT,'')
    const c=readWorldClock(world,time.utc);label(1,'EST. ',c?pad(c.hour)+':'+pad(c.minute):'--:--')
  }
  function updateWorldOrTimer(fromFile=false){
    if(!active())return
    const state=readSharedTimer(fromFile),seconds=timerRemaining(state)
    if(seconds>0){
      countdownTemplate=state.durationSeconds>=36000?'00:00:00':state.durationSeconds>=3600?'0:00:00':'00:00'
      const value=(seconds>=3600?Math.floor(seconds/3600)+':':'')+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60)
      label(1,'TMR ',value)
      if(!fromFile&&seconds!==lastSeconds)changedCount++
      lastSeconds=seconds
      if(countdownPoll===null)countdownPoll=timer.createTimer(1000,1000,()=>{tickCount++;updateWorldOrTimer()}, {})
      drawProbe()
    }else{showWorldClock();stopCountdownPoll()}
  }
  function stopCountdownPoll(){
    if(countdownPoll!==null){
      previous=tickCount+'/'+changedCount
      tickCount=0;changedCount=0;lastSeconds=null
      const old=countdownPoll;countdownPoll=null;try{timer.stopTimer(old)}catch(_){}}
  }
  img(0,0,'background.png')
  hmUI.createWidget(hmUI.widget.FILL_RECT,{x:0,y:0,w:480,h:480,color:0,show_level:A})
  const fields=Array.from({length:6},()=>[])
  const lastSlotText=new Map()
  function rim(slot,parts,isAod=false){
    const slotKey=(isAod?'aod':'normal')+slot,key=JSON.stringify(parts)+(slot===1&&!isAod?countdownTemplate:'')
    if(lastSlotText.get(slotKey)===key)return
    lastSlotText.set(slotKey,key)
    const list=parts.reduce((all,p)=>all.concat(p[0].split('').map(c=>({c,color:p[1]}))),[]).slice(0,18)
    if(!isAod)snapshotFields[slot]=list.map(c=>c.c).join('')
    const target=isAod?aodFields:fields
    const timed=slot===1&&!isAod&&parts[0][0]==='TMR '
    const advance=c=>timed&&/^[0-9]$/.test(c)?Math.max(...DESIGN.rimWidths.slice(1,11)):DESIGN.rimWidths[Math.max(0,DESIGN.chars.indexOf(c))]
    const reserved=timed?('TMR '+countdownTemplate).split('').map(c=>({c})):list
    const total=reserved.reduce((n,c)=>n+advance(c.c),0)+2.35*(reserved.length-1)
    let cursor=-total/2
    const bottom=slot>=2&&slot<=4
    for(let i=0;i<Math.max(list.length,target[slot].length);i++){
      if(i>=list.length){set(target[slot][i],hmUI.prop.VISIBLE,false);continue}
      const c=list[i],index=Math.max(0,DESIGN.chars.indexOf(c.c)),width=advance(c.c)
      const angle=slot*60+(bottom?-1:1)*(cursor+width/2)/212*180/Math.PI,p=polar(212,angle)
      cursor+=width+2.35
      const props={x:Math.round(p.x-16),y:Math.round(p.y-16),w:32,h:32,center_x:16,center_y:16,angle:bottom?angle-180:angle,src:'rim/'+(isAod?'aod':c.color)+'/'+index+'.png'}
      if(!target[slot][i])target[slot][i]=hmUI.createWidget(hmUI.widget.IMG,Object.assign({show_level:isAod?A:N},props))
      else{set(target[slot][i],hmUI.prop.MORE,props);set(target[slot][i],hmUI.prop.VISIBLE,true)}
    }
  }
  function label(slot,prefix,value){rim(slot,[[prefix,'white'],[value,'blue']])}
  const digits=[0,1,2,3].map(()=>img(60,201,'time/hour/0.png'))
  const aod=[0,1,2,3].map(()=>img(60,201,'time/aod/0.png',A))
  const colonLayers=[null,null],balance3Positions=[56,144,252,340]
  function clock(isAod){
    const value=pad(time.hour)+pad(time.minute)
    ;(isAod?aod:digits).forEach((w,i)=>{
      const n=Number(value[i]),m=DESIGN.time[n],layer=isAod?'aod':i<2?'hour':'minute'
      if(clockFont===1){
        set(w,hmUI.prop.MORE,{x:balance3Positions[i],y:201,w:84,h:84,src:'time/balance3/'+layer+'/'+n+'.png'})
      }else{
        set(w,hmUI.prop.MORE,{x:Math.round(60.45+i*92+m.x),y:m.y,w:m.w,h:m.h,src:'time/'+layer+'/'+n+'.png'})
      }
    })
    const layerIndex=isAod?1:0
    if(clockFont===1&&!colonLayers[layerIndex]){
      colonLayers[layerIndex]=img(232,201,'time/balance3/'+(isAod?'aod':'minute')+'/colon.png',isAod?A:N)
    }
    if(colonLayers[layerIndex])set(colonLayers[layerIndex],hmUI.prop.VISIBLE,clockFont===1)
  }
  // Frame zero remains visible when the native IMG_LEVEL suppresses zero progress.
  // Every nonzero frame restores the complete underlying arc crop before its dot.
  const crop=DESIGN.weatherCrop
  const zero=img(crop.x,crop.y,'weather-frames/000.png')
  const weatherMarker=hmUI.createWidget(hmUI.widget.IMG_LEVEL,{x:crop.x,y:crop.y,w:crop.w,h:crop.h,image_array:Array.from({length:101},(_,i)=>'weather-frames/'+('00'+i).slice(-3)+'.png'),image_length:101,type:hmUI.data_type.WEATHER_CURRENT,show_level:N})
  const makeText=(x,y,w,h,size,text='--')=>hmUI.createWidget(hmUI.widget.TEXT,{x,y,w,h,text,text_size:size,color:0xf5f6f5,align_h:hmUI.align.CENTER_H,align_v:hmUI.align.CENTER_V,show_level:N})
  const lowText=makeText(94,150,62,24,18),highText=makeText(324,150,62,24,18)
  // Static HR scale limits, mirroring the weather labels around the dial centre.
  makeText(94,306,62,24,18,'50')
  makeText(324,306,62,24,18,'180')
  const icon=img(182,116,'weather/25.png')
  const temperatureProps={x:262,y:135,w:110,h:41,font_array:font('number/'),type:hmUI.data_type.WEATHER_CURRENT,negative_image:'number/minus.png',unit_en:'number/degree.png',unit_sc:'number/degree.png',unit_tc:'number/degree.png',h_space:2,align_h:hmUI.align.LEFT,show_level:N}
  const temperature=hmUI.createWidget(hmUI.widget.TEXT_IMG,temperatureProps)
  const hr=hmUI.createWidget(hmUI.widget.TEXT_IMG,{x:210,y:306,w:80,h:41,font_array:font('number/'),text:'--',negative_image:'number/minus.png',h_space:2,align_h:hmUI.align.CENTER_H,show_level:N})
  const heartDot=img(139,350,'heart-dot.png')
  function updateHeart(){
    if(!active())return
    const value=Number(heart.last),valid=isFinite(value)&&value>0&&value<=300,n=valid?String(Math.round(value)):'--'
    // Fixed-width HR box keeps three digits centered without clipping.
    set(hr,hmUI.prop.MORE,{x:210,y:306,w:80,h:41,font_array:font('number/'),text:n,negative_image:'number/minus.png',h_space:2,align_h:hmUI.align.CENTER_H})
    set(heartDot,hmUI.prop.VISIBLE,valid)
    if(valid){const p=polar(151,224-clamp((value-50)/130)*88);set(heartDot,hmUI.prop.MORE,{x:Math.round(p.x-8.5),y:Math.round(p.y-8.5),src:'heart-dot.png'})}
  }
  function updateField(slot){
    if(!active())return
    if(slot===2){const t=formatDistance(distance.current);label(2,'DIST ',t.slice(5))}
    if(slot===3){const v=battery.current;label(3,'BATT ',typeof v==='number'&&isFinite(v)&&v>=0&&v<=100?v+'%':'--%')}
    if(slot===4){const v=step.current;label(4,'STEPS ',typeof v==='number'&&isFinite(v)&&v>=0?String(Math.floor(v)):'--')}
  }
  function updateWeather(){
    let data=null;try{data=weather.getForecastWeather()}catch(_){}
    const today=data&&data.forecastData&&data.forecastData.data&&data.forecastData.data[0]
    const low=temperatureValue(today&&today.low),high=temperatureValue(today&&today.high),valid=low!==null&&high!==null&&high>low
    set(lowText,hmUI.prop.TEXT,low===null?'--':low+'°');set(highText,hmUI.prop.TEXT,high===null?'--':high+'°')
    set(zero,hmUI.prop.VISIBLE,valid);set(weatherMarker,hmUI.prop.VISIBLE,valid)
    const rawIndex=today&&Number.isInteger(today.index)&&today.index>=0&&today.index<=28?today.index:25
    const index=weatherIconIndex(rawIndex,data&&data.tideData&&data.tideData.data,time.hour*60+time.minute)
    const current=readNativeTemperature(temperature)
    // Native temperature still works if firmware has no JS text getter.
    // Retain approved two-digit geometry in that case; never guess a marker value.
    const reading=current===null?'21':String(Math.round(current))
    const width=reading.split('').reduce((sum,c)=>sum+(c==='-'?DESIGN.minusWidth:DESIGN.numberWidths[Number(c)]),0)+reading.length*2+DESIGN.degreeWidth
    const start=Math.round((480-(76+4+width))/2)
    set(icon,hmUI.prop.MORE,{x:start,y:116,w:76,h:77,src:'weather/'+index+'.png'})
    set(temperature,hmUI.prop.MORE,Object.assign({},temperatureProps,{x:start+80}))
    const sun=nextSun(data&&data.tideData&&data.tideData.data,time.hour*60+time.minute),split=sun.indexOf(' ')+1
    label(5,sun.slice(0,split),sun.slice(split))
  }
  function updateNormal(){
    if(!active())return
    clock(false)
    rim(0,[[['MON','TUE','WED','THU','FRI','SAT','SUN'][time.week-1]+' ','white'],[pad(time.day)+' ','blue'],[['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][time.month-1],'white']])
    updateWorldOrTimer(true)
    ;[2,3,4].forEach(updateField);updateHeart();updateWeather()
  }
  function stop(){stopCountdownPoll();normalListeners.splice(0).forEach(e=>e[0].removeEventListener(e[1],e[2]));listening=false;if(worldReady){try{world.uninit()}catch(_){}worldReady=false}}
  function start(){
    if(!active()){stop();return}if(listening)return;listening=true
    try{world.init();worldReady=true}catch(_){}
    for(const [s,event,cb]of[[battery,'CHANGE',()=>updateField(3)],[step,'CHANGE',()=>updateField(4)],[distance,'CHANGE',()=>updateField(2)],[heart,'LAST',updateHeart]]){
      const e=s.event&&s.event[event]!==undefined?s.event[event]:hmSensor.event[event]
      if(e!==undefined){s.addEventListener(e,cb);normalListeners.push([s,e,cb])}
    }
  }
  // Native setting is read on build/normal resume, never on the AOD minute path.
  hmUI.createWidget(hmUI.widget.WATCHFACE_EDIT_MASK,{x:0,y:0,w:480,h:480,src:'edit/aod-background.png',show_level:hmUI.show_level.ONLY_EDIT})
  const aodSetting=hmUI.createWidget(hmUI.widget.WATCHFACE_EDIT_GROUP,{edit_id:501,x:60,y:205,w:360,h:70,select_image:'edit/aod-selected.png',un_select_image:'edit/aod-unselected.png',default_type:100900,optional_types:[{type:100900,preview:'edit/aod-0.png',title:'Time',title_en:'Time',title_sc:'Time',title_tc:'Time'},{type:100901,preview:'edit/aod-1.png',title:'Full',title_en:'Full',title_sc:'Full',title_tc:'Full'}],count:2})
  const fontSetting=hmUI.createWidget(hmUI.widget.WATCHFACE_EDIT_GROUP,{
    edit_id:502,x:60,y:290,w:360,h:70,select_image:'edit/aod-selected.png',un_select_image:'edit/aod-unselected.png',
    default_type:100902,optional_types:['Balance 2','Balance 3'].map((title,i)=>({
      type:100902+i,preview:'edit/font-'+i+'.png',title,title_en:title,title_sc:title,title_tc:title
    })),count:2
  })
  function readSetting(){
    try{aodStyle=aodSetting.getProperty(hmUI.prop.CURRENT_TYPE)===100901?1:0}catch(_){aodStyle=0}
    try{clockFont=fontSetting.getProperty(hmUI.prop.CURRENT_TYPE)===100903?1:0}catch(_){clockFont=0}
    settingsRead=true
  }
  function saveSnapshot(){
    if(aodStyle!==1||!snapshotFields.every(Boolean))return
    const payload=JSON.stringify({version:1,fields:snapshotFields})
    if(payload===lastSavedSnapshot||payload.length>=512)return
    let fd=-1
    try{
      const buffer=new ArrayBuffer(512),bytes=new Uint8Array(buffer);for(let i=0;i<payload.length;i++)bytes[i]=payload.charCodeAt(i)
      fd=hmFS.open('balance21-aod.bin',hmFS.O_WRONLY|hmFS.O_CREAT|hmFS.O_TRUNC)
      if(fd>=0&&hmFS.write(fd,buffer,0,512)>=0)lastSavedSnapshot=payload
    }catch(_){}finally{if(fd>=0)try{hmFS.close(fd)}catch(_){}}
  }
  function loadSnapshot(){
    let fd=-1
    try{
      fd=hmFS.open('balance21-aod.bin',hmFS.O_RDONLY);if(fd<0)return
      const buffer=new ArrayBuffer(512);if(hmFS.read(fd,buffer,0,512)<0)return
      const bytes=new Uint8Array(buffer);let payload='';for(let i=0;i<bytes.length&&bytes[i];i++)payload+=String.fromCharCode(bytes[i])
      const value=JSON.parse(payload)
      if(value.version===1&&Array.isArray(value.fields)&&value.fields.length===6&&value.fields.every(v=>typeof v==='string'&&v.length>0&&v.length<=18&&v.split('').every(c=>DESIGN.chars.indexOf(c)>=0))){value.fields.forEach((v,i)=>snapshotFields[i]=v);lastSavedSnapshot=payload}
    }catch(_){}finally{if(fd>=0)try{hmFS.close(fd)}catch(_){}}
  }
  function renderFull(){
    if(aodStyle===0){for(let i=0;i<6;i++)lastSlotText.delete('aod'+i);if(aodTicks)set(aodTicks,hmUI.prop.VISIBLE,false);aodFields.forEach(slot=>slot.forEach(w=>set(w,hmUI.prop.VISIBLE,false)));return}
    if(!snapshotFields.every(Boolean))loadSnapshot()
    if(!aodTicks)aodTicks=img(0,0,'aod-ticks.png',A);else set(aodTicks,hmUI.prop.VISIBLE,true)
    const fallback=['DATE --','EST. --:--','DIST -- KM','BATT --%','STEPS --','SUN --:--']
    snapshotFields.forEach((value,i)=>rim(i,[[value||fallback[i],'aod']],true))
  }
  const refresh=(force=false)=>{if(paused)return;const screen=hmSetting.getScreenType();if(!settingsRead||(force&&active()))readSetting();if(screen===hmSetting.screen_type.AOD){stop();clock(true);if(force||!fullRendered){renderFull();fullRendered=true}}else if(active()){fullRendered=false;start();updateNormal()}else stop()}
  const minute=time.event&&time.event.MINUTEEND!==undefined?time.event.MINUTEEND:hmSensor.event.MINUTEEND
  if(minute!==undefined)time.addEventListener(minute,refresh)
  this.cleanup=()=>{stop();if(minute!==undefined)time.removeEventListener(minute,refresh)}
  refresh(true)
  hmUI.createWidget(hmUI.widget.IMG_CLICK,{x:105,y:78,w:270,h:110,src:'weather-tap.png',type:hmUI.data_type.WEATHER_CURRENT,show_level:N})
  const timerTap=hmUI.createWidget(hmUI.widget.IMG,{x:370,y:65,w:110,h:155,src:'timer-tap.png',show_level:N})
  timerTap.addEventListener(hmUI.event.CLICK_UP,()=>{if(active())hmApp.startApp({appid:TIMER_APP_ID,url:'page/index'})})
  const healthTap=hmUI.createWidget(hmUI.widget.IMG,{x:170,y:298,w:140,h:76,src:'health-tap.png',show_level:N})
  healthTap.addEventListener(hmUI.event.CLICK_UP,()=>{if(active())hmApp.startApp({appid:1139582,url:'page/index'})})
  hmUI.createWidget(hmUI.widget.WIDGET_DELEGATE,{resume_call:()=>{stopCountdownPoll();paused=false;refresh(true)},pause_call:()=>{if(active()){showWorldClock();saveSnapshot()}paused=true;stop()}})
 },
 onDestroy(){if(this.cleanup)this.cleanup()}
})
