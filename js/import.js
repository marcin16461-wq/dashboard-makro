/* Import: odczyt lokalnego pliku CSV, XLS lub XLSX w przeglądarce.
   Plik nie jest nigdzie wysyłany. Wynik trafia do modułu Dane. */
(function (root) {
  'use strict';

  // CSV powinien być w UTF-8. Jeśli Excel zapisał go w Windows-1250, odczytujemy go ponownie.
  function dekoduj(bajty) {
    const utf8 = new TextDecoder('utf-8').decode(bajty);
    return utf8.includes('\uFFFD') ? new TextDecoder('windows-1250').decode(bajty) : utf8;
  }

  async function wczytajPlik(plik) {
    const { parsujCsv, zRekordow, BladDanych } = root.Dane;
    const nazwa = plik.name.toLowerCase();

    if (nazwa.endsWith('.csv') || nazwa.endsWith('.txt')) {
      const { naglowki, rekordy } = parsujCsv(dekoduj(await plik.arrayBuffer()));
      return zRekordow(rekordy, naglowki);
    }

    if (nazwa.endsWith('.xlsx') || nazwa.endsWith('.xls')) {
      if (!root.XLSX) throw new BladDanych('Nie udało się załadować biblioteki do odczytu plików Excela.');
      const skoroszyt = root.XLSX.read(await plik.arrayBuffer(), { type: 'array', cellDates: true });
      const arkusz = skoroszyt.Sheets[skoroszyt.SheetNames[0]]; // czytamy pierwszy arkusz
      const tabela = root.XLSX.utils.sheet_to_json(arkusz, { header: 1, defval: '', raw: true, blankrows: false });
      const [naglowki = [], ...reszta] = tabela;
      const nazwy = naglowki.map(n => String(n));
      const rekordy = reszta.map(w => Object.fromEntries(nazwy.map((n, k) => [n, w[k]])));
      return zRekordow(rekordy, nazwy);
    }

    throw new BladDanych('Nieobsługiwany typ pliku. Wybierz plik CSV, XLS lub XLSX.');
  }

  root.Import = { wczytajPlik };
})(window);
