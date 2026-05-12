import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { getProductsApi, getCategoriesApi } from '../../api/product.api';
import { addToCart } from '../../store/slices/cartSlice';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/common/Spinner';
import Pagination from '../../components/common/Pagination';
import { formatCurrency } from '../../utils/formatters';
import { Search, Star, BadgeCheck, Award } from 'lucide-react';
import toast from 'react-hot-toast';

function ProductCard({ product }) {
  const imageUrl = product.PrimaryImageUrl?.startsWith('/uploads')
    ? `http://localhost:5000${product.PrimaryImageUrl}`
    : product.PrimaryImageUrl;

  return (
    <Link
      to={`/products/${product.ProductID}`}
      className="card hover:shadow-md transition-all duration-200 group overflow-hidden flex flex-col"
    >
      {/* Image */}
      <div className="relative h-48 bg-slate-100 overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.Name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-5xl text-slate-300">
            📦
          </div>
        )}

        {/* Badges */}
        <div className="absolute top-2 left-2 flex gap-1.5 flex-wrap">
          {!!product.HasTrademarkBadge && (
            <span className="badge bg-amber-100 text-amber-700 gap-1">
              <Award size={10} /> TM
            </span>
          )}
          {!!product.HasVerifiedSupplierLabel && (
            <span className="badge bg-blue-100 text-blue-700 gap-1">
              <BadgeCheck size={10} /> Verified
            </span>
          )}
          {!product.IsInStock && (
            <span className="badge bg-red-100 text-red-600">Out of Stock</span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1">
        <p className="text-xs text-brand-600 font-semibold mb-1">{product.CategoryName}</p>
        <h3 className="font-display font-semibold text-slate-800 text-sm leading-snug mb-2 line-clamp-2">
          {product.Name}
        </h3>
        <div className="flex items-center gap-1 mb-3">
          <Star size={12} className="fill-amber-400 text-amber-400" />
          <span className="text-xs text-slate-600">
            {Number(product.AvgRating || 0).toFixed(1)}
          </span>
          <span className="text-xs text-slate-400">
            ({product.ReviewCount || 0})
          </span>
        </div>
        <div className="mt-auto flex items-center justify-between">
          <p className="font-display font-bold text-slate-900">
            {formatCurrency(product.BasePrice)}
          </p>
          <span className="text-xs text-slate-400 font-mono">{product.SKU}</span>
        </div>
      </div>
    </Link>
  );
}

export default function Products() {
  const [products,   setProducts]   = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [inStock,    setInStock]    = useState('');
  const [page,       setPage]       = useState(1);
  const [meta,       setMeta]       = useState({ total: 0, totalPages: 1 });

  // Load categories once
  useEffect(() => {
    getCategoriesApi()
      .then(({ data }) => setCategories(data.data || []))
      .catch(() => {});
  }, []);

  // Load products whenever filters change
  useEffect(() => {
    loadProducts();
  }, [search, categoryId, inStock, page]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      // Only include params that have actual values — never send empty strings
      const params = { page, limit: 12 };
      if (search.trim())  params.search     = search.trim();
      if (categoryId)     params.categoryId = categoryId;
      if (inStock)        params.inStock    = inStock;

      const { data } = await getProductsApi(params);
      const d = data.data;

      setProducts(d.products   || []);
      setMeta({
        total:      d.total      || 0,
        totalPages: d.totalPages || 1,
      });
    } catch (e) {
      console.error('[Products] load error:', e.response?.data || e.message);
      toast.error(e.response?.data?.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleCategoryChange = (e) => {
    setCategoryId(e.target.value);
    setPage(1);
  };

  const handleInStockChange = (e) => {
    setInStock(e.target.value);
    setPage(1);
  };

  const clearFilters = () => {
    setSearch('');
    setCategoryId('');
    setInStock('');
    setPage(1);
  };

  const hasActiveFilters = search || categoryId || inStock;

  return (
    <AppLayout>
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Product Catalog
        </h1>
        <p className="text-slate-500 mt-1 text-sm">
          {meta.total} product{meta.total !== 1 ? 's' : ''} available
        </p>
      </div>

      {/* Filters */}
      <div className="card p-4 mb-6 flex flex-wrap gap-3 items-center">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={handleSearchChange}
            placeholder="Search products..."
            className="input-base pl-9"
          />
        </div>

        {/* Category */}
        <select
          value={categoryId}
          onChange={handleCategoryChange}
          className="input-base w-auto min-w-[160px]"
        >
          <option value="">All Categories</option>
          {categories.map(c => (
            <option key={c.CategoryID} value={c.CategoryID}>
              {c.Name}
            </option>
          ))}
        </select>

        {/* Stock filter */}
        <select
          value={inStock}
          onChange={handleInStockChange}
          className="input-base w-auto min-w-[130px]"
        >
          <option value="">All Stock</option>
          <option value="true">In Stock Only</option>
          <option value="false">Out of Stock</option>
        </select>

        {/* Clear filters */}
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="btn-secondary text-sm px-4 py-2 whitespace-nowrap"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Product grid */}
      {loading ? (
        <Spinner size="lg" className="h-64" />
      ) : products.length === 0 ? (
        <div className="text-center py-24 text-slate-400">
          <div className="text-6xl mb-4">📦</div>
          <p className="font-display text-lg text-slate-600">No products found</p>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="btn-secondary mt-4">
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.map(p => (
              <ProductCard key={p.ProductID} product={p} />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={meta.totalPages}
            onChange={setPage}
          />
        </>
      )}
    </AppLayout>
  );
}