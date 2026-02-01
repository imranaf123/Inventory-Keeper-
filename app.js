// ============================================
// INVENTORY KEEPER - MAIN APPLICATION
// Developer: Imran Af
// Version: 2.2.0 - Full Screen Calculator Edition
// ============================================

const App = {
  currentScreen: 'inventory',
  inventory: [],
  notebook: {
    sections: ['Store', 'Home'],
    activeSection: 'Store',
    items: {}
  },
  calculatorMode: 'basic',
  activeBusinessCalc: null,
  settings: {
    theme: 'light',
    notifications: true,
    sounds: true
  },
  filters: {
    search: '',
    timeRange: 'all'
  },
  db: null,
  isOnline: navigator.onLine
};

// IndexedDB
const DB_NAME = 'InventoryKeeperDB';
const DB_VERSION = 2;

async function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    
    request.onsuccess = () => {
      App.db = request.result;
      resolve(App.db);
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('inventory')) {
        const store = db.createObjectStore('inventory', { keyPath: 'id' });
        store.createIndex('productName', 'productName', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }

      if (!db.objectStoreNames.contains('notebook')) {
        const store = db.createObjectStore('notebook', { keyPath: 'id' });
        store.createIndex('section', 'section', { unique: false });
      }

      if (!db.objectStoreNames.contains('calculatorHistory')) {
        const store = db.createObjectStore('calculatorHistory', { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
  });
}

const DBOps = {
  async add(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = App.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.add(data);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async put(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = App.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(data);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async delete(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = App.db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  },

  async getAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = App.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async get(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = App.db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
};

// Service Worker
async function registerSW() {
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.register('/service-worker.js');
      console.log('[App] SW registered');

      navigator.serviceWorker.addEventListener('message', handleSWMessage);

      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }

      return reg;
    } catch (error) {
      console.error('[App] SW registration failed:', error);
    }
  }
}

function handleSWMessage(event) {
  const { type, data } = event.data || {};
  
  if (type === 'NOTIFICATION_CLICK') {
    if (data?.type === 'inventory') switchScreen('inventory');
    else if (data?.type === 'notebook') switchScreen('notebook');
  } else if (type === 'SYNC_INVENTORY') {
    loadInventory();
  } else if (type === 'SYNC_NOTEBOOK') {
    loadNotebook();
  }
}

function sendNotification(title, options) {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'SHOW_NOTIFICATION',
      title,
      options
    });
  }
}

// Navigation
function switchScreen(screenId) {
  App.currentScreen = screenId;
  
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(`${screenId}-screen`)?.classList.add('active');

  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelector(`[data-screen="${screenId}"]`)?.classList.add('active');

  // FAB only on inventory screen
  const fab = document.getElementById('fab-add');
  if (fab) {
    fab.classList.toggle('hidden', screenId !== 'inventory');
  }

  if (screenId === 'analytics') renderAnalytics();
  if (screenId === 'calculator') initCalcDisplay();
}

// Inventory
async function loadInventory() {
  try {
    App.inventory = await DBOps.getAll('inventory');
    App.inventory.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    renderInventory();
  } catch (error) {
    console.error('[App] Load inventory failed:', error);
  }
}

function renderInventory() {
  const container = document.getElementById('inventory-list');
  if (!container) return;

  const filtered = filterInventory(App.inventory);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
            <line x1="12" y1="22.08" x2="12" y2="12"/>
          </svg>
        </div>
        <h3 class="empty-title">No Inventory Items</h3>
        <p class="empty-text">Add your first entry to get started</p>
        <button class="btn btn-primary" onclick="openInventoryModal()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Entry
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(item => createInventoryCard(item)).join('');
}

