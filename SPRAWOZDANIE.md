# Sprawozdanie z projektu semestralnego

**Przedmiot:** Technologie Internetowe  
**Nazwa projektu:** StudyTrack - planer zadań studenta  
**Autor:** ........................................................  
**Grupa:** ........................................................  
**Data:** ........................................................

## 1. Cel i przeznaczenie aplikacji

Celem projektu było zaprojektowanie i wykonanie autorskiej aplikacji internetowej wspierającej organizację nauki. StudyTrack pozwala gromadzić zadania, przypisywać im przedmioty i terminy, określać priorytet oraz kontrolować status realizacji. Aplikacja prezentuje statystyki, informuje o zadaniach po terminie i wyświetla najbliższe terminy.

## 2. Zastosowane języki i technologie

W projekcie wykorzystano trzy języki: **JavaScript**, **Python** i **SQL**. JavaScript obsługuje interakcje w przeglądarce i komunikację z API. Python wraz z Flask realizuje logikę serwerową i udostępnia endpointy REST. SQL służy do definiowania struktury danych, indeksów i wykonywania operacji na relacyjnej bazie SQLite. Dodatkowo zastosowano HTML5 do budowy struktury dokumentu oraz CSS3 do jego prezentacji i responsywności.

| Język / technologia | Zastosowanie | Pliki / elementy |
|---|---|---|
| JavaScript | Formularze, filtrowanie, komunikacja HTTP, aktualizacja widoków | `static/app.js` |
| Python | Backend, walidacja, logika aplikacji, REST API | `app.py` |
| SQL | Tabele, ograniczenia, indeksy i zapytania do danych | `schema.sql`, zapytania w `app.py` |
| HTML5 + CSS3 | Struktura i wygląd interfejsu | `templates/`, `static/style.css` |
| Flask + SQLite | Serwer aplikacji i lokalne przechowywanie danych | Biblioteka Flask, plik bazy SQLite |

## 3. Architektura systemu

Aplikacja ma architekturę klient-serwer. Warstwa frontendowa jest uruchamiana w przeglądarce. JavaScript wysyła żądania HTTP do backendu i wymienia dane w formacie JSON. Backend Flask odbiera żądania, waliduje dane, wykonuje parametryzowane zapytania SQL i zwraca odpowiedzi JSON. Dane są przechowywane w relacyjnej bazie SQLite.

**Przepływ danych:**

`Użytkownik -> HTML5/CSS3/JavaScript -> HTTP/JSON -> Python/Flask -> SQL -> SQLite`

W kodzie zastosowano fabrykę aplikacji `create_app()`. Pozwala ona tworzyć odrębne instancje aplikacji, np. z osobną bazą tymczasową na potrzeby testów. Samo zaimportowanie modułu `app.py` nie uruchamia serwera ani nie tworzy domyślnej bazy danych.

## 4. Funkcjonalności aplikacji

1. **Zarządzanie zadaniami** - tworzenie, edycja i usuwanie zadań oraz zmiana ich statusu.
2. **Organizacja nauki** - przypisywanie przedmiotu, terminu, opisu i jednego z trzech priorytetów.
3. **Wyszukiwanie i filtrowanie** - wyszukiwanie bez rozróżniania wielkości liter, także dla polskich znaków, w nazwie, przedmiocie i opisie oraz filtrowanie po statusie i priorytecie.
4. **Panel statystyk** - łączna liczba zadań, liczba zadań do wykonania, w trakcie, ukończonych oraz procent ukończenia.
5. **Kontrola terminów** - oznaczanie aktywnych zadań po terminie oraz wyświetlanie maksymalnie pięciu najbliższych terminów.
6. **Komunikaty interfejsu** - potwierdzenia operacji, błędy walidacji i informacja o stanie połączenia.

## 5. REST API

Frontend komunikuje się z backendem przez następujące endpointy:

| Metoda | Endpoint | Przeznaczenie |
|---|---|---|
| GET | `/api/health` | Sprawdzenie działania aplikacji i połączenia z bazą |
| GET | `/api/tasks` | Lista zadań; parametry `status`, `priority`, `q` |
| POST | `/api/tasks` | Utworzenie nowego zadania |
| PATCH | `/api/tasks/<id>` | Częściowa aktualizacja wskazanego zadania |
| DELETE | `/api/tasks/<id>` | Usunięcie wskazanego zadania |
| GET | `/api/stats` | Statystyki i najbliższe terminy |

Dane są przesyłane jako JSON. API zwraca standardowe kody HTTP: `200` dla poprawnego odczytu lub aktualizacji, `201` dla utworzenia rekordu, `400` dla nieprawidłowych danych, `404` dla nieistniejącego zasobu, `405` dla niedozwolonej metody oraz `413` po przekroczeniu limitu wielkości żądania.

## 6. Baza danych

Dane przechowywane są w lokalnej relacyjnej bazie SQLite. Główna tabela `tasks` zawiera:

