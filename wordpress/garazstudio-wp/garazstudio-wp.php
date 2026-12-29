<?php
/**
 * Plugin Name: GarażStudio Konfigurator 3D
 * Description: Konfigurator garaży blaszanych 3D w shortcode [garazstudio]. Wysyła zapytania na e-mail ze zrzutem 3D i rzutem 2D oraz na opcjonalny webhook.
 * Version: 1.0.0
 * Requires at least: 5.8
 * Requires PHP: 7.4
 * Author: GarażStudio
 * License: Proprietary
 * Text Domain: garazstudio-wp
 */

if (!defined('ABSPATH')) {
    exit;
}

const GARAZSTUDIO_VERSION = '1.0.0';
const GARAZSTUDIO_OPTION = 'garazstudio_settings';
const GARAZSTUDIO_PAGE = 'garazstudio';
const GARAZSTUDIO_MAX_LEADS_PER_HOUR = 10;
const GARAZSTUDIO_MAX_IMAGE_BYTES = 3 * 1024 * 1024;

/* ---------- Ustawienia ---------- */

/** Domyślnie cena jest ukryta, żeby strona nie pokazała stawek przykładowych, zanim ktoś wpisze cennik. */
function garazstudio_settings(): array
{
    $saved = get_option(GARAZSTUDIO_OPTION, []);

    return array_merge(
        [
            'recipient_email' => '',
            'brand_name' => '',
            'logo_url' => '',
            'webhook_url' => '',
            'price_mode' => 'ukryta',
            'tenant_json' => '',
        ],
        is_array($saved) ? $saved : []
    );
}

/** Zamienia polską lub angielską nazwę trybu na nazwę z konfiguratora. Nieznana nazwa daje null. */
function garazstudio_price_mode($value): ?string
{
    $modes = [
        'dokladna' => 'exact',
        'dokładna' => 'exact',
        'exact' => 'exact',
        'widelki' => 'range',
        'widełki' => 'range',
        'range' => 'range',
        'ukryta' => 'hidden',
        'hidden' => 'hidden',
    ];
    $key = is_string($value) ? strtolower(trim($value)) : '';

    return $modes[$key] ?? null;
}

/** Zwraca listę błędów w cenniku. Pusta lista oznacza poprawny JSON. */
function garazstudio_validate_tenant_json(string $json): array
{
    $data = json_decode($json, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        return ['Konfiguracja JSON ma błąd zapisu (' . json_last_error_msg() . '). Sprawdź przecinki, cudzysłowy i nawiasy.'];
    }
    if (!is_array($data) || strpos(ltrim($json), '{') !== 0) {
        return ['Konfiguracja JSON musi być obiektem w nawiasach { }.'];
    }

    $errors = [];
    $pricing = $data['pricing'] ?? [];
    if (!is_array($pricing)) {
        return ['Pole "pricing" musi być obiektem w nawiasach { }.'];
    }
    foreach (['rates', 'matrix'] as $table) {
        $amounts = $pricing[$table] ?? [];
        if (!is_array($amounts)) {
            $errors[] = sprintf('Pole "pricing.%s" musi być obiektem w nawiasach { }.', $table);
            continue;
        }
        foreach ($amounts as $key => $amount) {
            if ((!is_int($amount) && !is_float($amount)) || $amount < 0) {
                $errors[] = sprintf('Kwota "%s" w "pricing.%s" musi być liczbą bez cudzysłowu, np. 9800.', $key, $table);
            }
            if ($table === 'matrix' && !preg_match('/^\s*\d+([.,]\d+)?\s*x\s*\d+([.,]\d+)?\s*$/i', (string) $key)) {
                $errors[] = sprintf('Rozmiar "%s" w "pricing.matrix" zapisz jako szerokość x długość, np. "6x5".', $key);
            }
        }
    }
    if (($pricing['mode'] ?? '') === 'matrix' && empty($pricing['matrix'])) {
        $errors[] = 'Tryb "matrix" wymaga tabeli "pricing.matrix" z co najmniej jednym rozmiarem.';
    }

    return $errors;
}

