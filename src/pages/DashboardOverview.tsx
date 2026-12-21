import { useMemo } from 'react';
import { format } from 'date-fns';
import { IconAlertTriangle, IconBike, IconPlus, IconArrowDownRight, IconArrowUpRight } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { EnrichedAusleihen } from '@/types/enriched';
import { lookupKey, formatDate } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, namen } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { MapWidget, type MapMarker } from '@/components/widgets/MapWidget';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { stationen } = data;
  const clock = useClock();
  const todayKey = format(clock, 'yyyy-MM-dd');

  const rueckAction = (r: EnrichedAusleihen) => {
    const go = flowActionFor('ausleihen', 'status', r.record_id, 'zurueckgegeben');
    return go ? { label: tx('Zurücknehmen'), onClick: go } : undefined;
  };
  const abholAction = (r: EnrichedAusleihen) => {
    const go = flowActionFor('ausleihen', 'status', r.record_id, 'abgeholt');
    return go ? { label: tx('Ausgeben'), onClick: go } : undefined;
  };

  const crud = useEntityCrud(data, {
    footer: (top) => {
      if (top.type !== 'ausleihen') return undefined;
      const st = lookupKey(top.record.fields.status);
      return st === 'reserviert' ? abholAction(top.record) : st === 'abgeholt' ? rueckAction(top.record) : undefined;
    },
  });
  const enrichedAusleihen = crud.enriched.ausleihen;
  const enrichedRaeder = crud.enriched.raeder;

  const dayOf = (v?: string) => (v ?? '').slice(0, 10);
  const kunde = (r: EnrichedAusleihen) =>
    [r.fields.kunde_vorname, r.fields.kunde_nachname].filter(Boolean).join(' ') || tx('Ohne Name');

  const abholungen = useMemo(
    () => enrichedAusleihen.filter(r => lookupKey(r.fields.status) === 'reserviert' && dayOf(r.fields.abholtag) === todayKey),
    [enrichedAusleihen, todayKey],
  );
  const rueckgaben = useMemo(
    () => enrichedAusleihen.filter(r => lookupKey(r.fields.status) === 'abgeholt' && dayOf(r.fields.rueckgabetag) === todayKey),
    [enrichedAusleihen, todayKey],
  );
  const ueberfaellig = useMemo(
    () => enrichedAusleihen.filter(r => lookupKey(r.fields.status) === 'abgeholt' && dayOf(r.fields.rueckgabetag) !== '' && dayOf(r.fields.rueckgabetag) < todayKey),
    [enrichedAusleihen, todayKey],
  );
  const unterwegs = enrichedAusleihen.filter(r => lookupKey(r.fields.status) === 'abgeholt').length;
  const bereit = enrichedRaeder.filter(r => lookupKey(r.fields.zustand) === 'bereit').length;
  const nichtBereit = enrichedRaeder.length - bereit;

  const markers: MapMarker[] = stationen.flatMap(s => {
    const geo = s.fields.standort;
    if (!geo) return [];
    const busy = abholungen.some(a => a.fields.abholstation?.endsWith(s.record_id)) || rueckgaben.some(a => a.fields.rueckgabestation?.endsWith(s.record_id));
    const raederHier = enrichedRaeder.filter(r => r.fields.station?.endsWith(s.record_id)).length;
    return [{
      id: `station:${s.record_id}`,
      lat: geo.lat,
      long: geo.long,
      title: s.fields.stationsname ?? tx('Station'),
      subtitle: [[s.fields.strasse, s.fields.hausnummer].filter(Boolean).join(' '), s.fields.ort].filter(Boolean).join(', ') + ` · ${raederHier}/${s.fields.stellplaetze ?? '–'}`,
      tone: busy ? 'warning' : 'primary',
      icon: 'bike' as never,
    }];
  });

  const hasAny = enrichedAusleihen.length > 0;
  let context: string;
  if (abholungen.length > 0 && rueckgaben.length > 0) {
    context = tx`Heute holen ${namen(abholungen.map(kunde))} ab — ${namen(rueckgaben.map(kunde))} bringt Räder zurück.`;
  } else if (abholungen.length > 0) {
    context = tx`Heute holen ${namen(abholungen.map(kunde))} ihr Rad ab.`;
  } else if (rueckgaben.length > 0) {
    context = tx`Heute bringt ${namen(rueckgaben.map(kunde))} das Rad zurück.`;
  } else {
    context = hasAny ? tx`Heute stehen keine Abholungen oder Rückgaben an.` : tx`Lege die erste Ausleihe an, dann siehst du hier den Tag.`;
  }

  const row = (r: EnrichedAusleihen, station: string | undefined, action: ReturnType<typeof rueckAction>) => ({
    id: r.record_id,
    title: `${r.radName || tx('Rad')} · ${kunde(r)}`,
    secondLine: <span className="text-muted-foreground">{station ?? '—'} · {tx`bis ${formatDate(r.fields.rueckgabetag)}`}</span>,
    action,
  });

  const open = (id: string) => {
    const r = enrichedAusleihen.find(x => x.record_id === id);
    if (r) crud.ausleihen.openDetail(r);
  };

  const first = ueberfaellig[0];
  const firstGo = first ? rueckAction(first) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{context}</p>
        </div>
        <a
          href="#/intents/ausleihe-anlegen"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <IconPlus size={16} className="shrink-0" />
          {tx('Ausleihe anlegen')}
        </a>
      </div>

      <DashboardGrid
        variant="split"
        hero={first ? (
          <HeroBanner
            icon={<IconAlertTriangle size={18} />}
            action={firstGo ?? { label: tx('Öffnen'), onClick: () => crud.ausleihen.openDetail(first) }}
          >
            <b>{namen(ueberfaellig.map(kunde))}</b> {tx`— ${countOf('ausleihen', ueberfaellig.length, appLabel('ausleihen'))} überfällig, Rückgabe war ${formatDate(first.fields.rueckgabetag)}.`}
          </HeroBanner>
        ) : undefined}
        kpis={
          <StatStrip>
            <StatStripItem title={tx('Heute abholen')} value={abholungen.length} icon={<IconArrowUpRight size={16} />} />
            <StatStripItem title={tx('Heute zurück')} value={rueckgaben.length} icon={<IconArrowDownRight size={16} />} />
            <StatStripItem title={tx('Unterwegs')} value={unterwegs} icon={<IconBike size={16} />} />
            <StatStripItem
              title={tx('Räder nicht bereit')}
              value={nichtBereit}
              tone={nichtBereit > 0 ? 'warning' : 'default'}
            />
          </StatStrip>
        }
        aside={
          <>
            <WorkList
              title={tx('Heute abholen')}
              items={abholungen.map(r => row(r, r.abholstationName, abholAction(r)))}
              onItemClick={open}
              empty={{ text: tx('Keine Abholungen heute.') }}
            />
            <WorkList
              title={tx('Heute zurückgeben')}
              items={rueckgaben.map(r => row(r, r.rueckgabestationName, rueckAction(r)))}
              onItemClick={open}
              empty={{ text: tx('Keine Rückgaben heute.') }}
            />
          </>
        }
        primary={
          <MapWidget
            markers={markers}
            legend={[
              { label: tx('Station'), tone: 'primary' },
              { label: tx('Heute Abholung/Rückgabe'), tone: 'warning' },
            ]}
            onMarkerClick={m => {
              const s = stationen.find(x => x.record_id === m.id.split(':')[1]);
              if (s) crud.stationen.openDetail(s);
            }}
          />
        }
      />
      {crud.surfaces}
    </div>
  );
}
