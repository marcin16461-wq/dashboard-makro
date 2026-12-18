/* Wykresy: jeden wykres liniowy na każdy wskaźnik.
   Moduł dostaje gotowe serie i nie wie, czy pochodzą z pliku, czy z API. */
(function (root) {
  'use strict';

  const KOLORY = ['#1d4ed8', '#c2410c', '#047857', '#7c3aed'];
  let aktywne = [];

  function wyczysc(kontener) {
    aktywne.forEach(w => w.destroy());
    aktywne = [];
    if (kontener) kontener.replaceChildren();
  }

  function narysuj(kontener, { etykiety, wskazniki }) {
    wyczysc(kontener);
    const osX = etykiety.every(d => /^\d{4}$/.test(d)) ? 'Rok' : 'Okres';

    wskazniki.forEach((w, i) => {
      const kolor = KOLORY[i % KOLORY.length];
      const karta = document.createElement('figure');
      karta.className = 'wykres';
      karta.dataset.wskaznik = w.nazwa;
      const tytul = document.createElement('figcaption');
      tytul.textContent = `${w.nazwa} (${w.jednostka})`;
      const ramka = document.createElement('div');
      ramka.className = 'plotno';
      const plotno = document.createElement('canvas');
      plotno.setAttribute('role', 'img');
      plotno.setAttribute('aria-label', `Wykres liniowy: ${w.nazwa}, ${etykiety[0]}–${etykiety[etykiety.length - 1]}`);
      ramka.append(plotno);
      karta.append(tytul, ramka);
      kontener.append(karta);

      aktywne.push(new root.Chart(plotno, {
        type: 'line',
        data: {
          labels: etykiety,
          datasets: [{
            label: w.nazwa,
            data: w.wartosci,
            borderColor: kolor,
            backgroundColor: kolor,
            borderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
            spanGaps: false, // brak danych = przerwa w linii
            tension: 0,
          }],
        },
        options: {
          locale: 'pl-PL',
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: c => c.raw == null ? 'brak danych' : `${w.nazwa}: ${root.Dane.formatuj(c.raw)} ${w.jednostka}`,
              },
            },
          },
          scales: {
            x: { title: { display: true, text: osX } },
            y: { title: { display: true, text: `${w.nazwa} [${w.jednostka}]` } },
          },
        },
      }));
    });
  }

  // Używane w testach: pozwala sprawdzić, jakie punkty są na wykresach.
  function stan() {
    return aktywne.map(w => ({
      nazwa: w.data.datasets[0].label,
      etykiety: [...w.data.labels],
      wartosci: [...w.data.datasets[0].data],
    }));
  }

  root.Wykresy = { narysuj, wyczysc, stan };
})(window);
