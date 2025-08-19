import ClientModel from '../models/Client.model.js';

export default {
  async getGreetingResponse(phoneNumber, lang) {
    let customerName = '';
    try {
      const client = await ClientModel.findOne({ customerPhone: phoneNumber });
      customerName = client?.customerName || '';
    } catch (e) { /* ignore */ }

    return {
      english: `Hello${customerName ? ' ' + customerName : ''}! How can I help with our products today?`,
      french: `Bonjour${customerName ? ' ' + customerName : ''}! Comment puis-je vous aider avec nos produits aujourd'hui?`,
      arabic: `مرحباً${customerName ? ' ' + customerName : ''}! كيف يمكنني مساعدتك في منتجاتنا اليوم؟`
    }[lang];
  },

 formatProductResponse(product, lang) {
  return {
    english: `
🛍️ ${product.name}
💰 Price: ${product.price} MAD
${product.discountPrice ? `🎁 SALE: ${product.discountPrice} MAD` : ''}
📦 ${product.stock > 0 ? 'In Stock' : 'Out of Stock'}
⭐ ${product.rating || 'No'} reviews
📝 ${product.shortDescription || ''}

Reply with "ORDER ${product.name}" to purchase
`,
    french: `
🛍️ ${product.name}
💰 Prix : ${product.price} MAD
${product.discountPrice ? `🎁 PROMO : ${product.discountPrice} MAD` : ''}
📦 ${product.stock > 0 ? 'En Stock' : 'En Rupture'}
⭐ ${product.rating || 'Aucun'} avis
📝 ${product.shortDescription || ''}

Répondez avec "COMMANDER ${product.name}" pour acheter
`,
    arabic: `
🛍️ ${product.name}
💰 السعر: ${product.price} درهم
${product.discountPrice ? `🎁 تخفيض: ${product.discountPrice} درهم` : ''}
📦 ${product.stock > 0 ? 'متوفر' : 'غير متوفر'}
⭐ ${product.rating || 'لا توجد'} مراجعات
📝 ${product.shortDescription || ''}

رد ب "اطلب ${product.name}" للشراء
`
  }[lang];
}
};