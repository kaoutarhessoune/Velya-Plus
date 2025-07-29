import axiosPkg from 'axios';
const { default: axios } = axiosPkg;
import pRetry from 'p-retry';
import { franc } from 'franc';
import Sentiment from 'sentiment';
import natural from 'natural'; // For more advanced NLP tasks like Jaro-Winkler
import dotenv from 'dotenv'; // For environment variables

// Load environment variables
dotenv.config();

// Mongoose Models
import FAQ from '../models/faq.model.js';
import Client from '../models/Client.model.js';
import Commande from '../models/Commande.model.js';
import Confirmer from '../models/Confirmer.model.js';
import ProductExel from '../models/productExel.model.js';
import Produit from '../models/product.model.js';
import Chat from '../models/Chat.model.js';

// Initialize natural language processing tools
const { JaroWinklerDistance } = natural.JaroWinklerDistance;
const sentiment = new Sentiment();

class OpenRouterService {
    // OpenRouter API Configuration
    static OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
    static OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
    static OPENROUTER_MODEL = 'mistralai/mistral-7b-instruct:free'; // Example model, adjust as needed

    /**
     * Generates an intelligent response and saves the interaction.
     * @param {string} prompt - The user's message.
     * @param {string} userNmb - The user's phone number (e.g., '+2126xxxxxxxx@c.us').
     * @returns {Promise<string>} - The generated response.
     */
    static async generateResponse(prompt, userNmb) {
        try {
            // Validate inputs
            if (!prompt || !userNmb) {
                throw new Error('Prompt or user number is missing.');
            }

            const userNumber = userNmb.replace('@c.us', '');
            // Update to get the full dialect object
            const detectedLanguage = this.detectLanguageWithConfidence(prompt);
            const mainLanguage = detectedLanguage.language;
            // You can also use detectedLanguage.dialect if you pass it through
            const detectedDialect = detectedLanguage.dialect; 


            // 1. Check for greetings
            // Pass the detectedDialect to checkGreetings if it influences the greeting
            const greetingResponse = await this.checkGreetings(prompt, userNumber, mainLanguage, detectedDialect);
            if (greetingResponse) {
                await this.saveChatInteraction(userNmb, prompt, greetingResponse, mainLanguage, detectedDialect);
                return greetingResponse;
            }

            // 2. Check for frequently asked questions (multilingual and dialect-aware)
            const faqResponse = await this.checkFAQ(prompt, mainLanguage, detectedDialect);
            if (faqResponse) {
                await this.saveChatInteraction(userNmb, prompt, faqResponse, mainLanguage, detectedDialect);
                return faqResponse;
            }

            // 3. Check for client/order information (multilingual and dialect-aware)
            const orderResponse = await this.checkOrderInfo(prompt, userNumber, mainLanguage, detectedDialect);
            if (orderResponse) {
                await this.saveChatInteraction(userNmb, prompt, orderResponse, mainLanguage, detectedDialect);
                return orderResponse;
            }

            // 4. Check for product information (multilingual and dialect-aware)
            const productResponse = await this.checkProductInfo(prompt, userNumber, mainLanguage, detectedDialect);
            if (productResponse) {
                await this.saveChatInteraction(userNmb, prompt, productResponse, mainLanguage, detectedDialect);
                return productResponse;
            }

            // 5. Check for product recommendation requests (multilingual and dialect-aware)
            const recommendationResponse = await this.checkProductRecommendation(prompt, mainLanguage, detectedDialect);
            if (recommendationResponse) {
                await this.saveChatInteraction(userNmb, prompt, recommendationResponse, mainLanguage, detectedDialect);
                return recommendationResponse;
            }

            // 6. Generate AI response via OpenRouter in the detected language (and potentially dialect)
            const aiResponse = await this.generateAIResponse(prompt, mainLanguage, detectedDialect);
            await this.saveChatInteraction(userNmb, prompt, aiResponse, mainLanguage, detectedDialect);
            return aiResponse;

        } catch (error) {
            console.error('Error in generateResponse:', error.message);
            // Ensure fallback response is also dialect-aware if possible
            const fallback = this.getFallbackResponse(detectedLanguage.language || 'french', detectedLanguage.dialect);
            await this.saveChatInteraction(userNmb, prompt, fallback, detectedLanguage.language || 'french', detectedLanguage.dialect);
            return fallback;
        }
    }

    /**
     * Saves the chat interaction to the Chat collection.
     * @param {string} userNmb - User's phone number.
     * @param {string} prompt - User's message.
     * @param {string} response - Generated response.
     * @param {string} language - Main language of the interaction.
     * @param {string} [dialect] - Detected Arabic dialect (optional).
     */
    static async saveChatInteraction(userNmb, prompt, response, language, dialect = null) {
        try {
            const sentimentResult = this.analyzeSentiment(prompt);

            await Chat.create({
                user: userNmb,
                message: prompt,
                response,
                language,
                dialect, // Save the detected dialect
                sentiment: sentimentResult,
                timestamp: new Date()
            });
        } catch (error) {
            console.error('Error saving chat interaction:', {
                userNmb,
                prompt,
                response,
                message: error.message
            });
        }
    }

    /**
     * Detects the language and potentially the Arabic dialect of the prompt with a confidence level.
     * @param {string} prompt - User's message.
     * @returns {object} - {language: string, dialect: string|null, confidence: number}
     */
    static detectLanguageWithConfidence(prompt) {
        try {
            const cleanedPrompt = prompt.replace(/[^\p{L}\p{N}\s]/gu, '').trim(); // Supports Unicode letters and numbers
            const lowerPrompt = cleanedPrompt.toLowerCase();

            // Prioritize quick checks for common greetings and short phrases
            if (lowerPrompt.length <= 5) {
                if (/(salut|bonjour|hello|hi|coucou|bonsoir|bjr|slt)/i.test(lowerPrompt)) return { language: 'french', dialect: null, confidence: 1 };
                if (/(salam|marhaba|ahlan|السلام عليكم|صباح الخير|مساء الخير)/i.test(lowerPrompt)) return { language: 'arabic', dialect: 'standard', confidence: 1 };
                if (/(hi|hello|hey|good morning|good afternoon|good evening)/i.test(lowerPrompt)) return { language: 'english', dialect: null, confidence: 1 };
            }

            // --- Dialect Detection (Heuristic) ---
            let detectedDialect = null;
            let dialectConfidence = 0;

            // Keywords for Moroccan Arabic (Darija)
            const darijaKeywords = [
                'kif dayr', 'labas', 'chnou khbarek', 'wa nari', 'daba', 'ghir', 'hchouma',
                'zwina', 'bezzaf', 'chhal', 'fin', 'ach mn', 'drari', 'lbenat', 'magana',
                'ach katdir', 'ach bghiti', 'bghit', 'wach', 'fayn', 'mabrouk', 'bsaha',
                'lah yhfdek', 'inchaallah', 'baraka allah fik', 'wesh', 'kayn', 'makaynch'
            ];
            // Check for Darija
            if (darijaKeywords.some(keyword => lowerPrompt.includes(keyword))) {
                detectedDialect = 'darija';
                dialectConfidence = 0.8; // High confidence if specific Darija keywords are present
            }

            // Keywords for Gulf Arabic (Khaliji) - Example, expand as needed
            const khalijiKeywords = [
                'shlonik', 'ya3ni', 'lesh', 'eshlon', 'hatha', 'matha', 'wayn', 'cham',
                'shino', 'shlon', 'ya allah', 'habibi', 'inshallah', 'yalla'
            ];
            // Check for Khaliji (only if not already detected as Darija with high confidence)
            if (!detectedDialect || dialectConfidence < 0.9) { // Avoid overwriting high confidence Darija
                if (khalijiKeywords.some(keyword => lowerPrompt.includes(keyword))) {
                    detectedDialect = 'khaliji';
                    dialectConfidence = 0.7; // Lower confidence as keywords might overlap with MSA
                }
            }
            // --- End Dialect Detection ---

            // Use franc for broader language detection if no strong dialect match
            const langCode = franc(cleanedPrompt, {
                only: ['ara', 'fra', 'eng'],
                minLength: 3 // Minimum length for franc to be effective
            });

            const mainLanguage = this.mapLanguageCode(langCode);

            // If franc detects Arabic but no specific dialect was strongly identified, default to standard Arabic
            if (mainLanguage === 'arabic' && !detectedDialect) {
                detectedDialect = 'standard';
            }

            // Combine franc's language detection with dialect detection
            return {
                language: mainLanguage,
                dialect: detectedDialect,
                confidence: (mainLanguage === 'arabic' && detectedDialect) ? dialectConfidence : 0.9 // Adjust confidence based on dialect detection
            };

        } catch (error) {
            console.warn('Language detection failed, defaulting to French:', error.message);
            return { language: 'french', dialect: null, confidence: 0.5 }; // Default to French with lower confidence
        }
    }

