import { Fragment, useEffect, useState } from 'react'
import { ChevronDown, Database, FlaskConical, Radio, RefreshCw, Sigma } from 'lucide-react'
import { api } from '../../api/client'
import type { DashboardResponse, SensorsResponse } from '../../api/types'
import useApiMode from '../../hooks/useApiMode'
import { fmt } from '../../lib/format'
import Card from '../../components/ui/Card'
import ApiModeBadge from '../../components/ui/ApiModeBadge'

const EXPLAIN = [
  {
    Icon: Radio,
    title: 'Real data',
    cls: 'bg-forest-50 text-forest-700',
    body: 'Readings exported from the Tampere Reality Twin sensors: corridor counts per 15 minutes, temperature and wind. Shown in Today’s Data, the KPIs and the activity chart.',
  },
  {
    Icon: Sigma,
    title: 'Modelled',
    cls: 'bg-warn-soft text-warn-ink',
    body: 'Values Torikoe calculates from real data: change percentages, rising indicators, alerts, wind chill and the +15/+30 min damped-linear projections.',
  },
  {
    Icon: FlaskConical,
    title: 'Simulated',
    cls: 'bg-sim-soft text-sim-ink',
    body: 'Conditions changed in the What-If Sandbox, and the physical robot actions derived from them. Nothing simulated is written back to sensor data or sent to hardware.',
  },
]

export default function DataSourcesView({ onReloaded }: { onReloaded?: () => void }) {
  const [sensors, setSensors] = useState<SensorsResponse | null>(null)
  const [dash, setDash] = useState<DashboardResponse | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [reloading, setReloading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const mode = useApiMode()

  const load = () => {
    api.sensors().then(setSensors)
    api.dashboardDefault().then(setDash)
  }
  useEffect(load, [])

  const reload = async () => {
    setReloading(true)
    try {
      await api.reloadSensors()
      load()
      onReloaded?.()
      setToast(mode === 'mock' ? 'Backend offline — showing bundled demo data.' : 'Sensor CSVs re-scanned.')
    } catch {
      setToast('Reload failed.')
    } finally {
      setReloading(false)
      setTimeout(() => setToast(null), 2600)
    }
  }

  const files = sensors?.files ?? []

  return (
    <div className="space-y-4">
      <div className="grid divide-y divide-line border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
        {EXPLAIN.map(({ Icon, title, cls, body }) => (
          <div key={title} className="p-4">
            <div className="flex items-center gap-2">
              <span className={`grid h-6 w-6 place-items-center border border-line ${cls}`}>
                <Icon size={13} strokeWidth={1.8} />
              </span>
              <h3 className="font-display text-[13.5px] font-semibold">{title}</h3>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </div>

      <Card
        title="Reality Twin sensor files"
        subtitle={mode === 'mock' ? 'Backend offline. Showing the bundled demo export that mirrors the CSV structure.' : 'Files loaded from backend/data/reality-twin/*.csv'}
        actions={
          <>
            <ApiModeBadge />
            <button
              type="button"
              onClick={reload}
              disabled={reloading}
              className="inline-flex h-7 items-center gap-1.5 border border-forest-600 bg-forest-600 px-2.5 text-[12px] font-semibold text-white hover:bg-forest-700 active:translate-y-px disabled:opacity-60"
            >
              <RefreshCw size={12} className={reloading ? 'animate-spin' : ''} /> Reload CSVs
            </button>
          </>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="border-y border-line bg-canvas/60 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              <tr>
                <th className="px-5 py-2.5">File</th>
                <th className="px-3 py-2.5">Sensor IDs</th>
                <th className="px-3 py-2.5 text-right">Rows</th>
                <th className="px-3 py-2.5">Range</th>
                <th className="px-5 py-2.5 text-right">Gaps</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => {
                const gaps = f.gaps ?? []
                const isOpen = open === f.fileName
                return (
                  <Fragment key={f.fileName}>
                    <tr className="border-b border-line last:border-0">
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2 font-medium text-ink-2">
                          <Database size={13} className="text-faint" />
                          <span className="font-mono text-[11.5px]">{f.fileName}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="flex flex-wrap gap-1">
                          {(f.sensorIds ?? []).map((s) => (
                            <span key={s} className="border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2">
                              {s}
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right tnum">{fmt(f.rowCount)}</td>
                      <td className="px-3 py-3 text-muted tnum">
                        {f.firstTimestamp ?? '—'} – {f.lastTimestamp?.split(' ').pop() ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {gaps.length === 0 ? (
                          <span className="text-forest-700">None</span>
                        ) : (
                          <button type="button" onClick={() => setOpen(isOpen ? null : f.fileName)} className="inline-flex items-center gap-1 font-semibold text-danger" aria-expanded={isOpen}>
                            {gaps.length} gap{gaps.length > 1 ? 's' : ''}
                            <ChevronDown size={13} className={isOpen ? 'rotate-180' : ''} />
                          </button>
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr key={`${f.fileName}-gaps`} className="border-b border-line bg-danger-soft/40">
                        <td colSpan={5} className="px-5 py-2.5 text-[12px] text-ink-2">
                          {gaps.map((g, i) => (
                            <span key={i} className="mr-4">
                              <span className="font-mono text-[11px]">{g.sensorId ?? 'sensor'}</span> · no data {g.from} – {g.to}
                            </span>
                          ))}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
              {files.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-muted">
                    {sensors ? 'No sensor files loaded.' : 'Loading…'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Method notes">
        <ul className="grid gap-3 text-[12.5px] leading-relaxed text-ink-2 md:grid-cols-2">
          <li>
            <span className="font-semibold">Readings are not people.</span> Each value is a sensor count for a corridor over 15 minutes. The same visitor may be counted on several corridors, so totals are never unique-visitor counts.
          </li>
          <li>
            <span className="font-semibold">Alert rule.</span> {dash?.rule ?? 'Loading…'}
          </li>
          <li>
            <span className="font-semibold">Projections.</span> A damped-linear heuristic extends the latest 15-minute change. It's an early-warning indicator, not a forecast of crowd density.
          </li>
          <li>
            <span className="font-semibold">Missing vs zero.</span> Intervals with no samples are shown as gaps (“No data”). A plotted 0 means the sensor reported and counted nobody.
          </li>
          <li>
            <span className="font-semibold">Connection.</span> The UI calls <span className="font-mono text-[11.5px]">/api</span>, proxied to <span className="font-mono text-[11.5px]">127.0.0.1:3001</span>. If unreachable, a bundled demo export is used and labelled as such.
          </li>
          <li>
            <span className="font-semibold">Source.</span> {dash?.sourceLabel ?? '—'}
          </li>
        </ul>
      </Card>

      {toast && <div className="fixed bottom-6 right-6 z-50 border border-ink bg-ink px-4 py-2 font-mono text-[12px] font-medium text-white">{toast}</div>}
    </div>
  )
}
