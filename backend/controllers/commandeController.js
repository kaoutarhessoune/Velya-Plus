import Commande from '../models/Commande.model.js';

export const getAllCommandes = async (req, res) => {
  try {
    const commandes = await Commande.find();
    res.json(commandes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Impossible de récupérer les commandes." });
  }
};
