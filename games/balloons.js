/* ----- Μπαλόνια ----- */
(function () {
  'use strict';

  var canvas = document.getElementById('bl-canvas');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');

  var W = 800, H = 500, FLOOR = H - 28;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  /* ----- Φυσική ----- */
  var GRAVITY = { earth: 9.8, mars: 3.71, moon: 1.62 };
  var ACC_EARTH = 900;                 // px/s² για g = 9,8 m/s²
  var acc = ACC_EARTH;

  // Μέγεθος 0 (μικρότερο) έως 4 (μεγαλύτερο)
  var RADII = [10, 15, 22, 30, 40];
  var HEIGHTS = [140, 190, 240, 290, 340];  // ύψος αναπήδησης (px), ίδιο σε κάθε πλανήτη
  var POINTS = [250, 200, 150, 100, 50];
  var SHADES = [
    ['#cfe6ff', '#4a90e2', '#1f4f8f'],
    ['#d6ffe0', '#3fbf62', '#1c7a37'],
    ['#fff3b0', '#f5c542', '#a77f0c'],
    ['#ffe2bd', '#ff9f43', '#b5600f'],
    ['#ffd0d0', '#ff5252', '#a31616']
  ];

  /* ----- Κατάσταση ----- */
  var state = 'title';   // title, ready, play, dead, clear, over
  var stateTimer = 0;
  var score = 0, level = 1, lives = 3, best = 0;
  var balloons = [], particles = [];
  var rope = null;
  var player = { x: W / 2, w: 26, speed: 300, walk: 0, facing: 1 };
  var keys = { left: false, right: false };

  var scoreEl = document.getElementById('bl-score');
  var levelEl = document.getElementById('bl-level');
  var livesEl = document.getElementById('bl-lives');
  var bestEl = document.getElementById('bl-best');
  var gravSel = document.getElementById('bl-gravity');

  try { best = parseInt(localStorage.getItem('bl-best'), 10) || 0; } catch (e) { best = 0; }

  function hud() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    livesEl.textContent = lives;
    bestEl.textContent = best;
  }

  function bounceSpeed(size) { return Math.sqrt(2 * acc * HEIGHTS[size]); }

  function levelSpeed() { return 90 * Math.min(1.6, 1 + 0.06 * (level - 1)); }

  /* ----- Επίπεδα ----- */
  function spawnLevel() {
    balloons = [];
    rope = null;
    player.x = W / 2;
    var count = Math.min(5, 1 + Math.floor((level - 1) / 2));
    var size = level === 1 ? 3 : 4;
    for (var i = 0; i < count; i++) {
      balloons.push({
        x: W * (i + 1) / (count + 1),
        y: 110 + (i % 2) * 40,
        vx: (i % 2 ? -1 : 1) * levelSpeed(),
        vy: 0,
        size: size
      });
    }
  }

  function newGame() {
    score = 0; level = 1; lives = 3;
    particles = [];
    spawnLevel();
    state = 'ready';
    stateTimer = 1.5;
    hud();
  }

  function backToTitle() {
    state = 'title';
    score = 0; level = 1; lives = 3;
    balloons = []; particles = []; rope = null;
    hud();
  }

  /* ----- Εφέ ----- */
  function burst(x, y, color, n, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = (0.3 + Math.random()) * power;
      particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.6 + Math.random() * 0.4, color: color });
    }
  }

  /* ----- Ενέργειες ----- */
  function shoot() {
    if (state !== 'play' || rope) return;
    rope = { x: player.x, len: 38 };
  }

  function action() {
    if (state === 'title' || state === 'over') newGame();
    else shoot();
  }

  function popBalloon(i) {
    var b = balloons[i];
    balloons.splice(i, 1);
    score += POINTS[b.size];
    burst(b.x, b.y, SHADES[b.size][1], 12, 160);
    if (b.size > 0) {
      var s = b.size - 1;
      var v = levelSpeed();
      var up = -Math.sqrt(2 * acc * 110);
      balloons.push({ x: b.x - 4, y: b.y, vx: -v, vy: up, size: s });
      balloons.push({ x: b.x + 4, y: b.y, vx: v, vy: up, size: s });
    }
    hud();
  }

  function playerHit() {
    lives--;
    state = 'dead';
    stateTimer = 1.4;
    rope = null;
    burst(player.x, FLOOR - 20, '#FFD700', 24, 220);
    hud();
  }

  /* ----- Ενημέρωση ----- */
  function updateBalloon(b, dt) {
    var r = RADII[b.size];
    b.vy += acc * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x - r < 0) { b.x = r; b.vx = Math.abs(b.vx); }
    if (b.x + r > W) { b.x = W - r; b.vx = -Math.abs(b.vx); }
    if (b.y - r < 0) { b.y = r; b.vy = Math.abs(b.vy); }
    if (b.y + r > FLOOR) { b.y = FLOOR - r; b.vy = -bounceSpeed(b.size); }
  }

  function update(dt) {
    // σωματίδια (πάντα)
    for (var p = particles.length - 1; p >= 0; p--) {
      var q = particles[p];
      q.vy += 600 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.life -= dt;
      if (q.life <= 0) particles.splice(p, 1);
    }

    if (state === 'ready') {
      stateTimer -= dt;
      if (stateTimer <= 0) state = 'play';
      return;
    }

    if (state === 'dead') {
      stateTimer -= dt;
      if (stateTimer <= 0) {
        if (lives > 0) {
          spawnLevel();
          state = 'ready';
          stateTimer = 1.2;
        } else {
          state = 'over';
          if (score > best) {
            best = score;
            try { localStorage.setItem('bl-best', String(best)); } catch (e) { /* αγνοείται */ }
          }
          hud();
        }
      }
      return;
    }

    if (state === 'clear') {
      stateTimer -= dt;
      if (stateTimer <= 0) {
        level++;
        spawnLevel();
        state = 'ready';
        stateTimer = 1.4;
        hud();
      }
      return;
    }

    if (state !== 'play') return;

    // παίκτης
    var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) { player.facing = dir; player.walk += dt; }
    player.x = Math.max(player.w / 2, Math.min(W - player.w / 2, player.x + dir * player.speed * dt));

    // σχοινί
    if (rope) {
      rope.len += 650 * dt;
      if (FLOOR - rope.len <= 0) rope = null;
    }

    // μπαλόνια
    balloons.forEach(function (b) { updateBalloon(b, dt); });

    // σχοινί - μπαλόνι
    if (rope) {
      var top = FLOOR - rope.len;
      for (var i = 0; i < balloons.length; i++) {
        var b = balloons[i], r = RADII[b.size];
        var py = Math.max(top, Math.min(FLOOR, b.y));
        var dx = b.x - rope.x, dy = b.y - py;
        if (dx * dx + dy * dy < r * r) {
          rope = null;
          popBalloon(i);
          break;
        }
      }
    }

    // μπαλόνι - παίκτης
    var left = player.x - 9, right = player.x + 9, up = FLOOR - 42, down = FLOOR;
    for (var j = 0; j < balloons.length; j++) {
      var c = balloons[j], rr = RADII[c.size];
      var cx = Math.max(left, Math.min(right, c.x));
      var cy = Math.max(up, Math.min(down, c.y));
      var ex = c.x - cx, ey = c.y - cy;
      if (ex * ex + ey * ey < rr * rr) { playerHit(); return; }
    }

    // νίκη επιπέδου
    if (balloons.length === 0) {
      score += 500;
      state = 'clear';
      stateTimer = 1.6;
      hud();
    }
  }

  /* ----- Σχεδίαση ----- */
  function drawBalloon(b) {
    var r = RADII[b.size], s = SHADES[b.size];
    var g = ctx.createRadialGradient(b.x - r * 0.35, b.y - r * 0.4, r * 0.1, b.x, b.y, r);
    g.addColorStop(0, s[0]);
    g.addColorStop(0.45, s[1]);
    g.addColorStop(1, s[2]);
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(b.x - r * 0.38, b.y - r * 0.42, r * 0.2, r * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  }

  function drawPlayer() {
    var x = player.x, y = FLOOR, f = player.facing;
    var moving = state === 'play' && keys.left !== keys.right;
    var sw = moving ? Math.sin(player.walk * 16) * 6 : 0;   // κούνημα ποδιών
    var skin = '#f2c9a0';
    var jacket = '#5a4a3a';

    ctx.lineCap = 'round';

    // πόδια (παντελόνι) και παπούτσια
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 14); ctx.lineTo(x - 3 + sw, y - 2);
    ctx.moveTo(x + 3, y - 14); ctx.lineTo(x + 3 - sw, y - 2);
    ctx.stroke();
    ctx.fillStyle = '#1f1f23';
    ctx.fillRect(x - 6 + sw, y - 2, 6, 2.5);
    ctx.fillRect(x + 0 - sw, y - 2, 6, 2.5);

    // κορμός (σακάκι) και λευκό πουκάμισο
    ctx.strokeStyle = jacket;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x, y - 14); ctx.lineTo(x, y - 25);
    ctx.stroke();
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 24); ctx.lineTo(x, y - 17);
    ctx.stroke();

    // μανίκια και χέρια ψηλά
    ctx.strokeStyle = jacket;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 23); ctx.lineTo(x - 8, y - 34);
    ctx.moveTo(x + 4, y - 23); ctx.lineTo(x + 8, y - 34);
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(x - 8.5, y - 35.5, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 8.5, y - 35.5, 2.3, 0, Math.PI * 2); ctx.fill();

    // άγριο λευκό μαλλί (πίσω από το πρόσωπο)
    ctx.fillStyle = '#f2f2f2';
    [[-8.5, -33, 4.5], [8.5, -33, 4.5], [-7, -39, 4.5], [0, -42, 5], [7, -39, 4.5],
     [-10.5, -37, 3.2], [10.5, -37, 3.2]].forEach(function (c) {
      ctx.beginPath(); ctx.arc(x + c[0], y + c[1], c[2], 0, Math.PI * 2); ctx.fill();
    });

    // πρόσωπο
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(x, y - 32, 7, 0, Math.PI * 2); ctx.fill();

    // μπροστινή τούφα
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath(); ctx.ellipse(x, y - 37.5, 6.5, 3, 0, 0, Math.PI * 2); ctx.fill();

    // μάτια
    ctx.fillStyle = '#1f1f23';
    ctx.beginPath(); ctx.arc(x - 2.6 + f, y - 33, 1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 2.6 + f, y - 33, 1, 0, Math.PI * 2); ctx.fill();

    // μουστάκι
    ctx.fillStyle = '#8a8a90';
    ctx.beginPath(); ctx.ellipse(x + f * 0.5, y - 29.5, 4.8, 1.9, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawRope() {
    if (!rope) return;
    var top = FLOOR - rope.len;
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rope.x, FLOOR - 36);
    ctx.lineTo(rope.x, top);
    ctx.stroke();
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.moveTo(rope.x, top - 8);
    ctx.lineTo(rope.x - 5, top + 2);
    ctx.lineTo(rope.x + 5, top + 2);
    ctx.closePath();
    ctx.fill();
  }

  function overlay(title, sub) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, H / 2 - 70, W, 140);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 36px "Times New Roman", serif';
    ctx.fillText(title, W / 2, H / 2 - 8);
    if (sub) {
      ctx.fillStyle = '#e9e9ee';
      ctx.font = '19px "Open Sans", Arial, sans-serif';
      ctx.fillText(sub, W / 2, H / 2 + 34);
    }
  }

  function draw() {
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#3a3a3d');
    bg.addColorStop(1, '#232326');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // δάπεδο
    ctx.fillStyle = '#1f1f23';
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.fillStyle = '#FFD700';
    ctx.fillRect(0, FLOOR, W, 3);

    drawRope();
    balloons.forEach(drawBalloon);
    if (state !== 'dead' && state !== 'over' && state !== 'title') drawPlayer();

    particles.forEach(function (q) {
      ctx.globalAlpha = Math.max(0, Math.min(1, q.life * 2));
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x - 2, q.y - 2, 4, 4);
    });
    ctx.globalAlpha = 1;

    if (state === 'title') overlay('Μπαλόνια', 'Πάτησε Space ή άγγιξε το ταμπλό για να ξεκινήσεις');
    else if (state === 'ready') overlay('Επίπεδο ' + level, 'Ετοιμάσου...');
    else if (state === 'clear') overlay('Μπράβο!', 'Καθάρισες το επίπεδο (+500)');
    else if (state === 'over') overlay('Τέλος παιχνιδιού', 'Βαθμοί: ' + score + ' · Πάτησε Space για νέο παιχνίδι');
  }

  /* ----- Βρόχος ----- */
  var last = 0;
  function frame(t) {
    var dt = Math.min(0.033, (t - last) / 1000 || 0);
    last = t;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  /* ----- Χειρισμός ----- */
  var KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'shoot', KeyW: 'shoot', Space: 'shoot'
  };

  document.addEventListener('keydown', function (e) {
    var k = KEYMAP[e.code];
    if (!k || (e.target && e.target.tagName === 'SELECT')) return;
    e.preventDefault();
    if (k === 'shoot') { if (!e.repeat) action(); }
    else keys[k] = true;
  });

  document.addEventListener('keyup', function (e) {
    var k = KEYMAP[e.code];
    if (k === 'left' || k === 'right') keys[k] = false;
  });

  window.addEventListener('blur', function () { keys.left = keys.right = false; });

  function holdButton(id, key) {
    var btn = document.getElementById(id);
    function down(e) { e.preventDefault(); keys[key] = true; btn.classList.add('down'); }
    function up() { keys[key] = false; btn.classList.remove('down'); }
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
  }
  holdButton('bl-left', 'left');
  holdButton('bl-right', 'right');

  var shootBtn = document.getElementById('bl-shoot');
  shootBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); action(); });

  canvas.addEventListener('pointerdown', function () {
    if (state === 'title' || state === 'over') newGame();
  });

  gravSel.addEventListener('change', function () {
    acc = ACC_EARTH * GRAVITY[gravSel.value] / 9.8;
    backToTitle();
    gravSel.blur();
  });

  hud();
  requestAnimationFrame(frame);
})();
