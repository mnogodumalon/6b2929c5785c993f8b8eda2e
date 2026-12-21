/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'stationen'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.stationen.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.stationen.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.stationen.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.stationen              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   stationen: stationsname, strasse, hausnummer, postleitzahl, ort, standort, stellplaetze  ·  ← raeder (list + contextual +) · ← ausleihen (list + contextual +) · ← ausleihen (list + contextual +)
 *   raeder: radnummer, typ, tagespreis, zustand, station  ·  → stationen · ← ausleihen (list + contextual +)
 *   ausleihen: rad, kunde_vorname, kunde_nachname, kunde_telefon, kunde_email, abholtag, rueckgabetag, abholstation, …  ·  → raeder · → stationen
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Stationen, Raeder, Ausleihen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichRaeder, enrichAusleihen } from '@/lib/enrich';
import type { EnrichedRaeder, EnrichedAusleihen } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { StationenDialog, type StationenDialogDefaults } from '@/components/dialogs/StationenDialog';
import { StationenDetails } from '@/components/details/StationenDetails';
import { RaederDialog, type RaederDialogDefaults } from '@/components/dialogs/RaederDialog';
import { RaederDetails } from '@/components/details/RaederDetails';
import { AusleihenDialog, type AusleihenDialogDefaults } from '@/components/dialogs/AusleihenDialog';
import { AusleihenDetails } from '@/components/details/AusleihenDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf, displayPart } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'stationen'; record: Stationen }
  | { type: 'raeder'; record: EnrichedRaeder }
  | { type: 'ausleihen'; record: EnrichedAusleihen };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  stationen: EntityCrudApi<Stationen, StationenDialogDefaults>;
  raeder: EntityCrudApi<Raeder, RaederDialogDefaults>;
  ausleihen: EntityCrudApi<Ausleihen, AusleihenDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { stationen: Stationen[]; raeder: EnrichedRaeder[]; ausleihen: EnrichedAusleihen[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [stationenDialog, setStationenDialog] = useState<{ defaults?: StationenDialogDefaults; editing?: Stationen } | null>(null);
  const [raederDialog, setRaederDialog] = useState<{ defaults?: RaederDialogDefaults; editing?: Raeder } | null>(null);
  const [ausleihenDialog, setAusleihenDialog] = useState<{ defaults?: AusleihenDialogDefaults; editing?: Ausleihen } | null>(null);
  const enrichedRaeder = useMemo(() => enrichRaeder(data.raeder, { stationenMap: data.stationenMap }), [data.raeder, data.stationenMap]);
  const enrichedAusleihen = useMemo(() => enrichAusleihen(data.ausleihen, { raederMap: data.raederMap, stationenMap: data.stationenMap }), [data.ausleihen, data.raederMap, data.stationenMap]);

  function detailStationen(record: Stationen, push = false) {
    const item: OverlayItem = { type: 'stationen', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitStationen(fields: Stationen['fields']) {
    const editing = stationenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setStationen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateStationenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('stationen')} — ${t('crud_updated')}`, async () => {
        data.setStationen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateStationenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('stationen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createStationenEntry(fields);
      undoToast(`${appLabel('stationen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('stationen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailRaeder(record: Raeder, push = false) {
    const rec = enrichedRaeder.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'raeder', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitRaeder(fields: Raeder['fields']) {
    const editing = raederDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setRaeder(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateRaederEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('raeder')} — ${t('crud_updated')}`, async () => {
        data.setRaeder(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateRaederEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('raeder', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createRaederEntry(fields);
      undoToast(`${appLabel('raeder')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('raeder', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailAusleihen(record: Ausleihen, push = false) {
    const rec = enrichedAusleihen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'ausleihen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitAusleihen(fields: Ausleihen['fields']) {
    const editing = ausleihenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setAusleihen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateAusleihenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('ausleihen')} — ${t('crud_updated')}`, async () => {
        data.setAusleihen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateAusleihenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('ausleihen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createAusleihenEntry(fields);
      undoToast(`${appLabel('ausleihen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('ausleihen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <StationenDialog
        open={stationenDialog !== null}
        onClose={() => setStationenDialog(null)}
        onSubmit={submitStationen}
        defaultValues={stationenDialog?.defaults}
        recordId={stationenDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Stationen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Stationen']}
      />
      <RaederDialog
        open={raederDialog !== null}
        onClose={() => setRaederDialog(null)}
        onSubmit={submitRaeder}
        defaultValues={raederDialog?.defaults}
        recordId={raederDialog?.editing?.record_id}
        stationenList={data.stationen}
        enablePhotoScan={AI_PHOTO_SCAN['Raeder']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Raeder']}
      />
      <AusleihenDialog
        open={ausleihenDialog !== null}
        onClose={() => setAusleihenDialog(null)}
        onSubmit={submitAusleihen}
        defaultValues={ausleihenDialog?.defaults}
        recordId={ausleihenDialog?.editing?.record_id}
        raederList={data.raeder}
        stationenList={data.stationen}
        enablePhotoScan={AI_PHOTO_SCAN['Ausleihen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Ausleihen']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'stationen') {
            return (
              <>
                <RecordHeader title={displayNameOf('stationen', top.record.fields as Record<string, unknown>) || appLabel('stationen')} subtitle={undefined} />
                <StationenDetails
                  record={top.record}
                  raederList={data.raeder}
                  onOpenRaeder={(r) => detailRaeder(r, true)}
                  onAddRaeder={perms.canWrite('raeder') ? () => setRaederDialog({ defaults: { station: createRecordUrl(APP_IDS.STATIONEN, top.record.record_id) } }) : undefined}
                  ausleihenAbholstationList={data.ausleihen}
                  onOpenAusleihenAbholstation={(r) => detailAusleihen(r, true)}
                  onAddAusleihenAbholstation={perms.canWrite('ausleihen') ? () => setAusleihenDialog({ defaults: { abholstation: createRecordUrl(APP_IDS.STATIONEN, top.record.record_id) } }) : undefined}
                  ausleihenRueckgabestationList={data.ausleihen}
                  onOpenAusleihenRueckgabestation={(r) => detailAusleihen(r, true)}
                  onAddAusleihenRueckgabestation={perms.canWrite('ausleihen') ? () => setAusleihenDialog({ defaults: { rueckgabestation: createRecordUrl(APP_IDS.STATIONEN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'raeder') {
            return (
              <>
                <RecordHeader title={displayNameOf('raeder', top.record.fields as Record<string, unknown>) || appLabel('raeder')} subtitle={undefined} />
                <RaederDetails
                  record={top.record}
                  stationenList={data.stationen}
                  onOpenStationen={(r) => detailStationen(r, true)}
                  ausleihenList={data.ausleihen}
                  onOpenAusleihen={(r) => detailAusleihen(r, true)}
                  onAddAusleihen={perms.canWrite('ausleihen') ? () => setAusleihenDialog({ defaults: { rad: createRecordUrl(APP_IDS.RAEDER, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'ausleihen') {
            return (
              <>
                <RecordHeader title={displayNameOf('ausleihen', top.record.fields as Record<string, unknown>) || appLabel('ausleihen')} subtitle={top.record.fields.abholtag ? formatDate(top.record.fields.abholtag) : undefined} />
                <AusleihenDetails
                  record={top.record}
                  raederList={data.raeder}
                  onOpenRaeder={(r) => detailRaeder(r, true)}
                  stationenList={data.stationen}
                  onOpenStationen={(r) => detailStationen(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'stationen') return perms.canWrite('stationen');
          if (top.type === 'raeder') return perms.canWrite('raeder');
          if (top.type === 'ausleihen') return perms.canWrite('ausleihen');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'stationen') setStationenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'raeder') setRaederDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'ausleihen') setAusleihenDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    stationen: {
      openCreate: (defaults?: StationenDialogDefaults) => (perms.canWrite('stationen') ? setStationenDialog({ defaults }) : refuse()),
      openEdit: (record: Stationen) => (perms.canWrite('stationen') ? setStationenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Stationen) => detailStationen(record, false),
      canWrite: perms.canWrite('stationen'),
    },
    raeder: {
      openCreate: (defaults?: RaederDialogDefaults) => (perms.canWrite('raeder') ? setRaederDialog({ defaults }) : refuse()),
      openEdit: (record: Raeder) => (perms.canWrite('raeder') ? setRaederDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Raeder) => detailRaeder(record, false),
      canWrite: perms.canWrite('raeder'),
    },
    ausleihen: {
      openCreate: (defaults?: AusleihenDialogDefaults) => (perms.canWrite('ausleihen') ? setAusleihenDialog({ defaults }) : refuse()),
      openEdit: (record: Ausleihen) => (perms.canWrite('ausleihen') ? setAusleihenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Ausleihen) => detailAusleihen(record, false),
      canWrite: perms.canWrite('ausleihen'),
    },
    enriched: { stationen: data.stationen, raeder: enrichedRaeder, ausleihen: enrichedAusleihen },
  };
}
