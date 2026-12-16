// The pretend router's live traffic: connections, apps in use and programs.
// Made up for development; shapes match Doorman's router/doorman/traffic.uc.

type Who = { id: string; name: string; role: 'owner' | 'admin' | 'viewer' };

const SERVICES: [string, string, number, number][] = [
  ['TCP', 'HTTPS', 443, 1], ['UDP', 'QUIC', 443, 0.8], ['UDP', 'Calls (STUN)', 3478, 0.1], ['TCP', 'HTTP', 80, 0.05],
  ['UDP', 'NTP', 123, 0.02], ['TCP', 'Google Play', 5228, 0.05], ['UDP', 'Steam', 27036, 0.06], ['UDP', 'WireGuard', 51820, 0.04],
];
const REMOTES = ['142.250.183.46', '157.240.16.52', '104.16.132.229', '52.94.236.248', '13.107.42.14', '23.215.0.136', '149.154.167.51', '34.149.66.165'];
const rnd = (a: number, b: number) => Math.round(a + Math.random() * (b - a));

export function trafficAction(a: string, who: Who, q: URLSearchParams, devices: any[]): [number, unknown] {
  const online = devices.filter((d) => d.online);
  if (a === 'conns') {
    if (who.role === 'viewer') return [400, { error: 'only the owner and admins can see connections' }];
    const list = Array.from({ length: 64 }, (_, i) => {
      const d = online[i % online.length];
      const s = SERVICES[i % 7 === 0 ? 1 : i % 11 === 0 ? 2 : i % 13 === 0 ? 6 : i % 17 === 0 ? 3 : 0];
      const big = i < 6 ? 400e6 / (i + 1) : rnd(2e3, 4e6);
      return { ip: d.ip, mac: d.mac, device: d.name || d.hostname || null, proto: s[0], to: REMOTES[(i * 7) % REMOTES.length], port: s[2], service: s[1],
        down: Math.round(big * (0.7 + Math.random() * 0.6)), up: Math.round(big / rnd(8, 40)), state: s[0] === 'TCP' ? (i % 9 === 0 ? 'time_wait' : 'established') : null, ttl: rnd(20, 7400) };
    }).sort((x, y) => y.down + y.up - x.down - x.up);
    return [200, { available: true, total: 241, max: 31232, internet: list.length, shown: list.length, connections: list }];
  }
  if (a === 'apps') {
    const mac = q.get('mac');
    const k = mac ? 0.2 : 1;
    const apps = [['QUIC', 7.2e9, 0.3e9], ['HTTPS', 5.4e9, 1.1e9], ['Calls (STUN)', 0.6e9, 0.5e9], ['HTTP', 0.21e9, 0.02e9], ['Steam', 0.18e9, 0.01e9], ['DNS', 0.03e9, 0.01e9], ['NTP', 0.002e9, 0.002e9]]
      .map(([name, d, u], i) => ({ name, down: Math.round((d as number) * k), up: Math.round((u as number) * k), conns: rnd(20, 900), devices: mac ? 1 : Math.max(1, 8 - i), top: (mac ? [mac] : online.slice(i % 3, i % 3 + 3).map((x) => x.mac)) }));
    return [200, { available: true, period: 'current nlbwmon period', apps }];
  }
  const procs = [['AdGuardHome', 2.4, 64.9e6], ['tailscaled', 1.1, 38.2e6], ['dnsmasq', 0.4, 3.1e6], ['hostapd', 0.6, 4.4e6], ['uhttpd', 0.3, 2.2e6],
    ['nlbwmon', 0.2, 1.9e6], ['netifd', 0.1, 2.4e6], ['odhcpd', 0, 1.2e6], ['ubusd', 0, 1.1e6], ['rpcd', 0, 2.9e6], ['logd', 0, 1.0e6], ['ksoftirqd/0', 0.5, 0]]
    .map(([name, cpu, memory]) => ({ name, cpu: Math.max(0, Math.round(((cpu as number) + (Math.random() - 0.5) * 0.4) * 10) / 10), memory, count: name === 'uhttpd' ? 2 : 1 }))
    .sort((x, y) => y.cpu - x.cpu || (y.memory as number) - (x.memory as number));
  return [200, { cpu: Math.round((6 + Math.random() * 4) * 10) / 10, cores: 4, memory: { total: 256 * 1024 * 1024, available: 151 * 1024 * 1024 }, processes: procs }];
}
