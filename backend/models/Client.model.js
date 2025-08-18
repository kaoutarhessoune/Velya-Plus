import mongoose from 'mongoose';

const ClientSchema = new mongoose.Schema(
  {
    whatsappId: {
      type: String,
      unique: true,
      sparse: true, 
      trim: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    customerCity: {
      type: String,
      required: true,
      trim: true,
    },
    customerCountry: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true, 
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);


const Client = mongoose.model('Client', ClientSchema);

export default Client;
