// whatsapp.controller.js - Refactored for Velya AI Chatbot
import Commande from "../models/Commande.model.js";
import Message from "../models/Message.model.js";
import ClientModel from '../models/Client.model.js';
import OfferModel from '../models/Offer.model.js';
import UrgentMessage from '../models/UrgentMessage.model.js';
import Produit from "../models/product.model.js";
import Confirmer from "../models/Confirmer.model.js";
import pkg from 'whatsapp-web.js';
import { calculatePriorityScore } from '../utils/priorityScorer.js';
import OpenRouterService from '../services/openRouter.service.js';
const { MessageMedia } = pkg;
import {
  client as whatsappClient,
  connectionState,
  initializeClient,
  logoutClient,
  getQRCodeData
} from "../config/whatsappConfig.js";

import responses from '../utils/responses.js';
import SpeechToTextService from '../services/speechToText.service.js';
import { PassThrough } from 'stream';

// ======================
// Velya Configuration
// ======================
const BOT_NAME = "Velya";
const BUSINESS_NUMBER = "+212607862488";
const SUPPORTED_LANGUAGES = ['english', 'french', 'arabic', 'darija'];
const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes
const AUDIO_TYPES = ['audio', 'ptt']; 
// Session management
class UserSession {
  constructor() {
    this.sessions = new Map();
  }

  getSession(number) {
    if (!this.sessions.has(number)) {
      this.sessions.set(number, {
        state: 'IDLE',
        cart: [],
        lastActivity: Date.now(),
        language: 'english',
        context: {},
        businessMode: true // Strict business mode
      });
    }
    return this.sessions.get(number);
  }

  updateActivity(number) {
    const session = this.getSession(number);
    session.lastActivity = Date.now();
  }

  clearSession(number) {
    this.sessions.delete(number);
  }
}

const userSessions = new UserSession();

// Session cleanup
setInterval(() => {
  const now = Date.now();
  for (const [number, session] of userSessions.sessions) {
    if (now - session.lastActivity > SESSION_TIMEOUT) {
      userSessions.clearSession(number);
    }
  }
}, 60 * 1000);

// ======================
// Velya Responses
// ======================
const velyaResponses = {
  greeting: {
    english: `Hello! I'm ${BOT_NAME}, your shopping assistant. How can I help with your order today?`,
    french: `Bonjour! Je suis ${BOT_NAME}, votre assistante commerciale. Comment puis-je vous aider?`,
    arabic: `مرحبًا! أنا ${BOT_NAME}, مساعدتك للتسوق. كيف يمكنني مساعدتك اليوم؟`,
    darija: `Salam! Ana ${BOT_NAME}, msaadek f les commandes. Kifach n3awnek?`
  },
  businessOnly: {
    english: `I'm ${BOT_NAME}, specialized in product inquiries and orders. How may I assist with our products?`,
    french: `Je suis ${BOT_NAME}, spécialisée dans les produits et commandes. Comment puis-je vous aider?`,
    arabic: `أنا ${BOT_NAME}, متخصصة في المنتجات والطلبات. كيف يمكنني مساعدتك؟`,
    darija: `Ana ${BOT_NAME}, khasni b les produits dyalna. Kifach n3awnek?`
  },
  orderPrompt: {
    english: "To order, please provide:\n1. Product name\n2. Quantity\n3. Any preferences",
    french: "Pour commander:\n1. Nom du produit\n2. Quantité\n3. Préférences",
    arabic: "للطلب:\n1. اسم المنتج\n2. الكمية\n3. التفضيلات",
    darija: "Bach tcommandi:\n1. Sma dyal produit\n2. Kifiya\n3. Chnoua t7eb"
  },
  productCategories: {
    english: "Our categories:\n1. Electronics\n2. Fashion\n3. Home\n4. Beauty\n\nWhich interests you?",
    french: "Nos catégories:\n1. Électronique\n2. Mode\n3. Maison\n4. Beauté\n\nVotre choix?",
    arabic: "التصنيفات:\n1. إلكترونيات\n2. أزياء\n3. منزل\n4. تجميل\n\nما الذي تفضله؟",
    darija: "Les catégories dyalna:\n1. Électronique\n2. Mode\n3. Dyal dar\n4. Beauty\n\nChnoua tkhtar?"
  },
  urgentHelp: {
    english: "🚨 Urgent assistance requested! Our team will contact you within 15 minutes.",
    french: "🚨 Assistance urgente! Notre équipe vous contactera dans 15 minutes.",
    arabic: "🚨 تم طلب مساعدة عاجلة! سيتصل بك فريقنا خلال 15 دقيقة.",
    darija: "🚨 Mosaada darouriya! L'équipe ghatkounsek f 15 d9i9a."
  },
  nonBusiness: {
    english: `I'm ${BOT_NAME}, focused on product inquiries and orders. For other matters, contact ${BUSINESS_NUMBER}`,
    french: `Je suis ${BOT_NAME}, spécialisée dans les produits. Pour autres sujets, contactez ${BUSINESS_NUMBER}`,
    arabic: `أنا ${BOT_NAME} للمنتجات والطلبات فقط. للاستفسارات الأخرى: ${BUSINESS_NUMBER}`,
    darija: `Ana ${BOT_NAME} khasni b les produits. Lihaja okhra: ${BUSINESS_NUMBER}`
  }
};
//audio functions
async function processAudioMessage(media, language) {
  try {
    let audioBuffer = Buffer.from(media.data, 'base64');
    
    // Convert WhatsApp voice notes to WAV
    if (media.mimetype === 'audio/ogg; codecs=opus') {
      audioBuffer = await SpeechToTextService.convertOpusToWav(audioBuffer);
    }
    
    return await SpeechToTextService.transcribeAudio(
      audioBuffer, 
      media.mimetype, 
      language
    );
  } catch (error) {
    console.error('Audio processing error:', error);
    return null;
  }
}
async function handleAudioContext(audioContent, session) {
  const businessKeywords = [
    'product', 'produit', 'منتج', 'order', 'commander', 'طلب',
    'price', 'prix', 'سعر', 'buy', 'acheter', 'شراء', 'stock',
    'availability', 'disponibilité', 'توفر', 'delivery', 'livraison',
    'توصيل', 'payment', 'paiement', 'دفع', 'catalogue', 'catalog'
  ];

  // Check if audio contains business-related keywords
  const isBusiness = new RegExp(businessKeywords.join('|'), 'i').test(audioContent);
  
  if (!isBusiness) {
    return velyaResponses.nonBusiness[session.language];
  }

  // Handle product inquiries
  if (/(product|produit|منتج)/i.test(audioContent)) {
    session.state = 'PRODUCT_INQUIRY';
    return handleProductInquiry(audioContent, session);
  }

  // Handle order requests
  if (/(order|commander|طلب)/i.test(audioContent)) {
    session.state = 'ORDERING';
    return velyaResponses.orderPrompt[session.language];
  }

  // Default response for business audio
  return velyaResponses.businessOnly[session.language];
}
async function searchProducts(query, lang) {
  try {
    // Always search the database for actual products
    const results = await Produit.aggregate([
      {
        $search: {
          index: "product_search",
          compound: {
            should: [
              { 
                autocomplete: { 
                  query: query, 
                  path: `name.${lang}`,
                  fuzzy: { maxEdits: 2 }
                }
              },
              { 
                text: { 
                  query: query, 
                  path: "keywords",
                  fuzzy: { maxEdits: 2 }
                }
              }
            ]
          }
        }
      },
      { $match: { isActive: true } },
      { $limit: 8 }, // Return more results
      { 
        $project: { 
          _id: 1,
          name: 1, 
          price: 1, 
          image: 1,
          description: 1,
          stock: 1,
          score: { $meta: "searchScore" }
        } 
      }
    ]);

    // Fallback if no Atlas results
    if (results.length === 0) {
      return await Produit.find({
        $or: [
          { [`name.${lang}`]: { $regex: query, $options: 'i' } },
          { keywords: { $in: [new RegExp(query, 'i')] }}
        ],
        isActive: true
      }).limit(5);
    }
    
    return results;
  } catch (error) {
    console.error('Product search error:', error);
    return [];
  }
};

