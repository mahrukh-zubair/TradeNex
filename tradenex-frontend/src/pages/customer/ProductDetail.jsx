import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { getProductApi } from '../../api/product.api';
import { addToCart } from '../../store/slices/cartSlice';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/common/Spinner';
import Badge from '../../components/common/Badge';
import { formatCurrency } from '../../utils/formatters';
import { ShoppingCart, Star, BadgeCheck, Award, ArrowLeft, Calculator } from 'lucide-react';
import toast from 'react-hot-toast';

// ── Quantity Calculator ───────────────────────────────────────
function QuantityCalculator({ variants, onAddToCart }) {
  const [tw,     setTw]     = useState('');
  const [th,     setTh]     = useState('');
  const [area,   setArea]   = useState('');
  const [result, setResult] = useState(null);
  const [vid,    setVid]    = useState('');

  const calculate = () => {
    const w = parseFloat(tw);
    const h = parseFloat(th);
    const a = parseFloat(area);
    if (!w || !h || !a || w <= 0 || h <= 0 || a <= 0) {
      return toast.error('Enter valid positive numbers');
    }
    const tileM2 = (w / 100) * (h / 100);
    const tiles  = Math.ceil((a / tileM2) * 1.1); // 10% wastage
    const boxes  = Math.ceil(tiles / 200);
    setResult({ tiles, clips: tiles, boxes });
  };

  return (
    <div className="bg-brand-50 border border-brand-100 rounded-2xl p-5 mt-6">
      <h3 className="font-display font-semibold text-slate-800 flex items-center gap-2 mb-4">
        <Calculator size={18} className="text-brand-600" /> Quantity Calculator
      </h3>
      <div className="grid grid-cols-3 gap-3 mb-3">
        {[
          ['Tile Width (cm)',  tw,   setTw],
          ['Tile Height (cm)', th,   setTh],
          ['Area (m²)',        area, setArea],
        ].map(([label, val, setter]) => (
          <div key={label}>
            <label className="text-xs font-semibold text-slate-600 block mb-1">{label}</label>
            <input
              type="number" min="0" step="0.1"
              value={val}
              onChange={e => setter(e.target.value)}
              className="input-base text-sm"
              placeholder="0"
            />
          </div>
        ))}
      </div>
      <button onClick={calculate} className="btn-primary text-sm px-4 py-2">
        Calculate
      </button>

      {result && (
        <div className="mt-4 bg-white rounded-xl p-4 space-y-1.5 border border-brand-100">
          <p className="text-sm text-slate-600">
            Tiles needed: <strong>{result.tiles}</strong>
          </p>
          <p className="text-sm text-slate-600">
            Clips required: <strong>{result.clips}</strong>
          </p>
          <p className="text-base font-semibold text-brand-700">
            Boxes to order: <strong>{result.boxes} × 200 pcs</strong>
          </p>
          <p className="text-xs text-slate-400">Includes 10% wastage allowance</p>

          {variants.length > 0 && (
            <div className="pt-2 space-y-2">
              <select
                value={vid}
                onChange={e => setVid(e.target.value)}
                className="input-base text-sm"
              >
                <option value="">Select clip size variant</option>
                {variants.map(v => (
                  <option key={v.VariantID} value={v.VariantID}>
                    {v.VariantName}: {v.VariantValue}
                  </option>
                ))}
              </select>
              {vid && (
                <button
                  onClick={() => onAddToCart(+vid, result.boxes)}
                  className="btn-primary text-sm w-full"
                >
                  Add {result.boxes} Box{result.boxes > 1 ? 'es' : ''} to Cart
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────
export default function ProductDetail() {
  const { id }       = useParams();
  const navigate     = useNavigate();
  const dispatch     = useDispatch();

  const [product,         setProduct]         = useState(null);
  const [loading,         setLoading]         = useState(true);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [qty,             setQty]             = useState(1);
  const [activeImageIdx,  setActiveImageIdx]  = useState(0);

  useEffect(() => {
    setLoading(true);
    getProductApi(id)
      .then(({ data }) => {
        setProduct(data.data);
      })
      .catch(() => {
        toast.error('Product not found');
        navigate('/products');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleAddToCart = async (variantId, quantity) => {
  const vid = variantId || selectedVariant?.VariantID;

  // Has variants but none selected
  if (product.variants?.length > 0 && !vid) {
    return toast.error(
      `Please select a ${product.variants[0]?.VariantName || 'variant'} first`
    );
  }

  try {
    await dispatch(addToCart({
      variantId:  vid        || null,
      quantity:   quantity   || qty,
      batchId:    null,
      productId:  vid ? null : product.ProductID, // send productId if no variant
    })).unwrap();
    toast.success('Added to cart!');
  } catch (e) {
    toast.error(typeof e === 'string' ? e : 'Failed to add to cart');
  }
};

  if (loading) return <AppLayout><Spinner size="lg" className="h-96" /></AppLayout>;
  if (!product) return null;

  const unitPrice      = product.BasePrice + (selectedVariant?.VariantPriceDelta || 0);
  const isClipProduct  = product.CategoryName?.toLowerCase().includes('leveling');
  const productImages  = product.images || [];
  const activeImage    = productImages[activeImageIdx];

  // Build full image URL
  const getImageUrl = (url) => {
    if (!url) return null;
    return url.startsWith('/uploads') ? `http://localhost:5000${url}` : url;
  };

  return (
    <AppLayout>
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="btn-ghost mb-4 flex items-center gap-1.5"
      >
        <ArrowLeft size={16} /> Back
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* ── Images ─────────────────────────────────────── */}
        <div>
          {/* Main image */}
          <div className="card overflow-hidden h-80 mb-3">
            {getImageUrl(activeImage?.ImageUrl) ? (
              <img
                src={getImageUrl(activeImage.ImageUrl)}
                alt={activeImage?.AltText || product.Name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-slate-100 flex items-center justify-center text-6xl">
                📦
              </div>
            )}
          </div>

          {/* Thumbnail strip */}
          {productImages.length > 1 && (
            <div className="flex gap-2 flex-wrap">
              {productImages.map((productImage, index) => (
                <button
                  key={index}
                  onClick={() => setActiveImageIdx(index)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition ${
                    index === activeImageIdx
                      ? 'border-brand-500'
                      : 'border-transparent hover:border-slate-300'
                  }`}
                >
                  <img
                    src={getImageUrl(productImage.ImageUrl) || ''}
                    alt={productImage.AltText || `Image ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Product Info ────────────────────────────────── */}
        <div>
          {/* Badges */}
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="badge bg-brand-100 text-brand-700">
              {product.CategoryName}
            </span>
            {!!product.HasTrademarkBadge && (
              <span className="badge bg-amber-100 text-amber-700 gap-1">
                <Award size={10} /> Trademark
              </span>
            )}
            {!!product.HasVerifiedSupplierLabel && (
              <span className="badge bg-blue-100 text-blue-700 gap-1">
                <BadgeCheck size={10} /> Verified Supplier
              </span>
            )}
            <span className={`badge ${
              product.IsInStock
                ? 'bg-green-100 text-green-700'
                : 'bg-red-100 text-red-600'
            }`}>
              {product.IsInStock ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>

          {/* Name + SKU */}
          <h1 className="font-display text-2xl font-bold text-slate-900 mb-1">
            {product.Name}
          </h1>
          <p className="text-xs text-slate-400 font-mono mb-4">SKU: {product.SKU}</p>

          {/* Rating */}
          <div className="flex items-center gap-2 mb-4">
            <div className="flex">
              {[1, 2, 3, 4, 5].map(i => (
                <Star
                  key={i}
                  size={14}
                  className={
                    i <= Math.round(product.AvgRating || 0)
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-200'
                  }
                />
              ))}
            </div>
            <span className="text-sm text-slate-500">
              {Number(product.AvgRating || 0).toFixed(1)} ({product.reviews?.length || 0} reviews)
            </span>
          </div>

          {/* Price */}
          <p className="font-display text-3xl font-bold text-slate-900 mb-1">
            {formatCurrency(unitPrice)}
          </p>
          <p className="text-xs text-slate-400 mb-5">
            Stock: {product.StockQty} units available
          </p>

          {/* Description */}
          {product.Description && (
            <p className="text-slate-600 text-sm mb-5 leading-relaxed">
              {product.Description}
            </p>
          )}

          {/* Variants */}
{product.variants?.length > 0 && (
  <div className="mb-5">
    <p className="text-sm font-semibold text-slate-700 mb-2">
      Select {product.variants[0]?.VariantName}:
      {!selectedVariant && (
        <span className="text-red-400 font-normal ml-2 text-xs">
          — Please select one
        </span>
      )}
    </p>
    <div className="flex flex-wrap gap-2">
      {product.variants.map(variant => (
        <button
          key={variant.VariantID}
          onClick={() => setSelectedVariant(variant)}
          className={`px-4 py-2 rounded-xl text-sm font-medium border-2 transition ${
            selectedVariant?.VariantID === variant.VariantID
              ? 'border-brand-600 bg-brand-50 text-brand-700'
              : 'border-slate-200 text-slate-600 hover:border-brand-300'
          }`}
        >
          {variant.VariantValue}
          {variant.VariantPriceDelta > 0 && (
            <span className="ml-1 text-xs text-brand-600">
              +{formatCurrency(variant.VariantPriceDelta)}
            </span>
          )}
        </button>
      ))}
    </div>
  </div>
)}

{/* Quantity + Add to cart */}
<div className="flex items-center gap-3 mb-4">
  <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden">
    <button
      onClick={() => setQty(q => Math.max(1, q - 1))}
      className="px-3 py-2 text-slate-600 hover:bg-slate-50 transition"
    >
      −
    </button>
    <span className="px-4 py-2 text-sm font-semibold text-slate-800
                     border-x border-slate-200">
      {qty}
    </span>
    <button
      onClick={() => setQty(q => q + 1)}
      className="px-3 py-2 text-slate-600 hover:bg-slate-50 transition"
    >
      +
    </button>
  </div>
  <button
    onClick={() => handleAddToCart(null, qty)}
    disabled={!product.IsInStock || (product.variants?.length > 0 && !selectedVariant)}
    className="btn-primary flex-1 flex items-center justify-center gap-2
               disabled:opacity-50 disabled:cursor-not-allowed"
  >
    <ShoppingCart size={16} />
    {!product.IsInStock
      ? 'Out of Stock'
      : product.variants?.length > 0 && !selectedVariant
      ? 'Select a Variant First'
      : 'Add to Cart'
    }
  </button>
</div>

          {/* Specifications */}
          {product.Specifications && (
            <div className="bg-slate-50 rounded-xl p-4 text-sm text-slate-600">
              <p className="font-semibold text-slate-700 mb-1">Specifications</p>
              <p className="leading-relaxed">{product.Specifications}</p>
            </div>
          )}
        </div>
      </div>

      {/* Quantity Calculator — shown for leveling products */}
      {isClipProduct && (
        <QuantityCalculator
          variants={product.variants || []}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* Reviews */}
      {product.reviews?.length > 0 && (
        <div className="mt-8">
          <h2 className="font-display text-xl font-bold text-slate-900 mb-4">
            Customer Reviews
          </h2>
          <div className="space-y-3">
            {product.reviews.map(review => (
              <div key={review.ReviewID} className="card p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-slate-800 text-sm">
                    {review.ReviewerName}
                  </p>
                  <div className="flex">
                    {[1, 2, 3, 4, 5].map(i => (
                      <Star
                        key={i}
                        size={12}
                        className={
                          i <= review.Rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-200'
                        }
                      />
                    ))}
                  </div>
                </div>
                {review.ReviewText && (
                  <p className="text-sm text-slate-600">{review.ReviewText}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </AppLayout>
  );
}