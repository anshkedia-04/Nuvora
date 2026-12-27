import { Router } from 'express';
import {
  getNotificationPreferences,
  getVapidPublicKey,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribePush,
  unsubscribePush,
  updateNotificationPreferences,
} from '../controllers/notificationController';
import { authenticate } from '../middleware/auth';
import { validateObjectId } from '../middleware/validateObjectId';

const router = Router();

router.use(authenticate);

router.get('/vapid-public-key', getVapidPublicKey);
router.post('/subscribe', subscribePush);
router.delete('/unsubscribe', unsubscribePush);

router.get('/', listNotifications);
router.post('/read-all', markAllNotificationsRead);
router.patch('/:id/read', validateObjectId('id'), markNotificationRead);

router.get('/preferences', getNotificationPreferences);
router.patch('/preferences', updateNotificationPreferences);

export default router;
