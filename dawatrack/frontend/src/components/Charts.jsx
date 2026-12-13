import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const RESERVATION_STATUSES = [
  { key: 'paid', name: 'Paid', color: '#059669' },
  { key: 'pending', name: 'Pending', color: '#d97706' },
  { key: 'completed', name: 'Completed', color: '#0284c7' },
  { key: 'cancelled', name: 'Cancelled', color: '#dc2626' },
]

const UNIQUE_BAR_PALETTE = [
  '#047857',
  '#0f766e',
  '#0369a1',
  '#4338ca',
  '#b45309',
  '#0d9488',
  '#2563eb',
  '#15803d',
]

// Recharts animates <Bar /> upward from the baseline (y = 0) when isAnimationActive is true
const UPWARD_BAR_ANIMATION = {
  isAnimationActive: true,
  animationBegin: 120,
  animationDuration: 950,
  animationEasing: 'ease-out',
}

function normalizeReservationCounts(input) {
  const totals = { paid: 0, pending: 0, completed: 0, cancelled: 0 }

  if (input) {
    const sourceObj =
      input.breakdown && typeof input.breakdown === 'object'
        ? input.breakdown
        : !Array.isArray(input) && typeof input === 'object'
          ? input
          : null

    if (sourceObj) {
      for (const st of RESERVATION_STATUSES) {
        const raw = sourceObj[st.key] ?? sourceObj[st.name] ?? sourceObj[st.name.toUpperCase()]
        if (typeof raw !== 'undefined' && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
          totals[st.key] += Number(raw)
        }
      }
    } else if (Array.isArray(input)) {
      for (const item of input) {
        if (!item || typeof item !== 'object') continue
        const label = String(item.status ?? item.statusLabel ?? item.label ?? item.name ?? '').toLowerCase().trim()
        const val = item.count ?? item.value ?? item.total
        const matched = RESERVATION_STATUSES.find(
          (st) =>
            label === st.key ||
            label === st.name.toLowerCase() ||
            (st.key === 'cancelled' && label === 'canceled')
        )
        if (matched && typeof val !== 'undefined' && val !== null) {
          totals[matched.key] += Number(val) || 0
        } else if (matched) {
          totals[matched.key] += 1
        }
      }
    }
  }

  const grandTotal = Object.values(totals).reduce((acc, n) => acc + n, 0)

  return RESERVATION_STATUSES.map((st) => {
    const count = totals[st.key]
    const pct = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0
    return {
      key: st.key,
      name: st.name,
      value: count,
      pct,
      color: st.color,
    }
  })
}

function renderCalloutLabel(props) {
  const { cx, cy, midAngle, outerRadius, percent, value, name, fill, payload } = props || {}
  if (
    typeof cx !== 'number' ||
    typeof cy !== 'number' ||
    typeof midAngle !== 'number' ||
    typeof outerRadius !== 'number' ||
    !value ||
    payload?.isEmpty ||
    !percent ||
    percent <= 0
  ) {
    return null
  }

  const RADIAN = Math.PI / 180
  const sin = Math.sin(-midAngle * RADIAN)
  const cos = Math.cos(-midAngle * RADIAN)

  const sx = cx + (outerRadius + 2) * cos
  const sy = cy + (outerRadius + 2) * sin
  const mx = cx + (outerRadius + 16) * cos
  const my = cy + (outerRadius + 16) * sin
  const ex = mx + (cos >= 0 ? 12 : -12)
  const ey = my
  const textAnchor = cos >= 0 ? 'start' : 'end'
  const labelX = ex + (cos >= 0 ? 6 : -6)
  const pctText = `${Math.round(percent * 100)}%`

  return (
    <g>
      <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={fill} strokeWidth={1.75} fill="none" />
      <circle cx={sx} cy={sy} r={2.5} fill={fill} />
      <polygon
        points={
          cos >= 0
            ? `${ex},${ey - 3.5} ${ex + 5},${ey} ${ex},${ey + 3.5}`
            : `${ex},${ey - 3.5} ${ex - 5},${ey} ${ex},${ey + 3.5}`
        }
        fill={fill}
      />
      <text x={labelX} y={ey - 2} textAnchor={textAnchor} fill="#0f172a" fontSize={11.5} fontWeight={700}>
        {`${pctText} (${value})`}
      </text>
      <text x={labelX} y={ey + 12} textAnchor={textAnchor} fill="#64748b" fontSize={10.5} fontWeight={600}>
        {name}
      </text>
    </g>
  )
}

function CustomPieTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const item = payload[0]?.payload
  if (!item || item.isEmpty) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
        <p className="font-semibold text-slate-700">No reservations yet</p>
        <p className="text-slate-500">0 reservations (0%)</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
        <span className="font-bold text-slate-900">{item.name}</span>
      </div>
      <p className="mt-1 font-semibold text-slate-700">
        {item.value} reservation{item.value === 1 ? '' : 's'} · {item.pct}%
      </p>
    </div>
  )
}

