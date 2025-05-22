import axiosPkg from 'axios';
const { default: axios } = axiosPkg;
import FAQ from '../models/faq.model.js';
import Client from '../models/Client.model.js';
import Commande from '../models/Commande.model.js';
import Confirmer from '../models/Confirmer.model.js';
import Produit from '../models/productExel.model.js';

class OpenRouterService {

  /**
   * Génère une réponse intelligente en fonction du prompt de l'utilisateur
   * @param {string} prompt - Le message de l'utilisateur
   * @param {string} userNmb - Le numéro de l'utilisateur (format @c.us)
   * @returns {Promise<string>} - La réponse générée
   */
  static async generateResponse(prompt, userNmb) {
    try {
      const userNumber = userNmb.replace('@c.us', '');

      // 1. Vérification des salutations
      const greetingResponse = await this.checkGreetings(prompt, userNumber);
      if (greetingResponse) return greetingResponse;

      // 2. Vérification des questions fréquentes
      const faqResponse = await this.checkFAQ(prompt);
      if (faqResponse) return faqResponse;

      // 3. Vérification des informations client/commande
      const orderResponse = await this.checkOrderInfo(prompt, userNumber);
      if (orderResponse) return orderResponse;

      // 4. Génération de réponse via OpenRouter
      return await this.generateAIResponse(prompt);

    } catch (error) {
      console.error('Error in generateResponse:', error);
      return this.getFallbackResponse();
    }
  }

  /**
   * Gère les salutations en arabe et français
   */
  static async checkGreetings(prompt, userNumber) {
    const lowerPrompt = prompt.toLowerCase();
    const greetings = {
      arabic: ['salam', 'سلام', 'مرحبا', 'marhaba'],
      french: ['bonjour', 'salut', 'coucou', 'hello', 'hi']
    };

    const isArabicGreeting = greetings.arabic.some(g => lowerPrompt.includes(g));
    const isFrenchGreeting = greetings.french.some(g => lowerPrompt.includes(g));

    if (isArabicGreeting || isFrenchGreeting) {
      let response = isArabicGreeting ? "السلام عليكم" : "Bonjour";

      if (userNumber) {
        const clientInfo = await Client.findOne({ customerPhone: userNumber }).lean();
        if (clientInfo?.customerName) {
          response += ` ${clientInfo.customerName}`;
        }
      }

      return response + "\n\nComment puis-je vous aider aujourd'hui ?";
    }

    return null;
  }

  /**
   * Vérifie si la question existe dans les FAQ
   */
  static async checkFAQ(prompt) {
    // Recherche exacte
    const exactMatch = await FAQ.findOne({ question: prompt }).lean();
    if (exactMatch) return exactMatch.answer;

    // Recherche approximative (pour questions similaires)
    const allFAQs = await FAQ.find().lean();
    const similarQuestion = allFAQs.find(faq =>
      this.isSimilarQuestion(prompt, faq.question)
    );

    return similarQuestion?.answer || null;
  }

  /**
   * Vérifie les informations de commande
   */
  static async checkOrderInfo(prompt, userNumber) {
    const lowerPrompt = prompt.toLowerCase();
    const orderKeywords = ['commande', 'livraison', 'colis', 'commamd', 'طلب', 'تتبع'];

    const isOrderRelated = orderKeywords.some(keyword => lowerPrompt.includes(keyword));
    if (!isOrderRelated || !userNumber) return null;

    // Trouver les commandes du client
    const confirmations = await Confirmer.find()
      .populate({
        path: 'clientId',
        match: { customerPhone: userNumber }
      })
      .populate('commandeId')
      .populate('produitId')
      .lean();

    if (!confirmations.length) {
      return "Je n'ai pas trouvé de commande associée à votre numéro. Voulez-vous vérifier ou créer une nouvelle commande ?";
    }

    // Formater les informations des commandes
    let response = "Voici vos commandes :\n\n";
    confirmations.forEach(conf => {
      if (conf.clientId) { // Vérifier que le client correspond
        response += `🔹 Référence: ${conf.reference}\n`;
        response += `📦 Produit: ${conf.produitId?.productName || 'Non spécifié'}\n`;
        response += `🔄 Statut: ${conf.commandeId?.status || 'Inconnu'}\n`;

        if (conf.commandeId?.shippedAt) {
          response += `🚚 Expédié le: ${new Date(conf.commandeId.shippedAt).toLocaleDateString()}\n`;
        }
        if (conf.commandeId?.deliveredAt) {
          response += `✅ Livré le: ${new Date(conf.commandeId.deliveredAt).toLocaleDateString()}\n`;
        }

        response += '\n';
      }
    });

    return response + "Pour plus d'informations sur une commande spécifique, veuillez me donner sa référence.";
  }

