// controllers/message.controller.js
import {
  createMessageService,
  getAllMessagesService,
  getMessageByIdService,
  deleteMessageService,
  updateMessageService,
} from '../services/message.service.js';
import Message from '../models/Message.model.js';
import { createObjectCsvWriter } from 'csv-writer'

// Create a new message
export const createMessage = async (req, res) => {
  try {
    const { title, content } = req.body;
    const message = await createMessageService({ title, content });
    res.status(201).json(message);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Get all messages
export const getAllMessages = async (req, res) => {
  try {
    const messages = await getAllMessagesService();
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get message by ID
export const getMessageById = async (req, res) => {
  try {
    const message = await getMessageByIdService(req.params.id);
    res.json(message);
  } catch (error) {
    res.status(error.message === 'Message not found' ? 404 : 500)
       .json({ message: error.message });
  }
};

// Delete a message
export const deleteMessage = async (req, res) => {
  try {
    await deleteMessageService(req.params.id);
    res.json({ message: 'Message deleted successfully' });
  } catch (error) {
    res.status(error.message === 'Message not found' ? 404 : 500)
       .json({ message: error.message });
  }
};

// Update a message
export const updateMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content } = req.body;
    
    const updatedMessage = await updateMessageService(id, { title, content });
    res.json(updatedMessage);
  } catch (error) {
    res.status(error.message === 'Message not found' ? 404 : 400)
       .json({ message: error.message });
  }
};
// Fonction pour calculer les statistiques des messages
export const getMessageStats = async (req, res) => {
  try {
    const total = await Message.countDocuments();
    const read = await Message.countDocuments({ isRead: true });
    const replied = await Message.countDocuments({ sender: 'client' });
    const clicked = await Message.countDocuments({ isLinkClicked: true });
    const converted = await Message.countDocuments({ isConversion: true });

    res.json({
      totalMessages: total,
      tauxLecture: total ? ((read / total) * 100).toFixed(2) + '%' : '0%',
      tauxReponse: total ? ((replied / total) * 100).toFixed(2) + '%' : '0%',
      tauxClic: total ? ((clicked / total) * 100).toFixed(2) + '%' : '0%',
      tauxConversion: total ? ((converted / total) * 100).toFixed(2) + '%' : '0%'
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur lors du calcul des statistiques.' });
  }
};

export const exportMessagesToCSV = async (req, res) => {
  try {
    // Fetch all messages
    const messages = await Message.find();

    // Prepare CSV writer
    const csvWriter = createObjectCsvWriter({
      path: 'exports/messages.csv', // Path to save the CSV file
      header: [
        { id: 'createdAt', title: 'Date' },
        { id: 'sender', title: 'Sender' },
        { id: 'content', title: 'Content' },
        { id: 'isRead', title: 'Read?' },
        { id: 'isLinkClicked', title: 'Link Clicked?' },
        { id: 'isConversion', title: 'Conversion?' },
        { id: 'statusSend', title: 'Status Sent?' },
      ],
    });

    // Write messages to CSV
    await csvWriter.writeRecords(messages);

    // Send a response confirming that the export is complete
    res.json({
      message: 'CSV export successful!',
      filePath: '/exports/messages.csv', // Path to download the file
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error exporting messages to CSV.' });
  }
};


