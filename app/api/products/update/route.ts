import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body._action === 'update_stock') {
      if (body.units_sold !== undefined) {
        await sql`UPDATE products SET current_stock = ${Number(body.current_stock)}, units_sold = ${Number(body.units_sold)} WHERE id = ${body.id}`;
      } else {
        await sql`UPDATE products SET current_stock = ${Number(body.current_stock)} WHERE id = ${body.id}`;
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/products/update error:', err);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}
