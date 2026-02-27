const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';

// Middleware per verificare il token JWT
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Token di accesso richiesto' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Trova l'utente nel database
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ error: 'Utente non trovato' });
    }

    // Aggiunge i dati dell'utente alla richiesta
    req.user = user;
    next();
  } catch (err) {
    console.error('Token verification error:', err);
    return res.status(403).json({ error: 'Token non valido' });
  }
};

// Middleware per verificare se l'utente è admin
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accesso negato. Richiesto ruolo admin.' });
  }
  next();
};

// Middleware per verificare se l'utente è una compagnia aerea
const requireAirline = (req, res, next) => {
  if (req.user.role !== 'airline') {
    return res.status(403).json({ error: 'Accesso negato. Richiesto ruolo compagnia aerea.' });
  }
  next();
};

module.exports = {
  authenticateToken,
  requireAdmin,
  requireAirline
}; 