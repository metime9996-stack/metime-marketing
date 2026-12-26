import pool from '../../../lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  // الاختبار ده للتطوير بس، على النت بيرجّع 404
  if (process.env.NODE_ENV === 'production') {
    return new Response('Not found', { status: 404 });
  }
  try {
    const info = await pool.query('SELECT current_database() AS db, now() AS time');
    const services = await pool.query('SELECT service_id, title FROM services ORDER BY service_id');
    return Response.json({
      ok: true,
      database: info.rows[0].db,
      time: info.rows[0].time,
      services: services.rows,
    });
  } catch (e) {
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}