    /**
     * Maps franc language codes to full names.
     * @param {string} code - Language code from franc.
     * @returns {string} - Full language name.
     */
    static mapLanguageCode(code) {
        const map = {
            'ara': 'arabic',
            'fra': 'french',
            'eng': 'english'
        };
        return map[code] || 'french'; // Default to french if unknown
    }

    /**
     * Analyzes the sentiment of the prompt.
     * @param {string} prompt - User's message.
     * @returns {string} - 'positive', 'negative', or 'neutral'.
     */
    static analyzeSentiment(prompt) {
        try {
            const result = sentiment.analyze(prompt);
            if (result.score > 0.5) return 'positive';
            if (result.score < -0.5) return 'negative';
            return 'neutral';
        } catch (error) {
            console.error('Error analyzing sentiment, defaulting to neutral:', error.message);
            return 'neutral';
        }
    }

    /**
     * Handles greetings based on the detected language and dialect.
     * @param {string} prompt - User's message.
     * @param {string} userNumber - User's phone number (without @c.us).
     * @param {string} mainLanguage - Main language of the interaction.
     * @param {string} [dialect] - Detected Arabic dialect (optional).
     * @returns {Promise<string|null>} - Greeting response or null if not a greeting.
     */
    static async checkGreetings(prompt, userNumber, mainLanguage = 'arabic', dialect = null) {
        const cleanedPrompt = prompt.replace(/[^\p{L}\p{N}\s]/gu, '').trim().toLowerCase();

        const greetingPatterns = {
            arabic: /(salam|slm|سلام|مرحبا|marhaba|السلام عليكم|اهلا|أهلا|هلا|صباح الخير|مساء الخير)/i,
            darija: /(kif dayr|labas|chnou khbarek|salam alikoum)/i, // Specific Darija greetings
            khaliji: /(shlonik|marhaba ya halat|hala w ghala)/i, // Specific Khaliji greetings
            french: /(bonjour|salut|coucou|hello|hi|bonsoir|bjr|slt)/i,
            english: /(hello|hi|hey|good morning|good afternoon|good evening)/i
        };

        let isGreeting = false;
        let responseLang = mainLanguage;

        // Check for specific dialect greetings first if dialect is known
        if (dialect === 'darija' && greetingPatterns.darija.test(cleanedPrompt)) {
            isGreeting = true;
            responseLang = 'darija';
        } else if (dialect === 'khaliji' && greetingPatterns.khaliji.test(cleanedPrompt)) {
            isGreeting = true;
            responseLang = 'khaliji';
        } else if (greetingPatterns.arabic.test(cleanedPrompt)) { // Fallback to general Arabic
            isGreeting = true;
            responseLang = 'arabic';
        } else if (greetingPatterns.french.test(cleanedPrompt)) {
            isGreeting = true;
            responseLang = 'french';
        } else if (greetingPatterns.english.test(cleanedPrompt)) {
            isGreeting = true;
            responseLang = 'english';
        }

        if (!isGreeting) return null;

        const now = new Date();
        const hour = now.getHours();

        const responses = {
            arabic: {
                morning: 'صباح الخير 🌟',
                day: 'مرحبا 👋',
                evening: 'مساء الخير 🌟',
                default: 'مرحبا 👋'
            },
            darija: { // Specific Darija responses
                morning: 'صباح الخير 🌟 كيف صبحتو؟',
                day: 'أهلًا 👋 كيف داير/دايرة؟',
                evening: 'مساء الخير 🌟 كلشي مزيان؟',
                default: 'أهلًا 👋'
            },
            khaliji: { // Specific Khaliji responses
                morning: 'صباح الخير 🌟 وشلونك؟',
                day: 'مرحباً 👋 شلونك طيب؟',
                evening: 'مساء الخير 🌟 كيف الحال؟',
                default: 'مرحباً 👋'
            },
            french: {
                morning: 'Bonjour 👋',
                day: 'Bonjour 👋',
                evening: 'Bonsoir 👋',
                default: 'Bonjour 👋'
            },
            english: {
                morning: 'Good morning 😊',
                day: 'Hello 👋',
                evening: 'Good evening 😊',
                default: 'Hello 👋'
            }
        };

        let timeBasedGreeting = (responses[responseLang] || responses.arabic).default;
        if (hour >= 5 && hour < 12) timeBasedGreeting = (responses[responseLang] || responses.arabic).morning;
        else if (hour >= 12 && hour < 18) timeBasedGreeting = (responses[responseLang] || responses.arabic).day;
        else timeBasedGreeting = (responses[responseLang] || responses.arabic).evening;

        // Add name if available
        if (userNumber) {
            try {
                const clientInfo = await Client.findOne({ customerPhone: userNumber }).lean();
                if (clientInfo?.customerName) {
                    timeBasedGreeting += responseLang === 'arabic' || responseLang === 'darija' || responseLang === 'khaliji'
                        ? ` ${clientInfo.customerName}`
                        : ` ${clientInfo.customerName}`;
                }
            } catch (error) {
                console.error('Error fetching client info for greeting:', error);
            }
        }

        const followUpQuestion = {
            arabic: '\n\nكيف يمكنني مساعدتك اليوم؟',
            darija: '\n\nكي نقدر نعاونك اليوم؟', // Darija follow-up
            khaliji: '\n\nشلون أقدر أساعدك اليوم؟', // Khaliji follow-up
            french: '\n\nComment puis-je vous aider aujourd\'hui ?',
            english: '\n\nHow can I help you today?'
        }[responseLang];

        return timeBasedGreeting + (followUpQuestion || responses.arabic.default + '\n\nكيف يمكنني مساعدتك اليوم؟'); // Fallback for follow-up
    }

