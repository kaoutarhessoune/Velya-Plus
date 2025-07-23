  import axios from 'axios';

  const API_URL = 'http://localhost:5000/api/auth';

  // Register user
  const register = async (userData) => {
    const response = await axios.post(`${API_URL}/register`, userData);
    if (response.data.token) {
      localStorage.setItem('token', response.data.token);
    }
    return response.data;
  };

  // Verify email
  const verifyEmail = async (token) => {
    const response = await axios.post(`${API_URL}/verify-email`, { token });
    return response.data;
  };

  // Login user
  const login = async (userData) => {
    const response = await axios.post(`${API_URL}/login`, userData);
    if (response.data.token) {
      localStorage.setItem('token', response.data.token);
    }
    return response.data;
  };

  // Forgot password
  const forgotPassword = async (email) => {
    const response = await axios.post(`${API_URL}/forgot-password`, { email });
    return response.data;
  };

  // Reset password
  const resetPassword = async (token, password) => {
    const response = await axios.post(`${API_URL}/reset-password`, { token, password });
    return response.data;
  };

  // Get current user
  const getMe = async (token) => {
    const config = {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
    const response = await axios.get(`${API_URL}/me`, config);
    return response.data;
  };

  // Récupérer un utilisateur par son ID
  const getUserById = async (token, userId) => {
    const config = {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
    const response = await axios.get(`${API_URL}/users/${userId}`, config);
    return response.data;
  };
const loginWithGoogle = async (googleToken) => {
    const response = await axios.post(`${API_URL}/google`, { token: googleToken });
    return response.data;
};

 const authService = {
  register,
  verifyEmail, 
  login,
  forgotPassword,
  resetPassword,
  getMe,
  getUserById,
  loginWithGoogle,
};



  export default authService; 