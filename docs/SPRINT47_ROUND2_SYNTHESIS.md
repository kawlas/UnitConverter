# Sprint 47 — druga runda: pytania, boty, lista decyzji

Data: 2026-12-12. Repo: `/Volumes/MINI/Projekty wczesne/UNI CONVERTER/UnitConverter`.
Gałąź: `ux/quality-pass-2026-12-12`.

**Status po wdrożeniu:** patrz `RELEASE_2026-12-13_QUALITY_PASS.md` — komplet poprawek, weryfikacja i wdrożenie tej wersji. Ten dokument zostawiam jako plan/pętlę decyzyjną; nie jest aktualnym statusem buildu.

Stan weryfikowany w repo: 225/225 testów jednostkowych, 190/190 E2E, `npm run build` (tsc/lint/budget) zielone — pełny status w `RELEASE_2026-12-13_QUALITY_PASS.md`.
Dodane: edytowalna tablica wszystkich jednostek, okno wyjaśnień skrótów, skróty na stronie głównej, AU/ly/pc w długości.
Realizacja: detektor dwuznaczności, answer-first/SEO na istniejących stronach, edytowalna tablica i notatki. Moduły kontekstu i nowe publiczne strony nadal poza zakresem tej wersji.

## 1. Pytania (rozstrzygnięte w pętli)

1. Jakie zadania/konteksty napędzają użycie? Które są powtarzalne, które jednorazowe?
2. Które dziedziny mają realny popyt, a które wymagają kontekstu?
3. Jak zaprojektować jedno pole + żywa tablica + wyjaśnienia skrótów + kontekst? Jakie przypadki graniczne?
4. Jakie funkcje realnie zwiększają powracalność, a co to obietnica bez pokrycia?
5. Jak zrobić, żeby Google cytował nasz konwerter, bez duplikatów i ukrytej treści?
6. Jakie mierniki i progi dowodzą skuteczności? Jaki baseline?
7. Jakie ryzyka (medycyna/finanse, gęstość/masa molowa, kursy, i18n, wydajność) i jak je zaadresować?
8. Roadmapa 1 dzień / 1 tydzień / po GSC; ile nowych stron tylko z baseline GSC?

## 2. Wynik pętli

- Pętla 1 (research): 10 pytań, źródła publiczne (SudoTool, Svift, Akousa, Reddit, NIST SI, Google helpful content/structured data). Analiza: luka to „wszystkie jednostki naraz” + kontekst + wyjaśnienia, nie kolejny dropdown.
- Pętla 2 (3 boty w Orca: OPENCODE 2, GOOSE, KILO): 8 pytań o zadania, dziedziny, UX, retencję, SEO, mierniki, ryzyka, roadmapę. Każdy podał 3 pomysły (realne/większe/nie rób) i 1 pytanie dla właściciela.
- Pętla 3 (3 boty, follow-up): ranking task success/effort, UI dwuznaczności, minimum dziedzin, SEO bez nowych stron, skill/charter.
- Weryfikacja: testy jednostkowe, E2E, build/budget; boty nie uruchamiały testów w swoich sesjach, więc liczby traktuję jako deklarację, ale weryfikuję lokalnie.

Wnioski botów:
- OPENCODE 2: detektor dwuznaczności + inline wybór jest najlepszy na task success/effort; etykieta wariantu tania; SEO rośnie ruch, nie task success; moduły kontekstu później.
- GOOSE: (a)+(b) jako jedna zmiana — bez modala, bez domyślnej wartości; pokaż oba wyniki z etykietami, chip tylko do kopiowania/deep linku. Priorytet: ruch z Google vs powracalność — właściciel musi wybrać.
- KILO: answer-first + glossary/SEO na istniejących stronach ma największy zasięg przy małym zakresie; detektor dwuznaczności drugi; moduły kontekstu ostatnie.

Uwaga: boty nie mają GSC/GA4; „brak dowodu” dla ruchu/retencji. Baseline to build/testy/eval 102-case, nie liczby użytkowników.

## 3. Lista: zachowane obecne