function isGreeting(text) {
  return /^(bonjour|salut|hello|hi|مرحبا|اهلا)/i.test(text);
}

function isUrgent(text) {
  return /(urgent|urgence|عاجل|problem|problème|مشكلة)/i.test(text);
}

function isProductInquiry(text) {
  return /(product|produit|منتج|what you sell|stock|best)/i.test(text);
}

function isOrderRequest(text) {
  return /(order|commander|طلب|buy|acheter|شراء)/i.test(text);
}
function getGreetingResponse(number, lang) {
  return commerceResponses.greeting[lang] || commerceResponses.greeting.english;
}

function getUrgentResponse(lang) {
  return commerceResponses.urgentHelp[lang] || commerceResponses.urgentHelp.english;
}

const processIncomingMessage = async (message) => {
  if (!message?.body) return { proceed: true };

  try {
    const priorityResult = calculatePriorityScore(message.body);

    // Ensure we have a valid priority result
    if (!priorityResult || typeof priorityResult.score === 'undefined') {
      console.error('Invalid priority result:', priorityResult);
      return { proceed: true };
    }

    const newMessage = await Message.create({
      content: message.body,
      from: message.from,
      to: message.to,
      timestamp: new Date(),
      priority: {
        score: priorityResult.score,
        level: priorityResult.priorityLevel || 'low', // Default to low if missing
        components: priorityResult.components || {}
      }
    });

    if (priorityResult.priorityLevel === 'high') {
      await handleUrgentMessage(newMessage);
      return { proceed: false };
    }

    return { proceed: true };
  } catch (error) {
    console.error('Message processing error:', error);
    return { proceed: true };
  }
};

export async function handleUrgentMessage(message) {
  try {
    // Handle different message formats
    let content, sender;
    
    if (message.body) {
      // Raw incoming message
      content = message.body;
      sender = message.from;
    } else if (message.content) {
      // Database message record
      content = message.content;
      sender = message.from;
    } else if (typeof message === 'string') {
      // Fallback to string
      content = message;
      sender = 'unknown';
    } else {
      throw new Error(`Invalid message format: ${JSON.stringify(message)}`);
    }

    const urgentMsg = await UrgentMessage.create({
      originalMessage: message._id || null,
      content: content,
      sender: sender,
      priorityScore: message.priority?.score || 0,
      handled: false,
      createdAt: new Date()
    });

    // Notify admin team
    await notifyAdminTeam(urgentMsg);

    return true;
  } catch (error) {
    console.error('Urgent message handling failed:', error);
    throw error;
  }
}

