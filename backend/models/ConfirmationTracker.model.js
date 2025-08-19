import mongoose from 'mongoose';
const confirmationTrackerSchema = new mongoose.Schema({
    phoneNumber:String,
    action:{type:String,enum:['confirmed','hesitated','cancelled']},
    timestamp:{type:Date,default:Date.now},
    messageHistory:Array
});
export default mongoose.model('ConfirmationTracker',confirmationTrackerSchema);