import { useEffect, useMemo, useState } from 'react';

type Area = {
  id: string;
  name: string;
  readings: number[];
  latestCount: number;
  changePercent: number;
  rising: boolean;
};
type Alert = {
  id: string;
  areaId: string;
  areaName: string;
  title: string;
  recommendation: string;
  latestCount: number;
  previousCount: number;
  changePercent: number;
  timestamp: string;
  acknowledged: boolean;
  resolved: boolean;
};
type Dashboard = {
  sourceLabel: string;
  rule: string;
  rulePercent: number;
  timestamps: string[];
  areas: Area[];
  latestTotal: number;
  alerts: Alert[];
};

const colors = ['#438866', '#c1792d', '#6682a5'];
const positions: Record<string, string> = {
  'market-centre': 'one',
  'east-walkway': 'two',
  'south-entrance': 'three',
};

function TimeSeries({ dashboard }: { dashboard: Dashboard }) {
  const width = 720;
  const height = 190;
  const left = 42;
  const right = 12;
  const top = 14;
  const bottom = 34;
  const values = dashboard.areas.flatMap((area) => area.readings);
  const maxValue = Math.ceil(Math.max(...values, 1) / 25) * 25;
  const x = (index: number) => left + index * ((width - left - right) / Math.max(dashboard.timestamps.length - 1, 1));
  const y = (value: number) => height - bottom - (value / maxValue) * (height - top - bottom);

  return (
    <div className="chart-scroll">
      <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Simulated pedestrian readings by area over time">
        {[0, 0.5, 1].map((fraction) => {
          const value = Math.round(maxValue * fraction);
          const py = y(value);
          return <g key={fraction}><line x1={left} x2={width - right} y1={py} y2={py} className="chart-grid" /><text x={left - 9} y={py + 4} textAnchor="end" className="chart-label">{value}</text></g>;
        })}
        {dashboard.timestamps.map((timestamp, index) => <text key={timestamp} x={x(index)} y={height - 10} textAnchor="middle" className="chart-label">{timestamp}</text>)}
        {dashboard.areas.map((area, areaIndex) => {
          const points = area.readings.map((value, index) => `${x(index)},${y(value)}`).join(' ');
          return <g key={area.id}><polyline points={points} fill="none" stroke={colors[areaIndex % colors.length]} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />{area.readings.map((value, index) => <circle key={`${area.id}-${index}`} cx={x(index)} cy={y(value)} r="3.5" fill="white" stroke={colors[areaIndex % colors.length]} strokeWidth="2" />)}</g>;
        })}
      </svg>
    </div>
  );
}

