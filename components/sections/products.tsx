'use client';

import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { type Product, UNITS, CATEGORIES } from '@/lib/types';
import { formatCurrency, formatNumber } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

type FormState = {
  name: string;
  category: string;
  purchase_price: string;
  selling_price: string;
  current_stock: string;
  low_stock_threshold: string;
  unit: string;
  is_cigarette: boolean;
  packs_purchased: string;
  units_per_pack: string;
};

const EMPTY: FormState = {
  name: '',
  category: CATEGORIES[0],
  purchase_price: '',
  selling_price: '',
  current_stock: '',
  low_stock_threshold: '10',
  unit: UNITS[0],
  is_cigarette: false,
  packs_purchased: '',
  units_per_pack: '10',
};

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/products');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setProducts(data as Product[]);
    } catch {
      toast.error('Failed to load products');
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY);
    setDialogOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      category: p.category,
      purchase_price: String(p.purchase_price),
      selling_price: String(p.selling_price),
      current_stock: String(p.current_stock),
      low_stock_threshold: String(p.low_stock_threshold),
      unit: p.unit,
      is_cigarette: p.is_cigarette,
      packs_purchased: String(p.packs_purchased),
      units_per_pack: String(p.units_per_pack),
    });
    setDialogOpen(true);
  };

  // Auto-set is_cigarette when category changes to Cigarettes
  const onCategoryChange = (v: string) => {
    const isCig = v === 'Cigarettes';
    setForm((prev) => ({
      ...prev,
      category: v,
      is_cigarette: isCig,
      unit: isCig ? 'Piece' : prev.unit,
    }));
  };

  // For cigarettes: total units = packs * units_per_pack; current_stock = total - units_sold
  const cigPacks = Number(form.packs_purchased) || 0;
  const cigPerPack = Number(form.units_per_pack) || 0;
  const cigTotalUnits = cigPacks * cigPerPack;
  const cigUnitsSold = editing ? editing.units_sold : 0;
  const cigRemaining = Math.max(0, cigTotalUnits - cigUnitsSold);

  const save = async () => {
    if (!form.name.trim()) {
      toast.error('Product name is required');
      return;
    }

    let currentStock: number;
    let payload: Record<string, unknown>;

    if (form.is_cigarette) {
      // Cigarette: stock is auto-calculated from packs
      currentStock = cigRemaining;
      payload = {
        name: form.name.trim(),
        category: form.category,
        purchase_price: Number(form.purchase_price) || 0,
        selling_price: Number(form.selling_price) || 0,
        current_stock: currentStock,
        low_stock_threshold: Number(form.low_stock_threshold) || 0,
        unit: 'Piece',
        is_cigarette: true,
        packs_purchased: cigPacks,
        units_per_pack: cigPerPack,
      };
    } else {
      currentStock = Number(form.current_stock) || 0;
      payload = {
        name: form.name.trim(),
        category: form.category,
        purchase_price: Number(form.purchase_price) || 0,
        selling_price: Number(form.selling_price) || 0,
        current_stock: currentStock,
        low_stock_threshold: Number(form.low_stock_threshold) || 0,
        unit: form.unit,
        is_cigarette: false,
        packs_purchased: 0,
        units_per_pack: 10,
      };
    }

    setSaving(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing ? { ...payload, id: editing.id } : payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
    } catch (e) {
      setSaving(false);
      toast.error(editing ? `Failed to update: ${e instanceof Error ? e.message : 'Unknown'}` : `Failed to add: ${e instanceof Error ? e.message : 'Unknown'}`);
      return;
    }
    setSaving(false);
    toast.success(editing ? 'Product updated' : 'Product added');
    setDialogOpen(false);
    load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ _action: 'delete', id: deleteTarget.id }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
    } catch (e) {
      setDeleting(false);
      toast.error(`Failed to delete: ${e instanceof Error ? e.message : 'Unknown'}`);
      return;
    }
    setDeleting(false);
    toast.success('Product deleted');
    setDeleteTarget(null);
    load();
  };

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-neutral-500">Manage your cafe inventory.</p>
        </div>
        <Button onClick={openAdd} className="bg-neutral-900 text-white hover:bg-neutral-800">
          <Plus className="mr-1.5 h-4 w-4" /> Add Product
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
        <Input
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Card className="overflow-hidden border-neutral-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 text-right font-medium">Purchase</th>
                <th className="px-4 py-3 text-right font-medium">Selling</th>
                <th className="px-4 py-3 text-right font-medium">Stock</th>
                <th className="px-4 py-3 font-medium">Unit</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="px-4 py-3"><Skeleton className="h-6 w-full" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-neutral-400">
                    No products found. Click &ldquo;Add Product&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const low = p.current_stock <= p.low_stock_threshold;
                  return (
                    <tr key={p.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3 font-medium text-neutral-900">
                        {p.name}
                        {p.is_cigarette && (
                          <Badge variant="outline" className="ml-2 text-[10px] font-normal text-neutral-500">CIG</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">{p.category}</td>
                      <td className="px-4 py-3 text-right text-neutral-600">{formatCurrency(p.purchase_price)}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatCurrency(p.selling_price)}</td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant={low ? 'destructive' : 'secondary'} className="font-medium">
                          {formatNumber(p.current_stock)}
                        </Badge>
                        {p.is_cigarette && (
                          <p className="mt-0.5 text-[10px] text-neutral-400">
                            {formatNumber(p.packs_purchased)} packs &times; {formatNumber(p.units_per_pack)} | sold: {formatNumber(p.units_sold)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">{p.unit}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(p)} aria-label="Delete" className="text-red-600 hover:text-red-700">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Product' : 'Add Product'}</DialogTitle>
            <DialogDescription>
              {editing ? 'Update the product details below.' : 'Fill in the details for the new product.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">Product Name</Label>
              <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Cappuccino" />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={onCategoryChange}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pp">Purchase Price</Label>
                <Input id="pp" type="number" min="0" step="0.01" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: e.target.value })} placeholder="0.00" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp">Selling Price</Label>
                <Input id="sp" type="number" min="0" step="0.01" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} placeholder="0.00" />
              </div>
            </div>

            {/* Cigarette pack inventory */}
            {form.is_cigarette ? (
              <div className="space-y-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                <p className="text-xs font-semibold text-neutral-600">Cigarette Pack Inventory</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="packs" className="text-xs">Packs Purchased</Label>
                    <Input id="packs" type="number" min="0" step="1" value={form.packs_purchased} onChange={(e) => setForm({ ...form, packs_purchased: e.target.value })} placeholder="0" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="upp" className="text-xs">Units Per Pack</Label>
                    <Input id="upp" type="number" min="1" step="1" value={form.units_per_pack} onChange={(e) => setForm({ ...form, units_per_pack: e.target.value })} placeholder="10" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-md bg-white p-2">
                    <p className="text-neutral-400">Total Units</p>
                    <p className="font-semibold text-neutral-900">{formatNumber(cigTotalUnits)}</p>
                  </div>
                  <div className="rounded-md bg-white p-2">
                    <p className="text-neutral-400">Units Sold</p>
                    <p className="font-semibold text-neutral-900">{formatNumber(cigUnitsSold)}</p>
                  </div>
                  <div className="rounded-md bg-white p-2">
                    <p className="text-neutral-400">Remaining</p>
                    <p className="font-semibold text-emerald-600">{formatNumber(cigRemaining)}</p>
                  </div>
                </div>
                <p className="text-[11px] text-neutral-400">
                  Total Units = Packs &times; Units/Pack. Stock auto-calculated; billing sells individual pieces.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="stock">Current Stock</Label>
                  <Input id="stock" type="number" min="0" step="0.01" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: e.target.value })} placeholder="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="lst">Low Stock Threshold</Label>
                  <Input id="lst" type="number" min="0" step="0.01" value={form.low_stock_threshold} onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })} placeholder="10" />
                </div>
              </div>
            )}

            {/* Low stock threshold for cigarettes too */}
            {form.is_cigarette && (
              <div className="space-y-1.5">
                <Label htmlFor="lst-cig">Low Stock Threshold (in pieces)</Label>
                <Input id="lst-cig" type="number" min="0" step="1" value={form.low_stock_threshold} onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })} placeholder="10" />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-neutral-900 text-white hover:bg-neutral-800">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Product'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete product?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &ldquo;{deleteTarget?.name}&rdquo;. If this product has past sales, those bill item records will also be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleting}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