- Jedno pole + wynik, kategorie, historia/ulubione, stan w URL, prerender/sitemap/service worker, CSP, budżet bundle.
- 102-case metrology eval, testy jednostkowe/E2E, brak merge/deploy bez gate’a i zgody.
- Edytowalna tablica wszystkich jednostek + okno wyjaśnień skrótów + skróty na stronie głównej (nowe, ale już zintegrowane; nie regresować).
- Astronomia AU/ly/pc w długości; pokrycie notatek dla każdej jednostki.

## 4. Lista: nowe/sugerowane

| Priorytet | Co | Problem/użytkownik | Zakres/kryteria | Ryzyko |
|---|---|---|---|---|
| P0 | Dwuznaczność: oba wyniki z etykietami + inline wybór (oz vs fl oz, gal US/UK, cup US/metric, kB/KiB) | Cichy błąd: kucharz/dev/podróżny | Parser/UI/E2E; 4 przypadki × 2 opcje; brak domyślnej wartości; kopiowanie bez wyboru prosi; keyboard/aria-live; 0 console | Więcej UI; utrzymać inline, nie modal |
| P0 | Answer-first + glossary/SEO na istniejących stronach/pair-page | Ruch/citowanie; właściciel | Jednozdaniowa odpowiedź, tabela, widoczny FAQ, źródło, canonical/linki wewnętrzne; poprawa 16 krótkich description; 0 nowych stron | Regresja SEO/duplikaty; mierzyć GSC CTR/pozycję, LCP/CLS |
| P1 | Moduły kontekstu: kuchnia (gęstość 5–10 składników, źródło/data), chemia (masa molowa jako input) | g↔ml/cup, mg/L↔mol/L/ppm | Pole „wymaga X” + źródło + data; brak domyślnego zgadywania; testy z/bez kontekstu | Jakość danych/odpowiedzialność; start mały |
| P1 | Share/copy/recent templates + „co dalej” | Powracalność | Deep link z wariantem, copy, ostatnia konwersja, szablony; eventy copy/share/return | Prywatność/localStorage; mierzyć, nie obiecywać |
| P2 | Szybki kalkulator jako popover na `/calculator`, nie główny konwerter | Proste arytmetyki/„co dalej” | Popover dla prostych wyrażeń; konwerter zostaje pełną stroną; test klawiatury/CLS | Popup może kryć kontekst; ogranicz do prostych operacji |
| P2 | Nowe dziedziny: matematyka (ułamki/%, ratio, bazy) + fizyka/astronomia (stałe) | Szkoła/praca/dev | Browse/result units, nie nowe silniki; 1 dzień/tydzień; testy | Zakres/dane; start z stałymi i ułamkami |
| Nie teraz | Live kursy walut, czat AI odpowiadający konwersjami, masowe strony SEO, reklamy nad fołdem | Brak backendu/trudna poprawność/duplikaty/CLS | Nie startować | Błędne wyniki/odpowiedzialność/utrata zaufania |

Decyzje dla właściciela:
1. v1: „zero cichych błędów” (oba wyniki/brak defaultu) czy „maks. szybkość” (default z etykietą)? Rekomendacja: oba wyniki dla dwuznaczności; default tylko gdy interpretacja jest jednoznaczna i opisana.
2. Priorytet: ruch z Google czy powracalność? Rekomendacja: najpierw answer-first/SEO na istniejących stronach (tanio, kumuluje), ale mierzyć task success przed nowymi stronami.
3. Kontekst: włączać z jawnym inputem/źródłem, czy wykluczać? Rekomendacja: kuchnia/chemia tylko z wymaganym polem i źródłem; kursy walut bez backendu — nie oferować live.
4. Nowe publiczne strony: N=0 do baseline GSC (28 dni); potem tylko zapytania z impresjami/słabą CTR/pozycją.

## 5. Następne 30 minut

1. Dodać 4 failing E2E (oz/gal/cup/kB) i zaimplementować oba wyniki/etykietę; uruchomić `npm test`, `npm run lint`, `npm run build`, E2E.
2. Dodać answer-first blok na `/length` i 2 pair-page + skorygowanie description; sprawdzić sitemap/schema, nie nowe strony.
3. Nie startować chemii/kuchni ani nowych stron, dopóki właściciel nie rozstrzygnie punktów 1–4.