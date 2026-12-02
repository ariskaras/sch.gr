/* ----- Dropdown κατηγοριών με tap (συσκευές αφής) ----- */
(function () {
  if (!window.matchMedia('(hover: none)').matches) return;
  var cats = document.querySelectorAll('.cat.dropdown');

  cats.forEach(function (cat) {
    cat.querySelector('.cat-title').addEventListener('click', function () {
      var wasOpen = cat.classList.contains('open');
      cats.forEach(function (c) { c.classList.remove('open'); });
      if (!wasOpen) cat.classList.add('open');
    });
  });
})();

/* ----- Modal PDF (μόνο σε σελίδες που το έχουν) ----- */
(function () {
  var modal = document.getElementById('pdf-modal');
  var openBtn = document.getElementById('open-pdf-btn');
  var iframe = document.getElementById('pdf-iframe');
  if (!modal || !openBtn || !iframe) return;

  var pdfUrl = 'pdfs/spilaio-platona.pdf';

  openBtn.addEventListener('click', function () {
    // Σε κινητά/αφής το PDF μέσα σε iframe δεν εμφανίζεται σωστά: ανοίγει σε νέα καρτέλα
    if (window.matchMedia('(max-width: 768px), (hover: none)').matches) {
      window.open(pdfUrl, '_blank');
      return;
    }
    iframe.src = pdfUrl;
    modal.style.display = 'flex';
  });

  modal.addEventListener('click', function (event) {
    if (event.target === modal) {
      modal.style.display = 'none';
      iframe.src = '';
    }
  });
})();

/* ----- Carousel ρητών (μόνο σε σελίδες που το έχουν) ----- */
(function () {
  var carousel = document.querySelector('.quote-carousel');
  if (!carousel) return;

  var track = carousel.querySelector('.quote-track');
  var dotsBox = carousel.querySelector('.quote-dots');
  var DELAY = 7000;
  var current = 0;
  var timer = null;

  // Τυχαία σειρά
  var items = Array.prototype.slice.call(track.children);
  for (var k = items.length - 1; k > 0; k--) {
    var r = Math.floor(Math.random() * (k + 1));
    var tmp = items[k];
    items[k] = items[r];
    items[r] = tmp;
  }
  items.forEach(function (el) { track.appendChild(el); });

  var slides = carousel.querySelectorAll('.quote-slide');

  function show(i) {
    slides[current].classList.remove('active');
    dots[current].classList.remove('active');
    current = i;
    slides[current].classList.add('active');
    dots[current].classList.add('active');
  }

  function start() { timer = setInterval(function () { show((current + 1) % slides.length); }, DELAY); }
  function stop() { clearInterval(timer); }

  slides.forEach(function (_, i) {
    var dot = document.createElement('button');
    dot.setAttribute('aria-label', 'Ρητό ' + (i + 1));
    dot.addEventListener('click', function () {
      show(i);
      stop();
      start();
    });
    dotsBox.appendChild(dot);
  });

  var dots = dotsBox.querySelectorAll('button');

  carousel.addEventListener('mouseenter', stop);
  carousel.addEventListener('mouseleave', function () { stop(); start(); });

  show(0);
  start();
})();

/* ----- Ημερολόγιο και ώρα ----- */
(function () {
  var titleEl = document.getElementById('cal-title');
  var daysEl = document.getElementById('cal-days');
  var timeEl = document.getElementById('cal-time');
  if (!titleEl || !daysEl || !timeEl) return;

  var months = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος',
                'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
  var today = new Date();
  var viewYear = today.getFullYear();
  var viewMonth = today.getMonth();

  function render() {
    titleEl.textContent = months[viewMonth] + ' ' + viewYear;
    daysEl.textContent = '';

    var offset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
    var total = new Date(viewYear, viewMonth + 1, 0).getDate();

    for (var i = 0; i < offset; i++) {
      daysEl.appendChild(document.createElement('span'));
    }

    for (var d = 1; d <= total; d++) {
      var cell = document.createElement('span');
      cell.textContent = d;

      if ((offset + d - 1) % 7 >= 5) { cell.className = 'weekend'; }
      if (d === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear()) {
        cell.className = 'today';
      }
      daysEl.appendChild(cell);
    }
  }

  function move(step) {
    viewMonth += step;
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    render();
  }

  function updateTime() {
    var now = new Date();
    timeEl.textContent = '(' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ')';
  }

  document.getElementById('cal-prev').addEventListener('click', function () { move(-1); });
  document.getElementById('cal-next').addEventListener('click', function () { move(1); });
  document.getElementById('cal-today').addEventListener('click', function () {
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    render();
  });

  render();
  updateTime();
  setInterval(updateTime, 60000);
})();