export function ReservationStatusPieChart({ data }) {
  const allStatuses = normalizeReservationCounts(data)
  const totalCount = allStatuses.reduce((acc, s) => acc + s.value, 0)
  const activeSlices = allStatuses.filter((s) => s.value > 0)

  const pieData =
    activeSlices.length > 0
      ? activeSlices
      : [{ key: 'empty', name: 'No Reservations', value: 1, pct: 0, color: '#e2e8f0', isEmpty: true }]

  return (
    <div className="flex flex-col justify-between gap-4">
      <div className="relative h-72 w-full rounded-2xl border border-slate-100 bg-white p-2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 18, right: 56, bottom: 14, left: 56 }}>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={36}
              outerRadius={66}
              paddingAngle={activeSlices.length > 1 ? 3 : 0}
              stroke="#ffffff"
              strokeWidth={2}
              labelLine={false}
              label={renderCalloutLabel}
              isAnimationActive
              animationDuration={750}
            >
              {pieData.map((entry) => (
                <Cell key={entry.key || entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<CustomPieTooltip />} />
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Total</span>
          <span className="text-lg font-extrabold text-slate-800">{totalCount}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {allStatuses.map((st) => (
          <div
            key={st.key}
            className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2.5"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white"
                style={{ backgroundColor: st.color }}
              />
              <span className="truncate text-xs font-semibold text-slate-700">{st.name}</span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-sm font-bold text-slate-900">{st.value}</span>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {st.pct}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function normalizeInventoryItems(items = []) {
  if (!Array.isArray(items)) return []
  return items.map((item, idx) => ({
    name: item.name ?? item.medicine_name ?? item.title ?? `Item ${idx + 1}`,
    stock: Number(item.stock ?? item.quantity ?? item.stock_level ?? item.value ?? 0) || 0,
    color: item.color ?? UNIQUE_BAR_PALETTE[idx % UNIQUE_BAR_PALETTE.length],
  }))
}

function CustomBarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const item = payload[0]?.payload
  if (!item) return null
  const isLow = item.stock <= 10
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 text-xs shadow-lg">
      <p className="font-bold text-slate-900">{item.name}</p>
      <p className="mt-1 font-semibold text-slate-700">Stock: {item.stock} units</p>
      <p className={`mt-0.5 text-[11px] font-semibold ${isLow ? 'text-amber-600' : 'text-emerald-600'}`}>
        {item.stock === 0 ? 'Out of stock' : isLow ? 'Low stock (≤ 10)' : 'Healthy stock'}
      </p>
    </div>
  )
}

export function InventoryLevelsBarChart({ data = [] }) {
  const chartData = normalizeInventoryItems(data)

  return (
    <div className="flex flex-col justify-between gap-3">
      <div className="h-72 w-full rounded-2xl border border-slate-100 bg-white p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 24, right: 14, left: -16, bottom: 8 }}
            barCategoryGap="24%"
          >
            <defs>
              {chartData.map((entry, idx) => (
                <linearGradient
                  key={`grad-${idx}`}
                  id={`invBarGrad-${idx}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={entry.color} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={entry.color} stopOpacity={0.55} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="name"
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
              interval={0}
              tick={{ fill: '#334155', fontSize: 13, fontWeight: 600 }}
            />
            <YAxis
              domain={[0, 'dataMax + 5']}
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748b', fontSize: 13}}
            />
            <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'rgba(15, 118, 110, 0.07)' }} />
            <Bar
              dataKey="stock"
              name="Stock"
              radius={[10, 10, 2, 2]}
              maxBarSize={44}
              {...UPWARD_BAR_ANIMATION}
            >
              {chartData.map((entry, idx) => (
                <Cell key={`cell-${idx}`} fill={`url(#invBarGrad-${idx})`} stroke={entry.color} strokeWidth={1.2} />
              ))}
              <LabelList
                dataKey="stock"
                position="top"
                fill="#0f172a"
                fontSize={14}
                fontWeight={700}
                offset={6}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {chartData.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-1">
          {chartData.map((item, idx) => (
            <span
              key={`pill-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700"
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="max-w-[120px] truncate">{item.name}</span>
              <span className="font-bold text-slate-900">{item.stock}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function BarsChart({ data = [] }) {
  const rows = Array.isArray(data)
    ? data.map((row, idx) => ({
        month: row.month ?? row.label ?? `M${idx + 1}`,
        value: Number(row.value ?? row.count ?? row.total ?? 0) || 0,
      }))
    : []

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 12, right: 12, left: -16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 14 }} />
          <YAxis
            domain={[0, 'dataMax + 2']}
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#64748b', fontSize: 12 }}
          />
          <Tooltip />
          <Bar
            dataKey="value"
            fill="#059669"
            radius={[8, 8, 2, 2]}
            maxBarSize={40}
            {...UPWARD_BAR_ANIMATION}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}