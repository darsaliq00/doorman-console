import { useState } from 'preact/hooks';
import { DownloadSimple, WarningCircle, MagnifyingGlass, Pulse } from '@phosphor-icons/react';
import { get, label, type Bucket } from '../api';
import { Shell } from '../Shell';
import { useShared } from '../live';
import { useDevices } from '../devices';
import { me } from '../state';
import { go } from '../route';
import { UsageChart } from '../ui/UsageChart';
import { downloadCsv, isoDay } from '../csv';
import { bytes } from '../format';

export type Conn = {
  ip: string; mac: string | null; device: string | null; proto: string; to: string; port: number | null; service: string;
  down: number; up: number; state: string | null; ttl: number | null;
};
type Conns = { available: boolean; total?: number; max?: number; internet?: number; shown?: number; connections?: Conn[]; error?: string };
export type App = { name: string; down: number; up: number; conns: number; devices: number; top: string[] };
export type Apps = { available: boolean; small?: boolean; period?: string; apps?: App[] };
type Top = { mac: string; down: number; up: number };
type Usage = { available: boolean; small?: boolean; days?: Bucket[]; hours?: Bucket[]; since?: string | null; top_month?: Top[]; top_today?: Top[] };

const RANGES = [7, 30, 60] as const;

export function Traffic() {
  const devs = useDevices();
  const byMac = new Map((devs.data?.devices ?? []).map((d) => [d.mac, d] as const));
  const nameOf = (mac: string | null, fallback?: string | null) => (mac && byMac.get(mac) ? label(byMac.get(mac)!) : fallback || mac || 'Unknown');
  return (
    <Shell title="Traffic">
      <div class="split">
        <div class="stack"><DataUse nameOf={nameOf} /></div>
        <div class="stack"><AppsInUse nameOf={nameOf} /></div>
      </div>
      <Connections nameOf={nameOf} />
    </Shell>
  );
}

function DataUse({ nameOf }: { nameOf: (mac: string) => string }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const u = useShared<Usage>('usage:' + range, () => get<Usage>('history', { days: String(range) }), 300000);
  const h = u.data;
  const total = (h?.days ?? []).reduce((s, b) => s + b.down + b.up, 0);

  function csv() {
    if (!h?.days) return;
    downloadCsv(`doorman-data-use-${range}-days`, ['date', 'download_bytes', 'upload_bytes'], h.days.map((b) => [isoDay(b.t), b.down, b.up]));
  }
  function csvDevices() {
    if (!h?.top_month) return;
    downloadCsv(`doorman-data-by-device-${range}-days`, ['device', 'mac', 'download_bytes', 'upload_bytes'], h.top_month.map((t) => [nameOf(t.mac), t.mac, t.down, t.up]));
  }
  return (
    <section class="panel" aria-labelledby="use-h">
      <div class="panel-head">
        <h2 id="use-h">Data used</h2>
        <div class="right segmented small" role="group" aria-label="Period">
          {RANGES.map((r) => <button aria-pressed={range === r} onClick={() => setRange(r)}>{r} days</button>)}
        </div>
      </div>
      {u.error ? <p class="panel-body error-text">{u.error}</p>
        : !h ? <div class="panel-body"><span class="skel" style={{ width: '100%', height: '170px' }} /></div>
        : !h.available ? <p class="panel-body muted">{h.small ? 'Graphs are off on this router to save memory (small-router mode).' : 'Counting data needs nlbwmon on the router. Install it from the Store.'}</p> : (
        <div class="panel-body form">
          <p><b class="num">{bytes(total)}</b> <span class="muted">in the last {range} days{h.since ? `, counted since ${new Date(h.since).toLocaleDateString()}` : ''}</span></p>
          <UsageChart data={h.days ?? []} unit="day" />
          {h.top_month?.length ? (
            <ol class="bars compact">
              {h.top_month.slice(0, 6).map((t) => {
                const max = h.top_month![0].down + h.top_month![0].up || 1;
                return <li><a class="name" href={'#/devices/' + encodeURIComponent(t.mac)}>{nameOf(t.mac)}</a><span class="num faint">{bytes(t.down + t.up)}</span><span class="bar"><span style={{ width: ((t.down + t.up) / max) * 100 + '%' }} /></span></li>;
              })}
            </ol>
          ) : null}
          <div class="actions-row">
            <button class="btn quiet small" onClick={csv}><DownloadSimple size={15} />By day (CSV)</button>
            {h.top_month?.length ? <button class="btn quiet small" onClick={csvDevices}><DownloadSimple size={15} />By device (CSV)</button> : null}
          </div>
        </div>
      )}
    </section>
  );
}

