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
    title: 'Real sensor data',
    cls: 'bg-forest-50 text-forest-700 border-forest-200',
    body: "Readings exported from Tampere Reality Twin sensors: entrance counts per 15 minutes, temperature, and wind. Shown across Today's Data, summary figures, and the activity chart.",
  },
  {
    Icon: Sigma,
    title: 'Derived indicators',
    cls: 'bg-warn-soft text-warn-ink border-warn/25',
    body: 'Values Torikoe calculates from real data: step-change percentages, rising alerts, freeze-thaw checks, wind chill, and simple +15/+30 min trend estimates.',
  },
  {
    Icon: FlaskConical,
    title: 'Simulated scenarios',
    cls: 'bg-sim-soft text-sim-ink border-sim/25',
    body: 'Conditions adjusted in the What-If Sandbox and the service-robot routes derived from them. Nothing simulated modifies real sensor files or controls hardware.',
  },
]

function formatRange(first?: string, last?: string): string {
  if (!first && !last) return '—'
  if (!first) return `— – ${last}`
  if (!last) return `${first} – —`
  const [firstDate] = first.split(' ')
  const [lastDate, lastTime] = last.split(' ')
  const end = firstDate === lastDate && lastTime ? lastTime : last
  return `${first} – ${end}`
}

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
      setToast(mode === 'mock' ? 'Backend offline — showing bundled demo data.' : 'Sensor CSV files reloaded.')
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
      <div className="grid divide-y divide-line overflow-hidden rounded-[8px] border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
        {EXPLAIN.map(({ Icon, title, cls, body }) => (
          <div key={title} className="p-4">
            <div className="flex items-center gap-2">
              <span className={`grid h-6 w-6 place-items-center rounded-[5px] border ${cls}`}>
                <Icon size={13} strokeWidth={1.8} />
              </span>
              <h3 className="font-display text-[14.5px] font-semibold text-ink">{title}</h3>
            </div>
            <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </div>

      <Card
        title="Reality Twin sensor files"
        subtitle={
          mode === 'mock'
            ? 'Backend offline. Showing the bundled demo export that mirrors the CSV structure.'
            : 'Loaded from backend/data/reality-twin/*.csv'
        }
        actions={
          <>
            <ApiModeBadge />
            <button
              type="button"
              onClick={reload}
              disabled={reloading}
              className="inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-forest-600 px-3 text-[12px] font-semibold text-white hover:bg-forest-700 disabled:opacity-60"
            >
              <RefreshCw size={12} className={reloading ? 'animate-spin' : ''} /> Reload CSVs
            </button>
          </>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="border-b border-line bg-canvas/70 text-[12px] font-semibold text-muted">
              <tr>
                <th className="px-5 py-2.5">File</th>
                <th className="px-3 py-2.5">Sensor ID</th>
                <th className="px-3 py-2.5 text-right">Rows</th>
                <th className="px-3 py-2.5">Time range</th>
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
                          <Database size={13} className="shrink-0 text-faint" />
                          <span className="font-mono text-[11.5px]">{f.fileName}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="flex flex-wrap gap-1">
                          {(f.sensorIds ?? []).map((s) => (
                            <span key={s} className="rounded-[4px] border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10.5px] text-ink-2">
                              {s}
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right tnum">{fmt(f.rowCount)}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-muted tnum">
                        {formatRange(f.firstTimestamp, f.lastTimestamp)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {gaps.length === 0 ? (
                          <span className="text-forest-700">None</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setOpen(isOpen ? null : f.fileName)}
                            className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-danger"
                            aria-expanded={isOpen}
                          >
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
                              <span className="font-mono text-[11px]">{g.sensorId ?? 'sensor'}</span> — no data {g.from} to {g.to}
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
            <span className="font-semibold text-ink">Counts are not unique visitors.</span> Each value is a sensor count at an entrance over 15 minutes. The same visitor may pass more than one entrance.
          </li>
          <li>
            <span className="font-semibold text-ink">Alert rule.</span> {dash?.rule ?? 'Loading…'}
          </li>
          <li>
            <span className="font-semibold text-ink">Trend estimates.</span> A simple damped linear step extends the latest 15-minute change as an early-warning guide, not an AI crowd forecast.
          </li>
          <li>
            <span className="font-semibold text-ink">Missing vs zero.</span> Intervals without sensor samples appear as gaps (“No data”). A plotted zero means the sensor reported zero passers-by.
          </li>
          <li>
            <span className="font-semibold text-ink">Connection.</span> Requests go to <span className="font-mono text-[11.5px]">/api</span> (proxied to <span className="font-mono text-[11.5px]">127.0.0.1:3001</span>). If unreachable, the bundled demo export is used and clearly labeled.
          </li>
          <li>
            <span className="font-semibold text-ink">Active dataset.</span> {dash?.sourceLabel ?? '—'}
          </li>
        </ul>
      </Card>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-[6px] bg-ink px-4 py-2 text-[12.5px] font-medium text-white">
          {toast}
        </div>
      )}
    </div>
  )
}
