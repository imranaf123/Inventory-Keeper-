// ============================================
// INVENTORY KEEPER - FIREBASE MODULE
// Developer: Imran Af
// Version: 2.2.0
// ============================================

const FirebaseConfig = {
  apiKey: "AIzaSyD06tTD5NHva4LkYR71ioRxJOq_vE5rK2g",
  authDomain: "salespulse-687ed.firebaseapp.com",
  projectId: "salespulse-687ed",
  storageBucket: "salespulse-687ed.firebasestorage.app",
  messagingSenderId: "677771779167",
  appId: "1:677771779167:web:bf27ae04f968317a21cfea",
  measurementId: "G-8DLQKQGP8E",
  databaseURL: "https://salespulse-687ed-default-rtdb.firebaseio.com"
};

const FCM_VAPID_KEY = 'BK_79WGvFfvpC5F5Kf_3ZthajZcnjXEpL8H75g7G0lqhpw5PzJeypEfBJ9ojtH1Rd02W0mu_brwPnq6QNWlm2NE';

class FirebaseManager {
  constructor() {
    this.app = null;
    this.db = null;
    this.messaging = null;
    this.isInitialized = false;
    this.fcmToken = null;
    this.deviceId = this.getDeviceId();
    this.listeners = new Map();
  }

  getDeviceId() {
    let deviceId = localStorage.getItem('ik_device_id');
    if (!deviceId) {
      deviceId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('ik_device_id', deviceId);
    }
    return deviceId;
  }

  async init() {
    if (this.isInitialized) return true;

    try {
      await this.loadFirebaseSDK();
      
      if (!firebase.apps.length) {
        this.app = firebase.initializeApp(FirebaseConfig);
      } else {
        this.app = firebase.apps[0];
      }

      this.db = firebase.database();

      if ('Notification' in window && firebase.messaging) {
        try {
          this.messaging = firebase.messaging();
          await this.setupFCM();
        } catch (e) {
          console.warn('[Firebase] FCM setup skipped:', e.message);
        }
      }

      this.isInitialized = true;
      console.log('[Firebase] Initialized successfully');
      return true;
    } catch (error) {
      console.error('[Firebase] Initialization failed:', error);
      return false;
    }
  }