function garazstudio_sanitize_settings($input): array
{
    $current = garazstudio_settings();
    $input = is_array($input) ? $input : [];

    $email = sanitize_email($input['recipient_email'] ?? '');
    if (($input['recipient_email'] ?? '') !== '' && !is_email($email)) {
        add_settings_error(GARAZSTUDIO_OPTION, 'email', 'Adres e-mail odbiorcy jest niepoprawny. Zostaje poprzedni.');
        $email = $current['recipient_email'];
    }

    $mode = $input['price_mode'] ?? '';
    $json = trim((string) ($input['tenant_json'] ?? ''));
    $errors = $json === '' ? [] : garazstudio_validate_tenant_json($json);
    if ($errors) {
        foreach (array_slice($errors, 0, 5) as $index => $error) {
            add_settings_error(GARAZSTUDIO_OPTION, 'json-' . $index, $error . ' Działa poprzednia wersja cennika.');
        }
        // Błędny tekst wraca do pola, żeby nie trzeba było wpisywać cennika od nowa.
        set_transient('garazstudio_draft_' . get_current_user_id(), $json, 10 * MINUTE_IN_SECONDS);
        $json = $current['tenant_json'];
    }

    return [
        'recipient_email' => $email,
        'brand_name' => sanitize_text_field($input['brand_name'] ?? ''),
        'logo_url' => esc_url_raw(trim((string) ($input['logo_url'] ?? '')), ['http', 'https']),
        'webhook_url' => esc_url_raw(trim((string) ($input['webhook_url'] ?? '')), ['http', 'https']),
        'price_mode' => in_array($mode, ['widelki', 'dokladna', 'ukryta'], true) ? $mode : 'ukryta',
        'tenant_json' => $json,
    ];
}

add_action('admin_init', static function (): void {
    register_setting('garazstudio', GARAZSTUDIO_OPTION, [
        'type' => 'array',
        'sanitize_callback' => 'garazstudio_sanitize_settings',
    ]);
});

add_action('admin_menu', static function (): void {
    add_options_page('GarażStudio', 'GarażStudio', 'manage_options', GARAZSTUDIO_PAGE, 'garazstudio_render_settings');
});

add_filter('plugin_action_links_' . plugin_basename(__FILE__), static function (array $links): array {
    $url = admin_url('options-general.php?page=' . GARAZSTUDIO_PAGE);
    array_unshift($links, '<a href="' . esc_url($url) . '">Ustawienia</a>');

    return $links;
});

function garazstudio_render_field(string $key, string $label, string $type, string $value, string $hint): void
{
    $id = 'garazstudio-' . $key;
    printf(
        '<tr><th scope="row"><label for="%1$s">%2$s</label></th><td><input class="regular-text" id="%1$s" type="%3$s" name="%4$s[%5$s]" value="%6$s"><p class="description">%7$s</p></td></tr>',
        esc_attr($id),
        esc_html($label),
        esc_attr($type),
        esc_attr(GARAZSTUDIO_OPTION),
        esc_attr($key),
        esc_attr($value),
        esc_html($hint)
    );
}

