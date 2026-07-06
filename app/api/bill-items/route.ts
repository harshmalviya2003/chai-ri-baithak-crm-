import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const billId = searchParams.get('bill_id');
    const billIds = searchParams.get('bill_ids');
    const select = searchParams.get('select');
    const gte = searchParams.get('gte');

    let whereParts: string[] = [];
    const params: unknown[] = [];

    if (billId) {
      whereParts.push(`bill_id = $${params.length + 1}`);
      params.push(billId);
    } else if (billIds) {
      const ids = billIds.split(',');
      const placeholders = ids.map((_, i) => `$${params.length + 1 + i}`).join(',');
      whereParts.push(`bill_id IN (${placeholders})`);
      params.push(...ids);
    }

    if (gte) {
      whereParts.push(`created_at >= $${params.length + 1}`);
      params.push(new Date(gte).toISOString());
    }

    const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(' AND ')}` : '';

    let selectCols = '*';
    if (select === 'names') {
      selectCols = 'bill_id, product_name';
    } else if (select === 'reports') {
      selectCols = 'product_name, category, quantity, unit_price, total_price, purchase_price, bill_id';
    } else if (select === 'dashboard') {
      selectCols = 'product_name, quantity, total_price, purchase_price';
    } else if (select === 'best') {
      selectCols = 'product_name, quantity, total_price';
    }

    let orderClause = '';
    if (billId) orderClause = 'ORDER BY created_at ASC';

    const query = `SELECT ${selectCols} FROM bill_items ${whereClause} ${orderClause}`;
    const items = await sql.query(query, params);
    return NextResponse.json(items);
  } catch (err) {
    console.error('GET /api/bill-items error:', err);
    return NextResponse.json({ error: 'Failed to load bill items' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    for (const item of body.items) {
      await sql`
        INSERT INTO bill_items (bill_id, product_id, product_name, category, quantity, unit_price, total_price, purchase_price)
        VALUES (${item.bill_id}, ${item.product_id}, ${item.product_name}, ${item.category}, ${Number(item.quantity)}, ${Number(item.unit_price)}, ${Number(item.total_price)}, ${Number(item.purchase_price) || 0})`;
    }

    return NextResponse.json({ count: body.items.length });
  } catch (err) {
    console.error('POST /api/bill-items error:', err);
    return NextResponse.json({ error: 'Failed to save bill items' }, { status: 500 });
  }
}
