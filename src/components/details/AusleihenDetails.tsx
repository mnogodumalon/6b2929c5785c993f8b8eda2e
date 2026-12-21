import type { Ausleihen, Raeder, Stationen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface AusleihenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Ausleihen;
  /** N:1-Ziel „Raeder": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  raederList: Raeder[];
  /** Klick auf die Raeder-Relation → overlay.push auf dessen Detail. */
  onOpenRaeder?: (record: Raeder) => void;
  /** N:1-Ziel „Stationen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  stationenList: Stationen[];
  /** Klick auf die Stationen-Relation → overlay.push auf dessen Detail. */
  onOpenStationen?: (record: Stationen) => void;
}

export function AusleihenDetails({
  record,
  raederList,
  onOpenRaeder,
  stationenList,
  onOpenStationen,
}: AusleihenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const radTarget = raederList.find(r => r.record_id === extractRecordId(record.fields.rad));
  const abholstationTarget = stationenList.find(r => r.record_id === extractRecordId(record.fields.abholstation));
  const rueckgabestationTarget = stationenList.find(r => r.record_id === extractRecordId(record.fields.rueckgabestation));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('ausleihen', 'kunde_vorname')} value={record.fields.kunde_vorname} format="text" />
        <RecordField label={fieldLabel('ausleihen', 'kunde_nachname')} value={record.fields.kunde_nachname} format="text" />
        <RecordField label={fieldLabel('ausleihen', 'kunde_telefon')} value={record.fields.kunde_telefon} format="text" />
        <RecordField label={fieldLabel('ausleihen', 'kunde_email')} value={record.fields.kunde_email} format="email" />
        <RecordField label={fieldLabel('ausleihen', 'abholtag')} value={record.fields.abholtag} format="date" />
        <RecordField label={fieldLabel('ausleihen', 'rueckgabetag')} value={record.fields.rueckgabetag} format="date" />
        <RecordField label={fieldLabel('ausleihen', 'status')} value={record.fields.status} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('ausleihen', 'rad')}
          name={radTarget ? (displayNameOf('raeder', radTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={undefined}
          onClick={radTarget && onOpenRaeder ? () => onOpenRaeder!(radTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('ausleihen', 'abholstation')}
          name={abholstationTarget ? (displayNameOf('stationen', abholstationTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[abholstationTarget?.fields.strasse, abholstationTarget?.fields.hausnummer].filter(Boolean).join(' · ') || undefined}
          onClick={abholstationTarget && onOpenStationen ? () => onOpenStationen!(abholstationTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('ausleihen', 'rueckgabestation')}
          name={rueckgabestationTarget ? (displayNameOf('stationen', rueckgabestationTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[rueckgabestationTarget?.fields.strasse, rueckgabestationTarget?.fields.hausnummer].filter(Boolean).join(' · ') || undefined}
          onClick={rueckgabestationTarget && onOpenStationen ? () => onOpenStationen!(rueckgabestationTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.AUSLEIHEN} recordId={record.record_id} readOnly={!perms.canWrite('ausleihen')} />
    </>
  );
}
