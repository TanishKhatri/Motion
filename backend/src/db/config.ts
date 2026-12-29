import 'dotenv/config'

export function databaseUrl() {
  const uri = process.env.DATABASE_URL
  if (!uri) throw new Error('DATABASE_URL is required')
  const url = new URL(uri)
  url.searchParams.set('sslmode', 'verify-full')
  url.searchParams.set('sslrootcert', process.env.DB_CA_PATH ?? './ca.pem')
  return url.toString()
}
