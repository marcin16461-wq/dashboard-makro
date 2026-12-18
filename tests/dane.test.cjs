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