function garazstudio_render_settings(): void
{
    if (!current_user_can('manage_options')) {
        return;
    }
    $settings = garazstudio_settings();
    $draft_key = 'garazstudio_draft_' . get_current_user_id();
    $draft = get_transient($draft_key);
    delete_transient($draft_key);
    $modes = [
        'widelki' => 'Widełki cenowe',
        'dokladna' => 'Dokładna cena brutto',
        'ukryta' => 'Cena ukryta, samo zapytanie',
    ];
    ?>
    <div class="wrap">
        <h1>GarażStudio</h1>
        <p>Wklej shortcode <code>[garazstudio id="moja-firma"]</code> na podstronie z konfiguratorem. Tryb ceny zmienisz dla jednej podstrony parametrem <code>tryb-ceny="widelki"</code>, <code>"dokladna"</code> albo <code>"ukryta"</code>.</p>
        <?php if ($settings['tenant_json'] === '') : ?>
            <div class="notice notice-warning inline"><p>Nie wpisano cennika. Konfigurator liczy ceny ze stawek przykładowych, więc nie pokazuj ich klientom.</p></div>
        <?php endif; ?>
        <form action="options.php" method="post">
            <?php settings_fields('garazstudio'); ?>
            <table class="form-table" role="presentation">
                <?php
                garazstudio_render_field('recipient_email', 'E-mail odbiorcy zapytań', 'email', $settings['recipient_email'], 'Puste pole oznacza adres administratora strony: ' . get_option('admin_email'));
                garazstudio_render_field('brand_name', 'Nazwa firmy', 'text', $settings['brand_name'], 'Trafia do zgody na kontakt, na kartę PDF i do maila.');
                garazstudio_render_field('logo_url', 'Adres logo', 'url', $settings['logo_url'], 'Pełny adres pliku PNG lub JPG z biblioteki mediów. Logo jest na karcie PDF i w mailu.');
                garazstudio_render_field('webhook_url', 'Webhook CRM, Make lub Arkuszy Google', 'url', $settings['webhook_url'], 'Opcjonalnie. Każde zapytanie wysyłamy też na ten adres jako JSON, bez obrazów.');
                ?>
                <tr>
                    <th scope="row"><label for="garazstudio-price_mode">Domyślny tryb ceny</label></th>
                    <td>
                        <select id="garazstudio-price_mode" name="<?php echo esc_attr(GARAZSTUDIO_OPTION); ?>[price_mode]">
                            <?php foreach ($modes as $value => $label) : ?>
                                <option value="<?php echo esc_attr($value); ?>" <?php selected($settings['price_mode'], $value); ?>><?php echo esc_html($label); ?></option>
                            <?php endforeach; ?>
                        </select>
                        <p class="description">W trybie ukrytym stawki zostają na serwerze. W kodzie strony ich nie ma.</p>
                    </td>
                </tr>
                <tr>
                    <th scope="row"><label for="garazstudio-tenant_json">Cennik i opcje (JSON)</label></th>
                    <td>
                        <textarea id="garazstudio-tenant_json" class="large-text code" rows="16" spellcheck="false" name="<?php echo esc_attr(GARAZSTUDIO_OPTION); ?>[tenant_json]"><?php echo esc_textarea(is_string($draft) ? $draft : $settings['tenant_json']); ?></textarea>
                        <p class="description">Przykład: <code>{ "accentColor": "#C2410C", "pricing": { "mode": "matrix", "matrix": { "3x5": 5200, "6x5": 9800 } } }</code></p>
                    </td>
                </tr>
            </table>
            <?php submit_button('Zapisz ustawienia'); ?>
        </form>
    </div>
    <?php
}

/* ---------- Shortcode ---------- */

/**
 * Ustawienia, które wolno pokazać w kodzie strony. Lista pól jest zamknięta, więc e-mail odbiorcy,
 * webhook ani obce pola z JSON nie trafiają do przeglądarki.
 */
function garazstudio_public_config(string $id, ?string $requested_mode): array
{
    $settings = garazstudio_settings();
    $tenant = json_decode($settings['tenant_json'], true);
    $tenant = is_array($tenant) ? $tenant : [];
    $config = array_intersect_key($tenant, array_flip(['brandName', 'logoUrl', 'accentColor', 'recipientLabel', 'features', 'pricing']));

    // Bez parametru w shortcode wygrywa ustawienie ostrożniejsze: ukryta cena z panelu albo z JSON.
    $panel_mode = garazstudio_price_mode($settings['price_mode']) ?? 'hidden';
    $json_mode = garazstudio_price_mode($tenant['priceMode'] ?? null);
    $mode = $requested_mode ?? ($json_mode === 'hidden' ? 'hidden' : $panel_mode);

    $config['id'] = $id;
    $config['priceMode'] = $mode;
    if ($settings['brand_name'] !== '') {
        $config['brandName'] = $settings['brand_name'];
        $config['recipientLabel'] = $tenant['recipientLabel'] ?? $settings['brand_name'];
    }
    $config['brandName'] = $config['brandName'] ?? get_bloginfo('name');
    $config['recipientLabel'] = $config['recipientLabel'] ?? $config['brandName'];
    if ($settings['logo_url'] !== '') {
        $config['logoUrl'] = $settings['logo_url'];
    }
    if ($mode === 'hidden') {
        // Stawki i tabela rozmiarów zostają na serwerze. Konfigurator pokaże "Wycena indywidualna".
        unset($config['pricing']);
    }

    return $config + [
        'leadEndpoint' => rest_url('garazstudio/v1/lead'),
        'nonce' => wp_create_nonce('wp_rest'),
        'nonceUrl' => rest_url('garazstudio/v1/nonce'),
        'assetsBase' => plugins_url('assets/', __FILE__),
    ];
}

