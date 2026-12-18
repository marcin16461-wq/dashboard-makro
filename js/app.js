/* Prototyp: wczytanie pliku, filtr lat i wykresy. Import i wykresy są w osobnych modułach. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { Dane, Import, Wykresy } = window;

  let wiersze = [];
  let informacja = null;

  function element(znacznik, tresc) {
    const el = document.createElement(znacznik);
    if (tresc != null) el.textContent = tresc;
    return el;
  }

  function stan(typ, tresc, lista = []) {
    const pole = $('stan');
    pole.className = 'stan ' + typ;
    pole.replaceChildren(element('p', tresc));
    if (lista.length) {
      const ul = element('ul');
      lista.slice(0, 5).forEach(t => ul.append(element('li', t)));
      if (lista.length > 5) ul.append(element('li', `…i jeszcze ${lista.length - 5}.`));
      pole.append(ul);
    }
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

  function przelicz() {
    const od = Number($('od').value);
    const doRoku = Number($('do').value);
    const wybrane = Dane.wZakresie(wiersze, od, doRoku);
    if (!wybrane.some(w => w.wartosc != null)) {
      $('wyniki').hidden = true;
      Wykresy.wyczysc($('wykresy'));
      stan('pusty', `Brak danych w wybranym zakresie ${od}–${doRoku}. Zmień zakres lat.`);
      return;
    }
    $('wyniki').hidden = false;
    Wykresy.narysuj($('wykresy'), Dane.doWykresu(wybrane));
    stan(informacja.typ, informacja.tresc, informacja.lista);
  }

  $('plik').addEventListener('change', async event => {
    const plik = event.target.files[0];
    event.target.value = ''; // pozwala wczytać ten sam plik ponownie po zmianie
    if (!plik) return;
    try {
      const wynik = await Import.wczytajPlik(plik);
      wiersze = wynik.wiersze;
      const lata = Dane.lata(wiersze);
      $('zrodlo').textContent = `Plik: ${plik.name}`;
      informacja = {
        typ: wynik.ostrzezenia.length ? 'ostrzezenie' : 'info',
        tresc: `Wczytano „${plik.name}”: ${wiersze.length} obserwacji z lat ${lata[0]}–${lata[lata.length - 1]}.`,
        lista: wynik.ostrzezenia,
      };
      ustawLata(lata);
      przelicz();
    } catch (blad) {
      wiersze = [];
      $('wyniki').hidden = true;
      Wykresy.wyczysc($('wykresy'));
      $('od').disabled = $('do').disabled = true;
      stan('blad', blad instanceof Dane.BladDanych ? blad.message : 'Nie udało się odczytać pliku. ' + blad.message);
    }
  });
  $('od').addEventListener('change', przelicz);
  $('do').addEventListener('change', przelicz);
})();