const loadMediaFromUrl = async (url, type) => {
  try {
    const fullUrl = url.startsWith('http') ? url : `http://localhost:5000${url}`;
    return await MessageMedia.fromUrl(fullUrl);
  } catch (e) {
    console.warn(`⚠️ Failed to load ${type} media: ${e.message}`);
    return null;
  }
};

// ======================
// Controller Functions
// ======================

export const getConnectionStatus = async (req, res) => {
  try {
    return res.json({
      status: connectionState.status,
      qrCode: connectionState.qrCode,
      error: connectionState.lastError,
      isConnected: connectionState.status === "connected"
    });
  } catch (error) {
    console.error("Status check error:", error);
    return res.status(500).json({ error: "Failed to check status" });
  }
};

export const initConnection = async (req, res) => {
  try {
    if (connectionState.status === "connected") {
      return res.json({ message: "Already connected" });
    }
    initializeClient();
    return res.json({ message: "Initialization started" });
  } catch (error) {
    console.error("Init error:", error);
    return res.status(500).json({ error: error.message });
  }
};
const messageTemplates = {
  orderConfirmation: (orderDetails, lang) => ({
    english: `Order confirmed! ID: ${orderDetails.id}`,
    french: `Commande confirmée! ID: ${orderDetails.id}`,
    arabic: `تم تأكيد الطلب! الرقم: ${orderDetails.id}`
  }[lang])
};
const rateLimiter = new Map();

function checkRateLimit(number) {
  const now = Date.now();
  const windowSize = 60000; // 1 minute
  const maxMessages = 5;

  if (!rateLimiter.has(number)) {
    rateLimiter.set(number, { count: 1, lastTime: now });
    return true;
  }

  const entry = rateLimiter.get(number);
  if (now - entry.lastTime > windowSize) {
    entry.count = 1;
    entry.lastTime = now;
    return true;
  }

  if (entry.count < maxMessages) {
    entry.count++;
    return true;
  }

  return false;
}
function validatePhoneNumber(number) {
  const phoneRegex = /^(\+|00)?(212|0)[5-7]\d{8}$/;
  return phoneRegex.test(number);
}
export const logout = async (req, res) => {
  try {
    const success = await logoutClient();
    if (success) {
      return res.json({ message: "Successfully disconnected" });
    }
    return res.status(500).json({ error: "Failed to disconnect" });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({ error: error.message });
  }
};

export const sendMessage = async (req, res) => {
  const messages = Array.isArray(req.body) ? req.body : [req.body];
  const results = [];

  for (const { number, message, orderId } of messages) {
    try {
      if (!number || !message || !orderId) {
        results.push({ success: false, error: "Missing fields" });
        continue;
      }

      const internationalNumber = number.startsWith("+") ? number : `+${number}`;
      const cleanNumber = internationalNumber.replace(/\D/g, "");
      const chatId = `${cleanNumber}@c.us`;

      const commande = await Commande.findById(orderId);
      if (!commande) {
        results.push({ success: false, error: "Order not found" });
        continue;
      }

      if (commande.statusMsg) {
        results.push({ success: true, message: "Already sent" });
        continue;
      }

      const priorityResult = calculatePriorityScore(message);

      await whatsappClient.sendMessage(chatId, message);

      await Commande.findByIdAndUpdate(orderId, {
        statusMsg: true,
        lastMessage: {
          text: message,
          priority: {
            score: priorityResult.score,
            level: priorityResult.priorityLevel
          }
        }
      });

      results.push({ success: true, priority: priorityResult.priorityLevel });
    } catch (error) {
      console.error(`Error sending to ${number}:`, error);
      results.push({ success: false, error: error.message });
    }
  }

  return res.status(200).json({ results });
};

