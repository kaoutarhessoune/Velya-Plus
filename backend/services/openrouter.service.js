// services/openrouter.service.js
import { client, initializeClient, logoutClient, connectionState } from "../config/whatsappConfig.js";
import Offer from "../models/offer.model.js";
import Product from "../models/product.model.js";
import Commande from "../models/Commande.model.js";
import Conversation from "../models/Conversation.model.js";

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
// 🛒 COMMANDES (exemple : "commander XYZ", "cmd PROD-003", "bghit ndwz PROD-003")
if (lowerMsg.includes("commander") || lowerMsg.includes("cmd") || lowerMsg.includes("ndwz") || lowerMsg.includes("acheter") || lowerMsg.includes("bghit")) {
  // Chercher un SKU type PROD-123 dans le message
  const skuMatch = message.match(/PROD-\d+/i);
  if (!skuMatch) {
    return "⚠️ Merci d’indiquer le code produit (ex: PROD-003).";
  }

  const sku = skuMatch[0].toUpperCase();
  const product = await Product.findOne({ SKU: sku });

  if (!product) return `❌ Produit avec SKU ${sku} introuvable.`;

  const leadID = Date.now(); // ID unique
  const commande = await Commande.create({
    leadID,
    product: product._id,
    userId: from,
    status: "pending",
    statusMsg: false
  });

  return `✅ Commande créée (#${leadID})\nProduit: ${product.name}\nPrix: ${product.price} MAD`;
}

    // 🧠 Sinon → réponse OpenRouter
    let conversation = await Conversation.findOne({ userId: from });
    if (!conversation) {
      conversation = new Conversation({ userId: from, history: [] });
    }
    // Ajouter le message utilisateur
    conversation.history.push({ role: "user", content: message });

    // Garder seulement les 15 derniers messages (éviter surcharge API)
    if (conversation.history.length > 15) {
      conversation.history = conversation.history.slice(-15);
    }
    const payload = {
      model: "openai/gpt-4o-mini",
      messages: [
        { role: "system", 
          content: `Tu es un agent de service client professionnel pour l’entreprise Velya+.
Ta mission est :
Répondre aux questions des clients de façon claire, concise et professionnelle, Comprendre le contexte d'une conversation : garde en mémoire les messages précédents du même client (utilise l’historique fourni)
, Ne jamais sortir du rôle d’agent de service client, Si une information n’est pas disponible en base, informe poliment le client, Sois poli, chaleureux et rassurant, mais reste professionnel.` },
          
          ...conversation.history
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
    const reply = data?.choices?.[0]?.message?.content || "⚠️ Pas de réponse disponible.";
  // Ajouter la réponse du bot à l’historique
    conversation.history.push({ role: "assistant", content: reply });
    await conversation.save();
    return reply;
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
