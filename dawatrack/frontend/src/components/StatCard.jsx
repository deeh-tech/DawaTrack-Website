



import { ArrowUpRight } from 'lucide-react'

export default function StatCard({
  title,
  value,
  note,
  icon: Icon,
  image,
  imageAlt = '',
  subIcon: SubIcon,
  subLabel
}) {
  return (
    <div className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-500">{title}</p>

          {image ? (
            <img
              src={image}
              alt={imageAlt || title}
              className="mt-2 h-14 w-full rounded-xl border border-slate-100 object-cover"
            />
          ) : SubIcon ? (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
              <SubIcon size={15} />
              {subLabel && (
                <span className="text-xs font-semibold">{subLabel}</span>
              )}
            </div>
          ) : null}

          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        </div>

        {Icon && (
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Icon size={21} />
          </div>
        )}
      </div>

      {note && (
        <div className="mt-4 flex items-center gap-1 text-xs">
          <ArrowUpRight size={14} className="text-emerald-600" />
          <span className="font-semibold text-emerald-700">{note}</span>
        </div>
      )}
    </div>
  )
}