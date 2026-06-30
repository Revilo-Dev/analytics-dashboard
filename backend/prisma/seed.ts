import { PrismaClient, Platform } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing existing database records...');
  // Delete snapshots first because they reference Mods (foreign key constraint)
  await prisma.statSnapshot.deleteMany({});
  await prisma.mod.deleteMany({});

  console.log('Seeding Minecraft Mods...');

  // Create three target mods
  const sodium = await prisma.mod.create({
    data: {
      name: 'Sodium',
      description: 'A modern rendering optimization engine for Minecraft.',
      platform: Platform.MODRINTH,
      platformModId: 'AANobbMI', // Modrinth ID
    },
  });

  const iris = await prisma.mod.create({
    data: {
      name: 'Iris Shaders',
      description: 'A modern shaders mod for Minecraft compatible with Sodium.',
      platform: Platform.MODRINTH,
      platformModId: 'ylQd81jB', // Modrinth ID
    },
  });

  const jei = await prisma.mod.create({
    data: {
      name: 'Just Enough Items (JEI)',
      description: 'An item and recipe viewing utility for Minecraft.',
      platform: Platform.CURSEFORGE,
      platformModId: '238222', // CurseForge numeric ID
    },
  });

  console.log('Seeding Stat Snapshots for the last 7 days...');

  // Configuration for generating realistic historical data
  const modsToSeed = [
    {
      modId: sodium.id,
      baseDownloads: 25000000,
      dailyDownloadGrowth: 35000,
      baseFollowers: 120000,
      dailyFollowerGrowth: 200,
    },
    {
      modId: iris.id,
      baseDownloads: 18000000,
      dailyDownloadGrowth: 22000,
      baseFollowers: 95000,
      dailyFollowerGrowth: 150,
    },
    {
      modId: jei.id,
      baseDownloads: 210000000,
      dailyDownloadGrowth: 120000,
      baseFollowers: 450000,
      dailyFollowerGrowth: 800,
    },
  ];

  const today = new Date();

  // Create 7 daily historical records for each mod
  for (const item of modsToSeed) {
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      date.setHours(0, 0, 0, 0); // Keep timestamps at the beginning of the day

      const daysAgo = i;
      // Subtract growth backwards so today represents the baseDownloads amount
      const downloads = item.baseDownloads - (daysAgo * item.dailyDownloadGrowth);
      const followers = item.baseFollowers - (daysAgo * item.dailyFollowerGrowth);

      await prisma.statSnapshot.create({
        data: {
          modId: item.modId,
          downloads,
          followers,
          snapshotDate: date,
        },
      });
    }
  }

  console.log('Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    // Disconnect the Prisma client when done to release DB connection pool resources
    await prisma.$disconnect();
  });
