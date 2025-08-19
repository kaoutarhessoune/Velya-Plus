// routes/urgentMessages.route.js
import express from 'express';
import {
  getUrgentMessages,
  updateUrgentMessageStatus
} from '../controllers/whatsapp.controller.js';

const router = express.Router();

router.get('/', getUrgentMessages);
router.put('/:id', updateUrgentMessageStatus);

export default router;