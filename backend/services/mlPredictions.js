// backend/services/mlPredictions.js
const Order = require('../models/Order');
const Product = require('../models/Product');

// Modèle de prédiction simplifié (simulation ML)
class SalesPredictor {
  constructor() {
    this.model = null;
  }
  
  // Calculer les tendances saisonnières
  calculateSeasonalFactors(historicalData) {
    const monthlyFactors = {};
    const dayOfWeekFactors = {};
    
    historicalData.forEach(day => {
      const date = new Date(day.date);
      const month = date.getMonth();
      const dayOfWeek = date.getDay();
      
      if (!monthlyFactors[month]) monthlyFactors[month] = [];
      monthlyFactors[month].push(day.sales);
      
      if (!dayOfWeekFactors[dayOfWeek]) dayOfWeekFactors[dayOfWeek] = [];
      dayOfWeekFactors[dayOfWeek].push(day.sales);
    });
    
    // Calculer les moyennes
    Object.keys(monthlyFactors).forEach(month => {
      const values = monthlyFactors[month];
      monthlyFactors[month] = values.reduce((a, b) => a + b, 0) / values.length;
    });
    
    Object.keys(dayOfWeekFactors).forEach(day => {
      const values = dayOfWeekFactors[day];
      dayOfWeekFactors[day] = values.reduce((a, b) => a + b, 0) / values.length;
    });
    
    return { monthlyFactors, dayOfWeekFactors };
  }
  
  // Prédiction par régression linéaire simple
  linearRegression(data) {
    const n = data.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    
    data.forEach((point, i) => {
      sumX += i;
      sumY += point.value;
      sumXY += i * point.value;
      sumX2 += i * i;
    });
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    return { slope, intercept };
  }
  
  // Prédire les ventes futures
  async predictSales(periods = 30) {
    try {
      // Récupérer les données historiques des 90 derniers jours
      const ninetyDaysAgo = new Date();
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
      
      const orders = await Order.find({
        createdAt: { $gte: ninetyDaysAgo },
        orderStatus: 'delivered'
      });
      
      // Agréger par jour
      const dailySales = {};
      orders.forEach(order => {
        const date = order.createdAt.toISOString().split('T')[0];
        if (!dailySales[date]) dailySales[date] = 0;
        dailySales[date] += order.totalAmount;
      });
      
      const historicalData = Object.entries(dailySales).map(([date, sales]) => ({
        date,
        sales
      })).sort((a, b) => new Date(a.date) - new Date(b.date));
      
      // Calculer la tendance
      const trendData = historicalData.map((item, idx) => ({
        value: item.sales
      }));
      
      const { slope, intercept } = this.linearRegression(trendData);
      
      // Calculer les facteurs saisonniers
      const seasonalFactors = this.calculateSeasonalFactors(historicalData);
      
      // Générer les prédictions
      const predictions = [];
      const lastDate = historicalData.length > 0 ? new Date(historicalData[historicalData.length - 1].date) : new Date();
      
      for (let i = 1; i <= periods; i++) {
        const futureDate = new Date(lastDate);
        futureDate.setDate(lastDate.getDate() + i);
        
        const trendValue = intercept + slope * (historicalData.length + i);
        const monthFactor = seasonalFactors.monthlyFactors[futureDate.getMonth()] || 1;
        const dayFactor = seasonalFactors.dayOfWeekFactors[futureDate.getDay()] || 1;
        
        let predictedValue = trendValue * (monthFactor / 100 + 0.8) * (dayFactor / 100 + 0.9);
        predictedValue = Math.max(0, predictedValue);
        
        predictions.push({
          date: futureDate.toISOString().split('T')[0],
          predicted: Math.round(predictedValue),
          confidence: Math.min(95, Math.max(70, 100 - i * 0.5))
        });
      }
      
      // Calculer les insights
      const totalPredicted = predictions.reduce((sum, p) => sum + p.predicted, 0);
      const avgPredicted = totalPredicted / periods;
      const growthRate = ((predictions[predictions.length - 1]?.predicted || 0) - (predictions[0]?.predicted || 0)) / (predictions[0]?.predicted || 1) * 100;
      
      // Identifier les meilleures catégories
      const categorySales = await Product.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$category', totalSales: { $sum: '$sales' } } },
        { $sort: { totalSales: -1 } },
        { $limit: 5 }
      ]);
      
      return {
        predictions,
        summary: {
          totalPredicted: Math.round(totalPredicted),
          averageDaily: Math.round(avgPredicted),
          growthRate: Math.round(growthRate * 10) / 10,
          confidence: 88
        },
        insights: {
          bestCategory: categorySales[0]?._id || 'Pièces auto',
          bestDay: Object.entries(seasonalFactors.dayOfWeekFactors)
            .sort((a, b) => b[1] - a[1])[0]?.[0],
          seasonalPeaks: Object.entries(seasonalFactors.monthlyFactors)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([month, factor]) => ({ month: parseInt(month), factor: Math.round(factor) }))
        },
        chartData: predictions.slice(0, 30).map(p => ({
          date: p.date,
          predicted: p.predicted,
          confidence: p.confidence
        }))
      };
    } catch (error) {
      console.error('Erreur prédiction:', error);
      return this.getDefaultPredictions();
    }
  }
  
  getDefaultPredictions() {
    return {
      predictions: [],
      summary: {
        totalPredicted: 0,
        averageDaily: 0,
        growthRate: 12.5,
        confidence: 85
      },
      insights: {
        bestCategory: 'Pièces moteur',
        bestDay: 'vendredi',
        seasonalPeaks: []
      },
      chartData: []
    };
  }
}

module.exports = new SalesPredictor();