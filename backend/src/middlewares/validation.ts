import { Request, Response, NextFunction } from 'express';
import { Platform } from '@prisma/client';

/**
 * Middleware validator for adding a new mod
 */
export const validateCreateMod = (req: Request, res: Response, next: NextFunction): void => {
  const { name, platform, platformModId } = req.body;

  // Validate Name
  if (!name || typeof name !== 'string' || name.trim() === '') {
    res.status(400).json({ 
      status: 'error', 
      message: 'Name is required and must be a non-empty string.' 
    });
    return;
  }

  // Validate Platform enum
  if (!platform || !Object.values(Platform).includes(platform as Platform)) {
    res.status(400).json({ 
      status: 'error', 
      message: `Platform is required and must be one of: ${Object.values(Platform).join(', ')}` 
    });
    return;
  }

  // Validate Platform Mod ID (e.g. project slug or ID)
  if (!platformModId || typeof platformModId !== 'string' || platformModId.trim() === '') {
    res.status(400).json({ 
      status: 'error', 
      message: 'platformModId is required and must be a non-empty string.' 
    });
    return;
  }

  // Sanitize data by trimming extra spaces
  req.body.name = name.trim();
  req.body.platformModId = platformModId.trim();

  next(); // Data is valid, proceed to the route controller!
};

/**
 * Middleware validator for creating a manual stat snapshot
 */
export const validateCreateSnapshot = (req: Request, res: Response, next: NextFunction): void => {
  const { modId, downloads, followers } = req.body;

  // Validate Mod UUID reference
  if (!modId || typeof modId !== 'string' || modId.trim() === '') {
    res.status(400).json({ 
      status: 'error', 
      message: 'modId is required and must be a valid ID string.' 
    });
    return;
  }

  // Validate Downloads (must be integer, positive)
  if (downloads === undefined || typeof downloads !== 'number' || !Number.isInteger(downloads) || downloads < 0) {
    res.status(400).json({ 
      status: 'error', 
      message: 'downloads is required and must be a non-negative integer.' 
    });
    return;
  }

  // Validate Followers (must be integer, positive)
  if (followers === undefined || typeof followers !== 'number' || !Number.isInteger(followers) || followers < 0) {
    res.status(400).json({ 
      status: 'error', 
      message: 'followers is required and must be a non-negative integer.' 
    });
    return;
  }

  next(); // Data is valid, proceed to the route controller!
};
