import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Stationen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    stationsname?: string;
    strasse?: string;
    hausnummer?: string;
    postleitzahl?: string;
    ort?: string;
    standort?: GeoLocation; // { lat, long, info }
    stellplaetze?: number;
  };
}

export interface Raeder {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    radnummer?: string;
    typ?: LookupValue;
    tagespreis?: number;
    zustand?: LookupValue;
    station?: RecordUrl; // applookup -> URL zu 'Stationen' Record
  };
}

export interface Ausleihen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    rad?: RecordUrl; // applookup -> URL zu 'Raeder' Record
    kunde_vorname?: string;
    kunde_nachname?: string;
    kunde_telefon?: string;
    kunde_email?: string;
    abholtag?: string; // Format: YYYY-MM-DD oder ISO String
    rueckgabetag?: string; // Format: YYYY-MM-DD oder ISO String
    abholstation?: RecordUrl; // applookup -> URL zu 'Stationen' Record
    rueckgabestation?: RecordUrl; // applookup -> URL zu 'Stationen' Record
    status?: LookupValue;
  };
}

export const APP_IDS = {
  STATIONEN: '6b2929ad85ca6b3cdb8c3dda',
  RAEDER: '6b2929b25b96f1fea56ad85a',
  AUSLEIHEN: '6b2929b227179a66362ed28e',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'raeder': {
    typ: [{ key: "stadtrad", get label() { return lookupLabel('raeder', 'typ', "stadtrad") ?? "Stadtrad"; } }, { key: "e_bike", get label() { return lookupLabel('raeder', 'typ', "e_bike") ?? "E-Bike"; } }, { key: "lastenrad", get label() { return lookupLabel('raeder', 'typ', "lastenrad") ?? "Lastenrad"; } }],
    zustand: [{ key: "bereit", get label() { return lookupLabel('raeder', 'zustand', "bereit") ?? "Bereit"; } }, { key: "in_wartung", get label() { return lookupLabel('raeder', 'zustand', "in_wartung") ?? "In Wartung"; } }, { key: "defekt", get label() { return lookupLabel('raeder', 'zustand', "defekt") ?? "Defekt"; } }],
  },
  'ausleihen': {
    status: [{ key: "reserviert", get label() { return lookupLabel('ausleihen', 'status', "reserviert") ?? "Reserviert"; } }, { key: "abgeholt", get label() { return lookupLabel('ausleihen', 'status', "abgeholt") ?? "Abgeholt"; } }, { key: "zurueckgegeben", get label() { return lookupLabel('ausleihen', 'status', "zurueckgegeben") ?? "Zurückgegeben"; } }, { key: "storniert", get label() { return lookupLabel('ausleihen', 'status', "storniert") ?? "Storniert"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'stationen': {
    'stationsname': 'string/text',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'postleitzahl': 'string/text',
    'ort': 'string/text',
    'standort': 'geo',
    'stellplaetze': 'number',
  },
  'raeder': {
    'radnummer': 'string/text',
    'typ': 'lookup/radio',
    'tagespreis': 'number',
    'zustand': 'lookup/radio',
    'station': 'applookup/select',
  },
  'ausleihen': {
    'rad': 'applookup/select',
    'kunde_vorname': 'string/text',
    'kunde_nachname': 'string/text',
    'kunde_telefon': 'string/tel',
    'kunde_email': 'string/email',
    'abholtag': 'date/date',
    'rueckgabetag': 'date/date',
    'abholstation': 'applookup/select',
    'rueckgabestation': 'applookup/select',
    'status': 'lookup/radio',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
  'stationen': [
    { field: 'station', entity: 'raeder' },
    { field: 'abholstation', entity: 'ausleihen' },
    { field: 'rueckgabestation', entity: 'ausleihen' },
  ],
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateStationen = StripLookup<Stationen['fields']>;
export type CreateRaeder = StripLookup<Raeder['fields']>;
export type CreateAusleihen = StripLookup<Ausleihen['fields']>;