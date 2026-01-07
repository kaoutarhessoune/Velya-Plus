// services/openrouter.service.js
import { client, initializeClient, logoutClient, connectionState } from "../config/whatsappConfig.js";
import Offer from "../models/offer.model.js";
import Product from "../models/product.model.js";
import Commande from "../models/Commande.model.js";
import Conversation from "../models/Conversation.model.js";
import fetch from "node-fetch";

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
/*export const logoutWhatsapp = async () => {
  try {
    const result = await logoutClient();
    return { success: result };
  } catch (error) {
    return { success: false, error: error.message };
  }
};*/
export const logoutWhatsapp = async () => {
  return { success: true };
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
}; 
//const OPENROUTER_API_KEY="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"; 

const OPENROUTER_API_KEY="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"; 
 export const generateResponse = async (message, from, msgMeta) => {
  try {
    const lowerMsg = message.toLowerCase();

    // ---------- 1. Détection intention ----------
    const intentDetection = (msg) => {
      const lower = msg.toLowerCase();

      // Mots-clés pour suivi commande
      const suiviKeywords = ["suivi", "track", "order status", "commande n°", "cmd n°", "statut"];
      // Mots-clés pour nouvelle commande
      const newOrderKeywords = ["bghit", "ndwz", "ndewez", "commander", "acheter", "cmd"];

      if (newOrderKeywords.some(k => lower.includes(k))) return "new_order";
      if (suiviKeywords.some(k => lower.includes(k)) || /\bcommande\s*\d{3,}/.test(lower)) return "order_tracking";
      
      return "other";
    };

    const intent = intentDetection(message);

    // ---------- 2. Cas : Suivi commande ----------
    if (intent === "order_tracking") {
      const match = message.match(/\d{3,}/);
      if (match) {
        const leadID = Number(match[0]);
        const commande = await Commande.findOne({ leadID }).populate("product");

        if (commande) {
          let statusMsg = `📦 Suivi commande #${commande.leadID}\n`;
          statusMsg += `Produit: ${commande.product?.name || "N/A"}\n`;
          statusMsg += `Statut: ${commande.status}\n`;
          if (commande.shippedAt) statusMsg += `🚚 Expédiée le: ${commande.shippedAt.toLocaleDateString()}\n`;
          if (commande.deliveredAt) statusMsg += `✅ Livrée le: ${commande.deliveredAt.toLocaleDateString()}\n`;
          if (commande.returnedAt) statusMsg += `↩️ Retournée le: ${commande.returnedAt.toLocaleDateString()}\n`;

          return statusMsg;
        } else {
          return `❌ Aucune commande trouvée avec ID ${leadID}.`;
        }
      }
      return "📦 Donne-moi le numéro de ta commande (ex: commande 1234).";
    }

    // ---------- 3. Cas : Nouvelle commande ----------
    if (intent === "new_order") {
      const skuMatch = message.match(/PROD-\d+/i);

      if (!skuMatch) {
        return "🛒 Quel produit veux-tu ? Donne-moi le code (ex: PROD-003).";
      }

      const sku = skuMatch[0].toUpperCase();
      const product = await Product.findOne({ SKU: sku });
      if (!product) return `❌ Produit avec code ${sku} introuvable.`;

      let conversation = await Conversation.findOne({ userId: from });
      if (!conversation) conversation = new Conversation({ userId: from, history: [] });

      conversation.pendingOrder = {
        sku,
        productId: product._id,
        productName: product.name,
        price: product.price
      };
      await conversation.save();

      return `🛒 Tu veux confirmer l’achat de *${product.name}* à *${product.price} MAD* ? Réponds par *OUI* ou *NON*.`;
    }

    // ---------- 4. Confirmation commande ----------
    if (["oui", "yes", "نعم", "iwa"].includes(lowerMsg)) {
      let conversation = await Conversation.findOne({ userId: from });
      if (conversation?.pendingOrder) {
        const { productId, productName, price } = conversation.pendingOrder;
        const leadID = Date.now();

        await Commande.create({ leadID, product: productId, userId: from, status: "pending" });

        conversation.pendingOrder = null;
        await conversation.save();

        return `✅ Commande confirmée (#${leadID})\nProduit: ${productName}\nPrix: ${price} MAD.`;
      }
    }
    // ---------- 5. Annulation commande ----------
    if (["non", "la", "no"].includes(lowerMsg)) {
      let conversation = await Conversation.findOne({ userId: from });
      if (conversation?.pendingOrder) {
        conversation.pendingOrder = null;
        await conversation.save();
        return "❌ Commande annulée. Tu peux voir notre catalogue avec 'produits'.";
      }
    }

    // ---------- 6. Sinon : réponse OpenAI ----------
    let conversation = await Conversation.findOne({ userId: from });
    if (!conversation) conversation = new Conversation({ userId: from, history: [] });

    conversation.history.push({ role: "user", content: message });
    if (conversation.history.length > 15) conversation.history = conversation.history.slice(-15);

    const payload = {
      model: "openai/gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `
            Tu es un assistant e-commerce intelligent.
            - Détecte automatiquement la langue/dialecte du client.
            - Réponds dans la même langue ou dialecte (darija, arabe, français...).
            - Si on te parle en darija, réponds uniquement en darija.
            - Sois clair, simple et professionnel.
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
    conversation.history.push({ role: "assistant", content: reply });
    await conversation.save();

    return reply;

  } catch (error) {
    console.error("OpenRouter generateResponse error:", error.message);
    return "⚠️ Une erreur est survenue, réessaye plus tard.";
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
