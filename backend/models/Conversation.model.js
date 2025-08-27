import mongoose from "mongoose";

const ConversationSchema = new mongoose.Schema({
  userId: { type: String, required: true }, // numéro WhatsApp (ex: "2126xxxxxxx")
  history: [
    {
      role: { type: String, enum: ["user", "assistant", "system"], required: true },
      content: { type: String, required: true },
      timestamp: { type: Date, default: Date.now }
    }
  ],
  pendingOrder: {
    sku: String,
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
    productName: String,
    price: Number
  }
}, { timestamps: true });

export default mongoose.model("Conversation", ConversationSchema);
