import prisma from '../utils/prisma';
import { Platform } from '@prisma/client';

export interface FetchedStats {
  downloads: number;
  followers: number;
}

/**
 * Fetch stats from the Modrinth API
 * GET https://api.modrinth.com/v2/project/:slug_or_id
 */
export async function fetchModrinthStats(platformModId: string): Promise<FetchedStats> {
  const url = `https://api.modrinth.com/v2/project/${platformModId}`;
  
  const response = await fetch(url, {
    headers: {
      // Modrinth guidelines require a descriptive User-Agent header
      'User-Agent': 'MinecraftModAnalytics/1.0.0 (contact@example.com)',
    },
  });

  if (!response.ok) {
    throw new Error(`Modrinth API error: ${response.status} ${response.statusText}`);
  }

  const data: any = await response.json();
  
  return {
    downloads: Number(data.downloads) || 0,
    followers: Number(data.followers) || 0,
  };
}

/**
 * Fetch stats from the CurseForge API
 * GET https://api.curseforge.com/v1/mods/:modId
 */
export async function fetchCurseForgeStats(platformModId: string): Promise<FetchedStats> {
  const apiKey = process.env.CURSEFORGE_API_KEY;
  if (!apiKey) {
    throw new Error('CurseForge API key is not configured in environment variables.');
  }

  const url = `https://api.curseforge.com/v1/mods/${platformModId}`;
  
  const response = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      'x-api-key': apiKey,
    },
  });

  if (!response.ok) {
    throw new Error(`CurseForge API error: ${response.status} ${response.statusText}`);
  }

  const payload: any = await response.json();
  const data = payload.data;

  if (!data) {
    throw new Error('CurseForge API returned empty data payload.');
  }

  // CurseForge returns download count on the stats object, or directly on data depending on query
  const downloads = data.downloadCount || (data.stats ? data.stats.downloadCount : 0);
  // CurseForge does not expose user followers directly, default to thumbsUpCount or 0
  const followers = data.thumbsUpCount || 0;

  return {
    downloads: Number(downloads) || 0,
    followers: Number(followers) || 0,
  };
}

/**
 * Sync stats for a specific mod by ID, saving a new snapshot to the database
 */
export async function syncModStats(modId: string) {
  const mod = await prisma.mod.findUnique({
    where: { id: modId },
  });

  if (!mod) {
    throw new Error(`Mod with ID ${modId} not found in database.`);
  }

  let stats: FetchedStats;

  if (mod.platform === Platform.MODRINTH) {
    stats = await fetchModrinthStats(mod.platformModId);
  } else if (mod.platform === Platform.CURSEFORGE) {
    stats = await fetchCurseForgeStats(mod.platformModId);
  } else {
    throw new Error(`Unsupported platform: ${mod.platform}`);
  }

  // Insert a new snapshot record in database
  const snapshot = await prisma.statSnapshot.create({
    data: {
      modId: mod.id,
      downloads: stats.downloads,
      followers: stats.followers,
      snapshotDate: new Date(),
    },
  });

  return snapshot;
}

/**
 * Sync stats for all tracked mods in parallel or sequence
 */
export async function syncAllModsStats() {
  const mods = await prisma.mod.findMany();
  const results = [];

  for (const mod of mods) {
    try {
      console.log(`[Sync] Syncing stats for ${mod.name} (${mod.platform})...`);
      const snapshot = await syncModStats(mod.id);
      results.push({ modId: mod.id, success: true, snapshot });
    } catch (error: any) {
      console.error(`[Sync] Failed to sync stats for ${mod.name}:`, error.message);
      results.push({ modId: mod.id, success: false, error: error.message });
    }
  }

  return results;
}
