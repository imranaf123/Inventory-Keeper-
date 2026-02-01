// ============================================
// INVENTORY KEEPER - CALCULATOR MODULE
// Developer: Imran Af
// Version: 2.2.0
// ============================================

class Calculator {
  constructor() {
    this.expression = '';
    this.result = '0';
    this.history = [];
    this.lastAnswer = 0;
    this.isNewCalculation = true;
    this.maxHistoryDays = 30;
    this.openParens = 0;
  }

  input(char) {
    if (this.isNewCalculation && !this.isOperator(char) && char !== '(' && char !== ')') {
      this.expression = '';
      this.isNewCalculation = false;
    }

    switch (char) {
      case 'C':
        this.clear();
        break;
      case 'AC':
        this.allClear();
        break;
      case 'DEL':
        this.delete();
        break;
      case '=':
        this.calculate();
        break;
      case '±':
        this.toggleSign();
        break;
      case '√':
        this.squareRoot();
        break;
      case 'x²':
        this.square();
        break;
      case '%':
        this.percentage();
        break;
      case 'ANS':
        this.expression += this.lastAnswer;
        this.updateLiveResult();
        break;
      case '()':
        this.handleParentheses();
        break;
      default:
        this.appendChar(char);
    }

    return { expression: this.expression, result: this.result };
  }

  appendChar(char) {
    const lastChar = this.expression.slice(-1);
    
    if (this.isOperator(char)) {
      if (this.isOperator(lastChar)) {
        this.expression = this.expression.slice(0, -1);
      }
      if (this.expression === '' && char !== '-') return;
    }

    if (char === '.') {
      const parts = this.expression.split(/[+\-×÷()]/);
      const currentNumber = parts[parts.length - 1];
      if (currentNumber.includes('.')) return;
      if (currentNumber === '' || this.isOperator(lastChar) || lastChar === '(') {
        this.expression += '0';
      }
    }

    this.expression += char;
    this.updateLiveResult();
  }

  handleParentheses() {
    const lastChar = this.expression.slice(-1);
    
    if (this.openParens === 0 || lastChar === '' || lastChar === '(' || this.isOperator(lastChar)) {
      this.expression += '(';
      this.openParens++;
    } else if (this.openParens > 0 && !this.isOperator(lastChar) && lastChar !== '(') {
      this.expression += ')';
      this.openParens--;
    } else {
      this.expression += '(';
      this.openParens++;
    }
    
    this.updateLiveResult();
  }

  isOperator(char) {
    return ['+', '-', '×', '÷', '*', '/'].includes(char);
  }

  clear() {
    this.expression = '';
    this.result = '0';
    this.isNewCalculation = true;
    this.openParens = 0;
  }

  allClear() {
    this.clear();
    this.lastAnswer = 0;
  }

  delete() {
    const lastChar = this.expression.slice(-1);
    if (lastChar === '(') this.openParens--;
    if (lastChar === ')') this.openParens++;
    
    this.expression = this.expression.slice(0, -1);
    this.updateLiveResult();
  }

  toggleSign() {
    if (!this.expression) return;
    
    const match = this.expression.match(/([\d.]+)$/);
    if (match) {
      const num = match[1];
      const prefix = this.expression.slice(0, -num.length);
      
      if (prefix.endsWith('(-')) {
        this.expression = prefix.slice(0, -2) + num;
        this.openParens--;
      } else if (prefix.endsWith('-') && (prefix.length === 1 || this.isOperator(prefix.slice(-2, -1)))) {
        this.expression = prefix.slice(0, -1) + num;
      } else {
        this.expression = prefix + '(-' + num;
        this.openParens++;
      }
    }
    this.updateLiveResult();
  }

  squareRoot() {
    try {
      const value = this.evaluateExpression(this.expression);
      if (value >= 0) {
        const sqrtVal = Math.sqrt(value);
        this.result = this.formatResult(sqrtVal);
        this.lastAnswer = sqrtVal;
        this.expression = `√(${this.expression})`;
        this.isNewCalculation = true;
      } else {
        this.result = 'Error';
      }
    } catch (e) {
      this.result = 'Error';
    }
  }

  square() {
    try {
      const value = this.evaluateExpression(this.expression);
      const squared = value * value;
      this.result = this.formatResult(squared);
      this.lastAnswer = squared;
      this.expression = `(${this.expression})²`;
      this.isNewCalculation = true;
    } catch (e) {
      this.result = 'Error';
    }
  }

