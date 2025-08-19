// models/Message.js
import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  title: {
    type: String,
    trim: true
  },
  content: {
    type: String,
    required: true,
    trim: true
  },


  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  statusSend: {
    type: Boolean,
    default: false
  },
   priorityScore: {
    type: Number,
    default: 0
  },
  priorityLevel: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'low'
  },
  metadata: {
    priorityComponents: {
      keywordScore: Number,
      sentimentScore: Number,
      lengthFactor: Number,
      foundKeywords: [String]
    }
  }
});

messageSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});


const Message = mongoose.model('Message', messageSchema, 'messages');

export default Message;