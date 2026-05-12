import { useState, useEffect } from 'react';
import {
  getProductsApi,
  getCategoriesApi,
  createProductApi,
  updateProductApi,
  deleteProductApi,
} from '../../api/product.api';
import AppLayout from '../../components/layout/AppLayout';
import Spinner   from '../../components/common/Spinner';
import Modal     from '../../components/common/Modal';
import { formatCurrency } from '../../utils/formatters';
import { Plus, Trash2, Pencil, X } from 'lucide-react';
import toast from 'react-hot-toast';

// ── Hardcoded category list as fallback ───────────────────────
// These match your SQL seed data + common tile material types
// const DEFAULT_CATEGORIES = [
//   { CategoryID: '',   Name: '— Select Category (optional) —' },
//   { CategoryID: 'tile-leveling',   Name: 'Tile Leveling' },
//   { CategoryID: 'tile-grout',      Name: 'Tile Grout' },
//   { CategoryID: 'tile-adhesive',   Name: 'Tile Adhesive' },
//   { CategoryID: 'tile-tools',      Name: 'Tile Tools' },
//   { CategoryID: 'epoxy-grout',     Name: 'Epoxy Grout' },
//   { CategoryID: 'waterproofing',   Name: 'Waterproofing' },
//   { CategoryID: 'tile-spacers',    Name: 'Tile Spacers' },
//   { CategoryID: 'surface-prep',    Name: 'Surface Preparation' },
//   { CategoryID: 'uncategorized',   Name: 'Uncategorized' },
// ];

const EMPTY_FORM = {
  categoryId:               '',
  sku:                      '',
  name:                     '',
  description:              '',
  specifications:           '',
  basePrice:                '',
  stockQty:                 '',
  hasTrademarkBadge:        false,
  hasVerifiedSupplierLabel: false,
};

const EMPTY_VARIANT = {
  variantName:       '',
  variantValue:      '',
  variantPriceDelta: 0,
  variantStockQty:   '',
};

