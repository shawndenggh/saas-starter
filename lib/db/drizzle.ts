import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';
import dotenv from 'dotenv';

dotenv.config();

type PostgresClient = ReturnType<typeof postgres>;
type Database = ReturnType<typeof drizzle<typeof schema>>;

let clientInstance: PostgresClient | null = null;
let dbInstance: Database | null = null;

// Lazily created so that modules importing the database don't fail at build or
// render time when POSTGRES_URL is not configured yet. Only actual queries
// require a connection string.
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.POSTGRES_URL);
}

export function getClient(): PostgresClient {
  const connectionString = process.env.POSTGRES_URL;

  if (!connectionString) {
    throw new Error('POSTGRES_URL environment variable is not set');
  }

  if (!clientInstance) {
    clientInstance = postgres(connectionString);
  }

  return clientInstance;
}

export function getDb(): Database {
  if (!dbInstance) {
    dbInstance = drizzle(getClient(), { schema });
  }

  return dbInstance;
}

function lazyProxy<T extends object>(resolve: () => T): T {
  return new Proxy({} as T, {
    get(_target, property) {
      const instance = resolve() as Record<PropertyKey, unknown>;
      const value = instance[property];
      return typeof value === 'function' ? value.bind(instance) : value;
    },
    set(_target, property, value) {
      (resolve() as Record<PropertyKey, unknown>)[property] = value;
      return true;
    },
    has(_target, property) {
      return property in (resolve() as object);
    },
    getPrototypeOf() {
      return Object.getPrototypeOf(resolve() as object);
    }
  });
}

export const client = lazyProxy(getClient);
export const db = lazyProxy(getDb);