(function(){
  "use strict";
  var COLS = 8, ROWS = 8;
  var FRUITS = [
    {name:"草莓", emoji:"🍓", bg:"linear-gradient(145deg,#ff7ba9,#e63970)", color:"#ff5d8f"},
    {name:"苹果", emoji:"🍎", bg:"linear-gradient(145deg,#ff6b5e,#d90429)", color:"#ef476f"},
    {name:"橙子", emoji:"🍊", bg:"linear-gradient(145deg,#ffb35c,#f77f00)", color:"#ffa62b"},
    {name:"葡萄", emoji:"🍇", bg:"linear-gradient(145deg,#c77dff,#7209b7)", color:"#9d4edd"},
    {name:"柠檬", emoji:"🍋", bg:"linear-gradient(145deg,#ffe066,#f5b301)", color:"#ffd60a"},
    {name:"西瓜", emoji:"🍉", bg:"linear-gradient(145deg,#2ec4b6,#06d6a0)", color:"#06d6a0"},
    {name:"香蕉", emoji:"🍌", bg:"linear-gradient(145deg,#fff3a6,#f4a261)", color:"#f9c74f"},
    {name:"桃子", emoji:"🍑", bg:"linear-gradient(145deg,#ffb4a2,#ff8fa3)", color:"#ff8fa3"},
    {name:"梨子", emoji:"🍐", bg:"linear-gradient(145deg,#d9ed92,#7fb069)", color:"#90be6d"},
    {name:"樱桃", emoji:"🍒", bg:"linear-gradient(145deg,#ff5d8f,#9d0208)", color:"#d90429"},
    {name:"菠萝", emoji:"🍍", bg:"linear-gradient(145deg,#ffe45e,#fb8500)", color:"#ffb703"},
    {name:"奇异果", emoji:"🥝", bg:"linear-gradient(145deg,#b5c99a,#606c38)", color:"#a7c957"}
  ];
  var RAINBOW_TYPE = FRUITS.length;

  var boardEl = document.getElementById('board');
  var wrapEl = document.getElementById('board-wrap');
  var scoreEl = document.getElementById('score');
  var movesEl = document.getElementById('moves');
  var movesLabelEl = document.getElementById('movesLabel');
  var levelEl = document.getElementById('level');
  var targetTextEl = document.getElementById('targetText');
  var pctEl = document.getElementById('pctText');
  var progressBar = document.getElementById('progressBar');
  var comboEl = document.getElementById('combo');
  var overlay = document.getElementById('overlay');
  var overTitle = document.getElementById('overTitle');
  var overText = document.getElementById('overText');
  var starsEl = document.getElementById('stars');
  var nextBtn = document.getElementById('nextBtn');
  var startScreen = document.getElementById('startScreen');
  var collectChipsEl = document.getElementById('collectChips');
  var modeBadgeEl = document.getElementById('modeBadge');
  var toastEl = document.getElementById('toast');
  var fruitDexEl = document.getElementById('fruitDex');

  var grid = [];
  var tileEls = {};
  var nextId = 1;
  var score = 0, moves = 20, level = 1;
  var mode = 'score'; // score | collect | time
  var chosenMode = 'score';
  var typeCount = 5;
  var activeFruits = [0,1,2,3,4];
  var musicOn = true;
  var musicTimer = null;
  var musicStep = 0;
  var targetScore = 800;
  var collectTargets = {}; // type -> needed
  var collectProgress = {}; // type -> got
  var timeLeft = 60;
  var timerId = null;
  var selected = null;
  var busy = true;
  var gameStarted = false;
  var gameOver = false;
  var soundOn = true;
  var audioCtx = null;
  var hintTimer = null;
  var toastTimer = null;
  var boosters = {hammer:2, hint:3, shuffle:2, plus:1};
  var hammerActive = false;
  var lastSwapCells = [];
  var lastTap = {r:-1,c:-1,t:0};
  var lastWin = false;
  var TOTAL_LEVELS = 12;
  var LEVELS_PER_PAGE = 10;
  var levelPage = 0;
  var progress = {unlocked:1, stars:{}};
  try{
    var savedP = localStorage.getItem('fruitMatch3ProgressV2');
    if(savedP){ var parsedP = JSON.parse(savedP); if(parsedP && parsedP.unlocked) progress = parsedP; }
  }catch(e){}
  function saveProgress(){
    try{ localStorage.setItem('fruitMatch3ProgressV2', JSON.stringify(progress)); }catch(e){}
  }

  function randType(){ return activeFruits[Math.floor(Math.random()*activeFruits.length)]; }
  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function key(r,c){ return r+','+c; }
  function parseKey(k){ var p=k.split(','); return {r:+p[0], c:+p[1]}; }

  function ensureAudio(){
    try{
      if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
      if(audioCtx.state==='suspended') audioCtx.resume();
    }catch(e){}
    return audioCtx;
  }
  function tone(freq, dur, type, vol, when, slideTo){
    if(!soundOn) return;
    var ctx = ensureAudio(); if(!ctx) return;
    try{
      var t0 = ctx.currentTime + (when||0);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type||'sine'; o.frequency.setValueAtTime(freq, t0);
      if(slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol||0.1, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    }catch(e){}
  }
  function playTone(freq, dur, type, vol){ tone(freq, dur||0.12, type, vol||0.11, 0); }
  function noiseBurst(dur, vol, when, freq){
    if(!soundOn) return;
    var ctx = ensureAudio(); if(!ctx) return;
    try{
      var t0 = ctx.currentTime + (when||0);
      var len = Math.floor(ctx.sampleRate * dur);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for(var i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var f = ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value = freq||1200; f.Q.value = 0.8;
      var g = ctx.createGain();
      g.gain.setValueAtTime(vol||0.08, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(ctx.destination);
      src.start(t0);
    }catch(e){}
  }
  function soundSelect(){ tone(660, 0.07, 'sine', 0.06); }
  function soundSwap(){ tone(420, 0.09, 'triangle', 0.09, 0, 620); noiseBurst(0.05, 0.03, 0, 2000); }
  function soundBad(){ tone(210, 0.16, 'sine', 0.09, 0, 150); tone(150, 0.14, 'triangle', 0.06, 0.06, 120); }
  function soundPop(combo){
    var base = 523 * Math.pow(1.059, Math.min(11, (combo-1)*2));
    tone(base, 0.14, 'triangle', 0.13);
    tone(base*1.5, 0.12, 'sine', 0.1, 0.05);
    tone(base*2, 0.16, 'sine', 0.07, 0.1);
    noiseBurst(0.06, 0.045, 0, 2600);
    if(combo>=2) tone(base*2.5, 0.18, 'triangle', 0.08, 0.14);
  }
  function soundBoom(){
    tone(150, 0.32, 'sine', 0.16, 0, 55);
    noiseBurst(0.28, 0.12, 0, 700);
    tone(90, 0.3, 'triangle', 0.1, 0.03, 45);
  }
  function soundSpecial(){
    [784,988,1175,1568].forEach(function(f,i){ tone(f, 0.14, 'triangle', 0.09, i*0.055); });
    tone(2093, 0.2, 'sine', 0.05, 0.24);
  }
  function soundHammer(){ tone(300, 0.1, 'square', 0.08, 0, 140); noiseBurst(0.09, 0.1, 0, 900); tone(110,0.16,'sine',0.12,0.01,60); }
  function soundWin(){ [523,659,784,1046,784,1046,1318].forEach(function(f,i){ tone(f, 0.22, 'triangle', 0.11, i*0.11); }); tone(1568,0.35,'sine',0.06,0.8); }
  function soundLose(){ [440,392,330,262].forEach(function(f,i){ tone(f, 0.22, 'sine', 0.09, i*0.15); }); }

  // ---- gentle looping background music (original synth loop, C major pentatonic) ----
  var BGM_LEAD = [523,0,659,0,784,0,659,0, 587,0,587,0,659,0,587,0, 523,0,659,0,784,0,880,0, 784,0,659,0,587,0,523,0];
  var BGM_BASS = [131,196,175,196, 147,196,175,147, 131,196,175,196, 196,175,147,131];
  function bgmTone(freq, dur, type, vol){
    if(!musicOn || !audioCtx) return;
    try{
      var t0 = audioCtx.currentTime;
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t0); o.stop(t0+dur+0.03);
    }catch(e){}
  }
  function bgmTick(){
    if(!musicOn || !gameStarted) return;
    var step = musicStep % 32;
    var lead = BGM_LEAD[step];
    if(lead) bgmTone(lead, 0.32, 'triangle', 0.045);
    if(step % 2 === 0){
      var bass = BGM_BASS[Math.floor(step/2) % BGM_BASS.length];
      if(bass) bgmTone(bass, 0.42, 'sine', 0.05);
    }
    if(step % 8 === 4) bgmTone(1047, 0.18, 'sine', 0.02);
    musicStep++;
  }
  function startMusic(){
    ensureAudio();
    if(musicTimer) return;
    musicTimer = setInterval(bgmTick, 230);
  }
  function stopMusic(){
    if(musicTimer){ clearInterval(musicTimer); musicTimer=null; }
  }

  function showToast(text, ms){
    toastEl.textContent = text;
    toastEl.classList.add('show');
    if(toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ toastEl.classList.remove('show'); }, ms||2400);
  }

  // ---------- level config ----------
  // Fruits unlock progressively: L1=5 kinds, +1 per level, all 12 by L8.
  function typeCount0(lv){ return Math.min(FRUITS.length, lv + 4); }
  function newlyUnlocked(lv){
    if(lv<=1 || lv>8) return null;
    return FRUITS[lv + 3];
  }
  function fruitsForLevel(lv){
    var presets = [null, [0,1,2,3,4], [0,1,2,3,4,5], [0,2,3,4,5,6],
      [2,3,4,5,6,7], [3,4,5,6,7,8], [2,5,6,7,8,9],
      [4,6,7,8,9,10], [6,7,8,9,10,11], [0,1,4,7,9,11],
      [1,3,5,6,8,10], [10,3,11,2,8,5], [0,2,6,7,9,11]];
    if(lv < presets.length) return presets[lv].slice();
    var start=(lv-13)*3 % FRUITS.length, result=[];
    for(var i=0;i<6;i++) result.push((start+i)%FRUITS.length);
    return result;
  }
  function levelConfig(lv){
    var tc = typeCount0(lv);
    var extraMoves = Math.max(0, Math.min(4, tc - 6));
    if(lv===1){
      if(chosenMode==='collect') return {mode:'collect', typeCount:tc, moves:22, collect:{0:12,4:10}};
      if(chosenMode==='time') return {mode:'time', typeCount:tc, seconds:60, target:1100};
      return {mode:'score', typeCount:tc, moves:20, target:800};
    }
    // Explicit handcrafted progression 2..12, then endless scaling beyond.
    if(lv===2) return {mode:'score', typeCount:tc, moves:22, target:900}; // watermelon joins
    if(lv===3) return {mode:'collect', typeCount:tc, moves:23, collect:{6:12,0:10}}; // banana debut, collect it!
    if(lv===4) return {mode:'time', typeCount:tc, seconds:60, target:1100}; // peach joins
    if(lv===5) return {mode:'score', typeCount:tc, moves:24, target:1100}; // pear joins
    if(lv===6) return {mode:'collect', typeCount:tc, moves:24, collect:{9:10,6:12,2:10}}; // cherry joins, 3 targets
    if(lv===7) return {mode:'time', typeCount:tc, seconds:60, target:1250}; // pineapple joins
    if(lv===8) return {mode:'collect', typeCount:tc, moves:26, collect:{11:12,7:12}}; // kiwi joins - all 12!
    if(lv===9) return {mode:'score', typeCount:tc, moves:25, target:1250};
    if(lv===10) return {mode:'time', typeCount:tc, seconds:55, target:1400};
    if(lv===11) return {mode:'collect', typeCount:tc, moves:26, collect:{10:12,3:12,11:10}};
    if(lv===12) return {mode:'score', typeCount:tc, moves:25, target:1450};
    // Beyond 12: endless, modes rotate deterministically, difficulty keeps rising.
    var cycle = lv % 4;
    var pool = fruitsForLevel(lv);
    var seedA = pool[0], seedB = pool[2];
    if(cycle===1) return {mode:'score', typeCount:tc, moves:24+extraMoves, target:1450+(lv-12)*35};
    if(cycle===2){
      var obj={}; obj[seedA]=12+Math.min(6, Math.floor((lv-12)/4)); obj[seedB]=10+Math.min(6, Math.floor((lv-12)/4));
      return {mode:'collect', typeCount:tc, moves:24+extraMoves, collect:obj};
    }
    if(cycle===3) return {mode:'time', typeCount:tc, seconds:60, target:1350+(lv-12)*35};
    var o2={}; o2[seedA]=10+Math.min(5,Math.floor((lv-12)/4)); o2[seedB]=10+Math.min(5,Math.floor((lv-12)/4)); o2[pool[4]]=10;
    return {mode:'collect', typeCount:tc, moves:26+extraMoves, collect:o2};
  }

  function modeName(m){
    return m==='collect' ? '🧺 收集挑战' : (m==='time' ? '⚡ 限时闪电' : '🏆 经典闯关');
  }

  // ---------- tiles ----------
  function tileBadge(tile){
    if(tile.type===RAINBOW_TYPE) return '✨';
    if(tile.special==='row') return '↔';
    if(tile.special==='col') return '↕';
    if(tile.special==='bomb') return '💥';
    return '';
  }
  function paintTileEl(tile, el){
    var inner = el.querySelector('.tile-inner');
    var oldBadge = inner.querySelector('.special-badge');
    if(oldBadge) oldBadge.remove();
    if(tile.type===RAINBOW_TYPE){
      inner.style.background='linear-gradient(135deg,#ff5d8f,#ffd166,#06d6a0,#4cc9f0,#9d4edd)';
      inner.textContent='🍬';
    } else {
      inner.style.background=FRUITS[tile.type].bg;
      inner.textContent=FRUITS[tile.type].emoji;
    }
    var badge = tileBadge(tile);
    if(badge){
      var s=document.createElement('span');
      s.className='special-badge'; s.textContent=badge;
      inner.appendChild(s);
    }
  }
  function makeTileEl(tile, r, c, spawnRow){
    var el=document.createElement('div');
    el.className='tile'; el.dataset.id=tile.id;
    el.innerHTML='<div class="tile-inner"></div>';
    paintTileEl(tile, el);
    el.style.left=(c*100/COLS)+'%';
    el.style.top=((typeof spawnRow==='number'?spawnRow:r)*100/ROWS)+'%';
    boardEl.appendChild(el);
    tileEls[tile.id]=el;
    return el;
  }
  function wouldMatch(r,c,t){
    if(c>=2 && grid[r][c-1] && grid[r][c-2] && grid[r][c-1].type===t && grid[r][c-2].type===t) return true;
    if(r>=2 && grid[r-1][c] && grid[r-2][c] && grid[r-1][c].type===t && grid[r-2][c].type===t) return true;
    return false;
  }
  function createBoard(){
    boardEl.querySelectorAll('.tile').forEach(function(e){ e.remove(); });
    tileEls={}; grid=[]; nextId=1;
    for(var r=0;r<ROWS;r++) grid.push(new Array(COLS).fill(null));
    for(var r2=0;r2<ROWS;r2++) for(var c=0;c<COLS;c++){
      var t;
      do{ t=randType(); }while(wouldMatch(r2,c,t));
      var tile={id:nextId++, type:t, special:null};
      grid[r2][c]=tile;
      makeTileEl(tile, r2, c, r2-ROWS);
    }
    if(!findPossibleMove()){ createBoard(); return; }
    requestAnimationFrame(function(){ requestAnimationFrame(renderPositions); });
  }
  function buildBackground(){
    boardEl.querySelectorAll('.cell-bg').forEach(function(e){e.remove();});
    for(var r=0;r<ROWS;r++) for(var c=0;c<COLS;c++){
      var d=document.createElement('div');
      d.className='cell-bg'+(((r+c)%2)?' alt':'');
      d.style.left=(c*100/COLS)+'%'; d.style.top=(r*100/ROWS)+'%';
      boardEl.insertBefore(d, boardEl.firstChild);
    }
  }
  function tileAt(r,c){ return (r>=0&&r<ROWS&&c>=0&&c<COLS)?grid[r][c]:null; }
  function renderPositions(){
    for(var r=0;r<ROWS;r++) for(var c=0;c<COLS;c++){
      var t=grid[r][c]; if(!t) continue;
      var el=tileEls[t.id]; if(!el) continue;
      el.style.top=(r*100/ROWS)+'%';
      el.style.left=(c*100/COLS)+'%';
    }
  }

  // ---------- matching ----------
  function findMatches(){
    var set={};
    var groups=[];
    var r,c,k;
    for(r=0;r<ROWS;r++){
      c=0;
      while(c<COLS){
        var t=tileAt(r,c);
        if(!t||t.type===RAINBOW_TYPE){c++;continue;}
        var len=1;
        while(c+len<COLS && tileAt(r,c+len) && tileAt(r,c+len).type===t.type) len++;
        if(len>=3){
          var cells=[];
          for(k=0;k<len;k++){ set[key(r,c+k)]=true; cells.push([r,c+k]); }
          groups.push({cells:cells, orientation:'h', type:t.type, len:len});
        }
        c+=len;
      }
    }
    for(c=0;c<COLS;c++){
      r=0;
      while(r<ROWS){
        var t2=tileAt(r,c);
        if(!t2||t2.type===RAINBOW_TYPE){r++;continue;}
        var len2=1;
        while(r+len2<ROWS && tileAt(r+len2,c) && tileAt(r+len2,c).type===t2.type) len2++;
        if(len2>=3){
          var cells2=[];
          for(k=0;k<len2;k++){ set[key(r+k,c)]=true; cells2.push([r+k,c]); }
          groups.push({cells:cells2, orientation:'v', type:t2.type, len:len2});
        }
        r+=len2;
      }
    }
    return {set:set, groups:groups, count:Object.keys(set).length};
  }
  function findPossibleMove(){
    var dirs=[[0,1],[1,0]];
    for(var r=0;r<ROWS;r++) for(var c=0;c<COLS;c++){
      for(var d=0;d<2;d++){
        var r2=r+dirs[d][0], c2=c+dirs[d][1];
        if(r2>=ROWS||c2>=COLS) continue;
        var a=grid[r][c], b=grid[r2][c2];
        if(!a||!b) continue;
        if(isSpecialTile(a)&&isSpecialTile(b)) return [[r,c],[r2,c2]];
        var tmp=a.type; a.type=b.type; b.type=tmp;
        var has=findMatches().count>0;
        tmp=a.type; a.type=b.type; b.type=tmp;
        if(has) return [[r,c],[r2,c2]];
      }
    }
    return null;
  }

  // ---------- HUD ----------
  function updateBoosterUI(){
    document.getElementById('hammerCount').textContent=boosters.hammer;
    document.getElementById('hintCount').textContent=boosters.hint;
    document.getElementById('shuffleCount').textContent=boosters.shuffle;
    document.getElementById('plusCount').textContent=boosters.plus;
    document.getElementById('hammerBtn').classList.toggle('empty', boosters.hammer<=0);
    document.getElementById('hintBtn').classList.toggle('empty', boosters.hint<=0);
    document.getElementById('shuffleBtn').classList.toggle('empty', boosters.shuffle<=0);
    document.getElementById('plusBtn').classList.toggle('empty', boosters.plus<=0);
    document.getElementById('hammerBtn').setAttribute('aria-label','锤子，剩余 '+boosters.hammer);
    document.getElementById('hintBtn').setAttribute('aria-label','提示，剩余 '+boosters.hint);
    document.getElementById('shuffleBtn').setAttribute('aria-label','洗牌，剩余 '+boosters.shuffle);
    var plusName=mode==='time'?'增加 5 秒':'增加 5 步';
    document.getElementById('plusBtn').setAttribute('aria-label',plusName+'，剩余 '+boosters.plus);
    document.getElementById('plusBtn').title=plusName;
  }
  function rewardSkill(kind, amount, reason){
    if(amount<=0) return;
    boosters[kind]+=amount;
    var ids={hammer:'hammerBtn', hint:'hintBtn', shuffle:'shuffleBtn', plus:'plusBtn'};
    var btn=document.getElementById(ids[kind]);
    if(btn){
      btn.classList.remove('reward-flash'); void btn.offsetWidth; btn.classList.add('reward-flash');
      setTimeout(function(){ btn.classList.remove('reward-flash'); }, 600);
    }
    updateBoosterUI();
    var names={hammer:'🔨 锤子', hint:'💡 提示', shuffle:'↻ 洗牌', plus:'⏱️ 加步'};
    showToast((reason?reason+' · ':'')+names[kind]+' +'+amount);
    soundSpecial();
  }
  function rewardForGreatPlay(moveKey){
    var gained=moveKey.gained||0;
    if(moveKey.maxCombo>=4){
      rewardSkill('hammer',1,'🔥 四连锁');
      return;
    }
    if(moveKey.maxCombo>=3){
      rewardSkill('hint',1,'🔥 三连锁');
      return;
    }
    if(gained>=250){
      rewardSkill('plus',1,'⏱️ 高分奖励');
      return;
    }
    if(moveKey.triggeredSpecials>0){
      rewardSkill('hammer',1,'💥 特效爆发');
      return;
    }
    if(moveKey.madeSpecials>0 || moveKey.maxGroup>=4){
      rewardSkill('shuffle',1,'✨ 四连或特效奖励');
    }
  }
  function renderFruitDex(){
    if(!fruitDexEl) return;
    var fresh = newlyUnlocked(level);
    var unlockedCount = typeCount0(Math.max(level, progress.unlocked));
    var html = '<span class="dex-label">已解锁 '+unlockedCount+'/'+FRUITS.length+' 种 · 本关 '+activeFruits.length+' 种轮换上场</span>';
    for(var i=0;i<FRUITS.length;i++){
      var unlocked = i < unlockedCount;
      var isNew = !!(fresh && FRUITS[i].name===fresh.name);
      var f = FRUITS[i];
      html += '<span class="dex-item'+(unlocked?'':' locked')+(isNew?' newone':'')+'">'
        + '<span class="d-ico" style="background:'+(unlocked?f.bg:'rgba(255,255,255,.15)')+'">'+(unlocked?f.emoji:'🔒')+'</span>'
        + f.name + (isNew?' NEW':'') + (activeFruits.indexOf(i)>=0?' •':'') + '</span>';
    }
    fruitDexEl.innerHTML = html;
  }
  function updateHUD(){
    scoreEl.textContent=score;
    levelEl.textContent=level;
    modeBadgeEl.textContent=modeName(mode);
    renderFruitDex();
    if(mode==='time'){
      movesLabelEl.textContent='⏱ 剩余时间';
      movesEl.textContent=timeLeft;
      movesEl.className='value'+(timeLeft<=10?' warn':'');
      targetTextEl.textContent='🎯 目标 '+targetScore+' 分';
      var pctT=Math.min(100,Math.floor(score/targetScore*100));
      pctEl.textContent=pctT+'%'; progressBar.style.width=pctT+'%';
      collectChipsEl.style.display='none';
    } else if(mode==='collect'){
      movesLabelEl.textContent='剩余步数';
      movesEl.textContent=moves;
      movesEl.className='value'+(moves<=5?' warn':'');
      targetTextEl.textContent='🧺 集齐指定水果';
      var total=0, got=0;
      Object.keys(collectTargets).forEach(function(t){ total+=collectTargets[t]; got+=Math.min(collectProgress[t]||0, collectTargets[t]); });
      var pctC= total?Math.floor(got/total*100):0;
      pctEl.textContent=pctC+'%'; progressBar.style.width=pctC+'%';
      collectChipsEl.style.display='flex';
      collectChipsEl.innerHTML='';
      Object.keys(collectTargets).sort().forEach(function(t){
        var need=collectTargets[t], have=Math.min(collectProgress[t]||0, need);
        var chip=document.createElement('span');
        chip.className='chip'+(have>=need?' done':'');
        chip.innerHTML='<span class="fruit-ico" style="background:'+FRUITS[t].bg+'">'+FRUITS[t].emoji+'</span> '+have+' / '+need+(have>=need?' ✓':'');
        collectChipsEl.appendChild(chip);
      });
    } else {
      movesLabelEl.textContent='剩余步数';
      movesEl.textContent=moves;
      movesEl.className='value'+(moves<=5?' warn':'');
      targetTextEl.textContent='🎯 目标 '+targetScore+' 分';
      var pct=Math.min(100,Math.floor(score/targetScore*100));
      pctEl.textContent=pct+'%'; progressBar.style.width=pct+'%';
      collectChipsEl.style.display='none';
    }
    updateBoosterUI();
  }

  function showCombo(text){
    comboEl.textContent=text;
    comboEl.classList.add('show');
    setTimeout(function(){ comboEl.classList.remove('show'); }, 800);
  }
  function scorePop(r,c,text){
    var pop=document.createElement('div');
    pop.className='score-pop'; pop.textContent=text;
    pop.style.left=((c+0.5)*12.5)+'%'; pop.style.top=((r+0.5)*12.5)+'%';
    pop.style.transform='translate(-50%,-50%)';
    wrapEl.appendChild(pop);
    if(pop.animate){
      pop.animate([
        {transform:'translate(-50%,-50%) scale(1)', opacity:1},
        {transform:'translate(-50%,-160%) scale(1.15)', opacity:0}
      ],{duration:700,easing:'ease-out'});
    }
    setTimeout(function(){pop.remove();},720);
  }
  function burst(r,c,color,n){
    n=n||6;
    var cx=(c+0.5)*12.5, cy=(r+0.5)*12.5;
    for(var i=0;i<n;i++){
      var p=document.createElement('div');
      p.className='particle';
      p.style.background=color||'#ffd166';
      p.style.left='calc('+cx+'% - 4px)'; p.style.top='calc('+cy+'% - 4px)';
      wrapEl.appendChild(p);
      var ang=Math.random()*Math.PI*2, dist=26+Math.random()*34;
      var dx=Math.cos(ang)*dist, dy=Math.sin(ang)*dist-8;
      if(p.animate){
        p.animate([
          {transform:'translate(0,0) scale(1)',opacity:1},
          {transform:'translate('+dx+'px,'+dy+'px) scale(.2)',opacity:0}
        ],{duration:480+Math.random()*200,easing:'cubic-bezier(.2,.7,.4,1)'});
      }
      (function(el){ setTimeout(function(){el.remove();},700); })(p);
    }
  }
  function confetti(){
    for(var i=0;i<40;i++){
      burst(Math.random()*8, Math.random()*8, ['#ff5d8f','#ffd166','#06d6a0','#4cc9f0','#c77dff'][i%5], 3);
    }
  }

  function clearSelection(){
    if(selected){
      var t=tileAt(selected.r,selected.c);
      if(t&&tileEls[t.id]) tileEls[t.id].classList.remove('selected');
    }
    selected=null;
  }
  function clearHint(){
    document.querySelectorAll('.tile.hint').forEach(function(e){e.classList.remove('hint');});
    if(hintTimer){clearTimeout(hintTimer);hintTimer=null;}
  }

  // ---------- clearing core ----------
  function isSpecialTile(tile){
    return !!tile && (tile.type===RAINBOW_TYPE || !!tile.special);
  }
  function addSpecialEffect(clearSet, tile, r, c){
    if(!tile) return;
    clearSet.add(key(r,c));
    if(tile.type===RAINBOW_TYPE){
      if(r===0||r===ROWS-1||c===0||c===COLS-1){
        for(var rr=0;rr<ROWS;rr++) for(var cc=0;cc<COLS;cc++) clearSet.add(key(rr,cc));
      } else {
        for(var rr2=r-1;rr2<=r+1;rr2++) for(var cc2=c-1;cc2<=c+1;cc2++) clearSet.add(key(rr2,cc2));
      }
      return;
    }
    if(tile.special==='row'){
      for(var c2=0;c2<COLS;c2++) clearSet.add(key(r,c2));
    } else if(tile.special==='col'){
      for(var r2=0;r2<ROWS;r2++) clearSet.add(key(r2,c));
    } else if(tile.special==='bomb'){
      for(var dr=-1;dr<=1;dr++) for(var dc=-1;dc<=1;dc++){
        var br=r+dr, bc=c+dc;
        if(br>=0&&br<ROWS&&bc>=0&&bc<COLS) clearSet.add(key(br,bc));
      }
    }
  }
  function expandSpecials(clearSet){
    // clearSet: Set of "r,c". Returns number of specials triggered.
    var queue=Array.from(clearSet);
    var triggered={};
    var count=0;
    while(queue.length){
      var k=queue.shift();
      if(triggered[k]) continue;
      var pos=parseKey(k);
      var tile=tileAt(pos.r,pos.c);
      if(!tile||!isSpecialTile(tile)) continue;
      triggered[k]=true; count++;
      var cells=[];
      var before=new Set(clearSet);
      addSpecialEffect(clearSet, tile, pos.r, pos.c);
      clearSet.forEach(function(ck){ if(!before.has(ck)) cells.push(ck); });
      cells.forEach(function(ck){
        if(!clearSet.has(ck)){ clearSet.add(ck); queue.push(ck); }
      });
    }
    return count;
  }

  function gravityRefill(){
    var c,r;
    var newEls=[];
    for(c=0;c<COLS;c++){
      var write=ROWS-1;
      for(r=ROWS-1;r>=0;r--){
        if(grid[r][c]){
          if(write!==r){ grid[write][c]=grid[r][c]; grid[r][c]=null; }
          write--;
        }
      }
      var empties=write+1;
      for(var nr=write;nr>=0;nr--){
        var tile={id:nextId++, type:randType(), special:null};
        grid[nr][c]=tile;
        var spawnRow = nr-empties;
        newEls.push(makeTileEl(tile, nr, c, spawnRow));
      }
    }
    requestAnimationFrame(function(){ requestAnimationFrame(renderPositions); });
  }

  async function executeClear(clearSet){
    // count collect + particles + animation + removal + refill. Assumes set already expanded.
    var particleBudget=14;
    clearSet.forEach(function(k){
      var pos=parseKey(k);
      var tile=tileAt(pos.r,pos.c);
      if(tile){
        if(tile.type<FRUITS.length) collectProgress[tile.type]=(collectProgress[tile.type]||0)+1;
        var el=tileEls[tile.id];
        if(el) el.classList.add('clearing');
        if(particleBudget>0){ burst(pos.r,pos.c, tile.type===RAINBOW_TYPE?'#ffd166':FRUITS[tile.type].color, 5); particleBudget--; }
        grid[pos.r][pos.c]=null;
      }
    });
    updateHUD();
    await sleep(250);
    document.querySelectorAll('.tile.clearing').forEach(function(e){
      delete tileEls[+e.dataset.id];
      e.remove();
    });
    gravityRefill();
    await sleep(330);
  }

  function pickCell(group){
    // prefer last-swap cell inside group, else middle
    for(var i=0;i<lastSwapCells.length;i++){
      var s=lastSwapCells[i];
      for(var j=0;j<group.cells.length;j++){
        if(group.cells[j][0]===s.r&&group.cells[j][1]===s.c) return {r:s.r,c:s.c};
      }
    }
    var mid=group.cells[Math.floor(group.cells.length/2)];
    return {r:mid[0],c:mid[1]};
  }

  async function resolveBoard(){
    var combo=1;
    var moveKey={gained:0, maxCombo:0, maxGroup:0, madeSpecials:0, triggeredSpecials:0};
    while(true){
      var res=findMatches();
      if(res.count===0) break;
      moveKey.maxCombo=Math.max(moveKey.maxCombo, combo);
      res.groups.forEach(function(g){ moveKey.maxGroup=Math.max(moveKey.maxGroup,g.len); });

      // intersection detection (cell in >1 group) -> bomb
      var cellGroupCount={};
      res.groups.forEach(function(g){ g.cells.forEach(function(cell){ var k=key(cell[0],cell[1]); cellGroupCount[k]=(cellGroupCount[k]||0)+1; }); });

      // decide special creation (one per group, bomb wins on intersection)
      var creations={}; // key -> {kind:'rainbow'|'row'|'col'|'bomb'}
      res.groups.forEach(function(g){
        if(g.len>=5){
          var cell5=pickCell(g);
          creations[key(cell5.r,cell5.c)]={kind:'rainbow'};
        } else if(g.len===4){
          var cell4=pickCell(g);
          var kk=key(cell4.r,cell4.c);
          if(!creations[kk]) creations[kk]={kind: g.orientation==='h'?'row':'col'};
        }
      });
      Object.keys(cellGroupCount).forEach(function(k){
        if(cellGroupCount[k]>1){
          // only upgrade if part of a 4+ group or make bomb anyway when cross of 3+3
          creations[k]={kind:'bomb'};
        }
      });
      // If a creation cell's tile is itself a special that will trigger, don't transform it
      Object.keys(creations).forEach(function(k){
        var pos=parseKey(k); var t=tileAt(pos.r,pos.c);
        if(t&&t.special) delete creations[k];
      });

      var clearSet=new Set();
      Object.keys(res.set).forEach(function(k){
        if(!creations[k]) clearSet.add(k);
      });
      var triggered=expandSpecials(clearSet);
      // creation cells hit by a special line should still be cleared (special wins)
      Object.keys(creations).forEach(function(k){
        if(clearSet.has(k)) delete creations[k];
      });

      // transform creation tiles
      var madeSpecial=false;
      Object.keys(creations).forEach(function(k){
        var pos=parseKey(k); var t=tileAt(pos.r,pos.c);
        if(!t) return;
        var kind=creations[k].kind;
        if(kind==='rainbow'){ t.type=RAINBOW_TYPE; t.special=null; }
        else t.special=kind;
        var el=tileEls[t.id];
        if(el){ paintTileEl(t,el); el.classList.remove('spawn-pop'); void el.offsetWidth; el.classList.add('spawn-pop'); }
        madeSpecial=true;
        burst(pos.r,pos.c,'#ffd166',8);
      });

      // scoring
      var gained=clearSet.size*10*combo + triggered*50*combo;
      moveKey.triggeredSpecials+=triggered;
      if(madeSpecial) moveKey.madeSpecials++;
      res.groups.forEach(function(g){
        if(g.len===4) gained+=40*combo;
        else if(g.len===5) gained+=150*combo;
        else if(g.len>5) gained+=(150+(g.len-5)*60)*combo;
      });
      if(madeSpecial) gained+=30*combo;
      moveKey.gained+=gained;
      score+=gained;

      if(triggered>0){ soundBoom(); showCombo('💥 特效爆发 +'+gained); }
      else if(combo>1) showCombo('🔥 连锁 x'+combo+'  +'+gained);
      else if(madeSpecial) showCombo('✨ 新特效诞生！ +'+gained);
      else if(res.groups.some(function(g){return g.len>=4;})) showCombo('✨ +'+gained);
      soundPop(combo);
      if(madeSpecial) setTimeout(soundSpecial,120);

      var firstKey=Array.from(clearSet)[0];
      if(firstKey){ var fp=parseKey(firstKey); scorePop(fp.r,fp.c,'+'+gained); }

      await executeClear(clearSet);
      combo++;
    }
    lastSwapCells=[];
    updateHUD();
    rewardForGreatPlay(moveKey);
    if(!gameOver && gameStarted && !findPossibleMove()){
      showCombo('无路可走 · 自动洗牌');
      showToast('🔀 无路可走，已自动洗牌');
      await sleep(650);
      shuffleBoardInternal();
    }
  }

  function shuffleBoardInternal(){
    var types=[];
    for(var r=0;r<ROWS;r++) for(var c=0;c<COLS;c++){
      var t=grid[r][c];
      types.push(t.type===RAINBOW_TYPE?RAINBOW_TYPE:t.type);
    }
    // rainbows stay out of shuffle pool: keep their cells fixed by reassigning only normal cells
    for(var attempt=0;attempt<300;attempt++){
      var pool=[];
      var rainbowCells=[];
      for(var r2=0;r2<ROWS;r2++) for(var c2=0;c2<COLS;c2++){
        if(grid[r2][c2].type===RAINBOW_TYPE) rainbowCells.push([r2,c2]);
        else pool.push(grid[r2][c2].type);
      }
      for(var i=pool.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var tmp=pool[i];pool[i]=pool[j];pool[j]=tmp; }
      var idx=0;
      for(var r3=0;r3<ROWS;r3++) for(var c3=0;c3<COLS;c3++){
        if(grid[r3][c3].type!==RAINBOW_TYPE) grid[r3][c3].type=pool[idx++];
      }
      if(findMatches().count===0&&findPossibleMove()) break;
    }
    for(var r4=0;r4<ROWS;r4++) for(var c4=0;c4<COLS;c4++){
      var t4=grid[r4][c4]; var el=tileEls[t4.id];
      if(el){ paintTileEl(t4,el); el.classList.remove('spawn-pop'); void el.offsetWidth; el.classList.add('spawn-pop'); }
    }
  }

  function consumeMoveIfNeeded(){
    if(mode!=='time'){ moves--; }
    updateHUD();
  }

  async function activateRainbow(rainbowPos, otherPos){
    busy=true; clearSelection(); clearHint();
    var ra=tileAt(rainbowPos.r,rainbowPos.c), ot=tileAt(otherPos.r,otherPos.c);
    if(!ra||!ot){busy=false;return;}
    if(isSpecialTile(ra)&&isSpecialTile(ot)){
      await activateSpecialPair(rainbowPos, otherPos);
      return;
    }
    consumeMoveIfNeeded();
    var clearSet=new Set();
    clearSet.add(key(rainbowPos.r,rainbowPos.c));
    if(ot.type===RAINBOW_TYPE){
      for(var r=0;r<ROWS;r++) for(var c=0;c<COLS;c++) clearSet.add(key(r,c));
      showCombo('🌈 双万能糖 · 全屏清空！');
    } else {
      for(var r2=0;r2<ROWS;r2++) for(var c2=0;c2<COLS;c2++){
        var t=tileAt(r2,c2);
        if(t&&t.type===ot.type) clearSet.add(key(r2,c2));
      }
      showCombo('🍬 万能糖爆发！');
    }
    var triggered=expandSpecials(clearSet);
    score+=clearSet.size*15 + triggered*50;
    soundBoom(); setTimeout(soundSpecial,100);
    showCombo('🍬 万能糖爆发 +'+(clearSet.size*15+triggered*50));
    await executeClear(clearSet);
    await resolveBoard();
    busy=false;
    checkEnd();
  }

  async function activateSpecialPair(a,b){
    busy=true; clearSelection(); clearHint();
    var ta=tileAt(a.r,a.c), tb=tileAt(b.r,b.c);
    if(!ta||!tb){ busy=false; return; }
    consumeMoveIfNeeded();
    var clearSet=new Set();
    addSpecialEffect(clearSet, ta, a.r, a.c);
    addSpecialEffect(clearSet, tb, b.r, b.c);
    var triggered=expandSpecials(clearSet);
    var gained=clearSet.size*20 + triggered*80;
    score+=gained;
    soundBoom(); setTimeout(soundSpecial,110);
    showCombo('✨ 双特效互消 +'+gained);
    showToast('💥 两个特效相邻互消，消除 '+clearSet.size+' 个水果！');
    scorePop(a.r,a.c,'+'+gained);
    await executeClear(clearSet);
    await resolveBoard();
    busy=false;
    checkEnd();
  }

  async function activateSpecialAt(r,c){
    var tile=tileAt(r,c);
    if(!tile||!tile.special) return;
    busy=true; clearSelection(); clearHint();
    consumeMoveIfNeeded();
    var clearSet=new Set([key(r,c)]);
    var triggered=expandSpecials(clearSet);
    score+=clearSet.size*10 + triggered*50;
    soundBoom();
    showCombo('💥 特效释放 +'+(clearSet.size*10));
    await executeClear(clearSet);
    await resolveBoard();
    busy=false;
    checkEnd();
  }

  async function smashWithHammer(r,c){
    busy=true; hammerActive=false;
    document.getElementById('hammerBtn').classList.remove('active-tool');
    boosters.hammer--; updateBoosterUI();
    var clearSet=new Set([key(r,c)]);
    var triggered=expandSpecials(clearSet);
    score+=clearSet.size*10 + triggered*50;
    soundHammer(); setTimeout(soundBoom, 90);
    showToast('🔨 砸掉 1 个水果'+(triggered?'，还触发了特效！':''));
    await executeClear(clearSet);
    await resolveBoard();
    busy=false;
    checkEnd();
  }

  async function trySwap(a,b){
    if(busy||gameOver) return;
    var ta=tileAt(a.r,a.c), tb=tileAt(b.r,b.c);
    if(!ta||!tb) return;
    if(isSpecialTile(ta)&&isSpecialTile(tb)){
      await activateSpecialPair(a,b);
      return;
    }
    if(ta.type===RAINBOW_TYPE||tb.type===RAINBOW_TYPE){
      var rp = ta.type===RAINBOW_TYPE ? a : b;
      var op = ta.type===RAINBOW_TYPE ? b : a;
      await activateRainbow(rp, op);
      return;
    }
    busy=true; clearSelection(); clearHint();
    lastSwapCells=[{r:a.r,c:a.c},{r:b.r,c:b.c}];
    grid[a.r][a.c]=tb; grid[b.r][b.c]=ta;
    soundSwap();
    renderPositions();
    await sleep(230);
    var swappedA=tileAt(a.r,a.c), swappedB=tileAt(b.r,b.c);
    if(isSpecialTile(swappedA)&&isSpecialTile(swappedB)){
      await activateSpecialPair(a,b);
      return;
    }
    var res=findMatches();
    if(res.count===0){
      grid[a.r][a.c]=ta; grid[b.r][b.c]=tb;
      renderPositions();
      [ta,tb].forEach(function(t){
        var el=tileEls[t.id]; if(el){ el.classList.add('shake'); setTimeout(function(){el.classList.remove('shake');},320); }
      });
      soundBad();
      lastSwapCells=[];
      await sleep(240);
      busy=false;
      checkEnd();
      return;
    }
    consumeMoveIfNeeded();
    await resolveBoard();
    busy=false;
    checkEnd();
  }

  // ---------- win / lose ----------
  function isWin(){
    if(mode==='collect'){
      return Object.keys(collectTargets).every(function(t){ return (collectProgress[t]||0)>=collectTargets[t]; });
    }
    return score>=targetScore;
  }
  function stopTimer(){
    if(timerId){ clearInterval(timerId); timerId=null; }
  }
  function startTimer(){
    stopTimer();
    if(mode!=='time') return;
    timerId=setInterval(function(){
      if(gameOver) { stopTimer(); return; }
      timeLeft--;
      if(timeLeft<=0){
        timeLeft=0; updateHUD();
        stopTimer();
        showToast('⏰ 时间到！');
        if(!busy) checkEnd(true);
        return;
      }
      if(timeLeft===10){ playTone(990,0.1,'sine'); showToast('⏰ 只剩 10 秒！'); }
      updateHUD();
    },1000);
  }

  function checkEnd(force){
    if(gameOver||!gameStarted) return;
    if(mode==='time'){
      if(timeLeft>0&&!force){
        if(isWin()) showCombo('🎯 已达标！继续冲高分');
        return;
      }
      finishLevel(isWin());
      return;
    }
    if(isWin()){ finishLevel(true); return; }
    if(moves<=0){ finishLevel(false); }
  }

  function finishLevel(win){
    closeLevelPicker();
    gameOver=true;
    lastWin=win;
    if(win){
      var projectedBonus = mode==='time' ? timeLeft*10 : moves*20;
      var ratioWin = mode==='collect' ? (moves>=9?1.6:(moves>=5?1.3:1.05)) : (score+projectedBonus)/Math.max(1,targetScore);
      var winStars = ratioWin>=1.45?3:(ratioWin>=1.2?2:1);
      if(!progress.stars[level] || progress.stars[level]<winStars) progress.stars[level]=winStars;
      if(level>=progress.unlocked) progress.unlocked=level+1;
      saveProgress();
      renderLevelGrid();
    }
    stopTimer();
    clearSelection(); clearHint();
    var bonus=0;
    if(win){
      bonus = mode==='time' ? timeLeft*10 : moves*20;
      score+=bonus;
      var rewardText='';
      if(winStars===3){ rewardSkill('hammer',1,'⭐ 三星通关'); rewardText='<br>奖励 🔨 锤子 +1'; }
      else if(winStars===2){ rewardSkill('hint',1,'⭐ 二星通关'); rewardText='<br>奖励 💡 提示 +1'; }
      updateHUD();
      var ratio = mode==='collect' ? (moves>=9?1.6:(moves>=5?1.3:1.05)) : score/Math.max(1,targetScore);
      var stars = ratio>=1.45?3:(ratio>=1.2?2:1);
      starsEl.textContent='★'.repeat(stars)+'☆'.repeat(3-stars);
      starsEl.style.color='#ffd166';
      overTitle.textContent='🎉 过关啦！';
      overText.innerHTML='第 '+level+' 关 · '+modeName(mode)+'<br>最终得分 <b>'+score+'</b>'+(bonus?'（含剩余奖励 +'+bonus+'）':'')+(mode==='collect'?'<br>🧺 收集清单全部点亮！':'<br>目标 '+targetScore+' 分达成！')+rewardText;
      nextBtn.textContent='下一关 →';
      soundWin();
      confetti();
      setTimeout(confetti,350);
    } else {
      starsEl.textContent='☆☆☆'; starsEl.style.color='#9a8fb5';
      overTitle.textContent='差一点点！';
      if(mode==='collect'){
        overText.innerHTML='第 '+level+' 关结束<br>得分 <b>'+score+'</b><br>清单还没集齐，再试一次，连锁和特效用起来！';
      } else if(mode==='time'){
        overText.innerHTML='时间到！得分 <b>'+score+'</b> / 目标 '+targetScore+'<br>手速再快一点，连锁别停！';
      } else {
        overText.innerHTML='步数用完了<br>得分 <b>'+score+'</b> / 目标 '+targetScore+'<br>多用 4 连特效和万能糖冲分！';
      }
      nextBtn.textContent='↻ 再试一次';
      soundLose();
    }
    updateHUD();
    overlay.classList.add('show');
  }

  function startLevel(lv, carrySkills){
    stopTimer();
    level=lv;
    var cfg=levelConfig(lv);
    mode=cfg.mode;
    typeCount=cfg.typeCount;
    activeFruits=fruitsForLevel(lv);
    targetScore=cfg.target||0;
    collectTargets=cfg.collect||{};
    collectProgress={};
    Object.keys(collectTargets).forEach(function(t){ collectProgress[t]=0; });
    if(mode==='time'){ timeLeft=cfg.seconds||60; moves=0; }
    else moves=cfg.moves||20;
    score=0;
    if(carrySkills){
      boosters={hammer:Math.max(2,boosters.hammer), hint:Math.max(3,boosters.hint), shuffle:Math.max(2,boosters.shuffle), plus:Math.max(1,boosters.plus)};
    } else boosters={hammer:2, hint:3, shuffle:2, plus:1};
    hammerActive=false;
    document.getElementById('hammerBtn').classList.remove('active-tool');
    selected=null; gameOver=false;
    busy=!gameStarted;
    overlay.classList.remove('show');
    buildBackground();
    createBoard();
    updateHUD();
    if(gameStarted){
      startTimer();
      busy=false;
      var objText = mode==='collect' ? '🧺 收集：'+Object.keys(collectTargets).map(function(t){return FRUITS[t].emoji+'×'+collectTargets[t];}).join(' ')
        : (mode==='time' ? '⚡ '+timeLeft+' 秒冲 '+targetScore+' 分' : '🎯 '+moves+' 步内冲 '+targetScore+' 分');
      var freshFruit = newlyUnlocked(level);
      var unlockText = freshFruit ? ' · 🆕解锁 '+freshFruit.emoji+freshFruit.name : '';
      showToast('第 '+level+' 关 · '+modeName(mode)+' · '+objText+unlockText, 3200);
    }
  }

  // ---------- input ----------
  function boardPosFromEvent(e){
    var rect=boardEl.getBoundingClientRect();
    var x=(e.clientX-rect.left)/rect.width, y=(e.clientY-rect.top)/rect.height;
    if(x<0||x>1||y<0||y>1) return null;
    return {c:Math.floor(x*COLS), r:Math.floor(y*ROWS)};
  }
  var downPos=null, downCell=null;
  boardEl.addEventListener('pointerdown', function(e){
    if(busy||gameOver||!gameStarted) return;
    var p=boardPosFromEvent(e); if(!p) return;
    downPos={x:e.clientX,y:e.clientY}; downCell=p;
    try{ boardEl.setPointerCapture(e.pointerId); }catch(err){}
    e.preventDefault();
  });
  boardEl.addEventListener('pointerup', function(e){
    if(busy||gameOver||!gameStarted||!downCell) return;
    var up=boardPosFromEvent(e);
    var dx=e.clientX-downPos.x, dy=e.clientY-downPos.y;
    var dist=Math.hypot(dx,dy);
    var start=downCell;
    downPos=null; downCell=null;

    if(hammerActive){
      if(dist<=24){
        var cell=up||start;
        smashWithHammer(cell.r,cell.c);
      } else {
        hammerActive=false;
        document.getElementById('hammerBtn').classList.remove('active-tool');
        showToast('🔨 已取消锤子');
      }
      return;
    }

    if(dist>24){
      var target={r:start.r,c:start.c};
      if(Math.abs(dx)>Math.abs(dy)) target.c+=(dx>0?1:-1);
      else target.r+=(dy>0?1:-1);
      if(target.r<0||target.r>=ROWS||target.c<0||target.c>=COLS) return;
      clearHint();
      trySwap(start,target);
      return;
    }
    var tap=up||start;
    var now=Date.now();
    var isDouble = (lastTap.r===tap.r&&lastTap.c===tap.c&&(now-lastTap.t)<500);
    lastTap={r:tap.r,c:tap.c,t:now};
    clearHint();

    // double-tap a special tile -> release it
    if(isDouble){
      var tt=tileAt(tap.r,tap.c);
      if(tt&&tt.special){ activateSpecialAt(tap.r,tap.c); return; }
    }

    if(!selected){
      selected=tap;
      var t=tileAt(tap.r,tap.c);
      if(t&&tileEls[t.id]) tileEls[t.id].classList.add('selected');
      soundSelect();
    } else if(selected.r===tap.r&&selected.c===tap.c){
      clearSelection();
    } else if(Math.abs(selected.r-tap.r)+Math.abs(selected.c-tap.c)===1){
      var a={r:selected.r,c:selected.c};
      trySwap(a,{r:tap.r,c:tap.c});
    } else {
      clearSelection();
      selected=tap;
      var t2=tileAt(tap.r,tap.c);
      if(t2&&tileEls[t2.id]) tileEls[t2.id].classList.add('selected');
    }
  });
  boardEl.addEventListener('pointercancel', function(){ downPos=null; downCell=null; });

  // ---------- buttons ----------
  document.getElementById('hammerBtn').addEventListener('click', function(){
    if(busy||gameOver||!gameStarted) return;
    if(boosters.hammer<=0){ showToast('🔨 锤子道具用完了'); soundBad(); return; }
    hammerActive=!hammerActive;
    this.classList.toggle('active-tool', hammerActive);
    clearSelection();
    showToast(hammerActive?'🔨 点任意水果砸掉它（双击特效也能释放）':'🔨 已取消锤子');
    playTone(hammerActive?880:600,0.08,'triangle');
  });
  document.getElementById('hintBtn').addEventListener('click', function(){
    if(busy||gameOver||!gameStarted) return;
    if(boosters.hint<=0){ showToast('💡 提示道具用完了'); soundBad(); return; }
    clearHint(); clearSelection();
    var mv=findPossibleMove(); if(!mv){ showToast('🔀 无可走步数，自动洗牌'); shuffleBoardInternal(); return; }
    boosters.hint--; updateBoosterUI();
    mv.forEach(function(p){
      var t=tileAt(p[0],p[1]);
      if(t&&tileEls[t.id]) tileEls[t.id].classList.add('hint');
    });
    playTone(880,0.1,'sine');
    hintTimer=setTimeout(clearHint,2800);
  });
  document.getElementById('shuffleBtn').addEventListener('click', function(){
    if(busy||gameOver||!gameStarted) return;
    if(boosters.shuffle<=0){ showToast('🔀 洗牌道具用完了'); soundBad(); return; }
    boosters.shuffle--;
    clearSelection(); clearHint();
    shuffleBoardInternal();
    updateBoosterUI();
    playTone(600,0.1,'triangle');
    showToast('🔀 已洗牌，新的机会来啦');
  });
  document.getElementById('plusBtn').addEventListener('click', function(){
    if(busy||gameOver||!gameStarted) return;
    if(boosters.plus<=0){ showToast('🎁 奖励道具用完了'); soundBad(); return; }
    boosters.plus--;
    if(mode==='time'){ timeLeft+=5; showToast('🎁 +5 秒！'); }
    else { moves+=5; showToast('🎁 +5 步！'); }
    updateHUD();
    soundSpecial();
  });
  document.getElementById('restartBtn').addEventListener('click', function(){
    if(!gameStarted||busy) return;
    startLevel(level);
  });
  document.getElementById('menuBtn').addEventListener('click', function(){
    if(!gameStarted||busy) return;
    if(document.getElementById('levelPicker').classList.contains('show')) closeLevelPicker();
    else openLevelPicker();
  });
  function openLevelPicker(){
    levelPage=Math.floor((level-1)/LEVELS_PER_PAGE);
    renderLevelGrid();
    stopTimer();
    document.getElementById('levelPicker').classList.add('show');
    document.body.classList.add('picker-open');
  }
  function closeLevelPicker(){
    var wasOpen=document.getElementById('levelPicker').classList.contains('show');
    document.getElementById('levelPicker').classList.remove('show');
    document.body.classList.remove('picker-open');
    if(wasOpen && gameStarted && !gameOver && !busy && mode==='time' && timeLeft>0) startTimer();
  }
  document.getElementById('closeLevelsBtn').addEventListener('click', closeLevelPicker);
  document.getElementById('levelPicker').addEventListener('click', function(e){ if(e.target===this) closeLevelPicker(); });
  function goHome(){
    if(busy) return;
    closeLevelPicker();
    stopTimer(); clearSelection(); clearHint();
    gameStarted=false; gameOver=false; busy=true; hammerActive=false; stopMusic();
    document.getElementById('hammerBtn').classList.remove('active-tool');
    overlay.classList.remove('show'); startScreen.classList.add('show');
  }
  document.getElementById('homeBtn').addEventListener('click', function(){
    if(!gameStarted) return;
    goHome();
  });
  document.getElementById('openLevelsBtn').addEventListener('click', function(){
    if(!gameStarted){
      chosenMode='score'; gameStarted=true; startScreen.classList.remove('show');
      ensureAudio(); startMusic(); startLevel(progress.unlocked);
    }
    openLevelPicker();
  });
  document.getElementById('changeModeBtn').addEventListener('click', function(){
    goHome();
  });
  document.getElementById('soundBtn').addEventListener('click', function(){
    soundOn=!soundOn;
    this.textContent=soundOn?'🔊':'🔇';
    this.classList.toggle('muted', !soundOn);
    if(soundOn) soundSelect();
  });
  document.getElementById('musicBtn').addEventListener('click', function(){
    musicOn=!musicOn;
    this.textContent=musicOn?'🎵':'🎶';
    this.classList.toggle('muted', !musicOn);
    if(musicOn){ startMusic(); showToast('🎵 背景音乐已开启'); }
    else showToast('🎵 背景音乐已关闭');
  });
  nextBtn.addEventListener('click', function(){
    if(lastWin){ startLevel(level+1,true); }
    else { startLevel(level); }
  });

  function renderLevelGrid(){
    var gridEl = document.getElementById('levelGrid');
    var progEl = document.getElementById('progressText');
    if(!gridEl) return;
    var doneCount = Object.keys(progress.stars).length;
    if(progEl) progEl.textContent = '· 已通关 '+doneCount+' 关';
    gridEl.innerHTML='';
    var total=Math.max(TOTAL_LEVELS, progress.unlocked);
    var pages=Math.ceil(total/LEVELS_PER_PAGE);
    levelPage=Math.max(0,Math.min(levelPage,pages-1));
    document.getElementById('levelPageLabel').textContent=(levelPage+1)+' / '+pages;
    document.getElementById('prevLevelPage').disabled=levelPage===0;
    document.getElementById('nextLevelPage').disabled=levelPage===pages-1;
    var first=levelPage*LEVELS_PER_PAGE+1, last=Math.min(total,first+LEVELS_PER_PAGE-1);
    for(var lv=first; lv<=last; lv++){
      (function(lv){
        var locked = lv > progress.unlocked;
        var st = progress.stars[lv]||0;
        var b=document.createElement('button');
        b.type='button';
        b.className='lv-btn'+(locked?' locked':'')+(st?' passed':'')+(lv===level?' current':'');
        b.setAttribute('aria-label','第 '+lv+' 关，'+(locked?'未解锁':(st?'已通关 '+st+' 星':'已解锁'))+(lv===level?'，当前关卡':''));
        b.innerHTML = (locked?'🔒 '+lv:lv)+'<span class="lv-star">'+(locked?'':('★'.repeat(st)+'☆'.repeat(3-st)))+'</span>';
        b.addEventListener('click', function(){
          if(locked){ showToast('🔒 先通关第 '+(lv-1)+' 关解锁这里'); soundBad(); return; }
          if(busy) return;
          closeLevelPicker();
          chosenMode = (lv===1 ? 'score' : chosenMode);
          gameStarted=true;
          startScreen.classList.remove('show');
          ensureAudio(); startMusic(); soundSpecial();
          startLevel(lv);
        });
        gridEl.appendChild(b);
      })(lv);
    }
  }
  document.getElementById('prevLevelPage').addEventListener('click', function(){ if(levelPage>0){levelPage--; renderLevelGrid();} });
  document.getElementById('nextLevelPage').addEventListener('click', function(){ levelPage++; renderLevelGrid(); });
  renderLevelGrid();

  startScreen.querySelectorAll('.mode-card').forEach(function(btn){
    btn.addEventListener('click', function(){
      chosenMode=btn.dataset.mode;
      gameStarted=true;
      startScreen.classList.remove('show');
      ensureAudio(); startMusic(); soundSpecial();
      startLevel(1);
    });
  });

  document.addEventListener('keydown', function(e){
    if(document.getElementById('levelPicker').classList.contains('show')){
      if(e.key==='Escape') closeLevelPicker();
      return;
    }
    if(busy||!gameStarted||gameOver) return;
    if(!selected) selected={r:3,c:3};
    var r=selected.r,c=selected.c;
    if(e.key==='ArrowUp') r=Math.max(0,r-1);
    else if(e.key==='ArrowDown') r=Math.min(ROWS-1,r+1);
    else if(e.key==='ArrowLeft') c=Math.max(0,c-1);
    else if(e.key==='ArrowRight') c=Math.min(COLS-1,c+1);
    else return;
    e.preventDefault();
    clearSelection();
    selected={r:r,c:c};
    var t=tileAt(r,c); if(t&&tileEls[t.id]) tileEls[t.id].classList.add('selected');
  });

  // preview board behind start screen
  startLevel(1);
})();
