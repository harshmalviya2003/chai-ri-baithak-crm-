'use client';

import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, ShoppingBag, Package, Boxes, Calendar, Trophy, Users, Cigarette } from 'lucide-react';
import { type Product } from '@/lib/types';
import { formatCurrency, formatNumber, formatDate } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

type ReportTab = 'summary' | 'daily' | 'product' | 'category' | 'customer' | 'cigarette';

const TABS: { id: ReportTab; label: string }[] = [
  { id: 'summary', label: 'Summary' },
  { id: 'daily', label: 'Daily Sales' },
  { id: 'product', label: 'Product-wise' },
  { id: 'category', label: 'Category-wise' },
  { id: 'customer', label: 'Customer-wise' },
  { id: 'cigarette', label: 'Cigarette Report' },
];

type BillRow = { id: string; bill_number: string; total_amount: number; subtotal: number; discount: number; created_at: string; customer_name: string | null; customer_phone: string | null; payment_method: string };
type ItemRow = { product_name: string; category: string; quantity: number; unit_price: number; total_price: number; purchase_price: number; bill_id: string };

export default function Reports() {
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ReportTab>('summary');
  const [bills, setBills] = useState<BillRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reports');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setBills((data.bills as BillRow[]) ?? []);
      setItems((data.billItems as ItemRow[]) ?? []);
      setProducts((data.products as Product[]) ?? []);
    } catch {
      toast.error('Failed to load report data');
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Summary stats
  const totalSales = bills.reduce((s, b) => s + Number(b.total_amount), 0);
  const totalOrders = bills.length;
  const totalProfit = items.reduce((s, i) => s + (Number(i.total_price) - Number(i.quantity) * Number(i.purchase_price)), 0);
  const totalStockUnits = products.reduce((s, p) => s + p.current_stock, 0);

  const summaryStats = [
    { label: 'Total Sales', value: formatCurrency(totalSales), icon: TrendingUp, tint: 'bg-emerald-50 text-emerald-600' },
    { label: 'Total Orders', value: formatNumber(totalOrders), icon: ShoppingBag, tint: 'bg-blue-50 text-blue-600' },
    { label: 'Total Profit', value: formatCurrency(totalProfit), icon: Trophy, tint: 'bg-violet-50 text-violet-600' },
    { label: 'Total Products', value: formatNumber(products.length), icon: Package, tint: 'bg-neutral-100 text-neutral-700' },
    { label: 'Total Stock Units', value: formatNumber(totalStockUnits), icon: Boxes, tint: 'bg-amber-50 text-amber-600' },
  ];

  // Daily sales aggregation
  const dailyData = (() => {
    const billDateMap = new Map<string, string>();
    bills.forEach((b) => billDateMap.set(b.id, b.created_at));
    const map = new Map<string, { date: string; orders: number; sales: number; profit: number }>();
    bills.forEach((b) => {
      const d = new Date(b.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const ex = map.get(key) ?? { date: key, orders: 0, sales: 0, profit: 0 };
      ex.orders += 1;
      ex.sales += Number(b.total_amount);
      map.set(key, ex);
    });
    items.forEach((i) => {
      const billDate = billDateMap.get(i.bill_id);
      if (!billDate) return;
      const d = new Date(billDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const ex = map.get(key);
      if (ex) ex.profit += Number(i.total_price) - Number(i.quantity) * Number(i.purchase_price);
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  })();

  // Product-wise
  const productWise = (() => {
    const map = new Map<string, { product_name: string; total_qty: number; total_amount: number; orders: number }>();
    items.forEach((i) => {
      const ex = map.get(i.product_name) ?? { product_name: i.product_name, total_qty: 0, total_amount: 0, orders: 0 };
      ex.total_qty += Number(i.quantity);
      ex.total_amount += Number(i.total_price);
      ex.orders += 1;
      map.set(i.product_name, ex);
    });
    return Array.from(map.values()).sort((a, b) => b.total_amount - a.total_amount);
  })();

  // Category-wise
  const categoryWise = (() => {
    const map = new Map<string, { category: string; total_qty: number; total_amount: number; orders: number }>();
    items.forEach((i) => {
      const ex = map.get(i.category) ?? { category: i.category, total_qty: 0, total_amount: 0, orders: 0 };
      ex.total_qty += Number(i.quantity);
      ex.total_amount += Number(i.total_price);
      ex.orders += 1;
      map.set(i.category, ex);
    });
    return Array.from(map.values()).sort((a, b) => b.total_amount - a.total_amount);
  })();

  // Customer-wise
  const customerWise = (() => {
    const map = new Map<string, { name: string; phone: string; visits: number; total_spent: number; last_visit: string }>();
    bills.forEach((b) => {
      const key = b.customer_phone || b.customer_name || 'Walk-in';
      if (key === 'Walk-in' && !b.customer_name && !b.customer_phone) return;
      const ex = map.get(key) ?? { name: b.customer_name || '—', phone: b.customer_phone || '—', visits: 0, total_spent: 0, last_visit: b.created_at };
      ex.visits += 1;
      ex.total_spent += Number(b.total_amount);
      if (new Date(b.created_at) > new Date(ex.last_visit)) ex.last_visit = b.created_at;
      map.set(key, ex);
    });
    return Array.from(map.values()).sort((a, b) => b.total_spent - a.total_spent);
  })();

  // Cigarette report
  const cigaretteItems = items.filter((i) => i.category === 'Cigarettes');
  const cigaretteReport = (() => {
    const map = new Map<string, { product_name: string; total_qty: number; total_amount: number; orders: number }>();
    cigaretteItems.forEach((i) => {
      const ex = map.get(i.product_name) ?? { product_name: i.product_name, total_qty: 0, total_amount: 0, orders: 0 };
      ex.total_qty += Number(i.quantity);
      ex.total_amount += Number(i.total_price);
      ex.orders += 1;
      map.set(i.product_name, ex);
    });
    return Array.from(map.values()).sort((a, b) => b.total_qty - a.total_qty);
  })();
  const cigaretteProducts = products.filter((p) => p.category === 'Cigarettes');
  const cigaretteTotalSold = cigaretteItems.reduce((s, i) => s + Number(i.quantity), 0);
  const cigaretteTotalRevenue = cigaretteItems.reduce((s, i) => s + Number(i.total_price), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="mt-1 text-sm text-neutral-500">Sales and inventory analytics.</p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button
            key={t.id}
            variant={tab === t.id ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTab(t.id)}
            className={tab === t.id ? 'bg-neutral-900 text-white hover:bg-neutral-800' : ''}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : (
        <>
          {/* SUMMARY */}
          {tab === 'summary' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {summaryStats.map((s) => {
                  const Icon = s.icon;
                  return (
                    <Card key={s.label} className="border-neutral-200 p-5 shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-neutral-500">{s.label}</span>
                        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${s.tint}`}><Icon className="h-4 w-4" /></div>
                      </div>
                      <p className="mt-3 text-xl font-semibold tracking-tight">{s.value}</p>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* DAILY SALES */}
          {tab === 'daily' && (
            <Card className="overflow-hidden border-neutral-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 text-right font-medium">Orders</th>
                      <th className="px-4 py-3 text-right font-medium">Sales</th>
                      <th className="px-4 py-3 text-right font-medium">Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {dailyData.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-neutral-400">No sales data.</td></tr>
                    ) : (
                      dailyData.map((d) => (
                          <tr key={d.date} className="hover:bg-neutral-50">
                            <td className="px-4 py-3 font-medium">{formatDate(d.date)}</td>
                            <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(d.orders)}</td>
                            <td className="px-4 py-3 text-right font-semibold">{formatCurrency(d.sales)}</td>
                            <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(d.profit)}</td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* PRODUCT-WISE */}
          {tab === 'product' && (
            <Card className="overflow-hidden border-neutral-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Product</th>
                      <th className="px-4 py-3 text-right font-medium">Qty Sold</th>
                      <th className="px-4 py-3 text-right font-medium">Orders</th>
                      <th className="px-4 py-3 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {productWise.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-neutral-400">No sales data.</td></tr>
                    ) : (
                      productWise.map((p) => (
                        <tr key={p.product_name} className="hover:bg-neutral-50">
                          <td className="px-4 py-3 font-medium">{p.product_name}</td>
                          <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(p.total_qty)}</td>
                          <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(p.orders)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{formatCurrency(p.total_amount)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* CATEGORY-WISE */}
          {tab === 'category' && (
            <Card className="overflow-hidden border-neutral-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Category</th>
                      <th className="px-4 py-3 text-right font-medium">Qty Sold</th>
                      <th className="px-4 py-3 text-right font-medium">Orders</th>
                      <th className="px-4 py-3 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {categoryWise.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-neutral-400">No sales data.</td></tr>
                    ) : (
                      categoryWise.map((c) => (
                        <tr key={c.category} className="hover:bg-neutral-50">
                          <td className="px-4 py-3 font-medium">{c.category}</td>
                          <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(c.total_qty)}</td>
                          <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(c.orders)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{formatCurrency(c.total_amount)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* CUSTOMER-WISE */}
          {tab === 'customer' && (
            <Card className="overflow-hidden border-neutral-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Customer</th>
                      <th className="px-4 py-3 font-medium">Phone</th>
                      <th className="px-4 py-3 text-right font-medium">Visits</th>
                      <th className="px-4 py-3 text-right font-medium">Total Spent</th>
                      <th className="px-4 py-3 font-medium">Last Visit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {customerWise.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-neutral-400">No customer data yet.</td></tr>
                    ) : (
                      customerWise.map((c, i) => (
                        <tr key={i} className="hover:bg-neutral-50">
                          <td className="px-4 py-3 font-medium">{c.name}</td>
                          <td className="px-4 py-3 text-neutral-600">{c.phone}</td>
                          <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(c.visits)}</td>
                          <td className="px-4 py-3 text-right font-semibold">{formatCurrency(c.total_spent)}</td>
                          <td className="px-4 py-3 text-neutral-600">{formatDate(c.last_visit)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* CIGARETTE REPORT */}
          {tab === 'cigarette' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                <Card className="border-neutral-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-500">Total Cigarettes Sold</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700"><Cigarette className="h-4 w-4" /></div>
                  </div>
                  <p className="mt-3 text-xl font-semibold">{formatNumber(cigaretteTotalSold)} units</p>
                </Card>
                <Card className="border-neutral-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-500">Cigarette Revenue</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600"><TrendingUp className="h-4 w-4" /></div>
                  </div>
                  <p className="mt-3 text-xl font-semibold">{formatCurrency(cigaretteTotalRevenue)}</p>
                </Card>
                <Card className="border-neutral-200 p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-neutral-500">Cigarette Brands</span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600"><Package className="h-4 w-4" /></div>
                  </div>
                  <p className="mt-3 text-xl font-semibold">{formatNumber(cigaretteProducts.length)}</p>
                </Card>
              </div>

              <Card className="overflow-hidden border-neutral-200 shadow-sm">
                <div className="border-b border-neutral-200 px-4 py-3 text-sm font-semibold">Brand-wise Sales</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
                      <tr>
                        <th className="px-4 py-3 font-medium">Brand</th>
                        <th className="px-4 py-3 text-right font-medium">Qty Sold</th>
                        <th className="px-4 py-3 text-right font-medium">Orders</th>
                        <th className="px-4 py-3 text-right font-medium">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {cigaretteReport.length === 0 ? (
                        <tr><td colSpan={4} className="px-4 py-10 text-center text-sm text-neutral-400">No cigarette sales yet.</td></tr>
                      ) : (
                        cigaretteReport.map((c) => (
                          <tr key={c.product_name} className="hover:bg-neutral-50">
                            <td className="px-4 py-3 font-medium">{c.product_name}</td>
                            <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(c.total_qty)}</td>
                            <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(c.orders)}</td>
                            <td className="px-4 py-3 text-right font-semibold">{formatCurrency(c.total_amount)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card className="overflow-hidden border-neutral-200 shadow-sm">
                <div className="border-b border-neutral-200 px-4 py-3 text-sm font-semibold">Cigarette Stock</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
                      <tr>
                        <th className="px-4 py-3 font-medium">Brand</th>
                        <th className="px-4 py-3 text-right font-medium">Packs</th>
                        <th className="px-4 py-3 text-right font-medium">Units/Pack</th>
                        <th className="px-4 py-3 text-right font-medium">Total Units</th>
                        <th className="px-4 py-3 text-right font-medium">Sold</th>
                        <th className="px-4 py-3 text-right font-medium">Remaining</th>
                        <th className="px-4 py-3 text-right font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {cigaretteProducts.length === 0 ? (
                        <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-neutral-400">No cigarette products added.</td></tr>
                      ) : (
                        cigaretteProducts.map((p) => {
                          const low = p.current_stock <= p.low_stock_threshold;
                          const totalUnits = p.packs_purchased * p.units_per_pack;
                          return (
                            <tr key={p.id} className="hover:bg-neutral-50">
                              <td className="px-4 py-3 font-medium">{p.name}</td>
                              <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(p.packs_purchased)}</td>
                              <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(p.units_per_pack)}</td>
                              <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(totalUnits)}</td>
                              <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(p.units_sold)}</td>
                              <td className="px-4 py-3 text-right font-semibold">{formatNumber(p.current_stock)}</td>
                              <td className="px-4 py-3 text-right">
                                <Badge variant={low ? 'destructive' : 'secondary'} className="font-medium">{low ? 'Low' : 'OK'}</Badge>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
