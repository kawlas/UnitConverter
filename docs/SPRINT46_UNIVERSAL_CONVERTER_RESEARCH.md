# Sprint 46 — Uniwersalny konwerter: pytania, research, analiza

Data: 2026-12-12. Repo: `/Volumes/MINI/Projekty wczesne/UNI CONVERTER/UnitConverter`. Gałąź: `ux/quality-pass-2026-12-12`. Bez merge/deploy.

## 1. Pytania, które trzeba wyjaśnić

1. Jakie konkretne zadania/sytuacje powodują, że ktoś szuka konwertera? Kontekst, urządzenie, częstotliwość, precyzja, co robi po wyniku.
2. Co ludzie lubią/boli w obecnych konwerterach? Najczęstsze błędy i porzucenia: reklamy, duże listy jednostek, brak naturalnego języka, US/UK, 1000 vs 1024, ułamki, nieznane skróty, gęstość/masa molowa, brak wyjaśnień.
3. Kto konkretnie potrzebuje tego? Segmenty (studenci, kucharze, podróżni, DIY, fitness, inżynierowie, hobbiści, programiści) i ich job-to-be-done. Kto wróci i dlaczego?
4. Jak zaprojektować jedno pole „jak w czacie” + żywy panel wszystkich jednostek, żeby było szybkie, dostępne i nie mylące? Jakie przypadki graniczne, błędy, pytania doprecyzowujące?
5. Jakie dziedziny/funkcje dodać realnie: chemia, matematyka, fizyka, astronomia, kuchnia, fitness, DIY, data/hex/timestamp? Co wymaga kontekstu i jak to pokazać?
6. Jakie unikalne funkcje mają sens i co realnie zwiększa powracalność?
7. Jak zrobić, żeby Google cytował nasz konwerter? Answer-first, tabele, FAQ/schema, szybki LCP, canonical, linki wewnętrzne, dane źródłowe; czego nie robić.
8. Jakie mierniki i testy dowodzą skuteczności? Task success, czas zadania, liczba wyszukiwań na zadanie, powrót, LCP/mobile, a11y, błędy konsoli.
9. Ryzyka i ograniczenia: medycyna/finanse, gęstość/masa molowa, kursy walut, brak backendu, i18n, wydajność, dostępność, prawa.
10. Roadmapa 1 dzień / 1 tydzień / po GSC. Co robić, co nie. Ile nowych stron tylko z baseline GSC.

## 2. Research (źródła)

- **SudoTool, „Why I Built a Unit Converter When Google Already Has One” (marzec 2026)**: Google jest najszybsze dla jednej konwersji, ale pokazuje jedną wartość; każda kolejna jednostka to osobne wyszukiwanie. Konwertery 1:1 z dropdownami, do 90 jednostek w length, bez wyszukiwania; reklamy. Rozwiązanie: jedno pole + siatka wszystkich jednostek; pamięć ostatniego wyboru; smart formatting; mobile numeric keyboard; pozioma pasek kategorii. Wnioski: „all units at once” to realna luka; ale brakuje ulubionych par i trybu kuchni (gęstość) w tym artykule.
  https://sudotool.com/blog/building-unit-converter
- **Svift Studios, „Why I Built a Unit Converter in 2025” (15 stycznia 2026)**: 350 ml → cups po 30 sekund z powodu reklam, menu, dropdownów; natural language to oczekiwanie; „type what you want, get your answer”; jeden ekran; offline. Wnioski: jedno pole + natychmiastowy wynik + brak reklamy nad fołdem.
  https://sviftstudios.com/blog/apps/why-i-built-convert
- **Akousa, „The Ultimate Guide to Online Unit Converters” (23 marca 2026)**: Google obsługuje podstawy (~5% konwersji tygodnia), ale nie obsługuje formatów danych, kolorów, base64, timestampów, liczba baz; 1000 vs 1024; US/UK; context (np. 350°F to 177°C, ale w kuchni standard 175/180°C). Wnioski: nie tylko jednostki fizyczne; kontekst i warianty są ważne.
  https://akousa.net/blog/ultimate-guide-online-unit-converters
- **Reddit/Play reviews przez wyszukiwanie (2025–2026)**: „loud ads pop up every time… wait till the ad is done to do a 3 seconds task”; „clunky converter sites full of ads and popups”. Wnioski: reklamy nad fołdem i pełnoekranowe modale zabijają zadanie.
- **Chemia (Pearson/Omnicalculator/Calculator.Academy, 2026)**: ppm ↔ mol/L wymaga masy molowej i opcjonalnie gęstości; presety substancji i krok po kroku. Wnioski: nie da się „samemu” przeliczyć bez kontekstu; trzeba jawnie zapytać o masa molową/gęstość.
- **Astronomia (parsec/ly/AU)**: 1 pc ≈ 3.26156 ly ≈ 206,265 AU; 1 ly ≈ 63,241 AU. Profesjonaliści używają pc, publiczność ly. Wnioski: pokazuj warianty i kontekst, nie jedną „poprawną” jednostkę.
- **Google NLP / natural language search (2026)**: użytkownicy pytają zdaniami, nie fragmentami; Google tłumaczy intencję. Wnioski: parser naturalny to nie dodatek, to główny interfejs.

