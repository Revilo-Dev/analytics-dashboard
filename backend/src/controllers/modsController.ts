import { Request, Response, NextFunction } from 'express';
import prisma from '../utils/prisma';

/**
 * Fetch all tracked mods including their most recent stats snapshot
 */
export const getMods = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const mods = await prisma.mod.findMany({
      include: {
        snapshots: {
          orderBy: {
            snapshotDate: 'desc',
          },
          take: 1, // Only get the latest snapshot
        },
      },
      orderBy: {
        name: 'asc',
      },
    });

    // Format the response so that the latest stats are flattened or accessible directly
    const formattedMods = mods.map(mod => ({
      id: mod.id,
      name: mod.name,
      description: mod.description,
      platform: mod.platform,
      platformModId: mod.platformModId,
      createdAt: mod.createdAt,
      updatedAt: mod.updatedAt,
      latestSnapshot: mod.snapshots[0] || null,
    }));

    res.status(200).json({
      status: 'success',
      data: formattedMods,
    });
  } catch (error) {
    next(error); // Forward database or server errors to the global error handler
  }
};

/**
 * Add a new Minecraft mod to track
 */
export const createMod = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, platform, platformModId, description } = req.body;

    const newMod = await prisma.mod.create({
      data: {
        name,
        platform,
        platformModId,
        description,
      },
    });

    res.status(201).json({
      status: 'success',
      data: newMod,
    });
  } catch (error: any) {
    // Check if it's a Prisma unique constraint violation (code P2002)
    if (error.code === 'P2002') {
      res.status(409).json({
        status: 'error',
        message: 'A mod with this platform and platform mod ID is already being tracked.',
      });
      return;
    }
    next(error);
  }
};

/**
 * Fetch a single mod by its ID, including its latest snapshot
 */
export const getModById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    const mod = await prisma.mod.findUnique({
      where: { id },
      include: {
        snapshots: {
          orderBy: {
            snapshotDate: 'desc',
          },
          take: 1,
        },
      },
    });

    if (!mod) {
      res.status(404).json({
        status: 'error',
        message: 'Mod not found.',
      });
      return;
    }

    res.status(200).json({
      status: 'success',
      data: {
        ...mod,
        latestSnapshot: mod.snapshots[0] || null,
        snapshots: undefined, // Hide the list from this detail query
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetch historical stats snapshots for a single mod (ordered chronologically)
 */
export const getModStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;

    // Check if the mod exists first
    const modExists = await prisma.mod.findUnique({ where: { id } });
    if (!modExists) {
      res.status(404).json({
        status: 'error',
        message: 'Mod not found.',
      });
      return;
    }

    const snapshots = await prisma.statSnapshot.findMany({
      where: { modId: id },
      orderBy: {
        snapshotDate: 'asc', // Ascending order to plot left-to-right chronologically
      },
    });

    res.status(200).json({
      status: 'success',
      data: snapshots,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Trigger sync of all mods from external platform APIs
 */
export const syncAllMods = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { syncAllModsStats } = await import('../services/platformService');
    const results = await syncAllModsStats();
    res.status(200).json({
      status: 'success',
      data: results,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Trigger sync of a single mod from external platform APIs
 */
export const syncSingleMod = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { id } = req.params;
    
    // Check if the mod exists first
    const modExists = await prisma.mod.findUnique({ where: { id } });
    if (!modExists) {
      res.status(404).json({
        status: 'error',
        message: 'Mod not found.',
      });
      return;
    }

    const { syncModStats } = await import('../services/platformService');
    const snapshot = await syncModStats(id);
    res.status(200).json({
      status: 'success',
      data: snapshot,
    });
  } catch (error) {
    next(error);
  }
};