function garazstudio_shortcode($atts): string
{
    static $printed = [];

    $atts = shortcode_atts(['id' => 'moja-firma', 'tryb-ceny' => ''], $atts, 'garazstudio');
    $id = sanitize_key($atts['id']) ?: 'moja-firma';
    $config = garazstudio_public_config($id, garazstudio_price_mode($atts['tryb-ceny']));
    $mode = $config['priceMode'];

    // Skrypt dodajemy dopiero tutaj, więc podstrony bez shortcode go nie pobierają.
    wp_enqueue_script('garazstudio-embed', plugins_url('assets/garazstudio-embed.js', __FILE__), [], GARAZSTUDIO_VERSION, true);

    // Dwa shortcode z tym samym id: wersja bez cennika nie nadpisuje wersji z cennikiem.
    if (!isset($printed[$id]) || ($printed[$id] === 'hidden' && $mode !== 'hidden')) {
        $printed[$id] = $mode;
        wp_add_inline_script(
            'garazstudio-embed',
            sprintf(
                'window.GarazStudioConfigs=window.GarazStudioConfigs||{};window.GarazStudioConfigs[%s]=%s;',
                wp_json_encode($id),
                wp_json_encode($config, JSON_HEX_TAG | JSON_HEX_AMP)
            ),
            'before'
        );
    }

    return sprintf(
        '<div data-garazstudio data-tenant="%s" data-price-mode="%s" style="min-height:600px">Ładowanie konfiguratora 3D...</div>',
        esc_attr($id),
        esc_attr($mode)
    );
}
add_shortcode('garazstudio', 'garazstudio_shortcode');

/* ---------- Odbiór zapytań ---------- */

add_action('rest_api_init', static function (): void {
    register_rest_route('garazstudio/v1', '/lead', [
        'methods' => 'POST',
        'callback' => 'garazstudio_handle_lead',
        // Formularz wypełnia niezalogowany klient. Chronią go nonce, pułapka na boty i limit zgłoszeń.
        'permission_callback' => '__return_true',
    ]);
    register_rest_route('garazstudio/v1', '/nonce', [
        'methods' => 'GET',
        'callback' => static function (): WP_REST_Response {
            // Strona z pamięci podręcznej ma stary nonce. Konfigurator pobiera tu świeży i ponawia wysyłkę.
            $response = new WP_REST_Response(['nonce' => wp_create_nonce('wp_rest')]);
            $response->header('Cache-Control', 'no-store, no-cache, must-revalidate');

            return $response;
        },
        'permission_callback' => '__return_true',
    ]);
});

function garazstudio_error(string $code, string $message, int $status): WP_Error
{
    return new WP_Error('garazstudio_' . $code, $message, ['status' => $status]);
}

/** Adres klienta. Za Cloudflare lub innym proxy podmień go filtrem `garazstudio_client_ip`. */
function garazstudio_rate_key(): string
{
    $ip = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '';
    $ip = (string) apply_filters('garazstudio_client_ip', $ip);

    // W bazie zostaje tylko skrót, bez adresu IP.
    return 'garazstudio_rate_' . md5(wp_salt('nonce') . $ip);
}

/** Liczy zgłoszenia w oknie jednej godziny. Zwraca false po przekroczeniu limitu. */
function garazstudio_take_rate_slot(): bool
{
    $key = garazstudio_rate_key();
    $window = get_transient($key);
    if (!is_array($window) || $window['until'] <= time()) {
        $window = ['count' => 0, 'until' => time() + HOUR_IN_SECONDS];
    }
    if ($window['count'] >= GARAZSTUDIO_MAX_LEADS_PER_HOUR) {
        return false;
    }
    $window['count']++;
    set_transient($key, $window, max(1, $window['until'] - time()));

    return true;
}

/** Czyści dane z przeglądarki: tekst bez znaczników, ograniczona długość, głębokość i liczba pól. */
function garazstudio_clean($value, int $depth = 0)
{
    if (is_array($value)) {
        if ($depth >= 6) {
            return [];
        }
        $clean = [];
        foreach (array_slice($value, 0, 60, true) as $key => $entry) {
            $clean[is_int($key) ? $key : sanitize_text_field($key)] = garazstudio_clean($entry, $depth + 1);
        }

        return $clean;
    }
    if (is_string($value)) {
        return mb_substr(sanitize_text_field($value), 0, 1000);
    }

    return is_int($value) || is_float($value) || is_bool($value) ? $value : null;
}

