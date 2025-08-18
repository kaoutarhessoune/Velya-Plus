import jwt from 'jsonwebtoken';

const auth = async (req, res, next) => {
  console.log('Auth middleware triggered');
  try {
    const authHeader = req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('No or malformed token provided');
      return res.status(401).json({ message: 'No token provided or malformed' });
    }

    const token = authHeader.replace('Bearer ', '');
    console.log('Token received:', token);

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ message: 'Please authenticate' });
  }
};
export default auth;
