import { Router } from 'express';
import {
  aiAskDocument,
  aiChangeTone,
  aiContinue,
  aiFixGrammar,
  aiGenerateTitle,
  aiImprove,
  aiSummarize,
  aiWrite,
} from '../controllers/aiController';
import { authenticate } from '../middleware/auth';
import { aiRateLimiter } from '../middleware/rateLimiter';

const router = Router();

router.use(authenticate);
router.use(aiRateLimiter);

router.post('/write', aiWrite);
router.post('/improve', aiImprove);
router.post('/summarize', aiSummarize);
router.post('/continue', aiContinue);
router.post('/change-tone', aiChangeTone);
router.post('/fix-grammar', aiFixGrammar);
router.post('/generate-title', aiGenerateTitle);
router.post('/ask-document', aiAskDocument);

export default router;