## 3. Analiza

### Potrzeby

- **Szybkie zadanie jednorazowe** (kucharz, podróżny, parent): jedno pole, od razu wynik, najczęstsze jednostki, brak reklam, mobile, historia/opcjonalnie ulubione.
- **Wiele jednocześnie** (kucharz: ml→cup→tbsp→oz; inżynier: Pa→kPa→bar→psi; astronom: AU→ly→pc): panel wszystkich jednostek, jedna wartość, edytowalne pola.
- **Kontekst** (chemia, kuchnia, gęstość): masa molowa/gęstość/składnik; bez tego komunikat „potrzebuję jednej liczby”, nie zgadywanie.
- **Wyjaśnienie skrótów** (km, cm, lb, ft, kg): tap/expand „co to jest”, przykład, wzór; nie tylko symbol.
- **Powtarzalność** (gym, travel, recipe): historia, ulubione, ostatnia konwersja, deep link.
- **Profesjonaliści**: warianty (US/UK, SI/IEC), precyzja, wzór, eksport; nie tylko wynik.

### Luki w obecnym produkcie

- Szybka aktualizacja wyniku jest, ale nie ma jednego „czatowego” pola ani panelu wszystkich jednostek jako pierwszej klasy.
- Brak parsera naturalnego: `5 km to cm`, `5ft 6in`, `1/2 cup`, `20 C`, `5 kg / 2 L`.
- Brak wyjaśnień skrótów i kontekstu (gęstość/masa molowa).
- Nowe dziedziny (chemia/matematyka/fizyka/astronomia) tylko pośrednio przez istniejące kategorie; brak science huba/tabs.
- SEO: 16 stron z description <120; brak answer-first bloków/tabel tam, gdzie realnie pomagają; brak GSC baseline.
- Reklamy: obecnie wyłączone; przy włączeniu trzeba trzymać je poniżej fołda i nie zasłaniać klawiatury.

### Koncepcja

**„Ask” + „Board” + „Explain” + “Context”**
1. **Ask**: jedno pole w stylu wyszukiwarki na home i `/calculator`; przykłady; parser wykrywa jednostki/liczbę/kierunek; od razu wynik; brak przycisku „Convert”.
2. **Board**: wszystkie jednostki kategorii jako edytowalne pola; wpisanie w dowolnym polu ustala wartość kanoniczną i aktualizuje resztę; główne pola From/To zostają dla URL/deep linku; „show all” dla długich kategorii.
3. **Explain**: tap/expand jednostki → pełna nazwa, symbol, definicja, przykład, wzór; dostępne na mobile (tap, nie hover).
4. **Context**: dla gęstości/masy molowej — wybór materiału/substancji + własna wartość; jawnie pokazuj założenie i wzór; brak domyślnego zgadywania. Dla chemii: mol/L ↔ mg/L/ppm wymaga masy molowej (i gęstości, jeśli ppm w masie/objętości).
5. **Domény**: `/calculator` jako „Swiss Army” z zakładkami Universal / Math / Science (Chemistry, Physics, Astronomy) / Life (Cooking, Fitness, DIY). Istniejące strony zostają; nowe publiczne strony dopiero po GSC gate.
6. **SEO**: answer-first na istniejących stronach, tabele, FAQ/schema, szybki LCP, canonical, linki wewnętrzne; 16 krótkich description poprawić; nowe strony tylko po GSC.

### Kolejne kroki

- Loop 1 (research): to brief + źródła.
- Loop 2 (proposals/discussion): 3 boty niezależnie; potem grupa w Orca (po odblokowaniu ekranu) i właściciel decyduje.
- Loop 3 (implementation): parser + board + explainer + context; testy; e2e; performance/a11y; review; merge/deploy po zgodzie.
- Mierniki: baseline z GSC/analytics, task success, czas, liczba wyszukiwań, powrót, LCP/mobile, a11y, console errors. Próg do ustalenia z właścicielem.

### Ryzyka

- Zgadywanie konwersji bez kontekstu (kg↔L, ppm↔mol/L) → błędne wyniki; rozwiązanie: wymagaj kontekstu lub wyraźnego założenia.
- Za dużo funkcji → długie strony/regresje; MVP tylko Ask + Board + Explain + 2-3 domeny.
- Nowe publiczne strony przed GSC → naruszenie gate; buduj w istniejących zakładkach/stronach.
- Reklamy/klawiatura/mobile; testuj 390×844 i 1440×900.
- A11y: pola, etykiety, focus, screen reader, nie tylko kolor; testy axe/e2e.