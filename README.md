# Inflacja i bezrobocie w Polsce: prototyp dashboardu

**Pytanie:** Jak zmieniały się inflacja i bezrobocie w Polsce w latach 2010–2025?

**Etap 1 (prototyp):** statyczna aplikacja webowa. Przycisk „Wybierz plik” odczytuje w przeglądarce lokalny plik CSV,
XLS lub XLSX i od razu rysuje jeden wykres liniowy dla każdego wskaźnika. Ma wspólny filtr lat i podpisy osi.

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

Inflacja: HICP, roczna średnia stopa zmian, wszystkie towary i usługi (%). Bezrobocie: stopa bezrobocia BAEL/LFS,
wiek 15–74 lata (% aktywnych zawodowo). Obie serie mają częstotliwość roczną i jednostkę %.

## Punkt kontrolny

- [x] `proba.csv`: dla 2025 r. inflacja 4% i bezrobocie 5%.
- [x] Dla bezrobocia w 2024 r. brakuje punktu.
- [x] Zakres 2024–2025 usuwa rok 2023.
- [x] Po zmianie wartości w pliku i ponownym wczytaniu wykres się zmienia.
- [x] Działa też na własnych danych (`inflacja-bezrobocie-pl.csv` i `.xlsx`).

## Testy

```sh
node --test tests/dane.test.cjs
```

## Budowa

`js/import.js` odczytuje plik, `js/dane.js` sprawdza i porządkuje dane, `js/wykresy.js` rysuje wykresy (Chart.js),
a `js/app.js` obsługuje stronę. Import jest oddzielony od logiki wykresów.
Biblioteki w `vendor/`: Chart.js 4.6.3 (MIT) i SheetJS 0.18.5 (Apache 2.0).
