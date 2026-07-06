import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const phone = searchParams.get('phone');

    if (phone) {
      const customers = await sql`SELECT * FROM customers WHERE phone = ${phone.trim()}`;

      if (customers.length === 0) {
        return NextResponse.json(null);
      }

      const customer = customers[0];
      const bills = await sql`SELECT * FROM bills WHERE customer_id = ${customer.id} ORDER BY created_at DESC`;

      return NextResponse.json({ customer, bills });
    }

    const customers = await sql`SELECT * FROM customers`;
    return NextResponse.json(customers);
  } catch (err) {
    console.error('GET /api/customers error:', err);
    return NextResponse.json({ error: 'Failed to load customers' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (body._action === 'update_name') {
      await sql`UPDATE customers SET name = ${body.name} WHERE id = ${body.id}`;
      return NextResponse.json({ success: true });
    }

    const existing = await sql`SELECT id FROM customers WHERE phone = ${body.phone.trim()}`;

    if (existing.length > 0) {
      return NextResponse.json(existing[0]);
    }

    const created = await sql`
      INSERT INTO customers (name, phone) VALUES (${body.name}, ${body.phone.trim()})
      RETURNING id`;

    return NextResponse.json(created[0]);
  } catch (err) {
    console.error('POST /api/customers error:', err);
    return NextResponse.json({ error: 'Failed to save customer' }, { status: 500 });
  }
}
