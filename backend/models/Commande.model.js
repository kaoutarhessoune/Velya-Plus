import mongoose from 'mongoose';

const CommandeSchema = new mongoose.Schema({
  leadID: { type: Number, required: true, unique: true },
  userId: { type: String, required: true }, // numéro WhatsApp
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" }, // lien avec produit
  status: { type: String, required: true, default: "pending" },
  statusMsg: { type: Boolean, default: false },
  shippedAt: { type: Date, default: null },
  deliveredAt: { type: Date, default: null },
  returnedAt: { type: Date, default: null }
}, { timestamps: true, strict: false });

const Commande = mongoose.model('Commande', CommandeSchema);
export default Commande;
