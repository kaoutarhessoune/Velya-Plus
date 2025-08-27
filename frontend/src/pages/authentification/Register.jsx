import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthForm from '../../components/authentification/AuthForm';
import authService from '../../services/authService';

const Register = ({ onLogin }) => {
  const [serverError, setServerError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (values) => {
    try {
     setServerError('');
    const response = await authService.register(values); // appel API

    const { token } = response;
    localStorage.setItem('token', token); // stocker le token
    navigate('/home'); // redirection après enregistrement
    } catch (error) {
      setServerError(error.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <AuthForm
      type="register"
      onSubmit={handleSubmit}
      serverError={serverError}
      onLogin={onLogin} // ✅ Ajouté ici
    />
  );
};

export default Register;
