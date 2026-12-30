=== GarażStudio Konfigurator 3D ===
Contributors: garazstudio
Tags: konfigurator, garaże, 3d, formularz, wycena
Requires at least: 5.8
Tested up to: 6.9
Requires PHP: 7.4
Stable tag: 1.0.0
License: Proprietary

Konfigurator garaży blaszanych 3D z przymiarką na zdjęciu działki, rzutem 2D i wysyłką zapytań na e-mail.

== Instalacja ==

1. Otwórz w kokpicie Wtyczki > Dodaj nową > Wyślij wtyczkę na serwer.
2. Wybierz plik garazstudio-wp.zip, zainstaluj go i włącz wtyczkę.
3. Otwórz Ustawienia > GarażStudio. Wpisz e-mail odbiorcy, nazwę firmy i cennik.
4. Wklej na podstronie shortcode: [garazstudio id="moja-firma"]
5. Wyślij testowe zapytanie i sprawdź, czy mail przyszedł z dwoma obrazami.

Wybierz szablon strony o pełnej szerokości. W kolumnie węższej niż 960 px konfigurator układa panel pod widokiem 3D.

== Tryb ceny ==

Domyślny tryb ustawisz w panelu. Dla jednej podstrony zmienisz go w shortcode:

* tryb-ceny="dokladna" - dokładna cena brutto
* tryb-ceny="widelki" - widełki +/- 5%
* tryb-ceny="ukryta" - bez kwoty, samo zapytanie

W trybie ukrytym wtyczka usuwa stawki, zanim wyśle stronę do przeglądarki. Jeśli ta sama strona ma też shortcode z widoczną ceną, stawki są w jej kodzie.

== Cennik JSON ==

Cena bazowa z tabeli rozmiarów (szerokość x długość w metrach, kwoty brutto):

{
  "accentColor": "#1B4B7A",
  "pricing": {
    "mode": "matrix",
    "matrix": { "3x5": 5200, "4x6": 6900, "6x5": 9800 },
    "rates": { "automationPerGate": 1400 }
  }
}

Kwoty wpisuj jako liczby, bez cudzysłowu i bez spacji. Brakujące stawki dodatków biorą wartości przykładowe, więc przed startem ustaw wszystkie. Transport do województw ma na razie stałe kwoty.

== Poczta ==

Maile wysyła funkcja wp_mail(). Jeśli nie dochodzą, skonfiguruj wysyłkę SMTP osobną wtyczką.

== Strona za Cloudflare lub innym proxy ==

Wtyczka przyjmuje do 10 zapytań na godzinę z jednego adresu IP. Za proxy wszyscy klienci mogą mieć ten sam adres. Dodaj wtedy w functions.php:

add_filter('garazstudio_client_ip', function ($ip) {
    return $_SERVER['HTTP_CF_CONNECTING_IP'] ?? $ip;
});

== Prywatność ==

Zdjęcie działki przetwarza przeglądarka klienta. Obraz przymiarki trafia do zapytania tylko wtedy, gdy klient wyśle wycenę z zakładki przymiarki. Zapytanie trafia na e-mail i opcjonalny webhook. Wtyczka nie zapisuje zapytań w bazie danych. Do limitu zgłoszeń trzyma przez godzinę skrót adresu IP.

== Changelog ==

= 1.0.0 =
* Pierwsza wersja.
