const Order = require('../models/Order');

class HoltWinters {
  // ... (identique à avant, pas de changement)
  constructor(alpha = 0.3, beta = 0.2, gamma = 0.1, seasonLength = 7) {
    this.alpha = alpha;
    this.beta = beta;
    this.gamma = gamma;
    this.seasonLength = seasonLength;
    this.level = null;
    this.trend = null;
    this.seasonals = [];
    this.fitted = [];
  }
  train(data) { /* identique */ }
  predict(h) { /* identique */ }
  getMAPE(data) { /* identique */ }
}

class ClientBudgetPredictor {
  constructor() {
    this.cache = new Map();
    this.cacheTTL = 15 * 60 * 1000;
    // Champs par défaut, seront mis à jour après première utilisation
    this.userField = 'userId';
    this.amountField = 'totalAmount';
    this.statusField = 'orderStatus';
    this.deliveredValue = 'delivered';
  }

  async detectOrderFields() {
    // Détecter dynamiquement les noms des champs depuis un échantillon
    try {
      const sample = await Order.findOne({}).lean();
      if (!sample) return;
      if (sample.user !== undefined) this.userField = 'user';
      if (sample.userId !== undefined) this.userField = 'userId';
      if (sample.total !== undefined) this.amountField = 'total';
      if (sample.totalAmount !== undefined) this.amountField = 'totalAmount';
      if (sample.status !== undefined) this.statusField = 'status';
      if (sample.orderStatus !== undefined) this.statusField = 'orderStatus';
      console.log(`✅ Détection champs Order: user=${this.userField}, amount=${this.amountField}, status=${this.statusField}`);
    } catch (e) {}
  }

  async getClientExpensesHistory(userId, interval = 'month', monthsBack = 12) {
    // S'assurer que les champs sont détectés
    if (!this.userField) await this.detectOrderFields();

    const sinceDate = new Date();
    sinceDate.setMonth(sinceDate.getMonth() - monthsBack);

    // Construction dynamique du filtre
    const filter = {
      [this.userField]: userId,
      createdAt: { $gte: sinceDate },
      [this.statusField]: this.deliveredValue
    };

    const orders = await Order.find(filter).sort({ createdAt: 1 }).lean();
    if (orders.length === 0) return { periods: [], amounts: [] };

    const aggregation = new Map();
    orders.forEach(order => {
      const date = new Date(order.createdAt);
      let key;
      if (interval === 'day') key = date.toISOString().split('T')[0];
      else if (interval === 'week') {
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        key = weekStart.toISOString().split('T')[0];
      } else {
        key = `${date.getFullYear()}-${(date.getMonth()+1).toString().padStart(2,'0')}`;
      }
      const amount = order[this.amountField] || 0;
      aggregation.set(key, (aggregation.get(key) || 0) + amount);
    });

    const sorted = Array.from(aggregation.entries())
      .map(([period, amount]) => ({ period, amount }))
      .sort((a,b) => a.period.localeCompare(b.period));

    return {
      periods: sorted.map(s => s.period),
      amounts: sorted.map(s => s.amount)
    };
  }

  tuneParameters(amounts, seasonLength) {
    let bestParams = { alpha: 0.3, beta: 0.2, gamma: 0.1 };
    let bestMAPE = Infinity;
    const alphas = [0.1,0.3,0.5,0.7];
    const betas  = [0.05,0.1,0.2,0.3];
    const gammas = [0.05,0.1,0.2,0.3];
    for (const alpha of alphas) {
      for (const beta of betas) {
        for (const gamma of gammas) {
          try {
            const model = new HoltWinters(alpha, beta, gamma, seasonLength);
            model.train(amounts);
            const mape = model.getMAPE(amounts);
            if (mape < bestMAPE && isFinite(mape)) {
              bestMAPE = mape;
              bestParams = { alpha, beta, gamma };
            }
          } catch(e) {}
        }
      }
    }
    return bestParams;
  }

