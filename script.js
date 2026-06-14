/* =====================================================
   ASEAN LIVE BOXING — script.js
   Stream to Earn integration via window.postMessage
   ===================================================== */

const GameEngine = (() => {

  /* ── State ── */
  const MAX_HP = 1000;
  let state = {
    hp: { indonesia: MAX_HP, malaysia: MAX_HP },
    round: 1,
    timerSeconds: 180,
    running: true,
    busy: false,        // lock during animation
    tickerQueue: [],
  };

  /* ── DOM refs ── */
  const el = {
    arena:       document.getElementById('arena'),
    // Indonesia
    fighterID:   document.getElementById('fighter-id'),
    spriteID:    document.getElementById('sprite-id'),
    hpBarID:     document.getElementById('hp-bar-id'),
    hpTextID:    document.getElementById('hp-text-id'),
    dmgPoolID:   document.getElementById('dmg-pool-id'),
    // Malaysia
    fighterMY:   document.getElementById('fighter-my'),
    spriteMY:    document.getElementById('sprite-my'),
    hpBarMY:     document.getElementById('hp-bar-my'),
    hpTextMY:    document.getElementById('hp-text-my'),
    dmgPoolMY:   document.getElementById('dmg-pool-my'),
    // Misc
    roundNum:    document.getElementById('round-number'),
    timer:       document.getElementById('timer-display'),
    koScreen:    document.getElementById('ko-screen'),
    koText:      document.getElementById('ko-text'),
    winnerText:  document.getElementById('winner-text'),
    hitEffects:  document.getElementById('hit-effects'),
    ticker:      document.getElementById('ticker-text'),
  };

  /* ── Sprite paths ── */
  const sprites = {
    indonesia: {
      idle:  'indonesia_idle.png',
      punch: 'indonesia_punch.png',
      hurt:  'indonesia_hurt.png',
      ko:    'indonesia_ko.png',
    },
    malaysia: {
      idle:  'malaysia_idle.png',
      punch: 'malaysia_punch.png',
      hurt:  'malaysia_hurt.png',
      ko:    'malaysia_ko.png',
    },
  };

  /* ── Helpers ── */
  function getEls(side) {
    return side === 'indonesia'
      ? { fighter: el.fighterID, sprite: el.spriteID, hpBar: el.hpBarID, hpText: el.hpTextID, dmgPool: el.dmgPoolID }
      : { fighter: el.fighterMY, sprite: el.spriteMY, hpBar: el.hpBarMY, hpText: el.hpTextMY, dmgPool: el.dmgPoolMY };
  }

  function setSprite(side, pose) {
    getEls(side).sprite.src = sprites[side][pose];
  }

  function updateHpBar(side) {
    const hp  = Math.max(0, state.hp[side]);
    const pct = (hp / MAX_HP) * 100;
    const e   = getEls(side);
    e.hpBar.style.width = pct + '%';
    e.hpText.textContent = hp;
    // color warning
    if (pct < 25) e.hpBar.style.background = 'linear-gradient(90deg,#ff0000,#ff6666)';
  }

  function spawnDmgText(side, amount) {
    const pool = getEls(side).dmgPool;
    const d = document.createElement('div');
    d.className = 'dmg-text';
    d.textContent = '-' + amount;
    d.style.left  = (Math.random() * 80 - 40) + 'px';
    d.style.top   = '0px';
    pool.appendChild(d);
    setTimeout(() => d.remove(), 1300);
  }

  function spawnHitSpark(attackerSide) {
    const spark = document.createElement('div');
    spark.className = 'hit-spark';
    // Position near the target
    if (attackerSide === 'indonesia') {
      spark.style.left   = '900px';
      spark.style.bottom = '420px';
    } else {
      spark.style.left   = '820px';
      spark.style.bottom = '420px';
    }
    el.hitEffects.appendChild(spark);
    setTimeout(() => spark.remove(), 500);
  }

  function screenShake() {
    el.arena.classList.remove('shaking');
    void el.arena.offsetWidth; // reflow
    el.arena.classList.add('shaking');
    setTimeout(() => el.arena.classList.remove('shaking'), 420);
  }

  function addTicker(msg) {
    state.tickerQueue.push(msg);
    if (state.tickerQueue.length === 1) rotateTicker();
  }

  function rotateTicker() {
    if (state.tickerQueue.length === 0) return;
    el.ticker.textContent = '⚡ ' + state.tickerQueue.shift();
    setTimeout(rotateTicker, 5000);
  }

  /* ── Core attack sequence ── */
  function attack(attackerSide, username) {
    if (!state.running || state.busy) return;

    const defenderSide = attackerSide === 'indonesia' ? 'malaysia' : 'indonesia';
    const dmg = 1;

    // Lock
    state.busy = true;

    // 1. Attacker → punch pose + lunge class
    setSprite(attackerSide, 'punch');
    getEls(attackerSide).fighter.classList.add('punching');

    // 2. After brief delay → defender hurt
    setTimeout(() => {
      setSprite(defenderSide, 'hurt');
      getEls(defenderSide).fighter.classList.add('hurt');

      // Apply damage
      state.hp[defenderSide] = Math.max(0, state.hp[defenderSide] - dmg);
      updateHpBar(defenderSide);

      // Visuals
      spawnDmgText(defenderSide, dmg);
      spawnHitSpark(attackerSide);
      screenShake();

      // Ticker
      const atkName  = attackerSide  === 'indonesia' ? '🇮🇩 Indonesia' : '🇲🇾 Malaysia';
      const defName  = defenderSide  === 'indonesia' ? '🇮🇩 Indonesia' : '🇲🇾 Malaysia';
      const user     = username ? `[${username}]` : '';
      addTicker(`${user} ${atkName} menyerang ${defName}! (-${dmg} HP)`);

    }, 180);

    // 3. Reset poses
    setTimeout(() => {
      getEls(attackerSide).fighter.classList.remove('punching');
      getEls(defenderSide).fighter.classList.remove('hurt');

      if (state.hp[defenderSide] <= 0) {
        triggerKO(defenderSide, attackerSide);
      } else {
        setSprite(attackerSide, 'idle');
        setSprite(defenderSide, 'idle');
        state.busy = false;
      }
    }, 520);
  }

  /* ── KO ── */
  function triggerKO(loserSide, winnerSide) {
    state.running = false;
    setSprite(loserSide, 'ko');
    setSprite(winnerSide, 'idle');

    const winnerLabel = winnerSide === 'indonesia' ? '🇮🇩 INDONESIA MENANG!' : '🇲🇾 MALAYSIA MENANG!';

    el.winnerText.textContent = winnerLabel;
    el.koScreen.classList.remove('hidden');
  }

  /* ── Timer ── */
  function startTimer() {
    const iv = setInterval(() => {
      if (!state.running) { clearInterval(iv); return; }
      state.timerSeconds--;
      const m = String(Math.floor(state.timerSeconds / 60)).padStart(2, '0');
      const s = String(state.timerSeconds % 60).padStart(2, '0');
      el.timer.textContent = `${m}:${s}`;
      if (state.timerSeconds <= 0) {
        clearInterval(iv);
        endRoundByTime();
      }
    }, 1000);
  }

  function endRoundByTime() {
    state.running = false;
    const idHP = state.hp.indonesia;
    const myHP = state.hp.malaysia;
    let winnerLabel;
    if (idHP > myHP)      winnerLabel = '🇮🇩 INDONESIA MENANG! (Poin)';
    else if (myHP > idHP) winnerLabel = '🇲🇾 MALAYSIA MENANG! (Poin)';
    else                  winnerLabel = '⚖️ SERI! (Draw)';
    el.koText.textContent = 'WAKTU HABIS!';
    el.winnerText.textContent = winnerLabel;
    el.koScreen.classList.remove('hidden');
  }

  /* ── Reset / New Round ── */
  function reset() {
    state.hp      = { indonesia: MAX_HP, malaysia: MAX_HP };
    state.round++;
    state.timerSeconds = 180;
    state.running = true;
    state.busy    = false;

    el.roundNum.textContent = state.round;
    el.koScreen.classList.add('hidden');
    el.koText.textContent = 'KNOCK OUT!';

    ['indonesia','malaysia'].forEach(side => {
      setSprite(side, 'idle');
      getEls(side).fighter.classList.remove('punching','hurt','ko');
      updateHpBar(side);
    });

    startTimer();
  }

  /* ── Public API ── */
  function testAttack(targetSide) {
    // target = defender; attacker is the other side
    const attackerSide = targetSide === 'indonesia' ? 'malaysia' : 'indonesia';
    attack(attackerSide, 'TEST');
  }

  /* ── Stream to Earn message listener ── */
  window.addEventListener('message', (e) => {
    try {
      const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      if (data && data.action === 'attack' && data.target) {
        // target = the side being attacked → attacker is opposite
        const defenderSide = data.target.toLowerCase();
        const attackerSide = defenderSide === 'indonesia' ? 'malaysia' : 'indonesia';
        attack(attackerSide, data.username || '');
      }
    } catch (_) { /* ignore malformed messages */ }
  });

  /* ── Init ── */
  function init() {
    updateHpBar('indonesia');
    updateHpBar('malaysia');
    startTimer();

    document.getElementById('btn-restart').addEventListener('click', reset);
  }

  init();

  return { testAttack, reset, attack };

})();
