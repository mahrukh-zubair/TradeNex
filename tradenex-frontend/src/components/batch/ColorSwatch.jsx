export default function ColorSwatch({ hex, size = 'md', showHex = false, label = '' }) {
  const sizes = { sm: 'w-5 h-5', md: 'w-8 h-8', lg: 'w-12 h-12', xl: 'w-16 h-16' };

  if (!hex) return (
    <div className={`${sizes[size]} rounded-lg bg-slate-100 border border-slate-200
                     flex items-center justify-center`}>
      <span className="text-slate-300 text-xs">—</span>
    </div>
  );

  // Determine if text should be light or dark based on luminance
  const r = parseInt(hex.slice(0,2), 16);
  const g = parseInt(hex.slice(2,4), 16);
  const b = parseInt(hex.slice(4,6), 16);
  const luminance = (0.299*r + 0.587*g + 0.114*b) / 255;
  const textColor = luminance > 0.5 ? '#374151' : '#ffffff';

  return (
    <div className="flex items-center gap-2">
      <div
        className={`${sizes[size]} rounded-lg border border-black/10 shadow-sm shrink-0`}
        style={{ backgroundColor: `#${hex}` }}
        title={`#${hex}`}
      >
        {label && (
          <span className="text-xs font-bold flex items-center justify-center h-full"
            style={{ color: textColor }}>
            {label}
          </span>
        )}
      </div>
      {showHex && (
        <span className="font-mono text-xs text-slate-500">#{hex}</span>
      )}
    </div>
  );
}