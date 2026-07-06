import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const [bills, billItems, products] = await Promise.all([
      sql`SELECT id, bill_number, total_amount, subtotal, discount, created_at, customer_name, customer_phone, payment_method FROM bills ORDER BY created_at DESC`,
      sql`SELECT product_name, category, quantity, unit_price, total_price, purchase_price, bill_id FROM bill_items`,
      sql`SELECT * FROM products ORDER BY name ASC`,
    ]);

    return NextResponse.json({ bills, billItems, products });
  } catch (err) {
    console.error('GET /api/reports error:', err);
    return NextResponse.json({ error: 'Failed to load report data' }, { status: 500 });
  }
}
