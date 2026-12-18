# Inflacja i bezrobocie w Polsce: prototyp dashboardu i test API

**Pytanie:** Jak zmieniały się inflacja i bezrobocie w Polsce w latach 2010–2025?

**Etap 1 (prototyp):** statyczna aplikacja webowa. Przycisk „Wybierz plik” odczytuje w przeglądarce lokalny plik CSV,
XLS lub XLSX i od razu rysuje jeden wykres liniowy dla każdego wskaźnika. Ma wspólny filtr lat i podpisy osi.

**Etap 2 (API i Postman):** wybrane API, kolekcja Postmana z testami i strona testowa `api-test.html`.

## Uruchomienie

Otwórz `index.html` w Chrome, Edge lub Firefoksie i kliknij „Wybierz plik”. Plik nie jest nigdzie wysyłany.

## Format pliku

- Nagłówki: `data`, `wskaznik`, `wartosc`, `jednostka`. Wielkość liter i polskie znaki nie mają znaczenia.
- CSV: separator przecinek lub średnik, kodowanie UTF-8. Przy średniku można pisać liczby z przecinkiem dziesiętnym.
- Excel: aplikacja czyta pierwszy arkusz.
- Pusta wartość zostaje brakiem danych, a na wykresie widać przerwę. Gdy brakuje wymaganej kolumny, aplikacja pokazuje komunikat.

## Dane

| Plik | Zawartość | Źródło |
|---|---|---|
| `dane/proba.csv` | próbka z treści zadania, 2023–2025 | dane fikcyjne |
| `dane/inflacja-bezrobocie-pl.csv` i `.xlsx` | inflacja HICP i stopa bezrobocia w Polsce, 2010–2025 | Eurostat, zbiory `prc_hicp_ainr` i `une_rt_a`, pobrano 18.12.2026 |

## API: Eurostat Statistics API

- Format JSON-stat 2.0. API jest publiczne, nie wymaga klucza i obsługuje CORS.
- Inflacja: `prc_hicp_ainr`, parametry `geo=PL`, `unit=RCH_A_AVG` (roczna średnia stopa zmian, %), `coicop18=TOTAL`
  (wszystkie towary i usługi). Częstotliwość roczna.
- Bezrobocie: `une_rt_a`, parametry `geo=PL`, `age=Y15-74`, `sex=T`, `unit=PC_ACT` (% aktywnych zawodowo). Częstotliwość roczna.
- Okres: `sinceTimePeriod=2010`, `untilTimePeriod=2025`, czyli ten sam kraj i okres co w arkuszu.
- Najważniejsze pola odpowiedzi: `id` i `size` (wymiary), `dimension.time.category.index` (rok → pozycja),
  `value` (wartości według pozycji), `updated` (data aktualizacji), `status` (flagi, np. `b` = przerwa w szeregu).
  Opis wszystkich pól jest w kolekcji Postmana.
- **Porównanie z arkuszem:** wspólna obserwacja to inflacja w 2022 r. W arkuszu i w API wynosi 13,2%. Definicja,
  jednostka i zbiór są te same, więc wartości się zgadzają.

**Postman:** zaimportuj `postman/dashboard-makro.postman_collection.json` i uruchom kolekcję. Testy sprawdzają status HTTP,
strukturę JSON-stat, typ i zakres wartości oraz obserwację z 2022 r.

**Dostęp z przeglądarki:** strona `api-test.html` na GitHub Pages wysyła te same żądania i pokazuje status odpowiedzi.

## Testy

```sh
node --test tests/dane.test.cjs
```

## Budowa

`js/import.js` odczytuje plik, `js/dane.js` sprawdza i porządkuje dane, `js/wykresy.js` rysuje wykresy (Chart.js),
a `js/app.js` obsługuje stronę. Import jest oddzielony od logiki wykresów.
Biblioteki w `vendor/`: Chart.js 4.6.3 (MIT) i SheetJS 0.18.5 (Apache 2.0).
