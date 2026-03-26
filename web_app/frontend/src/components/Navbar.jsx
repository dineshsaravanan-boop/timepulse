import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, FolderKanban, FileSpreadsheet, LogOut } from 'lucide-react';

export default function Navbar({ user, onLogout }) {
  const location = useLocation();

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Users', path: '/users', icon: Users },
    { name: 'Projects', path: '/projects', icon: FolderKanban },
    { name: 'Reports', path: '/reports', icon: FileSpreadsheet },
  ];

  return (
    <nav className="glass-panel border-b border-white/10 sticky top-0 z-50">
      <div className="container mx-auto px-6 py-4 flex items-center justify-between">
        <Link to="/" className="text-2xl font-black gradient-text outfit tracking-tight">TIMEPULSE</Link>
        
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                    isActive 
                      ? 'bg-white/10 text-[#00FF7F]' 
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.name}
                </Link>
              );
            })}
          </div>

          <div className="h-6 w-px bg-white/10 mx-2" />

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-bold">{user.name}</p>
              <p className="text-xs text-slate-500 uppercase font-black">{user.role}</p>
            </div>
            <button 
              onClick={onLogout}
              className="p-2 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-lg shadow-red-500/10"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
