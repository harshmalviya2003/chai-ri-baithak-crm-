import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const filter = searchParams.get('filter') || 'all';
    const limit = searchParams.get('limit');
    const select = searchParams.get('select');

    let whereClause = '';
    const params: unknown[] = [];

    if (filter !== 'all') {
      const now = new Date();
      if (filter === 'today') {
        const start = new Date(now); start.setHours(0, 0, 0, 0);
        whereClause = `WHERE created_at >= $${params.length + 1}`;
        params.push(start.toISOString());
      } else if (filter === 'yesterday') {
        const start = new Date(now); start.setHours(0, 0, 0, 0);
        start.setDate(start.getDate() - 1);
        const end = new Date(now); end.setHours(0, 0, 0, 0);
        whereClause = `WHERE created_at >= $${params.length + 1} AND created_at < $${params.length + 2}`;
        params.push(start.toISOString(), end.toISOString());
      } else if (filter === 'week') {
        const start = new Date(now); start.setDate(start.getDate() - 7);
        whereClause = `WHERE created_at >= $${params.length + 1}`;
        params.push(start.toISOString());
      } else if (filter === 'month') {
        const start = new Date(now); start.setMonth(start.getMonth() - 1);
        whereClause = `WHERE created_at >= $${params.length + 1}`;
        params.push(start.toISOString());
      }
    }

    let selectCols = '*';
    if (select === 'total_amount') {
      selectCols = 'total_amount, created_at';
    } else if (select === 'reports') {
      selectCols = 'id, bill_number, total_amount, subtotal, discount, created_at, customer_name, customer_phone, payment_method';
    }

    let limitClause = '';
    if (limit) limitClause = `LIMIT ${Number(limit)}`;

    const query = `SELECT ${selectCols} FROM bills ${whereClause} ORDER BY created_at DESC ${limitClause}`;
    const bills = await sql.query(query, params);
    return NextResponse.json(bills);
  } catch (err) {
    console.error('GET /api/bills error:', err);
    return NextResponse.json({ error: 'Failed to load bills' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const bill = await sql`
      INSERT INTO bills (customer_id, customer_name, customer_phone, subtotal, discount, total_amount, payment_method, notes)
      VALUES (${body.customer_id || null}, ${body.customer_name || null}, ${body.customer_phone || null}, ${Number(body.subtotal) || 0}, ${Number(body.discount) || 0}, ${Number(body.total_amount) || 0}, ${body.payment_method}, ${body.notes || null})
      RETURNING id, bill_number`;

    return NextResponse.json(bill[0]);
  } catch (err) {
    console.error('POST /api/bills error:', err);
    return NextResponse.json({ error: 'Failed to create bill' }, { status: 500 });
  }
}
