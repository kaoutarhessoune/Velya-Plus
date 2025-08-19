import express from 'express';
import OpenRouterService from '../services/openRouter.service.js';
import {
    getConnectionStatus,
    initConnection,
    checkSession,
    logout,
    sendMessage,
    getQRCode,
    sendOfferToAllClients,
    sendMessageToClient,
    testPrioritySystem,
    checkMessagePriority // Add this new controller import
} from '../controllers/whatsapp.controller.js';



const router = express.Router();

// Existing routes
router.get('/status', getConnectionStatus);
router.post('/init', initConnection);
router.post('/logout', logout);
router.get('/check-session', checkSession);
router.post("/send", sendMessage);
router.get("/qr", getQRCode);
router.post('/send-offer', sendOfferToAllClients);
router.post('/send-message', sendMessageToClient);
router.get('/test-priority', testPrioritySystem);

// New route for priority checking
router.post('/check-priority', checkMessagePriority);
router.get('/test-openrouter', async (req, res) => {
  try {
    const testPrompt = "Hello, how are you?";
    const response = await OpenRouterService.generateResponse(testPrompt, "212600000000@c.us");
    res.json({ 
      success: true, 
      response,
      openRouterKey: process.env.OPENROUTER_API_KEY ? 'configured' : 'missing' 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});
export default router;