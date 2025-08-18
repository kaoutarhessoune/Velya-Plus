import api from './api';

const DataApi = {
  /**
   * Récupère toutes les commandes de la collection 'commandes'
   * @returns {Promise<Array>} Liste des commandes
   */
 getCommandes() {
  return api.get('/commandes')  // enlever le `/api` devant
    .then(response => response.data)
    .catch(error => {
      console.error('Erreur lors de la récupération des commandes :', error);
      throw error;
    });
},


  /**
   * Envoie des messages WhatsApp
   * @param {Array} messages
   * @returns {Promise<Object>}
   */
  sendWhatsAppMessages(messages) {
    console.log(messages);
    return api.post('/whatsapp/send', messages)
      .then(response => response.data)
      .catch(error => {
        console.error('Erreur lors de l\'envoi des messages WhatsApp :', error);
        throw error;
      });
  },


};

export default DataApi;