  percentage() {
    try {
      const value = this.evaluateExpression(this.expression);
      const percentValue = value / 100;
      this.result = this.formatResult(percentValue);
      this.expression = `${this.expression}%`;
      this.isNewCalculation = true;
    } catch (e) {
      // Keep expression
    }
  }

  updateLiveResult() {
    if (!this.expression) {
      this.result = '0';
      return;
    }

    try {
      let evalExpr = this.expression;
      let opens = (evalExpr.match(/\(/g) || []).length;
      let closes = (evalExpr.match(/\)/g) || []).length;
      evalExpr += ')'.repeat(opens - closes);
      
      const value = this.evaluateExpression(evalExpr);
      if (!isNaN(value) && isFinite(value)) {
        this.result = this.formatResult(value);
      }
    } catch (e) {
      // Keep previous result
    }
  }

  calculate() {
    if (!this.expression) return;

    try {
      let evalExpr = this.expression;
      let opens = (evalExpr.match(/\(/g) || []).length;
      let closes = (evalExpr.match(/\)/g) || []).length;
      if (opens > closes) {
        evalExpr += ')'.repeat(opens - closes);
        this.expression = evalExpr;
      }
      
      const value = this.evaluateExpression(evalExpr);
      this.result = this.formatResult(value);
      this.lastAnswer = value;
      this.isNewCalculation = true;
      this.openParens = 0;
    } catch (e) {
      this.result = 'Error';
    }
  }

  evaluateExpression(expr) {
    if (!expr) return 0;
    
    let jsExpr = expr
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/%/g, '/100')
      .replace(/²/g, '**2')
      .replace(/√\(/g, 'Math.sqrt(');

    jsExpr = jsExpr.replace(/[+\-*/]$/, '');

    if (!/^[\d+\-*/().Math sqrt\s]+$/.test(jsExpr.replace(/Math\.sqrt/g, ''))) {
      throw new Error('Invalid expression');
    }

    try {
      const result = new Function('return ' + jsExpr)();
      return result;
    } catch (e) {
      throw new Error('Calculation error');
    }
  }

  formatResult(value) {
    if (isNaN(value) || !isFinite(value)) return 'Error';
    
    if (Math.abs(value) > 1e12 || (Math.abs(value) < 1e-10 && value !== 0)) {
      return value.toExponential(6);
    }

    const rounded = Math.round(value * 1e10) / 1e10;
    const parts = rounded.toString().split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    
    return parts.join('.');
  }

  saveToHistory(type = 'basic') {
    if (!this.expression || this.result === 'Error') return null;

    const entry = {
      id: Date.now().toString() + '_' + Math.random().toString(36).substr(2, 5),
      type: type,
      expression: this.expression,
      result: this.result,
      timestamp: Date.now()
    };

    this.history.unshift(entry);
    this.cleanOldHistory();
    this.saveHistoryToStorage();

    return entry;
  }

  cleanOldHistory() {
    const cutoff = Date.now() - (this.maxHistoryDays * 24 * 60 * 60 * 1000);
    this.history = this.history.filter(h => h.timestamp > cutoff);
  }

  saveHistoryToStorage() {
    try {
      localStorage.setItem('ik_calculator_history', JSON.stringify(this.history));
    } catch (e) {
      console.error('Failed to save calculator history:', e);
    }
  }

  loadHistoryFromStorage() {
    try {
      const saved = localStorage.getItem('ik_calculator_history');
      if (saved) {
        this.history = JSON.parse(saved);
        this.cleanOldHistory();
      }
    } catch (e) {
      this.history = [];
    }
  }

  getHistory(type = null, limit = 50) {
    let filtered = this.history;
    if (type) {
      filtered = this.history.filter(h => h.type === type);
    }
    return filtered.slice(0, limit);
  }

  clearHistory() {
    this.history = [];
    this.saveHistoryToStorage();
  }
}

