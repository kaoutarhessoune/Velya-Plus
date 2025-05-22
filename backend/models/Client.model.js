import mongoose from 'mongoose';

const ClientSchema = new mongoose.Schema({
    customerName: String,
    customerPhone: String,
    customerCity: String,
    customerCountry: String
});

const Client = mongoose.model('Client', ClientSchema);

export default Client;
