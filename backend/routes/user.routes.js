import express from 'express';
import { getUsers } from '../controllers/user.controller.js';

const router = express.Router();

router.get('/', getUsers); // récupère tous les utilisateurs

export default router;
