/**
 * useRadZuruecknehmenFlow — the plumbing of the flow « Rad zurücknehmen », generated from the plan.
 *
 * Changes `ausleihen`: the record to change is picked (`flow.pick('ausleihen')`), the form is prefilled with its values; ; sets `status` itself.
Changes `raeder`: the record to change is picked (`flow.pick('raeder')`), the form is prefilled with its values; asks `station`, `zustand`.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 4)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   const flow = useRadZuruecknehmenFlow({
 *     steps: { ausleihen: 1, raeder: 2, station: 3, zustand: 3 },
 *     items: { ausleihen: r => ({ id: r.id, title: fieldText(r, 'kunde_nachname') }) },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     // the record this flow changes: <EntitySelectStep {...flow.picks.ausleihen.select} {...flow.pick('ausleihen')} />
 *     // the record this flow changes: <EntitySelectStep {...flow.picks.raeder.select} {...flow.pick('raeder')} />
 *     <Bound form={flow.forms.raeder} name="station" />
 *     <Bound form={flow.forms.raeder} name="zustand" />
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} undo={flow.undo} />}
 *   </IntentWizardShell>
 */
import { replaceRoute, routeHash } from '@/lib/host';
import { useEffect, useRef, useState } from 'react';
import { readJourneyExtra, writeJourneyExtra } from '@/lib/journey/draft';
import { DOOR_PARENTS, nounOne } from '@/config/plan';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import {
  useStepForm, useJourneySubmit, useRecordSearch,
  fieldText, fieldLookup, fieldLookups, fieldNumber, fieldDate, fieldRef,
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion, refFilter, combineFilters,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep, type PlanContext, type SummaryItem,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { readOnly } from '@/lib/journey/port';
import { requestWizardStep } from '@/lib/journey/useStepForm';
import { reportReadFailure } from '@/lib/journey/readFailures';
import { pickHint, whereSentence, type PickWhere } from '@/lib/journey/policy';
import { labelOf, optionsOf, type EntityKey } from '@/lib/journey/rules';
import { entityLabel } from '@/lib/journey/rules';

export type RadZuruecknehmenFieldKey = 'ausleihen' | 'raeder' | 'station' | 'zustand';

export interface RadZuruecknehmenForms {
  ausleihen: StepForm<'ausleihen'>;
  raeder: StepForm<'raeder'>;
}

// Alias so the option generics stay readable.
type Key = RadZuruecknehmenFieldKey;

export interface RadZuruecknehmenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** How a search hit reads — the card's title/subtitle/status per pick. */
  items?: {
    ausleihen?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    raeder?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
  };
  /** A page-side narrowing per pick, on top of the plan's filter (J-3): the
   *  questions of the picked event, the open ones — `r => fieldRef(r, 'veranstaltung') === eventId`. */
  where?: {
    ausleihen?: (record: JourneyRecord) => boolean;
    raeder?: (record: JourneyRecord) => boolean;
  };
  /** The plan's checks BEFORE the write (custom-block spec, step 2: they had no way into the send — the page may
   *  not call useJourneySubmit next to its hook): fresh reads, the sentence that refuses, or null. */
  check?: (ctx: PlanContext) => Promise<string | null | undefined> | string | null | undefined;
}

const DEFAULT_STEPS: Record<string, number> = {"ausleihen": 1, "raeder": 2, "station": 3, "zustand": 3};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const RADZURUECKNEHMEN_REVIEW_STEP = 4;
// a label of the plan in the page's language
function labelIn(m: Record<string, string>): string {
  const l = (typeof document !== 'undefined' ? document.documentElement.lang : '') || 'de';
  return m[l.slice(0, 2)] ?? m.de ?? Object.values(m)[0] ?? '';
}
// the counter-action (plan: undo) — what puts the changed record back
const UNDO_SETS: Record<string, unknown> = {"status": "abgeholt"};

function fromPick<T>(pick: { recordOf(id: string): JourneyRecord | undefined }, form: StepForm, field: string, read: (r: JourneyRecord) => T): T | undefined {
  const id = form.get(field);
  const rec = typeof id === 'string' && id ? pick.recordOf(id) : undefined;
  return rec ? read(rec) : undefined;
}
// local calendar day — the ISO-string of a Date is UTC and flips the date in the evening (J-7)
function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Returns T, not Partial<T>: a Record's index signature is already "maybe
// absent", and Partial<Record<string, string>> does not assign to the
// Record<string, string> useStepForm wants (tsc, live 23.09.2026 — eight
// errors, one per hook, caught only in the sandbox build).
function only<T extends Record<string, unknown>>(obj: T | undefined, keys: string[]): T | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out as T;
}

