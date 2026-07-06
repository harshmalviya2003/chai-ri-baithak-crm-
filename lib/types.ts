export const UNITS = ['Piece', 'Cup', 'Plate', 'Bottle', 'Glass', 'Pouch', 'Box', 'Pack', 'Kg', 'Gram', 'Litre', 'Ml'] as const;
export const CATEGORIES = ['Tea', 'Coffee', 'Maggie', 'Sandwich', 'Burger', 'Pizza', 'Fries', 'Shakes', 'Juice', 'Soft Drinks', 'Cigarettes', 'Other Items'] as const;
export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card'] as const;

export type Product = {
  id: string;
  name: string;
  category: string;
  purchase_price: number;
  selling_price: number;
  current_stock: number;
  low_stock_threshold: number;
  unit: string;
  is_cigarette: boolean;
  packs_purchased: number;
  units_per_pack: number;
  units_sold: number;
  created_at: string;
  updated_at: string;
};

export type Customer = {
  id: string;
  name: string | null;
  phone: string | null;
  created_at: string;
};

export type Bill = {
  id: string;
  bill_number: string;
  customer_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  subtotal: number;
  discount: number;
  total_amount: number;
  payment_method: 'Cash' | 'UPI' | 'Card';
  notes: string | null;
  created_at: string;
};

export type BillItem = {
  id: string;
  bill_id: string;
  product_id: string;
  product_name: string;
  category: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  purchase_price: number;
  created_at: string;
};

export type BillWithItems = Bill & { bill_items: BillItem[] };

export type Sale = {
  id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  selling_price: number;
  total_amount: number;
  payment_method: 'Cash' | 'UPI' | 'Card';
  customer_name: string | null;
  notes: string | null;
  created_at: string;
};
