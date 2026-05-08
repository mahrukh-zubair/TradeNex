import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '../../store/slices/authSlice';
import { logoutApi } from '../../api/auth.api';
import { ShoppingCart, LogOut, User, LayoutDashboard } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Navbar() {
  const dispatch   = useDispatch();
  const navigate   = useNavigate();
  const { user }   = useSelector((s) => s.auth);
  const { items }  = useSelector((s) => s.cart);
  const cartCount  = items?.length || 0;

  const handleLogout = async () => {
    try {
      const rt = localStorage.getItem('tn_refresh');
      if (rt) await logoutApi({ refreshToken: rt });
    } catch {}
    dispatch(logoutUser());
    navigate('/login');
    toast.success('Logged out');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to={user?.role === 'Admin' ? '/admin' : '/products'}
          className="font-display text-xl font-bold text-slate-900">
          Trade<span className="text-brand-600">Nex</span>
        </Link>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {user?.role === 'Customer' && (
            <Link to="/cart" className="relative p-2 rounded-xl hover:bg-slate-100 transition">
              <ShoppingCart size={20} className="text-slate-600" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-brand-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
          )}

          {user?.role === 'Admin' && (
            <Link to="/admin" className="btn-ghost flex items-center gap-1.5">
              <LayoutDashboard size={16} /> Dashboard
            </Link>
          )}

          <div className="flex items-center gap-2 pl-2 border-l border-slate-100">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-slate-800 leading-none">{user?.fullName}</p>
              <p className="text-xs text-slate-400 mt-0.5">{user?.role}</p>
            </div>
            <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-sm">
              {user?.fullName?.[0] || 'U'}
            </div>
            <button onClick={handleLogout}
              className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}