function createInventoryCard(item) {
  const m = Utils.calculateProfitMetrics(item.totalCost, item.quantity, item.sellingPrice1);
  const m2 = item.sellingPrice2 ? Utils.calculateProfitMetrics(item.totalCost, item.quantity, item.sellingPrice2) : null;
  const name = App.filters.search ? Utils.highlightText(item.productName, App.filters.search) : Utils.sanitize(item.productName);
  const marginClass = Utils.getMarginColorClass(m.marginPercent);

  return `
    <div class="card inventory-card" data-id="${item.id}">
      <div class="inventory-header">
        <h3 class="inventory-name">${name}</h3>
        <span class="inventory-qty">Qty: ${Utils.formatNumber(item.quantity)}</span>
      </div>
      
      <div class="inventory-details">
        <div class="detail-item">
          <span>Total Cost</span>
          <span class="detail-value">${Utils.formatCurrency(item.totalCost)}</span>
        </div>
        <div class="detail-item">
          <span>Cost/Unit</span>
          <span class="detail-value">${Utils.formatCurrency(m.costPerUnit)}</span>
        </div>
        <div class="detail-item">
          <span>Selling Price</span>
          <span class="detail-value">${Utils.formatCurrency(item.sellingPrice1)}</span>
        </div>
        ${item.sellingPrice2 ? `
        <div class="detail-item">
          <span>Alt Price</span>
          <span class="detail-value">${Utils.formatCurrency(item.sellingPrice2)}</span>
        </div>
        ` : '<div class="detail-item"></div>'}
      </div>

      <div class="profit-section">
        <div class="profit-header">
          <div class="profit-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          </div>
          <span>PROFIT METRICS</span>
        </div>
        <div class="profit-grid">
          <div class="profit-item">
            <div class="profit-label">Profit/Unit</div>
            <div class="profit-value ${m.isProfitable ? 'positive' : 'negative'}">
              ${Utils.formatCurrency(m.profitPerUnit)}
            </div>
          </div>
          <div class="profit-item">
            <div class="profit-label">Margin %</div>
            <div class="profit-value ${marginClass}">
              ${m.marginPercent.toFixed(1)}%
            </div>
          </div>
          <div class="profit-item">
            <div class="profit-label">Total Profit</div>
            <div class="profit-value ${m.isProfitable ? 'positive' : 'negative'}">
              ${Utils.formatCurrency(m.totalProfit)}
            </div>
          </div>
          <div class="profit-item">
            <div class="profit-label">Revenue</div>
            <div class="profit-value">
              ${Utils.formatCurrency(m.totalRevenue)}
            </div>
          </div>
        </div>
        ${m2 ? `
        <div class="profit-divider"></div>
        <div class="profit-grid">
          <div class="profit-item">
            <div class="profit-label">Alt Profit/Unit</div>
            <div class="profit-value ${m2.isProfitable ? 'positive' : 'negative'}">
              ${Utils.formatCurrency(m2.profitPerUnit)}
            </div>
          </div>
          <div class="profit-item">
            <div class="profit-label">Alt Margin %</div>
            <div class="profit-value ${Utils.getMarginColorClass(m2.marginPercent)}">
              ${m2.marginPercent.toFixed(1)}%
            </div>
          </div>
          <div class="profit-item">
            <div class="profit-label">Alt Total Profit</div>
            <div class="profit-value ${m2.isProfitable ? 'positive' : 'negative'}">
              ${Utils.formatCurrency(m2.totalProfit)}
            </div>
          </div>
          <div class="profit-item">
            <div class="profit-label">Alt Revenue</div>
            <div class="profit-value">
              ${Utils.formatCurrency(m2.totalRevenue)}
            </div>
          </div>
        </div>
        ` : ''}
      </div>

      ${item.notes ? `<p style="margin-top: 12px; font-size: 0.8rem; color: var(--text-muted); padding-left: 8px;">📝 ${Utils.sanitize(item.notes)}</p>` : ''}
      
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border-light); padding-left: 8px;">
        <span style="font-size: 0.75rem; color: var(--text-muted);">${Utils.timeAgo(item.createdAt)}</span>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-ghost btn-icon" onclick="editInventoryItem('${item.id}')" aria-label="Edit">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn btn-ghost btn-icon" onclick="deleteInventoryItem('${item.id}')" aria-label="Delete">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
    </div>
  `;
}

function filterInventory(items) {
  let filtered = [...items];

  if (App.filters.search) {
    const s = App.filters.search.toLowerCase();
    filtered = filtered.filter(i =>
      i.productName.toLowerCase().includes(s) ||
      (i.notes && i.notes.toLowerCase().includes(s))
    );
  }

  if (App.filters.timeRange !== 'all') {
    const range = Utils.getDateRange(App.filters.timeRange);
    filtered = filtered.filter(i => {
      const d = new Date(i.createdAt);
      return d >= range.start && d <= range.end;
    });
  }

  return filtered;
}

