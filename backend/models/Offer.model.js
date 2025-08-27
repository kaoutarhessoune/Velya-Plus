import mongoose from 'mongoose';

const offerSchema = new mongoose.Schema({
  text: { type: String },
  storeUrl: { type: String },
  image: { type: String },
  statusSend: {
    type: Boolean,
    default: false
  },
}, { timestamps: true });

// ✅ Vérifie si le modèle existe déjà
const Offer = mongoose.models.Offer || mongoose.model('Offer', offerSchema, 'offers');

export default Offer;
