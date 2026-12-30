import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { toE164 } from '../engine/analytics';
import { buildMailto, inquirySubject, inquiryText } from '../engine/b2bInquiry';
import type { B2BInquiry } from '../engine/b2bInquiry';
import { SubmitError, postJson } from '../engine/postJson';
import { CheckIcon, CopyIcon } from './Icons';
import { PLAN_OPTIONS, PLAN_SETUP } from './plans';
import type { PlanId } from './plans';
import { Choice, Modal, TextField } from './ui';
import { isValidEmail, isValidPhone } from './validation';

interface B2BInquiryModalProps {
  initialPlan: PlanId;
  onClose: () => void;
}

type FieldName = 'website' | 'firstName' | 'phone' | 'email' | 'consent';
type Errors = Partial<Record<FieldName, string>>;

const ENDPOINT = import.meta.env.VITE_B2B_ENDPOINT?.trim() ?? '';
const RECIPIENT = import.meta.env.VITE_B2B_EMAIL?.trim() ?? '';

const labelOf = <T extends string>(options: readonly { value: T; label: string }[], value: T): string =>
  options.find((option) => option.value === value)?.label ?? value;

/** Gotowa treść zapytania, gdy strona nie ma serwera, który by ją wysłał. */
function InquirySummary({ inquiry, onEdit }: { inquiry: B2BInquiry; onEdit: () => void }) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const textRef = useRef<HTMLPreElement>(null);
  const text = inquiryText(inquiry);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('copied');
    } catch {
      // Bez dostępu do schowka zaznaczamy treść, żeby wystarczyło ją skopiować.
      if (textRef.current) window.getSelection()?.selectAllChildren(textRef.current);
      setCopyStatus('failed');
    }
  };

  return (
    <div className="stack">
      <p role="status">
        Zapytanie nie zostało jeszcze wysłane. Wyślij je ze swojej poczty albo skopiuj treść.
        {!RECIPIENT && ' Adres odbiorcy wpisz w programie pocztowym.'}
      </p>
      <pre ref={textRef} className="inquiry-text" tabIndex={0}>
        {text}
      </pre>
      <div className="cta-row">
        <a className="button button-primary" href={buildMailto(RECIPIENT, inquirySubject(inquiry), text)}>
          Wyślij przez program pocztowy
        </a>
        <button type="button" className="button" onClick={() => void copy()}>
          <CopyIcon />
          <span aria-live="polite">
            {{ idle: 'Kopiuj treść zapytania', copied: 'Skopiowano treść', failed: 'Zaznaczono tekst - skopiuj go' }[copyStatus]}
          </span>
        </button>
      </div>
      <button type="button" className="text-button" onClick={onEdit}>
        Popraw dane
      </button>
    </div>
  );
}

