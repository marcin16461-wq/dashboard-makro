# Inflacja i bezrobocie w Polsce 2010–2025: dashboard makroekonomiczny

**Pytanie:** Jak zmieniały się inflacja i bezrobocie w Polsce w latach 2010–2025?

- **Dashboard:** https://marcin16461-wq.github.io/dashboard-makro/
- **Test dostępu do API:** https://marcin16461-wq.github.io/dashboard-makro/api-test.html
- **Repozytorium:** https://github.com/marcin16461-wq/dashboard-makro

Dashboard pobiera roczne dane Eurostatu bezpośrednio w przeglądarce. Pokazuje dwa wykresy liniowe, wspólny filtr lat,
karty z najważniejszymi liczbami i tabelę zmian rok do roku w punktach procentowych. Ma też krótką interpretację wyników.
Zamiast API można wczytać własny plik CSV, XLS lub XLSX.

## Uruchomienie

**Online:** otwórz link do dashboardu. Nie trzeba niczego instalować ani się logować.

**Lokalnie:** rozpakuj repozytorium i otwórz `index.html` w Chrome, Edge lub Firefoksie. Do pobrania danych z API
potrzebny jest internet. Bez internetu wybierz plik z folderu `dane/`.

Opcjonalnie możesz uruchomić lokalny serwer: `python3 -m http.server 8000` w katalogu projektu, a potem
otwórz http://localhost:8000.

## Dane i źródła

| Wskaźnik | Zbiór Eurostatu | Definicja | Jednostka | Częstotliwość |
|---|---|---|---|---|
| Inflacja | `prc_hicp_ainr` | HICP (ECOICOP ver. 2), roczna średnia stopa zmian, wszystkie towary i usługi (`unit=RCH_A_AVG`, `coicop18=TOTAL`) | % | roczna |
| Bezrobocie | `une_rt_a` | stopa bezrobocia BAEL/LFS, wiek 15–74 lata, % aktywnych zawodowo (`age=Y15-74`, `sex=T`, `unit=PC_ACT`) | % | roczna |

- **API:** Eurostat Statistics API, format JSON-stat 2.0. API jest publiczne, nie wymaga klucza i obsługuje CORS.
  Przykładowe żądanie:
  `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_ainr?lang=EN&geo=PL&unit=RCH_A_AVG&coicop18=TOTAL&sinceTimePeriod=2010&untilTimePeriod=2025`
- **Arkusz z prototypu:** `dane/inflacja-bezrobocie-pl.csv` i `.xlsx`. Zawiera te same zbiory Eurostatu, pobrane 18.12.2026.
  Ostatnie aktualizacje zbiorów to 17.09.2026 dla HICP i 10.12.2026 dla bezrobocia.
- **Próbka testowa:** `dane/proba.csv`, dane fikcyjne z treści zadania.
- **Porównanie arkusza z API:** wspólna obserwacja to inflacja w 2022 r. W arkuszu i w API wynosi 13,2%. Wszystkie
  wartości są zgodne, co sprawdza test `tests/dane.test.cjs`.
- **Uwaga o definicjach:** HICP różni się od CPI publikowanego przez GUS (inne wagi koszyka).
  Stopa bezrobocia BAEL różni się od stopy bezrobocia rejestrowanego. W latach 2010 i 2019 Eurostat oznacza przerwę w szeregu bezrobocia (flaga `b`).
- **Licencja danych:** © Unia Europejska, Eurostat. Ponowne wykorzystanie jest dozwolone z podaniem źródła.

## Etapy projektu

1. **Prototyp na danych z pliku:** wczytywanie CSV/XLS/XLSX w przeglądarce, wykres dla każdego wskaźnika, wspólny filtr lat,
   komunikat o brakującej kolumnie. Import (`js/import.js`) jest oddzielony od wykresów (`js/wykresy.js`).
2. **API i Postman:** kolekcja `postman/dashboard-makro.postman_collection.json` z opisami parametrów i pól odpowiedzi oraz testami.
   Strona `api-test.html` sprawdza dostęp do API z GitHub Pages.
3. **Podmiana źródła i obliczenia:** `js/api.js` pobiera dane z Eurostatu. `Dane.zJsonStat` zamienia odpowiedź na pola prototypu
   (`data`, `wskaznik`, `wartosc`, `jednostka`). Doszły stany ładowania, pustego zakresu i błędu z przyciskiem ponowienia,
   zmiana rok do roku, karty, tabela i interpretacja.

## Obliczenia

Obie serie są stopami w %, więc zmianę rok do roku liczymy w **punktach procentowych**:

```
Δ r/r (t) = x(t) − x(t−1)      [p.p.]
```

Porównujemy zawsze ten sam okres poprzedniego roku. Jeśli jednej z obserwacji brakuje, wynik to „—”.
Dla wielkości, które nie są stopami (np. indeks), aplikacja liczy względną zmianę: `(x(t) / x(t−1) − 1) · 100%`.

**Ręczne sprawdzenie:** inflacja w 2023 r. wyniosła 10,8%, a w 2022 r. 13,2%. Zmiana wynosi 10,8 − 13,2 = **−2,4 p.p.**
Tę samą wartość pokazuje tabela w wierszu 2023. Drugi przykład: od 2021 do 2024 r. inflacja zmieniła się
z 5,2% na 3,7%, czyli o −1,5 p.p. Pokazuje to karta po ustawieniu zakresu 2021–2024.

