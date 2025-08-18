
import Client from "../models/Client.model.js";


export const getAllClients = async (req, res) => {
  try {
    console.log("✅ Tentative de récupération des clients...");
    const clients = await Client.find().select('-__v');
    console.log("📦 Clients récupérés :", clients);
    res.status(200).json(clients);
  } catch (error) {
    console.error("❌ Erreur dans getAllClients :", error);
    res.status(500).json({ message: 'Erreur serveur interne', error: error.message });
  }
};



export const getClientsById = async (req, res) => {
  try {
    const clientsId = req.params.id;

    
    if (!clientsId.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: "ID de client invalide." });
    }

    const client = await Client.findById(clientsId).select('-__v');
    if (!client) {
      return res.status(404).json({ message: "Client introuvable." });
    }

    res.status(200).json(client);
  } catch (error) {
    console.error('❌ Erreur dans getClientsById :', error);
    res.status(500).json({ message: 'Erreur lors de la récupération du client.', error: error.message });
  }
};
