import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { getReorderPlanApi } from '../../api/batch.api';
import { addToCart } from '../../store/slices/cartSlice';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/common/Spinner';
import BatchCard from '../../components/batch/BatchCard';
import SimilarityMeter from '../../components/batch/SimilarityMeter';
import ColorSwatch from '../../components/batch/ColorSwatch';
import { formatCurrency } from '../../utils/formatters';
import {
  CheckCircle, AlertTriangle, XCircle,
  ShoppingCart, ArrowLeft, Info, Zap
} from 'lucide-react';
import toast from 'react-hot-toast';

// ── Status icon helper ────────────────────────────────────────
const StatusIcon = ({ status }) => {
  if (status === 'ExactAvailable')  return <CheckCircle  size={20} className="text-emerald-500" />;
  if (status === 'AlternativeFound') return <AlertTriangle size={20} className="text-amber-500" />;
  return <XCircle size={20} className="text-red-500" />;
};

// ── Status color helper ───────────────────────────────────────
const statusBg = {
  ExactAvailable:   'border-emerald-200 bg-emerald-50/40',
  AlternativeFound: 'border-amber-200   bg-amber-50/40',
  NoMatch:          'border-red-200     bg-red-50/40',
};

// ── Single plan item ──────────────────────────────────────────
function PlanItem({ item, onAddToCart }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`card overflow-hidden border ${statusBg[item.status]}`}>
      {/* Item header */}
      <div className="p-5">
        <div className="flex items-start gap-3">
          <StatusIcon status={item.status} />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display font-semibold text-slate-900">{item.ProductName}</p>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  Original: {item.BatchCode} · Qty used: {item.QuantityUsed}
                </p>
              </div>
              {item.PigmentHexCode && (
                <ColorSwatch hex={item.PigmentHexCode} size="lg" showHex />
              )}
            </div>
            <p className="text-sm mt-2 font-medium" style={{
              color: item.status === 'ExactAvailable'   ? '#065f46'
                   : item.status === 'AlternativeFound' ? '#92400e'
                   : '#991b1b'
            }}>
              {item.message}
            </p>
          </div>
        </div>

        {/* Recommendation preview */}
        {item.recommendation && (
          <div className="mt-4 bg-white rounded-xl border border-amber-100 p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                Best Alternative
              </p>
              <SimilarityMeter
                score={item.recommendation.SimilarityScore}
                type={item.recommendation.SimilarityType}
                size="sm"
                showLabel={false}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {item.recommendation.PigmentHexCode && (
                  <div className="flex items-center gap-2">
                    <ColorSwatch hex={item.PigmentHexCode} size="md" />
                    <span className="text-slate-400 text-xs">→</span>
                    <ColorSwatch hex={item.recommendation.PigmentHexCode} size="md" />
                  </div>
                )}
                {item.recommendation.TensileStrengthPSI && (
                  <div className="flex items-center gap-1 text-xs text-slate-600">
                    <Zap size={12} className="text-orange-500" />
                    {Number(item.recommendation.TensileStrengthPSI).toFixed(0)} PSI
                  </div>
                )}
                <div>
                  <p className="font-mono text-sm font-bold text-slate-800">
                    {item.recommendation.BatchCode}
                  </p>
                  <p className="text-xs text-slate-400">
                    {item.recommendation.QuantityAvailable} available
                  </p>
                </div>
              </div>

              <button
                onClick={() => onAddToCart(item.recommendation, item.QuantityUsed)}
                className="btn-primary text-sm px-4 py-2 flex items-center gap-1.5"
              >
                <ShoppingCart size={14} />
                Add × {item.QuantityUsed}
              </button>
            </div>
          </div>
        )}

        {/* Exact match action */}
        {item.status === 'ExactAvailable' && (
          <div className="mt-3 flex items-center justify-between">
            <p className="text-xs text-emerald-700 font-medium">
              {item.BatchCurrentStock ?? item.QuantityAvailable} units in stock
            </p>
            <button
              onClick={() => onAddToCart(
                { BatchID: item.BatchID, BatchCode: item.BatchCode },
                item.QuantityUsed
              )}
              className="btn-primary text-sm px-4 py-2 flex items-center gap-1.5"
            >
              <ShoppingCart size={14} />
              Re-order × {item.QuantityUsed}
            </button>
          </div>
        )}

        {/* Toggle detail */}
        {item.recommendation && (
          <button
            onClick={() => setExpanded(e => !e)}
            className="mt-3 text-xs text-brand-600 hover:underline font-medium"
          >
            {expanded ? 'Hide details ↑' : 'View full analysis ↓'}
          </button>
        )}
      </div>

      {/* Expanded detail */}
      {expanded && item.recommendation && (
        <div className="border-t border-amber-100 bg-white p-5">
          <h4 className="font-display font-semibold text-slate-800 mb-4 text-sm">
            Full Batch Comparison
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <BatchCard batch={{
              BatchCode:          item.BatchCode,
              PigmentHexCode:     item.PigmentHexCode,
              TensileStrengthPSI: item.TensileStrengthPSI,
              ViscosityIndex:     item.ViscosityIndex,
              QuantityAvailable:  0,
              ProductionDate:     item.UsedAt,
            }} isSource showSimilarity={false} />
            <BatchCard
              batch={item.recommendation}
              showSimilarity={true}
              onAddToCart={(b) => onAddToCart(b, item.QuantityUsed)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────
export default function ReorderPlan() {
  const [searchParams] = useSearchParams();
  const navigate       = useNavigate();
  const dispatch       = useDispatch();
  const projectName    = searchParams.get('project');

  const [plan,    setPlan]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [adding,  setAdding]  = useState(false);

  useEffect(() => {
    if (!projectName) { navigate('/projects'); return; }
    getReorderPlanApi(projectName)
      .then(({ data }) => setPlan(data.data))
      .catch(() => toast.error('Failed to load re-order plan'))
      .finally(() => setLoading(false));
  }, [projectName]);

  const handleAddToCart = async (batch, quantity) => {
    setAdding(true);
    try {
      await dispatch(addToCart({
        variantId: batch.VariantID || null,
        quantity,
        batchId: batch.BatchID,
      })).unwrap();
      toast.success(`Added batch ${batch.BatchCode} to cart`);
    } catch (e) {
      toast.error(e || 'Failed to add to cart');
    } finally { setAdding(false); }
  };

  const handleAddAll = async () => {
    if (!plan) return;
    setAdding(true);
    let added = 0;
    for (const item of plan.items) {
      if (item.status === 'NoMatch') continue;
      const batch = item.status === 'ExactAvailable'
        ? { BatchID: item.BatchID, BatchCode: item.BatchCode }
        : item.recommendation;
      if (!batch) continue;
      try {
        await dispatch(addToCart({
          variantId: null,
          quantity:  item.QuantityUsed,
          batchId:   batch.BatchID,
        })).unwrap();
        added++;
      } catch {}
    }
    toast.success(`Added ${added} item${added !== 1 ? 's' : ''} to cart`);
    setAdding(false);
  };

  if (loading) return <AppLayout><Spinner size="lg" className="h-96" /></AppLayout>;
  if (!plan)   return null;

  const canAddAll = plan.exactMatches + plan.alternatives > 0;

  return (
    <AppLayout>
      {/* Header */}
      <button onClick={() => navigate('/projects')}
        className="btn-ghost mb-4 flex items-center gap-1.5">
        <ArrowLeft size={16} /> Back to Projects
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Perfect Match Re-order
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Project: <span className="font-semibold text-slate-700">{plan.projectName}</span>
          </p>
        </div>
        {canAddAll && (
          <button onClick={handleAddAll} disabled={adding}
            className="btn-primary flex items-center gap-2">
            <ShoppingCart size={16} />
            {adding ? 'Adding...' : 'Add All Available to Cart'}
          </button>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total Items',    value: plan.totalItems,   color: 'bg-slate-100 text-slate-700' },
          { label: 'Exact Match',    value: plan.exactMatches,  color: 'bg-emerald-100 text-emerald-700' },
          { label: 'Alternatives',   value: plan.alternatives,  color: 'bg-amber-100 text-amber-700' },
          { label: 'Unavailable',    value: plan.unavailable,   color: 'bg-red-100 text-red-700' },
        ].map(({ label, value, color }) => (
          <div key={label} className={`card p-4 text-center ${color}`}>
            <p className="font-display text-3xl font-bold">{value}</p>
            <p className="text-xs font-semibold mt-1 uppercase tracking-wide">{label}</p>
          </div>
        ))}
      </div>

      {/* Info banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-6 flex gap-3">
        <Info size={18} className="text-blue-500 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-800">
          <p className="font-semibold mb-0.5">How Perfect Match works</p>
          <p>We check if your exact original batch is still in stock. If not, our Similarity Engine
          finds the closest available batch — comparing pigment RGB values (Euclidean distance)
          and tensile strength (±5% tolerance) — and only suggests matches above 95% similarity.</p>
        </div>
      </div>

      {/* Plan items */}
      <div className="space-y-4">
        {plan.items.map((item, i) => (
          <PlanItem key={i} item={item} onAddToCart={handleAddToCart} />
        ))}
      </div>
    </AppLayout>
  );
}