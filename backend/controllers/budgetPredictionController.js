const clientBudgetPredictor = require('../services/mlClientPredictor');

exports.getBudgetPrediction = async (req, res) => {
  try {
    // Votre middleware auth place probablement l'utilisateur dans req.user
    // ou dans req.userId. On va gérer les deux cas.
    const userId = req.userId || (req.user && req.user.id);
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Utilisateur non authentifié' });
    }

    const { period = 'month', months = 3 } = req.query;
    const interval = period === 'week' ? 'week' : 'month';
    const periods = parseInt(months) || 3;

    const prediction = await clientBudgetPredictor.predictBudget(userId, interval, periods);
    
    res.json({
      success: true,
      data: prediction
    });
  } catch (error) {
    console.error('Budget prediction error:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la prédiction',
      data: clientBudgetPredictor.getDefaultPrediction()
    });
  }
};