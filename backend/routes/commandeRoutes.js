import express from 'express';
import { getAllCommandes } from '../controllers/commandeController.js';

const router = express.Router();

router.get('/', getAllCommandes);

export default router; 
