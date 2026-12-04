# Checklista testów ręcznych - StudyTrack

Scenariusze do wykonania przed oddaniem projektu. Zaznaczaj po sprawdzeniu konkretnego zachowania w uruchomionej aplikacji.

## A. Uruchomienie i dostępność

- [ ] Aplikacja uruchamia się po wykonaniu instrukcji z README.md.
- [ ] Strona główna otwiera się pod adresem `http://127.0.0.1:5000`.
- [ ] Status połączenia zmienia się na „Połączono z aplikacją”.
- [ ] Odświeżenie przeglądarki nie usuwa zapisanych zadań.
- [ ] Po zatrzymaniu serwera interfejs pokazuje komunikat o braku połączenia.

## B. Zarządzanie zadaniami

- [ ] Można dodać zadanie z samym tytułem.
- [ ] Można dodać zadanie ze wszystkimi polami.
- [ ] Próba zapisania pustego tytułu jest odrzucana.
- [ ] Można edytować tytuł, przedmiot, opis, termin, priorytet i status.
- [ ] Można wyczyścić wcześniej ustawiony termin.
- [ ] Można oznaczyć zadanie jako ukończone i przywrócić je do planu.
- [ ] Usuwanie wymaga potwierdzenia.
- [ ] Zmiany aktualizują statystyki i listę terminów.

## C. Filtrowanie i terminy

- [ ] Wyszukiwanie znajduje zadania po nazwie.
- [ ] Wyszukiwanie znajduje zadania po przedmiocie i opisie.
- [ ] Filtr statusu działa.
- [ ] Filtr priorytetu działa także na wąskim ekranie.
- [ ] Znaki `%` i `_` w wyszukiwaniu są traktowane dosłownie.
- [ ] Zadanie z minionym terminem i statusem innym niż ukończone jest oznaczane jako przeterminowane.
- [ ] Ukończone zadanie z minionym terminem nie jest liczone jako przeterminowane.
- [ ] Lista najbliższych terminów nie pokazuje zadań ukończonych ani przeterminowanych.

## D. Responsywność i dostępność

- [ ] Widok jest czytelny przy szerokości 1440 px.
- [ ] Widok jest czytelny przy szerokości 1024 px.
- [ ] Widok jest czytelny przy szerokości 768 px.
- [ ] Widok jest czytelny przy szerokości 390 px.
- [ ] Widok nie wymaga poziomego przewijania przy szerokości 320-390 px.
- [ ] Wszystkie przyciski i pola formularza są dostępne z klawiatury.
- [ ] Fokus klawiatury jest wyraźnie widoczny.
- [ ] Okno formularza można zamknąć przyciskiem, tłem i klawiszem Escape.
- [ ] Etykiety pól formularza są powiązane z odpowiednimi kontrolkami.

## E. Testy automatyczne

- [ ] Zainstalowano zależności z `requirements-dev.txt`.
- [ ] Polecenie `python -m pytest -q` kończy się powodzeniem.
- [ ] W razie niepowodzenia zapisano komunikat błędu i usunięto przyczynę.

**Uwaga:** nie zaznaczaj punktu jako wykonanego wyłącznie na podstawie obecności funkcji w kodzie. Każdy punkt wymaga rzeczywistego sprawdzenia.
