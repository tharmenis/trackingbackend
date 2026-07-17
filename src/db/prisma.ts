import "dotenv/config";
import { PrismaClient } from "../generated/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const adapter = new PrismaMariaDb({
	host: process.env.MYSQL_HOST || "localhost",
	port: Number(process.env.MYSQL_PORT?.split(" ")[0]) || 3306,
	user: process.env.MYSQL_USER || "root",
	password: process.env.MYSQL_PASSWORD || undefined,
	database: process.env.MYSQL_DATABASE || undefined,
});

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
	globalForPrisma.prisma ||
	new PrismaClient({
		adapter,
	});

if (process.env.NODE_ENV !== "production") {
	globalForPrisma.prisma = prisma;
}

export default prisma;