'use client';

import { useEffect, useState, useCallback } from 'react';
import { Search, Eye } from 'lucide-react';
import { type Bill, type BillItem, type BillWithItems } from '@/lib/types';
import { formatCurrency, formatNumber, formatDateTime } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

type Filter = 'today' | 'yesterday' | 'week' | 'month' | 'all';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All' },
];


export default function SalesHistory() {
  const [bills, setBills] = useState<(Bill & { item_count: number; product_names: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('today');
  const [search, setSearch] = useState('');
  const [viewBill, setViewBill] = useState<BillWithItems | null>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bills?filter=${filter}`);
      if (!res.ok) throw new Error();
      const billRows = (await res.json()) as Bill[];
      const billIds = billRows.map((b) => b.id);
      let counts = new Map<string, number>();
      let namesMap = new Map<string, string>();
      if (billIds.length > 0) {
        const itemsRes = await fetch(`/api/bill-items?bill_ids=${billIds.join(',')}&select=names`);
        if (itemsRes.ok) {
          const items = await itemsRes.json();
          (items as { bill_id: string; product_name: string }[]).forEach((i) => {
            counts.set(i.bill_id, (counts.get(i.bill_id) ?? 0) + 1);
            const existing = namesMap.get(i.bill_id) ?? '';
            if (!existing.includes(i.product_name.toLowerCase())) {
              namesMap.set(i.bill_id, existing ? `${existing} ${i.product_name.toLowerCase()}` : i.product_name.toLowerCase());
            }
          });
        }
      }
      setBills(billRows.map((b) => ({ ...b, item_count: counts.get(b.id) ?? 0, product_names: namesMap.get(b.id) ?? '' })));
    } catch {
      toast.error('Failed to load bills');
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const filtered = bills.filter((b) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      b.bill_number.toLowerCase().includes(q) ||
      (b.customer_name ?? '').toLowerCase().includes(q) ||
      (b.customer_phone ?? '').toLowerCase().includes(q) ||
      b.product_names.includes(q)
    );
  });

  const totalAmount = filtered.reduce((s, b) => s + Number(b.total_amount), 0);

  const openBill = async (bill: Bill) => {
    setViewOpen(true);
    setViewLoading(true);
    try {
      const res = await fetch(`/api/bill-items?bill_id=${bill.id}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setViewBill({ ...bill, bill_items: (data as BillItem[]) ?? [] });
    } catch {
      toast.error('Failed to load bill details');
    }
    setViewLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Bill History</h1>
        <p className="mt-1 text-sm text-neutral-500">Search and view all recorded bills.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f.id}
            variant={filter === f.id ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter(f.id)}
            className={filter === f.id ? 'bg-neutral-900 text-white hover:bg-neutral-800' : ''}
          >
            {f.label}
          </Button>
        ))}
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
        <Input
          placeholder="Search by bill no, customer, phone, product..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm">
        <span className="text-neutral-500">{loading ? 'Loading...' : `${filtered.length} bill${filtered.length !== 1 ? 's' : ''}`}</span>
        <span className="font-semibold">Total: {formatCurrency(totalAmount)}</span>
      </div>

      <Card className="overflow-hidden border-neutral-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Bill No.</th>
                <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Phone</th>
                <th className="px-4 py-3 text-right font-medium">Items</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Payment</th>
                <th className="px-4 py-3 text-right font-medium">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? (
                [...Array(6)].map((_, i) => (
                  <tr key={i}><td colSpan={8} className="px-4 py-3"><Skeleton className="h-6 w-full" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-neutral-400">No bills found.</td></tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-neutral-50">
                    <td className="px-4 py-3 font-medium text-neutral-900">{b.bill_number}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-neutral-600">{formatDateTime(b.created_at)}</td>
                    <td className="px-4 py-3 text-neutral-600">{b.customer_name || '—'}</td>
                    <td className="px-4 py-3 text-neutral-600">{b.customer_phone || '—'}</td>
                    <td className="px-4 py-3 text-right text-neutral-600">{formatNumber(b.item_count)}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(b.total_amount)}</td>
                    <td className="px-4 py-3"><Badge variant="secondary" className="font-medium">{b.payment_method}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="icon" onClick={() => openBill(b)} aria-label="View bill">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Bill detail dialog */}
      <Dialog open={viewOpen} onOpenChange={setViewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bill {viewBill?.bill_number ?? ''}</DialogTitle>
            <DialogDescription>
              {viewBill ? formatDateTime(viewBill.created_at) : ''}
            </DialogDescription>
          </DialogHeader>
          {viewLoading ? (
            <div className="space-y-2 py-4">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
            </div>
          ) : viewBill ? (
            <div className="space-y-4">
              {/* Customer info */}
              <div className="rounded-lg bg-neutral-50 p-3 text-sm">
                <div className="flex justify-between"><span className="text-neutral-500">Customer</span><span className="font-medium">{viewBill.customer_name || 'Walk-in'}</span></div>
                {viewBill.customer_phone && <div className="flex justify-between"><span className="text-neutral-500">Phone</span><span className="font-medium">{viewBill.customer_phone}</span></div>}
                <div className="flex justify-between"><span className="text-neutral-500">Payment</span><span className="font-medium">{viewBill.payment_method}</span></div>
              </div>

              {/* Items */}
              <div className="space-y-1.5">
                {viewBill.bill_items.map((i) => (
                  <div key={i.id} className="flex items-center justify-between text-sm">
                    <div>
                      <span className="font-medium">{i.product_name}</span>
                      <span className="ml-1 text-xs text-neutral-400">x{formatNumber(i.quantity)}</span>
                    </div>
                    <span className="font-medium">{formatCurrency(i.total_price)}</span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="space-y-1.5 border-t border-neutral-200 pt-3 text-sm">
                <div className="flex justify-between"><span className="text-neutral-500">Subtotal</span><span>{formatCurrency(viewBill.subtotal)}</span></div>
                {Number(viewBill.discount) > 0 && (
                  <div className="flex justify-between"><span className="text-neutral-500">Discount</span><span>-{formatCurrency(viewBill.discount)}</span></div>
                )}
                <div className="flex justify-between border-t border-neutral-200 pt-1.5"><span className="font-semibold">Total</span><span className="text-lg font-semibold">{formatCurrency(viewBill.total_amount)}</span></div>
              </div>

              {viewBill.notes && (
                <p className="text-xs text-neutral-500">Notes: {viewBill.notes}</p>
              )}
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