export function B2BInquiryModal({ initialPlan, onClose }: B2BInquiryModalProps) {
  const [plan, setPlan] = useState(initialPlan);
  const [values, setValues] = useState({ website: '', firstName: '', phone: '', email: '' });
  const [hasConsent, setHasConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [stage, setStage] = useState<'form' | 'summary' | 'sent'>('form');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  /** Pułapka na boty. Człowiek nie widzi tego pola. */
  const [companyWebsiteTrap, setCompanyWebsiteTrap] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const consentId = useId();
  /** Okno otwarte z karty z reklamami. Zmiana pakietu w środku nie podmienia już tytułu. */
  const isAds = initialPlan === 'pro-ads';

  const clearError = (field: FieldName): void => {
    setErrors(({ [field]: _removed, ...rest }) => rest);
  };

  const bind = (field: keyof typeof values) => ({
    value: values[field],
    error: errors[field],
    onValue: (value: string): void => {
      setValues((current) => ({ ...current, [field]: value }));
      clearError(field);
    },
  });

  const inquiry: B2BInquiry = {
    plan: labelOf(PLAN_OPTIONS, plan),
    setup: PLAN_SETUP[plan],
    website: values.website.trim(),
    firstName: values.firstName.trim(),
    phone: toE164(values.phone),
    email: values.email.trim(),
  };

  const send = async (): Promise<void> => {
    if (companyWebsiteTrap) {
      // Pole mogło wypełnić też autouzupełnianie, więc człowiek dostaje drugą drogę zamiast fałszywego sukcesu.
      setSendError('Nie udało się wysłać zapytania automatycznie. Wyślij je ze swojej poczty.');
      return;
    }
    setIsSending(true);
    setSendError('');
    try {
      await postJson(ENDPOINT, { ...inquiry, subject: inquirySubject(inquiry), text: inquiryText(inquiry) });
      setStage('sent');
    } catch (error) {
      setSendError(error instanceof SubmitError ? error.message : 'Nie udało się wysłać zapytania. Spróbuj ponownie.');
    } finally {
      setIsSending(false);
    }
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const next: Errors = {};
    const website = values.website.trim();
    if (website && !/^\S+\.\S{2,}$/.test(website)) next.website = 'Wpisz adres, np. twojafirma.pl.';
    if (values.firstName.trim().length < 2) next.firstName = 'Wpisz imię.';
    if (!isValidPhone(values.phone)) next.phone = 'Wpisz 9 cyfr numeru telefonu.';
    if (values.email.trim() && !isValidEmail(values.email)) next.email = 'Sprawdź adres e-mail.';
    if (!hasConsent) next.consent = 'Bez tej zgody nie możemy się odezwać.';
    setErrors(next);
    if (Object.keys(next).length === 0) {
      if (ENDPOINT) void send();
      else setStage('summary');
      return;
    }
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus());
  };

  if (stage === 'summary') {
    return (
      <Modal title="Zapytanie gotowe do wysłania" onClose={onClose} closeOnBackdrop={false} className="modal-inquiry">
        <InquirySummary inquiry={inquiry} onEdit={() => setStage('form')} />
      </Modal>
    );
  }

  if (stage === 'sent') {
    return (
      <Modal title="Zapytanie wysłane" onClose={onClose} className="modal-inquiry">
        <div className="stack">
          <p className="confirmed" role="status">
            <CheckIcon />
            <span>Dziękujemy. Odezwiemy się telefonicznie albo mailowo na podane dane.</span>
          </p>
          <button type="button" className="button button-dark" onClick={onClose}>
            Zamknij
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={isAds ? 'Umów rozmowę o Ads' : 'Pokaż na moim cenniku'} onClose={onClose} closeOnBackdrop={false} className="modal-inquiry">
      <form ref={formRef} className="stack" noValidate onSubmit={submit}>
        <p className="modal-lead-text">
          {isAds
            ? 'Zostaw numer telefonu i adres strony. Oddzwonimy i omówimy konfigurator razem z reklamami Google i Meta.'
            : 'Zostaw numer telefonu i adres strony. Oddzwonimy i pokażemy, jak konfigurator zadziała z Twoją ofertą.'}
        </p>
        <Choice legend="Pakiet" columns={1} value={plan} options={PLAN_OPTIONS} onChange={setPlan} />
        <TextField
          label="Adres obecnej strony (opcjonalnie)"
          inputMode="url"
          autoComplete="url"
          placeholder="twojafirma.pl"
          {...bind('website')}
        />
        <TextField label="Imię" autoComplete="given-name" {...bind('firstName')} />
        <div className="pair">
          <TextField label="Telefon" type="tel" autoComplete="tel" placeholder="600 000 000" {...bind('phone')} />
          <TextField label="E-mail (opcjonalnie)" type="email" autoComplete="email" {...bind('email')} />
        </div>
        <div className="consent">
          <input
            id={consentId}
            type="checkbox"
            checked={hasConsent}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? `${consentId}-error` : undefined}
            onChange={(event) => {
              setHasConsent(event.currentTarget.checked);
              clearError('consent');
            }}
          />
          <div>
            <label htmlFor={consentId}>
              Zgadzam się na kontakt telefoniczny i mailowy w sprawie oferty GarażStudio. Zgodę mogę wycofać w każdej
              chwili.
            </label>
            {errors.consent && (
              <p className="error" id={`${consentId}-error`}>
                {errors.consent}
              </p>
            )}
          </div>
        </div>
        <div className="trap" aria-hidden="true">
          <label>
            Nie wypełniaj tego pola
            <input
              type="text"
              name="companyWebsiteTrap"
              tabIndex={-1}
              autoComplete="off"
              value={companyWebsiteTrap}
              onChange={(event) => setCompanyWebsiteTrap(event.currentTarget.value)}
            />
          </label>
        </div>
        {sendError && (
          <p className="send-error" role="alert">
            {sendError}
          </p>
        )}
        <button type="submit" className="button button-primary" disabled={isSending}>
          {isSending ? 'Wysyłanie...' : sendError ? 'Spróbuj ponownie' : ENDPOINT ? 'Wyślij zapytanie' : 'Przygotuj zapytanie'}
        </button>
        {sendError && (
          <button type="button" className="text-button" onClick={() => setStage('summary')}>
            Wyślij przez program pocztowy albo skopiuj treść
          </button>
        )}
      </form>
    </Modal>
  );
}