// Business Calculators
const BusinessCalculators = {
  profit: {
    name: 'Profit Calculator',
    icon: '💰',
    gradient: 'linear-gradient(135deg, #f7971e 0%, #ffd200 100%)',
    description: 'Calculate profit from cost and selling price',
    fields: [
      { id: 'costPrice', label: 'Cost Price (PKR)', type: 'number', required: true, placeholder: 'Enter cost price' },
      { id: 'sellingPrice', label: 'Selling Price (PKR)', type: 'number', required: true, placeholder: 'Enter selling price' }
    ],
    calculate(inputs) {
      const cost = parseFloat(inputs.costPrice) || 0;
      const selling = parseFloat(inputs.sellingPrice) || 0;
      const profit = selling - cost;
      const marginPercent = cost > 0 ? (profit / cost) * 100 : 0;
      const markupPercent = selling > 0 ? (profit / selling) * 100 : 0;

      return [
        { label: 'Profit Amount', value: profit, format: 'currency', highlight: profit >= 0, icon: '💵' },
        { label: 'Margin % (on cost)', value: marginPercent, format: 'percent', icon: '📈' },
        { label: 'Markup % (on price)', value: markupPercent, format: 'percent', icon: '📊' }
      ];
    }
  },

  margin: {
    name: 'Margin Calculator',
    icon: '📊',
    gradient: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
    description: 'Find selling price from desired margin',
    fields: [
      { id: 'costPrice', label: 'Cost Price (PKR)', type: 'number', required: true, placeholder: 'Enter cost price' },
      { id: 'marginPercent', label: 'Desired Margin %', type: 'number', required: true, placeholder: 'Enter margin %' },
      { id: 'quantity', label: 'Quantity (optional)', type: 'number', required: false, placeholder: 'Enter quantity' }
    ],
    calculate(inputs) {
      const cost = parseFloat(inputs.costPrice) || 0;
      const margin = parseFloat(inputs.marginPercent) || 0;
      const qty = parseFloat(inputs.quantity) || 1;
      
      const sellingPrice = cost * (1 + margin / 100);
      const profitPerUnit = sellingPrice - cost;
      const totalProfit = profitPerUnit * qty;

      return [
        { label: 'Selling Price', value: sellingPrice, format: 'currency', highlight: true, icon: '🏷️' },
        { label: 'Profit per Unit', value: profitPerUnit, format: 'currency', icon: '💰' },
        { label: 'Total Profit', value: totalProfit, format: 'currency', icon: '💵' }
      ];
    }
  },

  bulk: {
    name: 'Bulk Pricing',
    icon: '📦',
    gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    description: 'Calculate bulk order pricing',
    fields: [
      { id: 'unitPrice', label: 'Unit Price (PKR)', type: 'number', required: true, placeholder: 'Enter unit price' },
      { id: 'quantity', label: 'Quantity', type: 'number', required: true, placeholder: 'Enter quantity' },
      { id: 'marginPercent', label: 'Margin % (optional)', type: 'number', required: false, placeholder: 'Default: 20%', default: 20 }
    ],
    calculate(inputs) {
      const unitPrice = parseFloat(inputs.unitPrice) || 0;
      const qty = parseFloat(inputs.quantity) || 1;
      const margin = parseFloat(inputs.marginPercent) || 20;
      
      const totalCost = unitPrice * qty;
      const suggestedSelling = unitPrice * (1 + margin / 100);
      const totalRevenue = suggestedSelling * qty;
      const totalProfit = totalRevenue - totalCost;

      return [
        { label: 'Total Cost', value: totalCost, format: 'currency', icon: '💳' },
        { label: 'Suggested Price/Unit', value: suggestedSelling, format: 'currency', icon: '🏷️' },
        { label: 'Total Revenue', value: totalRevenue, format: 'currency', icon: '📈' },
        { label: 'Total Profit', value: totalProfit, format: 'currency', highlight: true, icon: '💰' }
      ];
    }
  },

  discount: {
    name: 'Discount Calculator',
    icon: '🏷️',
    gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    description: 'Calculate discounted prices',
    fields: [
      { id: 'originalPrice', label: 'Original Price (PKR)', type: 'number', required: true, placeholder: 'Enter original price' },
      { id: 'discountPercent', label: 'Discount %', type: 'number', required: false, placeholder: 'Enter discount %' },
      { id: 'discountAmount', label: 'OR Discount Amount (PKR)', type: 'number', required: false, placeholder: 'Enter discount amount' }
    ],
    calculate(inputs) {
      const original = parseFloat(inputs.originalPrice) || 0;
      let discountAmt = parseFloat(inputs.discountAmount) || 0;
      let discountPct = parseFloat(inputs.discountPercent) || 0;

      if (discountPct > 0 && discountAmt === 0) {
        discountAmt = original * (discountPct / 100);
      } else if (discountAmt > 0 && discountPct === 0) {
        discountPct = original > 0 ? (discountAmt / original) * 100 : 0;
      }

      const finalPrice = original - discountAmt;

      return [
        { label: 'Final Price', value: finalPrice, format: 'currency', highlight: true, icon: '✨' },
        { label: 'You Save', value: discountAmt, format: 'currency', icon: '💸' },
        { label: 'Discount %', value: discountPct, format: 'percent', icon: '📉' }
      ];
    }
  },

  markup: {
    name: 'Markup Calculator',
    icon: '💵',
    gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    description: 'Calculate price with markup',
    fields: [
      { id: 'cost', label: 'Cost (PKR)', type: 'number', required: true, placeholder: 'Enter cost' },
      { id: 'markupPercent', label: 'Markup %', type: 'number', required: true, placeholder: 'Enter markup %' }
    ],
    calculate(inputs) {
      const cost = parseFloat(inputs.cost) || 0;
      const markup = parseFloat(inputs.markupPercent) || 0;
      
      const markupAmount = cost * (markup / 100);
      const sellingPrice = cost + markupAmount;
      const marginPercent = sellingPrice > 0 ? (markupAmount / sellingPrice) * 100 : 0;

      return [
        { label: 'Selling Price', value: sellingPrice, format: 'currency', highlight: true, icon: '🏷️' },
        { label: 'Profit Amount', value: markupAmount, format: 'currency', icon: '💰' },
        { label: 'Margin %', value: marginPercent, format: 'percent', icon: '📊' }
      ];
    }
  },

  comparison: {
    name: 'Price Comparison',
    icon: '🔄',
    gradient: 'linear-gradient(135deg, #2193b0 0%, #6dd5ed 100%)',
    description: 'Compare two products',
    fields: [
      { id: 'priceA', label: 'Product A - Price (PKR)', type: 'number', required: true, placeholder: 'Price of A' },
      { id: 'qtyA', label: 'Product A - Quantity', type: 'number', required: true, placeholder: 'Quantity of A' },
      { id: 'priceB', label: 'Product B - Price (PKR)', type: 'number', required: true, placeholder: 'Price of B' },
      { id: 'qtyB', label: 'Product B - Quantity', type: 'number', required: true, placeholder: 'Quantity of B' }
    ],
    calculate(inputs) {
      const priceA = parseFloat(inputs.priceA) || 0;
      const qtyA = parseFloat(inputs.qtyA) || 1;
      const priceB = parseFloat(inputs.priceB) || 0;
      const qtyB = parseFloat(inputs.qtyB) || 1;

      const unitPriceA = qtyA > 0 ? priceA / qtyA : 0;
      const unitPriceB = qtyB > 0 ? priceB / qtyB : 0;
      
      const betterDeal = unitPriceA < unitPriceB ? 'Product A' : unitPriceA > unitPriceB ? 'Product B' : 'Same Price';
      const savings = Math.abs(unitPriceA - unitPriceB);
      const savingsPercent = Math.max(unitPriceA, unitPriceB) > 0 
        ? (savings / Math.max(unitPriceA, unitPriceB)) * 100 : 0;

      return [
        { label: 'Unit Price A', value: unitPriceA, format: 'currency', highlight: unitPriceA < unitPriceB, icon: '🅰️' },
        { label: 'Unit Price B', value: unitPriceB, format: 'currency', highlight: unitPriceB < unitPriceA, icon: '🅱️' },
        { label: 'Better Deal', value: betterDeal, format: 'text', highlight: true, icon: '🏆' },
        { label: 'You Save', value: savings, format: 'currency', icon: '💸' },
        { label: 'Savings %', value: savingsPercent, format: 'percent', icon: '📈' }
      ];
    }
  }
};

const FormatHelpers = {
  currency(value) {
    if (value === null || value === undefined || isNaN(value)) return 'PKR 0';
    const formatted = new Intl.NumberFormat('en-PK', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(Math.abs(value));
    return value < 0 ? `-PKR ${formatted}` : `PKR ${formatted}`;
  },

  percent(value) {
    if (value === null || value === undefined || isNaN(value)) return '0%';
    return value.toFixed(1) + '%';
  },

  text(value) {
    return String(value);
  }
};

const calculator = new Calculator();
calculator.loadHistoryFromStorage();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Calculator, BusinessCalculators, FormatHelpers, calculator };
}
