# GarażStudio - demo

Strona z konfiguratorem garaży blaszanych w 3D, przymiarką na zdjęciu działki i formularzem wyceny z kodem SMS.
Wersja pokazowa: wszystko działa w przeglądarce. Strona nie używa kluczy API i nie wysyła zdjęć, leadów ani SMS-ów.

## Uruchomienie

```bash
npm install
npm run dev        # podgląd lokalny
npm test           # testy reguł, cen i punktacji leada
npm run build      # kontrola typów i wersja produkcyjna w dist/
npm run preview    # podgląd wersji z dist/
```

## Co gdzie leży

- `src/engine/` - logika bez Reacta: typy, reguły (`rules.ts`), cena (`pricing.ts`), geometria, model 3D, tekstury, dataLayer.
- `src/components/` - sekcje strony, konfigurator, przymiarka, formularz i podgląd leada.
- `public/samples/` - przykładowe wizualizacje działek przed i po.
- `.github/workflows/deploy.yml` - publikacja na GitHub Pages.

## GitHub Pages

1. Wypchnij repozytorium `garazstudio-demo` na GitHub, gałąź `main`.
2. Wejdź w Settings > Pages i ustaw Source na "GitHub Actions".
3. Każdy push na `main` buduje stronę i publikuje folder `dist/`. Ręcznie uruchomisz to w zakładce Actions.

Strona działa pod adresem `https://<login>.github.io/garazstudio-demo/`. Vite buduje ją ze ścieżkami względnymi
(`base: './'`), więc ten sam build działa też na domenie głównej. W kodzie używaj stałej `SAMPLES_URL`, a nie ścieżek
od ukośnika.

## Własna domena

1. W Settings > Pages wpisz domenę w polu Custom domain.
2. Dla subdomeny (np. `www`) dodaj w DNS rekord CNAME na `<login>.github.io`. Dla domeny głównej dodaj rekordy A z dokumentacji GitHub Pages.
3. Gdy GitHub potwierdzi domenę, włącz "Enforce HTTPS". Bez HTTPS nie policzą się skróty SHA-256 do konwersji rozszerzonych.
4. W `index.html` zmień `og:image` na pełny adres z domeną. Facebook i LinkedIn nie czytają ścieżek względnych.

## Przed włączeniem reklam

1. Podłącz prawdziwą bramkę SMS. Kod `1234` działa tylko w wersji pokazowej.
2. Podłącz wysyłkę leada do CRM przez własny serwer. Kluczy nie trzymaj w kodzie strony.
3. Dodaj kontener GTM i baner zgód z Consent Mode v2. Tagi mogą ruszyć dopiero po wyborze użytkownika.
4. Dodaj politykę prywatności i pełną klauzulę zgody w `LeadFunnelModal.tsx`. Treść sprawdź z prawnikiem.
5. Podmień stawki `RATES` w `pricing.ts` na cennik producenta oraz `LEAD_ASSUMPTIONS` na dane z konta reklamowego.
6. Potwierdź listę producentów w `types.ts` i ich zgodę na użycie nazwy.
7. Ukryj przycisk "Podgląd leada (GTM)" w stopce i popraw odpowiedzi w sekcji pytań, które mówią o wersji pokazowej.
8. Usuń `noindex, nofollow` z `index.html`.
