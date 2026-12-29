# GarażStudio - demo B2B

Strona sprzedażowa konfiguratora garaży 3D dla producentów i właścicieli stron z garażami blaszanymi.
Odwiedzający testuje narzędzie na żywo, sprawdza sposób wdrożenia na WordPress i wybiera pakiet.
Wersja pokazowa: wszystko działa w przeglądarce. Strona nie używa kluczy API i nie wysyła zdjęć, zapytań ani SMS-ów.

## Układ strony

1. Pierwszy ekran: oferta, przejście do demo i do cennika.
2. Demo (`#demo`) w trzech zakładkach: konfigurator 3D, przymiarka na zdjęciu działki, podgląd maila i danych dla handlowca.
3. Wdrożenie (`#wdrozenie`): shortcode WordPress i kod HTML.
4. Przykładowe układy na działce (`#przyklady`).
5. Cennik (`#cennik`) i pytania techniczne (`#faq`).

## Pakiety

| Pakiet | Abonament netto | Wdrożenie netto | Dla kogo |
| --- | --- | --- | --- |
| Start | 299 zł / mies. | 990 zł | Pierwszy konfigurator 3D, zapytania na e-mail |
| Pro + Analityka Ads | 499 zł / mies. | 1 490 zł | Wiaty i dodatki, pomiar reklam, webhook do CRM |
| Pro + prowadzenie Ads | wycena indywidualna | wycena indywidualna | Pakiet Pro z obsługą kampanii |

Treść kart zmienisz w `src/components/PricingSection.tsx`, a nazwy pakietów w formularzu w `src/components/plans.ts`.

## Uruchomienie

```bash
npm install
npm run dev        # podgląd lokalny
npm test           # testy reguł, cen i punktacji zapytania
npm run build      # kontrola typów i wersja produkcyjna w dist/
npm run preview    # podgląd wersji z dist/
```

## Co gdzie leży

- `src/engine/` - logika bez Reacta: typy, reguły (`rules.ts`), cena (`pricing.ts`), geometria, model 3D, tekstury, dataLayer.
- `src/components/` - sekcje strony, konfigurator i przymiarka.
- `src/components/LeadFunnelModal.tsx` - formularz, który wypełnia klient producenta.
- `src/components/LeadOutputPreview.tsx` - mail, JSON i zdarzenia, które dostaje producent.
- `src/components/B2BInquiryModal.tsx` - zapytanie producenta o wdrożenie.
- `public/samples/` - przykładowe wizualizacje działek przed i po.
- `.github/workflows/deploy.yml` - publikacja na GitHub Pages.

## GitHub Pages

1. Wejdź w Settings > Pages i ustaw Source na "GitHub Actions".
2. Każdy push na `main` buduje stronę i publikuje folder `dist/`. Ręcznie uruchomisz to w zakładce Actions.

Vite buduje stronę ze ścieżkami względnymi (`base: './'`), więc ten sam build działa w podkatalogu i na własnej
domenie. W kodzie używaj stałej `SAMPLES_URL`, a nie ścieżek od ukośnika.

## Przed startem sprzedaży

1. Przygotuj wtyczkę WordPress ZIP i plik `embed.js`. Strona je opisuje, ale w tym repozytorium ich nie ma.
2. Zarejestruj domenę i serwer plików. Adres `cdn.garazstudio.pl` w przykładzie kodu jest poglądowy.
3. Podłącz wysyłkę z `B2BInquiryModal.tsx` na swój e-mail przez własny serwer i zmień komunikat o wersji pokazowej.
4. Potwierdź, że potrafisz dostarczyć wszystko z listy obu pakietów, w tym webhook, bramkę SMS i tryby ceny.
5. Dodaj politykę prywatności, regulamin i dane firmy. Treść zgód sprawdź z prawnikiem.
6. Dodaj GTM i baner zgód z Consent Mode v2. Tagi mogą ruszyć dopiero po wyborze użytkownika.
7. Podłącz domenę, włącz "Enforce HTTPS" i zmień `og:image` w `index.html` na jej pełny adres.
8. Usuń `noindex, nofollow` z `index.html` i notę o wersji pokazowej ze stopki.

## Przy wdrożeniu u producenta

1. Podmień stawki `RATES` w `pricing.ts` na cennik producenta, a `RECIPIENT` w `LeadFunnelModal.tsx` na nazwę jego firmy.
2. Podłącz bramkę SMS. Kod `1234` działa tylko w wersji pokazowej.
3. Podłącz wysyłkę zapytania na e-mail i webhook przez serwer. Kluczy nie trzymaj w kodzie strony.
4. Sprawdź pomiar: wartość zdarzenia `generate_lead` to cena brutto projektu, a e-mail i telefon są skrótami SHA-256.
