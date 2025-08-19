import mongoose from "mongoose";

const offerSchema = new mongoose.Schema({
  title: String,
  description: String,
  price: Number
});

// éviter OverwriteModelError
export default mongoose.models.Offer || mongoose.model("Offer", offerSchema);
