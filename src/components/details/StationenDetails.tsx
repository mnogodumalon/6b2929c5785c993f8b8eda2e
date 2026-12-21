import type { Stationen, Raeder, Ausleihen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { MapRouteLinks } from '@/components/widgets/MapWidget';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface StationenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Stationen;
  /** 1:N „Räder" (station): VOLLE Liste — der Block filtert auf diesen Record. */
  raederList: Raeder[];
  /** Zeilen-Klick → overlay.push auf das Raeder-Detail (nie der Edit-Dialog). */
  onOpenRaeder: (record: Raeder) => void;
  /** Kontextuelles „+": öffnet den Raeder-Dialog mit diesem Record vorgesetzt. */
  onAddRaeder?: () => void;
  /** 1:N „Ausleihen" (abholstation): VOLLE Liste — der Block filtert auf diesen Record. */
  ausleihenAbholstationList: Ausleihen[];
  /** Zeilen-Klick → overlay.push auf das Ausleihen-Detail (nie der Edit-Dialog). */
  onOpenAusleihenAbholstation: (record: Ausleihen) => void;
  /** Kontextuelles „+": öffnet den Ausleihen-Dialog mit diesem Record vorgesetzt. */
  onAddAusleihenAbholstation?: () => void;
  /** 1:N „Ausleihen" (rueckgabestation): VOLLE Liste — der Block filtert auf diesen Record. */
  ausleihenRueckgabestationList: Ausleihen[];
  /** Zeilen-Klick → overlay.push auf das Ausleihen-Detail (nie der Edit-Dialog). */
  onOpenAusleihenRueckgabestation: (record: Ausleihen) => void;
  /** Kontextuelles „+": öffnet den Ausleihen-Dialog mit diesem Record vorgesetzt. */
  onAddAusleihenRueckgabestation?: () => void;
}

export function StationenDetails({
  record,
  raederList,
  onOpenRaeder,
  onAddRaeder,
  ausleihenAbholstationList,
  onOpenAusleihenAbholstation,
  onAddAusleihenAbholstation,
  ausleihenRueckgabestationList,
  onOpenAusleihenRueckgabestation,
  onAddAusleihenRueckgabestation,
}: StationenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('stationen', 'stationsname')} value={record.fields.stationsname} format="text" />
        <RecordField label={fieldLabel('stationen', 'strasse')} value={record.fields.strasse} format="text" />
        <RecordField label={fieldLabel('stationen', 'hausnummer')} value={record.fields.hausnummer} format="text" />
        <RecordField label={fieldLabel('stationen', 'postleitzahl')} value={record.fields.postleitzahl} format="text" />
        <RecordField label={fieldLabel('stationen', 'ort')} value={record.fields.ort} format="text" />
        <RecordField label={fieldLabel('stationen', 'standort')}>
          {record.fields.standort ? (
            <div className="space-y-1">
              <div>{record.fields.standort.info ?? `${record.fields.standort.lat}, ${record.fields.standort.long}`}</div>
              {/* Directions links — the map popup is hover-fleeting; the overlay
                  is the only mobile-reachable place for navigation. */}
              <MapRouteLinks lat={record.fields.standort.lat} long={record.fields.standort.long} />
            </div>
          ) : '—'}
        </RecordField>
        <RecordField label={fieldLabel('stationen', 'stellplaetze')} value={record.fields.stellplaetze} format="text" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('raeder')}
        items={raederList.filter(r => extractRecordId(r.fields.station) === record.record_id)}
        map={r => ({ name: displayNameOf('raeder', r.fields as Record<string, unknown>) || appLabel('raeder'), meta: undefined })}
        onOpen={onOpenRaeder}
        onAdd={onAddRaeder}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={`${appLabel('ausleihen')} · ${fieldLabel('ausleihen', 'abholstation')}`}
        items={ausleihenAbholstationList.filter(r => extractRecordId(r.fields.abholstation) === record.record_id)}
        map={r => ({ name: displayNameOf('ausleihen', r.fields as Record<string, unknown>) || appLabel('ausleihen'), meta: displayPart(r.fields.abholtag) })}
        onOpen={onOpenAusleihenAbholstation}
        onAdd={onAddAusleihenAbholstation}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={`${appLabel('ausleihen')} · ${fieldLabel('ausleihen', 'rueckgabestation')}`}
        items={ausleihenRueckgabestationList.filter(r => extractRecordId(r.fields.rueckgabestation) === record.record_id)}
        map={r => ({ name: displayNameOf('ausleihen', r.fields as Record<string, unknown>) || appLabel('ausleihen'), meta: displayPart(r.fields.abholtag) })}
        onOpen={onOpenAusleihenRueckgabestation}
        onAdd={onAddAusleihenRueckgabestation}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.STATIONEN} recordId={record.record_id} readOnly={!perms.canWrite('stationen')} />
    </>
  );
}
