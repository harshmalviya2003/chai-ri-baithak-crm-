import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const startISO = start.toISOString();

    const [todayBills, products, recentBills, todayItems, allTimeItems] = await Promise.all([
      sql`SELECT total_amount FROM bills WHERE created_at >= ${startISO}`,
      sql`SELECT * FROM products`,
      sql`SELECT * FROM bills ORDER BY created_at DESC LIMIT 5`,
      sql`SELECT product_name, quantity, total_price, purchase_price FROM bill_items WHERE created_at >= ${startISO}`,
      sql`SELECT product_name, quantity, total_price FROM bill_items`,
    ]);

    return NextResponse.json({ todayBills, products, recentBills, todayItems, allTimeItems });
  } catch (err) {
    console.error('GET /api/dashboard error:', err);
    return NextResponse.json({ error: 'Failed to load dashboard' }, { status: 500 });
  }
}