/** Link do projektu tylko na tę stronę. Obcy adres w mailu do handlowca mógłby być pułapką. */
function garazstudio_project_url($value): string
{
    $url = is_string($value) && strlen($value) <= 8000 ? esc_url_raw($value, ['http', 'https']) : '';
    $host = static function (string $address): string {
        return (string) preg_replace('/^www\./', '', strtolower((string) wp_parse_url($address, PHP_URL_HOST)));
    };
    $own = [$host(home_url()), $host(site_url()), $host(rest_url())];

    return $url !== '' && in_array($host($url), $own, true) ? $url : '';
}

/** Wiersze "nazwa, wartość" przygotowane przez konfigurator. */
function garazstudio_rows($rows): array
{
    $clean = [];
    foreach (array_slice(is_array($rows) ? $rows : [], 0, 60) as $row) {
        if (is_array($row) && isset($row[0], $row[1]) && is_string($row[0]) && is_string($row[1])) {
            $clean[] = [garazstudio_clean($row[0]), garazstudio_clean($row[1])];
        }
    }

    return $clean;
}

/** Zapisuje obraz PNG do pliku tymczasowego. Zwraca ścieżkę albo null, gdy to nie jest poprawny PNG do 3 MB. */
function garazstudio_write_png($data_url, string $name): ?string
{
    $prefix = 'data:image/png;base64,';
    if (!is_string($data_url) || strpos($data_url, $prefix) !== 0) {
        return null;
    }
    // Długość sprawdzamy przed dekodowaniem, żeby duży tekst nie zajął pamięci.
    if (strlen($data_url) > (int) (GARAZSTUDIO_MAX_IMAGE_BYTES * 4 / 3) + 100) {
        return null;
    }
    $binary = base64_decode(substr($data_url, strlen($prefix)), true);
    if ($binary === false || strlen($binary) > GARAZSTUDIO_MAX_IMAGE_BYTES || strncmp($binary, "\x89PNG\r\n\x1a\n", 8) !== 0) {
        return null;
    }
    $size = @getimagesizefromstring($binary);
    if (!$size || $size[2] !== IMAGETYPE_PNG) {
        return null;
    }

    require_once ABSPATH . 'wp-admin/includes/file.php';
    $temp = wp_tempnam($name);
    if (!$temp) {
        return null;
    }
    // Skrzynka pocztowa rozpoznaje załącznik po rozszerzeniu, a wp_tempnam() daje .tmp.
    $path = preg_replace('/\.tmp$/', '', $temp) . '.png';
    if (@file_put_contents($temp, $binary) === false || !@rename($temp, $path)) {
        @unlink($temp);

        return null;
    }

    return $path;
}

function garazstudio_table(string $title, array $rows): string
{
    $html = '<h2 style="margin:24px 0 8px;font-size:16px;color:#101214">' . esc_html($title) . '</h2><table style="width:100%;border-collapse:collapse;font-size:14px">';
    foreach ($rows as $row) {
        $html .= sprintf(
            '<tr><td style="padding:7px 16px 7px 0;border-bottom:1px solid #E2E4E8;color:#4B525C;width:180px;vertical-align:top">%s</td><td style="padding:7px 0;border-bottom:1px solid #E2E4E8;color:#101214">%s</td></tr>',
            esc_html($row[0]),
            esc_html($row[1])
        );
    }

    return $html . '</table>';
}

