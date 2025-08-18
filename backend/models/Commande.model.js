import mongoose from "mongoose";

const commandeSchema = new mongoose.Schema({
  leadID: String,
  status: String,
  createdAt: Date,
  shippedAt: Date,
  deliveredAt: Date,
  returnedAt: Date,
  statusMsg: Boolean,
  updatedAt: Date
}, { timestamps: true });

const Commande = mongoose.model("Commande", commandeSchema);

export default Commande;
