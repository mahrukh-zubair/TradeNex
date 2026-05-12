import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMyProjectsApi } from '../../api/batch.api';
import { getMyOrdersApi }   from '../../api/order.api';
import AppLayout from '../../components/layout/AppLayout';
import Spinner   from '../../components/common/Spinner';
import { formatDate } from '../../utils/formatters';
import { FolderOpen, RefreshCw, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Projects() {
  const navigate         = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    // Load unique project names from registry
    getMyProjectsApi()
      .then(({ data }) => setProjects(data.data || []))
      .catch(() => {
        // Fallback: derive projects from orders
        getMyOrdersApi({ limit: 50 })
          .then(({ data }) => {
            // Group orders as pseudo-projects
            const pseudo = (data.data || []).map(o => ({
              ProjectName: `Order #${o.OrderID}`,
              ProjectRef:  null,
              LastUsed:    o.OrderPlacedAt,
              TotalBatches: o.TotalItems || 0,
              OrderID:      o.OrderID,
            }));
            setProjects(pseudo);
          })
          .catch(() => toast.error('Failed to load projects'));
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppLayout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">My Projects</h1>
          <p className="text-slate-500 text-sm mt-1">
            Re-order materials with Perfect Match batch traceability
          </p>
        </div>
      </div>

      {/* Feature explanation */}
      <div className="card p-5 mb-6 bg-gradient-to-r from-brand-900 to-slate-800 text-white">
        <div className="flex gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand-500/30 flex items-center justify-center shrink-0">
            <RefreshCw size={24} className="text-brand-300" />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg mb-1">Perfect Match Re-order</h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              Avoid color mismatch and tensile variance on your projects.
              Our engine traces every batch you've used and finds the closest
              available match — comparing pigment RGB values and PSI ratings
              with a 95%+ similarity threshold.
            </p>
          </div>
        </div>
      </div>

      {loading ? <Spinner size="lg" className="h-64" /> :
        projects.length === 0 ? (
          <div className="text-center py-24">
            <div className="text-6xl mb-4">🏗️</div>
            <p className="font-display text-xl text-slate-700 mb-2">No projects yet</p>
            <p className="text-slate-400 text-sm mb-6">
              Projects are created automatically when you place an order and
              register it to a project name.
            </p>
            <button onClick={() => navigate('/orders')} className="btn-primary">
              View My Orders
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p, i) => (
              <div key={i} className="card p-5 hover:shadow-md transition-all group">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-brand-100 flex items-center justify-center shrink-0 group-hover:bg-brand-200 transition">
                    <FolderOpen size={20} className="text-brand-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-semibold text-slate-900 truncate">
                      {p.ProjectName}
                    </p>
                    {p.ProjectRef && (
                      <p className="text-xs text-slate-400 font-mono">{p.ProjectRef}</p>
                    )}
                  </div>
                </div>

                <div className="flex justify-between text-sm text-slate-500 mb-4">
                  <span>{p.TotalBatches} material{p.TotalBatches !== 1 ? 's' : ''}</span>
                  <span>{formatDate(p.LastUsed)}</span>
                </div>

                <button
                  onClick={() => navigate(`/reorder?project=${encodeURIComponent(p.ProjectName)}`)}
                  className="btn-primary w-full flex items-center justify-center gap-2 text-sm"
                >
                  <RefreshCw size={14} />
                  Perfect Match Re-order
                </button>
              </div>
            ))}
          </div>
        )
      }
    </AppLayout>
  );
}