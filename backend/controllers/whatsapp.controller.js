// controllers/whatsapp.controller.js
import * as openRouterService from "../services/openrouter.service.js";

// Vérifier le statut de connexion
export const getConnectionStatus = (req, res) => {
  const status = openRouterService.getStatus();
  res.json(status);
};

// Initialiser la connexion WhatsApp
export const initConnection = async (req, res) => {
  const result = await openRouterService.initWhatsapp();
  res.json(result);
};

// Obtenir le QR Code pour la connexion
export const getQRCode = (req, res) => {
  const qr = openRouterService.getQRCode();
  res.json(qr);
};

// Déconnecter le client WhatsApp
export const logout = async (req, res) => {
  const result = await openRouterService.logoutWhatsapp();
  res.json(result);
};

// Envoyer un message à un numéro spécifique
export const sendMessageToClient = async (req, res) => {
  const { number, message } = req.body;
  if (!number || !message) {
    return res.status(400).json({ success: false, error: "Number and message required" });
  }
  const result = await openRouterService.sendMessageTo(number, message);
  res.json(result);
};

// Envoyer un message à plusieurs clients
export const sendOfferToAllClients = async (req, res) => {
  const { numbers, message } = req.body;
  if (!numbers || !Array.isArray(numbers) || !message) {
    return res.status(400).json({ success: false, error: "Numbers array and message required" });
  }
  const results = await openRouterService.sendMessageToAll(numbers, message);
  res.json(results);
};

// Vérifier si le client est connecté
export const checkSession = (req, res) => {
  const status = openRouterService.getStatus();
  res.json({ connected: status.status === "connected" });
};
