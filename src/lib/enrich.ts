import type { EnrichedAusleihen, EnrichedRaeder } from '@/types/enriched';
import type { Ausleihen, Raeder, Stationen } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface RaederMaps {
  stationenMap: Map<string, Stationen>;
}

export function enrichRaeder(
  raeder: Raeder[],
  maps: RaederMaps
): EnrichedRaeder[] {
  return raeder.map(r => ({
    ...r,
    stationName: resolveDisplay(r.fields.station, maps.stationenMap, 'stationsname'),
  }));
}

interface AusleihenMaps {
  raederMap: Map<string, Raeder>;
  stationenMap: Map<string, Stationen>;
}

export function enrichAusleihen(
  ausleihen: Ausleihen[],
  maps: AusleihenMaps
): EnrichedAusleihen[] {
  return ausleihen.map(r => ({
    ...r,
    radName: resolveDisplay(r.fields.rad, maps.raederMap, 'radnummer'),
    abholstationName: resolveDisplay(r.fields.abholstation, maps.stationenMap, 'stationsname'),
    rueckgabestationName: resolveDisplay(r.fields.rueckgabestation, maps.stationenMap, 'stationsname'),
  }));
}
