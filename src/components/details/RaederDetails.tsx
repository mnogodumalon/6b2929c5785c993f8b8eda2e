import type { Raeder, Stationen, Ausleihen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface RaederDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Raeder;
  /** N:1-Ziel „Stationen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  stationenList: Stationen[];
  /** Klick auf die Stationen-Relation → overlay.push auf dessen Detail. */
  onOpenStationen?: (record: Stationen) => void;
  /** 1:N „Ausleihen" (rad): VOLLE Liste — der Block filtert auf diesen Record. */
  ausleihenList: Ausleihen[];
  /** Zeilen-Klick → overlay.push auf das Ausleihen-Detail (nie der Edit-Dialog). */
  onOpenAusleihen: (record: Ausleihen) => void;
  /** Kontextuelles „+": öffnet den Ausleihen-Dialog mit diesem Record vorgesetzt. */
  onAddAusleihen?: () => void;
}

export function RaederDetails({
  record,
  stationenList,
  onOpenStationen,
  ausleihenList,
  onOpenAusleihen,
  onAddAusleihen,
}: RaederDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const stationTarget = stationenList.find(r => r.record_id === extractRecordId(record.fields.station));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('raeder', 'radnummer')} value={record.fields.radnummer} format="text" />
        <RecordField label={fieldLabel('raeder', 'typ')} value={record.fields.typ} format="pill" />
        <RecordField label={fieldLabel('raeder', 'tagespreis')} value={record.fields.tagespreis} format="text" />
        <RecordField label={fieldLabel('raeder', 'zustand')} value={record.fields.zustand} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('raeder', 'station')}
          name={stationTarget ? (displayNameOf('stationen', stationTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[stationTarget?.fields.strasse, stationTarget?.fields.hausnummer].filter(Boolean).join(' · ') || undefined}
          onClick={stationTarget && onOpenStationen ? () => onOpenStationen!(stationTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title={appLabel('ausleihen')}
        items={ausleihenList.filter(r => extractRecordId(r.fields.rad) === record.record_id)}
        map={r => ({ name: displayNameOf('ausleihen', r.fields as Record<string, unknown>) || appLabel('ausleihen'), meta: displayPart(r.fields.abholtag) })}
        onOpen={onOpenAusleihen}
        onAdd={onAddAusleihen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.RAEDER} recordId={record.record_id} readOnly={!perms.canWrite('raeder')} />
    </>
  );
}
