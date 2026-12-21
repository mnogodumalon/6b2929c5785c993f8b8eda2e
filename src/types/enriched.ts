import type { Ausleihen, Raeder } from './app';

export type EnrichedRaeder = Raeder & {
  stationName: string;
};

export type EnrichedAusleihen = Ausleihen & {
  radName: string;
  abholstationName: string;
  rueckgabestationName: string;
};
