// services/openrouter.service.js
import { client, initializeClient, logoutClient, connectionState } from "../config/whatsappConfig.js";
import Offer from "../models/offer.model.js";
import Product from "../models/product.model.js";
import Commande from "../models/Commande.model.js";

// Initialiser la connexion WhatsApp
export const initWhatsapp = async () => {
  try {
    await initializeClient();
    return { success: true, status: connectionState.status };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// Obtenir le statut de connexion
export const getStatus = () => {
  return { status: connectionState.status, qrCode: connectionState.qrCode, userInfo: connectionState.userInfo };
};

// Obtenir le QR Code pour la connexion
export const getQRCode = () => {
  return { qrCode: connectionState.qrCode };
};

// Déconnecter le client
export const logoutWhatsapp = async () => {
  try {
    const result = await logoutClient();
    return { success: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// Envoyer un message à un numéro spécifique
export const sendMessageTo = async (to, message) => {
  try {
    if (!client.info) throw new Error("Client not connected");
    const msg = await client.sendMessage(to, message);
    return { success: true, message: msg };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// Envoyer un message à plusieurs clients
export const sendMessageToAll = async (numbers, message) => {
  const results = [];
  for (let number of numbers) {
    const result = await sendMessageTo(number, message);
    results.push({ number, ...result });
  }
  return results;
};// services/openrouter.service.js
import fetch from "node-fetch";

const OPENROUTER_API_KEY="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";
export const generateResponse = async (message, from, msgMeta) => {
  try {
    const lowerMsg = message.toLowerCase();
if (lowerMsg.includes("commande") || lowerMsg.includes("suivi")) {
  // Extraire un numéro de commande (ex: 1234)
  const match = message.match(/\d{4,}/);
  if (match) {
    const leadID = Number(match[0]);
    const commande = await Commande.findOne({ leadID });

    if (commande) {
      let statusMsg = `📦 Suivi de votre commande #${commande.leadID}\n`;
      statusMsg += `- Statut : ${commande.status}\n`;
      if (commande.shippedAt) statusMsg += `🚚 Expédiée le : ${commande.shippedAt.toLocaleDateString()}\n`;
      if (commande.deliveredAt) statusMsg += `✅ Livrée le : ${commande.deliveredAt.toLocaleDateString()}\n`;
      if (commande.returnedAt) statusMsg += `↩️ Retournée le : ${commande.returnedAt.toLocaleDateString()}\n`;
      return statusMsg;
    } else {
      return `❌ Désolé, aucune commande trouvée avec l’ID ${leadID}.`;
    }
  } else {
    return "ℹ️ Merci de préciser le numéro de votre commande (ex: 'commande 1234').";
  }
}
    // 🎁 OFFRES
    if (lowerMsg.includes("offre") || lowerMsg.includes("promo")) {
      const offers = await Offer.find({}).sort({ createdAt: -1 }).limit(5);
      if (offers.length === 0) return "Aucune offre disponible actuellement.";

      return offers.map(o =>
        `🎁 ${o.text}\n🌐 ${o.storeUrl || "Pas de lien"}\n🖼️ ${o.image || "Pas d'image"}`
      ).join("\n\n");
    }

    // 📦 PRODUITS
    if (lowerMsg.includes("produit") || lowerMsg.includes("catalogue")) {
      const products = await Product.find({ isActive: true }).limit(10);
      if (products.length === 0) return "Aucun produit disponible.";

      return products.map(p =>
        `📦 ${p.name} (${p.SKU})\n💰 ${p.price} MAD\n${p.description}\n🖼️ ${p.imageProduct || "Pas d'image"}`
      ).join("\n\n");
    }

    // 🛒 COMMANDES (exemple simple : "commander XYZ")
    if (lowerMsg.includes("commander")) {
      const words = lowerMsg.split(" ");
      const sku = words[words.length - 1].toUpperCase(); // dernier mot comme SKU
      const product = await Product.findOne({ SKU: sku });

      if (!product) return `❌ Produit avec SKU ${sku} introuvable.`;

      const leadID = Date.now(); // ID unique
      const commande = await Commande.create({
        leadID,
        status: "pending",
        statusMsg: false
      });

      return `✅ Commande créée (#${leadID})\nProduit: ${product.name}\nPrix: ${product.price} MAD`;
    }

    // 🧠 Sinon → réponse OpenRouter
    const payload = {
  model: "openai/gpt-4o-mini",
  messages: [
    {
      role: "system",
      content: `Tu es un agent de service client professionnel.
      - Réponds toujours de manière polie, claire et utile.
      - IMPORTANT : détecte automatiquement la langue ou le dialecte du client (français, arabe classique, darija, khaliji, anglais, etc.) et réponds dans cette même langue. 
      - Si le client mélange plusieurs langues, continue dans la langue dominante de son message.`
    },
    {
      role: "user",
      content: message
    }
  ]
};


    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} - ${response.statusText}`);
    }

    const data = await response.json();
    console.log("OpenRouter API response:", JSON.stringify(data, null, 2));

    if (data?.choices?.length > 0) {
      return data.choices[0].message.content;
    } else {
      return "⚠️ L'API n'a pas renvoyé de contenu.";
    }
  } catch (error) {
    console.error("OpenRouter generateResponse error:", error.message);
    return "⚠️ Une erreur est survenue, veuillez réessayer plus tard.";
  }
};


const openRouterService = {
  initWhatsapp,
  getStatus,
  getQRCode,
  logoutWhatsapp,
  sendMessageTo,
  sendMessageToAll,
  generateResponse
};

export default openRouterService;
