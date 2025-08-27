// services/openrouter.service.js
import { client, initializeClient, logoutClient, connectionState } from "../config/whatsappConfig.js";
import Offer from "../models/offer.model.js";
import Product from "../models/product.model.js";
import Commande from "../models/Commande.model.js";
import Conversation from "../models/Conversation.model.js";
import fetch from "node-fetch";

// Clé OpenRouter
const OPENROUTER_API_KEY = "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";

// Initialiser WhatsApp
export const initWhatsapp = async () => {
  try {
    await initializeClient();
    return { success: true, status: connectionState.status };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// Statut de connexion
export const getStatus = () => ({
  status: connectionState.status,
  qrCode: connectionState.qrCode,
  userInfo: connectionState.userInfo
});

// Obtenir QR Code
export const getQRCode = () => ({ qrCode: connectionState.qrCode });

// Déconnecter
export const logoutWhatsapp = async () => {
  try {
    const result = await logoutClient();
    return { success: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// Envoyer message à un numéro
export const sendMessageTo = async (to, message) => {
  try {
    if (!client.info) throw new Error("Client not connected");
    const msg = await client.sendMessage(to, message);
    return { success: true, message: msg };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// Envoyer message à plusieurs clients
export const sendMessageToAll = async (numbers, message) => {
  const results = [];
  for (let number of numbers) {
    const result = await sendMessageTo(number, message);
    results.push({ number, ...result });
  }
  return results;
};

// Détecter intention
const detectIntent = (msg) => {
  const lower = msg.toLowerCase();
  const suiviKeywords = ["suivi", "track", "order status", "commande n°", "cmd n°", "statut"];
  const newOrderKeywords = ["bghit", "ndwz", "ndewez", "commander", "acheter", "cmd"];
  const catalogueKeywords = ["produits", "catalogue", "listes des produits", "chno 3ndkom"];

  if (newOrderKeywords.some(k => lower.includes(k))) return "new_order";
  if (suiviKeywords.some(k => lower.includes(k)) || /\bcommande\s*\d{3,}/.test(lower)) return "order_tracking";
  if (catalogueKeywords.some(k => lower.includes(k))) return "catalogue";
  if (["oui", "yes", "نعم", "iwa"].includes(lower)) return "confirm";
  if (["non", "la", "no"].includes(lower)) return "cancel";
  return "other";
};

// Détecter langue/dialecte
const detectLanguage = (msg) => {
  const lower = msg.toLowerCase();
  if (/[أ-ي]/.test(msg)) return "arabic";
  if (["bghit", "ndwz", "ndewez", "chno", "3ndkom"].some(k => lower.includes(k))) return "darija";
  if (/[a-z]/.test(msg)) {
    if (["yes", "no", "track", "order"].some(k => lower.includes(k))) return "english";
    return "french";
  }
  return "french";
};

// Générer réponse via OpenRouter
export const generateResponse = async (message, from, msgMeta) => {
  try {
    const lowerMsg = message.toLowerCase();
    const intent = detectIntent(message);
    const lang = detectLanguage(message);

    let conversation = await Conversation.findOne({ userId: from });
    if (!conversation) conversation = new Conversation({ userId: from, history: [] });

    // Gestion des intentions basiques avec interaction DB
    let contextInfo = "";
    
    if (intent === "order_tracking") {
      const match = message.match(/\d{3,}/);
      if (match) {
        const leadID = Number(match[0]);
        const commande = await Commande.findOne({ leadID }).populate("product");
        if (commande) {
          contextInfo = `Le client souhaite suivre sa commande #${leadID}. Détails : produit = ${commande.product?.name || "N/A"}, statut = ${commande.status}`;
          if (commande.shippedAt) contextInfo += `, expédiée le: ${commande.shippedAt.toLocaleDateString()}`;
          if (commande.deliveredAt) contextInfo += `, livrée le: ${commande.deliveredAt.toLocaleDateString()}`;
          if (commande.returnedAt) contextInfo += `, retournée le: ${commande.returnedAt.toLocaleDateString()}`;
        } else {
          contextInfo = `Le client a demandé le suivi de commande #${leadID}, mais aucune commande trouvée.`;
        }
      }
    }

    if (intent === "new_order") {
      const skuMatch = message.match(/PROD-\d+/i);
      if (skuMatch) {
        const sku = skuMatch[0].toUpperCase();
        const product = await Product.findOne({ SKU: sku });
        if (product) {
          conversation.pendingOrder = {
            sku,
            productId: product._id,
            productName: product.name,
            price: product.price
          };
          await conversation.save();
          contextInfo = `Le client souhaite commander le produit ${product.name} (SKU: ${sku}, prix: ${product.price} MAD).`;
        } else {
          contextInfo = `Le client a demandé un produit avec SKU ${sku}, mais il est introuvable.`;
        }
      }
    }

    if (intent === "catalogue") {
      const products = await Product.find({});
      if (products.length) {
        const productList = products.map(p => `${p.name} (Code: ${p.SKU}, prix: ${p.price} MAD)`).join("\n");
        contextInfo = `Le client demande le catalogue. Produits disponibles :\n${productList}`;
      } else {
        contextInfo = "Le client demande le catalogue, mais aucun produit n'est disponible.";
      }
    }

    if (intent === "confirm" && conversation?.pendingOrder) {
      const { productName, price } = conversation.pendingOrder;
      const leadID = Date.now();
      await Commande.create({ leadID, product: conversation.pendingOrder.productId, userId: from, status: "pending" });
      conversation.pendingOrder = null;
      await conversation.save();
      contextInfo = `Le client confirme sa commande. Détails : produit = ${productName}, prix = ${price} MAD, ID commande = ${leadID}`;
    }

    if (intent === "cancel" && conversation?.pendingOrder) {
      conversation.pendingOrder = null;
      await conversation.save();
      contextInfo = `Le client annule sa commande en cours.`;
    }

    // Ajouter le message utilisateur à l'historique
    conversation.history.push({ role: "user", content: message });
    if (conversation.history.length > 15) conversation.history = conversation.history.slice(-15);

    // Prompt OpenRouter
    const payload = {
      model: "openai/gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `
            Tu es un assistant e-commerce intelligent.
            - Réponds dans la même langue/dialecte que le client.
            - Sois clair, simple et professionnel.
            - Prends en compte le contexte suivant : ${contextInfo}
          `
        },
        ...conversation.history
      ],
      temperature: 0.3
    };

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error(`HTTP ${response.status} - ${response.statusText}`);
    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content || "⚠️ Pas de réponse disponible.";

    // Ajouter la réponse à l'historique
    conversation.history.push({ role: "assistant", content: reply });
    await conversation.save();

    return reply;

  } catch (error) {
    console.error("OpenRouter generateResponse error:", error.message);
    return "⚠️ Une erreur est survenue, réessaye plus tard.";
  }
};

// Export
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
