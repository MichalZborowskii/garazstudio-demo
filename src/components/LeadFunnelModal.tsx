import { useId, useState } from 'react';
import type { FormEvent, InputHTMLAttributes, ReactNode } from 'react';
import { buildEnhancedConversion, pushDataLayer, toE164 } from '../engine/analytics';
import { formatRange } from '../engine/format';
import { calculateLeadScore, estimateLeadMetrics } from '../engine/pricing';
import { MANUFACTURERS, SITE_LABELS, TIMING_LABELS, VOIVODESHIPS } from '../engine/types';
import type {
  GarageConfig,
  LeadPayload,
  PriceBreakdown,
  PurchaseTiming,
  SiteStatus,
  VoivodeshipId,
} from '../engine/types';
import { CheckIcon, PrintIcon } from './Icons';
import { PrintSheet } from './PrintSheet';
import { Choice, Modal } from './ui';

export interface LeadIntent {
  timing: PurchaseTiming;
  siteStatus: SiteStatus;
}

interface LeadFunnelModalProps {
  config: GarageConfig;
  price: PriceBreakdown;
  snapshot: string;
  hasYardPhoto: boolean;
  intent: LeadIntent;
  onIntentChange: (intent: LeadIntent) => void;
  onVoivodeshipChange: (voivodeship: VoivodeshipId) => void;
  onLead: (lead: LeadPayload) => void;
  onClose: () => void;
}

type Step = 1 | 2 | 3 | 'done';
type FieldName = 'postalCode' | 'firstName' | 'phone' | 'email' | 'consent' | 'code';
type Errors = Partial<Record<FieldName, string>>;

const DEMO_CODE = '1234';

const TIMING_OPTIONS = (Object.keys(TIMING_LABELS) as PurchaseTiming[]).map((value) => ({
  value,
  label: TIMING_LABELS[value],
}));
const SITE_OPTIONS = (Object.keys(SITE_LABELS) as SiteStatus[]).map((value) => ({
  value,
  label: SITE_LABELS[value],
}));

function formatPostalCode(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 5);
  return digits.length > 2 ? `${digits.slice(0, 2)}-${digits.slice(2)}` : digits;
}

