import { Router } from 'express';
import {
  createDocument,
  deleteDocument,
  getDocument,
  getShares,
  importDocument,
  listDocuments,
  removeShare,
  renameDocument,
  restoreDocument,
  shareDocument,
  updateDocument,
  updateSharePermission,
} from '../controllers/documentController';
import { authenticate } from '../middleware/auth';
import { uploadDocumentMiddleware } from '../middleware/upload';
import { validateObjectId } from '../middleware/validateObjectId';

const router = Router();

router.use(authenticate);

router.get('/', listDocuments);
router.post('/', createDocument);
router.post('/import', uploadDocumentMiddleware.single('file'), importDocument);

router.get('/:id', validateObjectId('id'), getDocument);
router.patch('/:id', validateObjectId('id'), updateDocument);
router.patch('/:id/rename', validateObjectId('id'), renameDocument);
router.delete('/:id', validateObjectId('id'), deleteDocument);
router.post('/:id/restore', validateObjectId('id'), restoreDocument);

router.post('/:id/share', validateObjectId('id'), shareDocument);
router.get('/:id/shares', validateObjectId('id'), getShares);
router.patch('/:id/share/:userId', validateObjectId('id', 'userId'), updateSharePermission);
router.delete('/:id/share/:userId', validateObjectId('id', 'userId'), removeShare);

export default router;
