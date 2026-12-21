/**
 * Rad ausgeben — 2-Schritt-Wizard.
 * Steps: 1) Reservierte Ausleihe wählen → 2) Abholung bestätigen (Status → abgeholt).
 * Reads: ausleihen (rad, kunde_nachname, kunde_vorname, abholtag, abholstation). Writes: ausleihen (status).
 * Composes: IntentWizardShell, EntitySelectStep, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate } from '@/lib/journey';
import { useRadAbholenFlow } from '@/lib/journey/flows/RadAbholen';
import { tx } from '@/i18n';

export default function RadAbholenPage() {
  const [step, setStep] = useState(1);
  const flow = useRadAbholenFlow({
    steps: { ausleihen: 1 },
    items: {
      ausleihen: (a, ctx) => {
        const tag = fieldDate(a, 'abholtag');
        const name = `${fieldText(a, 'kunde_vorname')} ${fieldText(a, 'kunde_nachname')}`.trim();
        const parts = [
          ctx.ref('rad'),
          tag ? format(parseISO(tag), 'dd.MM.yyyy') : undefined,
          ctx.ref('abholstation'),
        ].filter(Boolean);
        return { id: a.id, title: name || tx('Ohne Namen'), subtitle: parts.join(' · ') };
      },
    },
  });

  return (
    <IntentWizardShell
      title={tx('Rad ausgeben')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Bei der Abholung die reservierte Ausleihe auf „abgeholt“ setzen.'),
        needs: [tx('Name der Kundin oder des Kunden')],
      }}
    >
      <WizardStep label={tx('Reservierung')} description={tx('Welche Reservierung wird heute abgeholt?')}>
        <EntitySelectStep
          {...flow.picks.ausleihen.select}
          {...flow.pick('ausleihen')}
          searchPlaceholder={tx('Nachname oder Vorname …')}
          emptyText={tx('Keine reservierte Ausleihe gefunden.')}
        />
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Stimmt alles? Dann Rad übergeben.')} needs={['ausleihen']}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'status', label: tx('Neuer Status'), value: tx('Abgeholt') }]}
            whatHappensNext={tx('Die Ausleihe gilt ab jetzt als abgeholt.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          title={tx('Rad ausgegeben')}
          next={[
            { label: tx('Rad zurücknehmen'), href: '#/intents/rad-zuruecknehmen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
