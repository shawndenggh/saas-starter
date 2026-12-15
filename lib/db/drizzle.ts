import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import dotenv from 'dotenv';

dotenv.config();

type PostgresClient = ReturnType<typeof postgres>;
type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

let clientInstance: PostgresClient | undefined;
let dbInstance: DrizzleDb | undefined;

function createClient(): PostgresClient {
  const connectionString = process.env.POSTGRES_URL;

  if (!connectionString) {
    throw new Error('POSTGRES_URL environment variable is not set');
  }

  return postgres(connectionString);
}

/**
 * Lazily create the Postgres connection so that pages that do not touch the
 * database can still render when POSTGRES_URL is not configured.
 */
export function getClient(): PostgresClient {
  if (!clientInstance) {
    clientInstance = createClient();
  }

  return clientInstance;
}

export function getDb(): DrizzleDb {
  if (!dbInstance) {
    dbInstance = drizzle(getClient(), { schema });
  }

  return dbInstance;
}

function lazilyResolve<T extends object>(resolve: () => T): T {
  return new Proxy({} as T, {
    get(_target, property) {
      const instance = resolve();
      const value = Reflect.get(instance, property, instance);

      return typeof value === 'function' ? value.bind(instance) : value;
    },
    set(_target, property, value) {
      const instance = resolve();
      return Reflect.set(instance, property, value, instance);
    },
    has(_target, property) {
      return property in resolve();
    }
  });
}

// Kept for backwards compatibility: `client` and `db` connect on first use.
export const client = lazilyResolve(getClient);
export const db = lazilyResolve(getDb);