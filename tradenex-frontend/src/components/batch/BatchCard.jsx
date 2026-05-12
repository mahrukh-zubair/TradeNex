import ColorSwatch from './ColorSwatch';
import SimilarityMeter from './SimilarityMeter';
import { formatDate, formatCurrency } from '../../utils/formatters';
import { Package, Zap, Droplets, CheckCircle } from 'lucide-react';

export default function BatchCard({
  batch,
  isExact       = false,
  isSource      = false,
  onAddToCart   = null,
  onSelect      = null,
  selected      = false,
  showSimilarity = true,
}) {
  const isAvailable = batch.QuantityAvailable > 0 || batch.IsAvailable;

  return (
    <div className={`
      card p-4 transition-all duration-200 cursor-pointer
      ${selected      ? 'ring-2 ring-brand-500 shadow-md'         : 'hover:shadow-md'}
      ${isExact       ? 'border-emerald-300 bg-emerald-50/30'      : ''}
      ${isSource      ? 'border-brand-300 bg-brand-50/30'          : ''}
      ${!isAvailable  ? 'opacity-60'                               : ''}
    `}
      onClick={() => onSelect?.(batch)}
    >
      {/* Header badges */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex flex-wrap gap-1.5">
          {isExact && (
            <span className="badge bg-emerald-100 text-emerald-700 gap-1">
              <CheckCircle size={10} /> Exact Match
            </span>
          )}
          {isSource && (
            <span className="badge bg-brand-100 text-brand-700">Original Batch</span>
          )}
          <span className={`badge ${isAvailable
            ? 'bg-green-100 text-green-700'
            : 'bg-red-100 text-red-600'}`}>
            {isAvailable ? `${batch.QuantityAvailable} in stock` : 'Out of Stock'}
          </span>
        </div>
        {batch.SimilarityScore != null && showSimilarity && !isExact && (
          <span className="text-lg font-display font-bold text-brand-700">
            {batch.SimilarityScore?.toFixed(1)}%
          </span>
        )}
      </div>

      {/* Batch code + date */}
      <p className="font-mono text-sm font-bold text-slate-800 mb-0.5">
        {batch.BatchCode}
      </p>
      <p className="text-xs text-slate-400 mb-3">
        Produced: {formatDate(batch.ProductionDate)}
        {batch.ExpiryDate && ` · Expires: ${formatDate(batch.ExpiryDate)}`}
      </p>

      {/* Attributes grid */}
      <div className="grid grid-cols-1 gap-2 mb-3">
        {/* Color */}
        {batch.PigmentHexCode && (
          <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-2.5">
            <ColorSwatch hex={batch.PigmentHexCode} size="lg" />
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Pigment Color</p>
              <p className="font-mono text-sm text-slate-800">#{batch.PigmentHexCode}</p>
              {(batch.ColorR != null) && (
                <p className="text-xs text-slate-400 mt-0.5">
                  RGB({batch.ColorR}, {batch.ColorG}, {batch.ColorB})
                </p>
              )}
            </div>
          </div>
        )}

        {/* Tensile strength */}
        {batch.TensileStrengthPSI && (
          <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-2.5">
            <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
              <Zap size={18} className="text-orange-600" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tensile Strength</p>
              <p className="font-mono text-sm text-slate-800">
                {Number(batch.TensileStrengthPSI).toFixed(2)} PSI
              </p>
            </div>
          </div>
        )}

        {/* Viscosity */}
        {batch.ViscosityIndex && (
          <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
              <Droplets size={18} className="text-blue-600" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Viscosity Index</p>
              <p className="font-mono text-sm text-slate-800">
                {Number(batch.ViscosityIndex).toFixed(3)}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Similarity meter */}
      {batch.SimilarityScore != null && showSimilarity && !isExact && (
        <div className="mb-3">
          <SimilarityMeter
            score={batch.SimilarityScore}
            type={batch.SimilarityType}
            size="md"
          />
        </div>
      )}

      {/* Match label */}
      {batch.MatchLabel && (
        <p className="text-xs text-slate-500 mb-3">{batch.MatchLabel}</p>
      )}

      {/* Price + action */}
      {batch.UnitPrice && (
        <p className="text-sm font-display font-bold text-slate-900 mb-3">
          {formatCurrency(batch.UnitPrice)} / unit
        </p>
      )}

      {onAddToCart && isAvailable && (
        <button
          onClick={(e) => { e.stopPropagation(); onAddToCart(batch); }}
          className="btn-primary w-full text-sm py-2"
        >
          Add to Cart (Batch {batch.BatchCode})
        </button>
      )}
    </div>
  );
}