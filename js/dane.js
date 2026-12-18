/* Model danych dashboardu.
   Plik CSV/Excel i API sprowadzamy do tych samych wierszy:
   { data, rok, wskaznik, wartosc, jednostka }.
   Ten moduł nie wie nic o wykresach ani o wyglądzie strony. */
(function (root) {
  'use strict';

  const WYMAGANE = ['data', 'wskaznik', 'wartosc', 'jednostka'];

  class BladDanych extends Error {}

  // „Wskaźnik ” -> „wskaznik”, „WARTOŚĆ” -> „wartosc”
  function normalizujNaglowek(tekst) {
    return String(tekst ?? '').trim().toLowerCase()
      .replace(/ł/g, 'l')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function tekst(wartosc) {
    if (wartosc instanceof Date) {
      const m = String(wartosc.getMonth() + 1).padStart(2, '0');
      const d = String(wartosc.getDate()).padStart(2, '0');
      return `${wartosc.getFullYear()}-${m}-${d}`;
    }
    return String(wartosc ?? '').trim();
  }

  // Pusta komórka -> null (brak danych). Tekst, który nie jest liczbą -> NaN.
  function liczba(wartosc) {
    if (wartosc === null || wartosc === undefined) return null;
    if (typeof wartosc === 'number') return Number.isFinite(wartosc) ? wartosc : NaN;
    const t = String(wartosc).trim().replace(/\u2212/g, '-').replace(/\s/g, '').replace(',', '.');
    if (t === '') return null;
    return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? Number(t) : NaN;
  }

  function wykryjSeparator(linia) {
    const sredniki = (linia.match(/;/g) || []).length;
    const przecinki = (linia.match(/,/g) || []).length;
    return sredniki > przecinki ? ';' : ',';
  }

  // Prosty parser CSV. Obsługuje przecinek lub średnik oraz pola w cudzysłowie, np. "3,7".
  function parsujCsv(zawartosc) {
    const csv = String(zawartosc).replace(/^\uFEFF/, '');
    const separator = wykryjSeparator(csv.split(/\r?\n/, 1)[0]);
    const tabela = [];
    let pole = '', wiersz = [], wCudzyslowie = false;
    for (let i = 0; i < csv.length; i++) {
      const znak = csv[i];
      if (wCudzyslowie) {
        if (znak === '"' && csv[i + 1] === '"') { pole += '"'; i++; }
        else if (znak === '"') wCudzyslowie = false;
        else pole += znak;
      } else if (znak === '"') {
        wCudzyslowie = true;
      } else if (znak === separator) {
        wiersz.push(pole); pole = '';
      } else if (znak === '\n' || znak === '\r') {
        if (znak === '\r' && csv[i + 1] === '\n') i++;
        wiersz.push(pole); tabela.push(wiersz); wiersz = []; pole = '';
      } else {
        pole += znak;
      }
    }
    if (pole !== '' || wiersz.length) { wiersz.push(pole); tabela.push(wiersz); }

    const niepuste = tabela.filter(w => w.some(p => p.trim() !== ''));
    const [naglowki = [], ...reszta] = niepuste;
    const rekordy = reszta.map(w => Object.fromEntries(naglowki.map((n, k) => [n, w[k] ?? ''])));
    return { naglowki, rekordy, separator };
  }

  // Sortowanie po dacie. Sortowanie jest stabilne, więc wskaźniki zachowują kolejność z pliku lub API.
  function sortuj(wiersze) {
    return [...wiersze].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  }

  // Sprawdza nagłówki i zamienia rekordy z pliku na wiersze modelu.
  function zRekordow(rekordy, naglowki) {
    const kolumna = {};
    for (const n of naglowki) kolumna[normalizujNaglowek(n)] = n;
    const brakujace = WYMAGANE.filter(k => !(k in kolumna));
    if (brakujace.length) {
      throw new BladDanych(
        (brakujace.length === 1 ? 'Brakuje wymaganej kolumny: ' : 'Brakuje wymaganych kolumn: ') +
        brakujace.join(', ') + '. Plik musi mieć nagłówki: ' + WYMAGANE.join(', ') + '.');
    }

    const wiersze = [], ostrzezenia = [], widziane = new Set();
    rekordy.forEach((rekord, i) => {
      const nr = i + 2; // wiersz 1 to nagłówki
      const data = tekst(rekord[kolumna.data]);
      const wskaznik = tekst(rekord[kolumna.wskaznik]);
      const surowa = rekord[kolumna.wartosc];
      if (!data && !wskaznik && tekst(surowa) === '') return; // pusty wiersz
      if (!/^\d{4}/.test(data)) {
        ostrzezenia.push(`Wiersz ${nr}: pominięto, bo nie rozpoznano daty „${data}”.`);
        return;
      }
      if (!wskaznik) {
        ostrzezenia.push(`Wiersz ${nr}: pominięto, bo brakuje nazwy wskaźnika.`);
        return;
      }
      const klucz = data + '|' + wskaznik;
      if (widziane.has(klucz)) {
        ostrzezenia.push(`Wiersz ${nr}: pominięto powtórzoną obserwację ${wskaznik} dla ${data}.`);
        return;
      }
      widziane.add(klucz);
      let wartosc = liczba(surowa);
      if (Number.isNaN(wartosc)) {
        ostrzezenia.push(`Wiersz ${nr}: „${tekst(surowa)}” nie jest liczbą, więc traktuję to jako brak danych.`);
        wartosc = null;
      }
      wiersze.push({ data, rok: Number(data.slice(0, 4)), wskaznik, wartosc, jednostka: tekst(rekord[kolumna.jednostka]) });
    });

    if (!wiersze.length) throw new BladDanych('Plik nie zawiera żadnych wierszy z danymi.');
    return { wiersze: sortuj(wiersze), ostrzezenia };
  }

  function lata(wiersze) {
    return [...new Set(wiersze.map(w => w.rok))].sort((a, b) => a - b);
  }

  function wZakresie(wiersze, od, doRoku) {
    return wiersze.filter(w => w.rok >= od && w.rok <= doRoku);
  }

  // Dane dla wykresów: wspólna oś dat i jedna seria na wskaźnik.
  // Brak obserwacji zostaje wartością null, więc wykres pokazuje przerwę zamiast zera.
  function doWykresu(wiersze) {
    const etykiety = [...new Set(wiersze.map(w => w.data))].sort();
    const nazwy = [...new Set(wiersze.map(w => w.wskaznik))];
    const wskazniki = nazwy.map(nazwa => {
      const punkty = new Map(wiersze.filter(w => w.wskaznik === nazwa).map(w => [w.data, w.wartosc]));
      const jednostka = wiersze.find(w => w.wskaznik === nazwa).jednostka;
      return { nazwa, jednostka, wartosci: etykiety.map(d => punkty.has(d) ? punkty.get(d) : null) };
    });
    return { etykiety, wskazniki };
  }

  // Wartość wskaźnika dla danej daty albo null, gdy nie ma takiej obserwacji.
  function wartoscDla(wiersze, wskaznik, data) {
    const w = wiersze.find(x => x.wskaznik === wskaznik && x.data === data);
    return w ? w.wartosc : null;
  }

  function zaokraglij(x, miejsca = 1) {
    const m = 10 ** miejsca;
    return Math.round(x * m) / m;
  }

  // Stopy procentowe porównujemy w punktach procentowych, a pozostałe wielkości (np. indeksy)
  // jako względną zmianę w procentach.
  function czyStopa(jednostka) {
    return String(jednostka).includes('%');
  }

  function zmiana(biezaca, poprzednia, jednostka) {
    if (biezaca == null || poprzednia == null) return null;
    if (czyStopa(jednostka)) return { wartosc: zaokraglij(biezaca - poprzednia), jednostka: 'p.p.' };
    if (poprzednia === 0) return null;
    return { wartosc: zaokraglij((biezaca / poprzednia - 1) * 100), jednostka: '%' };
  }

  // Ten sam okres rok wcześniej: 2023 -> 2022, 2023-05 -> 2022-05.
  function tenSamOkresRokWczesniej(data) {
    return String(Number(data.slice(0, 4)) - 1).padStart(4, '0') + data.slice(4);
  }

  // Zmiana rok do roku. Szuka obserwacji z tego samego okresu poprzedniego roku.
  // Gdy jednej z nich brakuje, zwraca null zamiast porównywać z innym okresem.
  function zmianaRokDoRoku(wiersze, wskaznik, data) {
    const biezaca = wartoscDla(wiersze, wskaznik, data);
    const poprzednia = wartoscDla(wiersze, wskaznik, tenSamOkresRokWczesniej(data));
    const jednostka = (wiersze.find(x => x.wskaznik === wskaznik) || {}).jednostka || '';
    return zmiana(biezaca, poprzednia, jednostka);
  }

  // Zmiana między pierwszą i ostatnią dostępną obserwacją w wybranym zakresie.
  function zmianaWOkresie(wiersze, wskaznik) {
    const punkty = wiersze.filter(w => w.wskaznik === wskaznik && w.wartosc != null);
    if (punkty.length < 2) return null;
    const pierwszy = punkty[0], ostatni = punkty[punkty.length - 1];
    const wynik = zmiana(ostatni.wartosc, pierwszy.wartosc, ostatni.jednostka);
    return wynik && { ...wynik, od: pierwszy, do: ostatni };
  }

  // Zamienia odpowiedź Eurostatu (JSON-stat 2.0) na wiersze z polami prototypu.
  // Zapytanie wybiera jedną serię, więc wszystkie wymiary oprócz czasu mają rozmiar 1.
  function zJsonStat(odpowiedz, wskaznik, jednostka) {
    if (!odpowiedz || odpowiedz.class !== 'dataset' || !Array.isArray(odpowiedz.id) || !Array.isArray(odpowiedz.size)) {
      throw new BladDanych('Odpowiedź API ma nieoczekiwany format.');
    }
    const pozycjaCzasu = odpowiedz.id.indexOf('time');
    let indeks = odpowiedz.dimension?.time?.category?.index;
    if (pozycjaCzasu < 0 || !indeks) throw new BladDanych('Odpowiedź API nie zawiera wymiaru czasu.');
    if (Array.isArray(indeks)) indeks = Object.fromEntries(indeks.map((okres, i) => [okres, i]));
    if (odpowiedz.size.some((n, i) => i !== pozycjaCzasu && n !== 1)) {
      throw new BladDanych('Odpowiedź API zawiera więcej niż jedną serię danych.');
    }
    const wartosci = odpowiedz.value || {};
    const wiersze = Object.entries(indeks).map(([data, i]) => {
      const v = wartosci[i];
      return { data, rok: Number(data.slice(0, 4)), wskaznik, wartosc: typeof v === 'number' ? v : null, jednostka };
    });
    return sortuj(wiersze);
  }

  const fmt = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  function formatuj(x, znak = false) {
    if (x == null) return '—';
    const t = fmt.format(Math.abs(x));
    if (x < 0) return '−' + t;
    return (znak && x > 0 ? '+' : '') + t;
  }

  const Dane = {
    WYMAGANE, BladDanych, normalizujNaglowek, liczba, parsujCsv, zRekordow, sortuj,
    lata, wZakresie, doWykresu, wartoscDla, formatuj,
    zaokraglij, czyStopa, zmiana, tenSamOkresRokWczesniej, zmianaRokDoRoku, zmianaWOkresie,
    zJsonStat,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Dane;
  if (root) root.Dane = Dane;
})(typeof window !== 'undefined' ? window : null);
