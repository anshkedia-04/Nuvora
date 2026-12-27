import { Router } from 'express';
import { searchUsers, updateProfile } from '../controllers/userController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);
router.get('/search', searchUsers);
router.patch('/me', updateProfile);

export default router;
