import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

type CartItem = {
  product_id: string;
  product_name: string;
  category: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  purchase_price: number;
  current_stock: number;
  is_cigarette: boolean;
  units_sold: number;
  units_per_pack: number;
};

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const customerName = body.customer_name?.trim() || null;
    const customerPhone = body.customer_phone?.trim() || null;
    const cart: CartItem[] = body.cart;
    const subtotal = Number(body.subtotal) || 0;
    const discount = Number(body.discount) || 0;
    const totalAmount = Number(body.total_amount) || 0;
    const paymentMethod = body.payment_method;
    const notes = body.notes?.trim() || null;

    let customerId: string | null = null;

    if (customerPhone) {
      const existing = await sql`SELECT id, name FROM customers WHERE phone = ${customerPhone}`;
      if (existing.length > 0) {
        customerId = existing[0].id;
        if (customerName && existing[0].name !== customerName) {
          await sql`UPDATE customers SET name = ${customerName} WHERE id = ${customerId}`;
        }
      } else {
        const newCust = await sql`INSERT INTO customers (name, phone) VALUES (${customerName}, ${customerPhone}) RETURNING id`;
        customerId = newCust[0].id;
      }
    }

    const bill = await sql`
      INSERT INTO bills (customer_id, customer_name, customer_phone, subtotal, discount, total_amount, payment_method, notes)
      VALUES (${customerId}, ${customerName}, ${customerPhone}, ${subtotal}, ${discount}, ${totalAmount}, ${paymentMethod}, ${notes})
      RETURNING id, bill_number`;

    const billId = bill[0].id;

    for (const item of cart) {
      await sql`
        INSERT INTO bill_items (bill_id, product_id, product_name, category, quantity, unit_price, total_price, purchase_price)
        VALUES (${billId}, ${item.product_id}, ${item.product_name}, ${item.category}, ${item.quantity}, ${item.unit_price}, ${item.total_price}, ${item.purchase_price})`;

      if (item.is_cigarette) {
        const newUnitsSold = item.units_sold + item.quantity;
        const newStock = Math.max(0, item.current_stock - item.quantity);
        await sql`UPDATE products SET current_stock = ${newStock}, units_sold = ${newUnitsSold} WHERE id = ${item.product_id}`;
      } else {
        const newStock = Math.max(0, item.current_stock - item.quantity);
        await sql`UPDATE products SET current_stock = ${newStock} WHERE id = ${item.product_id}`;
      }
    }

    return NextResponse.json(bill[0]);
  } catch (err) {
    console.error('POST /api/billing error:', err);
    return NextResponse.json({ error: 'Failed to save bill' }, { status: 500 });
  }
}
