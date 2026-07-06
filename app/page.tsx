'use client';

import { useState } from 'react';
import { Coffee, LayoutDashboard, Package, ShoppingCart, History, BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import Dashboard from '@/components/sections/dashboard';
import Products from '@/components/sections/products';
import DailySales from '@/components/sections/daily-sales';
import SalesHistory from '@/components/sections/sales-history';
import Reports from '@/components/sections/reports';

type Section = 'dashboard' | 'products' | 'daily-sales' | 'history' | 'reports';

const NAV: { id: Section; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'daily-sales', label: 'POS Billing', icon: ShoppingCart },
  { id: 'history', label: 'Bill History', icon: History },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

export default function Home() {
  const [section, setSection] = useState<Section>('dashboard');

  return (
    <div className="flex min-h-screen bg-white">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-neutral-200 bg-neutral-50 md:flex md:flex-col">
        <div className="flex items-center gap-2.5 px-6 py-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-900 text-white">
            <Coffee className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-neutral-900">Cafe CRM</h1>
            <p className="text-xs text-neutral-500">Sales &amp; Inventory</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900'
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="px-6 py-4 text-xs text-neutral-400">
          &copy; {new Date().getFullYear()} Cafe CRM
        </div>
      </aside>

      {/* Mobile top nav */}
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
            <Coffee className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold">Cafe CRM</span>
        </div>
      </div>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-neutral-200 bg-white px-1 py-1.5 md:hidden">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setSection(item.id)}
              className={cn(
                'flex flex-1 flex-col items-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium transition-colors',
                active ? 'text-neutral-900' : 'text-neutral-400'
              )}
            >
              <Icon className="h-5 w-5" />
              {item.label.split(' ')[0]}
            </button>
          );
        })}
      </nav>

      {/* Main content */}
      <main className="flex-1 overflow-x-hidden px-4 pb-24 pt-16 md:px-10 md:pb-10 md:pt-8">
        <div className="mx-auto max-w-6xl">
          {section === 'dashboard' && <Dashboard onNavigate={setSection} />}
          {section === 'products' && <Products />}
          {section === 'daily-sales' && <DailySales onSaved={() => setSection('history')} />}
          {section === 'history' && <SalesHistory />}
          {section === 'reports' && <Reports />}
        </div>
      </main>
    </div>
  );
}
