// middleware/auth.js - VERSION CORRIGÉE
const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  console.log('🔐 [AUTH] Middleware exécuté');
  
  // Vérifier que next est une fonction
  if (typeof next !== 'function') {
    console.error('❌ [AUTH] next n\'est pas une fonction');
    return res.status(500).json({ message: 'Erreur interne du serveur' });
  }
  
  const authHeader = req.headers.authorization;
  console.log('🔐 [AUTH] Authorization:', authHeader ? 'Présent' : 'Absent');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.log('❌ [AUTH] Token manquant ou mal formé');
    return res.status(401).json({ message: 'Token manquant ou mal formé' });
  }
  
  const token = authHeader.split(' ')[1];
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'monsecret123');
    req.userId = decoded.userId;
    req.userRole = decoded.role;
    req.userName = decoded.name;
    
    console.log('✅ [AUTH] Utilisateur authentifié:', { userId: req.userId, role: req.userRole });
    
    // Appeler next() pour passer au prochain middleware/route
    return next();
  } catch (error) {
    console.error('❌ [AUTH] Erreur:', error.message);
    return res.status(401).json({ message: 'Token invalide: ' + error.message });
  }
};

module.exports = authMiddleware;