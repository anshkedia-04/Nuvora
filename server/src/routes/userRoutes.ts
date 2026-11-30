import { Router } from 'express';
import { searchUsers } from '../controllers/userController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);
router.get('/search', searchUsers);

export default router;
