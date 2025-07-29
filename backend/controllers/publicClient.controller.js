import Client from '../models/Client.model.js';

export const getPublicClients = async (req, res) => {
  try {
    const clients = await Client.find().select('-__v'); // tu peux aussi filtrer les champs ici
    res.status(200).json(clients);
  } catch (error) {
    console.error('Error fetching public clients:', error.message);
    res.status(500).json({ message: 'Error fetching clients' });
  }
};
