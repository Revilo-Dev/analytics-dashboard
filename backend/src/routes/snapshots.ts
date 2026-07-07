import { Router } from 'express';
import { createManualSnapshot } from '../controllers/snapshotsController';
import { validateCreateSnapshot } from '../middlewares/validation';

const router = Router();

// POST /api/snapshots/manual - Create a new stat snapshot manually
router.post('/manual', validateCreateSnapshot, createManualSnapshot);

export default router;
