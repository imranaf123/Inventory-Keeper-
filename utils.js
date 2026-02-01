// ============================================
// INVENTORY KEEPER - UTILITY FUNCTIONS
// Developer: Imran Af
// Version: 2.2.0
// ============================================

const Utils = {
  // Format currency in PKR
  formatCurrency(amount) {
    if (amount === null || amount === undefined || isNaN(amount)) return 'PKR 0';
    const num = parseFloat(amount);
    const formatted = new Intl.NumberFormat('en-PK', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(Math.abs(num));
    return num < 0 ? `-PKR ${formatted}` : `PKR ${formatted}`;
  },

  // Format number with commas
  formatNumber(num) {
    if (num === null || num === undefined || isNaN(num)) return '0';
    return new Intl.NumberFormat('en-PK').format(num);
  },

  // Parse currency string to number
  parseCurrency(str) {
    if (!str) return 0;
    return parseFloat(String(str).replace(/[^0-9.-]/g, '')) || 0;
  },

  // Generate unique ID
  generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  },

  // Format date
  formatDate(date, format = 'short') {
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    
    const options = {
      short: { day: 'numeric', month: 'short', year: 'numeric' },
      long: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
      time: { hour: '2-digit', minute: '2-digit' },
      full: { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
      monthYear: { month: 'long', year: 'numeric' }
    };
    
    return d.toLocaleDateString('en-PK', options[format] || options.short);
  },

  // Format relative time
  timeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    
    const intervals = [
      { label: 'year', seconds: 31536000 },
      { label: 'month', seconds: 2592000 },
      { label: 'week', seconds: 604800 },
      { label: 'day', seconds: 86400 },
      { label: 'hour', seconds: 3600 },
      { label: 'minute', seconds: 60 }
    ];
    
    for (const interval of intervals) {
      const count = Math.floor(seconds / interval.seconds);
      if (count >= 1) {
        return `${count} ${interval.label}${count > 1 ? 's' : ''} ago`;
      }
    }
    return 'Just now';
  },

  // Debounce function
  debounce(func, wait = 300) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  },

  // Throttle function
  throttle(func, limit = 100) {
    let inThrottle;
    return function(...args) {
      if (!inThrottle) {
        func.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  },

  // Deep clone object
  deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  },

  // Calculate comprehensive profit metrics
  // FIXED: Now shows distinct values for each metric
  calculateProfitMetrics(totalCost, quantity, sellingPrice) {
    const qty = quantity > 0 ? quantity : 1;
    const costPerUnit = totalCost / qty;
    const profitPerUnit = sellingPrice - costPerUnit;
    const totalProfit = profitPerUnit * qty;
    const totalRevenue = sellingPrice * qty;
    
    // Margin % = (Profit / Cost) * 100 - How much you gain relative to what you spent
    const marginPercent = costPerUnit > 0 ? (profitPerUnit / costPerUnit) * 100 : 0;
    
    // Markup % = (Profit / Selling Price) * 100 - Profit as percentage of selling price
    const markupPercent = sellingPrice > 0 ? (profitPerUnit / sellingPrice) * 100 : 0;
    
    // ROI = (Total Profit / Total Investment) * 100
    const roiPercent = totalCost > 0 ? (totalProfit / totalCost) * 100 : 0;
    
    return {
      costPerUnit: Math.round(costPerUnit * 100) / 100,
      profitPerUnit: Math.round(profitPerUnit * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      totalCost: Math.round(totalCost * 100) / 100,
      marginPercent: Math.round(marginPercent * 100) / 100,
      markupPercent: Math.round(markupPercent * 100) / 100,
      roiPercent: Math.round(roiPercent * 100) / 100,
      isProfitable: profitPerUnit > 0
    };
  },

  // Validate email format
  validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  },

  // Sanitize string for safe display
  sanitize(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  // Local storage helpers
  storage: {
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (e) {
        console.error('[Storage] Set error:', e);
        return false;
      }
    },
    
    get(key, defaultValue = null) {
      try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
      } catch (e) {
        console.error('[Storage] Get error:', e);
        return defaultValue;
      }
    },
    
    remove(key) {
      try {
        localStorage.removeItem(key);
        return true;
      } catch (e) {
        console.error('[Storage] Remove error:', e);
        return false;
      }
    },

    clear() {
      try {
        localStorage.clear();
        return true;
      } catch (e) {
        console.error('[Storage] Clear error:', e);
        return false;
      }
    }
  },

  // Show toast notification
  showToast(message, type = 'info', duration = 3000) {
    const existingToast = document.querySelector('.toast-notification');
    if (existingToast) existingToast.remove();
    
    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;
    
    const icons = {
      success: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
      error: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
      warning: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
      info: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`
    };
    
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-message">${message}</span>
    `;
    
    document.body.appendChild(toast);
    
    requestAnimationFrame(() => {
      toast.classList.add('toast-show');
    });
    
    setTimeout(() => {
      toast.classList.remove('toast-show');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  // Animate element
  animate(element, animation, duration = 300) {
    return new Promise(resolve => {
      element.style.animation = `${animation} ${duration}ms ease-out`;
      setTimeout(() => {
        element.style.animation = '';
        resolve();
      }, duration);
    });
  },

  // Check online status
  isOnline() {
    return navigator.onLine;
  },

  // Get date range based on filter type
  getDateRange(filter) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    switch (filter) {
      case 'week':
        const weekAgo = new Date(today);
        weekAgo.setDate(weekAgo.getDate() - 7);
        return { start: weekAgo, end: now };
      case 'month':
        const monthAgo = new Date(today);
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        return { start: monthAgo, end: now };
      case 'year':
        const yearAgo = new Date(today);
        yearAgo.setFullYear(yearAgo.getFullYear() - 1);
        return { start: yearAgo, end: now };
      case 'thisMonth':
        return { 
          start: new Date(now.getFullYear(), now.getMonth(), 1), 
          end: now 
        };
      case 'thisYear':
        return { 
          start: new Date(now.getFullYear(), 0, 1), 
          end: now 
        };
      default:
        return { start: new Date(0), end: now };
    }
  },

  // Highlight search text
  highlightText(text, searchTerm) {
    if (!searchTerm) return Utils.sanitize(text);
    const sanitizedText = Utils.sanitize(text);
    const regex = new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return sanitizedText.replace(regex, '<mark class="search-highlight">$1</mark>');
  },

  // Vibrate device
  vibrate(pattern = [50]) {
    if ('vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  },

  // Format bytes
  formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(decimals)) + ' ' + sizes[i];
  },

  // Get contrasting text color
  getContrastColor(hexcolor) {
    if (!hexcolor) return '#000000';
    const hex = hexcolor.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
    return (yiq >= 128) ? '#000000' : '#ffffff';
  },

  // Get margin color class based on value
  getMarginColorClass(margin) {
    if (margin >= 30) return 'margin-excellent';
    if (margin >= 20) return 'margin-good';
    if (margin >= 10) return 'margin-fair';
    if (margin >= 0) return 'margin-low';
    return 'margin-negative';
  },

  // Format percentage with sign
  formatPercent(value, showSign = false) {
    const formatted = Math.abs(value).toFixed(1) + '%';
    if (!showSign) return formatted;
    return value >= 0 ? `+${formatted}` : `-${formatted}`;
  }
};

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Utils;
}
