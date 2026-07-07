import { Router } from 'express';
import { 
  getMods, 
  createMod, 
  getModById, 
  getModStats, 
  syncAllMods, 
  syncSingleMod 
} from '../controllers/modsController';
import { validateCreateMod } from '../middlewares/validation';

const router = Router();

// GET /api/mods - Fetch all tracked mods with latest stats
router.get('/', getMods);

// POST /api/mods - Create a new tracked mod (with validation middleware)
router.post('/', validateCreateMod, createMod);

// POST /api/mods/sync - Trigger sync of all mods from external platforms
router.post('/sync', syncAllMods);

// POST /api/mods/:id/sync - Trigger sync of a single mod from external platforms
router.post('/:id/sync', syncSingleMod);

// GET /api/mods/:id - Fetch details of a single mod
router.get('/:id', getModById);

// GET /api/mods/:id/stats - Fetch historical stats for charts
router.get('/:id/stats', getModStats);

export default router;
