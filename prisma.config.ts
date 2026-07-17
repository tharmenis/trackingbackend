import { defineConfig, env } from "prisma/config";
import "dotenv/config";

function buildDatabaseUrl(): string {
  const host = process.env.MYSQL_HOST || "localhost";
  const port = process.env.MYSQL_PORT?.split(" ")[0] || "3306";
  const user = process.env.MYSQL_USER || "root";
  const password = process.env.MYSQL_PASSWORD || "";
  const database = process.env.MYSQL_DATABASE || "trackingbackend";
  const credentials = password ? `${encodeURIComponent(user)}:${encodeURIComponent(password)}` : encodeURIComponent(user);

  return `mysql://${credentials}@${host}:${port}/${database}`;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: buildDatabaseUrl(),
  },
});