function AppsInUse({ nameOf }: { nameOf: (mac: string) => string }) {
  const a = useShared<Apps>('apps', () => get<Apps>('apps'), 30000);
  const list = a.data?.apps ?? [];
  const max = Math.max(1, ...list.map((x) => x.down + x.up));
  return (
    <section class="panel" aria-labelledby="apps-h">
      <div class="panel-head">
        <h2 id="apps-h">Apps in use</h2>
        {list.length ? <button class="right btn quiet small" onClick={() => downloadCsv('doorman-apps', ['app', 'download_bytes', 'upload_bytes', 'connections', 'devices'], list.map((x) => [x.name, x.down, x.up, x.conns, x.devices]))}><DownloadSimple size={15} />CSV</button> : null}
      </div>
      {a.error ? <p class="panel-body error-text">{a.error}</p>
        : !a.data ? <div class="panel-body"><span class="skel" style={{ width: '100%', height: '220px' }} /></div>
        : !a.data.available ? <p class="panel-body muted">{a.data.small ? 'Off on this router to save memory (small-router mode).' : 'Needs nlbwmon on the router. Install it from the Store.'}</p>
        : !list.length ? <p class="panel-body muted">Nothing counted yet.</p> : (
        <>
          <p class="panel-body help">By the kind of traffic, since the counters last started. QUIC is mostly video and Google apps; HTTPS is most other apps and sites.</p>
          <ol class="bars apps">
            {list.slice(0, 12).map((x) => (
              <li>
                <span class="name">{x.name}</span>
                <span class="num faint">{bytes(x.down + x.up)}</span>
                <span class="bar"><span style={{ width: ((x.down + x.up) / max) * 100 + '%' }} /></span>
                <span class="who">{x.devices === 1 ? nameOf(x.top[0]) : `${x.devices} devices, most ${x.top.slice(0, 2).map((m) => nameOf(m)).join(' and ')}`}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function Connections({ nameOf }: { nameOf: (mac: string | null, fallback?: string | null) => string }) {
  const allowed = me.value?.role !== 'viewer';
  const c = useShared<Conns | false>('conns', async () => (allowed ? get<Conns>('conns') : false), 5000);
  const [dev, setDev] = useState('');
  const [q, setQ] = useState('');
  if (!allowed) {
    return (
      <section class="panel" aria-labelledby="cn-h">
        <div class="panel-head"><h2 id="cn-h">Live connections</h2></div>
        <p class="panel-body muted">Where each device connects is shown to the owner and admins only.</p>
      </section>
    );
  }
  const data = c.data || null;
  const all = data?.connections ?? [];
  const s = q.trim().toLowerCase();
  const list = all.filter((x) => (!dev || x.mac === dev) && (!s || x.to.includes(s) || x.service.toLowerCase().includes(s) || nameOf(x.mac, x.device).toLowerCase().includes(s)));
  const macs = [...new Set(all.map((x) => x.mac).filter(Boolean) as string[])];

  return (
    <section class="panel" aria-labelledby="cn-h">
      <div class="panel-head">
        <h2 id="cn-h"><Pulse size={17} class="h-icon" />Live connections</h2>
        {data?.available && <span class="right faint num">{data.internet} to the internet, {data.total} in all</span>}
      </div>
      {c.error ? <div class="empty" role="alert"><WarningCircle size={24} /><p>{c.error}</p></div>
        : !data ? <div class="panel-body"><span class="skel" style={{ width: '100%', height: '240px' }} /></div>
        : !data.available ? <p class="panel-body muted">This router doesn’t show its connection table.</p> : (
        <>
          <div class="panel-body filters">
            <select class="input" aria-label="Device" value={dev} onChange={(e) => setDev((e.target as HTMLSelectElement).value)}>
              <option value="">All devices</option>
              {macs.map((m) => <option value={m}>{nameOf(m, all.find((x) => x.mac === m)?.device)}</option>)}
            </select>
            <label class="search">
              <MagnifyingGlass size={16} />
              <span class="sr">Filter connections</span>
              <input type="search" placeholder="Address or kind" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
            </label>
            <button class="btn quiet small" onClick={() => downloadCsv('doorman-connections', ['device', 'device_ip', 'kind', 'protocol', 'remote_address', 'remote_port', 'download_bytes', 'upload_bytes', 'state'],
              list.map((x) => [nameOf(x.mac, x.device), x.ip, x.service, x.proto, x.to, x.port, x.down, x.up, x.state]))}><DownloadSimple size={15} />CSV</button>
          </div>
          {!list.length ? <p class="panel-body muted">No connections{dev || s ? ' match' : ' right now'}.</p> : (
            <div class="table-wrap">
              <table class="table conns">
                <thead><tr><th>Device</th><th>Kind</th><th>To</th><th class="r">Down</th><th class="r hide-sm">Up</th></tr></thead>
                <tbody>
                  {list.slice(0, 150).map((x) => (
                    <tr onClick={() => x.mac && go('devices', x.mac)} title={x.state ? `TCP ${x.state.replace('_', ' ')}` : undefined}>
                      <td>{nameOf(x.mac, x.device)}</td>
                      <td>{x.service}</td>
                      <td class="mono">{x.to}{x.port ? <span class="faint">:{x.port}</span> : null}</td>
                      <td class="r num">{bytes(x.down)}</td>
                      <td class="r num hide-sm">{bytes(x.up)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {list.length > 150 && <p class="panel-foot">Showing the 150 busiest. Download the CSV for all {list.length}.</p>}
        </>
      )}
    </section>
  );
}
