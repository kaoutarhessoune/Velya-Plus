import franc from 'franc-min';
// import langs from 'langs';
import OpenRouterService from './OpenRouterService.js';
class ChatProcessor {
  static detectLanguageAuto(text) {
    const cleanedText = text.replace(/[^\w\s]/gi, '').trim();
    if (cleanedText.length <= 3) {
      if (/salut|bonjour|bjr|slt/i.test(cleanedText)) return 'french';
      if (/salam|slm|ahlan/i.test(cleanedText)) return 'arabic';
      if (/hi|hello|hey/i.test(cleanedText )) return 'english';
    }
    const langCode = franc(cleanedText);
    if (langCode === 'ara') return 'arabic';
    if (langCode === 'fra') return 'french';
    if (langCode === 'eng') return 'english';
    return 'french'; 
  }
  static detectArabicDialect(text) {
    const sa3odiyaKeywords = ['وش', 'كيف حالك', 'تمام', 'يابو', 'حبيبي'];
    const maghribiKeywords = ['شحال', 'كيداير', 'بصحة', 'واش', 'الله يبارك'];
    const lowerText = text.toLowerCase();
    if (sa3odiyaKeywords.some(w => lowerText.includes(w))) return 'sa3odiya';
    if (maghribiKeywords.some(w => lowerText.includes(w))) return 'maghribi';
    return 'standard';
  } 
  static async processUserMessage(message) {
    // 1. Détecter langue
    let mainLanguage = this.detectLanguageAuto(message);
    if (mainLanguage === 'arabic') {
      const dialect = this.detectArabicDialect(message);
      mainLanguage = 'arabic';
    }
    // 2. Appeler OpenRouterService pour générer réponse AI
    const response = await OpenRouterService.generateAIResponse(message, mainLanguage);
    // 3. Retourner réponse
    return response || "Désolé, je n'ai pas pu générer de réponse.";
  }
}
export default ChatProcessor;