    /**
     * Checks if the question exists in FAQs (multilingual and dialect-aware version).
     * @param {string} prompt - User's message.
     * @param {string} mainLanguage - Main language of the interaction.
     * @param {string} [dialect] - Detected Arabic dialect (optional).
     * @returns {Promise<string|null>} - FAQ answer or null.
     */
    static async checkFAQ(prompt, mainLanguage = 'arabic', dialect = null) {
        try {
            const normalizedPrompt = prompt.toLowerCase().trim();

            // Prioritize searching with specific dialect if detected
            let queryLanguage = mainLanguage;
            if (mainLanguage === 'arabic' && dialect) {
                // If a specific Arabic dialect is detected, try to find FAQs for that dialect first
                // You would need to store FAQs with a 'dialect' field in your database.
                // For now, we'll try matching with 'dialect' or fallback to 'arabic'
                queryLanguage = dialect; 
            }

            // Search for exact match or keyword match in the detected language/dialect
            let faqEntry = await FAQ.findOne({
                $and: [
                    { language: queryLanguage }, // Use the specific dialect if available
                    {
                        $or: [
                            { question: { $regex: `^${normalizedPrompt}$`, $options: 'i' } },
                            { keywords: { $in: normalizedPrompt.split(/\s+/) } }
                        ]
                    }
                ]
            }).lean();

            // If no match with specific dialect, try general 'arabic' FAQs
            if (!faqEntry && mainLanguage === 'arabic' && dialect && queryLanguage !== 'arabic') {
                faqEntry = await FAQ.findOne({
                    $and: [
                        { language: 'arabic' }, // Fallback to general Arabic
                        {
                            $or: [
                                { question: { $regex: `^${normalizedPrompt}$`, $options: 'i' } },
                                { keywords: { $in: normalizedPrompt.split(/\s+/) } }
                            ]
                        }
                    ]
                }).lean();
            }

            if (faqEntry) return faqEntry.answer;

            // If no direct match, search for similar questions
            // Fetch FAQs for the detected dialect first, then fallback to general arabic if needed
            let allFAQs = await FAQ.find({ language: queryLanguage }).lean();
            if (allFAQs.length === 0 && mainLanguage === 'arabic' && queryLanguage !== 'arabic') {
                allFAQs = await FAQ.find({ language: 'arabic' }).lean();
            }


            let bestMatch = null;
            let highestSimilarity = 0.6; // Threshold for similarity (Jaro-Winkler)

            for (const faq of allFAQs) {
                const similarity = JaroWinklerDistance(normalizedPrompt, faq.question.toLowerCase());
                if (similarity > highestSimilarity) {
                    highestSimilarity = similarity;
                    bestMatch = faq;
                }
            }

            if (bestMatch) {
                return bestMatch.answer;
            }

            return null;
        } catch (error) {
            console.error('Error in checkFAQ:', error);
            return null;
        }
    }

