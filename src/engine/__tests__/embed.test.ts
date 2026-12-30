import { describe, expect, it } from 'vitest';
import { accentStyle } from '../../components/accent';
import { buildMailto, inquirySubject, inquiryText } from '../b2bInquiry';
import type { B2BInquiry } from '../b2bInquiry';
import { describePrice } from '../describe';
import { mergeTenantSources, readDataset } from '../embedOptions';
import { calculatePrice } from '../pricing';
import { buildPrintDocument } from '../printIsolated';
import { APP_CLASS, toShadowCss } from '../shadowCss';
import { DEFAULT_TENANT, parsePriceMode, resolveTenantConfig } from '../tenantConfig';
import type { TenantConfig } from '../tenantConfig';
import { DEFAULT_CONFIG, samplePhotoUrl } from '../types';

const PAGE = 'https://producent.example/garaze/';

describe('ustawienia osadzenia w resolveTenantConfig', () => {
  it('przepuszcza adresy i token z wtyczki WordPress', () => {
    const embed = {
      leadEndpoint: 'https://producent.example/wp-json/garazstudio/v1/lead',
      nonce: 'a1b2c3d4e5',
      nonceUrl: 'https://producent.example/wp-json/garazstudio/v1/nonce',
      assetsBase: 'https://producent.example/wp-content/plugins/garazstudio-wp/assets/',
      requireDemoSms: true,
    };
    expect(resolveTenantConfig(embed)).toMatchObject(embed);
  });

  it('odrzuca adresy wykonujące kod i token ze znakami nagłówka', () => {
    const tenant = resolveTenantConfig({
      leadEndpoint: 'javascript:alert(1)',
      nonceUrl: '/wp-json/nonce',
      assetsBase: 'data:text/html,x',
      logoUrl: 'javascript:alert(1)',
      nonce: 'abc\r\nX-Zly: 1',
    });
    for (const key of ['leadEndpoint', 'nonceUrl', 'assetsBase', 'logoUrl', 'nonce'] as const) {
      expect(tenant).not.toHaveProperty(key);
    }
  });

  it('zna polskie nazwy trybu ceny, a literówka nie zmienia trybu', () => {
    expect(parsePriceMode('ukryta')).toBe('hidden');
    expect(parsePriceMode(' Widełki ')).toBe('range');
    expect(parsePriceMode('dokladna')).toBe('exact');
    expect(parsePriceMode('ukryte')).toBeUndefined();
    expect(parsePriceMode('constructor')).toBeUndefined();
    const raw = { priceMode: 'ukryta' } as unknown as Partial<TenantConfig>;
    expect(resolveTenantConfig(raw).priceMode).toBe('hidden');
  });
});

describe('łączenie ustawień widgetu', () => {
  it('atrybuty elementu wygrywają z JSON, a puste nic nie kasują', () => {
    const options = readDataset({ tenant: 'stal', priceMode: 'ukryta', leadEndpoint: '', nonce: '  ' });
    const merged = mergeTenantSources(
      [{ brandName: 'Baza', nonce: 'stary' }, undefined, { brandName: 'Stal', priceMode: 'exact', leadEndpoint: '/api/lead' }],
      options,
      PAGE,
    );
    expect(merged).toMatchObject({
      id: 'stal',
      brandName: 'Stal',
      priceMode: 'hidden',
      nonce: 'stary',
      leadEndpoint: 'https://producent.example/api/lead',
    });
  });

  it('czyta skrócony zapis data-garazstudio="id"', () => {
    expect(readDataset({ garazstudio: 'stal' }).tenant).toBe('stal');
    expect(readDataset({ garazstudio: '' }).tenant).toBeUndefined();
  });
});

describe('tryb hidden', () => {
  it('nie podaje żadnej kwoty w opisie ceny', () => {
    const price = calculatePrice(DEFAULT_CONFIG, DEFAULT_TENANT);
    const rows = describePrice(price, 'hidden');
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toMatch(/\d/);
    expect(JSON.stringify(describePrice(price, 'exact'))).toMatch(/\d/);
  });
});

describe('zapytanie producenta', () => {
  const inquiry: B2BInquiry = {
    plan: 'Konfigurator + Klienci z Ads',
    setup: '499 zł / mies.',
    website: '',
    firstName: 'Jan & Syn',
    phone: '600 100 200',
    email: 'jan@example.com',
  };

  it('koduje mailto tak, że znaki specjalne nie psują treści', () => {
    const body = inquiryText(inquiry);
    const url = buildMailto('biuro+www@example.com', inquirySubject(inquiry), body);
    expect(url.startsWith('mailto:biuro%2Bwww@example.com?subject=')).toBe(true);
    expect(url).not.toMatch(/[\s+]/);
    const query = new URL(url).searchParams;
    expect([...query.keys()]).toEqual(['subject', 'body']);
    expect(query.get('subject')).toBe('Zapytanie o wdrożenie GarażStudio: Konfigurator + Klienci z Ads');
    expect(query.get('body')).toBe(body.replace(/\n/g, '\r\n'));
  });

  it('bez adresu odbiorcy zostawia puste pole Do', () => {
    expect(buildMailto('', 'Temat', 'Treść')).toMatch(/^mailto:\?subject=Temat&body=/);
    expect(inquiryText(inquiry)).toContain('Adres strony: nie podano');
    expect(inquiryText({ ...inquiry, email: '' })).toContain('E-mail: nie podano');
  });
});

describe('kolor firmowy', () => {
  it('przelicza odcienie dla producenta, a domyślny zostawia arkuszowi stylów', () => {
    expect(accentStyle(DEFAULT_TENANT)).toBeUndefined();
    expect(accentStyle({ ...DEFAULT_TENANT, accentColor: '#0A7D32' })).toMatchObject({
      '--accent': '#0A7D32',
      '--accent-line': expect.stringContaining('#0A7D32'),
      '--on-accent': '#ffffff',
    });
    expect(accentStyle({ ...DEFAULT_TENANT, accentColor: '#FFD400' })).toMatchObject({ '--on-accent': '#111820' });
  });
});

describe('zasoby osadzenia', () => {
  it('bierze zdjęcia z assetsBase z ukośnikiem na końcu i bez niego', () => {
    const expected = 'https://cdn.example/assets/samples/yard-1-before.jpg';
    expect(samplePhotoUrl('yard-1', 'https://cdn.example/assets')).toBe(expected);
    expect(samplePhotoUrl('yard-1', 'https://cdn.example/assets/')).toBe(expected);
  });

  it('przenosi style do Shadow DOM', () => {
    const css = toShadowCss(':root {\n  --a: 1.5rem;\n}\nbody {\n  margin: 0;\n}\n@media (max-width: 640px) {\n  .x { gap: .5rem; }\n}');
    expect(css).toContain(`:host,\n.${APP_CLASS} {\n  --a: 24px;`);
    expect(css).toContain('@container garazstudio (max-width: 640px)');
    expect(css).toContain('gap: 8px');
    expect(css).not.toMatch(/^\s*(:root|body)\s*\{/m);
    expect(css).not.toMatch(/\drem\b/);
  });

  it('zabezpiecza tytuł karty do druku', () => {
    const html = buildPrintDocument('</title><script>', '<main>Karta</main>', 'main{}');
    expect(html).toContain('<title>&lt;/title&gt;&lt;script&gt;</title>');
    expect(html).toContain('<body><main>Karta</main></body>');
  });
});
