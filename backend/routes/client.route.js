import express from 'express';
import { getAllClients, getClientsById } from '../controllers/client.controller.js';

const router = express.Router();

router.get("/", getAllClients);
router.get("/:id", getClientsById);

export default router;
