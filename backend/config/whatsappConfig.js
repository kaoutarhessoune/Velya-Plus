import pkg from "whatsapp-web.js";
const { Client, LocalAuth } = pkg;
import qrcode from "qrcode";
import OpenRouterService from '../services/openrouter.service.js';
import { franc } from 'franc';



// État global de la connexion
let connectionState = {
  qrCode: "",
  status: "disconnected", // 'disconnected' | 'connecting' | 'connected' | 'failed'
  lastError: null,
  clientState: null,
  userInfo: null
};

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: "./sessions" }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  },
  webVersionCache: {
    type: 'remote',
    remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html'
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
});

// Initialisation
const initializeClient = () => {
  try {
    client.initialize();
  } catch (error) {
    console.error("Initialization error:", error);
    connectionState.status = "failed";
    connectionState.lastError = error.message;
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
    const response = await OpenRouterService.generateResponse(msg.body, msg.from, msg);
    await msg.reply(response);

  } catch (error) {
    console.error('Erreur de traitement:', {
      message: msg.body,
      error: error.message,
      stack: error.stack
    });

    // Réponse d'erreur plus informative
    let errorResponse = '⚠️ ';
    const detectedLang = franc(msg.body, { minLength: 1 });

    if (detectedLang === 'ara') {
      errorResponse += 'عذرًا، حدث خطأ في معالجة طلبك. يرجى المحاولة مرة أخرى لاحقًا.';
    } else {
      errorResponse += 'Désolé, une erreur est survenue. Veuillez réessayer plus tard.';
    }

    await msg.reply(errorResponse);
  }
});

function getClientStatus() {
  return client?.info ? 'connected' : 'disconnected';
}


// Export des fonctions
export {
  client,
  connectionState,
  initializeClient,
  logoutClient,
  getClientStatus
};