// In your whatsapp.controller.js
export const verifySession = async (req, res) => {
  try {
    const state = whatsappClient.getState();
    return res.json({
      valid: state === 'CONNECTED',
      status: state,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({
      valid: false,
      error: error.message
    });
  }
};

export const getQRCode = (req, res) => {
  try {
    if (!connectionState.qrCode) {
      return res.status(503).json({ error: "QR Code not available" });
    }
    return res.json({ qr: connectionState.qrCode });
  } catch (error) {
    console.error("QR Code error:", error);
    return res.status(500).json({ error: "Server error" });
  }
};

export const sendOfferToAllClients = async (req, res) => {
  const { offerId } = req.body;
  const isTest = req.query.test === 'true';

  try {
    const offer = await OfferModel.findById(offerId);
    if (!offer) return res.status(404).json({ message: 'Offer not found' });

    if (offer.statusSend) {
      return res.status(400).json({ message: 'Offer already sent' });
    }

    const clients = await ClientModel.find();
    if (!clients.length) return res.status(400).json({ message: 'No clients available' });

    let message = '';
    if (offer.text && offer.storeUrl) {
      message = `🔥 New offer!\n\n${offer.text}\n🛒 Store link: ${offer.storeUrl}`;
    } else if (offer.text) {
      message = offer.text;
    } else if (offer.storeUrl) {
      message = `🛒 Store link: ${offer.storeUrl}`;
    }

    const mediaList = [];
    if (offer.image) {
      const imageMedia = await loadMediaFromUrl(offer.image, 'image');
      if (imageMedia) mediaList.push(imageMedia);
    }
    if (offer.video) {
      const videoMedia = await loadMediaFromUrl(offer.video, 'video');
      if (videoMedia) mediaList.push(videoMedia);
    }

    const targetClients = isTest ? [clients[0]] : clients;
    let successCount = 0;

    for (const client of targetClients) {
      const rawPhone = client.customerPhone;
      const cleanPhone = rawPhone.replace(/\D/g, "");

      if (!cleanPhone || cleanPhone.length < 8) {
        console.warn(`⚠️ Invalid number skipped: ${rawPhone}`);
        continue;
      }

      const chatId = `${cleanPhone}@c.us`;

      try {
        for (const media of mediaList) {
          await whatsappClient.sendMessage(chatId, media);
        }

        if (message) {
          await whatsappClient.sendMessage(chatId, message);
        }

        successCount++;
      } catch (err) {
        console.error(`❌ Failed to send to ${cleanPhone}: ${err.message}`);
      }

      if (!isTest) await new Promise(res => setTimeout(res, 1500));
    }

    if (successCount > 0) {
      offer.statusSend = true;
      await offer.save();
    }

    res.json({
      message: isTest
        ? '✅ Test message sent to first client'
        : `✅ Messages sent to ${successCount} clients`
    });
  } catch (error) {
    console.error('Error in sendOfferToAllClients:', error);
    res.status(500).json({ message: '❌ Error sending messages' });
  }
};

export const sendMessageToClient = async (req, res) => {
  try {
    const { messageId } = req.body;

    if (!messageId) {
      return res.status(400).json({
        success: false,
        error: "Message ID is required"
      });
    }

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        success: false,
        error: "Message not found"
      });
    }

    if (message.statusSend) {
      return res.status(400).json({
        success: false,
        error: "Message already sent"
      });
    }

    const clients = await ClientModel.find();
    if (!clients.length) {
      return res.status(200).json({
        success: true,
        message: "No clients found"
      });
    }

    const results = {
      total: clients.length,
      success: 0,
      failed: 0,
      failedNumbers: []
    };

    const messageText = `${message.title}\n${message.content}`;

    for (const client of clients) {
      const rawPhone = client.customerPhone;
      const cleanPhone = rawPhone.replace(/\D/g, "");
      const chatId = `${cleanPhone}@c.us`;

      try {
        await whatsappClient.sendMessage(chatId, messageText);
        results.success++;
      } catch (error) {
        console.error(`Failed to send to ${client.customerPhone}:`, error);
        results.failed++;
        results.failedNumbers.push(client.customerPhone);
      }

      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    message.statusSend = true;
    await message.save();

    return res.json({
      success: true,
      message: "Messages sent to clients",
      results
    });

  } catch (error) {
    console.error("Error in sendMessageToClient:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to send messages"
    });
  }
};

export const getUrgentMessages = async (req, res) => {
  try {
    const urgentMessages = await UrgentMessage.find({ handled: false })
      .sort({ priorityScore: -1, createdAt: 1 })
      .limit(50)
      .populate('originalMessage');

    res.status(200).json(urgentMessages);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to retrieve urgent messages',
      details: error.message
    });
  }
};

export const updateUrgentMessageStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const updatedMessage = await UrgentMessage.findByIdAndUpdate(
      id,
      { status, handledAt: status === 'resolved' ? new Date() : null },
      { new: true }
    );

    if (!updatedMessage) {
      return res.status(404).json({ error: 'Message not found' });
    }

    res.status(200).json(updatedMessage);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to update message status',
      details: error.message
    });
  }
};

