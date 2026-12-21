/**
 * useAusleiheAnlegenFlow — the plumbing of the flow « Ausleihe anlegen », generated from the plan.
 *
 * Writes `ausleihen`: asks `rad`, `kunde_vorname`, `kunde_nachname`, `kunde_telefon`, `kunde_email`, `abholtag`, `rueckgabetag`, `abholstation`, `rueckgabestation`; sets `status` itself.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 5)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   const flow = useAusleiheAnlegenFlow({
 *     steps: { rad: 1, abholstation: 2, rueckgabestation: 3, kunde_vorname: 4, kunde_nachname: 4, kunde_telefon: 4, kunde_email: 4, abholtag: 4, rueckgabetag: 4 },
 *     items: { rad: r => ({ id: r.id, title: fieldText(r, 'radnummer') }) },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     <EntitySelectStep {...flow.picks.rad.select} {...flow.pick('rad')} />
 *     <EntitySelectStep {...flow.picks.abholstation.select} {...flow.pick('abholstation')} />
 *     <EntitySelectStep {...flow.picks.rueckgabestation.select} {...flow.pick('rueckgabestation')} />
 *     <Bound form={flow.forms.ausleihen} name="kunde_vorname" />
 *     <Bound form={flow.forms.ausleihen} name="kunde_nachname" />
 *     <Bound form={flow.forms.ausleihen} name="kunde_telefon" />
 *     <Bound form={flow.forms.ausleihen} name="kunde_email" />
 *     <Bound form={flow.forms.ausleihen} name="abholtag" />
 *     <Bound form={flow.forms.ausleihen} name="rueckgabetag" />
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} />}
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
import { pickHint, whereSentence, type PickWhere } from '@/lib/journey/policy';
import { labelOf, optionsOf, type EntityKey } from '@/lib/journey/rules';
import { entityLabel } from '@/lib/journey/rules';

export type AusleiheAnlegenFieldKey = 'abholstation' | 'abholtag' | 'kunde_email' | 'kunde_nachname' | 'kunde_telefon' | 'kunde_vorname' | 'rad' | 'rueckgabestation' | 'rueckgabetag';

export interface AusleiheAnlegenForms {
  ausleihen: StepForm<'ausleihen'>;
}

// Alias so the option generics stay readable.
type Key = AusleiheAnlegenFieldKey;

export interface AusleiheAnlegenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** How a search hit reads — the card's title/subtitle/status per pick. */
  items?: {
    rad?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    abholstation?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
    rueckgabestation?: (record: JourneyRecord, ctx: RefContext) => SelectItemLike;
  };
  /** A page-side narrowing per pick, on top of the plan's filter (J-3): the
   *  questions of the picked event, the open ones — `r => fieldRef(r, 'veranstaltung') === eventId`. */
  where?: {
    rad?: (record: JourneyRecord) => boolean;
    abholstation?: (record: JourneyRecord) => boolean;
    rueckgabestation?: (record: JourneyRecord) => boolean;
  };
  /** The plan's checks BEFORE the write (custom-block spec, step 2: they had no way into the send — the page may
   *  not call useJourneySubmit next to its hook): fresh reads, the sentence that refuses, or null. */
  check?: (ctx: PlanContext) => Promise<string | null | undefined> | string | null | undefined;
}

const DEFAULT_STEPS: Record<string, number> = {"abholstation": 2, "abholtag": 4, "kunde_email": 4, "kunde_nachname": 4, "kunde_telefon": 4, "kunde_vorname": 4, "rad": 1, "rueckgabestation": 3, "rueckgabetag": 4};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const AUSLEIHEANLEGEN_REVIEW_STEP = 5;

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