| Pole | Znaczenie / ograniczenia |
|---|---|
| `id` | Klucz główny, identyfikator automatyczny |
| `title` | Wymagana nazwa, 1-100 znaków |
| `subject` | Przedmiot, maks. 60 znaków |
| `description` | Opis, maks. 500 znaków |
| `due_date` | Opcjonalna data `YYYY-MM-DD` |
| `priority` | `low`, `medium` lub `high` |
| `status` | `todo`, `in_progress` lub `done` |
| `created_at` | Data i czas utworzenia w UTC |
| `updated_at` | Data i czas ostatniej aktualizacji w UTC |

Plik `schema.sql` tworzy tabelę i indeksy. Ograniczenia `CHECK` chronią m.in. pola tekstowe, status i priorytet. Backend przeprowadza dodatkową walidację daty, w tym kontrolę poprawności kalendarzowej. Zapytania SQL używają parametrów, a nie konkatenacji wartości pochodzących od użytkownika.

## 7. Interfejs i responsywność

Widok główny zawiera statystyki, wyszukiwarkę, filtry, listę zadań, wskaźnik postępu i panel najbliższych terminów. Dodawanie i edycja odbywają się w oknie dialogowym. Arkusz CSS wykorzystuje układ siatki i punkty kontrolne dla różnych szerokości ekranu. Filtry oraz statusy zadań pozostają dostępne również na węższych ekranach; na telefonach metadane kart przechodzą do kolejnego wiersza. Poprawiono kontrast kolorów tekstu, widoczność fokusu klawiatury i wielkość najważniejszych obszarów aktywacji. Interfejs ma etykiety pól i opisy dostępne dla technologii asystujących.

Responsywność należy dodatkowo zweryfikować w przeglądarce na różnych rozdzielczościach, korzystając z `CHECKLISTA_TESTOW.md`.

## 8. Walidacja i bezpieczeństwo

Walidacja po stronie serwera obejmuje typy i długości pól, wymagany tytuł, dozwolone wartości statusu i priorytetu oraz dokładny format i poprawność kalendarzową daty. Nieznane pola JSON są odrzucane. Wyszukiwanie wykorzystuje Unicode case-folding, nie rozróżnia wielkości liter także dla polskich znaków i traktuje `%` oraz `_` jako znaki dosłowne, a nie symbole wieloznaczne zapytania `LIKE`. Wielkość żądania jest ograniczona do 64 KiB.

Frontend dodaje tekst zadań do DOM jako tekst, nie wykonuje go jako HTML. Odpowiedzi serwera zawierają nagłówki takie jak Content Security Policy, `X-Content-Type-Options`, `X-Frame-Options` i `Referrer-Policy`. Aplikacja domyślnie nasłuchuje na `127.0.0.1`.

**Ograniczenie bezpieczeństwa:** aplikacja jest lokalnym planerem jednoosobowym. Nie ma logowania, kont użytkowników ani separacji danych między użytkownikami. Nie jest przeznaczona do bezpośredniego udostępniania w publicznym Internecie.

## 9. Testowanie

W katalogu `tests/` znajduje się 24 scenariusze testów automatycznych API. Obejmują one stronę główną, endpoint kontrolny i nagłówki bezpieczeństwa, tworzenie i odczyt rekordów, wartości domyślne, edycję i usuwanie, ścisłą walidację dat, limity i normalizację pól tekstowych, puste aktualizacje, nieznane pola, nieobiektowe dane JSON, nieprawidłowe i łączone filtry, wyszukiwanie znaków specjalnych, statystyki i limit najbliższych terminów, limit wielkości żądania, odpowiedzi `404` i `405`, zachowanie fabryki aplikacji oraz trwałość bazy pamięciowej.

Testy API korzystają z odrębnych baz SQLite tworzonych w katalogach tymczasowych. Uruchomienie wymaga instalacji zależności deweloperskich:

```bash
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

Przed oddaniem należy uruchomić testy w środowisku docelowym i sprawdzić scenariusze ręczne z pliku `CHECKLISTA_TESTOW.md`.

## 10. Uruchomienie aplikacji

Wymagany jest Python 3.10 lub nowszy. Po rozpakowaniu archiwum należy otworzyć terminal w katalogu `StudyTrack`, utworzyć środowisko wirtualne, zainstalować pakiety z `requirements.txt` i uruchomić `python app.py`. Aplikacja jest dostępna pod adresem `http://127.0.0.1:5000`. Szczegółowe polecenia dla Windows i Linux/macOS znajdują się w `README.md`.

## 11. Podsumowanie i ograniczenia

StudyTrack realizuje podstawowy scenariusz pełnostackowej aplikacji internetowej: posiada frontend, backend REST API i relacyjną bazę danych. Wykorzystuje JavaScript, Python i SQL, wykonuje operacje CRUD, filtrowanie, walidację danych i prezentuje statystyki. Rozdzielenie warstw oraz testy API ułatwiają rozwój i kontrolę poprawności.

Projekt jest przeznaczony do demonstracji lokalnej. Dalszy rozwój mógłby objąć uwierzytelnianie, obsługę wielu użytkowników, eksport danych, powiadomienia i synchronizację kalendarza. Te funkcje nie są częścią obecnej wersji.
