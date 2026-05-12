export default function SimilarityMeter({ score, type, size = 'md', showLabel = true }) {
  const getColor = (s) => {
    if (s === 100) return { bar: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' };
    if (s >= 99)  return { bar: 'bg-green-500',   text: 'text-green-700',   bg: 'bg-green-50',   border: 'border-green-200' };
    if (s >= 97)  return { bar: 'bg-lime-500',     text: 'text-lime-700',    bg: 'bg-lime-50',    border: 'border-lime-200' };
    if (s >= 95)  return { bar: 'bg-yellow-500',   text: 'text-yellow-700',  bg: 'bg-yellow-50',  border: 'border-yellow-200' };
    return             { bar: 'bg-red-400',        text: 'text-red-700',     bg: 'bg-red-50',     border: 'border-red-200' };
  };

  const getLabel = (s) => {
    if (s === 100) return 'Perfect Match';
    if (s >= 99)  return 'Excellent Match';
    if (s >= 97)  return 'Very Good Match';
    if (s >= 95)  return 'Good Match';
    return 'Below Threshold';
  };

  const colors = getColor(score);
  const label  = getLabel(score);
  const heights = { sm: 'h-1.5', md: 'h-2', lg: 'h-3' };

  return (
    <div className={`rounded-xl px-3 py-2 border ${colors.bg} ${colors.border}`}>
      <div className="flex items-center justify-between mb-1.5">
        <span className={`text-xs font-bold ${colors.text}`}>
          {score?.toFixed(1)}% {showLabel && `— ${label}`}
        </span>
        {type && (
          <span className="text-xs text-slate-400 font-medium">{type}</span>
        )}
      </div>
      <div className={`w-full bg-white/60 rounded-full overflow-hidden ${heights[size]}`}>
        <div
          className={`${colors.bar} ${heights[size]} rounded-full transition-all duration-700`}
          style={{ width: `${Math.min(score, 100)}%` }}
        />
      </div>
    </div>
  );
}