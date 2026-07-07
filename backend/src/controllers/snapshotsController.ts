import { Request, Response, NextFunction } from 'express';
import prisma from '../utils/prisma';

/**
 * Manually add a statistics snapshot for a specific mod
 */
export const createManualSnapshot = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { modId, downloads, followers, date } = req.body;

    // 1. Verify the mod exists in the database
    const mod = await prisma.mod.findUnique({
      where: { id: modId },
    });

    if (!mod) {
      res.status(404).json({
        status: 'error',
        message: `Mod with ID ${modId} does not exist.`,
      });
      return;
    }

    // 2. Create the snapshot. Use custom date if provided, otherwise default to now
    const snapshotDate = date ? new Date(date) : new Date();

    const snapshot = await prisma.statSnapshot.create({
      data: {
        modId,
        downloads,
        followers,
        snapshotDate,
      },
    });

    res.status(201).json({
      status: 'success',
      data: snapshot,
    });
  } catch (error) {
    next(error);
  }
};
