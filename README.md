# StudyTrack - planer zadań studenta

Autorska aplikacja internetowa przygotowana jako projekt semestralny z przedmiotu **Technologie Internetowe**. StudyTrack pomaga planować naukę, kontrolować terminy i monitorować realizację zadań.

## 1. Języki i technologie

Projekt wykorzystuje trzy języki:

| Język | Rola w projekcie | Główne pliki |
|---|---|---|
| JavaScript | Logika interfejsu, obsługa formularzy, filtrowanie, żądania HTTP i aktualizacja widoków | `static/app.js` |
| Python | Backend, walidacja, logika biznesowa i REST API | `app.py` |
| SQL | Definicja tabel i indeksów oraz operacje na relacyjnej bazie danych | `schema.sql` i zapytania w `app.py` |

Dodatkowo wykorzystywane są HTML5 (struktura widoków), CSS3 (wygląd i responsywność), Flask (serwer HTTP) i SQLite (baza danych). SQL jest językiem dziedzinowym przeznaczonym do definiowania i obsługi danych relacyjnych.

## 2. Funkcjonalności

- tworzenie, edycja i usuwanie zadań;
- zmiana statusu zadania: `todo`, `in_progress`, `done`;
- przypisywanie przedmiotu, terminu, opisu i priorytetu;
- filtrowanie po statusie i priorytecie;
- wyszukiwanie tekstowe w nazwie, przedmiocie i opisie, niewrażliwe na wielkość liter również dla polskich znaków;
- statystyki liczby zadań i procentu ukończenia;
- licznik zadań przeterminowanych oraz lista najbliższych terminów;
- walidacja danych po stronie klienta i serwera;
- responsywny układ dla komputera, tabletu i telefonu;
- lokalny zapis danych w relacyjnej bazie SQLite.

## 3. Wymagania

- Python 3.10 lub nowszy;
- `pip`;
- aktualna przeglądarka obsługująca JavaScript, CSS Grid i element HTML `<dialog>`.

Nie jest wymagany osobny serwer bazy danych ani Node.js.

## 4. Uruchomienie na Windows

1. Rozpakuj archiwum ZIP.
2. Otwórz PowerShell w katalogu `StudyTrack`.
3. Utwórz i aktywuj środowisko wirtualne (jeżeli PowerShell blokuje aktywację, wykonaj wcześniej `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`):

   ```powershell
   py -m venv .venv
   .venv\Scripts\Activate.ps1
   ```

4. Zainstaluj zależności:

   ```powershell
   python -m pip install -r requirements.txt
   ```

5. Uruchom serwer:

   ```powershell
   python app.py
   ```

6. Otwórz w przeglądarce adres **http://127.0.0.1:5000**.

Alternatywnie można uruchomić plik `run_windows.bat`, który tworzy środowisko, instaluje zależności i uruchamia aplikację.

## 5. Uruchomienie na Linux / macOS

```bash
chmod +x run_unix.sh
./run_unix.sh
```

Można też wykonać polecenia ręcznie:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

Następnie otwórz **http://127.0.0.1:5000**.

## 6. Dane demonstracyjne

Po uruchomieniu środowiska można opcjonalnie wykonać:

```bash
python seed_demo.py
```

Skrypt dodaje sześć przykładowych zadań tylko wtedy, gdy baza jest pusta. Nie nadpisuje i nie usuwa istniejących danych. Przykładowe rekordy można później usunąć z poziomu aplikacji.

## 7. Struktura projektu

```text
StudyTrack/
├── app.py                    # fabryka aplikacji Flask, REST API i walidacja
├── schema.sql                # struktura i indeksy bazy SQLite
├── seed_demo.py              # opcjonalne dane demonstracyjne
├── requirements.txt          # zależności aplikacji
├── requirements-dev.txt      # zależności do testowania
├── templates/
│   └── index.html             # dokument HTML i struktura interfejsu
├── static/
│   ├── app.js                 # logika frontendowa
│   └── style.css              # wygląd, RWD i style dostępności
├── tests/
│   └── test_api.py            # automatyczne testy API i walidacji
├── instance/                  # lokalna baza tworzona automatycznie
├── SPRAWOZDANIE.docx          # sprawozdanie do uzupełnienia i oddania
├── SPRAWOZDANIE.md            # tekstowa wersja sprawozdania
├── POSTEPY.md                 # rejestr prezentacji etapów na laboratoriach
└── CHECKLISTA_TESTOW.md       # scenariusze testów ręcznych
```

## 8. Architektura i przepływ danych

Aplikacja ma architekturę klient-serwer. Przeglądarka renderuje HTML i CSS oraz wykonuje JavaScript. Frontend komunikuje się z backendem przez żądania HTTP i wymienia dane w formacie JSON. Backend Flask waliduje dane, wykonuje parametryzowane zapytania SQL i zwraca odpowiedzi JSON. SQLite przechowuje zadania w lokalnym pliku bazy danych.

