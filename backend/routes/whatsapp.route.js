// routes/whatsappRoutes.js
import express from 'express';
import {
    getConnectionStatus,
    initConnection, 
    checkSession,
    logout, 
    sendMessageToClient, 
    getQRCode, 
    sendOfferToAllClients
} from '../controllers/whatsapp.controller.js';

const router = express.Router();

// Vérifier l'état de connexion
router.get('/status', getConnectionStatus);

// Initialiser la connexion WhatsApp
router.post('/init', initConnection);

// Déconnecter le client
//router.post('/logout', logout);

// Vérifier si le client est connecté
router.get('/check-session', checkSession);

// Envoyer un message à un numéro spécifique
router.post('/send-message', sendMessageToClient);

// Envoyer un message à plusieurs clients
router.post('/send-offer', sendOfferToAllClients);

// Obtenir le QR Code pour la connexion
router.get('/qr', getQRCode);

export default router;