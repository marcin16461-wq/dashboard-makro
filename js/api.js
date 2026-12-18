/* Źródło danych: publiczne API Eurostatu (JSON-stat 2.0).
   Żądanie wykonuje przeglądarka. API nie wymaga klucza i obsługuje CORS. */
(function (root) {
  'use strict';

  const BAZA = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
  const OKRES = 'sinceTimePeriod=2010&untilTimePeriod=2025';

  const ZAPYTANIA = [
    {
      wskaznik: 'Inflacja', jednostka: '%', zbior: 'prc_hicp_ainr',
      opis: 'HICP, roczna średnia stopa zmian cen, wszystkie towary i usługi',
      parametry: 'geo=PL&unit=RCH_A_AVG&coicop18=TOTAL',
    },
    {
      wskaznik: 'Bezrobocie', jednostka: '%', zbior: 'une_rt_a',
      opis: 'stopa bezrobocia (BAEL/LFS), wiek 15–74 lata, % aktywnych zawodowo',
      parametry: 'geo=PL&age=Y15-74&sex=T&unit=PC_ACT',
    },
  ];

  const adres = z => `${BAZA}${z.zbior}?lang=EN&${z.parametry}&${OKRES}`;

  async function pobierzJson(url, sygnal) {
    const odpowiedz = await fetch(url, { signal: sygnal });
    if (!odpowiedz.ok) throw new Error(`Serwer zwrócił błąd HTTP ${odpowiedz.status}.`);
    try {
      return await odpowiedz.json();
    } catch {
      throw new Error('Odpowiedź serwera nie jest poprawnym plikiem JSON.');
    }
  }

  async function pobierz({ limitMs = 10000 } = {}) {
    const kontroler = new AbortController();
    const zegar = setTimeout(() => kontroler.abort(), limitMs);
    try {
      const odpowiedzi = await Promise.all(ZAPYTANIA.map(z => pobierzJson(adres(z), kontroler.signal)));
      const wiersze = odpowiedzi.flatMap((o, i) => root.Dane.zJsonStat(o, ZAPYTANIA[i].wskaznik, ZAPYTANIA[i].jednostka));
      const zrodla = odpowiedzi.map((o, i) => ({ ...ZAPYTANIA[i], adres: adres(ZAPYTANIA[i]), aktualizacja: o.updated || null }));
      return { wiersze: root.Dane.sortuj(wiersze), zrodla };
    } catch (blad) {
      if (blad.name === 'AbortError') throw new Error(`Serwer nie odpowiedział w ciągu ${limitMs / 1000} s.`);
      if (blad instanceof TypeError) throw new Error('Brak połączenia z serwerem albo żądanie zostało zablokowane.');
      throw blad;
    } finally {
      clearTimeout(zegar);
    }
  }

  root.Api = { pobierz, adres, ZAPYTANIA };
})(window);