function consentText(manufacturer: string): string {
  return `Zgadzam się, aby ${manufacturer} skontaktował się ze mną telefonicznie i mailowo w sprawie oferty na ten garaż. Zgodę mogę wycofać w każdej chwili.`;
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'onChange'> {
  label: string;
  error?: string | undefined;
  onValue: (value: string) => void;
}

function TextField({ label, error, onValue, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onValue(event.currentTarget.value)}
        {...input}
      />
      {error && (
        <p className="error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export function LeadFunnelModal({
  config,
  price,
  snapshot,
  hasYardPhoto,
  intent,
  onIntentChange,
  onVoivodeshipChange,
  onLead,
  onClose,
}: LeadFunnelModalProps) {
  const [step, setStep] = useState<Step>(1);
  const [postalCode, setPostalCode] = useState('');
  const [manufacturerId, setManufacturerId] = useState(MANUFACTURERS[0]?.id ?? '');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [hasConsent, setHasConsent] = useState(false);
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [lead, setLead] = useState<LeadPayload | null>(null);
  const consentId = useId();
  const voivodeshipId = useId();

  const manufacturer = MANUFACTURERS.find((m) => m.id === manufacturerId) ?? MANUFACTURERS[0];
  const consent = consentText(manufacturer?.name ?? '');

  /** Komunikat o błędzie znika, gdy użytkownik zaczyna poprawiać pole. */
  const clearError = (field: FieldName): void => {
    setErrors(({ [field]: _removed, ...rest }) => rest);
  };

  /** Zmiana odbiorcy unieważnia zgodę, bo dotyczyła innej, nazwanej firmy. */
  const selectManufacturer = (id: string): void => {
    setManufacturerId(id);
    setHasConsent(false);
  };

  const submitIntent = (event: FormEvent): void => {
    event.preventDefault();
    const next: Errors = {};
    if (!/^\d{2}-\d{3}$/.test(postalCode)) next.postalCode = 'Wpisz kod w formacie 00-000.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    pushDataLayer('lead_step_complete', {
      step: 1,
      timing: intent.timing,
      site_status: intent.siteStatus,
      voivodeship: config.voivodeship,
    });
    setStep(2);
  };

  const submitContact = (event: FormEvent): void => {
    event.preventDefault();
    const next: Errors = {};
    if (firstName.trim().length < 2) next.firstName = 'Wpisz imię.';
    if (!/^\+48[1-9]\d{8}$/.test(toE164(phone))) next.phone = 'Wpisz 9 cyfr numeru telefonu.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = 'Sprawdź adres e-mail.';
    if (!hasConsent) next.consent = 'Bez tej zgody producent nie może się odezwać.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    pushDataLayer('lead_step_complete', { step: 2, manufacturer: manufacturerId });
    setCode('');
    setStep(3);
  };

  const submitCode = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (code !== DEMO_CODE) {
      setErrors({ code: 'Kod się nie zgadza. Wpisz 1234.' });
      return;
    }
    setErrors({});
    const now = new Date();
    const { score, label } = calculateLeadScore({
      ...intent,
      totalGross: price.totalGross,
      smsVerified: true,
      hasYardPhoto,
    });
    const created: LeadPayload = {
      lead_id: `GS-${now.getTime().toString(36).toUpperCase()}`,
      created_at: now.toISOString(),
      mode: 'demo',
      contact: { first_name: firstName.trim(), phone: toE164(phone), email: email.trim() },
      location: { voivodeship: config.voivodeship, postal_code: postalCode },
      intent: { timing: intent.timing, site_status: intent.siteStatus, has_yard_photo: hasYardPhoto },
      recipient: { id: manufacturer?.id ?? '', name: manufacturer?.name ?? '' },
      consent: { phone_and_email_contact: true, text: consent, given_at: now.toISOString() },
      sms_verified: true,
      lead_score: score,
      lead_label: label,
      price: {
        range_low: price.rangeLow,
        range_high: price.rangeHigh,
        total_gross: price.totalGross,
        currency: 'PLN',
      },
      configuration: config,
    };
    setLead(created);
    setStep('done');
    onLead(created);
    pushDataLayer('lead_sms_verified', { lead_id: created.lead_id });
    const { event: eventName, ...payload } = await buildEnhancedConversion(
      created,
      estimateLeadMetrics(price.totalGross).exclusiveLeadPrice,
    );
    pushDataLayer(eventName, { ...payload, lead_score: score });
  };

  const summary: ReactNode = (
    <div className="lead-summary">
      {snapshot && <img src={snapshot} alt="Twój garaż, widok z przodu" width={1200} height={750} />}
      <p>
        <small>Orientacyjna cena brutto z transportem</small>
        <strong>{formatRange(price.rangeLow, price.rangeHigh)}</strong>
      </p>
    </div>
  );

  const title = step === 'done' ? 'Numer potwierdzony' : 'Wycena Twojego garażu';

  return (
    <Modal title={title} onClose={onClose} closeOnBackdrop={false} className="modal-lead">
      {step !== 'done' && (
        <p className="step-count" aria-live="polite">
          Krok {step} z 3
        </p>
      )}

      {step === 1 && (
        <form className="lead-form" noValidate onSubmit={submitIntent}>
          {summary}
          <div className="stack">
            <div className="pair">
              <div className="field">
                <label className="field-label" htmlFor={voivodeshipId}>
                  Województwo
                </label>
                <select
                  id={voivodeshipId}
                  value={config.voivodeship}
                  onChange={(event) => onVoivodeshipChange(event.currentTarget.value as VoivodeshipId)}
                >
                  {VOIVODESHIPS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <TextField
                label="Kod pocztowy"
                value={postalCode}
                error={errors.postalCode}
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="00-000"
                onValue={(value) => {
                  setPostalCode(formatPostalCode(value));
                  clearError('postalCode');
                }}
              />
            </div>
            <Choice
              legend="Kiedy chcesz kupić garaż?"
              columns={2}
              value={intent.timing}
              options={TIMING_OPTIONS}
              onChange={(timing) => onIntentChange({ ...intent, timing })}
            />
            <Choice
              legend="Podłoże pod garaż"
              value={intent.siteStatus}
              options={SITE_OPTIONS}
              onChange={(siteStatus) => onIntentChange({ ...intent, siteStatus })}
            />
            <button type="submit" className="button button-primary">
              Dalej: wybierz producenta
            </button>
          </div>
        </form>
      )}

      {step === 2 && (
        <form className="stack" noValidate onSubmit={submitContact}>
          <fieldset className="field">
            <legend className="field-label">Kto ma przygotować ofertę?</legend>
            <div className="makers">
              {MANUFACTURERS.map((option) => (
                <label key={option.id} className="maker">
                  <input
                    type="radio"
                    name="manufacturer"
                    checked={option.id === manufacturerId}
                    onChange={() => selectManufacturer(option.id)}
                  />
                  <span className="maker-face">
                    <b>{option.name}</b>
                    <small>{option.scope}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <TextField
            label="Imię"
            value={firstName}
            error={errors.firstName}
            autoComplete="given-name"
            onValue={(value) => {
              setFirstName(value);
              clearError('firstName');
            }}
          />
          <div className="pair">
            <TextField
              label="Telefon"
              type="tel"
              value={phone}
              error={errors.phone}
              autoComplete="tel"
              placeholder="600 000 000"
              onValue={(value) => {
                setPhone(value);
                clearError('phone');
              }}
            />
            <TextField
              label="E-mail"
              type="email"
              value={email}
              error={errors.email}
              autoComplete="email"
              onValue={(value) => {
                setEmail(value);
                clearError('email');
              }}
            />
          </div>
          <div className="consent">
            <input
              id={consentId}
              type="checkbox"
              checked={hasConsent}
              aria-invalid={errors.consent ? true : undefined}
              onChange={(event) => {
                setHasConsent(event.currentTarget.checked);
                clearError('consent');
              }}
            />
            <div>
              <label htmlFor={consentId}>{consent}</label>
              {errors.consent && <p className="error">{errors.consent}</p>}
            </div>
          </div>
          <p className="hint">
            Wizualizację i cenę masz bez tej zgody. Dane dostanie tylko {manufacturer?.name}, żeby przygotować ofertę.
          </p>
          <div className="cta-row">
            <button type="button" className="button" onClick={() => setStep(1)}>
              Wstecz
            </button>
            <button type="submit" className="button button-primary">
              Potwierdź numer
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form className="stack" noValidate onSubmit={(event) => void submitCode(event)}>
          <p>Kod SMS potwierdza, że numer {toE164(phone)} należy do Ciebie.</p>
          <p className="notice">Tryb demo: wpisz kod 1234. Żaden SMS nie został wysłany.</p>
          <TextField
            label="Kod SMS"
            className="code-input"
            value={code}
            error={errors.code}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            autoFocus
            onValue={(value) => {
              setCode(value.replace(/\D/g, '').slice(0, 4));
              clearError('code');
            }}
          />
          <div className="cta-row">
            <button type="button" className="button" onClick={() => setStep(2)}>
              Zmień dane
            </button>
            <button type="submit" className="button button-primary" disabled={code.length !== 4}>
              Sprawdź kod
            </button>
          </div>
        </form>
      )}

      {step === 'done' && lead && (
        <div className="lead-form">
          {summary}
          <div className="stack">
            <p className="confirmed">
              <CheckIcon />
              <span>
                To demo, więc danych nigdzie nie wysłaliśmy. Po wdrożeniu zgłoszenie trafi od razu do firmy{' '}
                {lead.recipient.name}.
              </span>
            </p>
            <dl className="score">
              <div>
                <dt>Punktacja</dt>
                <dd>{lead.lead_score} / 100</dd>
              </div>
              <div>
                <dt>Ocena</dt>
                <dd>{lead.lead_label}</dd>
              </div>
              <div>
                <dt>Numer</dt>
                <dd>{lead.lead_id}</dd>
              </div>
            </dl>
            <div className="cta-row">
              <button type="button" className="button" onClick={onClose}>
                Wróć do garażu
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  pushDataLayer('config_print', { lead_id: lead.lead_id });
                  window.print();
                }}
              >
                <PrintIcon />
                <span>Drukuj kartę (PDF)</span>
              </button>
            </div>
          </div>
          <details className="json-details">
            <summary>Dane zgłoszenia (JSON)</summary>
            <pre tabIndex={0}>{JSON.stringify(lead, null, 2)}</pre>
          </details>
          <PrintSheet config={lead.configuration} price={price} snapshot={snapshot} lead={lead} />
        </div>
      )}
    </Modal>
  );
}