function App() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  const [busyAlert, setBusyAlert] = useState('');
  const openCount = dashboard?.alerts.length ?? 0;
  const shownDate = useMemo(() => new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()), []);

  async function loadDashboard() {
    const response = await fetch('/api/dashboard');
    if (!response.ok) throw new Error('The Node.js API could not provide dashboard data.');
    setDashboard(await response.json() as Dashboard);
  }

  useEffect(() => {
    void loadDashboard().catch(() => setError('Node.js API backend is unavailable. Start it using the run instructions below.'));
  }, []);

  async function actOnAlert(alert: Alert, action: 'acknowledge' | 'resolve') {
    setBusyAlert(alert.id);
    setError('');
    try {
      const response = await fetch(`/api/alerts/${alert.areaId}/${action}`, { method: 'POST' });
      if (!response.ok) throw new Error('Could not update this alert.');
      await loadDashboard();
    } catch {
      setError('Could not update the simulated alert. Check that the Node.js API backend is running.');
    } finally {
      setBusyAlert('');
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">T</div><div><div className="brand-name">Torikoe</div><div className="brand-sub">MARKET OPERATIONS</div></div></div>
        <nav className="nav" aria-label="Main navigation"><div className="nav-label">Workspace</div><div className="nav-item active"><span className="nav-icon">◫</span><span className="nav-text">Overview</span></div></nav>
        <div className="side-bottom"><div className="market-card"><small>ACTIVE LOCATION</small><div className="market-name">Keskustori</div><div className="market-place">Tampere, Finland</div></div><div className="avatar"><div className="avatar-circle">ST</div><div className="avatar-copy"><div className="avatar-name">Staff view</div><div className="avatar-role">Prototype</div></div></div></div>
      </aside>
      <main>
        <div className="topbar"><div className="crumb">Workspace <span> / </span> <b>Overview</b></div><div className="top-right"><div className="demo-pill"><i className="dot" /> {dashboard?.sourceLabel ?? 'SIMULATED DATA'}</div></div></div>
        <section className="heading"><div><div className="eyebrow">Staff dashboard · prototype</div><h1>Keskustori activity</h1><p>Simulated pedestrian readings by area, for staff review.</p></div><div className="today">{shownDate}</div></section>
        {error && <div className="inline-error" role="status">{error}</div>}
        {dashboard ? <>
          <section className="metrics" aria-label="Activity summary"><article className="metric"><div className="metric-top"><span>Simulated people · latest 15 min</span><span className="metric-icon">♙</span></div><div className="metric-value">{dashboard.latestTotal.toLocaleString()}</div><div className="metric-foot">Sum across the three sample areas</div></article><article className="metric"><div className="metric-top"><span>Named areas</span><span className="metric-icon">⌖</span></div><div className="metric-value">{dashboard.areas.length}</div><div className="metric-foot">Schematic market view</div></article><article className="metric"><div className="metric-top"><span>Rising activity alerts</span><span className="metric-icon">↗</span></div><div className="metric-value">{openCount}</div><div className="metric-foot">{openCount ? 'Demo rule matched in sample readings' : 'No open simulated alerts'}</div></article></section>
          <section className="content-grid">
            <article className="panel map-panel"><div className="panel-head"><div><div className="panel-title">Market areas</div><div className="panel-sub">Schematic only · latest sample at {dashboard.timestamps.at(-1)}</div></div><div className="map-legend"><span className="legend-item"><i className="legend-dot" />No rise flagged</span><span className="legend-item"><i className="legend-dot warn" />Rising by demo rule</span></div></div><div className="map-wrap"><div className="map"><div className="square"><div className="plaza-core" /></div><span className="map-label north">NORTH</span><span className="map-label west">WEST</span><span className="map-label east">EAST</span><span className="map-label south">SOUTH</span><span className="map-label center">KESKUSTORI</span>{dashboard.areas.map((area) => <div key={area.id} className={`zone ${positions[area.id] ?? 'one'} ${area.rising ? 'zone-rising' : ''}`}><i className={`zone-bullet ${area.rising ? 'warn' : ''}`} /><div><strong>{area.name}</strong><small>{area.latestCount} people / 15 min</small>{area.rising && <span className="map-alert-tag">RISING</span>}</div></div>)}</div><div className="map-disclaimer"><span><b>Illustrative schematic</b> · not a navigational or safety map</span><span>All readings simulated</span></div></div></article>
            <article className="panel alerts-panel"><div className="panel-head"><div><div className="panel-title">Staff attention</div><div className="panel-sub">Suggested human checks</div></div><span className="alerts-head-right">{openCount} OPEN</span></div><div className="alert-list">{dashboard.alerts.length ? dashboard.alerts.map((alert) => <div className="alert" key={alert.id}><div className="alert-row"><div className="alert-status">↗</div><div className="alert-main"><div className="sim-label">SIMULATED ALERT · {alert.timestamp}</div><div className="alert-title">{alert.title}</div><div className="alert-desc">{alert.changePercent}% above the preceding sample ({alert.previousCount} → {alert.latestCount} people per 15 min).</div><div className="alert-desc recommendation">{alert.recommendation}</div>{alert.acknowledged && <div className="ack-label">Acknowledged by staff</div>}</div></div><div className="alert-actions"><button className="action primary" onClick={() => void actOnAlert(alert, 'acknowledge')} disabled={busyAlert === alert.id || alert.acknowledged}>{alert.acknowledged ? 'Acknowledged' : 'Acknowledge'}</button><button className="action" onClick={() => void actOnAlert(alert, 'resolve')} disabled={busyAlert === alert.id}>Resolve</button></div></div>) : <div className="empty"><span>✓</span>No open simulated alerts.</div>}</div></article>
          </section>
          <section className="panel time-panel"><div className="panel-head"><div><div className="panel-title">Pedestrian activity by area and time</div><div className="panel-sub">Sample counts per 15-minute interval · simulated only</div></div></div><div className="chart-legend">{dashboard.areas.map((area, index) => <span className="chart-legend-item" key={area.id}><i style={{ backgroundColor: colors[index % colors.length] }} />{area.name}</span>)}</div><TimeSeries dashboard={dashboard} /><div className="rule-note"><b>Transparent demo rule.</b> {dashboard.rule} This indicates a change in sample values only; it does not detect real crowds or assess safety.</div></section>
        </> : <div className="panel loading">Waiting for the Node.js API backend…</div>}
        <div className="footer-note"><b>Prototype preview.</b> Every reading and alert is simulated. Torikoe does not receive Keskustori sensor data and does not validate real-world conditions. Staff must check the location directly.</div>
      </main>
    </div>
  );
}

export default App;