## Scenariusz demonstracji

1. Otwórz dashboard. Na chwilę pojawi się „Pobieram dane z Eurostatu…”, a potem wykresy, karty i tabela.
2. Ustaw zakres **2021–2024**. Wykresy, tabela i karty przeliczają się. Karta inflacji pokazuje „Od 2021 do 2024: −1,5 p.p.”.
3. Pokaż ręczne obliczenie dla 2023 r. (−2,4 p.p.) i porównaj je z tabelą.
4. Ustaw **Od 2025, Do 2012**. Pojawia się komunikat o pustym zakresie. Przywróć zakres 2010–2025.
5. **Przypadek błędu:** otwórz narzędzia deweloperskie (F12 albo Cmd+Opt+I na Macu) i przejdź do karty **Network**.
   Kliknij „Pobierz z Eurostatu”. Kliknij prawym przyciskiem żądanie `prc_hicp_ainr` i wybierz **Block request domain**.
   Kliknij ponownie „Pobierz z Eurostatu”. Pojawi się komunikat błędu z przyciskiem „Ponów pobieranie”. Zdejmij blokadę
   w panelu **Network request blocking** (odznacz regułę) i kliknij „Ponów pobieranie”. Dane wrócą.
6. **Plik zamiast API:** kliknij „Wybierz plik” i wskaż `dane/proba.csv`. Dla 2025 r. wykresy pokazują inflację 4%
   i bezrobocie 5%, a dla bezrobocia w 2024 r. brakuje punktu. Po ustawieniu zakresu 2024–2025 znika rok 2023.

## Fragment kodu do omówienia

Funkcja `zmianaRokDoRoku` w `js/dane.js` liczy zmianę rok do roku:

```js
function zmianaRokDoRoku(wiersze, wskaznik, data) {
  const biezaca = wartoscDla(wiersze, wskaznik, data);
  const poprzednia = wartoscDla(wiersze, wskaznik, tenSamOkresRokWczesniej(data));
  const jednostka = (wiersze.find(x => x.wskaznik === wskaznik) || {}).jednostka || '';
  return zmiana(biezaca, poprzednia, jednostka);
}
```

`tenSamOkresRokWczesniej` zamienia `2023` na `2022`, a `2023-05` na `2022-05`. Dzięki temu porównujemy zawsze ten sam okres.
Funkcja `zmiana` zwraca `null`, gdy brakuje którejś obserwacji, więc aplikacja nie porówna przypadkiem 2025 z 2023.
Dla stopy w % liczy różnicę w p.p., dla innych jednostek względną zmianę w %. Wynik zaokrągla do 0,1.

**Jak sprawdzono poprawność:**
- ręcznie: 10,8 − 13,2 = −2,4 p.p., ten sam wynik w tabeli;
- testami jednostkowymi: przykład z treści zadania (5% → 6% = 1 p.p., indeks 100 → 105 = 5%), brak danych, dane miesięczne;
- testem w przeglądarce, który odczytuje wartość z tabeli po wczytaniu danych.

## Testy

```sh
node --test tests/dane.test.cjs        # Node.js 20+; import, filtr, obliczenia, zamiana JSON-stat
node tests/przegladarka.cjs            # opcjonalnie: wymaga Playwright i Chromium
```

Test w przeglądarce podstawia zapisane odpowiedzi Eurostatu z `tests/fixtures/`. Sprawdza stan ładowania, przeliczanie
po zmianie zakresu, pusty zakres, zablokowane żądanie, błąd HTTP 500, ponowienie, próbkę z zadania, plik XLSX
i brakującą kolumnę.

**Postman:** zaimportuj `postman/dashboard-makro.postman_collection.json` i uruchom kolekcję (Run collection).
Testy sprawdzają status HTTP, strukturę JSON-stat, typ i zakres wartości oraz obserwację wspólną z arkuszem.

## Pliki

| Plik | Rola |
|---|---|
| `index.html`, `style.css` | Układ strony i wygląd. |
| `js/dane.js` | Model danych: import z CSV/Excela, filtr lat, dane do wykresów, obliczenia, zamiana JSON-stat. |
| `js/import.js` | Odczyt lokalnego pliku CSV, XLS lub XLSX (pierwszy arkusz). |
| `js/api.js` | Żądania do API Eurostatu z limitem czasu 10 s. |
| `js/wykresy.js` | Wykresy liniowe (Chart.js). |
| `js/app.js` | Obsługa strony: źródło danych, filtr, karty, tabela, komunikaty. |
| `api-test.html` | Test dostępu do API z przeglądarki (CORS, bez klucza). |
| `dane/` | Próbka z zadania i arkusz z danymi Eurostatu (CSV i XLSX). |
| `postman/` | Kolekcja Postmana z opisami i testami. |
| `tests/` | Testy jednostkowe, test w przeglądarce i zapisane odpowiedzi API. |
| `vendor/` | Biblioteki: Chart.js 4.6.3 (MIT) i SheetJS 0.18.5 (Apache 2.0). |

## Narzędzia AI i bezpieczeństwo

Zgodnie z zasadami projektu przy projektowaniu i kodowaniu korzystałem z AI. Kod w repozytorium przygotowałem
z pomocą asystenta Claude, a następnie przetestowałem według scenariusza powyżej.

Projekt nie używa żadnych prywatnych kluczy ani haseł. API Eurostatu jest publiczne.
