import User from '../models/User.js';

// Récupérer la liste des utilisateurs publics (sans le mot de passe, ni __v)
export const getUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password -__v'); // on cache les infos sensibles
    res.status(200).json(users);
  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs:', error.message);
    res.status(500).json({ message: 'Erreur lors de la récupération des utilisateurs' });
  }
};