```text
Przeglądarka
  HTML5 + CSS3 + JavaScript
          |
          | HTTP / JSON
          v
Backend Python / Flask
          |
          | parametryzowane zapytania SQL
          v
Baza SQLite
```

## 9. REST API

| Metoda | Endpoint | Działanie |
|---|---|---|
| `GET` | `/api/health` | Kontrola dostępności aplikacji i bazy |
| `GET` | `/api/tasks` | Lista zadań; filtry `status`, `priority` oraz wyszukiwanie `q` |
| `POST` | `/api/tasks` | Utworzenie zadania |
| `PATCH` | `/api/tasks/<id>` | Częściowa aktualizacja zadania |
| `DELETE` | `/api/tasks/<id>` | Usunięcie zadania |
| `GET` | `/api/stats` | Statystyki i pięć najbliższych terminów |

Przykładowe utworzenie zadania:

```bash
curl -X POST http://127.0.0.1:5000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Powtórzyć anatomię","subject":"Anatomia","priority":"high","status":"todo"}'
```

Najważniejsze odpowiedzi HTTP: `200` - operacja zakończona powodzeniem, `201` - utworzono rekord, `400` - nieprawidłowe dane lub filtr, `404` - nie znaleziono zasobu, `405` - niedozwolona metoda, `413` - przekroczono limit wielkości żądania, `500` - błąd serwera.

## 10. Model danych i przechowywanie

Główna tabela `tasks` zawiera identyfikator, nazwę zadania, przedmiot, opis, termin, priorytet, status oraz znaczniki czasu utworzenia i aktualizacji. Dozwolone wartości statusu i priorytetu są ograniczone również przez warunki `CHECK` w bazie. Data jest walidowana w backendzie w ścisłym formacie `YYYY-MM-DD` oraz sprawdzana pod kątem poprawności kalendarzowej.

Domyślna ścieżka bazy to `instance/studytrack.sqlite3`. Można ją zmienić zmienną środowiskową `STUDYTRACK_DATABASE`. Plik bazy zawiera dane użytkownika i nie powinien być udostępniany publicznie. Wykonuj kopię zapasową pliku przy zamkniętej aplikacji.

## 11. Walidacja i bezpieczeństwo

- backend sprawdza typ i długość pól, wymagany tytuł, format i poprawność daty oraz dozwolone wartości statusu i priorytetu;
- nieznane pola JSON są odrzucane;
- zapytania SQL korzystają z parametrów, wyszukiwanie wykorzystuje Unicode case-folding dla polskich znaków i escapuje znaki wieloznaczne `LIKE`;
- wielkość żądania jest ograniczona do 64 KiB;
- tekst zadań jest dodawany do DOM jako tekst, a nie interpretowany jako HTML;
- odpowiedzi zawierają m.in. CSP, `X-Content-Type-Options`, `X-Frame-Options` i `Referrer-Policy`;
- aplikacja domyślnie nasłuchuje wyłącznie na `127.0.0.1`.

**Ograniczenie:** projekt jest lokalnym, jednoosobowym planerem demonstracyjnym. Nie zawiera logowania, kont użytkowników ani separacji danych między użytkownikami. Nie należy wystawiać go bezpośrednio do publicznego Internetu ani traktować jako gotowego systemu produkcyjnego.

## 12. Testy automatyczne

Zainstaluj zależności deweloperskie i uruchom testy:

```bash
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

Zestaw zawiera 24 scenariusze testowe obejmujące m.in. stronę główną, endpoint kontrolny, nagłówki bezpieczeństwa, tworzenie i odczyt zadań, wartości domyślne, edycję i usuwanie, ścisłą walidację dat, limity i normalizację pól tekstowych, puste aktualizacje, nieznane pola, nieobiektowe dane JSON, filtry łączone, wyszukiwanie polskich znaków bez rozróżniania wielkości liter oraz znaków `%` i `_`, statystyki, limity żądań, odpowiedzi `404` i `405`, niezależność importu modułu oraz trwałość bazy pamięciowej. Testy korzystające z klienta API wykorzystują odrębne bazy SQLite tworzone w katalogach tymczasowych; osobny scenariusz sprawdza trwałość bazy pamięciowej.

Dodatkowe scenariusze testów ręcznych, w tym kontrola szerokości ekranu i obsługi klawiaturą, znajdują się w `CHECKLISTA_TESTOW.md`.

## 13. Prezentacja projektu

Karta zaliczenia wymaga regularnego prezentowania postępów podczas laboratoriów. Plik `POSTEPY.md` zawiera etapy, które należy odhaczać dopiero po ich rzeczywistym zaprezentowaniu. Przed oddaniem należy uzupełnić dane autora w sprawozdaniu, uruchomić testy w swoim środowisku, wykonać kontrolę ręczną i przesłać kompletne archiwum ZIP przez Wirtualny Dziekanat.
