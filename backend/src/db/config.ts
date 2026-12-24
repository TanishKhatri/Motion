import 'dotenv/config'

export function databaseUrl() {
  const uri = process.env.DATABASE_URL
  if (!uri) throw new Error('Set DATABASE_URL in backend/.env to your Aiven service URI')
  const url = new URL(uri)
  url.searchParams.set('sslmode', 'verify-full')
  url.searchParams.set('sslrootcert', './ca.pem')
  return url.toString()
}