function openInventoryModal(item = null) {
  const modal = document.getElementById('inventory-modal');
  const form = document.getElementById('inventory-form');
  const title = document.getElementById('inventory-modal-title');

  if (item) {
    title.textContent = 'Edit Entry';
    form.dataset.editId = item.id;
    document.getElementById('inv-product').value = item.productName;
    document.getElementById('inv-quantity').value = item.quantity;
    document.getElementById('inv-cost').value = item.totalCost;
    document.getElementById('inv-price1').value = item.sellingPrice1;
    document.getElementById('inv-price2').value = item.sellingPrice2 || '';
    document.getElementById('inv-notes').value = item.notes || '';
  } else {
    title.textContent = 'New Entry';
    form.reset();
    delete form.dataset.editId;
  }

  updateLiveCalc();
  modal.classList.add('active');
  document.getElementById('inv-product').focus();
}

function closeInventoryModal() {
  document.getElementById('inventory-modal').classList.remove('active');
}

async function saveInventoryEntry() {
  const form = document.getElementById('inventory-form');
  const editId = form.dataset.editId;

  const entry = {
    id: editId || Utils.generateId(),
    productName: document.getElementById('inv-product').value.trim(),
    quantity: parseFloat(document.getElementById('inv-quantity').value) || 0,
    totalCost: parseFloat(document.getElementById('inv-cost').value) || 0,
    sellingPrice1: parseFloat(document.getElementById('inv-price1').value) || 0,
    sellingPrice2: parseFloat(document.getElementById('inv-price2').value) || null,
    notes: document.getElementById('inv-notes').value.trim(),
    createdAt: editId ? (App.inventory.find(i => i.id === editId)?.createdAt || new Date().toISOString()) : new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (!entry.productName) {
    Utils.showToast('Please enter product name', 'error');
    return;
  }
  if (entry.quantity <= 0) {
    Utils.showToast('Please enter valid quantity', 'error');
    return;
  }
  if (entry.sellingPrice1 <= 0) {
    Utils.showToast('Please enter selling price', 'error');
    return;
  }

  try {
    await DBOps.put('inventory', entry);
    
    sendNotification('📦 Inventory Updated', {
      body: `${entry.productName} - Qty: ${entry.quantity} ${editId ? 'updated' : 'added'}`,
      tag: 'inventory-update',
      data: { type: 'inventory', productName: entry.productName, quantity: entry.quantity }
    });

    if (typeof firebaseManager !== 'undefined' && navigator.onLine) {
      firebaseManager.syncInventoryEntry(entry);
    }

    closeInventoryModal();
    await loadInventory();
    Utils.showToast(editId ? 'Entry updated!' : 'Entry added!', 'success');
    Utils.vibrate([50]);
  } catch (error) {
    console.error('[App] Save failed:', error);
    Utils.showToast('Failed to save entry', 'error');
  }
}

async function editInventoryItem(id) {
  const item = App.inventory.find(i => i.id === id);
  if (item) openInventoryModal(item);
}

async function deleteInventoryItem(id) {
  if (!confirm('Delete this entry?')) return;

  try {
    await DBOps.delete('inventory', id);
    if (typeof firebaseManager !== 'undefined' && navigator.onLine) {
      firebaseManager.deleteInventoryEntry(id);
    }
    await loadInventory();
    Utils.showToast('Entry deleted', 'success');
  } catch (error) {
    console.error('[App] Delete failed:', error);
    Utils.showToast('Failed to delete', 'error');
  }
}

function updateLiveCalc() {
  const qty = parseFloat(document.getElementById('inv-quantity').value) || 0;
  const cost = parseFloat(document.getElementById('inv-cost').value) || 0;
  const price = parseFloat(document.getElementById('inv-price1').value) || 0;

  const m = Utils.calculateProfitMetrics(cost, qty, price);

  document.getElementById('live-cost-unit').textContent = Utils.formatCurrency(m.costPerUnit);
  document.getElementById('live-profit-unit').textContent = Utils.formatCurrency(m.profitPerUnit);
  document.getElementById('live-margin').textContent = m.marginPercent.toFixed(1) + '%';
  document.getElementById('live-total-profit').textContent = Utils.formatCurrency(m.totalProfit);
  
  const profitEl = document.getElementById('live-profit-unit');
  const marginEl = document.getElementById('live-margin');
  const totalEl = document.getElementById('live-total-profit');
  
  profitEl.className = 'live-calc-value ' + (m.isProfitable ? 'positive' : 'negative');
  marginEl.className = 'live-calc-value ' + (m.isProfitable ? 'positive' : 'negative');
  totalEl.className = 'live-calc-value ' + (m.isProfitable ? 'positive' : 'negative');
}

// Notebook
async function loadNotebook() {
  try {
    const items = await DBOps.getAll('notebook');
    
    App.notebook.items = {};
    App.notebook.sections.forEach(s => {
      App.notebook.items[s] = [];
    });
    
    items.forEach(item => {
      if (!App.notebook.items[item.section]) {
        if (!App.notebook.sections.includes(item.section)) {
          App.notebook.sections.push(item.section);
        }
        App.notebook.items[item.section] = [];
      }
      App.notebook.items[item.section].push(item);
    });

    Object.keys(App.notebook.items).forEach(s => {
      App.notebook.items[s].sort((a, b) => (a.order || 0) - (b.order || 0));
    });

    renderNotebook();
  } catch (error) {
    console.error('[App] Load notebook failed:', error);
  }
}

function renderNotebook() {
  const sectionsEl = document.getElementById('notebook-sections');
  const itemsEl = document.getElementById('notebook-items');
  
  if (!sectionsEl || !itemsEl) return;

  sectionsEl.innerHTML = App.notebook.sections.map(s => `
    <button class="section-tab ${s === App.notebook.activeSection ? 'active' : ''}" onclick="switchSection('${s}')">
      ${s === 'Store' ? '🏪' : s === 'Home' ? '🏠' : '📁'} ${s}
    </button>
  `).join('') + `
    <button class="section-tab add-section" onclick="addSection()">+ Add</button>
  `;

  const items = App.notebook.items[App.notebook.activeSection] || [];
  
  if (items.length === 0) {
    itemsEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
        </div>
        <h3 class="empty-title">No Items Yet</h3>
        <p class="empty-text">Add items to your ${App.notebook.activeSection} list</p>
      </div>
    `;
  } else {
    itemsEl.innerHTML = items.map(item => `
      <div class="notebook-item ${item.completed ? 'completed' : ''}" data-id="${item.id}">
        <div class="item-checkbox ${item.completed ? 'checked' : ''}" onclick="toggleItem('${item.id}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <span class="item-text">${Utils.sanitize(item.text)}</span>
        <button class="item-delete" onclick="deleteItem('${item.id}')" aria-label="Delete">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `).join('');
  }
}

function switchSection(section) {
  App.notebook.activeSection = section;
  renderNotebook();
}

async function addSection() {
  const name = prompt('Enter section name:');
  if (!name || !name.trim()) return;

  const sectionName = name.trim();
  if (App.notebook.sections.includes(sectionName)) {
    Utils.showToast('Section exists', 'warning');
    return;
  }

  App.notebook.sections.push(sectionName);
  App.notebook.items[sectionName] = [];
  App.notebook.activeSection = sectionName;
  
  Utils.storage.set('ik_notebook_sections', App.notebook.sections);
  renderNotebook();
  Utils.showToast('Section added!', 'success');
}

async function addNotebookItem() {
  const input = document.getElementById('notebook-new-item');
  const text = input.value.trim();
  
  if (!text) {
    Utils.showToast('Enter item text', 'warning');
    return;
  }

  const item = {
    id: Utils.generateId(),
    section: App.notebook.activeSection,
    text: text,
    completed: false,
    order: (App.notebook.items[App.notebook.activeSection]?.length || 0),
    createdAt: new Date().toISOString()
  };

  try {
    await DBOps.add('notebook', item);
    
    sendNotification('📝 Notebook Updated', {
      body: `${App.notebook.activeSection}: ${text} added`,
      tag: 'notebook-update',
      data: { type: 'notebook', section: App.notebook.activeSection, item: text }
    });

    if (typeof firebaseManager !== 'undefined' && navigator.onLine) {
      firebaseManager.syncNotebookItem(App.notebook.activeSection, item);
    }

    input.value = '';
    await loadNotebook();
    Utils.showToast('Item added!', 'success');
    Utils.vibrate([50]);
  } catch (error) {
    console.error('[App] Add item failed:', error);
    Utils.showToast('Failed to add', 'error');
  }
}

async function toggleItem(id) {
  try {
    const item = await DBOps.get('notebook', id);
    if (item) {
      item.completed = !item.completed;
      await DBOps.put('notebook', item);
      await loadNotebook();
    }
  } catch (error) {
    console.error('[App] Toggle failed:', error);
  }
}

async function deleteItem(id) {
  try {
    await DBOps.delete('notebook', id);
    if (typeof firebaseManager !== 'undefined' && navigator.onLine) {
      firebaseManager.deleteNotebookItem(App.notebook.activeSection, id);
    }
    await loadNotebook();
    Utils.showToast('Item deleted', 'success');
  } catch (error) {
    console.error('[App] Delete failed:', error);
  }
}

// Calculator
function initCalcDisplay() {
  updateCalcDisplay();
}

function updateCalcDisplay() {
  const exprEl = document.getElementById('calc-expression');
  const resultEl = document.getElementById('calc-result');
  
  if (exprEl && resultEl) {
    exprEl.textContent = calculator.expression || '0';
    resultEl.textContent = calculator.result;
  }
}

function handleCalcInput(value) {
  calculator.input(value);
  updateCalcDisplay();
}

function saveCalculation() {
  const entry = calculator.saveToHistory('basic');
  if (entry) {
    if (typeof firebaseManager !== 'undefined' && navigator.onLine) {
      firebaseManager.syncCalculatorHistory(entry);
    }
    Utils.showToast('Saved!', 'success');
  }
}

function showBusinessCalcs() {
  App.calculatorMode = 'business';
  document.getElementById('basic-calculator').style.display = 'none';
  document.getElementById('business-calculators').style.display = 'flex';
}

function showBasicCalc() {
  App.calculatorMode = 'basic';
  document.getElementById('basic-calculator').style.display = 'flex';
  document.getElementById('business-calculators').style.display = 'none';
  document.getElementById('business-calc-menu').style.display = 'grid';
  document.getElementById('business-calc-form').style.display = 'none';
  App.activeBusinessCalc = null;
}

function openBusinessCalc(type) {
  App.activeBusinessCalc = type;
  const calc = BusinessCalculators[type];
  if (!calc) return;

  const container = document.getElementById('business-calc-form');
  
  container.innerHTML = `
    <div style="margin-bottom: 16px;">
      <button class="btn btn-ghost" onclick="backToBusinessMenu()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
        Back
      </button>
      <h3 style="margin-top: 12px; font-size: 1.1rem; display: flex; align-items: center; gap: 12px;">
        <span style="width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; color: white; background: ${calc.gradient};">${calc.icon}</span>
        ${calc.name}
      </h3>
      <p style="color: var(--text-muted); font-size: 0.8rem; margin-top: 4px;">${calc.description}</p>
    </div>
    <form id="business-calc-inputs" onsubmit="event.preventDefault(); calcBusinessResult();">
      ${calc.fields.map(f => `
        <div class="form-group">
          <label class="form-label">${f.label}${f.required ? ' *' : ''}</label>
          <input type="${f.type}" 
                 id="bc-${f.id}" 
                 class="form-input" 
                 placeholder="${f.placeholder || ''}"
                 ${f.required ? 'required' : ''}
                 oninput="calcBusinessResult()"
                 value="${f.default || ''}">
        </div>
      `).join('')}
    </form>
    <div id="business-calc-results" class="calc-results"></div>
    <button class="btn btn-primary btn-block" style="margin-top: 16px;" onclick="saveBusinessCalc()">
      Save to History
    </button>
  `;

  document.getElementById('business-calc-menu').style.display = 'none';
  container.style.display = 'block';
}

function backToBusinessMenu() {
  document.getElementById('business-calc-menu').style.display = 'grid';
  document.getElementById('business-calc-form').style.display = 'none';
  App.activeBusinessCalc = null;
}

function calcBusinessResult() {
  const calc = BusinessCalculators[App.activeBusinessCalc];
  if (!calc) return;

  const inputs = {};
  calc.fields.forEach(f => {
    const el = document.getElementById(`bc-${f.id}`);
    inputs[f.id] = el ? el.value : '';
  });

  const results = calc.calculate(inputs);
  
  document.getElementById('business-calc-results').innerHTML = results.map(r => `
    <div class="calc-result-item ${r.highlight ? 'highlight' : ''}">
      <span class="result-label">${r.icon || ''} ${r.label}</span>
      <span class="result-value ${typeof r.value === 'number' && r.value >= 0 ? 'positive' : ''}">${formatBizValue(r.value, r.format)}</span>
    </div>
  `).join('');
}

function formatBizValue(value, format) {
  if (format === 'currency') return FormatHelpers.currency(value);
  if (format === 'percent') return FormatHelpers.percent(value);
  return FormatHelpers.text(value);
}

function saveBusinessCalc() {
  const calc = BusinessCalculators[App.activeBusinessCalc];
  if (!calc) return;

  const inputs = {};
  calc.fields.forEach(f => {
    const el = document.getElementById(`bc-${f.id}`);
    inputs[f.id] = el ? el.value : '';
  });

  const entry = {
    id: Utils.generateId(),
    type: App.activeBusinessCalc,
    calcName: calc.name,
    inputs: inputs,
    results: calc.calculate(inputs),
    timestamp: Date.now()
  };

  calculator.history.unshift(entry);
  calculator.saveHistoryToStorage();

  if (typeof firebaseManager !== 'undefined' && navigator.onLine) {
    firebaseManager.syncCalculatorHistory(entry);
  }

  Utils.showToast('Saved!', 'success');
}

function showCalcHistory() {
  const modal = document.getElementById('calc-history-modal');
  const container = document.getElementById('calc-history-list');
  
  const history = calculator.getHistory(null, 50);
  
  if (history.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/></svg>
        </div>
        <h3 class="empty-title">No History</h3>
        <p class="empty-text">Saved calculations appear here</p>
      </div>
    `;
  } else {
    container.innerHTML = history.map(e => {
      if (e.type === 'basic') {
        return `
          <div style="padding: 14px; border-bottom: 1px solid var(--border-light);">
            <div style="font-size: 0.85rem; color: var(--text-muted); word-break: break-all;">${e.expression}</div>
            <div style="font-size: 1.1rem; font-weight: 700; color: var(--text-primary);">= ${e.result}</div>
            <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 4px;">${Utils.formatDate(e.timestamp, 'full')}</div>
          </div>
        `;
      } else {
        const c = BusinessCalculators[e.type];
        return `
          <div style="padding: 14px; border-bottom: 1px solid var(--border-light);">
            <div style="font-size: 0.85rem; color: var(--text-muted); display: flex; align-items: center; gap: 6px;">
              ${c?.icon || '📊'} ${e.calcName || e.type}
            </div>
            <div style="font-size: 1rem; font-weight: 700; color: var(--text-primary);">${e.results?.[0]?.label}: ${formatBizValue(e.results?.[0]?.value, e.results?.[0]?.format)}</div>
            <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 4px;">${Utils.formatDate(e.timestamp, 'full')}</div>
          </div>
        `;
      }
    }).join('');
  }

  modal.classList.add('active');
}

function closeCalcHistory() {
  document.getElementById('calc-history-modal').classList.remove('active');
}

// Analytics
function renderAnalytics() {
  renderSummary();
  renderCalendar();
  renderProfitChart();
}

function renderSummary() {
  const container = document.getElementById('analytics-summary');
  if (!container) return;

  const items = filterInventory(App.inventory);
  
  let totalProfit = 0;
  let totalCost = 0;
  let totalRevenue = 0;
  
  items.forEach(item => {
    const m = Utils.calculateProfitMetrics(item.totalCost, item.quantity, item.sellingPrice1);
    totalProfit += m.totalProfit;
    totalCost += item.totalCost;
    totalRevenue += m.totalRevenue;
  });

  const avgMargin = totalCost > 0 ? (totalProfit / totalCost) * 100 : 0;

  container.innerHTML = `
    <div class="summary-card">
      <div class="summary-icon" style="background: var(--gradient-warning);">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
      </div>
      <div class="summary-value">${Utils.formatCurrency(totalProfit)}</div>
      <div class="summary-label">Total Profit</div>
    </div>
    <div class="summary-card">
      <div class="summary-icon" style="background: var(--gradient-primary);">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
      </div>
      <div class="summary-value">${items.length}</div>
      <div class="summary-label">Items</div>
    </div>
    <div class="summary-card">
      <div class="summary-icon" style="background: var(--gradient-success);">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
      </div>
      <div class="summary-value">${avgMargin.toFixed(1)}%</div>
      <div class="summary-label">Avg Margin</div>
    </div>
    <div class="summary-card">
      <div class="summary-icon" style="background: var(--gradient-info);">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
      </div>
      <div class="summary-value">${Utils.formatCurrency(totalRevenue)}</div>
      <div class="summary-label">Revenue</div>
    </div>
  `;
}

function renderCalendar() {
  const container = document.getElementById('analytics-calendar');
  if (!container) return;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startDay = firstDay.getDay();
  const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  
  const dateMap = {};
  App.inventory.forEach(item => {
    const date = new Date(item.createdAt).toDateString();
    if (!dateMap[date]) dateMap[date] = [];
    dateMap[date].push(item);
  });

  let html = `
    <h3 style="margin-bottom: 12px; font-size: 0.95rem; font-weight: 700;">${firstDay.toLocaleString('default', { month: 'long' })} ${year}</h3>
    <div class="calendar-grid">
      ${days.map(d => `<div class="calendar-header">${d}</div>`).join('')}
  `;

  for (let i = 0; i < startDay; i++) {
    html += '<div class="calendar-day" style="visibility: hidden;"></div>';
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    const date = new Date(year, month, day);
    const isToday = date.toDateString() === now.toDateString();
    const hasData = dateMap[date.toDateString()];
    
    let cls = '';
    if (hasData) {
      let dayProfit = 0;
      hasData.forEach(item => {
        const m = Utils.calculateProfitMetrics(item.totalCost, item.quantity, item.sellingPrice1);
        dayProfit += m.totalProfit;
      });
      cls = dayProfit > 1000 ? 'high-profit' : 'has-data';
    }

    html += `<div class="calendar-day ${isToday ? 'today' : ''} ${cls}" onclick="showDayDetails('${date.toISOString()}')">${day}</div>`;
  }

  html += '</div>';
  container.innerHTML = html;
}

function showDayDetails(dateStr) {
  const date = new Date(dateStr);
  const items = App.inventory.filter(item => {
    return new Date(item.createdAt).toDateString() === date.toDateString();
  });

  if (items.length === 0) {
    Utils.showToast('No entries for this day', 'info');
    return;
  }

  let totalProfit = 0;
  items.forEach(item => {
    const m = Utils.calculateProfitMetrics(item.totalCost, item.quantity, item.sellingPrice1);
    totalProfit += m.totalProfit;
  });

  Utils.showToast(`${items.length} entries, Profit: ${Utils.formatCurrency(totalProfit)}`, 'info');
}

function renderProfitChart() {
  const container = document.getElementById('profit-chart');
  if (!container) return;

  const data = App.inventory.map(item => {
    const m = Utils.calculateProfitMetrics(item.totalCost, item.quantity, item.sellingPrice1);
    return { name: item.productName, profit: m.totalProfit, margin: m.marginPercent };
  });

  data.sort((a, b) => b.profit - a.profit);
  const top = data.slice(0, 10);

  if (top.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
        </div>
        <h3 class="empty-title">No Data</h3>
        <p class="empty-text">Add items to see analysis</p>
      </div>
    `;
    return;
  }

  const maxProfit = Math.max(...top.map(t => Math.abs(t.profit)));

  container.innerHTML = `
    <h3 style="margin-bottom: 12px; font-size: 0.95rem; font-weight: 700;">Top Products by Profit</h3>
    <div style="display: flex; flex-direction: column; gap: 8px;">
      ${top.map(item => {
        const width = maxProfit > 0 ? (Math.abs(item.profit) / maxProfit) * 100 : 0;
        const color = item.margin > 30 ? 'var(--gradient-success)' : item.margin > 15 ? 'var(--gradient-warning)' : 'var(--gradient-danger)';
        return `
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="width: 80px; font-size: 0.75rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${item.name}">${item.name.substring(0, 10)}${item.name.length > 10 ? '…' : ''}</span>
            <div style="flex: 1; height: 24px; background: var(--bg-input); border-radius: 6px; overflow: hidden;">
              <div style="height: 100%; width: ${width}%; background: ${color}; border-radius: 6px; transition: width 0.5s ease;"></div>
            </div>
            <span style="width: 70px; font-size: 0.8rem; font-weight: 700; text-align: right;">${Utils.formatCurrency(item.profit)}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// Search & Filters
const handleSearch = Utils.debounce((value) => {
  App.filters.search = value;
  renderInventory();
}, 300);

function setTimeFilter(filter) {
  App.filters.timeRange = filter;
  
  document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
  document.querySelector(`[data-filter="${filter}"]`)?.classList.add('active');
  
  renderInventory();
  if (App.currentScreen === 'analytics') renderAnalytics();
}

// Settings
function loadSettings() {
  const saved = Utils.storage.get('ik_settings', App.settings);
  App.settings = { ...App.settings, ...saved };
  applyTheme(App.settings.theme);
  
  const savedSections = Utils.storage.get('ik_notebook_sections');
  if (savedSections) App.notebook.sections = savedSections;
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  App.settings.theme = theme;
  Utils.storage.set('ik_settings', App.settings);
  
  document.querySelectorAll('.theme-option').forEach(o => o.classList.remove('active'));
  document.querySelector(`.theme-option.${theme}`)?.classList.add('active');
}

function toggleSetting(setting) {
  App.settings[setting] = !App.settings[setting];
  Utils.storage.set('ik_settings', App.settings);
  
  const toggle = document.querySelector(`[data-setting="${setting}"]`);
  if (toggle) toggle.classList.toggle('active', App.settings[setting]);

  if (setting === 'notifications' && App.settings.notifications) {
    Notification.requestPermission();
  }
}

// Online/Offline
function handleOnlineStatus() {
  App.isOnline = navigator.onLine;
  
  const indicator = document.getElementById('sync-indicator');
  if (indicator) {
    indicator.classList.toggle('offline', !App.isOnline);
    indicator.title = App.isOnline ? 'Online' : 'Offline';
  }

  if (App.isOnline) syncAllData();
}

async function syncAllData() {
  if (typeof firebaseManager !== 'undefined' && navigator.onLine) {
    const indicator = document.getElementById('sync-indicator');
    if (indicator) indicator.classList.add('syncing');
    
    await firebaseManager.processSyncQueue();
    
    setTimeout(() => {
      if (indicator) indicator.classList.remove('syncing');
    }, 1000);
  }
}

// Initialize
async function initApp() {
  try {
    await initDB();
    loadSettings();
    await registerSW();

    if (typeof firebaseManager !== 'undefined') {
      await firebaseManager.init();
      
      firebaseManager.listenToInventory((action, data) => {
        if (action === 'added' || action === 'changed') {
          DBOps.put('inventory', data).then(loadInventory);
        } else if (action === 'removed') {
          DBOps.delete('inventory', data.id).then(loadInventory);
        }
      });

      firebaseManager.listenToNotebook(() => loadNotebook());
      firebaseManager.listenToNotifications((n) => console.log('[App] Notification:', n));
    }

    await Promise.all([loadInventory(), loadNotebook()]);
    calculator.loadHistoryFromStorage();
    setupEventListeners();

    window.addEventListener('online', handleOnlineStatus);
    window.addEventListener('offline', handleOnlineStatus);
    handleOnlineStatus();

    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const screen = params.get('screen');
    
    if (action === 'add-inventory') openInventoryModal();
    else if (action === 'calculator' || screen === 'calculator') switchScreen('calculator');
    else if (screen) switchScreen(screen);

    console.log('[App] Initialized v2.2.0');
  } catch (error) {
    console.error('[App] Init failed:', error);
    Utils.showToast('Failed to initialize', 'error');
  }
}

function setupEventListeners() {
  ['inv-quantity', 'inv-cost', 'inv-price1'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateLiveCalc);
  });

  document.getElementById('search-input')?.addEventListener('input', (e) => handleSearch(e.target.value));

  document.getElementById('notebook-new-item')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addNotebookItem();
  });

  document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
    }
  });
}

document.addEventListener('DOMContentLoaded', initApp);