function hasValues(form: StepForm): boolean {
  return form.keys.some(k => !isEmptyValue(form.values[k]));
}
// The picked record as `?record=<id>` in the address — a reload or a shared
// address opens the flow on the same record (J-8). replaceState: no navigation.
function mirrorRecordParam(id: string | null): void {
  try {
    const [base, query = ''] = routeHash().split('?');
    const q = new URLSearchParams(query);
    if (id) q.set('record', id); else q.delete('record');
    const qs = q.toString();
    replaceRoute(`${base.slice(1)}${qs ? `?${qs}` : ''}`);
  } catch {
    /* ignore */
  }
}

export function useRadZuruecknehmenFlow(options: RadZuruecknehmenFlowOptions = {}) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const [ausleihenTargetId, setAusleihenTargetId] = useState<string | null>(null);
  const [raederTargetId, setRaederTargetId] = useState<string | null>(null);
  const ausleihen = useStepForm('ausleihen', {
    fields: [],
    steps: only(steps, []) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, []),
    messages: only(options.messages as Record<string, string> | undefined, []),
  });
  const raeder = useStepForm('raeder', {
    fields: ["station", "zustand"],
    steps: only(steps, ["station", "zustand"]) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, ["station", "zustand"]),
    messages: only(options.messages as Record<string, string> | undefined, ["station", "zustand"]),
  });
  const forms: RadZuruecknehmenForms = { ausleihen, raeder };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [ausleihen, raeder];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  // a pick that belongs to another pick's record (A9): server filter + its client twin
  const dependsOn = (dep: unknown, field: string) => (typeof dep === 'string' && /^[a-f0-9]{24}$/i.test(dep) ? refFilter(field, dep) : undefined);
  const dependsWhere = (r: JourneyRecord, field: string, dep: unknown) => typeof dep !== 'string' || dep === '' || fieldRef(r, field) === dep;
  const searches = {
    ausleihen: useRecordSearch(servicePort, 'ausleihen', withPickPolicy('ausleihen', {
      searchFields: ["kunde_nachname"] as never,
      // only the ausleihen of the raeder picked before
      filter: combineFilters("r.v_status == 'abgeholt'", dependsOn(raederTargetId, 'rad')),
      where: (r: JourneyRecord) => ((fieldLookup(r, "status")?.key ?? null) === "abgeholt") && dependsWhere(r, 'rad', raederTargetId) && (options.where?.ausleihen?.(r) ?? true),
      toItem: options.items?.ausleihen as never,
      includeTaken: true,
    })),
    raeder: useRecordSearch(servicePort, 'raeder', withPickPolicy('raeder', {
      searchFields: ["radnummer"] as never,
      where: options.where?.raeder,
      toItem: options.items?.raeder as never,
      includeTaken: true,
    })),
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  // what the person sees under the search field: the rule that narrows the
  // pick (the owner's, else the plan's) — and the link that changes it
  const hintFor = (key: string, entity: EntityKey, planned: PickWhere | null) => pickHint(key, planned,
    w => whereSentence(w, f => labelOf(entity, f), (f, v) => optionsOf(entity, f).find(o => o.key === String(v))?.label ?? String(v)),
    `#/verwaltung/anwendung?line=intent:rad-zuruecknehmen:read:${entity}`);
  // a fixed value the flow sets itself, as a review row with the link that changes it
  const setting = (entity: EntityKey, field: string, value: unknown): SummaryItem => ({
    key: `setting:${entity}.${field}`, label: labelOf(entity, field),
    value: optionsOf(entity, field).find(o => o.key === String(value))?.label ?? String(value ?? ''),
    href: `#/verwaltung/anwendung?line=intent:rad-zuruecknehmen:write:${entity}.${field}`,
  });
  const picks = {
    ausleihen: { ...searches.ausleihen, select: { ...searches.ausleihen.select, create: false as boolean, hint: hintFor('ausleihen', 'ausleihen', {"conditions": [{"field": "status", "op": "eq", "value": "abgeholt"}], "mode": "all"} as PickWhere | null) } },
    raeder: { ...searches.raeder, select: { ...searches.raeder.select, create: false as boolean, hint: hintFor('raeder', 'raeder', null as PickWhere | null) } },
  };

  const plan: PlanStep[] = [
    {
      key: 'ausleihen', entity: 'ausleihen', form: ausleihen, label: nounOne('ausleihen', entityLabel('ausleihen')),
      updates: () => ausleihenTargetId ?? undefined,
      // the review names the record this step changes; "Ändern" leads back to its pick
      target: () => ausleihenTargetId
        ? { key: 'target:ausleihen', label: nounOne('ausleihen', entityLabel('ausleihen')), value: picks.ausleihen.labelOf(ausleihenTargetId) ?? ausleihenTargetId, step: steps.ausleihen }
        : undefined,
      values: (): FormValues => ({
        status: policyFixedValue('ausleihen', 'status') ?? "zurueckgegeben",
      }),

      // the review shows what this step sets itself — changeable on „Deine Anwendung“, not here
      settings: () => [setting('ausleihen', 'status', policyFixedValue('ausleihen', 'status') ?? "zurueckgegeben")],
    },
    {
      key: 'raeder', entity: 'raeder', form: raeder, label: nounOne('raeder', entityLabel('raeder')), primary: true,
      updates: () => raederTargetId ?? undefined,
      // the review names the record this step changes; "Ändern" leads back to its pick
      target: () => raederTargetId
        ? { key: 'target:raeder', label: nounOne('raeder', entityLabel('raeder')), value: picks.raeder.labelOf(raederTargetId) ?? raederTargetId, step: steps.raeder }
        : undefined,
      // the planner's assumptions that first act here — shown once with „Passt“ / „ändern“
      notices: () => [{"assumed": "nicht gepr\u00fcft", "id": "stellplaetze-pruefen", "question": "Sollen die Stellpl\u00e4tze bei der R\u00fcckgabe gepr\u00fcft werden?"}, {"assumed": "Bereit", "id": "zustand-bei-rueckgabe", "question": "Welcher Zustand ist bei der R\u00fcckgabe vorbelegt?"}],
    },
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'rad-zuruecknehmen', ...(options.check ? { check: options.check } : {}), onSuccess: (r) => {
    // EF-51: a created or changed parent record keeps its pair of doors in step (made, closed, reopened)
    for (const [k, rec] of Object.entries(r.records)) {
      const ent = plan.find(s => s.key === k)?.entity;
      if (ent && Object.values(DOOR_PARENTS).some(d => d.entity === ent)) void syncDoorsAfterWrite(ent, rec.id, rec.fields);
    }
  } });

  // A typed field the plan prefills from the picked record (`user:from_pick`),
  // still the person's to change: filled once, only while empty (PV-12)
  const prefillFrom = (pickKey: string, rec: JourneyRecord) => {
    void pickKey; void rec;
  };

  // Opened with `?<field>=<value>` for a field this flow asks — a dashboard
  // link that pre-picks the event, a form that hands the question on (J-2):
  // a typed field takes the value while it is empty (a draft wins), a pick
  // loads the record, takes it into the pick and selects it WITH its name.
  // `initial` with a bare record id gets its name the same way.
  const [linkedParams] = useState(() => new URLSearchParams(routeHash().split('?')[1] ?? ''));
  useEffect(() => {
    let on = true;
    const coerce = (form: StepForm, key: string, raw: string): unknown => {
      const kind = form.rules[key]?.kind;
      if (kind === 'number') { const n = Number(raw); return Number.isFinite(n) ? n : raw; }
      if (kind === 'bool') return raw === 'true' || raw === '1' || raw === 'ja';
      return raw;
    };
    { const v = linkedParams.get('station'); if (v !== null && isEmptyValue(raeder.get('station'))) (raeder.set as (k: string, v: unknown) => void)('station', coerce(raeder, 'station', v)); }
    { const v = linkedParams.get('zustand'); if (v !== null && isEmptyValue(raeder.get('zustand'))) (raeder.set as (k: string, v: unknown) => void)('zustand', coerce(raeder, 'zustand', v)); }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** The record(s) this flow CHANGES: picked through {...flow.picks.<entity>.select} {...flow.pick('<entity>')};
   *  picking prefills the form with the record's current values, and the plan step updates that record. */
  const targets = {
    ausleihen: {
      selectedId: ausleihenTargetId,
      onSelect: (id: string) => {
        setAusleihenTargetId(id);
        const rec = picks.ausleihen.recordOf(id);
        if (rec) ausleihen.reset({ });
        // survives a reload: in the draft's side data, and as `?record=` in the address (J-8)
        writeJourneyExtra('rad-zuruecknehmen', 'target:ausleihen', id);
        mirrorRecordParam(id);
      },
      get record(): JourneyRecord | undefined { return ausleihenTargetId ? picks.ausleihen.recordOf(ausleihenTargetId) : undefined; },
    },
    raeder: {
      selectedId: raederTargetId,
      onSelect: (id: string) => {
        setRaederTargetId(id);
        const rec = picks.raeder.recordOf(id);
        if (rec) raeder.reset({ station: fieldRef(rec, "station"), zustand: fieldLookup(rec, "zustand")?.key, });
        // survives a reload: in the draft's side data, and (J-8)
        writeJourneyExtra('rad-zuruecknehmen', 'target:raeder', id);
      },
      get record(): JourneyRecord | undefined { return raederTargetId ? picks.raeder.recordOf(raederTargetId) : undefined; },
    },
  };
  // Opened for one record — `#/intents/rad-zuruecknehmen?record=<id>`, the dashboard's
  // flowActionFor(): that record is the one to change. Loaded, taken into the
  // pick and selected — when this flow may change it at all (the pick's rule).
  // After a reload the pick comes back the same way: from the address, else
  // from the draft's side data (J-8).
  const [linkedId] = useState(() => new URLSearchParams(routeHash().split('?')[1] ?? '').get('record')
    ?? readJourneyExtra<string>('rad-zuruecknehmen', 'target:ausleihen'));
  useEffect(() => {
    if (!linkedId) return;
    let on = true;
    void servicePort.get('ausleihen', linkedId).then(rec => {
      if (!on || !rec || !((r: JourneyRecord) => (fieldLookup(r, "status")?.key ?? null) === "abgeholt")(rec)) return;
      reportReadFailure('rad-zuruecknehmen:linked', null);
      picks.ausleihen.adopt(rec);
      targets.ausleihen.onSelect(rec.id);
      // the link named the record — start after the steps that pick it, without the start screen
      const after = Math.max(...Object.keys(targets).map(k => steps[k] ?? 1)) + 1;
      if (new URLSearchParams(routeHash().split('?')[1] ?? '').get('record') === linkedId) requestWizardStep(after);
    }).catch(() => { if (on) reportReadFailure('rad-zuruecknehmen:linked', 'ausleihen'); });
    return () => { on = false; reportReadFailure('rad-zuruecknehmen:linked', null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, [linkedId]);
  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: RadZuruecknehmenFieldKey) => {
    if (field in targets) {
      const t = targets[field as keyof typeof targets];
      return { selectedId: t.selectedId, onSelect: t.onSelect };
    }
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined; recordOf?(id: string): JourneyRecord | undefined }>)[field];
    return {
      selectedId: (typeof owner.get(field) === 'string' ? (owner.get(field) as string) : null) || null,
      // `field as never` collapsed the conditional SetArgs<E, never> to never and
      // no argument was assignable any more (tsc, live 23.09.2026); widen `set`
      // itself instead — the label stays a required third argument.
      onSelect: (id: string) => {
        (owner.set as (k: string, v: unknown, l?: string) => void)(field, id, search?.labelOf(id));
        const rec = search?.recordOf?.(id);
        if (rec) prefillFrom(field, rec);
      },
    };
  };
  /** Props for a multi-record pick step: {...flow.picks.x.select} {...flow.pickMany('x')} */
  const pickMany = (field: RadZuruecknehmenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)))    && Object.entries(targets).every(([k, t]) => steps[k] !== n || !!t.selectedId);
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); setAusleihenTargetId(null); writeJourneyExtra('rad-zuruecknehmen', 'target:ausleihen', null); setRaederTargetId(null); writeJourneyExtra('rad-zuruecknehmen', 'target:raeder', null); mirrorRecordParam(null); };

  /** The counter-action of the changed record — `undo={flow.undo}` on <SuccessStep> (PV-15). */
  const flowUndo = ausleihenTargetId
    ? { label: labelIn({"de": "R\u00fccknahme zur\u00fccknehmen", "en": "Undo return"}), run: async () => {
        const id = ausleihenTargetId;
        await servicePort.update('ausleihen', id, UNDO_SETS);
        // the way back is a write like any other: the record's doors follow (a reopened record
        // takes submissions again, EF-58) and the overview re-reads
        if (Object.values(DOOR_PARENTS).some(d => d.entity === 'ausleihen')) await syncDoorsAfterWrite('ausleihen', id, UNDO_SETS);
        window.dispatchEvent(new CustomEvent('assistant:data-changed'));
      } }
    : undefined;
  return {
    slug: 'rad-zuruecknehmen' as const,
    draftKey: 'rad-zuruecknehmen' as const,    undo: flowUndo,    entity: 'raeder' as const,
    form: raeder,
    forms, formList, picks, submit, steps, targets,    reviewStep: RADZURUECKNEHMEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type RadZuruecknehmenFlow = ReturnType<typeof useRadZuruecknehmenFlow>;
