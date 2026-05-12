import { useState, useEffect } from 'react';
import { getProductsApi }    from '../../api/product.api';
import { getProductBatchesApi, createBatchApi } from '../../api/batch.api';
import AppLayout  from '../../components/layout/AppLayout';
import Spinner    from '../../components/common/Spinner';
import Modal      from '../../components/common/Modal';
import BatchCard  from '../../components/batch/BatchCard';
import ColorSwatch from '../../components/batch/ColorSwatch';
import { formatDate, formatCurrency } from '../../utils/formatters';
import { Plus, Package, ChevronDown, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';

const EMPTY_FORM = {
  productId:          '',
  batchCode:          '',
  supplierBatchRef:   '',
  productionDate:     '',
  expiryDate:         '',
  quantityProduced:   '',
  quantityAvailable:  '',
  pigmentHexCode:     '',
  tensileStrengthPsi: '',
  viscosityIndex:     '',
};

export default function AdminBatches() {
  const [products,      setProducts]      = useState([]);
  const [batches,       setBatches]       = useState({});   // { productId: [...batches] }
  const [expanded,      setExpanded]      = useState({});   // { productId: bool }
  const [loading,       setLoading]       = useState(true);
  const [modal,         setModal]         = useState(false);
  const [form,          setForm]          = useState(EMPTY_FORM);
  const [submitting,    setSubmitting]    = useState(false);
  const [loadingBatches,setLoadingBatches]= useState({});

  // Load products
  useEffect(() => {
    getProductsApi({ limit: 100 })
      .then(({ data }) => setProducts(data.data?.products || []))
      .catch(() => toast.error('Failed to load products'))
      .finally(() => setLoading(false));
  }, []);

  // Toggle product row and lazy-load batches
  const toggleProduct = async (productId) => {
    const isOpen = expanded[productId];
    setExpanded(e => ({ ...e, [productId]: !isOpen }));

    if (!isOpen && !batches[productId]) {
      setLoadingBatches(l => ({ ...l, [productId]: true }));
      try {
        const { data } = await getProductBatchesApi(productId);
        setBatches(b => ({ ...b, [productId]: data.data || [] }));
      } catch { toast.error('Failed to load batches'); }
      finally { setLoadingBatches(l => ({ ...l, [productId]: false })); }
    }
  };

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Auto-generate batch code
  const generateBatchCode = () => {
    const product = products.find(p => p.ProductID === +form.productId);
    if (!product) return;
    const prefix = product.SKU.split('-').slice(0,2).join('-');
    const date   = new Date().toISOString().slice(0,7).replace('-','');
    const rand   = String(Math.floor(Math.random() * 900) + 100);
    setField('batchCode', `${prefix}-${date}-${rand}`);
  };

  const handleSubmit = async () => {
    if (!form.productId)         return toast.error('Select a product');
    if (!form.batchCode.trim())  return toast.error('Batch code is required');
    if (!form.productionDate)    return toast.error('Production date is required');
    if (!form.quantityProduced)  return toast.error('Quantity produced is required');
    if (!form.quantityAvailable) return toast.error('Quantity available is required');

    // Validate hex code format
    if (form.pigmentHexCode && !/^[0-9A-Fa-f]{6}$/.test(form.pigmentHexCode)) {
      return toast.error('Hex code must be exactly 6 characters (e.g. F5F5F0)');
    }

    setSubmitting(true);
    try {
      await createBatchApi({
        productId:          +form.productId,
        batchCode:          form.batchCode.trim(),
        supplierBatchRef:   form.supplierBatchRef   || null,
        productionDate:     form.productionDate,
        expiryDate:         form.expiryDate         || null,
        quantityProduced:   +form.quantityProduced,
        quantityAvailable:  +form.quantityAvailable,
        pigmentHexCode:     form.pigmentHexCode.toUpperCase() || null,
        tensileStrengthPsi: form.tensileStrengthPsi ? +form.tensileStrengthPsi : null,
        viscosityIndex:     form.viscosityIndex     ? +form.viscosityIndex     : null,
      });

      toast.success('Batch created!');
      setModal(false);
      setForm(EMPTY_FORM);
      // Refresh the product's batch list if it was open
      if (expanded[+form.productId]) {
        const { data } = await getProductBatchesApi(+form.productId);
        setBatches(b => ({ ...b, [+form.productId]: data.data || [] }));
      }
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to create batch');
    } finally { setSubmitting(false); }
  };

  if (loading) return <AppLayout><Spinner size="lg" className="h-64" /></AppLayout>;

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Batch Management
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Track production batches for Perfect Match traceability
          </p>
        </div>
        <button onClick={() => setModal(true)}
          className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Add Batch
        </button>
      </div>

      {/* Product list with expandable batch rows */}
      <div className="space-y-2">
        {products.map((product) => (
          <div key={product.ProductID} className="card overflow-hidden">
            {/* Product row — click to expand */}
            <button
              onClick={() => toggleProduct(product.ProductID)}
              className="w-full flex items-center gap-4 p-4 hover:bg-slate-50 transition text-left"
            >
              {/* Thumbnail */}
              <div className="w-10 h-10 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                {product.PrimaryImageUrl
                  ? <img src={`http://localhost:5000${product.PrimaryImageUrl}`}
                      alt="" className="w-full h-full object-cover" />
                  : <div className="w-full h-full flex items-center justify-center text-xl">📦</div>
                }
              </div>

              {/* Product info */}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-800 text-sm">{product.Name}</p>
                <p className="text-xs text-slate-400 font-mono">{product.SKU}</p>
              </div>

              {/* Batch count badge */}
              <span className="badge bg-brand-100 text-brand-700 shrink-0">
                {batches[product.ProductID]?.length ?? '—'} batches
              </span>

              {/* Stock */}
              <span className={`badge shrink-0 ${product.IsInStock
                ? 'bg-green-100 text-green-700'
                : 'bg-red-100 text-red-600'}`}>
                {product.StockQty} units
              </span>

              {/* Chevron */}
              {expanded[product.ProductID]
                ? <ChevronDown  size={18} className="text-slate-400 shrink-0" />
                : <ChevronRight size={18} className="text-slate-400 shrink-0" />
              }
            </button>

            {/* Expanded batch grid */}
            {expanded[product.ProductID] && (
              <div className="border-t border-slate-100 bg-slate-50 p-4">
                {loadingBatches[product.ProductID] ? (
                  <Spinner size="sm" className="h-16" />
                ) : batches[product.ProductID]?.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <Package size={32} className="mx-auto mb-2 opacity-40" />
                    <p className="text-sm">No batches yet for this product.</p>
                    <button
                      onClick={() => { setForm(f => ({...f, productId: String(product.ProductID)})); setModal(true); }}
                      className="text-brand-600 text-sm font-semibold hover:underline mt-1">
                      Add first batch →
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {batches[product.ProductID]?.map((batch) => (
                      <BatchCard
                        key={batch.BatchID}
                        batch={batch}
                        showSimilarity={false}
                      />
                    ))}
                    {/* Add batch shortcut */}
                    <button
                      onClick={() => { setForm(f => ({...f, productId: String(product.ProductID)})); setModal(true); }}
                      className="card border-2 border-dashed border-slate-200 hover:border-brand-300 hover:bg-brand-50/30 transition flex flex-col items-center justify-center p-8 text-slate-400 hover:text-brand-600"
                    >
                      <Plus size={24} className="mb-2" />
                      <span className="text-sm font-medium">Add Batch</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* ── Create Batch Modal ── */}
      <Modal open={modal} onClose={() => { setModal(false); setForm(EMPTY_FORM); }}
        title="Add New Batch" size="lg">
        <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">

          {/* Product + Batch code */}
          <div>
            <h3 className="text-sm font-semibold text-slate-600 mb-3 pb-2 border-b border-slate-100">
              Identification
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Product *</label>
                <select value={form.productId} onChange={e => setField('productId', e.target.value)}
                  className="input-base text-sm">
                  <option value="">Select product</option>
                  {products.map(p => (
                    <option key={p.ProductID} value={p.ProductID}>{p.Name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Batch Code *</label>
                <div className="flex gap-2">
                  <input value={form.batchCode} onChange={e => setField('batchCode', e.target.value)}
                    className="input-base text-sm flex-1" placeholder="GRT-202401-001" />
                  <button onClick={generateBatchCode} type="button"
                    className="btn-secondary text-xs px-3 whitespace-nowrap">
                    Auto
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Supplier Batch Ref</label>
                <input value={form.supplierBatchRef} onChange={e => setField('supplierBatchRef', e.target.value)}
                  className="input-base text-sm" placeholder="Supplier's own ref (optional)" />
              </div>
            </div>
          </div>

          {/* Dates + Quantities */}
          <div>
            <h3 className="text-sm font-semibold text-slate-600 mb-3 pb-2 border-b border-slate-100">
              Production Details
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Production Date *</label>
                <input type="date" value={form.productionDate} onChange={e => setField('productionDate', e.target.value)}
                  className="input-base text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Expiry Date</label>
                <input type="date" value={form.expiryDate} onChange={e => setField('expiryDate', e.target.value)}
                  className="input-base text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Qty Produced *</label>
                <input type="number" min="1" value={form.quantityProduced}
                  onChange={e => setField('quantityProduced', e.target.value)}
                  className="input-base text-sm" placeholder="500" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Qty Available *</label>
                <input type="number" min="0" value={form.quantityAvailable}
                  onChange={e => setField('quantityAvailable', e.target.value)}
                  className="input-base text-sm" placeholder="500" />
              </div>
            </div>
          </div>

          {/* Chemical attributes */}
          <div>
            <h3 className="text-sm font-semibold text-slate-600 mb-1 pb-2 border-b border-slate-100">
              Chemical / Physical Attributes
            </h3>
            <p className="text-xs text-slate-400 mb-3">
              Fill the relevant fields for this product type. These drive the similarity engine.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              {/* Pigment hex */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Pigment Hex Code <span className="text-slate-400">(grout only — without #)</span>
                </label>
                <div className="flex gap-3 items-center">
                  <input value={form.pigmentHexCode}
                    onChange={e => setField('pigmentHexCode', e.target.value.toUpperCase().replace(/[^0-9A-F]/g, ''))}
                    className="input-base text-sm font-mono flex-1" placeholder="F5F5F0" maxLength={6} />
                  {form.pigmentHexCode.length === 6 && (
                    <div className="flex items-center gap-2 shrink-0">
                      <ColorSwatch hex={form.pigmentHexCode} size="xl" />
                      <span className="text-xs text-slate-500 font-mono">#{form.pigmentHexCode}</span>
                    </div>
                  )}
                </div>
                {form.pigmentHexCode.length > 0 && form.pigmentHexCode.length < 6 && (
                  <p className="text-xs text-amber-600 mt-1">Must be exactly 6 hex characters</p>
                )}
              </div>

              {/* Tensile strength */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tensile Strength (PSI) <span className="text-slate-400">(clips only)</span>
                </label>
                <input type="number" min="0" step="0.01"
                  value={form.tensileStrengthPsi}
                  onChange={e => setField('tensileStrengthPsi', e.target.value)}
                  className="input-base text-sm" placeholder="1250.00" />
              </div>

              {/* Viscosity */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Viscosity Index <span className="text-slate-400">(optional)</span>
                </label>
                <input type="number" min="0" step="0.001"
                  value={form.viscosityIndex}
                  onChange={e => setField('viscosityIndex', e.target.value)}
                  className="input-base text-sm" placeholder="45.250" />
              </div>
            </div>
          </div>

          {/* Preview */}
          {(form.pigmentHexCode.length === 6 || form.tensileStrengthPsi) && (
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wide">
                Preview
              </p>
              <BatchCard batch={{
                BatchCode:          form.batchCode || 'NEW-BATCH',
                ProductionDate:     form.productionDate || new Date().toISOString(),
                PigmentHexCode:     form.pigmentHexCode.length === 6 ? form.pigmentHexCode : null,
                TensileStrengthPSI: form.tensileStrengthPsi || null,
                ViscosityIndex:     form.viscosityIndex     || null,
                QuantityAvailable:  +form.quantityAvailable || 0,
              }} showSimilarity={false} />
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-4 mt-2 border-t border-slate-100">
          <button onClick={handleSubmit} disabled={submitting} className="btn-primary flex-1">
            {submitting ? 'Creating...' : 'Create Batch'}
          </button>
          <button onClick={() => { setModal(false); setForm(EMPTY_FORM); }}
            className="btn-secondary flex-1">Cancel</button>
        </div>
      </Modal>
    </AppLayout>
  );
}