export function useAusleiheAnlegenFlow(options: AusleiheAnlegenFlowOptions = {}) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const ausleihen = useStepForm('ausleihen', {
    fields: ["rad", "kunde_vorname", "kunde_nachname", "kunde_telefon", "kunde_email", "abholtag", "rueckgabetag", "abholstation", "rueckgabestation"],
    steps: only(steps, ["rad", "kunde_vorname", "kunde_nachname", "kunde_telefon", "kunde_email", "abholtag", "rueckgabetag", "abholstation", "rueckgabestation"]) as Record<string, number>,
    initial: only(options.initial as FormValues | undefined, ["rad", "kunde_vorname", "kunde_nachname", "kunde_telefon", "kunde_email", "abholtag", "rueckgabetag", "abholstation", "rueckgabestation"]),
    messages: only(options.messages as Record<string, string> | undefined, ["rad", "kunde_vorname", "kunde_nachname", "kunde_telefon", "kunde_email", "abholtag", "rueckgabetag", "abholstation", "rueckgabestation"]),
  });
  const forms: AusleiheAnlegenForms = { ausleihen };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [ausleihen];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  // a pick that belongs to another pick's record (A9): server filter + its client twin
  const dependsOn = (dep: unknown, field: string) => (typeof dep === 'string' && /^[a-f0-9]{24}$/i.test(dep) ? refFilter(field, dep) : undefined);
  const dependsWhere = (r: JourneyRecord, field: string, dep: unknown) => typeof dep !== 'string' || dep === '' || fieldRef(r, field) === dep;
  const searches = {
    rad: useRecordSearch(servicePort, 'raeder', withPickPolicy('rad', {
      searchFields: ["radnummer"] as never,
      // only the raeder of the abholstation picked before
      filter: combineFilters("r.v_zustand == 'bereit'", dependsOn(ausleihen.get("abholstation"), 'station')),
      where: (r: JourneyRecord) => ((fieldLookup(r, "zustand")?.key ?? null) === "bereit") && dependsWhere(r, 'station', ausleihen.get("abholstation")) && (options.where?.rad?.(r) ?? true),
      toItem: options.items?.rad as never,
      claim: 'ausleihen.rad',
    })),
    abholstation: useRecordSearch(servicePort, 'stationen', withPickPolicy('abholstation', {
      searchFields: ["stationsname"] as never,
      where: options.where?.abholstation,
      toItem: options.items?.abholstation as never,
      claim: 'ausleihen.abholstation',
    })),
    rueckgabestation: useRecordSearch(servicePort, 'stationen', withPickPolicy('rueckgabestation', {
      searchFields: ["stationsname"] as never,
      where: options.where?.rueckgabestation,
      toItem: options.items?.rueckgabestation as never,
      claim: 'ausleihen.rueckgabestation',
    })),
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  // what the person sees under the search field: the rule that narrows the
  // pick (the owner's, else the plan's) — and the link that changes it
  const hintFor = (key: string, entity: EntityKey, planned: PickWhere | null) => pickHint(key, planned,
    w => whereSentence(w, f => labelOf(entity, f), (f, v) => optionsOf(entity, f).find(o => o.key === String(v))?.label ?? String(v)),
    `#/verwaltung/anwendung?line=intent:ausleihe-anlegen:read:${entity}`);
  // a fixed value the flow sets itself, as a review row with the link that changes it
  const setting = (entity: EntityKey, field: string, value: unknown): SummaryItem => ({
    key: `setting:${entity}.${field}`, label: labelOf(entity, field),
    value: optionsOf(entity, field).find(o => o.key === String(value))?.label ?? String(value ?? ''),
    href: `#/verwaltung/anwendung?line=intent:ausleihe-anlegen:write:${entity}.${field}`,
  });
  const picks = {
    rad: { ...searches.rad, select: { ...searches.rad.select, create: true as boolean, hint: hintFor('rad', 'raeder', {"conditions": [{"field": "zustand", "op": "eq", "value": "bereit"}], "mode": "all"} as PickWhere | null) } },
    abholstation: { ...searches.abholstation, select: { ...searches.abholstation.select, create: false as boolean, hint: hintFor('abholstation', 'stationen', null as PickWhere | null) } },
    rueckgabestation: { ...searches.rueckgabestation, select: { ...searches.rueckgabestation.select, create: false as boolean, hint: hintFor('rueckgabestation', 'stationen', null as PickWhere | null) } },
  };

  const plan: PlanStep[] = [
    {
      key: 'ausleihen', entity: 'ausleihen', form: ausleihen, label: nounOne('ausleihen', entityLabel('ausleihen')), primary: true,
      values: (): FormValues => ({
        status: policyFixedValue('ausleihen', 'status') ?? "reserviert",
      }),

      // the review shows what this step sets itself — changeable on „Deine Anwendung“, not here
      settings: () => [setting('ausleihen', 'status', policyFixedValue('ausleihen', 'status') ?? "reserviert")],

      // the planner's assumptions that first act here — shown once with „Passt“ / „ändern“
      notices: () => [{"assumed": "nicht", "id": "rad-station-abholung", "question": "Muss das Rad an der Abholstation stehen?"}],
    },
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'ausleihe-anlegen', ...(options.check ? { check: options.check } : {}), onSuccess: (r) => {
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
    { const v = linkedParams.get('kunde_vorname'); if (v !== null && isEmptyValue(ausleihen.get('kunde_vorname'))) (ausleihen.set as (k: string, v: unknown) => void)('kunde_vorname', coerce(ausleihen, 'kunde_vorname', v)); }
    { const v = linkedParams.get('kunde_nachname'); if (v !== null && isEmptyValue(ausleihen.get('kunde_nachname'))) (ausleihen.set as (k: string, v: unknown) => void)('kunde_nachname', coerce(ausleihen, 'kunde_nachname', v)); }
    { const v = linkedParams.get('kunde_telefon'); if (v !== null && isEmptyValue(ausleihen.get('kunde_telefon'))) (ausleihen.set as (k: string, v: unknown) => void)('kunde_telefon', coerce(ausleihen, 'kunde_telefon', v)); }
    { const v = linkedParams.get('kunde_email'); if (v !== null && isEmptyValue(ausleihen.get('kunde_email'))) (ausleihen.set as (k: string, v: unknown) => void)('kunde_email', coerce(ausleihen, 'kunde_email', v)); }
    { const v = linkedParams.get('abholtag'); if (v !== null && isEmptyValue(ausleihen.get('abholtag'))) (ausleihen.set as (k: string, v: unknown) => void)('abholtag', coerce(ausleihen, 'abholtag', v)); }
    { const v = linkedParams.get('rueckgabetag'); if (v !== null && isEmptyValue(ausleihen.get('rueckgabetag'))) (ausleihen.set as (k: string, v: unknown) => void)('rueckgabetag', coerce(ausleihen, 'rueckgabetag', v)); }
    {
      const cur = forms.ausleihen.get('rad');
      const fromLink = linkedParams.get('rad');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.ausleihen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('raeder', id).then(rec => {
        if (!on || !rec) return;
        picks.rad.adopt(rec);
        const name = picks.rad.labelOf(rec.id) ?? rec.id;
        (forms.ausleihen.set as (k: string, v: unknown, l?: string) => void)('rad', rec.id, name);
        prefillFrom('rad', rec);
      }).catch(() => undefined);
    }
    {
      const cur = forms.ausleihen.get('abholstation');
      const fromLink = linkedParams.get('abholstation');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.ausleihen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('stationen', id).then(rec => {
        if (!on || !rec) return;
        picks.abholstation.adopt(rec);
        const name = picks.abholstation.labelOf(rec.id) ?? rec.id;
        (forms.ausleihen.set as (k: string, v: unknown, l?: string) => void)('abholstation', rec.id, name);
        prefillFrom('abholstation', rec);
      }).catch(() => undefined);
    }
    {
      const cur = forms.ausleihen.get('rueckgabestation');
      const fromLink = linkedParams.get('rueckgabestation');
      const unnamed = typeof cur === 'string' && cur !== '' && !forms.ausleihen.labels[cur] ? cur : null;
      const id = fromLink && isEmptyValue(cur) ? fromLink : unnamed;
      if (id) void servicePort.get('stationen', id).then(rec => {
        if (!on || !rec) return;
        picks.rueckgabestation.adopt(rec);
        const name = picks.rueckgabestation.labelOf(rec.id) ?? rec.id;
        (forms.ausleihen.set as (k: string, v: unknown, l?: string) => void)('rueckgabestation', rec.id, name);
        prefillFrom('rueckgabestation', rec);
      }).catch(() => undefined);
    }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: AusleiheAnlegenFieldKey) => {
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
  const pickMany = (field: AusleiheAnlegenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)));
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); };

  return {
    slug: 'ausleihe-anlegen' as const,
    draftKey: 'ausleihe-anlegen' as const,    entity: 'ausleihen' as const,
    form: ausleihen,
    forms, formList, picks, submit, steps,    reviewStep: AUSLEIHEANLEGEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type AusleiheAnlegenFlow = ReturnType<typeof useAusleiheAnlegenFlow>;