  loadFirebaseSDK() {
    return new Promise((resolve, reject) => {
      if (typeof firebase !== 'undefined') {
        resolve();
        return;
      }

      const scripts = [
        'https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js',
        'https://www.gstatic.com/firebasejs/9.22.0/firebase-database-compat.js',
        'https://www.gstatic.com/firebasejs/9.22.0/firebase-messaging-compat.js'
      ];

      let loaded = 0;
      const onLoad = () => {
        loaded++;
        if (loaded === scripts.length) resolve();
      };

      scripts.forEach(src => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = onLoad;
        script.onerror = () => reject(new Error(`Failed to load ${src}`));
        document.head.appendChild(script);
      });
    });
  }

  async setupFCM() {
    try {
      const permission = await Notification.requestPermission();
      
      if (permission === 'granted') {
        this.fcmToken = await this.messaging.getToken({ vapidKey: FCM_VAPID_KEY });
        
        if (this.fcmToken) {
          console.log('[Firebase] FCM Token obtained');
          await this.registerDevice();
        }

        this.messaging.onMessage((payload) => {
          console.log('[Firebase] Foreground message:', payload);
          this.showForegroundNotification(payload);
        });
      }
    } catch (error) {
      console.error('[Firebase] FCM setup error:', error);
    }
  }

  async registerDevice() {
    if (!this.fcmToken || !this.db) return;
    
    try {
      await this.db.ref(`devices/${this.deviceId}`).set({
        token: this.fcmToken,
        lastActive: firebase.database.ServerValue.TIMESTAMP,
        platform: navigator.platform
      });
    } catch (error) {
      console.error('[Firebase] Device registration failed:', error);
    }
  }

  showForegroundNotification(payload) {
    const { title, body, data } = payload.notification || payload.data || {};
    
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'SHOW_NOTIFICATION',
        title: title || '📦 Inventory Keeper',
        options: {
          body: body || 'New update received',
          tag: data?.tag || 'foreground',
          data: { ...data, type: data?.type || 'default' }
        }
      });
    }
  }

  async syncInventoryEntry(entry) {
    if (!this.db) {
      this.queueForSync('inventory', entry);
      return false;
    }

    try {
      await this.db.ref(`inventory/${entry.id}`).set({
        ...entry,
        deviceId: this.deviceId,
        syncedAt: firebase.database.ServerValue.TIMESTAMP
      });

      await this.broadcastNotification({
        type: 'inventory',
        title: '📦 Inventory Updated',
        body: `${entry.productName} - Qty: ${entry.quantity} added`,
        tag: 'inventory-update',
        data: { type: 'inventory', productName: entry.productName, quantity: entry.quantity, entryId: entry.id }
      });

      return true;
    } catch (error) {
      console.error('[Firebase] Inventory sync failed:', error);
      this.queueForSync('inventory', entry);
      return false;
    }
  }

  async deleteInventoryEntry(entryId) {
    if (!this.db) return false;

    try {
      await this.db.ref(`inventory/${entryId}`).remove();
      return true;
    } catch (error) {
      console.error('[Firebase] Inventory delete failed:', error);
      return false;
    }
  }

  listenToInventory(callback) {
    if (!this.db) return null;

    const ref = this.db.ref('inventory');
    
    ref.on('child_added', snapshot => {
      const data = snapshot.val();
      if (data && data.deviceId !== this.deviceId) {
        callback('added', { id: snapshot.key, ...data });
      }
    });

    ref.on('child_changed', snapshot => {
      const data = snapshot.val();
      if (data && data.deviceId !== this.deviceId) {
        callback('changed', { id: snapshot.key, ...data });
      }
    });

    ref.on('child_removed', snapshot => {
      callback('removed', { id: snapshot.key });
    });

    this.listeners.set('inventory', ref);
    return ref;
  }

  async syncNotebookItem(section, item) {
    if (!this.db) {
      this.queueForSync('notebook', { section, item });
      return false;
    }

    try {
      await this.db.ref(`notebook/${section}/${item.id}`).set({
        ...item,
        deviceId: this.deviceId,
        syncedAt: firebase.database.ServerValue.TIMESTAMP
      });

      await this.broadcastNotification({
        type: 'notebook',
        title: '📝 Notebook Updated',
        body: `${section}: ${item.text} added`,
        tag: 'notebook-update',
        data: { type: 'notebook', section: section, itemText: item.text, itemId: item.id }
      });

      return true;
    } catch (error) {
      console.error('[Firebase] Notebook sync failed:', error);
      this.queueForSync('notebook', { section, item });
      return false;
    }
  }

  async deleteNotebookItem(section, itemId) {
    if (!this.db) return false;

    try {
      await this.db.ref(`notebook/${section}/${itemId}`).remove();
      return true;
    } catch (error) {
      console.error('[Firebase] Notebook delete failed:', error);
      return false;
    }
  }

  listenToNotebook(callback) {
    if (!this.db) return null;

    const ref = this.db.ref('notebook');
    
    ref.on('child_added', snapshot => {
      const section = snapshot.key;
      const items = snapshot.val();
      callback('section_added', { section, items });
    });

    ref.on('child_changed', snapshot => {
      const section = snapshot.key;
      const items = snapshot.val();
      if (items) {
        Object.keys(items).forEach(key => {
          if (items[key].deviceId !== this.deviceId) {
            callback('item_changed', { section, item: { id: key, ...items[key] } });
          }
        });
      }
    });

    this.listeners.set('notebook', ref);
    return ref;
  }

  async syncCalculatorHistory(entry) {
    if (!this.db) {
      this.queueForSync('calculator', entry);
      return false;
    }

    try {
      await this.db.ref(`calculator/${entry.id}`).set({
        ...entry,
        deviceId: this.deviceId,
        syncedAt: firebase.database.ServerValue.TIMESTAMP
      });
      return true;
    } catch (error) {
      console.error('[Firebase] Calculator sync failed:', error);
      this.queueForSync('calculator', entry);
      return false;
    }
  }

  listenToCalculator(callback) {
    if (!this.db) return null;

    const ref = this.db.ref('calculator');
    
    ref.on('child_added', snapshot => {
      const data = snapshot.val();
      if (data && data.deviceId !== this.deviceId) {
        callback('added', { id: snapshot.key, ...data });
      }
    });

    this.listeners.set('calculator', ref);
    return ref;
  }

  async broadcastNotification(notification) {
    if (!this.db) return;

    try {
      await this.db.ref('notifications').push({
        ...notification,
        senderDeviceId: this.deviceId,
        timestamp: firebase.database.ServerValue.TIMESTAMP
      });
    } catch (error) {
      console.error('[Firebase] Broadcast notification failed:', error);
    }
  }

  listenToNotifications(callback) {
    if (!this.db) return null;

    const ref = this.db.ref('notifications');
    const now = Date.now();

    ref.orderByChild('timestamp').startAt(now).on('child_added', snapshot => {
      const data = snapshot.val();
      if (data && data.senderDeviceId !== this.deviceId) {
        callback(data);
        
        if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({
            type: 'SHOW_NOTIFICATION',
            title: data.title,
            options: { body: data.body, tag: data.tag, data: data.data }
          });
        }
      }
    });

    this.listeners.set('notifications', ref);
    return ref;
  }

  queueForSync(type, data) {
    const queue = JSON.parse(localStorage.getItem('ik_sync_queue') || '[]');
    queue.push({ type, data, timestamp: Date.now() });
    localStorage.setItem('ik_sync_queue', JSON.stringify(queue));
  }

  async processSyncQueue() {
    if (!navigator.onLine || !this.db) return;

    const queue = JSON.parse(localStorage.getItem('ik_sync_queue') || '[]');
    if (queue.length === 0) return;

    const remaining = [];

    for (const item of queue) {
      let success = false;
      
      try {
        if (item.type === 'inventory') {
          success = await this.syncInventoryEntry(item.data);
        } else if (item.type === 'notebook') {
          success = await this.syncNotebookItem(item.data.section, item.data.item);
        } else if (item.type === 'calculator') {
          success = await this.syncCalculatorHistory(item.data);
        }
      } catch (e) {
        console.error('[Firebase] Queue processing error:', e);
      }

      if (!success) remaining.push(item);
    }

    localStorage.setItem('ik_sync_queue', JSON.stringify(remaining));
  }

  disconnect() {
    this.listeners.forEach((ref) => {
      if (ref && ref.off) ref.off();
    });
    this.listeners.clear();
    console.log('[Firebase] Disconnected');
  }
}

const firebaseManager = new FirebaseManager();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FirebaseManager, firebaseManager };
}
