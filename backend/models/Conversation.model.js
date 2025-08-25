import mongoose from "mongoose";

const ConversationSchema = new mongoose.Schema({
  userId: { type: String, required: true }, // numéro WhatsApp (from)
  history: [
    {
      role: { type: String, enum: ["user", "assistant", "system"], required: true },
      content: { type: String, required: true },
      timestamp: { type: Date, default: Date.now }
    }
  ]
}, { timestamps: true });

export default mongoose.model("Conversation", ConversationSchema);
