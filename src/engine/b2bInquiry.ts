/** Zapytanie producenta o wdrożenie konfiguratora. */
export interface B2BInquiry {
  plan: string;
  setup: string;
  platform: string;
  website: string;
  firstName: string;
  phone: string;
  email: string;
}

export const inquirySubject = ({ plan }: B2BInquiry): string => `Zapytanie o wdrożenie GarażStudio: ${plan}`;

export function inquiryText(inquiry: B2BInquiry): string {
  return [
    'Dzień dobry,',
    '',
    'proszę o kontakt w sprawie wdrożenia konfiguratora GarażStudio.',
    '',
    `Pakiet: ${inquiry.plan} (${inquiry.setup})`,
    `System strony: ${inquiry.platform}`,
    `Adres strony: ${inquiry.website || 'nie podano'}`,
    `Imię: ${inquiry.firstName}`,
    `Telefon: ${inquiry.phone}`,
    `E-mail: ${inquiry.email}`,
    '',
    'Zgadzam się na kontakt telefoniczny i mailowy w sprawie oferty GarażStudio.',
  ].join('\n');
}

/** Bez adresu odbiorcy program pocztowy otwiera gotową wiadomość z pustym polem "Do". */
export function buildMailto(recipient: string, subject: string, body: string): string {
  // Programy pocztowe wymagają %20 zamiast "+" i końca wiersza CRLF.
  const encode = (value: string): string => encodeURIComponent(value.replace(/\r?\n/g, '\r\n'));
  return `mailto:${encodeURIComponent(recipient).replace(/%40/g, '@')}?subject=${encode(subject)}&body=${encode(body)}`;
}
