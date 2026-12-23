import { useEffect, useMemo, useState } from 'react';
import { PublicShell } from '@/components/PublicShell';
import {
  loadPublicPagesConfig, PageUnavailableError,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import { tx } from '@/i18n';
import {
  useStepForm, useJourneySubmit, useRecordSearch, useOccupancy,
  fieldText, fieldNumber, fieldLookup, fieldRef, refersTo,
  type JourneyRecord,
} from '@/lib/journey';
import { createPublicPort } from '@/lib/journey/publicPort';
import { IntentWizardShell, type WizardStep } from '@/components/blocks/IntentWizardShell';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { AvailabilityRangePicker } from '@/components/blocks/AvailabilityRangePicker';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';

const SLUG = 'rad-reservieren';
const DRAFT_KEY = 'rad-reservieren';

function priceText(n: number | null): string {
  return n == null ? '' : `${n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

function Wizard({ cfg, page }: { cfg: PublicPagesConfig; page: PublicPageConfig }) {
  const port = useMemo(() => createPublicPort(cfg, page), [cfg, page]);
  const [step, setStep] = useState(1);

  const f = useStepForm('ausleihen', {
    fields: [
      'abholstation', 'rad', 'abholtag', 'rueckgabetag',
      'kunde_vorname', 'kunde_nachname', 'kunde_telefon', 'kunde_email',
      'rueckgabestation',
    ],
    autoComplete: true,
    steps: {
      abholstation: 1, rad: 2, abholtag: 3, rueckgabetag: 3,
      kunde_vorname: 4, kunde_nachname: 4, kunde_telefon: 4, kunde_email: 4,
      rueckgabestation: 5,
    },
  });
  const abholstation = (f.get('abholstation') as string | null) ?? null;
  const radId = (f.get('rad') as string | null) ?? null;

  const stationen = useRecordSearch(port, 'stationen', {
    searchFields: ['stationsname', 'ort'],
    toItem: r => ({
      id: r.id,
      title: fieldText(r, 'stationsname'),
      subtitle: `${fieldText(r, 'strasse')} ${fieldText(r, 'hausnummer')}, ${fieldText(r, 'postleitzahl')} ${fieldText(r, 'ort')}`,
    }),
  });

  const raeder = useRecordSearch(port, 'raeder', {
    searchFields: ['radnummer'],
    where: (r: JourneyRecord) => fieldLookup(r, 'zustand')?.key === 'bereit' && refersTo(r, 'station', abholstation),
    toItem: (r: JourneyRecord) => {
      const typ = fieldLookup(r, 'typ')?.label ?? '';
      const stationName = stationen.labelOf(fieldRef(r, 'station') ?? '') ?? '';
      const preis = priceText(fieldNumber(r, 'tagespreis'));
      return {
        id: r.id,
        title: `${fieldText(r, 'radnummer')} · ${typ}`,
        subtitle: [preis ? `${preis} / ${tx('Tag')}` : '', stationName].filter(Boolean).join(' · '),
      };
    },
  });

  const occupancy = useOccupancy(port, 'ausleihen', { resource: radId });

  const submit = useJourneySubmit(
    port,
    [{ key: 'ausleihe', entity: 'ausleihen', form: f, primary: true }],
    { draftKey: DRAFT_KEY },
  );

  const steps: WizardStep[] = [
    { label: tx('Abholstation'), heading: tx('Wo möchtest du das Rad abholen?') },
    { label: tx('Rad'), heading: tx('Freies Rad wählen'), description: tx('Zur Auswahl stehen alle bereiten Räder an deiner Abholstation.') },
    { label: tx('Zeitraum'), heading: tx('Abhol- und Rückgabetag'), description: tx('Belegte Tage sind für dieses Rad nicht wählbar.') },
    { label: tx('Deine Daten') },
    { label: tx('Rückgabestation'), heading: tx('Wo gibst du das Rad zurück?') },
    { label: tx('Prüfen') },
  ];

  const pickStation = (key: 'abholstation' | 'rueckgabestation', id: string) => {
    if (key === 'abholstation' && id !== abholstation) {
      f.record('rad').onChange(null);
      f.range('abholtag', 'rueckgabetag').onChange({ from: null, to: null });
    }
    f.set(key, id, stationen.labelOf(id) ?? '');
  };

  const pickRad = (id: string) => {
    if (id !== radId) f.range('abholtag', 'rueckgabetag').onChange({ from: null, to: null });
    f.set('rad', id, raeder.labelOf(id) ?? '');
  };

  if (submit.result) {
    return (
      <SuccessStep
        result={submit.result}
        forms={[f]}
        title={tx('Dein Rad ist reserviert')}
        whatHappensNext={tx('Bitte hole das Rad am Abholtag an der gewählten Station ab.')}
        submit={submit}
        restartLabel={tx('Weiteres Rad reservieren')}
      />
    );
  }

  return (
    <IntentWizardShell
      steps={steps}
      currentStep={step}
      onStepChange={setStep}
      back={false}
      forms={[f]}
      draftKey={DRAFT_KEY}
    >
      {step === 1 && (
        <>
          <EntitySelectStep
            {...stationen.select}
            selectedId={abholstation}
            onSelect={id => pickStation('abholstation', id)}
          />
          <StepNav hideBack onNext={() => f.validate(['abholstation'])} nextStepLabel={tx('Rad')} />
        </>
      )}
      {step === 2 && (
        <>
          <Field form={f} name="rad" label={tx('Rad')}>
            <EntitySelectStep
              {...raeder.select}
              selectedId={radId}
              onSelect={pickRad}
              emptyText={tx('An dieser Station ist gerade kein Rad bereit. Wähle eine andere Station.')}
            />
          </Field>
          <StepNav onBack={() => setStep(1)} onNext={() => f.validate(['rad'])} nextStepLabel={tx('Zeitraum')} />
        </>
      )}
      {step === 3 && (
        <>
          <AvailabilityRangePicker
            {...f.range('abholtag', 'rueckgabetag', { blocked: occupancy.blocked, unit: 'days' })}
            unit="days"
          />
          <StepNav
            onBack={() => setStep(2)}
            onNext={() => f.validate(['abholtag', 'rueckgabetag'])}
            nextStepLabel={tx('Deine Daten')}
          />
        </>
      )}
      {step === 4 && (
        <>
          <div className="space-y-4">
            <Bound form={f} name="kunde_vorname" />
            <Bound form={f} name="kunde_nachname" />
            <Bound form={f} name="kunde_telefon" />
            <Bound form={f} name="kunde_email" />
          </div>
          <StepNav
            onBack={() => setStep(3)}
            onNext={() => f.validate(['kunde_vorname', 'kunde_nachname', 'kunde_telefon', 'kunde_email'])}
            nextStepLabel={tx('Rückgabestation')}
          />
        </>
      )}
      {step === 5 && (
        <>
          <EntitySelectStep
            {...stationen.select}
            selectedId={(f.get('rueckgabestation') as string | null) ?? null}
            onSelect={id => pickStation('rueckgabestation', id)}
          />
          <StepNav onBack={() => setStep(4)} onNext={() => f.validate(['rueckgabestation'])} nextStepLabel={tx('Prüfen')} />
        </>
      )}
      {step === 6 && (
        <>
          <SummaryStep
            forms={[f]}
            submit={submit}
            whatHappensNext={tx('Dein Rad wird für den gewählten Zeitraum reserviert.')}
          />
        </>
      )}
    </IntentWizardShell>
  );
}

export default function RadReservieren() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    loadPublicPagesConfig(SLUG)
      .then(c => {
        setCfg(c);
        setPage(c?.pages[SLUG] ?? null);
        setLoading(false);
      })
      .catch(e => {
        if (e instanceof PageUnavailableError) setUnavailable(true);
        setLoading(false);
      });
  }, []);

  if (loading || unavailable || !cfg || !page) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }

  return (
    <PublicShell title={tx('Rad reservieren')} description={tx('Wähle Station, Rad und Zeitraum — in wenigen Schritten reserviert.')}>
      <Wizard cfg={cfg} page={page} />
    </PublicShell>
  );
}
