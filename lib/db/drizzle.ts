import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

type Database = ReturnType<typeof drizzle<typeof schema>>;

let database: Database | undefined;

function getDatabase(): Database {
  if (database) {
    return database;
  }

  const connectionString = process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error(
      'Database access requires POSTGRES_URL. Configure a PostgreSQL connection to use authentication and data features.'
    );
  }

  database = drizzle(postgres(connectionString), { schema });
  return database;
}

export const db = new Proxy({} as Database, {
  get(_target, property) {
    const instance = getDatabase();
    const value = Reflect.get(instance, property, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  }
});
