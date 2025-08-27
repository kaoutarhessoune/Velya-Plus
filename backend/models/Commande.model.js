import mongoose from "mongoose";

const CommandeSchema = new mongoose.Schema(
  {
    leadID: { type: Number, required: true, unique: true }, // identifiant du lead
    userId: { type: String, required: true }, // numéro WhatsApp ou identifiant utilisateur
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" }, // lien avec produit

    status: { type: String, required: true, default: "pending" }, // statut commande
    statusMsg: { type: Boolean, default: false }, // message envoyé ou non

    createdAt: { type: Date, default: Date.now }, // date de création
    shippedAt: { type: Date, default: null }, // expédition
    deliveredAt: { type: Date, default: null }, // livraison
    returnedAt: { type: Date, default: null }, // retour
    updatedAt: { type: Date, default: Date.now }, // dernière mise à jour
  },
  { timestamps: true, strict: false }
);

const Commande = mongoose.model("Commande", CommandeSchema);

export default Commande;
