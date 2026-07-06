'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Search, Plus, Minus, Trash2, ShoppingCart, User, Phone, X, History } from 'lucide-react';
import { type Product, type Customer, type Bill, type BillItem, PAYMENT_METHODS, CATEGORIES } from '@/lib/types';
import { formatCurrency, formatNumber, formatDateTime } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

type CartItem = {
  product: Product;
  quantity: number;
  unitPrice: number;
};

export default function DailySales({ onSaved }: { onSaved: () => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [productSearch, setProductSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [cart, setCart] = useState<CartItem[]>([]);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [discount, setDiscount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0]);
  const [notes, setNotes] = useState('');

  const [customerHistory, setCustomerHistory] = useState<{ bills: Bill[]; items: BillItem[] } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [searchingPhone, setSearchingPhone] = useState(false);
  const phoneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Debounced phone lookup
  const lookupPhone = useCallback(async (phone: string) => {
    if (phone.trim().length < 4) {
      setCustomerId(null);
      setCustomerHistory(null);
      return;
    }
    setSearchingPhone(true);
    try {
      const res = await fetch(`/api/customers?phone=${encodeURIComponent(phone.trim())}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data) {
        const c = data.customer as Customer;
        setCustomerId(c.id);
        if (!customerName && c.name) setCustomerName(c.name);
        const bills = (data.bills as Bill[]) ?? [];
        const billIds = bills.map((b) => b.id);
        let items: BillItem[] = [];
        if (billIds.length > 0) {
          const itemsRes = await fetch(`/api/bill-items?bill_ids=${billIds.join(',')}`);
          if (itemsRes.ok) items = await itemsRes.json();
        }
        setCustomerHistory({ bills, items });
      } else {
        setCustomerId(null);
        setCustomerHistory(null);
      }
    } catch {
      setCustomerId(null);
      setCustomerHistory(null);
    }
    setSearchingPhone(false);
  }, [customerName]);

  const onPhoneChange = (val: string) => {
    setCustomerPhone(val);
    if (phoneTimer.current) clearTimeout(phoneTimer.current);
    phoneTimer.current = setTimeout(() => lookupPhone(val), 500);
  };

  // Filter products for display
  const filteredProducts = products.filter((p) => {
    const matchesSearch = !productSearch ||
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(productSearch.toLowerCase());
    const matchesCat = activeCategory === 'All' || p.category === activeCategory;
    return matchesSearch && matchesCat;
  });

  // Group by category
  const grouped = CATEGORIES
    .map((cat) => ({ cat, items: filteredProducts.filter((p) => p.category === cat) }))
    .filter((g) => g.items.length > 0);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { product, quantity: 1, unitPrice: product.selling_price }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.product.id === productId ? { ...c, quantity: Math.max(0, c.quantity + delta) } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const setQty = (productId: string, val: string) => {
    const q = Math.max(0, Number(val) || 0);
    setCart((prev) => prev.filter((c) => c.quantity > 0).map((c) => (c.product.id === productId ? { ...c, quantity: q } : c)));
  };

  const setUnitPrice = (productId: string, val: string) => {
    const p = Math.max(0, Number(val) || 0);
    setCart((prev) => prev.map((c) => (c.product.id === productId ? { ...c, unitPrice: p } : c)));
  };

  const removeItem = (productId: string) => {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  };

  const subtotal = cart.reduce((sum, c) => sum + c.quantity * c.unitPrice, 0);
  const discountVal = Math.max(0, Number(discount) || 0);
  const finalTotal = Math.max(0, subtotal - discountVal);

  const reset = () => {
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerId(null);
    setCustomerHistory(null);
    setDiscount('');
    setPaymentMethod(PAYMENT_METHODS[0]);
    setNotes('');
    setProductSearch('');
  };

  const saveBill = async () => {
    if (cart.length === 0) {
      toast.error('Add at least one product to the bill');
      return;
    }
    for (const c of cart) {
      if (c.quantity > c.product.current_stock) {
        toast.error(`Insufficient stock for ${c.product.name}. Available: ${formatNumber(c.product.current_stock)} ${c.product.unit}`);
        return;
      }
    }

    setSaving(true);

    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          cart: cart.map((c) => ({
            product_id: c.product.id,
            product_name: c.product.name,
            category: c.product.category,
            quantity: c.quantity,
            unit_price: c.unitPrice,
            total_price: c.quantity * c.unitPrice,
            purchase_price: c.product.purchase_price,
            current_stock: c.product.current_stock,
            is_cigarette: c.product.is_cigarette,
            units_sold: c.product.units_sold,
            units_per_pack: c.product.units_per_pack,
          })),
          subtotal,
          discount: discountVal,
          total_amount: finalTotal,
          payment_method: paymentMethod,
          notes,
        }),
      });
      if (!res.ok) throw new Error();
      const bill = await res.json();
      setSaving(false);
      toast.success(`Bill ${bill.bill_number} saved`);
      reset();
      onSaved();
    } catch {
      setSaving(false);
      toast.error('Failed to save bill');
    }
  };

  const customerStats = customerHistory
    ? {
        visits: customerHistory.bills.length,
        totalSpent: customerHistory.bills.reduce((s, b) => s + Number(b.total_amount), 0),
        lastVisit: customerHistory.bills[0]?.created_at ?? null,
      }
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">POS Billing</h1>
        <p className="mt-1 text-sm text-neutral-500">Click products to add to the bill. Stock updates automatically.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Left: product grid + cart */}
        <div className="space-y-4 lg:col-span-3">
          {/* Search bar */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <Input
              placeholder="Search product..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Category filter chips */}
          {!productSearch && (
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setActiveCategory('All')}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${activeCategory === 'All' ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}
              >
                All
              </button>
              {CATEGORIES.map((c) => {
                const has = products.some((p) => p.category === c);
                if (!has) return null;
                return (
                  <button
                    key={c}
                    onClick={() => setActiveCategory(c)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${activeCategory === c ? 'bg-neutral-900 text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'}`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          )}

          {/* Product cards grouped by category */}
          {loading ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
            </div>
          ) : filteredProducts.length === 0 ? (
            <p className="py-10 text-center text-sm text-neutral-400">No products found.</p>
          ) : (
            <div className="space-y-4">
              {grouped.map((g) => (
                <div key={g.cat}>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">{g.cat}</h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                    {g.items.map((p) => {
                      const low = p.current_stock <= p.low_stock_threshold;
                      const out = p.current_stock <= 0;
                      return (
                        <button
                          key={p.id}
                          onClick={() => addToCart(p)}
                          disabled={out}
                          className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-all active:scale-95 ${out ? 'cursor-not-allowed border-neutral-200 bg-neutral-50 opacity-50' : 'border-neutral-200 bg-white hover:border-neutral-900 hover:shadow-sm'}`}
                        >
                          <span className="line-clamp-1 text-sm font-medium text-neutral-900">{p.name}</span>
                          <span className="mt-0.5 text-sm font-semibold text-neutral-900">{formatCurrency(p.selling_price)}</span>
                          <span className={`mt-0.5 text-[10px] ${low ? 'text-red-500' : 'text-neutral-400'}`}>
                            {formatNumber(p.current_stock)} {p.unit}{p.is_cigarette ? ' left' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Cart */}
          <Card className="border-neutral-200 shadow-sm">
            <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShoppingCart className="h-4 w-4" /> Current Bill
                <Badge variant="secondary" className="font-medium">{cart.length} item{cart.length !== 1 ? 's' : ''}</Badge>
              </div>
              {cart.length > 0 && (
                <Button variant="ghost" size="sm" onClick={reset} className="text-neutral-500">
                  <X className="mr-1 h-3.5 w-3.5" /> Clear
                </Button>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-neutral-400">
                Click products above to add them to the bill.
              </p>
            ) : (
              <div className="divide-y divide-neutral-100">
                <div className="hidden grid-cols-12 gap-2 px-4 py-2 text-xs font-medium uppercase tracking-wide text-neutral-400 md:grid">
                  <div className="col-span-4">Product</div>
                  <div className="col-span-2 text-right">Unit Price</div>
                  <div className="col-span-3 text-center">Quantity</div>
                  <div className="col-span-2 text-right">Total</div>
                  <div className="col-span-1"></div>
                </div>
                {cart.map((c) => (
                  <div key={c.product.id} className="grid grid-cols-12 items-center gap-2 px-4 py-3">
                    <div className="col-span-12 md:col-span-4">
                      <p className="text-sm font-medium">{c.product.name}</p>
                      <p className="text-xs text-neutral-400">{c.product.category} &middot; {formatNumber(c.product.current_stock)} {c.product.unit} in stock</p>
                    </div>
                    <div className="col-span-5 md:col-span-2 md:text-right">
                      <span className="text-xs text-neutral-400 md:hidden">Price: </span>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={c.unitPrice}
                        onChange={(e) => setUnitPrice(c.product.id, e.target.value)}
                        className="h-8 w-full md:ml-auto md:w-24"
                      />
                    </div>
                    <div className="col-span-4 flex items-center justify-center gap-1 md:col-span-3">
                      <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => updateQty(c.product.id, -1)}>
                        <Minus className="h-3.5 w-3.5" />
                      </Button>
                      <Input
                        type="number"
                        min="0"
                        value={c.quantity}
                        onChange={(e) => setQty(c.product.id, e.target.value)}
                        className="h-8 w-14 text-center"
                      />
                      <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => updateQty(c.product.id, 1)}>
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="col-span-2 text-right text-sm font-semibold md:col-span-2">
                      {formatCurrency(c.quantity * c.unitPrice)}
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700" onClick={() => removeItem(c.product.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: customer + summary + save */}
        <div className="space-y-4 lg:col-span-2">
          {/* Customer */}
          <Card className="border-neutral-200 p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold">Customer (Optional)</h3>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="cname" className="text-xs">Name</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <Input id="cname" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Walk-in" className="pl-9" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cphone" className="text-xs">Phone</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <Input
                    id="cphone"
                    value={customerPhone}
                    onChange={(e) => onPhoneChange(e.target.value)}
                    placeholder="Phone number"
                    className="pl-9"
                  />
                </div>
                {searchingPhone && <p className="text-xs text-neutral-400">Looking up customer...</p>}
              </div>

              {customerStats && (
                <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-blue-700">Returning Customer</span>
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-blue-700" onClick={() => setHistoryOpen(true)}>
                      <History className="mr-1 h-3 w-3" /> History
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <p className="text-lg font-semibold text-blue-900">{customerStats.visits}</p>
                      <p className="text-[10px] text-blue-600">Visits</p>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-blue-900">{formatCurrency(customerStats.totalSpent)}</p>
                      <p className="text-[10px] text-blue-600">Total Spent</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-blue-900">{customerStats.lastVisit ? formatDateTime(customerStats.lastVisit).split(',')[0] : '—'}</p>
                      <p className="text-[10px] text-blue-600">Last Visit</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {/* Summary */}
          <Card className="border-neutral-200 p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold">Bill Summary</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-500">Subtotal</span>
                <span className="font-medium">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Discount</span>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  placeholder="0"
                  className="h-8 w-24 text-right"
                />
              </div>
              <div className="border-t border-neutral-200 pt-2">
                <div className="flex justify-between">
                  <span className="font-semibold">Final Total</span>
                  <span className="text-xl font-semibold">{formatCurrency(finalTotal)}</span>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Payment Method</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bnotes" className="text-xs">Notes (Optional)</Label>
                <Textarea id="bnotes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Any notes..." />
              </div>
              <Button
                onClick={saveBill}
                disabled={saving || cart.length === 0}
                className="w-full bg-neutral-900 text-white hover:bg-neutral-800"
              >
                {saving ? 'Saving...' : 'Save Bill'}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Customer history dialog */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Customer History</DialogTitle>
            <DialogDescription>
              {customerName || customerPhone || 'Customer'} — {customerStats?.visits ?? 0} total visits
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-96 space-y-3 overflow-auto">
            {customerHistory && customerHistory.bills.length > 0 ? (
              customerHistory.bills.map((b) => {
                const billItems = customerHistory.items.filter((i) => i.bill_id === b.id);
                return (
                  <div key={b.id} className="rounded-lg border border-neutral-200 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{b.bill_number}</span>
                      <span className="text-sm font-semibold">{formatCurrency(b.total_amount)}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-400">{formatDateTime(b.created_at)} &middot; {b.payment_method}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {billItems.map((i) => (
                        <Badge key={i.id} variant="secondary" className="text-xs font-normal">
                          {i.product_name} x{i.quantity}
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="py-6 text-center text-sm text-neutral-400">No previous orders.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
