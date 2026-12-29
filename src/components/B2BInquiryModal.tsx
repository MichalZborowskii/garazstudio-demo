import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { PLAN_OPTIONS } from './plans';
import type { PlanId } from './plans';
import { Choice, Modal, TextField } from './ui';
import { isValidEmail, isValidPhone } from './validation';

interface B2BInquiryModalProps {
  initialPlan: PlanId;
  onClose: () => void;
}

type Platform = 'wordpress' | 'other';
type FieldName = 'website' | 'firstName' | 'phone' | 'email' | 'consent';
type Errors = Partial<Record<FieldName, string>>;

const PLATFORM_OPTIONS: readonly { value: Platform; label: string }[] = [
  { value: 'wordpress', label: 'WordPress' },
  { value: 'other', label: 'Inny / nie wiem' },
];

export function B2BInquiryModal({ initialPlan, onClose }: B2BInquiryModalProps) {
  const [plan, setPlan] = useState(initialPlan);
  const [platform, setPlatform] = useState<Platform>('wordpress');
  const [values, setValues] = useState({ website: '', firstName: '', phone: '', email: '' });
  const [hasConsent, setHasConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [isDone, setIsDone] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const consentId = useId();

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

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const next: Errors = {};
    const website = values.website.trim();
    if (website && !/^\S+\.\S{2,}$/.test(website)) next.website = 'Wpisz adres, np. twojafirma.pl.';
    if (values.firstName.trim().length < 2) next.firstName = 'Wpisz imię.';
    if (!isValidPhone(values.phone)) next.phone = 'Wpisz 9 cyfr numeru telefonu.';
    if (!isValidEmail(values.email)) next.email = 'Sprawdź adres e-mail.';
    if (!hasConsent) next.consent = 'Bez tej zgody nie możemy się odezwać.';
    setErrors(next);
    if (Object.keys(next).length === 0) {
      setIsDone(true);
      return;
    }
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus());
  };

  if (isDone) {
    return (
      <Modal title="Formularz działa poprawnie" onClose={onClose} className="modal-inquiry">
        <div className="stack">
          <p role="status">
            To wersja pokazowa - zapytanie nie zostało wysłane na serwer. Po wdrożeniu trafi na Twój adres e-mail.
          </p>
          <button type="button" className="button button-dark" onClick={onClose}>
            Zamknij
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Zapytanie o wdrożenie" onClose={onClose} closeOnBackdrop={false} className="modal-inquiry">
      <form ref={formRef} className="stack" noValidate onSubmit={submit}>
        <Choice legend="Pakiet" columns={1} value={plan} options={PLAN_OPTIONS} onChange={setPlan} />
        <Choice legend="System strony" value={platform} options={PLATFORM_OPTIONS} onChange={setPlatform} />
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
          <TextField label="E-mail" type="email" autoComplete="email" {...bind('email')} />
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
        <button type="submit" className="button button-primary">
          Wyślij zapytanie
        </button>
      </form>
    </Modal>
  );
}
