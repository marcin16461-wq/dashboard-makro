/* Strona: łączy źródło danych (API lub plik), filtr lat, wykresy, tabelę i komunikaty. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { Dane, Import, Api, Wykresy } = window;
  const KOLORY = ['#1d4ed8', '#c2410c', '#047857', '#7c3aed'];

  let wiersze = [];        // wszystkie obserwacje z aktualnego źródła
  let zrodlo = null;       // { typ: 'api' | 'plik', opis }
  let informacja = null;   // komunikat pokazywany, gdy dane są poprawne
  let zadanie = 0;         // chroni przed spóźnioną odpowiedzią starszego żądania

  function element(znacznik, tresc, klasa) {
    const el = document.createElement(znacznik);
    if (tresc != null) el.textContent = tresc;
    if (klasa) el.className = klasa;
    return el;
  }

  // Jeden obszar komunikatów: ładowanie, informacja, pusty zakres albo błąd.
  function stan(typ, tresc, { lista = [], ponow = false, dopisek = '' } = {}) {
    const pole = $('stan');
    pole.className = 'stan ' + typ;
    pole.replaceChildren();
    if (typ === 'ladowanie') pole.append(element('span', null, 'krecik'));
    pole.append(element('p', tresc));
    if (dopisek) pole.append(element('p', dopisek));
    if (lista.length) {
      const ul = element('ul');
      lista.slice(0, 5).forEach(t => ul.append(element('li', t)));
      if (lista.length > 5) ul.append(element('li', `…i jeszcze ${lista.length - 5}.`));
      pole.append(ul);
    }
    if (ponow) {
      const przycisk = element('button', 'Ponów pobieranie');
      przycisk.type = 'button';
      przycisk.id = 'ponow';
      przycisk.addEventListener('click', zaladujZApi);
      pole.append(przycisk);
    }
    pole.hidden = false;
  }

  function pokazWyniki(widoczne) {
    $('wyniki').hidden = !widoczne;
    if (!widoczne) Wykresy.wyczysc($('wykresy'));
  }

  function ustawLata(lista) {
    const poprzednie = [Number($('od').value), Number($('do').value)];
    for (const id of ['od', 'do']) {
      $(id).replaceChildren(...lista.map(r => new Option(r, r)));
      $(id).disabled = false;
    }
    // Zachowaj wybrany zakres, jeśli jest poprawny i nowe dane go obejmują.
    const zachowaj = poprzednie[0] <= poprzednie[1] && poprzednie.every(r => lista.includes(r));
    $('od').value = zachowaj ? poprzednie[0] : lista[0];
    $('do').value = zachowaj ? poprzednie[1] : lista[lista.length - 1];
  }

  function ustawDane(nowe, noweZrodlo, ostrzezenia = []) {
    wiersze = nowe;
    zrodlo = noweZrodlo;
    $('zrodlo').textContent = 'Aktualne źródło: ' + zrodlo.opis;
    const lata = Dane.lata(wiersze);
    informacja = {
      typ: ostrzezenia.length ? 'ostrzezenie' : 'info',
      tresc: `Dane: ${zrodlo.opis}. ${wiersze.length} obserwacji z lat ${lata[0]}–${lata[lata.length - 1]}.`,
      lista: ostrzezenia,
    };
    document.querySelectorAll('[data-aktualizacja]').forEach(el => {
      const z = (zrodlo.zrodla || []).find(x => x.wskaznik === el.dataset.aktualizacja);
      el.textContent = z && z.aktualizacja
        ? `Aktualizacja w Eurostacie: ${new Date(z.aktualizacja).toLocaleDateString('pl-PL')}.`
        : '';
    });
    $('interpretacja').hidden = zrodlo.typ !== 'api';
    ustawLata(lata);
    przelicz();
  }

  async function zaladujZApi() {
    const nr = ++zadanie;
    pokazWyniki(false);
    $('api').disabled = true;
    $('od').disabled = $('do').disabled = true;
    stan('ladowanie', 'Pobieram dane z Eurostatu…');
    try {
      const wynik = await Api.pobierz();
      if (nr !== zadanie) return;
      if (!wynik.wiersze.some(w => w.wartosc != null)) {
        wiersze = [];
        stan('pusty', 'Eurostat nie zwrócił żadnych obserwacji dla tego zapytania.', { ponow: true });
        return;
      }
      ustawDane(wynik.wiersze, { typ: 'api', opis: 'Eurostat (API)', zrodla: wynik.zrodla });
    } catch (blad) {
      if (nr !== zadanie) return;
      wiersze = [];
      $('zrodlo').textContent = 'Brak danych do wyświetlenia';
      document.querySelectorAll('[data-aktualizacja]').forEach(el => { el.textContent = ''; });
      stan('blad', 'Nie udało się pobrać danych z Eurostatu. ' + blad.message, {
        ponow: true,
        dopisek: 'Sprawdź połączenie i spróbuj ponownie albo wczytaj dane z pliku CSV lub Excel.',
      });
    } finally {
      if (nr === zadanie) $('api').disabled = false;
    }
  }

  async function zaladujPlik(plik) {
    const nr = ++zadanie;
    $('api').disabled = false;
    try {
      const { wiersze: nowe, ostrzezenia } = await Import.wczytajPlik(plik);
      if (nr !== zadanie) return;
      ustawDane(nowe, { typ: 'plik', opis: `plik „${plik.name}”` }, ostrzezenia);
    } catch (blad) {
      if (nr !== zadanie) return;
      const tresc = blad instanceof Dane.BladDanych ? blad.message : 'Nie udało się odczytać pliku. ' + blad.message;
      if (wiersze.length) {
        stan('blad', tresc, { dopisek: `Nadal pokazuję poprzednie dane: ${zrodlo.opis}.` });
      } else {
        pokazWyniki(false);
        stan('blad', tresc);
      }
    }
  }

  // Wywoływane po każdej zmianie danych lub zakresu lat.
  function przelicz() {
    const od = Number($('od').value);
    const doRoku = Number($('do').value);
    const wybrane = Dane.wZakresie(wiersze, od, doRoku);

    if (!wybrane.some(w => w.wartosc != null)) {
      pokazWyniki(false);
      stan('pusty', od > doRoku
        ? `Pusty zakres: rok początkowy (${od}) jest późniejszy niż rok końcowy (${doRoku}). Zmień zakres lat.`
        : `Brak danych w latach ${od}–${doRoku}. Zmień zakres lat.`);
      return;
    }

    pokazWyniki(true);
    const serie = Dane.doWykresu(wybrane);
    Wykresy.narysuj($('wykresy'), serie);
    rysujKarty(serie.wskazniki, wybrane);
    rysujTabele(serie, wybrane);
    rysujPodsumowanie(serie.wskazniki, wybrane, od, doRoku);
    stan(informacja.typ, informacja.tresc, { lista: informacja.lista });
  }

  function zmianaTekst(z) {
    return z ? `${Dane.formatuj(z.wartosc, true)} ${z.jednostka}` : '—';
  }

  function rysujKarty(wskazniki, wybrane) {
    const karty = wskazniki.map((w, i) => {
      const punkty = wybrane.filter(x => x.wskaznik === w.nazwa && x.wartosc != null);
      const karta = element('article', null, 'liczba');
      karta.style.setProperty('--kolor', KOLORY[i % KOLORY.length]);
      karta.append(element('h3', w.nazwa));
      if (!punkty.length) {
        karta.append(element('p', 'Brak danych w wybranym zakresie.'));
        return karta;
      }
      const ostatni = punkty[punkty.length - 1];
      const duza = element('div', `${Dane.formatuj(ostatni.wartosc)}${w.jednostka === '%' ? '%' : ' ' + w.jednostka} `, 'duza');
      duza.append(element('small', `w ${ostatni.data}`));
      const rdr = Dane.zmianaRokDoRoku(wiersze, w.nazwa, ostatni.data);
      const okres = Dane.zmianaWOkresie(wybrane, w.nazwa);
      karta.append(duza,
        element('p', `Zmiana r/r: ${zmianaTekst(rdr)}`),
        element('p', okres ? `Od ${okres.od.data} do ${okres.do.data}: ${zmianaTekst(okres)}` : 'Za mało obserwacji, by policzyć zmianę w okresie.'));
      return karta;
    });
    $('karty').replaceChildren(...karty);
  }

  function rysujTabele({ etykiety, wskazniki }) {
    const naglowek = element('tr');
    naglowek.append(element('th', 'Rok'));
    for (const w of wskazniki) {
      const miara = Dane.czyStopa(w.jednostka) ? 'p.p.' : '%';
      naglowek.append(element('th', `${w.nazwa} [${w.jednostka}]`), element('th', `Δ r/r [${miara}]`));
    }
    $('tabela').tHead.replaceChildren(naglowek);

    const wierszeTabeli = etykiety.map(data => {
      const tr = element('tr');
      tr.dataset.data = data;
      tr.append(element('td', data));
      for (const w of wskazniki) {
        const z = Dane.zmianaRokDoRoku(wiersze, w.nazwa, data);
        const komorka = element('td', z ? Dane.formatuj(z.wartosc, true) : '—');
        if (z && z.wartosc !== 0) komorka.className = z.wartosc < 0 ? 'minus' : 'plus';
        tr.append(element('td', Dane.formatuj(Dane.wartoscDla(wiersze, w.nazwa, data))), komorka);
      }
      return tr;
    });
    $('tabela').tBodies[0].replaceChildren(...wierszeTabeli);
  }

  function zJednostka(wartosc, jednostka) {
    return Dane.formatuj(wartosc) + (jednostka === '%' ? '%' : ' ' + jednostka);
  }

  function rysujPodsumowanie(wskazniki, wybrane, od, doRoku) {
    const zdania = wskazniki.map(w => {
      const okres = Dane.zmianaWOkresie(wybrane, w.nazwa);
      const punkty = wybrane.filter(x => x.wskaznik === w.nazwa && x.wartosc != null);
      if (!okres) return `${w.nazwa}: za mało danych, by porównać początek i koniec zakresu.`;
      const max = punkty.reduce((a, b) => (b.wartosc > a.wartosc ? b : a));
      return `${w.nazwa}: ${zJednostka(okres.od.wartosc, w.jednostka)} w ${okres.od.data} i ` +
        `${zJednostka(okres.do.wartosc, w.jednostka)} w ${okres.do.data}, czyli zmiana o ${zmianaTekst(okres)}; ` +
        `najwyższa wartość: ${zJednostka(max.wartosc, w.jednostka)} (${max.data}).`;
    });
    $('podsumowanie').textContent = `Wybrany zakres ${od}–${doRoku}. ${zdania.join(' ')}`;
  }

  $('api').addEventListener('click', zaladujZApi);
  $('plik').addEventListener('change', event => {
    const plik = event.target.files[0];
    event.target.value = ''; // pozwala wczytać ten sam plik ponownie po zmianie
    if (plik) zaladujPlik(plik);
  });
  $('od').addEventListener('change', przelicz);
  $('do').addEventListener('change', przelicz);

  zaladujZApi();
})();
