import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import config from "../config";

const adapter = new PrismaPg({
  connectionString: config.database_url,
});

export const prisma = new PrismaClient({ adapter });

export const connectDB = async (): Promise<void> => {
  await prisma.$connect();
  console.log("Database Connected");
};

export const disconnectDB = async (): Promise<void> => {
  await prisma.$disconnect();
};
