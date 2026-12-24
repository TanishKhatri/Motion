import { databaseUrl } from './config.js'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: databaseUrl(), connectionTimeoutMillis: 5000 })
pool.on('error', error => console.error('Postgres pool error', error))
export const db = drizzle({ client: pool })
