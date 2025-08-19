import pkg from "whatsapp-web.js";
const { Client, LocalAuth } = pkg;
import qrcode from "qrcode";
import OpenRouterService from '../services/openRouter.service.js';
import { franc } from 'franc';
import { calculatePriorityScore } from '../utils/priorityScorer.js';
import { handleUrgentMessage } from '../controllers/whatsapp.controller.js';
import fs from 'fs';
import path from 'path';

// État global de la connexion
let connectionState = {
  qrCode: "",
  status: "disconnected", // 'disconnected' | 'connecting' | 'connected' | 'failed'
  lastError: null,
  clientState: null,
  userInfo: null
};
// Add to config.js
export const BUSINESS_RULES = {
  OPERATING_HOURS: '9AM-6PM',
  SUPPORT_NUMBER: '+212607862488',
  MAX_PRODUCTS: 5,
  PAYMENT_OPTIONS: ['Cash', 'Card', 'Bank Transfer']
};

const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: "./sessions",
    clientId: "client-1" // Add explicit client ID
  }),
  puppeteer: {
    headless: "new", // Use new headless mode
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
      '--single-process',
      '--disable-gpu'
    ],
    executablePath: process.env.CHROME_PATH || undefined
  },
   session: null,
  takeoverOnConflict: false, // Add this
  takeoverTimeoutMs: 0, // Add this
  webVersionCache: {
    type: 'remote',
    remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
    strict: false // Add this
  }
});
// Gestion du QR Code
client.on("qr", (qr) => {
  connectionState.status = "connecting";
  qrcode.toDataURL(qr, (err, url) => {
    if (err) {
      console.error("QR Code error:", err);
      connectionState.lastError = "QR Code generation failed";
      return;
    }
    connectionState.qrCode = url;
    console.log("QR Code generated");
  });
});

// Connexion réussie
client.on("ready", () => {
  console.log("✅ Client is ready!");
  connectionState.status = "connected";
  connectionState.qrCode = "";
  connectionState.lastError = null;
  connectionState.userInfo = {
    wid: client.info.wid,
    pushname: client.info.pushname,
    platform: client.info.platform
  };
});

// Déconnexion
client.on("disconnected", (reason) => {
  console.log("Client disconnected:", reason);
  connectionState.status = "disconnected";
  connectionState.lastError = reason;
  // Auto-reconnect after 3 seconds
  setTimeout(initializeClient, 3000);
});

// Initialisation
const initializeClient = () => {
  try {
    console.log("🔄 Initializing WhatsApp client...");
    client.initialize().catch(err => {
      console.error("Initialization error:", err);
      connectionState.status = "failed";
      connectionState.lastError = err.message;
      
      // Destroy client before retrying
      client.destroy().then(() => {
        setTimeout(initializeClient, 10000); // Wait 10 seconds before retry
      });
    });
  } catch (error) {
    console.error("Critical initialization failure:", error);
    connectionState.status = "failed";
    connectionState.lastError = error.message;
    
    // Full restart after 30 seconds
    setTimeout(() => {
      process.exit(1);
    }, 30000);
  }
};

// Fonction de déconnexion
const logoutClient = async () => {
  try {
    await client.logout();
    await client.destroy();
    connectionState.status = "disconnected";
    connectionState.qrCode = "";
    return true;
  } catch (error) {
    console.error("Logout error:", error);
    connectionState.lastError = error.message;
    return false;
  }
};

// Méthode pour obtenir l'état actuel
client.getState = () => {
  if (connectionState.status === "connected") return "CONNECTED";
  if (connectionState.status === "connecting") return "CONNECTING";
  return "DISCONNECTED";
};

// Gestion des messages
client.on('message', async (msg) => {
  if (msg.fromMe || msg.isStatus) return;

  try {
    // 1. Validate message
    if (!msg.body || typeof msg.body !== 'string') {
      console.warn('Invalid message format');
      return;
    }

    // 2. Process priority
    const priorityResult = calculatePriorityScore(msg.body);
    console.log('Priority analysis:', priorityResult);

    // 3. Handle urgent messages
    if (priorityResult.priorityLevel === 'high') {
      await handleUrgentMessage(msg);
      return;
    }

    // 4. Generate AI response for normal messages
    const response = await OpenRouterService.generateResponse(msg.body, msg.from);
    if (response) {
      await msg.reply(response);
    }

  } catch (error) {
    console.error('Message processing failed:', {
      error: error.message,
      message: msg.body
    });
    
    // Simple fallback response
    await msg.reply("We're improving our service. Please try again later.");
  }
});

function getClientStatus() {
  return client?.info ? 'connected' : 'disconnected';
}

const getQRCodeData = () => {
  return connectionState.qrCode;
};
// clear previous session if it exits 
const sessionPath = path.join(process.cwd(), 'sessions');
if (fs.existsSync(sessionPath)) {
  console.log("♻️ Clearing previous session data...");
  fs.rmSync(sessionPath, { recursive: true, force: true });
}
// Handle process cleanup
process.on('SIGINT', async () => {
  console.log('Shutting down gracefully...');
  try {
    await client.destroy();
    process.exit(0);
  } catch (e) {
    process.exit(1);
  }
});

// Prevent memory leaks
process.setMaxListeners(20);
// Auto-initialize when imported (but not in test environment)
if (process.env.NODE_ENV !== 'test') {
  initializeClient();
}
// Export des fonctions
export {
  client,
  connectionState,
  initializeClient,
  logoutClient,
  getClientStatus,
  getQRCodeData 
};