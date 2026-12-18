// Testy modułu danych. Uruchom w katalogu projektu: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Dane = require('../js/dane.js');

const plik = nazwa => fs.readFileSync(path.join(__dirname, '..', 'dane', nazwa), 'utf8');
const wczytaj = tekst => {
  const { naglowki, rekordy } = Dane.parsujCsv(tekst);
  return Dane.zRekordow(rekordy, naglowki);
};

test('próbka z polecenia: pusta wartość zostaje brakiem danych', () => {
  const { wiersze, ostrzezenia } = wczytaj(plik('proba.csv'));
  assert.equal(wiersze.length, 6);
  assert.deepEqual(ostrzezenia, []);
  const bezrobocie2024 = wiersze.find(w => w.data === '2024' && w.wskaznik === 'Bezrobocie');
  assert.equal(bezrobocie2024.wartosc, null);
  const wykres = Dane.doWykresu(wiersze);
  assert.deepEqual(wykres.etykiety, ['2023', '2024', '2025']);
  assert.deepEqual(wykres.wskazniki.find(w => w.nazwa === 'Inflacja').wartosci, [10, 5, 4]);
  assert.deepEqual(wykres.wskazniki.find(w => w.nazwa === 'Bezrobocie').wartosci, [6, null, 5]);
});

test('filtr lat 2024–2025 usuwa rok 2023', () => {
  const { wiersze } = wczytaj(plik('proba.csv'));
  const wybrane = Dane.wZakresie(wiersze, 2024, 2025);
  assert.deepEqual(Dane.doWykresu(wybrane).etykiety, ['2024', '2025']);
  assert.deepEqual(Dane.wZakresie(wiersze, 2025, 2023), []);
});

test('średnik, przecinek dziesiętny, polskie nagłówki i sortowanie po dacie', () => {
  const csv = '\uFEFFWskaźnik;Data;Wartość;Jednostka\r\nInflacja;2025;"3,3";%\r\nInflacja;2023;10,8;%\r\nInflacja;2024;−0,5;%\r\n';
  const { wiersze } = wczytaj(csv);
  assert.deepEqual(wiersze.map(w => [w.data, w.wartosc]), [['2023', 10.8], ['2024', -0.5], ['2025', 3.3]]);
});

test('brak wymaganej kolumny daje zrozumiały komunikat', () => {
  assert.throws(() => wczytaj('data,wskaznik,wartosc\n2023,Inflacja,10\n'),
    { name: 'Error', message: /Brakuje wymaganej kolumny: jednostka/ });
  assert.throws(() => wczytaj('rok,wartosc\n2023,10\n'), /Brakuje wymaganych kolumn: data, wskaznik, jednostka/);
});

test('tekst zamiast liczby i błędna data dają ostrzeżenia, a nie zatrzymują importu', () => {
  const { wiersze, ostrzezenia } = wczytaj('data,wskaznik,wartosc,jednostka\n2023,Inflacja,abc,%\nx,Inflacja,1,%\n2024,Inflacja,2,%\n2024,Inflacja,3,%\n');
  assert.deepEqual(wiersze.map(w => w.wartosc), [null, 2]);
  assert.equal(ostrzezenia.length, 3);
});

test('pełne dane Eurostatu z CSV: 2 wskaźniki × 16 lat', () => {
  const { wiersze } = wczytaj(plik('inflacja-bezrobocie-pl.csv'));
  assert.equal(wiersze.length, 32);
  assert.deepEqual(Dane.lata(wiersze), Array.from({ length: 16 }, (_, i) => 2010 + i));
  assert.equal(Dane.wartoscDla(wiersze, 'Inflacja', '2022'), 13.2);
});

test('zmiana r/r stopy w punktach procentowych (przykład z polecenia i ręczne sprawdzenie)', () => {
  assert.deepEqual(Dane.zmiana(6, 5, '%'), { wartosc: 1, jednostka: 'p.p.' });
  const { wiersze } = wczytaj(plik('inflacja-bezrobocie-pl.csv'));
  // Inflacja 2023: 10,8 − 13,2 = −2,4 p.p.
  assert.deepEqual(Dane.zmianaRokDoRoku(wiersze, 'Inflacja', '2023'), { wartosc: -2.4, jednostka: 'p.p.' });
  // Bezrobocie 2025: 3,1 − 2,9 = +0,2 p.p.
  assert.deepEqual(Dane.zmianaRokDoRoku(wiersze, 'Bezrobocie', '2025'), { wartosc: 0.2, jednostka: 'p.p.' });
  // 2010 nie ma roku poprzedniego w danych
  assert.equal(Dane.zmianaRokDoRoku(wiersze, 'Inflacja', '2010'), null);
});