function garazstudio_mail_html(array $lead, array $specification, array $price, string $url, array $images): string
{
    $settings = garazstudio_settings();
    $timing = ['within30' => 'Do 30 dni', 'months1to3' => '1-3 miesiące', 'months3to6' => '3-6 miesięcy', 'browsing' => 'Tylko sprawdzam'];
    $site = ['ready' => 'Gotowe', 'planned' => 'W planach', 'none' => 'Brak'];
    $contact = [
        ['Imię', $lead['contact']['first_name']],
        ['Telefon', $lead['contact']['phone']],
        ['E-mail', $lead['contact']['email']],
        ['Kod pocztowy', (string) ($lead['location']['postal_code'] ?? '')],
        ['Termin zakupu', $timing[$lead['intent']['timing'] ?? ''] ?? 'nie podano'],
        ['Podłoże', $site[$lead['intent']['site_status'] ?? ''] ?? 'nie podano'],
        ['Ocena zapytania', sprintf('%s (%d/100)', $lead['lead_label'] ?? '', (int) ($lead['lead_score'] ?? 0))],
    ];

    $html = '<div style="max-width:680px;margin:0 auto;font-family:Arial,sans-serif;color:#101214">';
    if ($settings['logo_url'] !== '') {
        $html .= '<img src="' . esc_url($settings['logo_url']) . '" alt="" style="max-width:180px;max-height:60px">';
    }
    $html .= '<h1 style="font-size:20px">Nowe zapytanie z konfiguratora</h1>';
    $html .= garazstudio_table('Klient', $contact);
    $html .= garazstudio_table('Garaż', $specification);
    $html .= garazstudio_table('Cena brutto', $price);
    if ($url !== '') {
        $html .= '<p style="margin:24px 0"><a href="' . esc_url($url) . '" style="display:inline-block;padding:12px 18px;background:#C2410C;color:#FFFFFF;text-decoration:none">Otwórz ten garaż w 3D</a></p>';
    }
    if ($images) {
        $html .= '<p style="font-size:14px">W załączniku: ' . esc_html(implode(', ', array_keys($images))) . '.</p>';
    }
    $html .= '<p style="font-size:12px;color:#4B525C">Numer: ' . esc_html($lead['lead_id']) . '<br>Zgoda klienta: ' . esc_html($lead['consent']['text'] ?? '') . '</p>';

    return $html . '</div>';
}

