/* ----- Κρεμάλα ----- */
(function () {
  'use strict';

  var MAX_WRONG = 6;
  var ALPHABET = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'.split('');

  // Αντιστοίχιση λατινικών πλήκτρων στο ελληνικό πληκτρολόγιο
  var LATIN_MAP = {
    A: 'Α', B: 'Β', G: 'Γ', D: 'Δ', E: 'Ε', Z: 'Ζ', H: 'Η', U: 'Θ', I: 'Ι', K: 'Κ', L: 'Λ', M: 'Μ',
    N: 'Ν', J: 'Ξ', O: 'Ο', P: 'Π', R: 'Ρ', S: 'Σ', T: 'Τ', Y: 'Υ', F: 'Φ', X: 'Χ', C: 'Ψ', V: 'Ω'
  };

  var setupForm = document.getElementById('hm-setup');
  var secretInput = document.getElementById('hm-secret');
  var peekBtn = document.getElementById('hm-peek');
  var errorEl = document.getElementById('hm-error');
  var gameEl = document.getElementById('hm-game');
  var wordEl = document.getElementById('hm-word');
  var messageEl = document.getElementById('hm-message');
  var keyboardEl = document.getElementById('hm-keyboard');
  var wrongEl = document.getElementById('hm-wrong');
  var winsEl = document.getElementById('hm-wins');
  var lossesEl = document.getElementById('hm-losses');
  var newBtn = document.getElementById('hm-new');
  var parts = document.querySelectorAll('#hm-figure .part');
  if (!setupForm || !gameEl) return;

  var phase = 'setup';   // setup, play, won, lost
  var secret = '';
  var guessed = {};
  var wrong = 0;
  var wins = 0, losses = 0;
  var keyButtons = {};

  /* ----- Βοηθητικά ----- */
  // Κεφαλαία, χωρίς τόνους και διαλυτικά, το τελικό ς γίνεται Σ
  function normalize(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  }

  /* ----- Πληκτρολόγιο οθόνης ----- */
  function buildKeyboard() {
    keyboardEl.innerHTML = '';
    ALPHABET.forEach(function (letter) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hm-key';
      b.textContent = letter;
      b.setAttribute('aria-label', 'Γράμμα ' + letter);
      b.addEventListener('click', function () { guess(letter); });
      keyboardEl.appendChild(b);
      keyButtons[letter] = b;
    });
  }

  function resetKeyboard() {
    ALPHABET.forEach(function (l) {
      keyButtons[l].className = 'hm-key';
      keyButtons[l].disabled = false;
    });
  }

  function lockKeyboard() {
    ALPHABET.forEach(function (l) {
      keyButtons[l].disabled = true;
      if (!guessed[l]) keyButtons[l].classList.add('off');
    });
  }

  /* ----- Εμφάνιση ----- */
  function renderWord(revealAll) {
    wordEl.innerHTML = '';
    secret.split('').forEach(function (ch) {
      var s = document.createElement('span');
      if (ch === ' ') {
        s.className = 'hm-slot space';
      } else if (guessed[ch]) {
        s.className = 'hm-slot';
        s.textContent = ch;
      } else if (revealAll) {
        s.className = 'hm-slot miss';
        s.textContent = ch;
      } else {
        s.className = 'hm-slot';
        s.innerHTML = '&nbsp;';
      }
      wordEl.appendChild(s);
    });
  }

  function renderFigure() {
    parts.forEach(function (p, i) {
      p.classList.toggle('show', i < wrong);
    });
    wrongEl.textContent = wrong;
  }

  /* ----- Ροή παιχνιδιού ----- */
  function showSetup() {
    phase = 'setup';
    secret = '';
    gameEl.hidden = true;
    setupForm.hidden = false;
    secretInput.value = '';
    secretInput.type = 'password';
    peekBtn.innerHTML = '<i class="fas fa-eye"></i>';
    errorEl.textContent = '';
    secretInput.focus();
  }

  function startGame(word) {
    secret = word;
    guessed = {};
    wrong = 0;
    phase = 'play';

    messageEl.textContent = '';
    messageEl.className = 'hm-message';
    resetKeyboard();
    renderWord(false);
    renderFigure();

    setupForm.hidden = true;
    gameEl.hidden = false;
    winsEl.textContent = wins;
    lossesEl.textContent = losses;
  }

  function isWon() {
    return secret.split('').every(function (ch) { return ch === ' ' || guessed[ch]; });
  }

  function guess(letter) {
    if (phase !== 'play' || guessed[letter]) return;
    guessed[letter] = true;

    if (secret.indexOf(letter) !== -1) {
      keyButtons[letter].classList.add('correct');
      keyButtons[letter].disabled = true;
      renderWord(false);
      if (isWon()) {
        phase = 'won';
        wins++;
        winsEl.textContent = wins;
        messageEl.textContent = 'Μπράβο! Βρήκατε τη λέξη.';
        lockKeyboard();
      }
    } else {
      keyButtons[letter].classList.add('wrong');
      keyButtons[letter].disabled = true;
      wrong++;
      renderFigure();
      if (wrong >= MAX_WRONG) {
        phase = 'lost';
        losses++;
        lossesEl.textContent = losses;
        renderWord(true);
        messageEl.textContent = 'Χάσατε! Η λέξη ήταν: ' + secret;
        messageEl.className = 'hm-message lose';
        lockKeyboard();
      }
    }
  }

  /* ----- Συμβάντα ----- */
  setupForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var word = normalize(secretInput.value);

    if (!word) {
      errorEl.textContent = 'Γράψε μια λέξη ή φράση.';
      return;
    }
    if (!/^[Α-Ω]+( [Α-Ω]+)*$/.test(word)) {
      errorEl.textContent = 'Χρησιμοποίησε μόνο ελληνικά γράμματα (και κενά ανάμεσα σε λέξεις).';
      return;
    }
    if (word.replace(/ /g, '').length < 2) {
      errorEl.textContent = 'Η λέξη πρέπει να έχει τουλάχιστον 2 γράμματα.';
      return;
    }

    secretInput.value = '';
    secretInput.type = 'password';
    errorEl.textContent = '';
    startGame(word);
  });

  peekBtn.addEventListener('click', function () {
    var show = secretInput.type === 'password';
    secretInput.type = show ? 'text' : 'password';
    peekBtn.innerHTML = show ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
    secretInput.focus();
  });

  newBtn.addEventListener('click', showSetup);

  document.addEventListener('keydown', function (e) {
    if (phase !== 'play') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
    if (!e.key || e.key.length !== 1) return;

    var n = normalize(e.key);
    var letter = LATIN_MAP[n] || n;
    if (ALPHABET.indexOf(letter) !== -1) {
      e.preventDefault();
      guess(letter);
    }
  });

  buildKeyboard();
  secretInput.focus();
})();
