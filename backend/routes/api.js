import axios from 'axios';


const BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000/api';

/**
 * Crée une instance Axios configurée avec un token JWT
 * et adapte les headers si c’est du FormData.
 * 
 * @param {string} token - Le token JWT (optionnel)
 * @param {boolean} isFormData - true si on envoie un FormData (optionnel)
 * @returns instance Axios
 */
export function createApiWithToken(token, isFormData = false) {
  const headers = {
    ...(isFormData
      ? { 'Content-Type': 'multipart/form-data' }
      : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  return axios.create({
    baseURL: BASE_URL, // ✅ Correct: baseURL avec majuscules
    headers,
  });
}

// ✅ Instance par défaut sans authentification
const api = axios.create({
  baseURL: BASE_URL, // ✅ Correct
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
