/**
 * Ausleihe anlegen — 4-Schritt-Wizard.
 * Steps: 1) Abholstation & Zeitraum → 2) freies Rad wählen → 3) Kundendaten → 4) Rückgabestation → Prüfen & anlegen.
 * Reads: stationen, raeder, ausleihen (Belegung). Writes: ausleihen (Status fest „reserviert“).
 * Composes: IntentWizardShell, EntitySelectStep, AvailabilityRangePicker, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useRef, useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { AvailabilityRangePicker } from '@/components/blocks/AvailabilityRangePicker';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import {
  fieldText, fieldLookup, fieldNumber, fieldDate,
  useOccupancy, occupancyFor, periodIsFree, type JourneyRecord,
} from '@/lib/journey';
import { useAusleiheAnlegenFlow } from '@/lib/journey/flows/AusleiheAnlegen';
import { formatCurrency } from '@/lib/formatters';
import { tx } from '@/i18n';

export default function AusleiheAnlegenPage() {
  const [step, setStep] = useState(1);
  // Late-bound helpers: the hook's options are built before the flow's door exists.
  const freeRef = useRef<(r: JourneyRecord) => boolean>(() => true);
  const fromToRef = useRef<{ from: string | null; to: string | null; rad: string | null }>({ from: null, to: null, rad: null });

  const flow = useAusleiheAnlegenFlow({
    steps: {
      abholstation: 1, abholtag: 1, rueckgabetag: 1,
      rad: 2,
      kunde_vorname: 3, kunde_nachname: 3, kunde_telefon: 3, kunde_email: 3,
      rueckgabestation: 4,
    },
    items: {
      rad: r => ({
        id: r.id,
        title: fieldText(r, 'radnummer'),
        subtitle: [fieldLookup(r, 'typ')?.label, fieldNumber(r, 'tagespreis') != null ? tx`${formatCurrency(fieldNumber(r, 'tagespreis') ?? 0)} pro Tag` : '']
          .filter(Boolean).join(' · '),
      }),
      abholstation: s => ({ id: s.id, title: fieldText(s, 'stationsname'), subtitle: fieldText(s, 'ort') }),
      rueckgabestation: s => ({ id: s.id, title: fieldText(s, 'stationsname'), subtitle: fieldText(s, 'ort') }),
    },
    where: {
      rad: r => fieldLookup(r, 'zustand')?.key === 'bereit' && freeRef.current(r),
    },
    check: async ctx => {
      const { from, to, rad } = fromToRef.current;
      if (!rad || !from || !to) return null;
      const stays = await ctx.port.list('ausleihen', { limit: 500 });
      const taken = occupancyFor('ausleihen', stays, { resource: rad });
      return periodIsFree(from, to, taken) ? null : tx('Dieses Rad ist im gewählten Zeitraum schon verliehen.');
    },
  });

  const f = flow.forms.ausleihen;
  const von = (f.get('abholtag') as string | null) ?? null;
  const bis = (f.get('rueckgabetag') as string | null) ?? null;
  const rad = (f.get('rad') as string | null) ?? null;

  const belegung = useOccupancy(flow.port, 'ausleihen');
  freeRef.current = belegung.freeIn(von, bis);
  fromToRef.current = { from: von, to: bis, rad };

  return (
    <IntentWizardShell
      title={tx('Ausleihe anlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Ein freies Rad für einen Kunden reservieren.'),
        needs: [tx('Abholstation und Zeitraum'), tx('Name und Kontakt des Kunden')],
      }}
    >
      <WizardStep label={tx('Zeitraum')} description={tx('Wo wird das Rad abgeholt und für welche Tage?')}>
        <div className="space-y-4">
          <EntitySelectStep
            {...flow.picks.abholstation.select}
            {...flow.pick('abholstation')}
            searchPlaceholder={tx('Station oder Ort suchen …')}
          />
          <AvailabilityRangePicker unit="days" disablePast {...f.range('abholtag', 'rueckgabetag', { blocked: [], unit: 'days' })} />
          <StepNav onNext={() => flow.validateStep(1)} nextStepLabel={tx('Rad wählen')} hideBack />
        </div>
      </WizardStep>

      <WizardStep
        label={tx('Rad')}
        description={tx('Nur bereite Räder, die im Zeitraum nicht verliehen sind.')}
        needs={['abholtag', 'rueckgabetag']}
      >
        <div className="space-y-4">
          <EntitySelectStep
            key={`${von ?? ''}-${bis ?? ''}`}
            {...flow.picks.rad.select}
            {...flow.pick('rad')}
            searchPlaceholder={tx('Radnummer suchen …')}
            emptyText={tx('Im gewählten Zeitraum ist kein bereites Rad frei.')}
          />
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Kundendaten')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Kunde')} description={tx('Wer leiht das Rad aus?')}>
        <div className="space-y-4">
          <Bound form={f} name="kunde_vorname" />
          <Bound form={f} name="kunde_nachname" />
          <Bound form={f} name="kunde_telefon" />
          <Bound form={f} name="kunde_email" />
          <StepNav onBack={() => setStep(2)} onNext={() => flow.validateStep(3)} nextStepLabel={tx('Rückgabestation')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Rückgabe')} description={tx('Wo wird das Rad zurückgegeben?')}>
        <EntitySelectStep
          {...flow.picks.rueckgabestation.select}
          {...flow.pick('rueckgabestation')}
          searchPlaceholder={tx('Station oder Ort suchen …')}
        />
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Status'), value: tx('Reserviert') }]}
            whatHappensNext={tx('Die Ausleihe wird als reserviert gespeichert. Bei der Abholung gibst du das Rad aus.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Rad ausgeben'), href: '#/intents/rad-abholen' },
            { label: tx('Rad zurücknehmen'), href: '#/intents/rad-zuruecknehmen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