export default function AdminProducts() {
  const [products,   setProducts]   = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState('');
  const [modal,      setModal]      = useState(false);
  const [editProduct,setEditProduct]= useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form,     setForm]     = useState(EMPTY_FORM);
  const [variants, setVariants] = useState([{ ...EMPTY_VARIANT }]);
  const [images,   setImages]   = useState([]);
  const [previews, setPreviews] = useState([]);

  // ── Load products ─────────────────────────────────────────
  const load = () => {
    setLoading(true);
    getProductsApi({ search, limit: 100 })
      .then(({ data }) => setProducts(data.data?.products || []))
      .catch(() => toast.error('Failed to load products'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search]);

  // ── Load categories from DB, merge with defaults ──────────
  // DB categories take priority; defaults fill gaps
  useEffect(() => {
  getCategoriesApi()
    .then(({ data }) => {
      const dbCats = data.data || [];
      setCategories(dbCats);
    })
    .catch(() => {
      // API failed — leave categories empty, show message in select
      setCategories([]);
    });
}, []);

  // ── Modal helpers ─────────────────────────────────────────
  const openCreate = () => {
    setEditProduct(null);
    setForm(EMPTY_FORM);
    setVariants([{ ...EMPTY_VARIANT }]);
    setImages([]);
    setPreviews([]);
    setModal(true);
  };

  const openEdit = (product) => {
    setEditProduct(product);
    setForm({
      categoryId:               product.CategoryID            || '',
      sku:                      product.SKU                   || '',
      name:                     product.Name                  || '',
      description:              product.Description           || '',
      specifications:           product.Specifications        || '',
      basePrice:                product.BasePrice             || '',
      stockQty:                 product.StockQty              || '',
      hasTrademarkBadge:        !!product.HasTrademarkBadge,
      hasVerifiedSupplierLabel: !!product.HasVerifiedSupplierLabel,
    });
    setVariants([{ ...EMPTY_VARIANT }]);
    setImages([]);
    setPreviews([]);
    setModal(true);
  };

  const closeModal = () => { setModal(false); setEditProduct(null); };

  // ── Form field helpers ────────────────────────────────────
  const setField = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const addVariant    = () => setVariants(v => [...v, { ...EMPTY_VARIANT }]);
  const removeVariant = (i) => setVariants(v => v.filter((_, j) => j !== i));
  const setVariant    = (i, key, val) =>
    setVariants(v => v.map((item, j) => j === i ? { ...item, [key]: val } : item));

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 6) { toast.error('Max 6 images'); return; }
    setImages(files);
    setPreviews(files.map(f => URL.createObjectURL(f)));
  };

  const removeImage = (i) => {
    setImages(imgs => imgs.filter((_, j) => j !== i));
    setPreviews(ps  => ps.filter((_, j) => j !== i));
  };

  // ── Submit ────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!form.sku.trim())  return toast.error('SKU is required');
    if (!form.name.trim()) return toast.error('Product name is required');
    if (!form.basePrice)   return toast.error('Base price is required');
    if (+form.basePrice < 0) return toast.error('Price cannot be negative');

    setSubmitting(true);
    try {
      if (editProduct) {
        await updateProductApi(editProduct.ProductID, {
          categoryId:               form.categoryId ? +form.categoryId : undefined,
          name:                     form.name,
          description:              form.description   || null,
          specifications:           form.specifications || null,
          basePrice:                +form.basePrice,
          stockQty:                 +form.stockQty || 0,
          hasTrademarkBadge:        form.hasTrademarkBadge,
          hasVerifiedSupplierLabel: form.hasVerifiedSupplierLabel,
        });
        toast.success('Product updated!');
      } else {
        const formData = new FormData();

        // Only append categoryId if one was selected
        if (form.categoryId) formData.append('categoryId', form.categoryId);

        formData.append('sku',                      form.sku.trim());
        formData.append('name',                     form.name.trim());
        formData.append('description',              form.description   || '');
        formData.append('specifications',           form.specifications || '');
        formData.append('basePrice',                form.basePrice);
        formData.append('stockQty',                 form.stockQty || '0');
        formData.append('hasTrademarkBadge',        String(form.hasTrademarkBadge));
        formData.append('hasVerifiedSupplierLabel', String(form.hasVerifiedSupplierLabel));

        const validVariants = variants.filter(
          v => v.variantName.trim() && v.variantValue.trim()
        );
        if (validVariants.length > 0) {
          formData.append('variants', JSON.stringify(validVariants));
        }

        images.forEach(img => formData.append('images', img));

        await createProductApi(formData);
        toast.success('Product created!');
      }

      closeModal();
      load();
    } catch (e) {
      const msg = e.response?.data?.message
        || e.response?.data?.errors?.[0]
        || 'Failed to save product';
      toast.error(msg);
    } finally { setSubmitting(false); }
  };

  // ── Delete ────────────────────────────────────────────────
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Deactivate "${name}"?`)) return;
    try {
      await deleteProductApi(id);
      toast.success('Product deactivated');
      load();
    } catch { toast.error('Failed to deactivate'); }
  };

  // ── Category display name helper ──────────────────────────
  const getCategoryName = (product) =>
    product.CategoryName || categories.find(
      c => String(c.CategoryID) === String(product.CategoryID)
    )?.Name || '—';

  // ─────────────────────────────────────────────────────────
  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Products</h1>
          <p className="text-slate-500 text-sm mt-1">{products.length} products</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Add Product
        </button>
      </div>

      {/* Search */}
      <div className="card p-4 mb-5">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="input-base max-w-sm"
          placeholder="Search by name or SKU..."
        />
      </div>

      {/* Products table */}
      {loading ? <Spinner size="lg" className="h-64" /> : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  {['Image','SKU','Name','Category','Price','Stock','Status','Actions'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold
                                           text-slate-500 uppercase tracking-wide whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {products.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-16 text-slate-400">
                      No products yet.{' '}
                      <button onClick={openCreate}
                        className="text-brand-600 font-semibold hover:underline">
                        Add your first product →
                      </button>
                    </td>
                  </tr>
                )}
                {products.map((p) => (
                  <tr key={p.ProductID} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 overflow-hidden">
                        {p.PrimaryImageUrl
                          ? <img
                              src={p.PrimaryImageUrl?.startsWith('/uploads')
                                ? `http://localhost:5000${p.PrimaryImageUrl}`
                                : p.PrimaryImageUrl}
                              alt={p.Name}
                              className="w-full h-full object-cover"
                            />
                          : <div className="w-full h-full flex items-center justify-center text-lg">
                              📦
                            </div>
                        }
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {p.SKU}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800 max-w-[200px] truncate">
                        {p.Name}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {getCategoryName(p)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {formatCurrency(p.BasePrice)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.StockQty}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${
                        p.IsInStock
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-600'
                      }`}>
                        {p.IsInStock ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded-lg text-slate-500
                                     hover:text-brand-600 hover:bg-brand-50 transition"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(p.ProductID, p.Name)}
                          className="p-1.5 rounded-lg text-slate-500
                                     hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Add / Edit Modal ─────────────────────────────── */}
      <Modal
        open={modal}
        onClose={closeModal}
        title={editProduct ? `Edit: ${editProduct.Name}` : 'Add New Product'}
        size="xl"
      >
        <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-1">

          {/* ── Basic Info ─────────────────────────────────── */}
          <div>
            <h3 className="text-sm font-semibold text-slate-700 mb-3 pb-2
                           border-b border-slate-100">
              Basic Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              {/* Category — optional */}
              <div>
  <label className="block text-xs font-semibold text-slate-600 mb-1">
    Category
    <span className="text-slate-400 font-normal ml-1">(optional)</span>
  </label>
  <select
    value={form.categoryId}
    onChange={e => setField('categoryId', e.target.value)}
    className="input-base text-sm"
  >
    <option value="">— Uncategorized —</option>
    {categories.length === 0 ? (
      <option disabled>Loading categories...</option>
    ) : (
      categories.map(c => (
        <option key={c.CategoryID} value={c.CategoryID}>
          {c.Name}
        </option>
      ))
    )}
  </select>
  {!form.categoryId && (
    <p className="text-xs text-slate-400 mt-1">
      Product will be placed under "Uncategorized"
    </p>
  )}
</div>

              {/* SKU */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  SKU *
                </label>
                <input
                  value={form.sku}
                  onChange={e => setField('sku', e.target.value)}
                  className="input-base text-sm"
                  placeholder="e.g. TL-CLIP-001"
                  disabled={!!editProduct}
                />
                {editProduct && (
                  <p className="text-xs text-slate-400 mt-1">SKU cannot be changed</p>
                )}
              </div>

              {/* Name */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Product Name *
                </label>
                <input
                  value={form.name}
                  onChange={e => setField('name', e.target.value)}
                  className="input-base text-sm"
                  placeholder="e.g. Tile Leveling Clips (200 pcs box)"
                />
              </div>

              {/* Base Price */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Base Price (PKR) *
                </label>
                <input
                  type="number" min="0" step="0.01"
                  value={form.basePrice}
                  onChange={e => setField('basePrice', e.target.value)}
                  className="input-base text-sm"
                  placeholder="0.00"
                />
              </div>

              {/* Stock */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Stock Quantity
                </label>
                <input
                  type="number" min="0"
                  value={form.stockQty}
                  onChange={e => setField('stockQty', e.target.value)}
                  className="input-base text-sm"
                  placeholder="0"
                />
              </div>

              {/* Description */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Description
                </label>
                <textarea
                  value={form.description}
                  onChange={e => setField('description', e.target.value)}
                  rows={3}
                  className="input-base text-sm resize-none"
                  placeholder="Product description visible to customers..."
                />
              </div>

              {/* Specifications */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Specifications
                </label>
                <textarea
                  value={form.specifications}
                  onChange={e => setField('specifications', e.target.value)}
                  rows={2}
                  className="input-base text-sm resize-none"
                  placeholder="e.g. Material: ABS Plastic | Pack: 200pcs | Compatible: 1.5–3mm joints"
                />
              </div>
            </div>

            {/* Badges */}
            <div className="flex gap-6 mt-4">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.hasTrademarkBadge}
                  onChange={e => setField('hasTrademarkBadge', e.target.checked)}
                  className="w-4 h-4 rounded accent-brand-600"
                />
                <span className="text-sm text-slate-700">Trademark Badge</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.hasVerifiedSupplierLabel}
                  onChange={e => setField('hasVerifiedSupplierLabel', e.target.checked)}
                  className="w-4 h-4 rounded accent-brand-600"
                />
                <span className="text-sm text-slate-700">Verified Supplier</span>
              </label>
            </div>
          </div>

          {/* ── Variants (create mode only) ────────────────── */}
          {!editProduct && (
            <div>
              <div className="flex items-center justify-between mb-3 pb-2
                              border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">
                    Variants
                    <span className="text-slate-400 font-normal ml-1">(optional)</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    e.g. Colour: White, Size: 2mm, Grout Width: 1.5mm
                  </p>
                </div>
                <button
                  onClick={addVariant}
                  className="text-brand-600 text-xs font-semibold
                             hover:underline flex items-center gap-1"
                >
                  <Plus size={12} /> Add variant
                </button>
              </div>

              {/* Column headers */}
              <div className="grid grid-cols-12 gap-2 mb-1 px-1">
                {['Variant Name','Value','+ Price','Stock',''].map((h, i) => (
                  <p key={i} className={`text-xs text-slate-400 font-medium ${
                    i === 0 ? 'col-span-3'
                    : i === 1 ? 'col-span-3'
                    : i === 2 ? 'col-span-2'
                    : i === 3 ? 'col-span-3'
                    : 'col-span-1'
                  }`}>{h}</p>
                ))}
              </div>

              <div className="space-y-2">
                {variants.map((v, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      value={v.variantName}
                      onChange={e => setVariant(i, 'variantName', e.target.value)}
                      placeholder="e.g. Colour"
                      className="input-base text-xs col-span-3"
                    />
                    <input
                      value={v.variantValue}
                      onChange={e => setVariant(i, 'variantValue', e.target.value)}
                      placeholder="e.g. White"
                      className="input-base text-xs col-span-3"
                    />
                    <input
                      type="number" min="0"
                      value={v.variantPriceDelta}
                      onChange={e => setVariant(i, 'variantPriceDelta', e.target.value)}
                      placeholder="0"
                      className="input-base text-xs col-span-2"
                    />
                    <input
                      type="number" min="0"
                      value={v.variantStockQty}
                      onChange={e => setVariant(i, 'variantStockQty', e.target.value)}
                      placeholder="Stock"
                      className="input-base text-xs col-span-3"
                    />
                    <button
                      onClick={() => removeVariant(i)}
                      className="col-span-1 text-red-400 hover:text-red-600
                                 flex justify-center transition"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Images (create mode only) ───────────────────── */}
          {!editProduct && (
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-3 pb-2
                             border-b border-slate-100">
                Product Images
                <span className="text-slate-400 font-normal ml-1">(max 6, optional)</span>
              </h3>

              <label className="flex flex-col items-center justify-center w-full h-28
                                border-2 border-dashed border-slate-200 rounded-xl
                                cursor-pointer hover:border-brand-400 hover:bg-brand-50
                                transition">
                <span className="text-slate-400 text-sm">Click to upload images</span>
                <span className="text-slate-300 text-xs mt-1">
                  JPG, PNG, WebP · max 5MB each
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>

              {previews.length > 0 && (
                <div className="flex gap-2 mt-3 flex-wrap">
                  {previews.map((src, i) => (
                    <div key={i} className="relative w-16 h-16 rounded-xl overflow-hidden
                                            border border-slate-200">
                      <img src={src} alt="" className="w-full h-full object-cover" />
                      <button
                        onClick={() => removeImage(i)}
                        className="absolute top-0.5 right-0.5 w-5 h-5 bg-red-500
                                   text-white rounded-full flex items-center
                                   justify-center text-xs leading-none"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 pt-4 mt-2 border-t border-slate-100">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="btn-primary flex-1"
          >
            {submitting
              ? (editProduct ? 'Saving...'   : 'Creating...')
              : (editProduct ? 'Save Changes' : 'Create Product')
            }
          </button>
          <button onClick={closeModal} className="btn-secondary flex-1">
            Cancel
          </button>
        </div>
      </Modal>
    </AppLayout>
  );
}