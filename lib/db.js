import { Pool } from 'pg';

function createPool() {
  // لو في رابط قاعدة مستضافة على النت (Neon/Supabase) هيستخدمه
  if (process.env.DATABASE_URL) {
    return new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 3000,
    });
  }
  // غير كده بيستخدم القاعدة اللي على جهازك
  return new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'metime_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    max: 5,
    connectionTimeoutMillis: 3000,
  });
}

const globalForPg = globalThis;
const pool = globalForPg.__metimePool || createPool();
if (process.env.NODE_ENV !== 'production') globalForPg.__metimePool = pool;

export default pool;