/** @return WP_REST_Response|WP_Error */
function garazstudio_handle_lead(WP_REST_Request $request)
{
    // Pułapkę sprawdzamy pierwszą. Bot dostaje zwykłą odpowiedź i nie wie, że zapytanie przepadło.
    $body = $request->get_json_params();
    $body = is_array($body) ? $body : [];
    if (!empty($body['website'])) {
        return new WP_REST_Response(['ok' => true]);
    }
    if (!wp_verify_nonce((string) $request->get_header('X-WP-Nonce'), 'wp_rest')) {
        return garazstudio_error('nonce', 'Strona była otwarta zbyt długo. Odśwież ją i wyślij zapytanie jeszcze raz.', 403);
    }

    $lead = garazstudio_clean($body['lead'] ?? null);
    $contact = is_array($lead) && is_array($lead['contact'] ?? null) ? $lead['contact'] : [];
    $name = is_string($contact['first_name'] ?? null) ? $contact['first_name'] : '';
    $phone = is_string($contact['phone'] ?? null) ? $contact['phone'] : '';
    $email = sanitize_email(is_string($contact['email'] ?? null) ? $contact['email'] : '');
    if (mb_strlen($name) < 2 || mb_strlen($name) > 80) {
        return garazstudio_error('name', 'Wpisz imię.', 400);
    }
    if (!preg_match('/^\+?\d{9,15}$/', (string) preg_replace('/[\s()-]/', '', $phone))) {
        return garazstudio_error('phone', 'Sprawdź numer telefonu.', 400);
    }
    if (!is_email($email)) {
        return garazstudio_error('email', 'Sprawdź adres e-mail.', 400);
    }
    if (empty($lead['consent']['phone_and_email_contact'])) {
        return garazstudio_error('consent', 'Zaznacz zgodę na kontakt.', 400);
    }

    $lead_id = (string) preg_replace('/[^A-Z0-9-]/', '', strtoupper(is_string($lead['lead_id'] ?? null) ? $lead['lead_id'] : ''));
    $lead_id = $lead_id !== '' ? substr($lead_id, 0, 40) : 'GS-' . strtoupper(wp_generate_password(10, false));
    // Klient po zerwanym połączeniu wysyła to samo zapytanie drugi raz. Handlowiec dostaje jeden mail.
    $sent_key = 'garazstudio_sent_' . md5($lead_id . $email);
    if (get_transient($sent_key)) {
        return new WP_REST_Response(['ok' => true, 'lead_id' => $lead_id]);
    }
    if (!garazstudio_take_rate_slot()) {
        return garazstudio_error('rate', 'Z tego połączenia przyszło już dużo zapytań. Spróbuj ponownie za godzinę albo zadzwoń.', 429);
    }

    $url = garazstudio_project_url($body['config_url'] ?? '');
    $lead['lead_id'] = $lead_id;
    $lead['contact'] = ['first_name' => $name, 'phone' => $phone, 'email' => $email];
    $lead['project_url'] = $url;
    foreach (['location', 'intent', 'consent', 'price', 'configuration'] as $key) {
        $lead[$key] = is_array($lead[$key] ?? null) ? $lead[$key] : [];
    }
    $lead['lead_label'] = is_string($lead['lead_label'] ?? null) ? $lead['lead_label'] : '';

    $summary = is_array($body['summary'] ?? null) ? $body['summary'] : [];
    $specification = garazstudio_rows($summary['specification'] ?? []);
    $is_hidden = ($lead['price']['display_mode'] ?? 'hidden') === 'hidden';
    $price = $is_hidden
        ? [['Tryb ukryty', 'Klient nie widział ceny. Przygotuj wycenę z własnego cennika.']]
        : garazstudio_rows($summary['price'] ?? []);

    $config = $lead['configuration'];
    $subject = sprintf(
        'Zapytanie o garaż %s x %s m - %s (%s)',
        is_scalar($config['width'] ?? null) ? str_replace('.', ',', (string) $config['width']) : '?',
        is_scalar($config['length'] ?? null) ? str_replace('.', ',', (string) $config['length']) : '?',
        $name,
        $lead_id
    );

    $images = [];
    try {
        foreach (['zrzut 3D' => ['snapshot_png', 'garaz-3d-' . $lead_id], 'rzut 2D' => ['floor_plan_png', 'rzut-2d-' . $lead_id]] as $label => $image) {
            $path = garazstudio_write_png($body[$image[0]] ?? null, $image[1]);
            if ($path !== null) {
                $images[$label] = $path;
            }
        }
        $settings = garazstudio_settings();
        $recipient = $settings['recipient_email'] !== '' ? $settings['recipient_email'] : get_option('admin_email');
        $is_mailed = wp_mail(
            $recipient,
            $subject,
            garazstudio_mail_html($lead, $specification, $price, $url, $images),
            ['Content-Type: text/html; charset=UTF-8', 'Reply-To: ' . $email],
            array_values($images)
        );
    } finally {
        foreach ($images as $path) {
            @unlink($path);
        }
    }

    $is_hooked = garazstudio_send_webhook($settings['webhook_url'], [
        'lead' => $lead,
        'config_url' => $url,
        'summary' => ['specification' => $specification, 'price' => $price],
        'has_snapshot' => isset($images['zrzut 3D']),
        'has_floor_plan' => isset($images['rzut 2D']),
    ]);

    // Wystarczy jedna działająca droga. Błąd pokazujemy tylko wtedy, gdy zapytanie naprawdę nie dotarło.
    if (!$is_mailed && !$is_hooked) {
        return garazstudio_error('delivery', 'Nie udało się wysłać zapytania. Spróbuj ponownie za chwilę albo zadzwoń.', 500);
    }
    set_transient($sent_key, 1, HOUR_IN_SECONDS);

    return new WP_REST_Response(['ok' => true, 'lead_id' => $lead_id]);
}

function garazstudio_send_webhook(string $url, array $payload): bool
{
    if ($url === '') {
        return false;
    }
    $response = wp_remote_post($url, [
        'timeout' => 5,
        'headers' => ['Content-Type' => 'application/json; charset=utf-8'],
        'body' => wp_json_encode($payload),
    ]);
    $status = is_wp_error($response) ? 0 : (int) wp_remote_retrieve_response_code($response);
    $is_ok = $status >= 200 && $status < 300;
    if (!$is_ok) {
        error_log('GarażStudio: webhook nie przyjął zapytania, kod ' . $status . '.');
    }

    return $is_ok;
}

/* ---------- Usunięcie wtyczki ---------- */

function garazstudio_uninstall(): void
{
    delete_option(GARAZSTUDIO_OPTION);
}
register_uninstall_hook(__FILE__, 'garazstudio_uninstall');
