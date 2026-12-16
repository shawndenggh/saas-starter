import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import dotenv from 'dotenv';

dotenv.config();

type Schema = typeof schema;
type PostgresClient = ReturnType<typeof postgres>;

let clientInstance: PostgresClient | null = null;
let dbInstance: PostgresJsDatabase<Schema> | null = null;

export function isDatabaseConfigured() {
  return Boolean(process.env.POSTGRES_URL);
}

function requireConnectionString() {
  const connectionString = process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error(
      'POSTGRES_URL environment variable is not set. Connect a Postgres database to use authentication, billing and dashboard features.'
    );
  }
  return connectionString;
}

// The connection is created on first use instead of at module load, so pages
// that don't touch the database can still render when no database is connected.
function getClient(): PostgresClient {
  if (!clientInstance) {
    clientInstance = postgres(requireConnectionString(), { max: 10 });
  }
  return clientInstance;
}

function getDb(): PostgresJsDatabase<Schema> {
  if (!dbInstance) {
    dbInstance = drizzle(getClient(), { schema });
  }
  return dbInstance;
}

export const client: PostgresClient = new Proxy({} as PostgresClient, {
  get(_target, property) {
    const instance = getClient();
    const value = Reflect.get(instance as object, property);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export const db: PostgresJsDatabase<Schema> = new Proxy(
  {} as PostgresJsDatabase<Schema>,
  {
    get(_target, property) {
      const instance = getDb();
      const value = Reflect.get(instance as object, property);
      return typeof value === 'function' ? value.bind(instance) : value;
    },
  }
);
