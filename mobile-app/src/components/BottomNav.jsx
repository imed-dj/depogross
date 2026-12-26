import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShoppingBag,
  Receipt,
  Package,
  Wallet,
  Users,
  Truck,
  ReceiptText,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function BottomNav({ user }) {
  const { t } = useTranslation();
  const location = useLocation();
  const isActive = (path) => location.pathname === path;

  const navItems = [
    { path: '/vendre', icon: ShoppingBag, label: 'Vendre' },
    { path: '/', icon: Receipt, label: 'Ventes' },
    { path: '/stock', icon: Package, label: 'Stock' },
    { path: '/finance', icon: Wallet, label: 'Finance', adminOnly: true },
    { path: '/depenses', icon: ReceiptText, label: 'Dépenses', adminOnly: true },
    { path: '/clients', icon: Users, label: 'Clients', adminOnly: true },
    { path: '/fournisseurs', icon: Truck, label: 'Fournisseurs', adminOnly: true },
  ];

  const visibleItems =
    user?.role === 'worker' ? navItems.filter((item) => !item.adminOnly) : navItems;

  return (
    <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-lg glass h-20 rounded-3xl shadow-2xl flex items-center justify-around px-2 z-50 border border-white/20 dark:border-slate-800/80">
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.path);
        return (
          <Link
            key={item.path}
            to={item.path}
            className={`nav-item flex-1 h-full flex flex-col items-center justify-center gap-1 ${
              active ? 'nav-item-active' : ''
            }`}
          >
            <div
              className={`p-2 rounded-xl transition-all duration-300 ${
                active ? 'bg-sky-500/15 text-sky-500' : ''
              }`}
            >
              <Icon size={22} strokeWidth={active ? 2.5 : 2} />
            </div>
            <span className="text-[10px] font-black tracking-tight uppercase truncate max-w-full px-0.5">
              {t(item.label)}
            </span>
            {active && (
              <motion.div
                layoutId="nav-pill"
                className="absolute bottom-1.5 w-1.5 h-1.5 bg-sky-500 rounded-full"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
