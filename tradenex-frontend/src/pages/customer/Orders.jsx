import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getMyOrdersApi } from '../../api/order.api';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/common/Spinner';
import Badge from '../../components/common/Badge';
import Pagination from '../../components/common/Pagination';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Orders() {
  const navigate             = useNavigate();
  const [orders, setOrders]  = useState([]);
  const [loading, setLoading]= useState(true);
  const [page,    setPage]   = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setLoading(true);
    getMyOrdersApi({ page, limit: 10 })
      .then(({ data }) => {
        setOrders(data.data || []);
      })
      .catch(() => toast.error('Failed to load orders'))
      .finally(() => setLoading(false));
  }, [page]);

  // An order is reorderable if it has been delivered or paid
  const isReorderable = (order) =>
    order.OrderStatus === 'Delivered' ||
    order.PaymentStatus === 'Paid';

  return (
    <AppLayout>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-900">My Orders</h1>
      </div>

      {loading ? (
        <Spinner size="lg" className="h-64" />
      ) : orders.length === 0 ? (
        <div className="text-center py-24">
          <div className="text-6xl mb-4">📋</div>
          <p className="font-display text-xl text-slate-700 mb-4">No orders yet</p>
          <Link to="/products" className="btn-primary">Start Shopping</Link>
        </div>
      ) : (
        <>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    {['Order ID','Date','Items','Status','Payment','Total','Actions'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold
                                             text-slate-500 uppercase tracking-wide whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {orders.map(order => (
                    <tr key={order.OrderID} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        #{order.OrderID}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatDate(order.OrderPlacedAt)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {order.TotalItems} item{order.TotalItems !== 1 ? 's' : ''}
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={order.OrderStatus} />
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={order.PaymentStatus} />
                      </td>
                      <td className="px-4 py-3 font-display font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(order.Subtotal)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/orders/${order.OrderID}`}
                            className="text-brand-600 hover:text-brand-800 text-xs font-semibold"
                          >
                            View →
                          </Link>
                          {isReorderable(order) && (
                            <button
                              onClick={() => navigate(`/reorder-order/${order.OrderID}`)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg
                                         bg-emerald-100 text-emerald-700 text-xs font-semibold
                                         hover:bg-emerald-200 transition whitespace-nowrap"
                            >
                              <RefreshCw size={11} /> Reorder
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </>
      )}
    </AppLayout>
  );
}