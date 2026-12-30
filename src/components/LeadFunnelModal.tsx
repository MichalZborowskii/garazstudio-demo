import { useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { buildEnhancedConversion, pushDataLayer, toE164 } from '../engine/analytics';
import { PRICE_CAPTIONS, formatPrice } from '../engine/format';
import { submitLead } from '../engine/leadSubmission';
import { SubmitError } from '../engine/postJson';
import { PRINT_BLOCKED_MESSAGE, printProjectCard } from '../engine/printIsolated';
import { calculateLeadScore, toLeadPrice } from '../engine/pricing';
import type { TenantConfig } from '../engine/tenantConfig';
import { SITE_LABELS, TIMING_LABELS, VOIVODESHIPS } from '../engine/types';
import type {
  GarageConfig,
  LeadPayload,
  PriceBreakdown,
  PurchaseTiming,
  SiteStatus,
  VoivodeshipId,
} from '../engine/types';
import { CheckIcon, PrintIcon } from './Icons';
import type { Snapshot } from './snapshot';
import { Choice, Modal, TextField } from './ui';
import { isValidEmail, isValidPhone } from './validation';

export interface LeadIntent {
  timing: PurchaseTiming;
  siteStatus: SiteStatus;
}

interface LeadFunnelModalProps {
  config: GarageConfig;
  price: PriceBreakdown;
  tenant: TenantConfig;
  /** Link do projektu albo null, gdy producent go wyłączył. */
  projectUrl: string | null;
  snapshot: Snapshot;
  hasYardPhoto: boolean;
  intent: LeadIntent;
  onIntentChange: (intent: LeadIntent) => void;
  onVoivodeshipChange: (voivodeship: VoivodeshipId) => void;
  onLead: (lead: LeadPayload) => void;
  /** Zamyka okno i pokazuje maila oraz dane do CRM z tego zapytania. Tylko na stronie sprzedażowej. */
  onShowOutput?: (() => void) | undefined;
  /** Zamyka okno i otwiera zapytanie producenta o wdrożenie. Tylko na stronie sprzedażowej. */
  onOrderB2B?: (() => void) | undefined;
  onClose: () => void;
}

type Step = 1 | 2 | 3 | 'done';
type FieldName = 'postalCode' | 'firstName' | 'phone' | 'email' | 'consent' | 'code';
type Errors = Partial<Record<FieldName, string>>;

const DEMO_CODE = '1234';

const consentText = (recipient: string): string =>
  `Zgadzam się, aby firma ${recipient} skontaktowała się ze mną telefonicznie i mailowo w sprawie oferty na ten garaż. Zgodę mogę wycofać w każdej chwili.`;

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

/** Losowa końcówka rozdziela dwa zapytania wysłane w tej samej milisekundzie. */
function createLeadId(now: Date): string {
  const suffix = Math.floor(Math.random() * 36 ** 3).toString(36).padStart(3, '0');
  return `GS-${now.getTime().toString(36)}${suffix}`.toUpperCase();
}

export function LeadFunnelModal({
  config,
  price,
  tenant,
  projectUrl,
  snapshot,
  hasYardPhoto,
  intent,
  onIntentChange,
  onVoivodeshipChange,
  onLead,
  onShowOutput,
  onOrderB2B,
  onClose,
}: LeadFunnelModalProps) {
  const [step, setStep] = useState<Step>(1);
  const [postalCode, setPostalCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [hasConsent, setHasConsent] = useState(false);
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [lead, setLead] = useState<LeadPayload | null>(null);
  const [honeypot, setHoneypot] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [isPrintBlocked, setIsPrintBlocked] = useState(false);
  const isSendingRef = useRef(false);
  /** Ponowna wysyłka tych samych danych ma ten sam numer, więc serwer rozpozna powtórkę. */
  const attemptRef = useRef<{ key: string; leadId: string } | null>(null);
  const isLive = Boolean(tenant.leadEndpoint);
  const needsCode = tenant.requireDemoSms === true;
  const consentId = useId();
  /** Zapytanie dostaje tylko właściciel strony. */
  const recipient = { id: tenant.id, name: tenant.recipientLabel };
  const consent = consentText(recipient.name);
  const voivodeshipId = useId();

  /** Komunikat o błędzie znika, gdy użytkownik zaczyna poprawiać pole. */
  const clearError = (field: FieldName): void => {
    setErrors(({ [field]: _removed, ...rest }) => rest);
  };

  /** Skrót dla producenta, który ogląda demo. Prawdziwy formularz go nie ma. */
  const fillSample = (): void => {
    setPostalCode('00-950');
    setFirstName('Jan');
    setPhone('500 100 200');
    setEmail('test@example.com');
    setHasConsent(true);
    setErrors({});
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
    if (!isValidPhone(phone)) next.phone = 'Wpisz 9 cyfr numeru telefonu.';
    if (!isValidEmail(email)) next.email = 'Sprawdź adres e-mail.';
    if (!hasConsent) next.consent = 'Bez tej zgody producent nie może się odezwać.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    if (!sendError) pushDataLayer('lead_step_complete', { step: 2 });
    if (!needsCode) {
      void finish();
      return;
    }
    setCode('');
    setStep(3);
  };

  const submitCode = (event: FormEvent): void => {
    event.preventDefault();
    if (code !== DEMO_CODE) {
      setErrors({ code: 'Kod się nie zgadza. Wpisz 1234.' });
      return;
    }
    setErrors({});
    void finish();
  };

  const createLead = (): LeadPayload => {
    const now = new Date();
    // Kod 1234 niczego nie potwierdza, więc prawdziwe zapytanie nigdy nie udaje sprawdzonego numeru.
    const smsVerified = needsCode && !isLive;
    const { score, label } = calculateLeadScore({
      ...intent,
      totalGross: price.totalGross,
      smsVerified,
      hasYardPhoto,
    });
    const key = JSON.stringify([firstName, phone, email, postalCode, intent, config]);
    if (attemptRef.current?.key !== key) attemptRef.current = { key, leadId: createLeadId(now) };
    return {
      lead_id: attemptRef.current.leadId,
      created_at: now.toISOString(),
      mode: isLive ? 'live' : 'demo',
      contact: { first_name: firstName.trim(), phone: toE164(phone), email: email.trim() },
      location: { voivodeship: config.voivodeship, postal_code: postalCode },
      intent: { timing: intent.timing, site_status: intent.siteStatus, has_yard_photo: hasYardPhoto },
      recipient,
      consent: { phone_and_email_contact: true, text: consent, given_at: now.toISOString() },
      sms_verified: smsVerified,
      lead_score: score,
      lead_label: label,
      price: toLeadPrice(price, tenant.priceMode),
      project_url: projectUrl,
      configuration: config,
    };
  };

  /** Wysyła zapytanie, a w wersji pokazowej tylko je składa. Konwersję liczymy dopiero po sukcesie. */
  const finish = async (): Promise<void> => {
    if (isSendingRef.current) return;
    const created = createLead();
    if (isLive) {
      isSendingRef.current = true;
      setIsSending(true);
      setSendError('');
      try {
        await submitLead({ tenant, lead: created, price, snapshot: snapshot.url, honeypot });
      } catch (error) {
        const isKnown = error instanceof SubmitError;
        if (!isKnown) console.error('Nie udało się przygotować zapytania.', error);
        setSendError(isKnown ? error.message : 'Nie udało się wysłać zapytania. Spróbuj ponownie.');
        pushDataLayer('lead_send_error', { status: isKnown ? error.status : null });
        return;
      } finally {
        isSendingRef.current = false;
        setIsSending(false);
      }
    }
    setLead(created);
    setStep('done');
    onLead(created);
    if (created.sms_verified) pushDataLayer('lead_sms_verified', { lead_id: created.lead_id });
    // Wartością konwersji jest cena projektu, więc reklamy mogą szukać droższych garaży.
    const { event: eventName, ...payload } = await buildEnhancedConversion(created, created.price.total_gross);
    pushDataLayer(eventName, { ...payload, lead_score: created.lead_score });
  };

  const summary: ReactNode = (
    <div className="lead-summary">
      {snapshot.url && (
        <img src={snapshot.url} alt={snapshot.isYard ? 'Twój garaż na zdjęciu działki' : 'Twój garaż, widok z przodu'} />
      )}
      <p>
        <small>{PRICE_CAPTIONS[tenant.priceMode]}</small>
        <strong>{formatPrice(price, tenant.priceMode)}</strong>
      </p>
    </div>
  );

  const doneTitle = isLive ? 'Zapytanie wysłane' : 'Zapytanie gotowe';
  const title = step === 'done' ? doneTitle : 'Wycena Twojego garażu';
  const sendLabel = sendError ? 'Spróbuj ponownie' : 'Wyślij zapytanie';
  const sendStatus = sendError && (
    <p className="send-error" role="alert">
      {sendError}
    </p>
  );

  const sampleButton = !isLive && (
    <button type="button" className="text-button sample-button" onClick={fillSample}>
      Wypełnij przykładowe dane
    </button>
  );

  return (
    <Modal title={title} onClose={onClose} closeOnBackdrop={false} className="modal-lead">
      {step !== 'done' && (
        <p className="step-count" aria-live="polite">
          Krok {step} z {needsCode ? 3 : 2}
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
              Dalej: dane kontaktowe
            </button>
            {sampleButton}
          </div>
        </form>
      )}

      {step === 2 && (
        <form className="stack" noValidate onSubmit={submitContact}>
          {!isLive && (
            <p className="notice">
              Tryb pokazowy - nie wpisuj prawdziwych danych albo kliknij "Wypełnij przykładowe dane".
            </p>
          )}
          {sampleButton}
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
          <div className="trap" aria-hidden="true">
            <label>
              Nie wypełniaj tego pola
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(event) => setHoneypot(event.currentTarget.value)}
              />
            </label>
          </div>
          <p className="hint">
            {isLive ? (
              <>
                {tenant.priceMode === 'hidden' ? 'Wizualizację masz' : 'Wizualizację i cenę masz'} bez tej zgody. Dane
                dostanie tylko {recipient.name}, żeby przygotować ofertę.
                {snapshot.isYard && ' Do zapytania dołączymy obraz garażu na zdjęciu działki.'}
              </>
            ) : (
              'To tryb demo - dane nie są nigdzie wysyłane.'
            )}
          </p>
          {!needsCode && sendStatus}
          <div className="cta-row">
            <button type="button" className="button" disabled={isSending} onClick={() => setStep(1)}>
              Wstecz
            </button>
            <button type="submit" className="button button-primary" disabled={isSending}>
              {needsCode ? 'Potwierdź numer' : isSending ? 'Wysyłanie...' : sendLabel}
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form className="stack" noValidate onSubmit={submitCode}>
          <p>Kod SMS potwierdza, że numer {toE164(phone)} należy do Ciebie.</p>
          <p className="notice">
            Tryb demo: wpisz kod 1234. Żaden SMS nie został wysłany.
          </p>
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
          {sendStatus}
          <div className="cta-row">
            <button type="button" className="button" disabled={isSending} onClick={() => setStep(2)}>
              Zmień dane
            </button>
            <button type="submit" className="button button-primary" disabled={code.length !== 4 || isSending}>
              {isSending ? 'Wysyłanie...' : sendError ? 'Spróbuj ponownie' : 'Sprawdź kod'}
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
              <span role="status">
                {isLive
                  ? `Firma ${recipient.name} dostała Twoją konfigurację. Odezwie się telefonicznie albo mailowo.`
                  : 'To demo, więc danych nigdzie nie wysłaliśmy. Po wdrożeniu zapytanie trafi od razu na e-mail producenta lub do CRM.'}
              </span>
            </p>
            <dl className="score">
              <div>
                <dt>Numer zapytania</dt>
                <dd>{lead.lead_id}</dd>
              </div>
              <div>
                <dt>Telefon</dt>
                <dd>{lead.contact.phone}</dd>
              </div>
            </dl>
            {isPrintBlocked && (
              <p className="notice" role="alert">
                {PRINT_BLOCKED_MESSAGE}
              </p>
            )}
            <div className={`cta-row cta-stack${onOrderB2B ? '' : ' cta-single'}`}>
              <button
                type="button"
                className="button cta-full"
                onClick={() => {
                  const hasPrinted = printProjectCard({ config: lead.configuration, price, tenant, snapshot, lead });
                  setIsPrintBlocked(!hasPrinted);
                  if (hasPrinted) pushDataLayer('config_print', { lead_id: lead.lead_id });
                }}
              >
                <PrintIcon />
                <span>Drukuj kartę konfiguracji (PDF)</span>
              </button>
              <button
                type="button"
                className={onOrderB2B ? 'button' : 'button button-primary'}
                onClick={onShowOutput ?? onClose}
              >
                {onShowOutput ? 'Pokaż kartę dla handlowca' : 'Zamknij'}
              </button>
              {onOrderB2B && (
                <button type="button" className="button button-primary" onClick={onOrderB2B}>
                  Chcę taki konfigurator na swojej stronie
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