  async predictBudget(userId, interval = 'month', periods = 3) {
    const cacheKey = `${userId}_${interval}_${periods}`;
    const cached = this.cache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp) < this.cacheTTL) {
      return cached.result;
    }

    try {
      const monthsBack = Math.max(12, periods * 2);
      const { periods: periodLabels, amounts } = await this.getClientExpensesHistory(userId, interval, monthsBack);
      
      if (amounts.length < 4) {
        const avgAmount = amounts.length ? amounts.reduce((a,b)=>a+b,0)/amounts.length : 0;
        const predictions = Array(periods).fill(avgAmount);
        const lastPeriod = periodLabels.length ? periodLabels[periodLabels.length-1] : this.getCurrentPeriodLabel(interval);
        const result = this.buildPredictionResult(predictions, interval, periods, lastPeriod, 0, amounts, 'moyenne simple');
        this.cache.set(cacheKey, { timestamp: Date.now(), result });
        return result;
      }

      let seasonLength = (interval === 'week') ? 4 : 12;
      if (amounts.length < seasonLength * 2) {
        seasonLength = Math.max(2, Math.floor(amounts.length / 2));
      }

      const { alpha, beta, gamma } = this.tuneParameters(amounts, seasonLength);
      const model = new HoltWinters(alpha, beta, gamma, seasonLength);
      model.train(amounts);
      const mape = model.getMAPE(amounts);
      const predictions = model.predict(periods);

      const lastPeriodLabel = periodLabels.length ? periodLabels[periodLabels.length-1] : this.getCurrentPeriodLabel(interval);
      const futurePeriods = this.generateFuturePeriodLabels(lastPeriodLabel, interval, periods);
      
      const totalPredicted = predictions.reduce((s,v)=>s+v,0);
      const avgPredicted = totalPredicted / periods;
      const firstPred = predictions[0] || 0;
      const lastPred = predictions[predictions.length-1] || 0;
      const growthRate = firstPred ? ((lastPred - firstPred) / firstPred) * 100 : 0;
      const recommendedBudget = Math.round(totalPredicted * 1.1);
      
      const chartData = [];
      const histPoints = amounts.slice(-12).map((val, idx) => ({
        period: periodLabels[periodLabels.length - amounts.slice(-12).length + idx],
        amount: val,
        type: 'historique'
      }));
      const predPoints = futurePeriods.map((period, idx) => ({
        period,
        amount: Math.round(predictions[idx]),
        type: 'prédiction'
      }));
      chartData.push(...histPoints, ...predPoints);
      
      // Pour l'affichage du graphique, on ajoute une propriété predictedAmount pour la deuxième aire
      const chartDataWithPred = chartData.map(item => ({
        ...item,
        predictedAmount: item.type === 'prédiction' ? item.amount : null
      }));
      
      const result = {
        monthlyAvg: Math.round(avgPredicted),
        nextQuarter: Math.round(totalPredicted),
        nextQuarterDetail: futurePeriods.map((p,i) => ({ period: p, amount: Math.round(predictions[i]) })),
        recommendation: this.generateRecommendation(growthRate, avgPredicted, recommendedBudget),
        chartData: chartDataWithPred,
        modelAccuracy: {
          mape: Math.round(mape * 10) / 10,
          confidence: Math.min(95, Math.max(60, 100 - mape))
        },
        growthRate: Math.round(growthRate * 10) / 10,
        intervalUsed: interval
      };
      
      this.cache.set(cacheKey, { timestamp: Date.now(), result });
      return result;
    } catch (error) {
      console.error('Erreur predictBudget:', error);
      return this.getDefaultPrediction();
    }
  }

  getCurrentPeriodLabel(interval) {
    const now = new Date();
    if (interval === 'week') {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      return weekStart.toISOString().split('T')[0];
    } else {
      return `${now.getFullYear()}-${(now.getMonth()+1).toString().padStart(2,'0')}`;
    }
  }

  generateFuturePeriodLabels(lastLabel, interval, count) {
    const labels = [];
    if (interval === 'week') {
      let currentDate = new Date(lastLabel);
      for (let i = 0; i < count; i++) {
        currentDate.setDate(currentDate.getDate() + 7);
        labels.push(currentDate.toISOString().split('T')[0]);
      }
    } else {
      let [year, month] = lastLabel.split('-').map(Number);
      for (let i = 0; i < count; i++) {
        month++;
        if (month > 12) {
          month = 1;
          year++;
        }
        labels.push(`${year}-${month.toString().padStart(2,'0')}`);
      }
    }
    return labels;
  }

  generateRecommendation(growthRate, avgMonthly, recommendedBudget) {
    if (growthRate > 20) return `📈 Forte croissance (${Math.round(growthRate)}%). Prévoyez ~${Math.round(avgMonthly * 1.15)} €/mois.`;
    if (growthRate > 5) return `📊 Croissance modérée (${Math.round(growthRate)}%). Budget mensuel : ${Math.round(avgMonthly)} €.`;
    if (growthRate < -10) return `📉 Baisse des dépenses (${Math.round(growthRate)}%). Budget recommandé : ${Math.round(avgMonthly * 0.9)} €/mois.`;
    return `✅ Dépenses stables. Budget trimestriel conseillé : ${recommendedBudget} €.`;
  }

  getDefaultPrediction() {
    return {
      monthlyAvg: 0,
      nextQuarter: 0,
      nextQuarterDetail: [],
      recommendation: "Effectuez votre première commande pour obtenir des prédictions.",
      chartData: [],
      modelAccuracy: { mape: 0, confidence: 50 },
      growthRate: 0,
      intervalUsed: 'month'
    };
  }

  buildPredictionResult(predictions, interval, periods, lastPeriod, mape, historyAmounts, method) {
    const totalPredicted = predictions.reduce((s,v)=>s+v,0);
    const avgPredicted = totalPredicted / periods;
    const futurePeriods = this.generateFuturePeriodLabels(lastPeriod, interval, periods);
    const chartData = historyAmounts.slice(-8).map((val,i) => ({ period: `H-${historyAmounts.length-i}`, amount: val, type: 'historique', predictedAmount: null }));
    futurePeriods.forEach((p,i) => chartData.push({ period: p, amount: Math.round(predictions[i]), type: 'prédiction', predictedAmount: Math.round(predictions[i]) }));
    return {
      monthlyAvg: Math.round(avgPredicted),
      nextQuarter: Math.round(totalPredicted),
      nextQuarterDetail: futurePeriods.map((p,i) => ({ period: p, amount: Math.round(predictions[i]) })),
      recommendation: `Prédiction basée sur ${historyAmounts.length} commandes (${method}).`,
      chartData,
      modelAccuracy: { mape: 100, confidence: 60 },
      growthRate: 0,
      intervalUsed: interval
    };
  }
}

module.exports = new ClientBudgetPredictor();