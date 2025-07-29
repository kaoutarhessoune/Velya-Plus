import express from 'express';
import { getPublicClients } from '../controllers/publicClient.controller.js';

const router = express.Router();

router.get('/', getPublicClients); // Route non protégée

export default router;