    /**
     * Checks client and order information (multilingual and dialect-aware version).
     * @param {string} prompt - User's message.
     * @param {string} userNumber - User's phone number (without @c.us).
     * @param {string} mainLanguage - Main language of the interaction.
     * @param {string} [dialect] - Detected Arabic dialect (optional).
     * @returns {Promise<string|null>} - Order information response or null.
     */
    static async checkOrderInfo(prompt, userNumber, mainLanguage = 'arabic', dialect = null) {
        const cleanedPrompt = prompt.toLowerCase();

        const orderKeywords = {
            arabic: ['طلب', 'تتبع', 'شحنة', 'توصيل', 'حالة الطلب', 'رقم التتبع', 'طلبياتي', 'متى ستصل'],
            darija: ['comanda', 'talab', 'lvrison', 'zwina', 'tracking', 'statut', 'merbaya', 'imta ghadi twsel'], // Darija keywords
            khaliji: ['talab', 'elamaniya', 'tawsel', 'halat el talab', 'raqam el tabaa', 'talabati', 'mata sa tasel'], // Khaliji keywords
            french: ['commande', 'livraison', 'colis', 'suivi', 'statut', 'numéro de suivi', 'mes commandes', 'quand sera livrée'],
            english: ['order', 'delivery', 'package', 'tracking', 'status', 'shipment', 'my orders', 'when will it arrive']
        };

        // Determine which set of keywords to use
        const currentOrderKeywords = (mainLanguage === 'arabic' && dialect && orderKeywords[dialect])
            ? orderKeywords[dialect] : orderKeywords[mainLanguage];

        const isOrderRelated = currentOrderKeywords?.some(keyword =>
            cleanedPrompt.includes(keyword)
        ) || false;

        if (!isOrderRelated || !userNumber) return null;

        try {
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
                { $match: { 'client.customerPhone': userNumber } },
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
                    $lookup: {
                        from: 'produits',
                        localField: 'produitId',
                        foreignField: '_id',
                        as: 'produit'
                    }
                },
                { $unwind: '$produit' },
                { $sort: { 'commande.createdAt': -1 } }
            ]);

            if (!orders.length) {
                const noOrderResponses = {
                    arabic: [
                        "لم أتمكن من العثور على أي طلبات مرتبطة برقمك. هل ترغب في إنشاء طلب جديد؟",
                        "لا توجد أي طلبات مسجلة لهذا الرقم. هل تحتاج مساعدة في إتمام عملية شراء؟",
                        "يبدو أنه ليس لديك أي طلبات نشطة. هل تريد استعراض منتجاتنا المتاحة؟"
                    ],
                    darija: [ // Darija no order responses
                        "ما لقيت حتى كوموندا مربوطة بنمرتك. بغيتي تصاوب كوموندا جديدة؟",
                        "ما كاين حتى كوموندا مسجلة لهاد النمرة. واش بغيتي نعاونك دير شي شراء؟",
                        "باين ما عندك حتى كوموندا دابا. واش بغيتي تشوف المنتجات اللي عندنا؟"
                    ],
                    khaliji: [ // Khaliji no order responses
                        "لم أجد أي طلبات مرتبطة برقمك. هل ترغب بإنشاء طلب جديد؟",
                        "لا توجد طلبات مسجلة لهذا الرقم. هل تحتاج مساعدة لإتمام عملية شراء؟",
                        "يبدو أن ليس لديك أي طلبات حالية. هل تريد تصفح منتجاتنا المتوفرة؟"
                    ],
                    french: [
                        "Je n'ai pas trouvé de commande associée à votre numéro. Souhaitez-vous créer une nouvelle commande ?",
                        "Aucune commande trouvée pour votre numéro. Voulez-vous que je vous aide à passer une nouvelle commande ?",
                        "Il semble que vous n'avez pas de commande en cours. Puis-je vous aider avec nos produits disponibles ?"
                    ],
                    english: [
                        "I couldn't find any orders associated with your number. Would you like to place a new order?",
                        "No orders found for your number. Can I help you create a new order?",
                        "It seems you don't have any active orders. Would you like to browse our available products?"
                    ]
                };
                const chosenLang = (mainLanguage === 'arabic' && dialect && noOrderResponses[dialect])
                    ? dialect : mainLanguage;
                return noOrderResponses[chosenLang][Math.floor(Math.random() * noOrderResponses[chosenLang].length)];
            }

            const statusKeywords = {
                arabic: ['حالة', 'تتبع', 'توصيل', 'وصل', 'استلمت'],
                darija: ['statut', 'suivi', 'twsel', 'wsel', 't9diti'], // Darija status keywords
                khaliji: ['hala', 'tabaa', 'tawsel', 'wosool', 'estalamt'], // Khaliji status keywords
                french: ['statut', 'suivi', 'livraison', 'reçu', 'arrivé'],
                english: ['status', 'tracking', 'delivery', 'received', 'arrived']
            };

            const currentStatusKeywords = (mainLanguage === 'arabic' && dialect && statusKeywords[dialect])
                ? statusKeywords[dialect] : statusKeywords[mainLanguage];

            const isStatusRequest = currentStatusKeywords?.some(keyword =>
                cleanedPrompt.includes(keyword)
            ) || false;

            if (isStatusRequest) {
                const refPatterns = {
                    arabic: /(?:رقم|رمز|الطلب)\s*(\w+)/i,
                    darija: /(?:referenc|ref|comanda|numra dial comanda)\s*(\w+)/i, // Darija ref patterns
                    khaliji: /(?:raqam|ramz|talab)\s*(\w+)/i, // Khaliji ref patterns
                    french: /(?:référence|ref|commande|statut de la commande)\s*(\w+)/i,
                    english: /(?:reference|ref|order)\s*(\w+)/i
                };

                const currentRefPattern = (mainLanguage === 'arabic' && dialect && refPatterns[dialect])
                    ? refPatterns[dialect] : refPatterns[mainLanguage];

                const refMatch = prompt.match(currentRefPattern || refPatterns.arabic);

                if (refMatch) {
                    const ref = refMatch[1];
                    const specificOrder = orders.find(o => o.reference && o.reference.includes(ref));

                    if (specificOrder) {
                        const statusMaps = {
                            arabic: {
                                'assigned': '🛠️ قيد التحضير',
                                'delivered': '✅ تم التوصيل',
                                'new': '🆕 جديد',
                                'out of stock': '⛔ نفذ من المخزن',
                                'pending': '⏳ قيد الانتظار',
                                'return': '↩️ استرجاع',
                                'shipped': '🚚 تم الشحن',
                                'canceled': '❌ ألغيت'
                            },
                            darija: { // Darija status maps
                                'assigned': '🛠️ كيوجدوها',
                                'delivered': '✅ توصلات',
                                'new': '🆕 جديدة',
                                'out of stock': '⛔ سالا من الستوك',
                                'pending': '⏳ باقا كتسنى',
                                'return': '↩️ ترجعات',
                                'shipped': '🚚 تصيفطات',
                                'canceled': '❌ تلغات'
                            },
                            khaliji: { // Khaliji status maps
                                'assigned': '🛠️ قيد التجهيز',
                                'delivered': '✅ تم التوصيل',
                                'new': '🆕 جديد',
                                'out of stock': '⛔ نفذ المخزون',
                                'pending': '⏳ قيد الانتظار',
                                'return': '↩️ مرتجعة',
                                'shipped': '🚚 تم الشحن',
                                'canceled': '❌ ملغاة'
                            },
                            french: {
                                'assigned': '🛠️ En préparation',
                                'delivered': '✅ Livré',
                                'new': '🆕 Nouveau',
                                'out of stock': '⛔ Rupture de stock',
                                'pending': '⏳ En attente',
                                'return': '↩️ Retour',
                                'shipped': '🚚 Expédié',
                                'canceled': '❌ Annulé'
                            },
                            english: {
                                'assigned': '🛠️ In preparation',
                                'delivered': '✅ Delivered',
                                'new': '🆕 New',
                                'out of stock': '⛔ Out of stock',
                                'pending': '⏳ Pending',
                                'return': '↩️ Return',
                                'shipped': '🚚 Shipped',
                                'canceled': '❌ Canceled'
                            }
                        };

                        const selectedStatusMap = (mainLanguage === 'arabic' && dialect && statusMaps[dialect])
                            ? statusMaps[dialect] : statusMaps[mainLanguage];

                        const currentStatus = selectedStatusMap[specificOrder.commande.status?.toLowerCase()] || '🔄 En traitement';

                        let response = {
                            arabic: `📦 حالة الطلب *${specificOrder.reference}*:\n\n`,
                            darija: `📦 ستاتيو د الكوموندا *${specificOrder.reference}*:\n\n`,
                            khaliji: `📦 حالة طلب *${specificOrder.reference}*:\n\n`,
                            french: `📦 Statut de la commande *${specificOrder.reference}*:\n\n`,
                            english: `📦 Status of order *${specificOrder.reference}*:\n\n`
                        }[mainLanguage === 'arabic' && dialect && statusMaps[dialect] ? dialect : mainLanguage];

                        response += `${currentStatus}\n`;

                        const dateFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
                        const formatter = new Intl.DateTimeFormat(
                            mainLanguage === 'arabic' ? 'ar-MA' : mainLanguage === 'french' ? 'fr-FR' : 'en-US',
                            dateFormatOptions
                        );

                        if (specificOrder.commande.shippedAt) {
                            response += {
                                arabic: `📅 تاريخ الشحن: ${formatter.format(new Date(specificOrder.commande.shippedAt))}\n`,
                                darija: `📅 تاريخ الشحن: ${formatter.format(new Date(specificOrder.commande.shippedAt))}\n`,
                                khaliji: `📅 تاريخ الشحن: ${formatter.format(new Date(specificOrder.commande.shippedAt))}\n`,
                                french: `📅 Date d'expédition: ${formatter.format(new Date(specificOrder.commande.shippedAt))}\n`,
                                english: `📅 Shipping date: ${formatter.format(new Date(specificOrder.commande.shippedAt))}\n`
                            }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                        }

                        if (specificOrder.commande.deliveredAt) {
                            response += {
                                arabic: `🏡 تاريخ التسليم: ${formatter.format(new Date(specificOrder.commande.deliveredAt))}\n`,
                                darija: `🏡 تاريخ التسليم: ${formatter.format(new Date(specificOrder.commande.deliveredAt))}\n`,
                                khaliji: `🏡 تاريخ التسليم: ${formatter.format(new Date(specificOrder.commande.deliveredAt))}\n`,
                                french: `🏡 Date de livraison: ${formatter.format(new Date(specificOrder.commande.deliveredAt))}\n`,
                                english: `🏡 Delivery date: ${formatter.format(new Date(specificOrder.commande.deliveredAt))}\n`
                            }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                        }

                        if (specificOrder.commande.trackingNumber) {
                            response += {
                                arabic: `📦 رقم التتبع: ${specificOrder.commande.trackingNumber}\n`,
                                darija: `📦 نمرة التتبع: ${specificOrder.commande.trackingNumber}\n`,
                                khaliji: `📦 رقم التتبع: ${specificOrder.commande.trackingNumber}\n`,
                                french: `📦 Numéro de suivi: ${specificOrder.commande.trackingNumber}\n`,
                                english: `📦 Tracking number: ${specificOrder.commande.trackingNumber}\n`
                            }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                        }

                        response += {
                            arabic: '\nهل تحتاج إلى مزيد من المعلومات حول هذه الطلبية؟',
                            darija: '\nواش بغيتي تعرفي كثر على هاد الكوموندا؟',
                            khaliji: '\nهل تحتاج إلى المزيد من المعلومات حول هذا الطلب؟',
                            french: '\nBesoin de plus d\'informations sur cette commande ?',
                            english: '\nDo you need more information about this order?'
                        }[mainLanguage === 'arabic' && dialect && statusMaps[dialect] ? dialect : mainLanguage];

                        return response;
                    } else {
                        const notFoundResponses = {
                            arabic: `لم أجد طلبية بالمرجع *${ref}*. هل يمكنك التحقق من الرقم والمحاولة مرة أخرى؟`,
                            darija: `ما لقيت حتى كوموندا بالمرجع *${ref}*. واش تقدر تعاود تأكد من النمرة وتعاود تجرّب؟`,
                            khaliji: `لم أجد طلب بالمرجع *${ref}*. هل يمكنك التحقق من الرقم والمحاولة مرة أخرى؟`,
                            french: `Je n'ai pas trouvé de commande avec la référence *${ref}*. Pouvez-vous vérifier le numéro et réessayer ?`,
                            english: `I couldn't find an order with reference *${ref}*. Can you check the number and try again?`
                        };
                        const chosenLang = (mainLanguage === 'arabic' && dialect && notFoundResponses[dialect])
                            ? dialect : mainLanguage;
                        return notFoundResponses[chosenLang];
                    }
                }
            }

            // General response with list of orders
            const responseHeaders = {
                arabic: `📦 لديك ${orders.length} طلبية مسجلة:\n\n`,
                darija: `📦 عندك ${orders.length} كوموندا مسجلة:\n\n`,
                khaliji: `📦 لديك ${orders.length} طلب مسجل:\n\n`,
                french: `📦 Vous avez ${orders.length} commande(s) enregistrée(s) :\n\n`,
                english: `📦 You have ${orders.length} order(s) registered:\n\n`
            };

            let response = responseHeaders[mainLanguage === 'arabic' && dialect && responseHeaders[dialect] ? dialect : mainLanguage];

            orders.slice(0, 3).forEach((order, index) => {
                const statusMaps = {
                    arabic: {
                        'assigned': '🛠️ قيد التحضير',
                        'delivered': '✅ تم التوصيل',
                        'new': '🆕 جديد',
                        'out of stock': '⛔ نفذ من المخزن',
                        'pending': '⏳ قيد الانتظار',
                        'return': '↩️ استرجاع',
                        'shipped': '🚚 تم الشحن',
                        'canceled': '❌ ألغيت'
                    },
                    darija: {
                        'assigned': '🛠️ كيوجدوها',
                        'delivered': '✅ توصلات',
                        'new': '🆕 جديدة',
                        'out of stock': '⛔ سالا من الستوك',
                        'pending': '⏳ باقا كتسنى',
                        'return': '↩️ ترجعات',
                        'shipped': '🚚 تصيفطات',
                        'canceled': '❌ تلغات'
                    },
                    khaliji: {
                        'assigned': '🛠️ قيد التجهيز',
                        'delivered': '✅ تم التوصيل',
                        'new': '🆕 جديد',
                        'out of stock': '⛔ نفذ المخزون',
                        'pending': '⏳ قيد الانتظار',
                        'return': '↩️ مرتجعة',
                        'shipped': '🚚 تم الشحن',
                        'canceled': '❌ ملغاة'
                    },
                    french: {
                        'assigned': '🛠️ En préparation',
                        'delivered': '✅ Livré',
                        'new': '🆕 Nouveau',
                        'out of stock': '⛔ Rupture de stock',
                        'pending': '⏳ En attente',
                        'return': '↩️ Retour',
                        'shipped': '🚚 Expédié',
                        'canceled': '❌ Annulé'
                    },
                    english: {
                        'assigned': '🛠️ In preparation',
                        'delivered': '✅ Delivered',
                        'new': '🆕 New',
                        'out of stock': '⛔ Out of stock',
                        'pending': '⏳ Pending',
                        'return': '↩️ Return',
                        'shipped': '🚚 Shipped',
                        'canceled': '❌ Canceled'
                    }
                };
                const selectedStatusMap = (mainLanguage === 'arabic' && dialect && statusMaps[dialect])
                    ? statusMaps[dialect] : statusMaps[mainLanguage];
                const statusEmoji = selectedStatusMap[order.commande.status?.toLowerCase()] || '🔄';

                response += {
                    arabic: `🔹 الطلبية #${index + 1}: *${order.reference}*\n`,
                    darija: `🔹 الكوموندا #${index + 1}: *${order.reference}*\n`,
                    khaliji: `🔹 الطلب #${index + 1}: *${order.reference}*\n`,
                    french: `🔹 Commande #${index + 1}: *${order.reference}*\n`,
                    english: `🔹 Order #${index + 1}: *${order.reference}*\n`
                }[mainLanguage === 'arabic' && dialect && statusMaps[dialect] ? dialect : mainLanguage];

                response += {
                    arabic: `  🎁 المنتج: ${order.produit.productName || 'غير محدد'}\n`,
                    darija: `  🎁 المنتوج: ${order.produit.productName || 'ما معروفش'}\n`,
                    khaliji: `  🎁 المنتج: ${order.produit.productName || 'غير محدد'}\n`,
                    french: `  🎁 Produit: ${order.produit.productName || 'Non spécifié'}\n`,
                    english: `  🎁 Product: ${order.produit.productName || 'Not specified'}\n`
                }[mainLanguage === 'arabic' && dialect && statusMaps[dialect] ? dialect : mainLanguage];

                response += {
                    arabic: `  الحالة: ${statusEmoji} ${order.commande.status || 'قيد المعالجة'}\n`,
                    darija: `  الحالة: ${statusEmoji} ${order.commande.status || 'ف طور التجهيز'}\n`,
                    khaliji: `  الحالة: ${statusEmoji} ${order.commande.status || 'قيد المعالجة'}\n`,
                    french: `  Statut: ${statusEmoji} ${order.commande.status || 'En traitement'}\n`,
                    english: `  Status: ${statusEmoji} ${order.commande.status || 'Processing'}\n`
                }[mainLanguage === 'arabic' && dialect && statusMaps[dialect] ? dialect : mainLanguage];

                const dateFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
                const formatter = new Intl.DateTimeFormat(
                    mainLanguage === 'arabic' ? 'ar-MA' : mainLanguage === 'french' ? 'fr-FR' : 'en-US',
                    dateFormatOptions
                );

                if (order.commande.shippedAt) {
                    response += {
                        arabic: `  📅 تاريخ الشحن: ${formatter.format(new Date(order.commande.shippedAt))}\n`,
                        darija: `  📅 تاريخ الشحن: ${formatter.format(new Date(order.commande.shippedAt))}\n`,
                        khaliji: `  📅 تاريخ الشحن: ${formatter.format(new Date(order.commande.shippedAt))}\n`,
                        french: `  📅 Expédiée le: ${formatter.format(new Date(order.commande.shippedAt))}\n`,
                        english: `  📅 Shipped on: ${formatter.format(new Date(order.commande.shippedAt))}\n`
                    }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                }

                if (order.commande.deliveredAt) {
                    response += {
                        arabic: `  🏡 تاريخ التسليم: ${formatter.format(new Date(order.commande.deliveredAt))}\n`,
                        darija: `  🏡 تاريخ التسليم: ${formatter.format(new Date(order.commande.deliveredAt))}\n`,
                        khaliji: `  🏡 تاريخ التسليم: ${formatter.format(new Date(order.commande.deliveredAt))}\n`,
                        french: `  🏡 Livrée le: ${formatter.format(new Date(order.commande.deliveredAt))}\n`,
                        english: `  🏡 Delivered on: ${formatter.format(new Date(order.commande.deliveredAt))}\n`
                    }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                }
                response += '\n';
            });

            if (orders.length > 3) {
                response += {
                    arabic: `ℹ️ يوجد ${orders.length - 3} طلبات إضافية. يرجى تقديم المرجع لمزيد من التفاصيل.\n\n`,
                    darija: `ℹ️ كاينة ${orders.length - 3} كوموندا أخرى ما تافيشاتش. عطيني المرجع باش تشوف التفاصيل.\n\n`,
                    khaliji: `ℹ️ يوجد ${orders.length - 3} طلبات إضافية. يرجى تقديم المرجع لمزيد من التفاصيل.\n\n`,
                    french: `ℹ️ Plus ${orders.length - 3} commande(s) non affichée(s). Dites-moi une référence pour plus de détails.\n\n`,
                    english: `ℹ️ ${orders.length - 3} more order(s) not shown. Please provide a reference for details.\n\n`
                }[mainLanguage === 'arabic' && dialect && responseHeaders[dialect] ? dialect : mainLanguage];
            }

            const suggestions = {
                arabic: [
                    "لمزيد من المعلومات حول طلبية محددة، يرجى تقديم رقم المرجع.",
                    "هل تحتاج مساعدة بخصوص إحدى هذه الطلبيات؟ فقط أخبرني أي واحدة!",
                    "إذا كان لديك أي استفسار حول حالة الطلب، أنا هنا لمساعدتك."
                ],
                darija: [
                    "باش تعرف كثر على شي كوموندا معينة، عافاك عطيني النمرة ديالها.",
                    "واش خاصك شي مساعدة بخصوص شي كوموندا من هادو؟ قول ليا غير شكون هي!",
                    "إذا كان عندك أي سؤال على ستاتيو ديال شي كوموندا، أنا هنا باش نعاونك."
                ],
                khaliji: [
                    "للمزيد من المعلومات حول طلب محدد، يرجى تزويدنا برقم المرجع.",
                    "هل تحتاج مساعدة بشأن أي من هذه الطلبات؟ فقط أخبرني أي واحدة!",
                    "إذا كان لديك أي استفسار حول حالة الطلب، أنا هنا للمساعدة."
                ],
                french: [
                    "Pour plus d'informations sur une commande spécifique, veuillez me donner sa référence.",
                    "Besoin d'aide avec l'une de ces commandes ? Dites-moi simplement laquelle !",
                    "Si vous avez des questions sur le statut d'une commande, je suis là pour aider."
                ],
                english: [
                    "For more information about a specific order, please provide its reference.",
                    "Need help with one of these orders? Just tell me which one!",
                    "If you have any questions about order status, I'm here to help."
                ]
            };

            const chosenLang = (mainLanguage === 'arabic' && dialect && suggestions[dialect])
                ? dialect : mainLanguage;

            return response + suggestions[chosenLang][Math.floor(Math.random() * suggestions[chosenLang].length)];

        } catch (error) {
            console.error('Error in checkOrderInfo:', error);
            return null;
        }
    }

    /**
     * Checks product information (multilingual and dialect-aware version).
     * @param {string} prompt - User's message.
     * @param {string} userNumber - User's phone number (without @c.us).
     * @param {string} mainLanguage - Main language of the interaction.
     * @param {string} [dialect] - Detected Arabic dialect (optional).
     * @returns {Promise<string|null>} - Product information response or null.
     */
    static async checkProductInfo(prompt, userNumber, mainLanguage = 'arabic', dialect = null) {
        const cleanedPrompt = prompt.toLowerCase();

        const productKeywords = {
            arabic: ['منتج', 'كمية', 'إجمالي', 'كيفية', 'استخدام', 'وصف', 'مواصفات', 'سعر', 'عن المنتج', 'تفاصيل'],
            darija: ['prodwi', 'prodawi', 'kmiya', 'totale', 'kifach nsta3ml', 'wsf', 'mowassafat', 'taman', '3la lprodwi', 'tafasil'], // Darija keywords
            khaliji: ['muntaj', 'kammiya', 'ijmali', 'kayfiyat istikhdam', 'wasf', 'mawasefat', 'seer', 'an al muntaj', 'tafaseel'], // Khaliji keywords
            french: ['produit', 'quantité', 'total', 'utiliser', 'comment', 'description', 'spécification', 'prix', 'à propos du produit', 'détails'],
            english: ['product', 'quantity', 'total', 'use', 'how', 'description', 'specification', 'price', 'about product', 'details']
        };

        const currentProductKeywords = (mainLanguage === 'arabic' && dialect && productKeywords[dialect])
            ? productKeywords[dialect] : productKeywords[mainLanguage];

        const isProductRelated = currentProductKeywords?.some(keyword =>
            cleanedPrompt.includes(keyword)
        ) || false;

        if (!isProductRelated) return null;

        // Check for quantity/purchase history requests
        const quantityKeywords = {
            arabic: ['كمية', 'إجمالي', 'كمية المطلوبة', 'كمية الطلب', 'كمية المنتجات', 'كمية المنتجات المطلوبة', 'كم اشتريت'],
            darija: ['kmiya', 'totale', 'chhal mn haja', 'chhal tlabt', 'chhal chefrit'], // Darija quantity keywords
            khaliji: ['kammiya', 'ijmali', 'kammiyat almatlouba', 'kammiyat al talab', 'kam ishtarayt'], // Khaliji quantity keywords
            french: ['quantité', 'quantité commandée', 'total', 'total commandé', 'combien de', 'combien de produits', 'combien j\'ai acheté'],
            english: ['quantity', 'total', 'how many', 'how many products', 'ordered quantity', 'how much I bought']
        };

        const currentQuantityKeywords = (mainLanguage === 'arabic' && dialect && quantityKeywords[dialect])
            ? quantityKeywords[dialect] : quantityKeywords[mainLanguage];

        const isQuantityRequest = currentQuantityKeywords?.some(keyword =>
            cleanedPrompt.includes(keyword)
        ) || false;

        if (userNumber && isQuantityRequest) {
            try {
                const confirmations = await Confirmer.aggregate([
                    {
                        $lookup: {
                            from: 'clients',
                            localField: 'clientId',
                            foreignField: '_id',
                            as: 'client'
                        }
                    },
                    { $unwind: '$client' },
                    { $match: { 'client.customerPhone': userNumber } },
                    {
                        $lookup: {
                            from: 'produits',
                            localField: 'produitId',
                            foreignField: '_id',
                            as: 'produit'
                        }
                    },
                    { $unwind: '$produit' },
                    {
                        $lookup: {
                            from: 'productexels',
                            localField: 'produit.sku',
                            foreignField: '_id', // Assuming sku in Produit links to _id in ProductExel
                            as: 'productExel'
                        }
                    },
                    { $unwind: { path: '$productExel', preserveNullAndEmptyArrays: true } }, // Use preserveNullAndEmptyArrays
                    { $sort: { 'createdAt': -1 } }
                ]);

                if (!confirmations.length) {
                    const noProductResponses = {
                        arabic: "لم أجد أي منتجات مرتبطة بطلباتك. هل تبحث عن شيء معين؟",
                        darija: "ما لقيت حتى برودوي مربوط بالكوموندات ديالك. واش كتقلب على شي حاجة معينة؟",
                        khaliji: "لم أجد أي منتجات مرتبطة بطلباتك. هل تبحث عن شيء معين؟",
                        french: "Je n'ai pas trouvé de produits associés à vos commandes. Cherchez-vous quelque chose de spécifique ?",
                        english: "I couldn't find any products associated with your orders. Are you looking for something specific?"
                    };
                    const chosenLang = (mainLanguage === 'arabic' && dialect && noProductResponses[dialect])
                        ? dialect : mainLanguage;
                    return noProductResponses[chosenLang];
                }

                let responseHeader = {
                    arabic: "🛒 المنتجات التي طلبتها مؤخرًا:\n\n",
                    darija: "🛒 المنتوجات اللي كنتي طلبتي مؤخرًا:\n\n",
                    khaliji: "🛒 المنتجات التي طلبتها مؤخرًا:\n\n",
                    french: "🛒 Vos produits récemment commandés :\n\n",
                    english: "🛒 Your recently ordered products:\n\n"
                }[mainLanguage === 'arabic' && dialect && confirmations[0].dialect ? confirmations[0].dialect : mainLanguage];

                let productDetails = confirmations.slice(0, 3).map((confirm, index) => {
                    const productName = confirm.produit.productName || (confirm.productExel ? confirm.productExel.name : 'غير معروف');
                    const quantity = confirm.quantity || confirm.commande.quantity || 'غير محددة';
                    const price = confirm.commande.totalPrice || 'غير محدد'; // Assuming total price is on commande
                    const currency = { arabic: 'درهم', darija: 'درهم', khaliji: 'ريال', french: 'DH', english: 'USD' }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];

                    return {
                        arabic: `🔹 المنتج ${index + 1}: *${productName}*\n   الكمية: ${quantity}\n   السعر الإجمالي: ${price} ${currency}\n`,
                        darija: `🔹 المنتوج ${index + 1}: *${productName}*\n   الكمية: ${quantity}\n   الثمن الإجمالي: ${price} ${currency}\n`,
                        khaliji: `🔹 المنتج ${index + 1}: *${productName}*\n   الكمية: ${quantity}\n   السعر الإجمالي: ${price} ${currency}\n`,
                        french: `🔹 Produit ${index + 1}: *${productName}*\n   Quantité: ${quantity}\n   Prix total: ${price} ${currency}\n`,
                        english: `🔹 Product ${index + 1}: *${productName}*\n   Quantity: ${quantity}\n   Total price: ${price} ${currency}\n`
                    }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                }).join('\n');

                let response = responseHeader + productDetails;

                if (confirmations.length > 3) {
                    response += {
                        arabic: `\nℹ️ لديك المزيد من المنتجات في طلبات سابقة. هل تريد تفاصيل منتج معين؟`,
                        darija: `\nℹ️ عندك بزاف ديال لبرودويات ف لي كوموند القدام. واش بغيتي تشوف تفاصيل ديال شي منتوج معين؟`,
                        khaliji: `\nℹ️ لديك المزيد من المنتجات في طلبات سابقة. هل تريد تفاصيل منتج معين؟`,
                        french: `\nℹ️ Vous avez plus de produits dans les commandes précédentes. Voulez-vous les détails d'un produit spécifique ?`,
                        english: `\nℹ️ You have more products in previous orders. Do you want details for a specific product?`
                    }[mainLanguage === 'arabic' && dialect && confirmations[0].dialect ? confirmations[0].dialect : mainLanguage];
                }

                return response;
            } catch (error) {
                console.error('Error in checkProductInfo (quantity request):', error);
                return null;
            }
        }

        // --- General product info (by product name) ---
        try {
            const allProducts = await Produit.find({}).lean(); // Fetch all products
            let bestProductMatch = null;
            let highestProductSimilarity = 0.6; // Threshold for Jaro-Winkler

            for (const product of allProducts) {
                const productName = product.productName?.toLowerCase() || '';
                const similarity = JaroWinklerDistance(cleanedPrompt, productName);

                if (similarity > highestProductSimilarity) {
                    highestProductSimilarity = similarity;
                    bestProductMatch = product;
                }
            }

            if (bestProductMatch) {
                const productInfoResponses = {
                    arabic: `معلومات عن منتج *${bestProductMatch.productName}*:\n\n`,
                    darija: `معلومات على المنتوج *${bestProductMatch.productName}*:\n\n`,
                    khaliji: `معلومات عن منتج *${bestProductMatch.productName}*:\n\n`,
                    french: `Informations sur le produit *${bestProductMatch.productName}*:\n\n`,
                    english: `Information about product *${bestProductMatch.productName}*:\n\n`
                };
                let response = productInfoResponses[mainLanguage === 'arabic' && dialect && productInfoResponses[dialect] ? dialect : mainLanguage];

                if (bestProductMatch.description) {
                    response += {
                        arabic: `📝 الوصف: ${bestProductMatch.description}\n`,
                        darija: `📝 الوصف: ${bestProductMatch.description}\n`,
                        khaliji: `📝 الوصف: ${bestProductMatch.description}\n`,
                        french: `📝 Description: ${bestProductMatch.description}\n`,
                        english: `📝 Description: ${bestProductMatch.description}\n`
                    }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                }
                if (bestProductMatch.price) {
                    const currency = { arabic: 'درهم', darija: 'درهم', khaliji: 'ريال', french: 'DH', english: 'USD' }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                    response += {
                        arabic: `💰 السعر: ${bestProductMatch.price} ${currency}\n`,
                        darija: `💰 الثمن: ${bestProductMatch.price} ${currency}\n`,
                        khaliji: `💰 السعر: ${bestProductMatch.price} ${currency}\n`,
                        french: `💰 Prix: ${bestProductMatch.price} ${currency}\n`,
                        english: `💰 Price: ${bestProductMatch.price} ${currency}\n`
                    }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                }
                if (bestProductMatch.availableQuantity) {
                    response += {
                        arabic: `🔢 الكمية المتوفرة: ${bestProductMatch.availableQuantity}\n`,
                        darija: `🔢 الكمية اللي كاينة: ${bestProductMatch.availableQuantity}\n`,
                        khaliji: `🔢 الكمية المتوفرة: ${bestProductMatch.availableQuantity}\n`,
                        french: `🔢 Quantité disponible: ${bestProductMatch.availableQuantity}\n`,
                        english: `🔢 Available quantity: ${bestProductMatch.availableQuantity}\n`
                    }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                }

                response += {
                    arabic: "\nهل لديك أسئلة أخرى حول هذا المنتج؟",
                    darija: "\nواش عندك شي أسئلة أخرى على هاد المنتوج؟",
                    khaliji: "\nهل لديك أسئلة أخرى حول هذا المنتج؟",
                    french: "\nAvez-vous d'autres questions sur ce produit ?",
                    english: "\nDo you have other questions about this product?"
                }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];

                return response;
            }

            return null; // No product found
        } catch (error) {
            console.error('Error in checkProductInfo (general product info):', error);
            return null;
        }
    }

    /**
     * Checks for product recommendation requests (multilingual version).
     * @param {string} prompt - User's message.
     * @param {string} mainLanguage - Main language of the interaction.
     * @param {string} [dialect] - Detected Arabic dialect (optional).
     * @returns {Promise<string|null>} - Product recommendation response or null.
     */
    static async checkProductRecommendation(prompt, mainLanguage = 'arabic', dialect = null) {
        const cleanedPrompt = prompt.toLowerCase();

        const recommendationKeywords = {
            arabic: ['توصي', 'مقترح', 'أفضل منتج', 'مساعدة في الاختيار', 'ماذا تقترح', 'أنصحني', 'ابحث عن'],
            darija: ['nshkni', 'qtarh', 'a7san prodwi', '3awni nkhtar', 'ach tqtarh', 'saydni nqaleb'], // Darija keywords
            khaliji: ['toosi', 'muqtara7', 'afdal muntaj', 'musa3ada fil ikhtiyar', 'matha taqtarih', 'ansahni', 'abhat an'], // Khaliji keywords
            french: ['recommander', 'suggérer', 'meilleur produit', 'aide à choisir', 'que proposez-vous', 'conseillez-moi', 'je cherche'],
            english: ['recommend', 'suggest', 'best product', 'help me choose', 'what do you suggest', 'advise me', 'I\'m looking for']
        };

        const currentRecommendationKeywords = (mainLanguage === 'arabic' && dialect && recommendationKeywords[dialect])
            ? recommendationKeywords[dialect] : recommendationKeywords[mainLanguage];

        const isRecommendationRequest = currentRecommendationKeywords?.some(keyword =>
            cleanedPrompt.includes(keyword)
        ) || false;

        if (!isRecommendationRequest) return null;

        try {
            const featuredProducts = await Produit.find({ isFeatured: true }).lean(); // Assuming you have an 'isFeatured' flag
            const randomProducts = featuredProducts.sort(() => 0.5 - Math.random()).slice(0, 2); // Get 2 random featured products

            if (randomProducts.length === 0) {
                const noRecommendationResponses = {
                    arabic: "لا توجد توصيات منتجات متاحة حاليًا. يرجى زيارة موقعنا لاكتشاف تشكيلتنا!",
                    darija: "ما كاينينش اقتراحات منتوجات دابا. ممكن تزور الموقع ديالنا باش تشوف شنو عندنا!",
                    khaliji: "لا توجد توصيات منتجات متاحة حاليًا. يرجى زيارة موقعنا لاكتشاف تشكيلتنا!",
                    french: "Aucune recommandation de produit disponible pour le moment. Visitez notre site web pour découvrir notre sélection !",
                    english: "No product recommendations available right now. Please visit our website to discover our range!"
                };
                const chosenLang = (mainLanguage === 'arabic' && dialect && noRecommendationResponses[dialect])
                    ? dialect : mainLanguage;
                return noRecommendationResponses[chosenLang];
            }

            let responseHeader = {
                arabic: "✨ إليك بعض المنتجات التي قد تعجبك:\n\n",
                darija: "✨ هادو شي منتوجات ممكن يعجبوك:\n\n",
                khaliji: "✨ إليك بعض المنتجات التي قد تعجبك:\n\n",
                french: "✨ Voici quelques produits qui pourraient vous intéresser :\n\n",
                english: "✨ Here are a few products you might like:\n\n"
            }[mainLanguage === 'arabic' && dialect && recommendationKeywords[dialect] ? dialect : mainLanguage];

            let productList = randomProducts.map((product, index) => {
                const currency = { arabic: 'درهم', darija: 'درهم', khaliji: 'ريال', french: 'DH', english: 'USD' }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
                return {
                    arabic: `🔹 *${product.productName}* - ${product.price} ${currency}\n   ${product.description ? product.description.substring(0, 50) + '...' : ''}\n`,
                    darija: `🔹 *${product.productName}* - ${product.price} ${currency}\n   ${product.description ? product.description.substring(0, 50) + '...' : ''}\n`,
                    khaliji: `🔹 *${product.productName}* - ${product.price} ${currency}\n   ${product.description ? product.description.substring(0, 50) + '...' : ''}\n`,
                    french: `🔹 *${product.productName}* - ${product.price} ${currency}\n   ${product.description ? product.description.substring(0, 50) + '...' : ''}\n`,
                    english: `🔹 *${product.productName}* - ${product.price} ${currency}\n   ${product.description ? product.description.substring(0, 50) + '...' : ''}\n`
                }[mainLanguage === 'arabic' && dialect ? dialect : mainLanguage];
            }).join('\n');

            let followUp = {
                arabic: "\nهل هناك نوع معين من المنتجات تبحث عنه؟",
                darija: "\nواش كتقلب على شي نوع محدد من المنتوجات؟",
                khaliji: "\nهل هناك نوع معين من المنتجات تبحث عنه؟",
                french: "\nY a-t-il un type de produit spécifique que vous recherchez ?",
                english: "\nIs there a specific type of product you are looking for?"
            }[mainLanguage === 'arabic' && dialect && recommendationKeywords[dialect] ? dialect : mainLanguage];

            return responseHeader + productList + followUp;
        } catch (error) {
            console.error('Error in checkProductRecommendation:', error);
            return null;
        }
    }

    /**
     * Generates an AI response using the OpenRouter API.
     * @param {string} prompt - The user's message.
     * @param {string} mainLanguage - The main language of the interaction.
     * @param {string} [dialect] - Detected Arabic dialect (optional).
     * @returns {Promise<string>} - The AI-generated response.
     */
    static async generateAIResponse(prompt, mainLanguage = 'arabic', dialect = null) {
        const headers = {
            'Authorization': `Bearer ${OpenRouterService.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json'
        };

        // Adjust the system message based on detected dialect
        let systemMessageContent;
        if (mainLanguage === 'arabic') {
            if (dialect === 'darija') {
                systemMessageContent = "أنت مساعد افتراضي ودود ومتعاون، تجيب على الأسئلة باللهجة المغربية (الدارجة) مع الحفاظ على الاحترام والوضوح. اجعل إجاباتك مختصرة ومباشرة.";
            } else if (dialect === 'khaliji') {
                systemMessageContent = "أنت مساعد افتراضي ودود ومتعاون، تجيب على الأسئلة باللهجة الخليجية (العربية الخليجية) مع الحفاظ على الاحترام والوضوح. اجعل إجاباتك مختصرة ومباشرة.";
            } else {
                systemMessageContent = "أنت مساعد افتراضي ودود ومتعاون، تجيب على الأسئلة باللغة العربية الفصحى مع الحفاظ على الاحترام والوضوح. اجعل إجاباتك مختصرة ومباشرة.";
            }
        } else if (mainLanguage === 'french') {
            systemMessageContent = "Vous êtes un assistant virtuel amical et serviable, répondant aux questions en français de manière respectueuse et claire. Gardez vos réponses concises et directes.";
        } else { // Default to English
            systemMessageContent = "You are a friendly and helpful virtual assistant, answering questions in English respectfully and clearly. Keep your answers concise and direct.";
        }

        const messages = [
            { "role": "system", "content": systemMessageContent },
            { "role": "user", "content": prompt }
        ];

        try {
            const response = await pRetry(async () => {
                const res = await axios.post(
                    OpenRouterService.OPENROUTER_API_URL,
                    {
                        model: OpenRouterService.OPENROUTER_MODEL,
                        messages: messages
                    },
                    { headers }
                );
                return res.data;
            }, {
                retries: 3,
                onFailedAttempt: error => {
                    console.warn(`Attempt ${error.attemptNumber} failed. Retrying...`);
                }
            });

            if (response && response.choices && response.choices.length > 0) {
                return response.choices[0].message.content.trim();
            }
            throw new Error('No response from AI.');
        } catch (error) {
            console.error('Error calling OpenRouter API:', error.message);
            return this.getFallbackResponse(mainLanguage, dialect);
        }
    }

    /**
     * Provides a fallback response based on the language and dialect.
     * @param {string} mainLanguage - Main language of the interaction.
     * @param {string} [dialect] - Detected Arabic dialect (optional).
     * @returns {string} - Fallback message.
     */
    static getFallbackResponse(mainLanguage = 'arabic', dialect = null) {
        if (mainLanguage === 'arabic') {
            if (dialect === 'darija') {
                return "سمح ليا، ما فهمتكش مزيان. واش ممكن تعاود تشرح بطريقة أخرى؟ أو ممكن نحاول نجاوبك من جديد.";
            } else if (dialect === 'khaliji') {
                return "آسف، لم أفهم طلبك بوضوح. هل يمكنك إعادة الصياغة أو سأحاول المساعدة بطريقة أخرى؟";
            } else {
                return "عذراً، لم أتمكن من فهم طلبك. هل يمكنك إعادة صياغة سؤالك، أو سأحاول مساعدتك بطريقة أخرى؟";
            }
        } else if (mainLanguage === 'french') {
            return "Désolé, je n'ai pas bien compris votre demande. Pourriez-vous reformuler, s'il vous plaît ?";
        } else {
            return "I apologize, I didn't quite understand your request. Could you please rephrase it?";
        }
    }

    // You might need to add/adjust checkProductRecommendation if it also needs dialect-specific responses.
    // Ensure all functions that interact with user text or provide responses are updated.
}

export default OpenRouterService;