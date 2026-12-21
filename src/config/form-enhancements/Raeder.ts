// Auto-generated. Per-entity form-enhancements config for "Räder".
// Written by the backend form polish (app/services/form_polish.py) from the
// generator's manifest; scripts/parse-formulas.mjs expands the formula strings.
// Schema: see ./types.ts.

import type { FormEnhancements } from './types';

export const formEnhancements: FormEnhancements = {
  fieldOrder: [{"row": ["radnummer", "typ"], "cols": "1fr 1fr"}, {"row": ["tagespreis", "zustand"], "cols": "1fr 1fr"}, "station"],
  defaults: {
    'zustand': { kind: 'lookup', key: 'bereit', label: 'Bereit' },
  },
  computed: {},
};

export const computedDeps: Record<string, string[]> = {};
export const computedApplookupRefs: Record<string, {lookupKey: string}[]> = {};
