/**
 * Field rules — GENERATED from the app metadata. Do not edit.
 *
 * The mechanical truth about every field: what kind it is, whether the
 * platform's base view marks it required, which lookup keys exist, where an
 * applookup points, what the label is. `useStepForm` validates against these
 * rules and phrases its messages with the real labels; `toWirePayload` uses
 * them to shape the create payload; `SHAPES` tells a page which input FORM
 * fits the data (a date pair wants a calendar, not two fields) — it is a
 * signal, not a gate.
 */
import { appLabel, fieldLabel, lookupLabel } from '@/i18n';
import { formatDate, formatDateTime } from '@/lib/formatters';
import { policyLabel } from './policy';
import { LOOKUP_OPTIONS } from '@/types/app';

export type EntityKey = 'stationen' | 'raeder' | 'ausleihen';

/** The text fields of each entity — what a search may run over (generated;
 *  `never` for an entity without text of its own, e.g. a link table). */
export interface StringFields {
  "stationen": "stationsname" | "strasse" | "hausnummer" | "postleitzahl" | "ort";
  "raeder": "radnummer";
  "ausleihen": "kunde_vorname" | "kunde_nachname" | "kunde_telefon" | "kunde_email";
}
export type StringFieldKey<E extends EntityKey> = E extends keyof StringFields ? StringFields[E] : never;

/** The applookup fields of each entity (generated). A pick stored through
 *  `form.set` on one of these must carry its display name — at compile time
 *  (`StepForm.set`), because the review would otherwise show the id. */
export interface RecordFields {
  "stationen": never;
  "raeder": "station";
  "ausleihen": "rad" | "abholstation" | "rueckgabestation";
}
export type RecordFieldKey<E extends EntityKey> = E extends keyof RecordFields ? RecordFields[E] : never;

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'tel'
  | 'url'
  | 'number'
  | 'bool'
  | 'date'
  | 'datetime'
  | 'lookup'
  | 'multilookup'
  | 'record'
  | 'multirecord'
  | 'file'
  | 'geo';

export interface FieldRule {
  key: string;
  fulltype: string;
  kind: FieldKind;
  /** From the app's base view. A public page may override this per field. */
  required: boolean;
  /** Build-time label — `labelOf()` prefers the runtime i18n bundle. */
  label: string;
  /** Whether a journey may write it as a value. `file` is false: a file is UPLOADED
   *  (`form.file(key)` → FileField; the chosen file travels in the create as a data URL). */
  writable: boolean;
  maxLength?: number;
  /** lookup / multilookup: the ONLY valid write values. */
  options?: string[];
  /** record / multirecord: the target app (always) and its entity key (when inside this appgroup). */
  targetAppId?: string;
  targetEntity?: EntityKey;
  format?: 'currency';
  /** HTML autocomplete token derived from the field name (given-name, email, tel, …). */
  autoComplete?: string;
}

export interface EntityInfo {
  key: EntityKey;
  appId: string;
  label: string;
  /** PascalCase plural — `get<pascal>()` on the service. */
  pascal: string;
  /** The single-record suffix — `create<single>()` on the service. */
  single: string;
}

/** Input-form signals per entity: which data shape each field (pair) has.
 *  `range`  — two date fields that form a stay/period → AvailabilityRangePicker
 *  `choice` — a lookup with few options → ChoiceGroup pills instead of a select
 *  `record` — an applookup → EntitySelectStep with search, never a raw id field
 *  `stock`  — a quantity that has a stock/capacity counterpart → show it, warn on overshoot */
export type Shape =
  | { kind: 'range'; from: string; to: string }
  | { kind: 'choice'; field: string; count: number }
  | { kind: 'record'; field: string; targetEntity?: EntityKey }
  | { kind: 'stock'; field: string };

export const ENTITIES: Record<EntityKey, EntityInfo> = {
  "stationen": {
    "key": "stationen",
    "appId": "6b2929ad85ca6b3cdb8c3dda",
    "label": "Stationen",
    "pascal": "Stationen",
    "single": "StationenEntry"
  },
  "raeder": {
    "key": "raeder",
    "appId": "6b2929b25b96f1fea56ad85a",
    "label": "Räder",
    "pascal": "Raeder",
    "single": "RaederEntry"
  },
  "ausleihen": {
    "key": "ausleihen",
    "appId": "6b2929b227179a66362ed28e",
    "label": "Ausleihen",
    "pascal": "Ausleihen",
    "single": "AusleihenEntry"
  }
};

