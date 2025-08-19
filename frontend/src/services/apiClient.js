// frontend/src/services/clientApi.js
import api from './api.js'; // Correctly imports your configured Axios instance

const clientApi = {
    getAllClients: async () => { // No longer needs 'token' parameter
        try {
            // The token will be automatically added by the 'api' interceptor
            const response = await api.get('/clients'); // Path is just /clients because baseURL is /api
            return response.data;
        } catch (error) {
            console.error("Error fetching clients: ", error.response?.data?.message || error.message);
            throw error;
        }
    },
    getClientsById: async (clientId) => { // No longer needs 'token' parameter
        try {
            // The token will be automatically added by the 'api' interceptor
            const response = await api.get(`/clients/${clientId}`); // Path is just /clients/:id
            return response.data;
        } catch (error) {
            console.error(`Error fetching client ${clientId}: `, error.response?.data?.message || error.message);
            throw error;
        }
    },
};
export default clientApi;