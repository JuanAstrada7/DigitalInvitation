import { Router } from 'express';
import { getInvitationImage } from '../controllers/invitationImageController.js';

const router = Router();

router.get('/:id', getInvitationImage);

export default router;
