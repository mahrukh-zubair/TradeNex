import { useState, useEffect } from 'react';
import { getPendingReviewsApi, approveReviewApi, deleteReviewApi } from '../../api/review.api';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/common/Spinner';
import { formatDate } from '../../utils/formatters';
import { Star } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getPendingReviewsApi()
      .then(({ data }) => setReviews(data.data || []))
      .catch(() => toast.error('Failed to load reviews'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleApprove = async (id) => {
    try { await approveReviewApi(id); toast.success('Review approved'); load(); }
    catch { toast.error('Failed'); }
  };

  const handleDelete = async (id) => {
    try { await deleteReviewApi(id); toast.success('Review deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  return (
    <AppLayout>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-900">Review Moderation</h1>
        <p className="text-slate-500 text-sm mt-1">Approve or reject pending customer reviews</p>
      </div>

      {loading ? <Spinner size="lg" className="h-64" /> : reviews.length === 0 ? (
        <div className="text-center py-24">
          <div className="text-6xl mb-4">⭐</div>
          <p className="font-display text-xl text-slate-700">No pending reviews</p>
          <p className="text-slate-400 text-sm mt-2">All reviews have been moderated</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r.ReviewID} className="card p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-semibold text-slate-800">{r.ReviewerName}</p>
                  <p className="text-xs text-brand-600 font-medium mt-0.5">{r.ProductName}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{formatDate(r.CreatedAt)}</p>
                </div>
                <div className="flex">
                  {[1,2,3,4,5].map(i => (
                    <Star key={i} size={14}
                      className={i <= r.Rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} />
                  ))}
                </div>
              </div>
              {r.ReviewText && (
                <p className="text-sm text-slate-600 mb-4 bg-slate-50 rounded-xl p-3">{r.ReviewText}</p>
              )}
              <div className="flex gap-3">
                <button onClick={() => handleApprove(r.ReviewID)}
                  className="px-4 py-1.5 rounded-lg bg-green-100 text-green-700 text-sm font-semibold hover:bg-green-200 transition">
                  ✓ Approve
                </button>
                <button onClick={() => handleDelete(r.ReviewID)}
                  className="px-4 py-1.5 rounded-lg bg-red-100 text-red-700 text-sm font-semibold hover:bg-red-200 transition">
                  ✗ Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}