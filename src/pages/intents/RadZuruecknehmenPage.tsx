/**
 * Rad zurücknehmen — 3-Schritt-Wizard.
 * Steps: 1) Abgeholte Ausleihe wählen → 2) Zustand und Rückgabestation des Rads angeben → 3) Rückgabe bestätigen.
 * Reads: ausleihen, raeder, stationen. Writes: ausleihen (status = zurückgegeben), raeder (zustand, station).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, Field, Combobox, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { Combobox } from '@/components/Combobox';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldRef, useLiveList } from '@/lib/journey';
import { useRadZuruecknehmenFlow } from '@/lib/journey/flows/RadZuruecknehmen';
import { tx } from '@/i18n';

export default function RadZuruecknehmenPage() {
  const [step, setStep] = useState(1);
  const flow = useRadZuruecknehmenFlow({
    steps: { ausleihen: 1, raeder: 2, zustand: 2, station: 2 },
    items: {
      ausleihen: (r, ctx) => ({
        id: r.id,
        title: `${fieldText(r, 'kunde_vorname')} ${fieldText(r, 'kunde_nachname')}`.trim(),
        subtitle: [ctx.ref('rad'), fieldDate(r, 'rueckgabetag'), ctx.ref('rueckgabestation')].filter(Boolean).join(' · '),
      }),
    },
  });
  const stationen = useLiveList(flow.port, 'stationen', { intervalMs: 0 });
  const stationItems = stationen.records.map(s => ({ id: s.id, label: fieldText(s, 'stationsname'), hint: fieldText(s, 'ort') }));

  const ausleihePick = flow.pick('ausleihen');
  const radPick = flow.pick('raeder');
  const raederForm = flow.forms.raeder;

  return (
    <IntentWizardShell
      title={tx('Rad zurücknehmen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{ description: tx('Rückgabe erfassen und den Zustand des Rads prüfen.'), needs: [tx('Name der Kundschaft oder Radnummer')] }}
    >
      <WizardStep label={tx('Ausleihe')} description={tx('Welche abgeholte Ausleihe wird zurückgegeben?')}>
        <EntitySelectStep
          {...flow.picks.ausleihen.select}
          {...ausleihePick}
          searchPlaceholder={tx('Nachname oder Vorname …')}
          onSelect={id => {
            ausleihePick.onSelect(id);
            const rad = fieldRef(flow.picks.ausleihen.recordOf(id) ?? { id, fields: {}, createdAt: null }, 'rad');
            if (rad) radPick.onSelect(rad);
          }}
        />
      </WizardStep>

      <WizardStep label={tx('Zustand')} description={tx('In welchem Zustand ist das Rad und wo steht es jetzt?')} needs={['ausleihen']}>
        <div className="space-y-4">
          {!radPick.selectedId && (
            <EntitySelectStep {...flow.picks.raeder.select} {...radPick} searchPlaceholder={tx('Radnummer …')} />
          )}
          {radPick.selectedId && (
            <p className="text-sm text-muted-foreground">
              {tx('Rad')}: <span className="font-medium text-foreground">{flow.picks.raeder.labelOf(radPick.selectedId) ?? radPick.selectedId}</span>
            </p>
          )}
          <Bound form={raederForm} name="zustand" />
          <Field form={raederForm} name="station">
            <Combobox
              {...raederForm.record('station')}
              items={stationItems}
              placeholder={tx('Station wählen')}
              searchPlaceholder={tx('Station suchen …')}
            />
          </Field>
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Status der Ausleihe'), value: tx('Zurückgegeben') }]}
            whatHappensNext={tx('Die Ausleihe gilt als zurückgegeben, das Rad steht an der gewählten Station.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Ausleihe anlegen'), href: '#/intents/ausleihe-anlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
