// Auto-generated. Per-entity form-enhancements config for "Ausleihen".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: ["rad", {"row": ["kunde_vorname", "kunde_nachname"]}, {"row": ["abholtag", "rueckgabetag"], "cols": "1fr 1fr"}, {"row": ["abholstation", "rueckgabestation"], "cols": "1fr 1fr"}, "status", "kunde_telefon", "kunde_email"],
  defaults: {
    'abholtag': { kind: 'today' },
    'rueckgabetag': { kind: 'todayOffset', days: 3 },
    'status': { kind: 'lookup', key: 'reserviert', label: 'Reserviert' },
  },
  computed: {
    '_ausleihe_dauer_tage': { kind: 'dateDiff', from: 'abholtag', to: 'rueckgabetag', unit: 'days' },
    '_ausleihe_gesamtpreis': { op: 'mul', left: { kind: 'dateDiff', from: 'abholtag', to: 'rueckgabetag', unit: 'days' }, right: { kind: 'applookup', ownKey: 'rad', lookupKey: 'tagespreis' } },
  },
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