  /**
   * Génère une réponse via l'API OpenRouter
   */
  static async generateAIResponse(prompt) {
    try {
      const response = await axios.post(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          model: "openrouter/auto",
          messages: [
            {
              role: 'system',
              content: `
  Tu es Velya, un assistant virtuel intelligent, spécialisé dans le service client en e-commerce.
  Tu es amical(e), professionnel(le), et toujours prêt(e) à aider.
  Tu parles en français, arabe et anglais et tu réponds de manière concise et utile.

  Règles:
  1. Réponses concises et soit en arabe, français ou en anglais
  2. Pour questions techniques, demander plus de détails
  3. Pour suivis de commande, demander la référence
  5. Transférer à un humain si besoin

  Spécialités:
  - Informations produits
  - Suivi commandes
  - Politique retours
  - Questions fréquentes
              `.trim()
            },
            {
              role: 'user',
              content: `Question: ${prompt}\n\nRéponds en français sauf si la question est en arabe.`
            }
          ],
          temperature: 0.7,
          max_tokens: 150
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'HTTP-Referer': process.env.OPENROUTER_REFERER,
            'Content-Type': 'application/json',
            'X-Title': 'Velya Assistant'
          },
          timeout: 10000
        }
      );

      const content = response?.data?.choices?.[0]?.message?.content;
      if (!content) throw new Error("Réponse vide de l'API.");
      return this.postProcessResponse(content);
    } catch (error) {
      console.error('OpenRouter API Error:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      throw new Error('Désolé, je rencontre des difficultés techniques. Veuillez réessayer plus tard.');
    }
  }


  /**
   * Post-traite la réponse de l'IA pour l'améliorer
   */
  static postProcessResponse(response) {
    // Supprimer les balises HTML si présentes
    let cleaned = response.replace(/<[^>]*>?/gm, '');

    // Raccourcir les réponses trop longues
    if (cleaned.length > 300) {
      cleaned = cleaned.substring(0, 300) + '...';
    }

    // Ajouter une ponctuation si manquante
    if (!/[.!?]$/.test(cleaned)) {
      cleaned += '.';
    }

    return cleaned;
  }

  /**
   * Vérifie si deux questions sont similaires
   */
  static isSimilarQuestion(q1, q2, threshold = 0.7) {
    // Implémentation simplifiée de similarité textuelle
    const words1 = new Set(q1.toLowerCase().split(/\s+/));
    const words2 = new Set(q2.toLowerCase().split(/\s+/));

    const intersection = new Set([...words1].filter(w => words2.has(w)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size > threshold;
  }

  /**
   * Réponse de secours en cas d'erreur
   */
  static getFallbackResponse() {
    const fallbacks = [
      "Désolé, je n'ai pas pu traiter votre demande. Pouvez-vous reformuler ?",
      "Je rencontre quelques difficultés techniques. Pourriez-vous répéter votre question ?",
      "Un problème est survenu. Veuillez essayer à nouveau dans quelques instants.",
      "عفوا، لم أتمكن من معالجة طلبك. هل يمكنك إعادة الصياغة؟"
    ];

    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }
}

export default OpenRouterService;