async function handleOrderRequest(messageText, phoneNumber, lang) {
  const orderMatch = messageText.match(/(?:order|commande|طلب)\s*(\d+)/i);
  const productNumber = orderMatch?.[1];

  if (!productNumber) {
    return commerceResponses.orderPrompt[lang];
  }

  try {
    const products = await Produit.find({ isActive: true })
      .limit(5)
      .sort({ salesCount: -1 });

    const selectedProduct = products[parseInt(productNumber) - 1];

    if (!selectedProduct) {
      return {
        english: "Invalid product number. Please try again.",
        french: "Numéro de produit invalide. Veuillez réessayer.",
        arabic: "رقم المنتج غير صالح. يرجى المحاولة مرة أخرى."
      }[lang];
    }

    // Add to session cart
    const session = userSessions.get(phoneNumber) || {};
    session.cart = session.cart || [];
    session.cart.push(selectedProduct);
    userSessions.set(phoneNumber, session);

    return {
      english: `Added to cart: ${selectedProduct.name}\n\nNext steps:\n1. Send "CONFIRM" to proceed\n2. Send "MORE [number]" for additional items\n3. Send "CANCEL" to reset`,
      french: `Ajouté au panier: ${selectedProduct.name}\n\nProchaines étapes:\n1. Envoyez "CONFIRMER" pour continuer\n2. Envoyez "PLUS [numéro]" pour d'autres articles\n3. Envoyez "ANNULER" pour réinitialiser`,
      arabic: `تمت الإضافة إلى السلة: ${selectedProduct.name}\n\nالخطوات التالية:\n1. أرسل "تأكيد" للمتابعة\n2. أرسل "المزيد [رقم]" لإضافة منتجات أخرى\n3. أرسل "إلغاء" لإعادة الضبط`
    }[lang];

  } catch (error) {
    console.error('Order processing error:', error);
    return getDatabaseErrorResponse(lang);
  }
}
export const testPrioritySystem = async (req, res) => {
  try {
    const testMessages = [
      { text: "Hello", expected: "low" },
      { text: "I have a problem", expected: "medium" },
      { text: "URGENT! System is broken!", expected: "high" },
      { text: "", expected: "low" },
      { text: "I'm so happy!", expected: "low" },
      { text: "This is terrible service!", expected: "high" }
    ];

    const results = testMessages.map(msg => {
      const result = calculatePriorityScore(msg.text);
      return {
        message: msg.text,
        score: result.score,
        level: result.priorityLevel,
        expected: msg.expected,
        passed: result.priorityLevel === msg.expected,
        details: result.components
      };
    });

    res.json({
      testResults: results,
      summary: {
        totalTests: results.length,
        passed: results.filter(r => r.passed).length,
        failed: results.filter(r => !r.passed).length
      }
    });
  } catch (error) {
    console.error('Test System Error:', error);
    res.status(500).json({
      error: "Test failed",
      details: error.message
    });
  }
};

