export default function StatCard({ icon, label, value, sub, color = 'green', loading = false }) {
  const colors = {
    green:  { bg: 'bg-green-50',  icon: 'bg-green-100',  text: 'text-green-700'  },
    blue:   { bg: 'bg-blue-50',   icon: 'bg-blue-100',   text: 'text-blue-700'   },
    amber:  { bg: 'bg-amber-50',  icon: 'bg-amber-100',  text: 'text-amber-700'  },
    red:    { bg: 'bg-red-50',    icon: 'bg-red-100',    text: 'text-red-700'    },
    purple: { bg: 'bg-purple-50', icon: 'bg-purple-100', text: 'text-purple-700' },
  }

  const c = colors[color] || colors.green

  return (
    <div className={`${c.bg} rounded-2xl p-4 flex flex-col gap-2`}>
      <div className="flex items-center justify-between">
        <span className={`${c.icon} w-9 h-9 rounded-xl flex items-center justify-center text-lg`}>
          {icon}
        </span>
        {sub && (
          <span className="text-xs text-gray-400 font-medium">{sub}</span>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="h-6 bg-white/60 rounded-lg animate-pulse w-24" />
          <div className="h-3 bg-white/40 rounded w-16 animate-pulse" />
        </div>
      ) : (
        <>
          <p className={`text-xl font-bold ${c.text} leading-tight`}>{value}</p>
          <p className="text-xs text-gray-500 font-medium">{label}</p>
        </>
      )}
    </div>
  )
}