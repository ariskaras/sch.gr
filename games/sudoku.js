/* ----- Sudoku ----- */
(function () {
  'use strict';

  // Αριθμός προτεινόμενων αριθμών (λιγότεροι = δυσκολότερο)
  var LEVELS = {
    easy:   { name: 'Εύκολο',   givens: 40 },
    medium: { name: 'Μέτριο',   givens: 32 },
    hard:   { name: 'Δύσκολο',  givens: 26 }
  };

  var boardEl = document.getElementById('sd-board');
  var padEl = document.getElementById('sd-pad');
  var levelsEl = document.getElementById('sd-levels');
  var timeEl = document.getElementById('sd-time');
  var errorsEl = document.getElementById('sd-errors');
  var hintsEl = document.getElementById('sd-hints');
  var msgEl = document.getElementById('sd-message');
  var loadingEl = document.getElementById('sd-loading');
  var notesBtn = document.getElementById('sd-notes');
  var eraseBtn = document.getElementById('sd-erase');
  var hintBtn = document.getElementById('sd-hint');
  var newBtn = document.getElementById('sd-new');
  if (!boardEl) return;

  var level = 'easy';
  var phase = 'play';       // play, won
  var sol, given, vals, notes;
  var sel = -1;
  var errors = 0, hints = 0, seconds = 0, timer = null;
  var notesMode = false;
  var cells = [], keys = [];

  /* ----- Λύση και δημιουργία ----- */
  function row(i) { return Math.floor(i / 9); }
  function col(i) { return i % 9; }
  function box(i) { return Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3); }

  function candMask(g, i) {
    var used = 0, r = row(i), c = col(i), b = box(i);
    for (var k = 0; k < 9; k++) {
      used |= 1 << g[r * 9 + k];
      used |= 1 << g[k * 9 + c];
    }
    var br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
    for (var y = 0; y < 3; y++)
      for (var x = 0; x < 3; x++) used |= 1 << g[(br + y) * 9 + bc + x];
    return ~used & 0x3FE;   // bits 1..9
  }

  function bitCount(m) {
    var n = 0;
    while (m) { m &= m - 1; n++; }
    return n;
  }

  // Επιστρέφει πόσες λύσεις βρέθηκαν (μέχρι το limit). Αν rnd, ανακατεύει τις επιλογές και κρατά την πρώτη λύση στο g.
  function solve(g, limit, rnd) {
    var best = -1, bestMask = 0, bestCount = 10;
    for (var i = 0; i < 81; i++) {
      if (g[i]) continue;
      var m = candMask(g, i), n = bitCount(m);
      if (n < bestCount) {
        best = i; bestMask = m; bestCount = n;
        if (n <= 1) break;
      }
    }
    if (best === -1) return 1;
    if (bestCount === 0) return 0;

    var opts = [];
    for (var d = 1; d <= 9; d++) if (bestMask & (1 << d)) opts.push(d);
    if (rnd) shuffle(opts);

    var total = 0;
    for (var k = 0; k < opts.length; k++) {
      g[best] = opts[k];
      total += solve(g, limit - total, rnd);
      if (total >= limit) {
        if (!rnd) g[best] = 0;
        return total;
      }
      g[best] = 0;
    }
    return total;
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function makeFullGrid() {
    var g = new Array(81).fill(0);
    // Η πρώτη λύση που βρίσκεται κρατείται στο g (limit 1, rnd true)
    var filled = new Array(81).fill(0);
    solveKeep(filled);
    return filled;
  }

  // Τυχαία πλήρης λύση με backtracking
  function solveKeep(g) {
    var best = -1, bestMask = 0, bestCount = 10;
    for (var i = 0; i < 81; i++) {
      if (g[i]) continue;
      var m = candMask(g, i), n = bitCount(m);
      if (n < bestCount) { best = i; bestMask = m; bestCount = n; if (n <= 1) break; }
    }
    if (best === -1) return true;
    if (bestCount === 0) return false;
    var opts = [];
    for (var d = 1; d <= 9; d++) if (bestMask & (1 << d)) opts.push(d);
    shuffle(opts);
    for (var k = 0; k < opts.length; k++) {
      g[best] = opts[k];
      if (solveKeep(g)) return true;
    }
    g[best] = 0;
    return false;
  }

  function makePuzzle(targetGivens) {
    var full = makeFullGrid();
    var p = full.slice();
    var order = shuffle(Array.apply(null, { length: 81 }).map(function (_, i) { return i; }));
    var left = 81;
    for (var k = 0; k < order.length && left > targetGivens; k++) {
      var i = order[k], keep = p[i];
      p[i] = 0;
      if (solve(p.slice(), 2, false) !== 1) p[i] = keep;   // να μένει μοναδική λύση
      else left--;
    }
    return { puzzle: p, solution: full };
  }

  /* ----- Χρόνος ----- */
  function fmt(s) {
    var m = Math.floor(s / 60), r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function startTimer() {
    clearInterval(timer);
    seconds = 0;
    timeEl.textContent = fmt(0);
    timer = setInterval(function () {
      seconds++;
      timeEl.textContent = fmt(seconds);
    }, 1000);
  }

  /* ----- Εμφάνιση ----- */
  function build() {
    boardEl.innerHTML = '';
    cells = [];
    for (var i = 0; i < 81; i++) {
      (function (i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sd-cell' + (col(i) % 3 === 2 && col(i) !== 8 ? ' br' : '') + (row(i) % 3 === 2 && row(i) !== 8 ? ' bb' : '');
        b.setAttribute('role', 'gridcell');
        b.addEventListener('click', function () { select(i); });
        boardEl.appendChild(b);
        cells.push(b);
      })(i);
    }
    padEl.innerHTML = '';
    keys = [];
    for (var n = 1; n <= 9; n++) {
      (function (n) {
        var k = document.createElement('button');
        k.type = 'button';
        k.className = 'sd-key';
        k.textContent = n;
        k.setAttribute('aria-label', 'Αριθμός ' + n);
        k.addEventListener('click', function () { enter(n); });
        padEl.appendChild(k);
        keys[n] = k;
      })(n);
    }
  }

  function render() {
    var selVal = sel >= 0 ? vals[sel] : 0;
    var counts = new Array(10).fill(0);

    for (var i = 0; i < 81; i++) {
      var c = cells[i], v = vals[i];
      var cls = 'sd-cell' + (col(i) % 3 === 2 && col(i) !== 8 ? ' br' : '') + (row(i) % 3 === 2 && row(i) !== 8 ? ' bb' : '');
      if (given[i]) cls += ' given';
      if (sel >= 0) {
        if (i === sel) cls += ' sel';
        else if (row(i) === row(sel) || col(i) === col(sel) || box(i) === box(sel)) cls += ' peer';
        if (i !== sel && selVal && v === selVal) cls += ' same';
      }
      if (v && !given[i] && v !== sol[i]) cls += ' wrong';
      c.className = cls;

      if (v) {
        c.textContent = v;
        if (v === sol[i]) counts[v]++;
      } else if (notes[i]) {
        var html = '<span class="sd-notes">';
        for (var n = 1; n <= 9; n++) html += '<i>' + (notes[i] & (1 << n) ? n : '') + '</i>';
        c.innerHTML = html + '</span>';
      } else {
        c.textContent = '';
      }
    }
    for (var d = 1; d <= 9; d++) keys[d].disabled = (counts[d] >= 9) || phase === 'won';
    errorsEl.textContent = errors;
    hintsEl.textContent = hints;
  }

  /* ----- Ενέργειες ----- */
  function select(i) {
    sel = i;
    render();
  }

  function clearPeerNotes(i, n) {
    for (var k = 0; k < 81; k++) {
      if (k !== i && notes[k] && (row(k) === row(i) || col(k) === col(i) || box(k) === box(i))) notes[k] &= ~(1 << n);
    }
  }

  function enter(n) {
    if (phase !== 'play' || sel < 0 || given[sel]) return;
    if (vals[sel] === sol[sel] && vals[sel]) return;   // σωστό κελί, κλειδωμένο
    if (notesMode) {
      if (vals[sel]) return;
      notes[sel] ^= (1 << n);
    } else {
      vals[sel] = n;
      notes[sel] = 0;
      if (n !== sol[sel]) errors++;
      else clearPeerNotes(sel, n);
    }
    render();
    checkWin();
  }

  function erase() {
    if (phase !== 'play' || sel < 0 || given[sel]) return;
    if (vals[sel] && vals[sel] === sol[sel]) return;   // μόνο τα λάθη σβήνονται
    vals[sel] = 0;
    notes[sel] = 0;
    render();
  }

  function hint() {
    if (phase !== 'play') return;
    if (sel < 0 || given[sel] || vals[sel] === sol[sel]) {
      // βρες ένα κενό ή λανθασμένο κελί
      var empties = [];
      for (var i = 0; i < 81; i++) if (vals[i] !== sol[i]) empties.push(i);
      if (!empties.length) return;
      sel = empties[Math.floor(Math.random() * empties.length)];
    }
    vals[sel] = sol[sel];
    notes[sel] = 0;
    clearPeerNotes(sel, sol[sel]);
    hints++;
    render();
    checkWin();
  }

  function checkWin() {
    for (var i = 0; i < 81; i++) if (vals[i] !== sol[i]) return;
    phase = 'won';
    clearInterval(timer);
    msgEl.textContent = 'Μπράβο! Λύσατε το Sudoku σε ' + fmt(seconds) + ' με ' + errors + ' λάθη.';
    render();
  }

  function toggleNotes() {
    notesMode = !notesMode;
    notesBtn.setAttribute('aria-pressed', notesMode);
    notesBtn.classList.toggle('active', notesMode);
    notesBtn.querySelector('b').textContent = notesMode ? 'On' : 'Off';
  }

  function markLevel() {
    Array.prototype.forEach.call(levelsEl.querySelectorAll('.sd-btn'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-level') === level);
    });
  }

  function newGame() {
    loadingEl.hidden = false;
    msgEl.textContent = '';
    // μικρή καθυστέρηση ώστε να φανεί το μήνυμα πριν τον υπολογισμό
    setTimeout(function () {
      var r = makePuzzle(LEVELS[level].givens);
      sol = r.solution;
      vals = r.puzzle.slice();
      given = r.puzzle.map(function (v) { return v !== 0; });
      notes = new Array(81).fill(0);
      sel = -1;
      errors = 0;
      hints = 0;
      phase = 'play';
      loadingEl.hidden = true;
      render();
      startTimer();
    }, 30);
  }

  /* ----- Συμβάντα ----- */
  levelsEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-level]');
    if (!b) return;
    level = b.getAttribute('data-level');
    markLevel();
    newGame();
  });
  newBtn.addEventListener('click', newGame);
  eraseBtn.addEventListener('click', erase);
  hintBtn.addEventListener('click', hint);
  notesBtn.addEventListener('click', toggleNotes);

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k >= '1' && k <= '9') { enter(parseInt(k, 10)); return; }
    if (k === 'Backspace' || k === 'Delete' || k === '0') { erase(); e.preventDefault(); return; }
    if (k === 'n' || k === 'N' || k === 'ν' || k === 'Ν') { toggleNotes(); return; }
    var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[k];
    if (d && sel >= 0) {
      var nx = sel + d;
      if (nx >= 0 && nx < 81 && !((k === 'ArrowLeft' && col(sel) === 0) || (k === 'ArrowRight' && col(sel) === 8))) select(nx);
      e.preventDefault();
    } else if (d) {
      select(40);
      e.preventDefault();
    }
  });

  build();
  markLevel();
  newGame();
})();
