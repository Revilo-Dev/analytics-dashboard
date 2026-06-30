import { PrismaClient } from '@prisma/client';

// Share a single PrismaClient instance across the entire application
const prisma = new PrismaClient();

export default prisma;
