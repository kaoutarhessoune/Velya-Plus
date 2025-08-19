// models/UrgentMessage.model.js
import mongoose from 'mongoose';

const urgentMessageSchema = new mongoose.Schema({
  originalMessage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  content: {
    type: String,
    required: true
  },
  sender: {
    type: String,
    required: true
  },
  priorityScore: {
    type: Number,
    required: true
  },
  priorityLevel: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'low'
  },
  status: {
    type: String,
    enum: ['pending', 'in-progress', 'resolved'],
    default: 'pending'
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  metadata: {
    keywords: [String],
    sentiment: Number
  }
}, { timestamps: true });

const UrgentMessage = mongoose.model('UrgentMessage', urgentMessageSchema);

export default UrgentMessage;