export const FIELD_RULES: Record<EntityKey, Record<string, FieldRule>> = {
  "stationen": {
    "stationsname": {
      "key": "stationsname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Stationsname",
      "writable": true,
      "maxLength": 4000
    },
    "strasse": {
      "key": "strasse",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Straße",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "address-line1"
    },
    "hausnummer": {
      "key": "hausnummer",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Hausnummer",
      "writable": true,
      "maxLength": 4000
    },
    "postleitzahl": {
      "key": "postleitzahl",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Postleitzahl",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "postal-code"
    },
    "ort": {
      "key": "ort",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Ort",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "address-level2"
    },
    "standort": {
      "key": "standort",
      "fulltype": "geo",
      "kind": "geo",
      "required": true,
      "label": "Standort auf der Karte",
      "writable": true
    },
    "stellplaetze": {
      "key": "stellplaetze",
      "fulltype": "number",
      "kind": "number",
      "required": true,
      "label": "Anzahl Stellplätze",
      "writable": true
    }
  },
  "raeder": {
    "radnummer": {
      "key": "radnummer",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Radnummer",
      "writable": true,
      "maxLength": 4000
    },
    "typ": {
      "key": "typ",
      "fulltype": "lookup/radio",
      "kind": "lookup",
      "required": true,
      "label": "Typ",
      "writable": true,
      "options": [
        "stadtrad",
        "e_bike",
        "lastenrad"
      ]
    },
    "tagespreis": {
      "key": "tagespreis",
      "fulltype": "number",
      "kind": "number",
      "required": true,
      "label": "Tagespreis in Euro",
      "writable": true,
      "format": "currency"
    },
    "zustand": {
      "key": "zustand",
      "fulltype": "lookup/radio",
      "kind": "lookup",
      "required": true,
      "label": "Zustand",
      "writable": true,
      "options": [
        "bereit",
        "in_wartung",
        "defekt"
      ]
    },
    "station": {
      "key": "station",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Aktuelle Station",
      "writable": true,
      "targetAppId": "6b2929ad85ca6b3cdb8c3dda",
      "targetEntity": "stationen"
    }
  },
  "ausleihen": {
    "rad": {
      "key": "rad",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Rad",
      "writable": true,
      "targetAppId": "6b2929b25b96f1fea56ad85a",
      "targetEntity": "raeder"
    },
    "kunde_vorname": {
      "key": "kunde_vorname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Vorname",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "given-name"
    },
    "kunde_nachname": {
      "key": "kunde_nachname",
      "fulltype": "string/text",
      "kind": "text",
      "required": true,
      "label": "Nachname",
      "writable": true,
      "maxLength": 4000,
      "autoComplete": "family-name"
    },
    "kunde_telefon": {
      "key": "kunde_telefon",
      "fulltype": "string/tel",
      "kind": "tel",
      "required": false,
      "label": "Telefon",
      "writable": true,
      "autoComplete": "tel"
    },
    "kunde_email": {
      "key": "kunde_email",
      "fulltype": "string/email",
      "kind": "email",
      "required": false,
      "label": "E-Mail",
      "writable": true,
      "autoComplete": "email"
    },
    "abholtag": {
      "key": "abholtag",
      "fulltype": "date/date",
      "kind": "date",
      "required": true,
      "label": "Abholtag",
      "writable": true
    },
    "rueckgabetag": {
      "key": "rueckgabetag",
      "fulltype": "date/date",
      "kind": "date",
      "required": true,
      "label": "Rückgabetag",
      "writable": true
    },
    "abholstation": {
      "key": "abholstation",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Abholstation",
      "writable": true,
      "targetAppId": "6b2929ad85ca6b3cdb8c3dda",
      "targetEntity": "stationen"
    },
    "rueckgabestation": {
      "key": "rueckgabestation",
      "fulltype": "applookup/select",
      "kind": "record",
      "required": true,
      "label": "Rückgabestation",
      "writable": true,
      "targetAppId": "6b2929ad85ca6b3cdb8c3dda",
      "targetEntity": "stationen"
    },
    "status": {
      "key": "status",
      "fulltype": "lookup/radio",
      "kind": "lookup",
      "required": true,
      "label": "Status",
      "writable": true,
      "options": [
        "reserviert",
        "abgeholt",
        "zurueckgegeben",
        "storniert"
      ]
    }
  }
};