test('indeks: względna zmiana w procentach (100 -> 105 = 5%)', () => {
  assert.deepEqual(Dane.zmiana(105, 100, 'indeks'), { wartosc: 5, jednostka: '%' });
  assert.equal(Dane.zmiana(5, 0, 'indeks'), null);
});

test('r/r porównuje ten sam okres poprzedniego roku i nie przeskakuje braków', () => {
  assert.equal(Dane.tenSamOkresRokWczesniej('2024-05'), '2023-05');
  const { wiersze } = wczytaj('data,wskaznik,wartosc,jednostka\n2023-05,X,4,%\n2023-06,X,9,%\n2024-05,X,5,%\n');
  assert.deepEqual(Dane.zmianaRokDoRoku(wiersze, 'X', '2024-05'), { wartosc: 1, jednostka: 'p.p.' });
  const proba = wczytaj(plik('proba.csv')).wiersze;
  assert.equal(Dane.zmianaRokDoRoku(proba, 'Bezrobocie', '2025'), null); // 2024 = brak danych
  assert.equal(Dane.zmianaRokDoRoku(proba, 'Bezrobocie', '2024'), null);
});

test('zmiana w okresie między pierwszą i ostatnią obserwacją zakresu', () => {
  const { wiersze } = wczytaj(plik('inflacja-bezrobocie-pl.csv'));
  const z = Dane.zmianaWOkresie(Dane.wZakresie(wiersze, 2021, 2024), 'Inflacja');
  assert.equal(z.wartosc, -1.5); // 3,7 − 5,2
  assert.equal(z.od.data, '2021');
  assert.equal(z.do.data, '2024');
});

test('formatowanie liczb po polsku', () => {
  assert.equal(Dane.formatuj(-2.4, true), '−2,4');
  assert.equal(Dane.formatuj(0.2, true), '+0,2');
  assert.equal(Dane.formatuj(13.2), '13,2');
  assert.equal(Dane.formatuj(null), '—');
});

const fixture = nazwa => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', nazwa), 'utf8'));

test('JSON-stat z Eurostatu zamienia się na pola prototypu', () => {
  const wiersze = Dane.zJsonStat(fixture('prc_hicp_ainr.json'), 'Inflacja', '%');
  assert.equal(wiersze.length, 16);
  assert.deepEqual(wiersze[12], { data: '2022', rok: 2022, wskaznik: 'Inflacja', wartosc: 13.2, jednostka: '%' });
  // te same wartości co w arkuszu
  const arkusz = wczytaj(plik('inflacja-bezrobocie-pl.csv')).wiersze;
  for (const [nazwa, fx] of [['Inflacja', 'prc_hicp_ainr.json'], ['Bezrobocie', 'une_rt_a.json']]) {
    const api = Dane.zJsonStat(fixture(fx), nazwa, '%');
    for (const w of api) assert.equal(w.wartosc, Dane.wartoscDla(arkusz, nazwa, w.data), `${nazwa} ${w.data}`);
  }
});

test('brakująca obserwacja w JSON-stat staje się null, indeks może być tablicą', () => {
  const odp = { class: 'dataset', id: ['geo', 'time'], size: [1, 3],
    dimension: { time: { category: { index: ['2023', '2024', '2025'] } } }, value: { 0: 1.5, 2: 2 } };
  assert.deepEqual(Dane.zJsonStat(odp, 'X', '%').map(w => w.wartosc), [1.5, null, 2]);
});

test('nieczytelna odpowiedź API daje błąd danych', () => {
  assert.throws(() => Dane.zJsonStat({ error: 'x' }, 'X', '%'), Dane.BladDanych);
  assert.throws(() => Dane.zJsonStat({ class: 'dataset', id: ['geo', 'time'], size: [2, 3],
    dimension: { time: { category: { index: { 2023: 0 } } } }, value: {} }, 'X', '%'), /więcej niż jedną serię/);
});
