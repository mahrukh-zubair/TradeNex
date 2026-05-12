import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getMyOrderApi, cancelOrderApi } from '../../api/order.api';
import AppLayout from '../../components/layout/AppLayout';
import Spinner from '../../components/common/Spinner';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

export default function OrderDetail() {
  const { id }       = useParams();
  const navigate     = useNavigate();
  const [order, setOrder]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [cancelModal, setCancelModal] = useState(false);
  const [reason, setReason]     = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [projectModal, setProjectModal] = useState(false);
const [projectName, setProjectName]   = useState('');

  useEffect(() => {
    getMyOrderApi(id)
      .then(({ data }) => setOrder(data.data))
      .catch(() => { toast.error('Order not found'); navigate('/orders'); })
      .finally(() => setLoading(false));
  }, [id]);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await cancelOrderApi(id, { reason });
      toast.success('Cancellation request submitted');
      setCancelModal(false);
      // Refresh
      const { data } = await getMyOrderApi(id);
      setOrder(data.data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to request cancellation');
    } finally { setCancelling(false); }
  };

  if (loading) return <AppLayout><Spinner size="lg" className="h-96" /></AppLayout>;
  if (!order)  return null;

  const canCancel = ['Pending', 'Confirmed'].includes(order.OrderStatus) && !order.CancellationType;

  return (
    <AppLayout>
      <button onClick={() => navigate('/orders')} className="btn-ghost mb-4 flex items-center gap-1.5">
        <ArrowLeft size={16} /> Back to Orders
      </button>

      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Order #{order.OrderID}</h1>
          <p className="text-slate-500 text-sm mt-1">{formatDateTime(order.OrderPlacedAt)}</p>
        </div>
        <div className="flex gap-2 items-center">
          <Badge status={order.OrderStatus} />
          <Badge status={order.PaymentStatus} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Items */}
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-5">
            <h2 className="font-display font-semibold text-slate-800 mb-4">Order Items</h2>
            <div className="divide-y divide-slate-50">
              {order.items?.map((item) => (
                <div key={item.OrderItemID} className="flex gap-4 py-3 items-center">
                  <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-xl shrink-0">
                    📦
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-800 text-sm">{item.ProductName}</p>
                    <p className="text-xs text-slate-400">{item.VariantName}: {item.VariantValue}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.Quantity} × {formatCurrency(item.UnitPrice)}
                    </p>
                  </div>
                  <p className="font-display font-bold text-slate-900 shrink-0">
                    {formatCurrency(item.LineTotal)}
                  </p>
                </div>
              ))}
            </div>
            <div className="border-t border-slate-100 pt-4 mt-2 flex justify-between font-display font-bold text-slate-900">
              <span>Total</span>
              <span>{formatCurrency(order.Subtotal)}</span>
            </div>
          </div>

          {/* Status History */}
          <div className="card p-5">
            <h2 className="font-display font-semibold text-slate-800 mb-4">Order Timeline</h2>
            <div className="space-y-3">
              {order.statusHistory?.map((h, i) => (
                <div key={i} className="flex gap-3 items-start">
                  <div className="w-2 h-2 rounded-full bg-brand-500 mt-1.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{h.Status}</p>
                    {h.Notes && <p className="text-xs text-slate-500">{h.Notes}</p>}
                    <p className="text-xs text-slate-400 mt-0.5">{formatDateTime(h.ChangedAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="font-display font-semibold text-slate-800 mb-3">Delivery Details</h2>
            <p className="text-sm text-slate-600">
              {order.ShippingAddress || 'No address provided'}
            </p>
            {order.Notes && (
              <p className="text-sm text-slate-500 mt-2 italic">"{order.Notes}"</p>
            )}
          </div>

          {order.CancellationType === 'Request' && (
            <div className="card p-4 border-amber-200 bg-amber-50">
              <p className="text-sm font-semibold text-amber-800">Cancellation Requested</p>
              <p className="text-xs text-amber-700 mt-1">
                {order.CancellationDecision
                  ? `Decision: ${order.CancellationDecision}`
                  : 'Awaiting admin decision'}
              </p>
            </div>
          )}

          {canCancel && (
            <button onClick={() => setCancelModal(true)} className="btn-danger w-full">
              Request Cancellation
            </button>
          )}
          <div className="card p-4 bg-brand-50 border-brand-200">
  <p className="text-sm font-semibold text-brand-800 mb-1">
    🏗️ Track for Perfect Match
  </p>
  <p className="text-xs text-brand-600 mb-3">
    Register this order to a project to enable batch-matched re-ordering later.
  </p>
  <button onClick={() => setProjectModal(true)}
    className="btn-primary w-full text-sm flex items-center justify-center gap-2">
    <RefreshCw size={14} /> Register to Project
  </button>
</div>

{/* If order is delivered — offer re-order */}
{order.OrderStatus === 'Delivered' && (
  <button
    onClick={() => navigate(`/reorder?project=Order%20%23${order.OrderID}`)}
    className="btn-secondary w-full flex items-center justify-center gap-2 text-sm">
    <RefreshCw size={14} /> Perfect Match Re-order
  </button>
)}

{/* Project name modal */}
<Modal open={projectModal} onClose={() => setProjectModal(false)} title="Register to Project">
  <div className="space-y-4">
    <p className="text-sm text-slate-600">
      Give this order a project name so you can re-order matched batches later.
    </p>
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1.5">
        Project Name *
      </label>
      <input value={projectName} onChange={e => setProjectName(e.target.value)}
        className="input-base" placeholder="e.g. DHA Phase 6 - Bathroom Tiles" />
    </div>
    <div className="flex gap-3">
      <button
        onClick={async () => {
          if (!projectName.trim()) return toast.error('Enter a project name');
          try {
            const { registerProjectApi } = await import('../../api/batch.api');
            // Register each order item to the project
            for (const item of order.items || []) {
              if (!item.BatchID) continue;
              await registerProjectApi({
                projectName: projectName.trim(),
                orderId:     order.OrderID,
                orderItemId: item.OrderItemID,
                batchId:     item.BatchID,
                productId:   item.ProductID,
                quantityUsed: item.Quantity,
              });
            }
            toast.success('Order registered to project!');
            setProjectModal(false);
            setProjectName('');
          } catch (e) {
            toast.error(e.response?.data?.message || 'Failed to register');
          }
        }}
        className="btn-primary flex-1">
        Register
      </button>
      <button onClick={() => setProjectModal(false)} className="btn-secondary flex-1">
        Cancel
      </button>
    </div>
  </div>
</Modal>
        </div>
      </div>

      <Modal open={cancelModal} onClose={() => setCancelModal(false)} title="Request Cancellation">
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Please provide a reason for cancellation. This will be reviewed by our team.
          </p>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Reason (optional)</label>
            <textarea value={reason} onChange={e => setReason(e.target.value)}
              rows={3} className="input-base resize-none" placeholder="Why are you cancelling this order?" />
          </div>
          <div className="flex gap-3">
            <button onClick={handleCancel} disabled={cancelling} className="btn-danger flex-1">
              {cancelling ? 'Submitting...' : 'Submit Request'}
            </button>
            <button onClick={() => setCancelModal(false)} className="btn-secondary flex-1">Cancel</button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}