# GarażStudio

Konfigurator garaży blaszanych 3D dla producentów. Repozytorium zawiera trzy rzeczy:

1. Stronę sprzedażową z działającym demo (`npm run build`, folder `dist/`).
2. Widget `garazstudio-embed.js` na dowolną stronę, bez iframe (`npm run build:embed`).
3. Wtyczkę WordPress `garazstudio-wp.zip` z shortcode `[garazstudio]` (`npm run build:wp-plugin`).

Demo na stronie sprzedażowej działa w przeglądarce i nie wysyła zapytań. Widget z ustawionym `leadEndpoint`
i wtyczka WordPress wysyłają je naprawdę. Projekt nie używa kluczy API.

## Uruchomienie

```bash
npm install
npm run dev              # podgląd strony
npm test                 # testy
npm run build            # kontrola typów i strona w dist/
npm run build:embed      # dist-embed/garazstudio-embed.js i dist-embed/samples/
npm run build:wp-plugin  # widget i paczka dist-embed/garazstudio-wp.zip
```

Pakowanie wtyczki wymaga programu `zip` (jest w macOS i w większości dystrybucji Linuksa).

## Pakiety

| Pakiet | Abonament netto | Wdrożenie netto | Dla kogo |
| --- | --- | --- | --- |
| Start | 299 zł / mies. | 690 zł | Pierwszy konfigurator 3D, zapytania na e-mail |
| Pro | 499 zł / mies. | 1 190 zł | Wiaty i dodatki, pomiar reklam, webhook do CRM |
| Konfigurator + Klienci z Ads | wycena indywidualna | wycena indywidualna | Pakiet Pro z obsługą kampanii |

Karty zmienisz w `src/components/PricingSection.tsx`, a kwoty w formularzu w `src/components/plans.ts`.

Kod nie pilnuje pakietu. Wiatę i rąbek wyłączysz klientowi Start w `features`. Furtek i przeszkleń bram nie da się
jeszcze wyłączyć osobno.

## Instalacja na WordPressie

Wymagania: WordPress 5.8 i PHP 7.4 lub nowsze.

1. Uruchom `npm run build:wp-plugin`.
2. W kokpicie otwórz Wtyczki > Dodaj nową > Wyślij wtyczkę na serwer i wybierz `dist-embed/garazstudio-wp.zip`.
3. Włącz wtyczkę i otwórz Ustawienia > GarażStudio.
4. Wpisz e-mail odbiorcy, nazwę firmy, logo i cennik JSON. Webhook jest opcjonalny.
5. Wklej na podstronie shortcode `[garazstudio id="twoja-firma"]`. Wybierz szablon o pełnej szerokości.
6. Wyślij testowe zapytanie. Sprawdź, czy mail przyszedł z dwoma obrazami.

Tryb ceny ustawisz w panelu albo w shortcode, np. `tryb-ceny="widelki"`:

| Shortcode | JSON | Co widzi klient |
| --- | --- | --- |
| `dokladna` | `exact` | Dokładna cena brutto |
| `widelki` | `range` | Widełki +/- 5% |
| `ukryta` | `hidden` | "Wycena indywidualna" |

Po instalacji cena jest ukryta, żeby strona nie pokazała stawek przykładowych. W trybie ukrytym wtyczka usuwa
cennik z kodu strony.

Co robi serwer: sprawdza nonce, dane klienta i pułapkę na boty, przyjmuje do 10 zapytań na godzinę z jednego IP,
a ponowione zapytanie wysyła tylko raz. Zapytań nie zapisuje w bazie. Za Cloudflare dodaj filtr
`garazstudio_client_ip` z `readme.txt` wtyczki. Jeśli maile nie dochodzą, ustaw SMTP osobną wtyczką.

## Cennik

Wzór pliku: `public/tenants/demo.json`. Ten sam zapis wklejasz w panelu WordPressa.

```json
{
  "accentColor": "#1D4ED8",
  "features": { "carport": true, "standingSeam": false },
  "pricing": {
    "mode": "matrix",
    "matrix": { "3x5": 5200, "4x6": 6900, "6x5": 9800 },
    "rates": { "automationPerGate": 1400, "door90": 800 }
  }
}
```

- `pricing.mode`: `matrix` bierze cenę bazową z tabeli, `formula` liczy ją ze stawek.
- `pricing.matrix`: szerokość x długość w metrach i kwota brutto. Kwota to liczba bez cudzysłowu i spacji.
- Rozmiar spoza tabeli dostaje cenę najtańszego rozmiaru, w którym garaż się mieści. Garaż większy od całej tabeli
  przeliczamy proporcjonalnie po metrach kwadratowych.
- `pricing.rates`: ceny dachu, bram i dodatków. Pełna lista jest w `DEFAULT_RATES` w `src/engine/pricing.ts`.
  **Brakująca stawka bierze wartość przykładową, więc przed startem ustaw wszystkie.**
- Transport do województw ma stałe kwoty w `VOIVODESHIPS` w `src/engine/types.ts`. Producent ich nie zmieni w JSON.
- `features`: `carport`, `standingSeam`, `yardMatch`, `floorPlan2d`, `shareLink`, `doorsAndWindows`.

## Osadzenie HTML

Wgraj na serwer `garazstudio-embed.js` razem z folderem `samples/`, do jednego katalogu.

