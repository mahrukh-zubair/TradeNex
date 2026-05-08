import { useState, useEffect } from 'react';
import { getDashboardApi } from '../../api/analytics.api';
import { approveUserApi, rejectUserApi } from '../../api/user.api';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/common/Spinner';
import Badge from '../../components/common/Badge';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Package, ShoppingBag, Users, FileText, Star, MessageSquare, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

const StatCard = ({ label, value, icon: Icon, color, sub }) => (
  <div className="card p-5 flex items-start gap-4">
    <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
      <Icon size={20} />
    </div>
    <div>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">{label}</p>
      <p className="font-display text-2xl font-bold text-slate-900 mt-0.5">{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  </div>
);

export default function AdminDashboard() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getDashboardApi()
      .then(({ data: d }) => setData(d.data))
      .catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleApprove = async (id) => {
    try { await approveUserApi(id); toast.success('User approved'); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const handleReject = async (id) => {
    const reason = prompt('Rejection reason (optional):');
    try { await rejectUserApi(id, { reason }); toast.success('User rejected'); load(); }
    catch { toast.error('Failed'); }
  };

  if (loading) return <AppLayout><Spinner size="lg" className="h-96" /></AppLayout>;

  const { stats, topProducts, recentOrders, pendingApprovals, monthlyRevenue } = data || {};

  return (
    <AppLayout>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="text-slate-500 text-sm mt-1">Platform overview</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Orders"    value={stats?.TotalOrders    ?? 0} icon={ShoppingBag} color="bg-blue-50 text-blue-600" />
        <StatCard label="Total Revenue"   value={formatCurrency(stats?.TotalRevenue ?? 0)} icon={TrendingUp} color="bg-green-50 text-green-600" />
        <StatCard label="Customers"       value={stats?.TotalCustomers ?? 0} icon={Users}      color="bg-purple-50 text-purple-600" />
        <StatCard label="Pending Quotes"  value={stats?.PendingQuotes  ?? 0} icon={FileText}   color="bg-amber-50 text-amber-600" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard label="Pending Orders"  value={stats?.PendingOrders   ?? 0} icon={ShoppingBag} color="bg-orange-50 text-orange-600" sub="Awaiting confirmation" />
        <StatCard label="Shipped"         value={stats?.ShippedOrders   ?? 0} icon={Package}     color="bg-violet-50 text-violet-600" />
        <StatCard label="Pending Reviews" value={stats?.PendingReviews  ?? 0} icon={Star}        color="bg-pink-50 text-pink-600" />
        <StatCard label="Pending Users"   value={stats?.PendingApprovals ?? 0} icon={Users}      color="bg-red-50 text-red-600" sub="Need approval" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Revenue chart */}
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-display font-semibold text-slate-800 mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-brand-600" /> Monthly Revenue
          </h2>
          {monthlyRevenue?.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyRevenue} margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="Month" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip formatter={(v) => [formatCurrency(v), 'Revenue']}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="Revenue" fill="#3b82f6" radius={[6,6,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="text-slate-400 text-sm text-center py-16">No revenue data yet</p>}
        </div>

        {/* Top products */}
        <div className="card p-5">
          <h2 className="font-display font-semibold text-slate-800 mb-4">Top Products</h2>
          <div className="space-y-3">
            {topProducts?.length ? topProducts.map((p, i) => (
              <div key={p.ProductID} className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-full bg-brand-100 text-brand-700 text-xs font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{p.ProductName}</p>
                  <p className="text-xs text-slate-400">{p.TotalUnitsSold} units sold</p>
                </div>
                <p className="text-sm font-semibold text-slate-900 shrink-0">{formatCurrency(p.TotalRevenue)}</p>
              </div>
            )) : <p className="text-slate-400 text-sm text-center py-8">No data yet</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent orders */}
        <div className="card p-5">
          <h2 className="font-display font-semibold text-slate-800 mb-4">Recent Orders</h2>
          <div className="space-y-2">
            {recentOrders?.length ? recentOrders.map((o) => (
              <div key={o.OrderID} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                <div>
                  <p className="text-sm font-medium text-slate-800">{o.CustomerName}</p>
                  <p className="text-xs text-slate-400">#{o.OrderID} · {formatDate(o.OrderPlacedAt)}</p>
                </div>
                <div className="text-right">
                  <Badge status={o.OrderStatus} />
                  <p className="text-sm font-bold text-slate-900 mt-1">{formatCurrency(o.Subtotal)}</p>
                </div>
              </div>
            )) : <p className="text-slate-400 text-sm text-center py-8">No orders yet</p>}
          </div>
        </div>

        {/* Pending approvals */}
        <div className="card p-5">
          <h2 className="font-display font-semibold text-slate-800 mb-4">Pending Approvals</h2>
          {pendingApprovals?.length === 0
            ? <p className="text-slate-400 text-sm text-center py-8">No pending approvals 🎉</p>
            : <div className="space-y-3">
                {pendingApprovals?.map((u) => (
                  <div key={u.UserID} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{u.FullName}</p>
                      <p className="text-xs text-slate-400">{u.Email} · {u.CustomerType}</p>
                      {u.CompanyName && <p className="text-xs text-slate-400">{u.CompanyName}</p>}
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleApprove(u.UserID)} className="px-3 py-1 rounded-lg bg-green-100 text-green-700 text-xs font-semibold hover:bg-green-200 transition">Approve</button>
                      <button onClick={() => handleReject(u.UserID)}  className="px-3 py-1 rounded-lg bg-red-100 text-red-700 text-xs font-semibold hover:bg-red-200 transition">Reject</button>
                    </div>
                  </div>
                ))}
              </div>
          }
        </div>
      </div>
    </AppLayout>
  );
}