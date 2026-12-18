/* Test całego dashboardu w przeglądarce (opcjonalny).
   Wymaga Node.js 20+, pakietu Playwright (npm i playwright) i przeglądarki Chromium (npx playwright install chromium).
   Uruchom w katalogu projektu: node tests/przegladarka.cjs
   Odpowiedzi Eurostatu są podstawiane z tests/fixtures, więc test działa bez internetu. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const katalog = path.resolve(__dirname, '..');
const strona = pathToFileURL(path.join(katalog, 'index.html')).href;
const fixture = nazwa => fs.readFileSync(path.join(__dirname, 'fixtures', nazwa), 'utf8');
const bledy = [];

(async () => {
  const przegladarka = await chromium.launch({ headless: true });
  try {
    const page = await przegladarka.newPage({ viewport: { width: 1280, height: 900 } });
    page.on('pageerror', e => bledy.push(e.message));

    let tryb = 'ok';
    let zapytania = 0;
    await page.route('https://ec.europa.eu/eurostat/**', async route => {
      zapytania++;
      if (tryb === 'blokada') return route.abort('blockedbyclient');
      if (tryb === 'http500') return route.fulfill({ status: 500, body: 'Server error', headers: { 'access-control-allow-origin': '*' } });
      await new Promise(r => setTimeout(r, 400)); // pozwala zobaczyć stan ładowania
      const plik = route.request().url().includes('prc_hicp_ainr') ? 'prc_hicp_ainr.json' : 'une_rt_a.json';
      return route.fulfill({ status: 200, contentType: 'application/json', body: fixture(plik), headers: { 'access-control-allow-origin': '*' } });
    });

    const tekst = sel => page.locator(sel).first().textContent();
    const wykresy = () => page.evaluate(() => window.Wykresy.stan());
    const zakres = async (od, doRoku) => {
      await page.selectOption('#od', String(od));
      await page.selectOption('#do', String(doRoku));
    };

    // 1. Start: stan ładowania, potem dane z API
    await page.goto(strona);
    await page.locator('.stan.ladowanie').waitFor();
    await page.locator('#wyniki:not([hidden])').waitFor();
    assert.equal(zapytania, 2);
    let w = await wykresy();
    assert.deepEqual(w.map(x => x.nazwa), ['Inflacja', 'Bezrobocie']);
    const inflacja = w.find(x => x.nazwa === 'Inflacja');
    assert.equal(inflacja.etykiety.length, 16);
    assert.equal(inflacja.wartosci[inflacja.etykiety.indexOf('2022')], 13.2);
    assert.match(await tekst('#zrodlo'), /Eurostat/);
    // obliczenie: inflacja 2023 = 10,8 − 13,2 = −2,4 p.p.
    const wiersz2023 = page.locator('#tabela tr[data-data="2023"] td');
    assert.equal(await wiersz2023.nth(2).textContent(), '−2,4');
    assert.equal(await wiersz2023.nth(4).textContent(), '−0,1'); // bezrobocie: 2,8 − 2,9
    console.log('OK · Stan ładowania, dane z API, tabela r/r (inflacja 2023: −2,4 p.p.).');

    // 2. Zmiana zakresu przelicza wykresy, tabelę i karty
    await zakres(2021, 2024);
    w = await wykresy();
    assert.deepEqual(w[0].etykiety, ['2021', '2022', '2023', '2024']);
    assert.equal(await page.locator('#tabela tbody tr').count(), 4);
    assert.match(await page.locator('.liczba').filter({ hasText: 'Inflacja' }).textContent(), /Od 2021 do 2024: −1,5 p\.p\./);
    assert.match(await tekst('#podsumowanie'), /2021–2024/);
    console.log('OK · Zmiana zakresu przelicza wykresy, tabelę i karty.');

    // 3. Pusty zakres
    await zakres(2025, 2010);
    await page.locator('.stan.pusty').waitFor();
    assert.ok(await page.locator('#wyniki').isHidden());
    await zakres(2010, 2025);
    await page.locator('#wyniki:not([hidden])').waitFor();
    console.log('OK · Komunikat pustego zakresu.');

    // 4. Zablokowane żądanie: komunikat błędu i ponowienie
    tryb = 'blokada';
    await page.click('#api');
    await page.locator('.stan.blad').waitFor();
    assert.match(await tekst('#stan'), /Nie udało się pobrać danych z Eurostatu/);
    assert.ok(await page.locator('#wyniki').isHidden());
    tryb = 'http500';
    await page.click('#ponow');
    await page.locator('.stan.blad').filter({ hasText: 'HTTP 500' }).waitFor();
    tryb = 'ok';
    await page.click('#ponow');
    await page.locator('#wyniki:not([hidden])').waitFor();
    console.log('OK · Błąd połączenia, błąd HTTP 500 i udane ponowienie.');

    // 5. Prototyp: próbka z polecenia wczytana z pliku
    await page.setInputFiles('#plik', path.join(katalog, 'dane', 'proba.csv'));
    await page.locator('#zrodlo').filter({ hasText: 'proba.csv' }).waitFor();
    w = await wykresy();
    const seria = nazwa => w.find(x => x.nazwa === nazwa);
    assert.deepEqual(seria('Inflacja').wartosci, [10, 5, 4]);
    assert.deepEqual(seria('Bezrobocie').wartosci, [6, null, 5]); // brak punktu w 2024
    await zakres(2024, 2025);
    w = await wykresy();
    assert.deepEqual(w[0].etykiety, ['2024', '2025']);
    console.log('OK · Próbka: 2025 inflacja 4% i bezrobocie 5%, brak punktu 2024, filtr 2024–2025.');

    // 6. Zmiana wartości w pliku i ponowne wczytanie
    const tymczasowy = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dash-')), 'proba.csv');
    fs.writeFileSync(tymczasowy, fs.readFileSync(path.join(katalog, 'dane', 'proba.csv'), 'utf8').replace('2025,Inflacja,4,%', '2025,Inflacja,7,%'));
    await page.setInputFiles('#plik', tymczasowy);
    await page.waitForFunction(() => window.Wykresy.stan().some(x => x.nazwa === 'Inflacja' && x.wartosci.includes(7)));
    console.log('OK · Po zmianie wartości w pliku wykres się zmienia.');

    // 7. Excel i brakująca kolumna
    await page.setInputFiles('#plik', path.join(katalog, 'dane', 'inflacja-bezrobocie-pl.xlsx'));
    await page.locator('#stan').filter({ hasText: '32 obserwacji' }).waitFor();
    const zlyPlik = path.join(path.dirname(tymczasowy), 'bez-jednostki.csv');
    fs.writeFileSync(zlyPlik, 'data,wskaznik,wartosc\n2023,Inflacja,10\n');
    await page.setInputFiles('#plik', zlyPlik);
    await page.locator('.stan.blad').filter({ hasText: 'Brakuje wymaganej kolumny: jednostka' }).waitFor();
    console.log('OK · Plik XLSX oraz komunikat o brakującej kolumnie.');

    assert.deepEqual(bledy, []);
    console.log('OK · Brak błędów JavaScript.');
  } finally {
    await przegladarka.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