```html
<div data-garazstudio
     data-config-url="/garaz/firma.json"
     data-lead-endpoint="/api/zapytanie"></div>
<script src="/garaz/garazstudio-embed.js" defer></script>
```

| Atrybut | Znaczenie |
| --- | --- |
| `data-tenant` | Identyfikator producenta w danych zapytania |
| `data-config-url` | Plik JSON z ustawieniami |
| `data-price-mode` | `dokladna`, `widelki` albo `ukryta` |
| `data-lead-endpoint` | Adres, który przyjmuje zapytania. Bez niego widget działa pokazowo |
| `data-assets-base` | Folder z podfolderem `samples/`, gdy leży gdzie indziej niż skrypt |

Ustawienia możesz też podać w `window.GarazStudioConfig` albo wstawić widget w kodzie:
`GarazStudio.mount(element, { config, leadEndpoint, priceMode })`. Atrybuty elementu wygrywają z plikiem JSON.

- Strona z przyklejonym nagłówkiem: ustaw w CSS jego wysokość, np. `:root { --garazstudio-top: 80px; }`.
- Poza WordPressem tryb `ukryta` chowa kwoty, ale plik JSON jest publiczny. Nie wpisuj do niego poufnych stawek.

### Żądanie na `leadEndpoint`

`POST` z `Content-Type: application/json`. Sukces to dowolny kod 2xx. Inna domena musi zezwolić na żądanie w CORS.

| Pole | Zawartość |
| --- | --- |
| `website` | Pułapka na boty. Niepuste pole oznacza bota |
| `lead` | Kontakt, zgoda, lokalizacja, termin, ocena, cena i konfiguracja |
| `config_url` | Link, który odtwarza projekt |
| `summary` | Gotowe wiersze specyfikacji i ceny po polsku |
| `snapshot_png`, `floor_plan_png` | Obrazy jako `data:image/png;base64,...` |
| `floor_plan_svg` | Rzut 2D w SVG |

`snapshot_png` to widok 3D albo przymiarka na zdjęciu działki, gdy klient otworzył formularz z zakładki przymiarki. Całe żądanie ma od 2 do około 4 MB. Ponowienie po błędzie ma ten sam `lead.lead_id`. Dane sprawdzaj na serwerze.

## Pomiar

Widget wysyła zdarzenia do `window.dataLayer`. Tagi GA4, Google Ads i Meta Pixel ustawiasz w GTM na stronie producenta.
`generate_lead` pojawia się raz, dopiero gdy serwer przyjmie zapytanie. Jego wartość to cena brutto projektu
(brak przy ukrytej cenie). E-mail i telefon są skrótami SHA-256.
Bez `leadEndpoint` widget wysyła `demo_lead_preview`, więc demo nie zawyża konwersji.

## Strona sprzedażowa

Każdy push na `main` publikuje `dist/` na GitHub Pages (Settings > Pages > Source: "GitHub Actions"). Ścieżki są
względne (`base: './'`), więc ten sam build działa w podkatalogu i na własnej domenie.

Formularz "Pokaż na moim cenniku" czyta dwie zmienne z Settings > Secrets and variables > Actions > Variables:

- `VITE_B2B_ENDPOINT` - adres, który przyjmie zapytanie jako JSON.
- `VITE_B2B_EMAIL` - adres odbiorcy w wiadomości `mailto:`. Będzie widoczny w kodzie strony.

Bez endpointu formularz przygotowuje wiadomość do wysłania z poczty klienta i przycisk kopiowania.

Przed startem sprzedaży:

1. Ustaw co najmniej jedną z powyższych zmiennych.
2. Dodaj politykę prywatności, regulamin i dane firmy. Treść zgód sprawdź z prawnikiem.
3. Dodaj GTM i baner zgód z Consent Mode v2.
4. Podłącz domenę i wpisz jej pełny adres w `og:url`, `og:image` i `twitter:image` w `index.html`.
5. Usuń `noindex, nofollow` z `index.html`. Do tego czasu strona nie trafi do Google.

## Co gdzie leży

- `src/components/ConfiguratorApp.tsx` - cały konfigurator, wspólny dla strony i widgetu.
- `GarageViewport3D.tsx` i `YardVisualizer.tsx` ładują się dopiero przy konfiguratorze. Nie importuj `three`
  ani `textures.ts` w kodzie strony. Próbki kolorów bez `three` maluje `src/engine/finishPaint.ts`.
- `src/engine/photoUpload.ts` (wgrywanie i zmniejszanie zdjęć), `src/engine/saveImage.ts` (zapis PNG na telefonie).
- `src/embed.tsx`, `vite.embed.config.ts` - widget w Shadow DOM. `src/engine/shadowCss.ts` przerabia `styles.css`.
- `src/engine/` - logika: `rules.ts` (wymiary i kolizje), `layout.ts` (bramy i otwory), `pricing.ts` (cena),
  `tenantConfig.ts` (ustawienia producenta), `shareLink.ts` (link do projektu), `leadSubmission.ts` (wysyłka),
  `printIsolated.ts` (karta A4 w osobnej ramce, style w `src/print.css`).
- `wordpress/garazstudio-wp/` - kod wtyczki. Folder `assets/` powstaje z builda i nie jest w git.
- `tests/embed-isolation.html` - strona z agresywnymi stylami motywu do testu widgetu. Uruchom najpierw
  `npm run build:embed`, potem `python3 -m http.server` w katalogu projektu.
