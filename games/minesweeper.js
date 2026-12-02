/* ----- Ναρκαλιευτής ----- */
(function () {
  'use strict';

  var LEVELS = {
    easy:   { cols: 9,  rows: 9,  mines: 10 },
    medium: { cols: 16, rows: 16, mines: 40 },
    hard:   { cols: 30, rows: 16, mines: 99 }
  };

  var boardEl = document.getElementById('ms-board');
  var wrapEl = document.getElementById('ms-wrap');
  var minesEl = document.getElementById('ms-mines');
  var timeEl = document.getElementById('ms-time');
  var messageEl = document.getElementById('ms-message');
  var bestEl = document.getElementById('ms-best');
  var restartBtn = document.getElementById('ms-restart');
  var flagBtn = document.getElementById('ms-flagmode');
  var levelBtns = document.querySelectorAll('.ms-level');
  if (!boardEl || !wrapEl) return;

  var levelKey = 'easy';
  var cols, rows, mines;
  var hasMine, adj, opened, flagged, cells;
  var started, over, flagsLeft, openedCount, seconds, timerId;
  var flagMode = false;
  var pressTimer = null;
  var suppressClick = false;
  var lastTouch = 0;

  /* ----- Βοηθητικά ----- */
  function pad(n) { return String(Math.max(0, Math.min(999, n))).padStart(3, '0'); }

  function neighbors(i) {
    var r = Math.floor(i / cols), c = i % cols, out = [];
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
      }
    }
    return out;
  }

  function cellIndex(target) {
    var el = target.closest ? target.closest('.ms-cell') : null;
    return el ? parseInt(el.getAttribute('data-i'), 10) : -1;
  }

  function loadBest() {
    try { return parseInt(localStorage.getItem('ms-best-' + levelKey), 10) || null; }
    catch (e) { return null; }
  }

  function saveBest(t) {
    try { localStorage.setItem('ms-best-' + levelKey, String(t)); } catch (e) { /* αγνοείται */ }
  }

  function showBest() {
    var b = loadBest();
    bestEl.textContent = b ? 'Καλύτερος χρόνος: ' + b + ' δευτ.' : '';
  }

  /* ----- Χρονόμετρο ----- */
  function startTimer() {
    stopTimer();
    timerId = setInterval(function () {
      seconds++;
      timeEl.textContent = pad(seconds);
    }, 1000);
  }

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  /* ----- Δημιουργία ταμπλό ----- */
  function fitCells() {
    var avail = wrapEl.clientWidth - 16 - 4;
    var size = Math.floor((avail - (cols - 1) * 2) / cols);
    size = Math.max(24, Math.min(34, size));
    boardEl.style.setProperty('--cell', size + 'px');
  }

  function newGame(key) {
    if (key) levelKey = key;
    var lv = LEVELS[levelKey];
    cols = lv.cols; rows = lv.rows; mines = lv.mines;

    var n = cols * rows;
    hasMine = new Array(n);
    adj = new Array(n);
    opened = new Array(n);
    flagged = new Array(n);
    for (var i = 0; i < n; i++) { hasMine[i] = 0; adj[i] = 0; opened[i] = 0; flagged[i] = 0; }

    started = false;
    over = false;
    flagsLeft = mines;
    openedCount = 0;
    seconds = 0;
    stopTimer();

    minesEl.textContent = pad(flagsLeft);
    timeEl.textContent = pad(0);
    messageEl.textContent = '';
    messageEl.className = 'ms-message';
    showBest();

    boardEl.innerHTML = '';
    boardEl.style.gridTemplateColumns = 'repeat(' + cols + ', var(--cell))';
    cells = new Array(n);
    var frag = document.createDocumentFragment();
    for (var j = 0; j < n; j++) {
      var el = document.createElement('div');
      el.className = 'ms-cell';
      el.setAttribute('data-i', j);
      cells[j] = el;
      frag.appendChild(el);
    }
    boardEl.appendChild(frag);
    fitCells();

    levelBtns.forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-level') === levelKey);
    });
  }

  /* Οι νάρκες τοποθετούνται στο πρώτο κλικ, ώστε το πρώτο κουτάκι (και γύρω του) να είναι πάντα ασφαλές */
  function plantMines(safe) {
    var banned = {};
    banned[safe] = true;
    neighbors(safe).forEach(function (n) { banned[n] = true; });

    var pool = [];
    for (var i = 0; i < cols * rows; i++) { if (!banned[i]) pool.push(i); }
    for (var k = pool.length - 1; k > 0; k--) {
      var r = Math.floor(Math.random() * (k + 1));
      var t = pool[k]; pool[k] = pool[r]; pool[r] = t;
    }
    for (var m = 0; m < mines; m++) { hasMine[pool[m]] = 1; }

    for (var c = 0; c < cols * rows; c++) {
      if (hasMine[c]) continue;
      var count = 0;
      neighbors(c).forEach(function (n) { if (hasMine[n]) count++; });
      adj[c] = count;
    }
  }

  /* ----- Σχεδίαση κουτιού ----- */
  function paint(i) {
    var el = cells[i];
    if (opened[i]) {
      el.className = 'ms-cell open' + (adj[i] ? ' n' + adj[i] : '');
      el.textContent = adj[i] ? adj[i] : '';
    } else if (flagged[i]) {
      el.className = 'ms-cell flag';
      el.innerHTML = '<i class="fas fa-flag"></i>';
    } else {
      el.className = 'ms-cell';
      el.textContent = '';
    }
  }

  /* ----- Κινήσεις ----- */
  function flood(start) {
    var stack = [start];
    while (stack.length) {
      var i = stack.pop();
      if (opened[i] || flagged[i]) continue;
      opened[i] = 1;
      openedCount++;
      paint(i);
      if (adj[i] === 0) {
        neighbors(i).forEach(function (n) {
          if (!opened[n] && !flagged[n]) stack.push(n);
        });
      }
    }
  }

  function openCell(i) {
    if (!started) {
      plantMines(i);
      started = true;
      startTimer();
    }
    if (hasMine[i]) { lose(i); return; }
    flood(i);
    checkWin();
  }

  function chord(i) {
    if (!adj[i]) return;
    var around = neighbors(i);
    var flags = 0;
    around.forEach(function (n) { if (flagged[n]) flags++; });
    if (flags !== adj[i]) return;

    var boom = -1;
    around.forEach(function (n) {
      if (!flagged[n] && !opened[n] && hasMine[n] && boom < 0) boom = n;
    });
    if (boom >= 0) { lose(boom); return; }

    around.forEach(function (n) { if (!flagged[n] && !opened[n]) flood(n); });
    checkWin();
  }

  function toggleFlag(i) {
    if (over || opened[i]) return;
    if (!flagged[i] && flagsLeft <= 0) return;
    flagged[i] = flagged[i] ? 0 : 1;
    flagsLeft += flagged[i] ? -1 : 1;
    minesEl.textContent = pad(flagsLeft);
    paint(i);
  }

  function primary(i) {
    if (over) return;
    if (opened[i]) { chord(i); return; }
    if (flagged[i]) return;
    openCell(i);
  }

  /* ----- Τέλος παιχνιδιού ----- */
  function lose(hit) {
    over = true;
    stopTimer();
    for (var i = 0; i < cols * rows; i++) {
      if (hasMine[i] && !flagged[i]) {
        cells[i].className = 'ms-cell open mine';
        cells[i].innerHTML = '<i class="fas fa-bomb"></i>';
      } else if (!hasMine[i] && flagged[i]) {
        cells[i].className = 'ms-cell wrong';
        cells[i].innerHTML = '<i class="fas fa-bomb"></i>';
      }
    }
    cells[hit].className = 'ms-cell open mine boom';
    messageEl.textContent = 'Έσκασε νάρκη! Δοκίμασε ξανά.';
    messageEl.className = 'ms-message lose';
  }

  function checkWin() {
    if (openedCount !== cols * rows - mines) return;
    over = true;
    stopTimer();
    for (var i = 0; i < cols * rows; i++) {
      if (hasMine[i] && !flagged[i]) { flagged[i] = 1; paint(i); }
    }
    flagsLeft = 0;
    minesEl.textContent = pad(0);

    var best = loadBest();
    if (!best || seconds < best) {
      saveBest(seconds);
      messageEl.textContent = 'Μπράβο! Νέο ρεκόρ: ' + seconds + ' δευτ.';
    } else {
      messageEl.textContent = 'Μπράβο! Καθάρισες το ναρκοπέδιο σε ' + seconds + ' δευτ.';
    }
    messageEl.className = 'ms-message';
    showBest();
  }

  /* ----- Συμβάντα ----- */
  boardEl.addEventListener('click', function (e) {
    if (suppressClick) { suppressClick = false; return; }
    var i = cellIndex(e.target);
    if (i < 0) return;
    if (flagMode) toggleFlag(i); else primary(i);
  });

  boardEl.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    // Σε αφή η σημαία μπαίνει από το χρονόμετρο παρατεταμένου πατήματος
    if (Date.now() - lastTouch < 1500) return;
    var i = cellIndex(e.target);
    if (i >= 0) toggleFlag(i);
  });

  boardEl.addEventListener('touchstart', function (e) {
    lastTouch = Date.now();
    suppressClick = false;
    var i = cellIndex(e.target);
    if (i < 0) return;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () {
      suppressClick = true;
      toggleFlag(i);
      if (navigator.vibrate) navigator.vibrate(30);
    }, 450);
  }, { passive: true });

  function cancelPress() {
    lastTouch = Date.now();
    clearTimeout(pressTimer);
  }
  boardEl.addEventListener('touchend', cancelPress);
  boardEl.addEventListener('touchmove', cancelPress, { passive: true });
  boardEl.addEventListener('touchcancel', cancelPress);

  restartBtn.addEventListener('click', function () { newGame(); });

  flagBtn.addEventListener('click', function () {
    flagMode = !flagMode;
    flagBtn.setAttribute('aria-pressed', flagMode ? 'true' : 'false');
  });

  levelBtns.forEach(function (b) {
    b.addEventListener('click', function () { newGame(b.getAttribute('data-level')); });
  });

  window.addEventListener('resize', fitCells);

  newGame('easy');
})();