export const SHAPES: Record<EntityKey, Shape[]> = {
  "stationen": [],
  "raeder": [
    {
      "kind": "choice",
      "field": "typ",
      "count": 3
    },
    {
      "kind": "choice",
      "field": "zustand",
      "count": 3
    },
    {
      "kind": "record",
      "field": "station",
      "targetEntity": "stationen"
    }
  ],
  "ausleihen": [
    {
      "kind": "choice",
      "field": "status",
      "count": 4
    },
    {
      "kind": "record",
      "field": "rad",
      "targetEntity": "raeder"
    },
    {
      "kind": "record",
      "field": "abholstation",
      "targetEntity": "stationen"
    },
    {
      "kind": "record",
      "field": "rueckgabestation",
      "targetEntity": "stationen"
    }
  ]
};

/** The fields a record of this entity is recognised by (a person: first and
 *  last name; else its title-like text field) — the same choice the dashboard's
 *  enrichment makes for `<key>Name`. `useRecordSearch` resolves an applookup to
 *  this name (`ctx.ref('gast')` in `toItem`). */
export const DISPLAY_FIELDS: Record<EntityKey, string[]> = {
  "stationen": [
    "stationsname"
  ],
  "raeder": [
    "radnummer"
  ],
  "ausleihen": [
    "kunde_vorname"
  ]
};

/** The display name of a record: its display fields joined, else the first
 *  non-empty text value, else ''. */
/** A display-field value as text: strings as they are, a lookup `{ key, label }`
 *  (either door hydrates lookups to objects) by its label — an entity whose
 *  only title-like field is a lookup/select otherwise had no name at all. */
/** A date reads as a date (a target whose only readable fields are `beginn`/`ende` — Doodle KB 6),
 *  a number as a number; a record URL or a bare id is never a name (0.0.389). */
export function displayPart(v: unknown): string {
  if (typeof v === 'string') {
    const s = v.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return formatDate(s);
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return formatDateTime(s);
    if (/^https?:\/\//.test(s) || /^[0-9a-f]{24}$/i.test(s)) return '';
    return s;
  }
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (v && typeof v === 'object' && 'label' in v) {
    const l = (v as { label?: unknown }).label;
    return l === null || l === undefined ? '' : String(l).trim();
  }
  return '';
}

export function displayNameOf(entity: EntityKey, fields: Record<string, unknown>): string {
  const parts = (DISPLAY_FIELDS[entity] ?? [])
    .map(k => displayPart(fields[k]))
    .filter(v => v !== '');
  if (parts.length > 0) return parts.join(' ');
  for (const [k, rule] of Object.entries(FIELD_RULES[entity] ?? {})) {
    if (rule.kind !== 'text' && rule.kind !== 'email') continue;
    const v = fields[k];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return '';
}

export function ruleOf(entity: EntityKey, key: string): FieldRule | undefined {
  return FIELD_RULES[entity]?.[key];
}

/** The field label as the user sees it — the owner's policy label first (a
 *  public page's "Felder anpassen"), runtime bundle second, generated label last. */
export function labelOf(entity: EntityKey, key: string): string {
  const own = policyLabel(entity, key);
  if (own) return own;
  const fromBundle = fieldLabel(entity, key);
  if (fromBundle !== key) return fromBundle;
  return ruleOf(entity, key)?.label ?? key;
}

export function entityLabel(entity: EntityKey): string {
  const fromBundle = appLabel(entity);
  if (fromBundle !== entity) return fromBundle;
  return ENTITIES[entity]?.label ?? entity;
}

/** Lookup options with runtime labels — the only legitimate source of `{key,label}` pairs. */
export function optionsOf(entity: EntityKey, key: string): Array<{ key: string; label: string }> {
  const generated = (LOOKUP_OPTIONS as Record<string, Record<string, Array<{ key: string; label: string }>>>)[entity]?.[key];
  if (generated && generated.length) return generated.map(o => ({ key: o.key, label: o.label }));
  const keys = ruleOf(entity, key)?.options ?? [];
  return keys.map(k => ({ key: k, label: lookupLabel(entity, key, k) ?? k }));
}

/** „Nicht ausgefüllt“ for a required field, by its kind: a checkbox that is
 *  `false` is NOT filled — the person did not consent (live 03.11.2026: a
 *  consent page validated with the box unticked and the grant took it). Every
 *  other kind is isEmptyValue. */
export function isUnfilled(entity: EntityKey, key: string, v: unknown): boolean {
  if (ruleOf(entity, key)?.kind === 'bool') return v !== true;
  return isEmptyValue(v);
}

export function isEmptyValue(v: unknown): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object' && 'from' in (v as object) && 'to' in (v as object)) {
    const r = v as { from: unknown; to: unknown };
    return isEmptyValue(r.from) && isEmptyValue(r.to);
  }
  return false;
}
