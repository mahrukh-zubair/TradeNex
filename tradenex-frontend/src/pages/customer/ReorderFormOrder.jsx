import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { getReorderFromOrderApi } from '../../api/batch.api';
import { addToCart } from '../../store/slices/cartSlice';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/common/Spinner';
import { formatCurrency } from '../../utils/formatters';
import {
  ArrowLeft, CheckCircle, AlertTriangle, XCircle,
  ShoppingCart, RefreshCw, Zap, Droplets,
} from 'lucide-react';
import toast from 'react-hot-toast';

// ── Color swatch ──────────────────────────────────────────────
function ColorSwatch({ hex, size = 'md' }) {
  const sizes = { sm: 'w-5 h-5', md: 'w-8 h-8', lg: 'w-12 h-12' };
  if (!hex) return (
    <div className={`${sizes[size]} rounded-lg bg-slate-100 border border-slate-200
                     flex items-center justify-center text-slate-300 text-xs`}>
      —
    </div>
  );
  return (
    <div
      className={`${sizes[size]} rounded-lg border border-black/10 shadow-sm shrink-0`}
      style={{ backgroundColor: `#${hex}` }}
      title={`#${hex}`}
    />
  );
}

// ── Similarity meter ──────────────────────────────────────────
function SimilarityMeter({ score }) {
  const getColor = (s) => {
    if (s === 100) return { bar: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' };
    if (s >= 99)   return { bar: 'bg-green-500',   text: 'text-green-700',   bg: 'bg-green-50 border-green-200' };
    if (s >= 97)   return { bar: 'bg-lime-500',     text: 'text-lime-700',    bg: 'bg-lime-50 border-lime-200' };
    if (s >= 95)   return { bar: 'bg-yellow-500',   text: 'text-yellow-700',  bg: 'bg-yellow-50 border-yellow-200' };
    return               { bar: 'bg-red-400',       text: 'text-red-700',     bg: 'bg-red-50 border-red-200' };
  };
  const getLabel = (s) => {
    if (s === 100) return 'Perfect Match';
    if (s >= 99)   return 'Excellent';
    if (s >= 97)   return 'Very Good';
    if (s >= 95)   return 'Good Match';
    return 'Below Threshold';
  };
  const c = getColor(score);
  return (
    <div className={`rounded-xl px-3 py-2 border ${c.bg}`}>
      <div className="flex items-center justify-between mb-1.5">
        <span className={`text-xs font-bold ${c.text}`}>
          {score?.toFixed(1)}% — {getLabel(score)}
        </span>
      </div>
      <div className="w-full bg-white/60 rounded-full h-2 overflow-hidden">
        <div
          className={`${c.bar} h-2 rounded-full transition-all duration-700`}
          style={{ width: `${Math.min(score, 100)}%` }}
        />
      </div>
    </div>
  );
}

// ── Status icon ───────────────────────────────────────────────
function StatusIcon({ status }) {
  if (status === 'ExactAvailable' || status === 'GenericAvailable')
    return <CheckCircle size={20} className="text-emerald-500 shrink-0" />;
  if (status === 'AlternativeFound')
    return <AlertTriangle size={20} className="text-amber-500 shrink-0" />;
  return <XCircle size={20} className="text-red-500 shrink-0" />;
}

// ── Single item row ───────────────────────────────────────────
function ReorderItem({ item, onAddToCart }) {
  const [qty,      setQty]      = useState(item.Quantity);
  const [expanded, setExpanded] = useState(false);
  const [adding,   setAdding]   = useState(false);

  const maxStock = item.availableStock || 0;

  const statusBg = {
    ExactAvailable:   'border-emerald-200 bg-emerald-50/30',
    GenericAvailable: 'border-emerald-200 bg-emerald-50/30',
    AlternativeFound: 'border-amber-200   bg-amber-50/30',
    NoMatch:          'border-red-200     bg-red-50/30',
  };

  const handleAdd = async (batchId, variantId) => {
    if (qty < 1) return toast.error('Quantity must be at least 1');
    if (qty > maxStock) return toast.error(`Only ${maxStock} units available`);
    setAdding(true);
    try {
      await onAddToCart(variantId, qty, batchId);
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className={`card overflow-hidden border ${statusBg[item.status]}`}>
      <div className="p-5">
        <div className="flex items-start gap-3">
          <StatusIcon status={item.status} />
          <div className="flex-1 min-w-0">

            {/* Header */}
            <div className="flex items-start justify-between gap-2 mb-1">
              <div>
                <p className="font-display font-semibold text-slate-900">
                  {item.ProductName}
                </p>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  {item.VariantName}: {item.VariantValue} · Originally ordered: {item.Quantity} units
                </p>
              </div>
              {/* Original batch color swatch */}
              {item.PigmentHexCode && (
                <ColorSwatch hex={item.PigmentHexCode} size="lg" />
              )}
            </div>

            {/* Status message */}
            <p className={`text-sm font-medium mt-2 ${
              item.status === 'NoMatch'
                ? 'text-red-600'
                : item.status === 'AlternativeFound'
                ? 'text-amber-700'
                : 'text-emerald-700'
            }`}>
              {item.message}
            </p>

            {/* ── Exact / Generic match action ── */}
            {(item.status === 'ExactAvailable' || item.status === 'GenericAvailable') && (
              <div className="mt-4 bg-white rounded-xl border border-emerald-100 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    {item.BatchCode && (
                      <p className="text-xs font-mono font-semibold text-slate-600">
                        Batch: {item.BatchCode}
                      </p>
                    )}
                    <p className="text-xs text-slate-400 mt-0.5">
                      {item.availableStock} units available ·{' '}
                      {formatCurrency(item.UnitPrice)} / unit
                    </p>
                  </div>
                  {/* Attributes */}
                  <div className="flex items-center gap-3">
                    {item.PigmentHexCode && (
                      <div className="flex items-center gap-1.5">
                        <ColorSwatch hex={item.PigmentHexCode} size="md" />
                        <span className="text-xs font-mono text-slate-500">
                          #{item.PigmentHexCode}
                        </span>
                      </div>
                    )}
                    {item.TensileStrengthPSI && (
                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <Zap size={12} className="text-orange-500" />
                        {Number(item.TensileStrengthPSI).toFixed(0)} PSI
                      </div>
                    )}
                  </div>
                </div>

                {/* Quantity selector + Add */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden">
                    <button
                      onClick={() => setQty(q => Math.max(1, q - 1))}
                      className="px-3 py-2 text-slate-600 hover:bg-slate-50 transition text-sm"
                    >
                      −
                    </button>
                    <input
                      type="number" min="1" max={maxStock}
                      value={qty}
                      onChange={e => setQty(Math.min(maxStock, Math.max(1, +e.target.value)))}
                      className="w-16 text-center text-sm font-semibold text-slate-800
                                 border-x border-slate-200 py-2 focus:outline-none"
                    />
                    <button
                      onClick={() => setQty(q => Math.min(maxStock, q + 1))}
                      className="px-3 py-2 text-slate-600 hover:bg-slate-50 transition text-sm"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => handleAdd(item.BatchID || null, item.VariantID)}
                    disabled={adding}
                    className="btn-primary flex-1 flex items-center justify-center gap-2 text-sm"
                  >
                    <ShoppingCart size={14} />
                    {adding ? 'Adding...' : `Add ${qty} to Cart`}
                  </button>
                </div>
              </div>
            )}

            {/* ── Alternative match action ── */}
            {item.status === 'AlternativeFound' && item.recommendation && (
              <div className="mt-4 bg-white rounded-xl border border-amber-100 p-4">
                {/* Similarity score */}
                <div className="mb-3">
                  <SimilarityMeter score={item.recommendation.SimilarityScore} />
                </div>

                {/* Side by side comparison */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {/* Original batch */}
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-xs font-semibold text-slate-500 mb-2 uppercase tracking-wide">
                      Original Batch
                    </p>
                    <p className="font-mono text-xs text-slate-700 font-bold mb-2">
                      {item.BatchCode}
                    </p>
                    {item.PigmentHexCode && (
                      <div className="flex items-center gap-2 mb-1.5">
                        <ColorSwatch hex={item.PigmentHexCode} size="md" />
                        <span className="text-xs font-mono text-slate-500">
                          #{item.PigmentHexCode}
                        </span>
                      </div>
                    )}
                    {item.TensileStrengthPSI && (
                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <Zap size={11} className="text-orange-500" />
                        {Number(item.TensileStrengthPSI).toFixed(0)} PSI
                      </div>
                    )}
                    {item.ViscosityIndex && (
                      <div className="flex items-center gap-1 text-xs text-slate-600 mt-1">
                        <Droplets size={11} className="text-blue-500" />
                        VI: {Number(item.ViscosityIndex).toFixed(3)}
                      </div>
                    )}
                    <p className="text-xs text-red-500 mt-2 font-medium">
                      Out of stock
                    </p>
                  </div>

                  {/* Recommended batch */}
                  <div className="bg-amber-50 rounded-xl p-3 border border-amber-100">
                    <p className="text-xs font-semibold text-amber-700 mb-2 uppercase tracking-wide">
                      Best Alternative
                    </p>
                    <p className="font-mono text-xs text-slate-700 font-bold mb-2">
                      {item.recommendation.BatchCode}
                    </p>
                    {item.recommendation.PigmentHexCode && (
                      <div className="flex items-center gap-2 mb-1.5">
                        <ColorSwatch hex={item.recommendation.PigmentHexCode} size="md" />
                        <span className="text-xs font-mono text-slate-500">
                          #{item.recommendation.PigmentHexCode}
                        </span>
                      </div>
                    )}
                    {item.recommendation.TensileStrengthPSI && (
                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <Zap size={11} className="text-orange-500" />
                        {Number(item.recommendation.TensileStrengthPSI).toFixed(0)} PSI
                      </div>
                    )}
                    {item.recommendation.ViscosityIndex && (
                      <div className="flex items-center gap-1 text-xs text-slate-600 mt-1">
                        <Droplets size={11} className="text-blue-500" />
                        VI: {Number(item.recommendation.ViscosityIndex).toFixed(3)}
                      </div>
                    )}
                    <p className="text-xs text-emerald-600 mt-2 font-medium">
                      {item.recommendation.QuantityAvailable} in stock
                    </p>
                  </div>
                </div>

                {/* Quantity + Add alternative */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden">
                    <button
                      onClick={() => setQty(q => Math.max(1, q - 1))}
                      className="px-3 py-2 text-slate-600 hover:bg-slate-50 transition text-sm"
                    >
                      −
                    </button>
                    <input
                      type="number" min="1"
                      max={item.recommendation.QuantityAvailable}
                      value={qty}
                      onChange={e => setQty(Math.min(
                        item.recommendation.QuantityAvailable,
                        Math.max(1, +e.target.value)
                      ))}
                      className="w-16 text-center text-sm font-semibold text-slate-800
                                 border-x border-slate-200 py-2 focus:outline-none"
                    />
                    <button
                      onClick={() => setQty(q => Math.min(item.recommendation.QuantityAvailable, q + 1))}
                      className="px-3 py-2 text-slate-600 hover:bg-slate-50 transition text-sm"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => handleAdd(
                      item.recommendation.BatchID,
                      item.VariantID
                    )}
                    disabled={adding}
                    className="btn-primary flex-1 flex items-center justify-center gap-2 text-sm"
                  >
                    <ShoppingCart size={14} />
                    {adding ? 'Adding...' : `Add ${qty} Alternative to Cart`}
                  </button>
                </div>

                {/* Match type label */}
                <p className="text-xs text-slate-400 mt-2 text-center">
                  {item.recommendation.MatchLabel} · {item.recommendation.SimilarityType} comparison
                </p>
              </div>
            )}

            {/* ── No match ── */}
            {item.status === 'NoMatch' && (
              <div className="mt-3 bg-red-50 rounded-xl p-3 border border-red-100">
                <p className="text-xs text-red-600">
                  No available batch meets the 95% similarity threshold.
                  Contact us to check future availability.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────
export default function ReorderFromOrder() {
  const { orderId } = useParams();
  const navigate    = useNavigate();
  const dispatch    = useDispatch();

  const [plan,    setPlan]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getReorderFromOrderApi(orderId)
      .then(({ data }) => setPlan(data.data))
      .catch(e => {
        toast.error(e.response?.data?.message || 'Failed to load reorder plan');
        navigate('/orders');
      })
      .finally(() => setLoading(false));
  }, [orderId]);

  const handleAddToCart = async (variantId, quantity, batchId) => {
    try {
      await dispatch(addToCart({
        variantId,
        quantity,
        batchId: batchId || null,
      })).unwrap();
      toast.success('Added to cart!');
    } catch (e) {
      toast.error(typeof e === 'string' ? e : 'Failed to add to cart');
    }
  };

  const handleAddAll = async () => {
    if (!plan) return;
    let added = 0;
    for (const item of plan.items) {
      if (item.status === 'NoMatch') continue;

      const batchId   = item.status === 'AlternativeFound'
        ? item.recommendation?.BatchID
        : item.BatchID || null;
      const variantId = item.VariantID;
      const quantity  = item.Quantity;

      try {
        await dispatch(addToCart({ variantId, quantity, batchId })).unwrap();
        added++;
      } catch {}
    }
    if (added > 0) toast.success(`Added ${added} item${added !== 1 ? 's' : ''} to cart`);
    else toast.error('No items could be added');
  };

  if (loading) return <AppLayout><Spinner size="lg" className="h-96" /></AppLayout>;
  if (!plan)   return null;

  const canAddAll = plan.exactMatches + plan.genericMatches + plan.alternatives > 0;

  return (
    <AppLayout>
      {/* Header */}
      <button
        onClick={() => navigate('/orders')}
        className="btn-ghost mb-4 flex items-center gap-1.5"
      >
        <ArrowLeft size={16} /> Back to Orders
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Reorder — Order #{plan.orderId}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            We check if your original batches are still available,
            then suggest the closest match if not.
          </p>
        </div>
        {canAddAll && (
          <button
            onClick={handleAddAll}
            className="btn-primary flex items-center gap-2"
          >
            <ShoppingCart size={16} />
            Add All Available to Cart
          </button>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total Items',    value: plan.totalItems,                            color: 'bg-slate-100 text-slate-700' },
          { label: 'Exact Match',    value: plan.exactMatches + plan.genericMatches,    color: 'bg-emerald-100 text-emerald-700' },
          { label: 'Alternatives',   value: plan.alternatives,                          color: 'bg-amber-100 text-amber-700' },
          { label: 'Unavailable',    value: plan.unavailable,                           color: 'bg-red-100 text-red-700' },
        ].map(({ label, value, color }) => (
          <div key={label} className={`card p-4 text-center ${color}`}>
            <p className="font-display text-3xl font-bold">{value}</p>
            <p className="text-xs font-semibold mt-1 uppercase tracking-wide">{label}</p>
          </div>
        ))}
      </div>

      {/* Info banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-6 flex gap-3">
        <RefreshCw size={18} className="text-blue-500 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-800">
          <p className="font-semibold mb-0.5">How Perfect Match Reorder works</p>
          <p>
            We first check if your original batch is still in stock.
            If not, our Similarity Engine compares pigment RGB values
            (Euclidean distance) and tensile strength (±5% tolerance)
            to find the closest available batch — only suggesting
            matches above <strong>95% similarity</strong>.
          </p>
        </div>
      </div>

      {/* Item list */}
      <div className="space-y-4">
        {plan.items.map((item, i) => (
          <ReorderItem
            key={i}
            item={item}
            onAddToCart={handleAddToCart}
          />
        ))}
      </div>
    </AppLayout>
  );
}