/* ----- Τουβλάκια ----- */
(function () {
  'use strict';

  var COLS = 15, ROWS = 22, SIZE = 30;

  var SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]]
  };
  var COLORS = {
    I: '#4fd1e8', O: '#FFD700', T: '#b57edc', S: '#3fbf62',
    Z: '#ff6b6b', J: '#5b8def', L: '#ff9f43'
  };
  var NAMES = Object.keys(SHAPES);
  var LINE_POINTS = [0, 100, 300, 500, 800];

  var boardCv = document.getElementById('tt-board');
  var nextCv = document.getElementById('tt-next');
  var overlay = document.getElementById('tt-overlay');
  var msgEl = document.getElementById('tt-msg');
  var startBtn = document.getElementById('tt-start');
  var pauseBtn = document.getElementById('tt-pause');
  var scoreEl = document.getElementById('tt-score');
  var linesEl = document.getElementById('tt-lines');
  var levelEl = document.getElementById('tt-level');
  var bestEl = document.getElementById('tt-best');
  var touchEl = document.getElementById('tt-touch');
  if (!boardCv || !nextCv) return;
  boardCv.width = COLS * SIZE;
  boardCv.height = ROWS * SIZE;
  var ctx = boardCv.getContext('2d');
  var nctx = nextCv.getContext('2d');

  var phase = 'idle';  // idle, play, paused, over
  var grid, piece, nextName, bag = [];
  var score, lines, level, best = 0;
  var dropTimer, lastTime;

  try { best = parseInt(localStorage.getItem('tt-best'), 10) || 0; } catch (e) {}
  bestEl.textContent = best;

  /* ----- Βοηθητικά ----- */
  function emptyGrid() {
    var g = [];
    for (var r = 0; r < ROWS; r++) g.push(new Array(COLS).fill(''));
    return g;
  }

  function nextFromBag() {
    if (!bag.length) {
      bag = NAMES.slice();
      for (var i = bag.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = bag[i]; bag[i] = bag[j]; bag[j] = t;
      }
    }
    return bag.pop();
  }

  function rotateMatrix(m) {
    var n = m.length, out = [];
    for (var r = 0; r < n; r++) {
      out.push([]);
      for (var c = 0; c < n; c++) out[r][c] = m[n - 1 - c][r];
    }
    return out;
  }

  function collides(m, x, y) {
    for (var r = 0; r < m.length; r++) {
      for (var c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        var gx = x + c, gy = y + r;
        if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
        if (gy >= 0 && grid[gy][gx]) return true;
      }
    }
    return false;
  }

  function spawn() {
    var name = nextName || nextFromBag();
    nextName = nextFromBag();
    var m = SHAPES[name].map(function (row) { return row.slice(); });
    piece = { name: name, m: m, x: Math.floor((COLS - m.length) / 2), y: 0 };
    drawNext();
    if (collides(piece.m, piece.x, piece.y)) gameOver();
  }

  /* ----- Σχεδίαση ----- */
  function drawCell(c, x, y, color, size) {
    c.fillStyle = color;
    c.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    c.fillStyle = 'rgba(255,255,255,0.28)';
    c.fillRect(x * size + 1, y * size + 1, size - 2, 4);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.fillRect(x * size + 1, y * size + size - 5, size - 2, 4);
  }

  function ghostY() {
    var y = piece.y;
    while (!collides(piece.m, piece.x, y + 1)) y++;
    return y;
  }

  function draw() {
    ctx.clearRect(0, 0, boardCv.width, boardCv.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var i = 1; i < COLS; i++) {
      ctx.beginPath(); ctx.moveTo(i * SIZE + 0.5, 0); ctx.lineTo(i * SIZE + 0.5, ROWS * SIZE); ctx.stroke();
    }
    for (var j = 1; j < ROWS; j++) {
      ctx.beginPath(); ctx.moveTo(0, j * SIZE + 0.5); ctx.lineTo(COLS * SIZE, j * SIZE + 0.5); ctx.stroke();
    }
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (grid[r][c]) drawCell(ctx, c, r, COLORS[grid[r][c]], SIZE);
      }
    }
    if (!piece || phase === 'over') return;
    piece.m.forEach(function (row, r) {
      row.forEach(function (v, c) {
        if (!v) return;
        drawCell(ctx, piece.x + c, piece.y + r, COLORS[piece.name], SIZE);
      });
    });
  }

  function drawNext() {
    nctx.clearRect(0, 0, nextCv.width, nextCv.height);
    var m = SHAPES[nextName], s = 24;
    var off = (nextCv.width - m.length * s) / 2;
    nctx.save();
    nctx.translate(off, off);
    m.forEach(function (row, r) {
      row.forEach(function (v, c) {
        if (v) drawCell(nctx, c, r, COLORS[nextName], s);
      });
    });
    nctx.restore();
  }

  function updateStats() {
    scoreEl.textContent = score;
    linesEl.textContent = lines;
    levelEl.textContent = level;
    if (score > best) {
      best = score;
      bestEl.textContent = best;
      try { localStorage.setItem('tt-best', best); } catch (e) {}
    }
  }

  /* ----- Κινήσεις ----- */
  function move(dx) {
    if (phase !== 'play') return;
    if (!collides(piece.m, piece.x + dx, piece.y)) { piece.x += dx; draw(); }
  }

  function rotate() {
    if (phase !== 'play' || piece.name === 'O') return;
    var m = rotateMatrix(piece.m);
    var kicks = [0, -1, 1, -2, 2];
    for (var i = 0; i < kicks.length; i++) {
      if (!collides(m, piece.x + kicks[i], piece.y)) {
        piece.m = m;
        piece.x += kicks[i];
        draw();
        return;
      }
    }
  }

  function softDrop() {
    if (phase !== 'play') return;
    if (!collides(piece.m, piece.x, piece.y + 1)) {
      piece.y++;
      score += 1;
      updateStats();
      draw();
    } else {
      lockPiece();
    }
    dropTimer = 0;
  }

  function hardDrop() {
    if (phase !== 'play') return;
    var gy = ghostY();
    score += (gy - piece.y) * 2;
    piece.y = gy;
    lockPiece();
    dropTimer = 0;
  }

  function lockPiece() {
    piece.m.forEach(function (row, r) {
      row.forEach(function (v, c) {
        if (!v) return;
        var gy = piece.y + r;
        if (gy >= 0) grid[gy][piece.x + c] = piece.name;
      });
    });
    var cleared = 0;
    for (var r = ROWS - 1; r >= 0; r--) {
      if (grid[r].every(function (v) { return v; })) {
        grid.splice(r, 1);
        grid.unshift(new Array(COLS).fill(''));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      score += LINE_POINTS[cleared] * level;
      lines += cleared;
      level = Math.floor(lines / 10) + 1;
    }
    updateStats();
    spawn();
    draw();
  }

  /* ----- Ροή παιχνιδιού ----- */
  function interval() {
    return Math.max(90, 800 - (level - 1) * 70);
  }

  function loop(t) {
    if (phase !== 'play') return;
    if (!lastTime) lastTime = t;
    dropTimer += t - lastTime;
    lastTime = t;
    if (dropTimer >= interval()) {
      dropTimer = 0;
      if (!collides(piece.m, piece.x, piece.y + 1)) { piece.y++; draw(); }
      else lockPiece();
    }
    if (phase === 'play') requestAnimationFrame(loop);
  }

  function resume() {
    phase = 'play';
    lastTime = 0;
    overlay.hidden = true;
    pauseBtn.innerHTML = '<i class="fas fa-pause"></i> Παύση';
    requestAnimationFrame(loop);
  }

  function startGame() {
    grid = emptyGrid();
    score = 0; lines = 0; level = 1;
    bag = []; nextName = null;
    dropTimer = 0;
    msgEl.className = '';
    updateStats();
    spawn();
    draw();
    resume();
  }

  function togglePause() {
    if (phase === 'play') {
      phase = 'paused';
      msgEl.textContent = 'Παύση';
      startBtn.innerHTML = '<i class="fas fa-play"></i> Συνέχεια';
      overlay.hidden = false;
      pauseBtn.innerHTML = '<i class="fas fa-play"></i> Συνέχεια';
    } else if (phase === 'paused') {
      resume();
    }
  }

  function gameOver() {
    phase = 'over';
    msgEl.textContent = 'Τέλος! Βαθμοί: ' + score;
    msgEl.className = 'lose';
    startBtn.innerHTML = '<i class="fas fa-rotate-right"></i> Νέο παιχνίδι';
    overlay.hidden = false;
    updateStats();
  }

  /* ----- Συμβάντα ----- */
  startBtn.addEventListener('click', function () {
    if (phase === 'paused') resume();
    else startGame();
  });
  pauseBtn.addEventListener('click', togglePause);

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k === 'p' || k === 'P' || k === 'π' || k === 'Π') { togglePause(); return; }
    if (phase !== 'play') return;
    if (k === 'ArrowLeft') move(-1);
    else if (k === 'ArrowRight') move(1);
    else if (k === 'ArrowUp') rotate();
    else if (k === 'ArrowDown') softDrop();
    else if (k === ' ') hardDrop();
    else return;
    e.preventDefault();
  });

  touchEl.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var a = b.getAttribute('data-act');
    if (a === 'left') move(-1);
    else if (a === 'right') move(1);
    else if (a === 'rotate') rotate();
    else if (a === 'down') softDrop();
    else if (a === 'drop') hardDrop();
  });

  // Αρχική κατάσταση
  grid = emptyGrid();
  nextName = nextFromBag();
  score = 0; lines = 0; level = 1;
  draw();
  drawNext();
})();
