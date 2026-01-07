import pkg from "whatsapp-web.js";
const { Client, LocalAuth } = pkg;
import qrcode from "qrcode";
import OpenRouterService from '../services/openrouter.service.js';
import { franc } from 'franc';
  
let connectionState = {
  qrCode: "",
  status: "disconnected", 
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
    remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2407.3.html'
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
// Connexion statut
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
client.on("disconnected", (reason) => {
  console.log("Client disconnected:", reason);
  connectionState.status = "disconnected";
  connectionState.lastError = reason;
}); 
let isInitialized = false;

const initializeClient = async () => {
  if (isInitialized) {
    console.log("ℹ️ WhatsApp déjà initialisé");
    return client;
  }

  try {
    await client.initialize();
    isInitialized = true;
    return client;
  } catch (error) {
    console.error("Initialization error:", error);
    connectionState.status = "failed";
    connectionState.lastError = error.message;
    throw error;
  }
};

/*const initializeClient = () => {
  try {
    client.initialize();
  } catch (error) {
    console.error("Initialization error:", error);
    connectionState.status = "failed";
    connectionState.lastError = error.message;
  }
}; */
/*const logoutClient = async () => {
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
}; */
const logoutClient = async () => {
  console.warn("⚠️ Logout WhatsApp désactivé (Windows safe)");
  return true;
};

client.getState = () => {
  if (connectionState.status === "connected") return "CONNECTED";
  if (connectionState.status === "connecting") return "CONNECTING";
  return "DISCONNECTED";
}; 
function sanitizeWhatsappText(text) {
  if (typeof text !== "string") return "";

  return text
    .replace(/\u0000/g, "")          // caractères invisibles
    .replace(/\u2028|\u2029/g, "\n") // séparateurs JS
    .trim()
    .slice(0, 4000);                 // limite WhatsApp
}


client.on('message', async (msg) => {
  if (msg.fromMe || msg.isStatus) return;
  try {
    const rawResponse = await OpenRouterService.generateResponse(
  msg.body,
  msg.from,
  msg
);

const safeResponse = sanitizeWhatsappText(rawResponse);

if (!safeResponse) {
  console.warn("Réponse OpenRouter vide ou invalide");
  return;
}

await msg.reply(safeResponse);

  } catch (error) {
    console.error('Erreur de traitement:', {
      message: msg.body,
      error: error.message,
      stack: error.stack
    }); 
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
export {
  client,
  connectionState,
  initializeClient,
  logoutClient,
  getClientStatus
};