export const checkMessagePriority = async (req, res) => {
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    const result = calculatePriorityScore(message);
    res.json(result);
  } catch (error) {
    console.error('Priority check error:', error);
    res.status(500).json({ error: "Internal server error" });
  }
};
const processWithAI = async (messageText) => {
  try {
    // Simple check for empty messages
    if (!messageText || messageText.trim().length === 0) {
      return "Please send me a message so I can help you!";
    }

    // Here you would normally call OpenRouter or your AI service
    // For now, let's add a mock response so we can test the flow
    console.log("AI would process:", messageText);

    // Mock response - replace this with actual API call
    return "I'm still learning, but I received your message: " + messageText;

  } catch (error) {
    console.error('AI processing error:', error);
    return "I'm having trouble understanding right now. Please try again later.";
  }
};
export const checkSession = async (req, res) => {
  try {
    if (!whatsappClient || !whatsappClient.initialize) {
      console.error('WhatsApp client not available');
      return res.status(503).json({
        valid: false,
        error: "WhatsApp service not available"
      });
    }

    const state = whatsappClient.getState();
    const isAuthenticated = state === 'CONNECTED';
    const isConnecting = state === 'CONNECTING';
    const isDisconnected = state === 'DISCONNECTED';

    let userInfo = null;
    if (isAuthenticated && whatsappClient.info) {
      userInfo = {
        wid: whatsappClient.info.wid,
        pushname: whatsappClient.info.pushname,
        platform: whatsappClient.info.platform,
        phone: whatsappClient.info.me?.user
      };
    }

    return res.json({
      valid: isAuthenticated,
      authenticated: isAuthenticated,
      connected: isAuthenticated,
      connecting: isConnecting,
      disconnected: isDisconnected,
      userInfo,
      qrCode: connectionState.qrCode,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error("Session check error:", error);
    return res.status(500).json({
      valid: false,
      error: error.message || "Server error during verification"
    });
  }
};

// Initialize message handling


// Simple language detector


// Add this new function to handle commerce messages
async function handleCommerceMessage(messageText, senderNumber) {
  if (session.state === 'ORDERING') {
    return handleOrderConfirmation(messageText, senderNumber, lang, session);
  }
  const lang = detectLanguage(messageText);
  const cleanNumber = senderNumber.replace('@c.us', '');

  // 1. Handle greetings
  if (isGreeting(messageText)) {
    return commerceResponses.greeting[lang];
  }

  // 2. Handle urgent requests
  if (isUrgent(messageText)) {
    await handleUrgentMessage(cleanNumber, lang);
    return commerceResponses.urgentHelp[lang];
  }

  // 3. Handle product inquiries
  if (isProductInquiry(messageText)) {
    return await handleProductResponse(messageText, cleanNumber, lang);
  }

  // 4. Handle order requests
  if (isOrderRequest(messageText)) {
    return await handleOrderRequest(messageText, cleanNumber, lang);
  }

  // 5. Default help response
  return commerceResponses.orderPrompt[lang];
}
// Add this function above handleUrgentMessage
async function notifyAdminTeam(urgentMsg) {
  try {
    // Replace with your actual admin number
    const ADMIN_NUMBER = "212607862488@c.us";
    
    const message = `🚨 URGENT MESSAGE ALERT!\n
From: ${urgentMsg.sender}
Content: ${urgentMsg.content}
Priority Score: ${urgentMsg.priorityScore}
Timestamp: ${urgentMsg.createdAt.toLocaleString()}`;

    await whatsappClient.sendMessage(ADMIN_NUMBER, message);
    console.log("Admin team notified about urgent message");
  } catch (error) {
    console.error("Failed to notify admin:", error);
  }
}
// Product inquiry handler
// Replace both handleProductInquiry and handleProductResponse with this:
async function handleProductInquiry(messageText, session) {
  try {
    // Extract the search query from the message
    const query = messageText.toLowerCase().replace(
      /(show|me|products|produits|منتجات|montrer|afficher|voir|display|want|voglio)/gi, 
      ''
    ).trim();
    
    // Get products from database
    let products;
    if (query) {
      products = await Produit.find({
        $or: [
          { name: { $regex: query, $options: 'i' } },
          { description: { $regex: query, $options: 'i' } },
          { keywords: { $in: [query] } }
        ],
        isActive: true
      }).limit(5).lean();
    } else {
      // If no specific query, show featured products
      products = await Produit.find({ isFeatured: true, isActive: true })
        .limit(5)
        .lean();
    }

    // Handle no products found
    if (!products.length) {
      return {
        english: "No products found. Try different keywords or contact support.",
        french: "Aucun produit trouvé. Essayez d'autres termes.",
        arabic: "لم يتم العثور على منتجات. جرب كلمات أخرى.",
        darija: "Makayn walo. Jrab klam jdid."
      }[session.language];
    }

    // Format products list
    const productList = products.map((p, i) => {
      const base = `${i+1}. ${p.name} - ${p.price} MAD`;
      const stock = p.stock > 0 ? 
        (session.language === 'french' ? 'En stock' : 
         session.language === 'arabic' ? 'متوفر' : 
         session.language === 'darija' ? 'Disponible' : 'In stock') : 
        (session.language === 'french' ? 'En rupture' : 
         session.language === 'arabic' ? 'غير متوفر' : 
         session.language === 'darija' ? 'Makaynch' : 'Out of stock');
      
      return `${base}\n   ${stock}${p.description ? `\n   ${p.description.substring(0, 50)}...` : ''}`;
    }).join('\n\n');

    // Add ordering instructions
    const instructions = {
      english: "\n\nReply with ORDER [number] to purchase",
      french: "\n\nRépondez avec COMMANDE [numéro]",
      arabic: "\n\nرد بطلب [رقم] للشراء",
      darija: "\n\nRappel b COMMAND [raqm] bach tchri"
    }[session.language];

    return productList + instructions;

  } catch (error) {
    console.error('Product inquiry error:', error);
    return {
      english: "Error searching products. Please try again.",
      french: "Erreur de recherche. Veuillez réessayer.",
      arabic: "خطأ في البحث. يرجى المحاولة مرة أخرى.",
      darija: "Erreur f la recherche. Awed marra okhra."
    }[session.language];
  }
}

function extractProductQuery(text) {
  // Simple matching - can be enhanced with NLP
  const match = text.match(/(product|produit|منتج)\s*(.+)/i) ||
    text.match(/(want|cherche|أريد)\s*(.+)/i);
  return match?.[2]?.trim();
}

// Order inquiry handler
async function handleOrderInquiry(messageText, phoneNumber) {
  const orderKeywords = ['order', 'commande', 'طلب', 'track', 'suivi', 'تتبع'];
  const isOrderQuery = orderKeywords.some(keyword =>
    messageText.toLowerCase().includes(keyword)
  );

  if (!isOrderQuery) return null;

  // Try to extract order reference
  const refMatch = messageText.match(/(?:ref|reference|رقم)\s*([a-zA-Z0-9]+)/i);
  const orderRef = refMatch ? refMatch[1] : null;

  // Find orders for this customer
  const orders = await Confirmer.aggregate([
    {
      $lookup: {
        from: 'clients',
        localField: 'clientId',
        foreignField: '_id',
        as: 'client'
      }
    },
    { $unwind: '$client' },
    { $match: { 'client.customerPhone': phoneNumber } },
    {
      $lookup: {
        from: 'commandes',
        localField: 'commandeId',
        foreignField: '_id',
        as: 'commande'
      }
    },
    { $unwind: '$commande' },
    {
      $match: orderRef ? { 'commande.reference': { $regex: orderRef, $options: 'i' } } : {}
    },
    { $sort: { 'commande.createdAt': -1 } },
    { $limit: 3 }
  ]);

  if (orders.length === 0) {
    return orderRef
      ? `No order found with reference ${orderRef}. Please verify or contact us at +212 607-862488`
      : "No orders found for your account. Would you like to place a new order?";
  }

  // Format order response
  return orders.map(order => {
    return `
📦 Order: ${order.commande.reference}
🛒 Product: ${order.produit?.productName || 'Unknown'}
📅 Date: ${new Date(order.commande.createdAt).toLocaleDateString()}
🔄 Status: ${order.commande.status}
    `;
  }).join('\n\n') + "\n\nNeed help with any of these orders?";
}
async function handleProductOrder(productQuery, phoneNumber, lang) {
  try {
    // Find products matching the query
    const products = await Produit.find({
      $or: [
        { name: { $regex: productQuery, $options: 'i' } },
        { description: { $regex: productQuery, $options: 'i' } },
        { keywords: { $in: [productQuery.toLowerCase()] } }
      ],
      isActive: true
    }).limit(3);

    if (products.length === 0) {
      return {
        english: `No products found matching "${productQuery}". Try another name or contact +212 607-862488`,
        french: `Aucun produit trouvé pour "${productQuery}". Essayez un autre nom ou contactez le +212 607-862488`,
        arabic: `لم يتم العثور على منتجات مطابقة لـ "${productQuery}". جرب اسمًا آخر أو اتصل بـ +212 607-862488`
      }[lang];
    }

    // Format product response
    const productList = products.map((prod, i) => {
      return {
        english: `
${i + 1}. ${prod.name}
💰 Price: ${prod.price} MAD
📦 ${prod.stock > 0 ? 'In Stock' : 'Out of Stock'}
        `,
        french: `
${i + 1}. ${prod.name}
💰 Prix : ${prod.price} MAD
📦 ${prod.stock > 0 ? 'En Stock' : 'En Rupture'}
        `,
        arabic: `
${i + 1}. ${prod.name}
💰 السعر: ${prod.price} درهم
📦 ${prod.stock > 0 ? 'متوفر' : 'غير متوفر'}
        `
      }[lang];
    }).join('\n');

    return productList + '\n\n' + {
      english: "Reply with the number of the product you want to order",
      french: "Répondez avec le numéro du produit que vous souhaitez commander",
      arabic: "الرد برقم المنتج الذي ترغب في طلبه"
    }[lang];
  } catch (error) {
    console.error('Product order error:', error);
    return {
      english: "Error processing product request. Please contact +212 607-862488",
      french: "Erreur de traitement. Contactez le +212 607-862488",
      arabic: "خطأ في معالجة الطلب. يرجى الاتصال بـ +212 607-862488"
    }[lang];
  }
}
function detectLanguage(text) {
  if (!text) return 'english';
  
  // Enhanced language detection
  const arabicChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const frenchWords = (text.match(/\b(bonjour|merci|produit|commande|prix)\b/gi) || []).length;
  const darijaWords = (text.match(/\b(salam|labas|safi|bghit|shhal)\b/gi) || []).length;

  if (darijaWords > 1 || (arabicChars > 2 && darijaWords > 0)) return 'darija';
  if (arabicChars >= 3) return 'arabic';
  if (frenchWords >= 2) return 'french';
  return 'english';
}
function isBusinessIntent(text) {
  // Expanded keyword list
  const businessKeywords = [
    // Products
    'product', 'produit', 'منتج', 'item', 'article', 'merchandise',
    // Orders
    'order', 'commander', 'طلب', 'buy', 'acheter', 'شراء', 'purchase',
    // Pricing
    'price', 'prix', 'سعر', 'cost', 'thaman', 'how much',
    // Availability
    'stock', 'disponibilité', 'متوفر', 'available', 'quantity',
    // Categories
    'category', 'catégorie', 'تصنيف', 'type', 'kind', 'electronics',
    'fashion', 'home', 'beauty', 'beauté', 'جمال', 'إلكترونيات',
    // Store
    'store', 'boutique', 'متجر', 'shop', 'magasin',
    // Delivery
    'delivery', 'livraison', 'توصيل', 'ship', 'shipping',
    // Payment
    'payment', 'paiement', 'دفع', 'pay', 'carte', 'card', 'cash',
    // Your business name
    'velya', 'votre entreprise', 'شركتكم'
  ];

  const regex = new RegExp(businessKeywords.join('|'), 'i');
  return regex.test(text);
}
async function getVelyaResponse(messageText, senderNumber) {
  const cleanNumber = senderNumber.replace('@c.us', '');
  const session = userSessions.getSession(cleanNumber);
  session.language = detectLanguage(messageText);
  userSessions.updateActivity(cleanNumber);

  if (messageText.startsWith('[AUDIO]:')) {
    const audioContent = messageText.replace('[AUDIO]:', '').trim();
    return handleAudioContext(audioContent, session);
  }
  // Strict business mode enforcement
  if (!isBusinessIntent(messageText)) {
    return velyaResponses.nonBusiness[session.language];
  }

  // Handle business-related states
  switch (session.state) {
    case 'ORDERING': 
      return handleOrderState(messageText, session);
    case 'PRODUCT_INQUIRY':
      return handleProductInquiry(messageText, session);
    default:
      return handleNewMessage(messageText, session);
  }
}

// Wrap all handlers with this
async function safeHandle(handler, message) {
  try {
    return await handler(message);
  } catch (error) {
    console.error('Handler error:', error);
    const lang = detectLanguage(message.body);
    return {
      english: "We're experiencing technical difficulties. Our team has been notified.",
      french: "Nous rencontrons des difficultés techniques. Notre équipe a été notifiée.",
      arabic: "نواجه صعوبات تقنية. لقد تم إخطار فريقنا."
    }[lang];
  }
}

async function handleStrictCommerceMessage(messageText, senderNumber) {
  const lang = detectLanguage(messageText);
  const cleanNumber = senderNumber.replace('@c.us', '');

  // 1. Handle greetings
  if (isGreeting(messageText)) {
    return getGreetingResponse(cleanNumber, lang);
  }

  // 2. Handle product inquiries
  if (isProductQuery(messageText)) {
    return await handleProductInquiry(messageText, cleanNumber, lang);
  }

  // 3. Handle order requests
  if (isOrderRequest(messageText)) {
    return await handleOrderRequest(messageText, cleanNumber, lang);
  }

  // 4. Handle urgent requests
  if (isUrgent(messageText)) {
    await handleUrgentMessage(cleanNumber, lang);
    return getUrgentResponse(lang);
  }

  // 5. Default - only respond about our business
  return {
    english: "I can only assist with questions about our products and orders. Please ask about our products or contact +212 607-862488",
    french: "Je ne peux aider qu'avec des questions sur nos produits et commandes. Veuillez poser des questions sur nos produits ou contactez le +212 607-862488",
    arabic: "يمكنني المساعدة فقط في الأسئلة المتعلقة بمنتجاتنا وطلباتنا. يرجى السؤال عن منتجاتنا أو الاتصال بـ +212 607-862488"
  }[lang];
}
// Replace the current message handler with this:
async function handleNewMessage(messageText, session) {
  // Greeting detection
  if (/(hello|hi|bonjour|salut|salam|مرحبا)/i.test(messageText)) {
    return velyaResponses.greeting[session.language];
  }

  // Urgent handling
  if (/(urgent|urgence|عاجل|darouri|problem)/i.test(messageText)) {
    return velyaResponses.urgentHelp[session.language];
  }

  // Product inquiry
  if (/(product|produit|منتج|show|display|see)/i.test(messageText)) {
    session.state = 'PRODUCT_INQUIRY';
    return handleProductInquiry(messageText, session);
  }

  // Order request
  if (/(order|commander|طلب|command|buy)/i.test(messageText)) {
    session.state = 'ORDERING';
    return velyaResponses.orderPrompt[session.language];
  }

  // Default business response
  return velyaResponses.businessOnly[session.language];
}
async function handleOrderState(messageText, session) {
  const lang = session.language;

  if (messageText.match(/cancel|annuler|إلغاء/i)) {
    session.state = 'IDLE';
    session.cart = [];
    return {
      english: "Order cancelled. How else can I help?",
      french: "Commande annulée. Comment puis-je vous aider?",
      arabic: "تم إلغاء الطلب. كيف يمكنني المساعدة؟"
    }[lang];
  }

  // Handle order confirmation logic
  // ...

  return await handleOrderProcessing(messageText, session);
}
// In whatsapp.controller.js
whatsappClient.on('message', async (message) => {
  if (message.fromMe || !(message.body?.trim() || message.hasMedia)) return;

  try {
    const cleanNumber = message.from.replace('@c.us', '');
    const session = userSessions.getSession(cleanNumber);
    
    // Create message log
    const msgRecord = await Message.create({
      content: message.body || '[MEDIA MESSAGE]',
      from: message.from,
      timestamp: new Date(),
      sessionState: session.state,
      mediaType: message.hasMedia ? message.type : null
    });

    let messageText = message.body;

    // Handle audio messages
    if (message.hasMedia && AUDIO_TYPES.includes(message.type)) {
      const media = await message.downloadMedia();
      
      // Transcribe audio
      messageText = await processAudioMessage(media, session.language);
      
      if (!messageText) {
        await whatsappClient.sendMessage(
          message.from,
          {
            english: "I couldn't understand the audio. Please try again or type your message.",
            french: "Je n'ai pas compris l'audio. Veuillez réessayer ou taper votre message.",
            arabic: "لم أستطع فهم الصوت. يرجى المحاولة مرة أخرى أو كتابة رسالتك.",
            darija: "Mafhemtch l'audio. Awed marra okhra wla ktb msg."
          }[session.language]
        );
        return;
      }

      // Update message record with transcription
      msgRecord.content = `[AUDIO]: ${messageText}`;
      msgRecord.audioTranscription = messageText;
      await msgRecord.save();
    }

    // Process priority
    const priorityResult = calculatePriorityScore(messageText);
    msgRecord.priority = {
      score: priorityResult.score,
      level: priorityResult.priorityLevel,
      components: priorityResult.components
    };
    await msgRecord.save();

    // Handle urgent messages
    if (priorityResult.priorityLevel === 'high') {
      await handleUrgentMessage(msgRecord);
      return whatsappClient.sendMessage(
        message.from, 
        velyaResponses.urgentHelp[session.language]
      );
    }

    // Get Velya's response
    const response = await getVelyaResponse(messageText, message.from);
    
    // Send response
    await whatsappClient.sendMessage(message.from, response);
    
    // Update message log
    msgRecord.response = response;
    await msgRecord.save();

  } catch (error) {
    console.error('Message handling error:', error);
    const lang = detectLanguage(message.body) || 'french';
    await whatsappClient.sendMessage(
      message.from,
      {
        english: "Technical difficulties. Please contact support at +212 607-862488",
        french: "Difficultés techniques. Contactez le support au +212 607-862488",
        arabic: "مشاكل تقنية. يرجى الاتصال بالدعم على الرقم +212 607-862488",
        darija: "Mochkilat teknikia. Contacté support f +212 607-862488"
      }[lang]
    );
  }
});

console.log(`Initialized ${BOT_NAME} AI Chatbot in strict business mode`);
console.log(`Supported languages: ${SUPPORTED_LANGUAGES.join(', ')}`);