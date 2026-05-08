export const formatCurrency = (n, currency = 'PKR') =>
  `${currency} ${Number(n || 0).toLocaleString('en-PK', { minimumFractionDigits: 2 })}`;

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export const getStatusColor = (status) => ({
  // Order
  Pending:   'bg-amber-100 text-amber-700',
  Confirmed: 'bg-blue-100 text-blue-700',
  Processed: 'bg-indigo-100 text-indigo-700',
  Shipped:   'bg-violet-100 text-violet-700',
  Delivered: 'bg-green-100 text-green-700',
  Cancelled: 'bg-red-100 text-red-700',
  // Payment
  Paid:      'bg-emerald-100 text-emerald-700',
  Unpaid:    'bg-slate-100 text-slate-600',
  // Approval
  Approved:        'bg-green-100 text-green-700',
  PendingApproval: 'bg-amber-100 text-amber-700',
  Rejected:        'bg-red-100 text-red-700',
  // Quote
  Responded: 'bg-blue-100 text-blue-700',
  Accepted:  'bg-green-100 text-green-700',
  // Query
  Open:     'bg-amber-100 text-amber-700',
  Answered: 'bg-green-100 text-green-700',
  Closed:   'bg-slate-100 text-slate-600',
}[status] || 'bg-slate-100 text-slate-600');