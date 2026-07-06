'use client';

import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, ShoppingBag, Package, AlertTriangle, ArrowRight, Trophy, Receipt, IndianRupee } from 'lucide-react';
import { type Product, type Bill } from '@/lib/types';
import { toast } from 'sonner';
import { formatCurrency, formatNumber, formatDateTime } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

type Section = 'dashboard' | 'products' | 'daily-sales' | 'history' | 'reports';


export default function Dashboard({ onNavigate }: { onNavigate: (s: Section) => void }) {
  const [loading, setLoading] = useState(true);
  const [todaySales, setTodaySales] = useState(0);
  const [todayOrders, setTodayOrders] = useState(0);
  const [todayProfit, setTodayProfit] = useState(0);
  const [totalProducts, setTotalProducts] = useState(0);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [bestSelling, setBestSelling] = useState<{ product_name: string; total_qty: number; total_amount: number }[]>([]);
  const [recentBills, setRecentBills] = useState<Bill[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dashboard');
      if (!res.ok) throw new Error();
      const data = await res.json();

      const bills = data.todayBills as { total_amount: number }[];
      setTodaySales(bills.reduce((s, b) => s + Number(b.total_amount), 0));
      setTodayOrders(bills.length);

      const items = data.todayItems as { quantity: number; total_price: number; purchase_price: number }[];
      setTodayProfit(items.reduce((s, i) => s + (Number(i.total_price) - Number(i.quantity) * Number(i.purchase_price)), 0));

      const products = data.products as Product[];
      setTotalProducts(products.length);
      setLowStock(products.filter((p) => p.current_stock <= p.low_stock_threshold));

      setRecentBills((data.recentBills as Bill[]) ?? []);

      const allItems = data.allTimeItems as { product_name: string; quantity: number; total_price: number }[];
      const map = new Map<string, { product_name: string; total_qty: number; total_amount: number }>();
      allItems.forEach((i) => {
        const ex = map.get(i.product_name) ?? { product_name: i.product_name, total_qty: 0, total_amount: 0 };
        ex.total_qty += Number(i.quantity);
        ex.total_amount += Number(i.total_price);
        map.set(i.product_name, ex);
      });
      setBestSelling(Array.from(map.values()).sort((a, b) => b.total_qty - a.total_qty).slice(0, 5));
    } catch {
      toast.error('Failed to load dashboard');
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const stats = [
    { label: "Today's Sales", value: formatCurrency(todaySales), icon: TrendingUp, tint: 'bg-emerald-50 text-emerald-600' },
    { label: "Today's Orders", value: formatNumber(todayOrders), icon: ShoppingBag, tint: 'bg-blue-50 text-blue-600' },
    { label: "Today's Profit", value: formatCurrency(todayProfit), icon: IndianRupee, tint: 'bg-violet-50 text-violet-600' },
    { label: 'Total Products', value: formatNumber(totalProducts), icon: Package, tint: 'bg-neutral-100 text-neutral-700' },
    { label: 'Low Stock Products', value: formatNumber(lowStock.length), icon: AlertTriangle, tint: 'bg-amber-50 text-amber-600' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-neutral-500">Business overview for today.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="border-neutral-200 p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500">{s.label}</span>
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${s.tint}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              {loading ? <Skeleton className="mt-3 h-8 w-24" /> : <p className="mt-3 text-xl font-semibold tracking-tight">{s.value}</p>}
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Best selling */}
        <Card className="border-neutral-200 p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-semibold">Best Selling Products</h2>
          </div>
          {loading ? (
            <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : bestSelling.length === 0 ? (
            <p className="py-6 text-center text-sm text-neutral-400">No sales yet.</p>
          ) : (
            <div className="space-y-2">
              {bestSelling.map((p, i) => (
                <div key={p.product_name} className="flex items-center justify-between rounded-lg border border-neutral-100 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-100 text-xs font-semibold text-neutral-600">{i + 1}</span>
                    <span className="text-sm font-medium">{p.product_name}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatNumber(p.total_qty)}</p>
                    <p className="text-xs text-neutral-400">{formatCurrency(p.total_amount)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent orders */}
        <Card className="border-neutral-200 p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-neutral-500" />
              <h2 className="text-sm font-semibold">Recent Orders</h2>
            </div>
            <button onClick={() => onNavigate('history')} className="flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900">
              View all <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {loading ? (
            <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : recentBills.length === 0 ? (
            <p className="py-6 text-center text-sm text-neutral-400">No bills yet.</p>
          ) : (
            <div className="space-y-2">
              {recentBills.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-lg border border-neutral-100 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{b.bill_number}</p>
                    <p className="text-xs text-neutral-400">{formatDateTime(b.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-semibold">{formatCurrency(b.total_amount)}</span>
                    <p className="text-xs text-neutral-400">{b.payment_method}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Low stock */}
        <Card className="border-neutral-200 p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Low Stock</h2>
            <button onClick={() => onNavigate('products')} className="flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900">
              View all <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {loading ? (
            <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : lowStock.length === 0 ? (
            <p className="py-6 text-center text-sm text-neutral-400">All products well stocked.</p>
          ) : (
            <div className="space-y-2">
              {lowStock.slice(0, 5).map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-neutral-100 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-neutral-400">{p.category}</p>
                  </div>
                  <Badge variant={p.current_stock <= 0 ? 'destructive' : 'secondary'} className="font-medium">
                    {formatNumber(p.current_stock)} {p.unit}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
