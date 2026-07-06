import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET() {
  try {
    const products = await sql`SELECT * FROM products ORDER BY name ASC`;
    return NextResponse.json(products);
  } catch (err) {
    console.error('GET /api/products error:', err);
    return NextResponse.json({ error: 'Failed to load products' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body._action === 'delete') {
      await sql`DELETE FROM products WHERE id = ${body.id}`;
      return NextResponse.json({ success: true });
    }

    const name = body.name;
    const category = body.category;
    const purchase_price = Number(body.purchase_price) || 0;
    const selling_price = Number(body.selling_price) || 0;
    const current_stock = Number(body.current_stock) || 0;
    const low_stock_threshold = Number(body.low_stock_threshold) || 0;
    const unit = body.unit;
    const is_cigarette = body.is_cigarette ?? false;
    const packs_purchased = Number(body.packs_purchased) || 0;
    const units_per_pack = Number(body.units_per_pack) || 0;

    if (body.id) {
      const updated = await sql`
        UPDATE products SET
          name = ${name},
          category = ${category},
          purchase_price = ${purchase_price},
          selling_price = ${selling_price},
          current_stock = ${current_stock},
          low_stock_threshold = ${low_stock_threshold},
          unit = ${unit},
          is_cigarette = ${is_cigarette},
          packs_purchased = ${packs_purchased},
          units_per_pack = ${units_per_pack},
          updated_at = now()
        WHERE id = ${body.id}
        RETURNING *`;
      return NextResponse.json(updated[0]);
    }

    const created = await sql`
      INSERT INTO products (name, category, purchase_price, selling_price, current_stock, low_stock_threshold, unit, is_cigarette, packs_purchased, units_per_pack, units_sold)
      VALUES (${name}, ${category}, ${purchase_price}, ${selling_price}, ${current_stock}, ${low_stock_threshold}, ${unit}, ${is_cigarette}, ${packs_purchased}, ${units_per_pack}, 0)
      RETURNING *`;
    return NextResponse.json(created[0]);
  } catch (err) {
    console.error('POST /api/products error:', err);
    return NextResponse.json({ error: 'Failed to save product' }, { status: 500 });
  }
}
