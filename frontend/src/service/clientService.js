import apiClient from "../utils/apiClient";

class ClientService {
    constructor() {
        this.clients = [];
        this.subscribers = new Set();
        this.isLoading = false;
        this.lastUpdate = null;
        this.initialized = false;

        console.log('🚀 Client Service: Initializing...');
        this.loadFromLocalStorage();
        this.startCrossTabSync();
        this.startAutoRefresh();
        this.startFocusSync();
    }

    startFocusSync() {
        const FOCUS_COOLDOWN_MS = 3 * 60 * 1000;
        window.addEventListener('focus', () => {
            if (!localStorage.getItem('token')) return;
            if (this.lastUpdate && (Date.now() - this.lastUpdate.getTime()) < FOCUS_COOLDOWN_MS) {
                return;
            }
            console.log('👀 Window focused: Checking for client updates...');
            this.loadAllData();
        });
    }

    startCrossTabSync() {
        window.addEventListener('storage', (e) => {
            if (e.key === 'cache_clients') {
                console.log('Sync: Detected client cache change from another tab');
                this.loadFromLocalStorage();
            }
        });
    }

    startAutoRefresh() {
        // Refresh every 3 minutes if tab is active
        setInterval(() => {
            if (document.visibilityState === 'visible' && localStorage.getItem('token')) {
                this.loadAllData();
            }
        }, 3 * 60 * 1000);
    }

    loadFromLocalStorage() {
        try {
            const cachedClients = localStorage.getItem('cache_clients');
            if (cachedClients) {
                this.clients = JSON.parse(cachedClients);
                console.log(`📦 Cache: Loaded ${this.clients.length} clients from LocalStorage`);
                this.notifySubscribers();
            }
        } catch (e) {
            console.error("❌ Cache: Failed to load clients from LocalStorage", e);
        }
    }

    saveToLocalStorage() {
        try {
            localStorage.setItem('cache_clients', JSON.stringify(this.clients));
        } catch (e) {
            console.error("❌ Cache: Failed to save clients to LocalStorage", e);
        }
    }

    subscribe(callback) {
        this.subscribers.add(callback);
        // Provide current state immediately
        callback({
            clients: this.clients,
            isLoading: this.isLoading
        });

        // Auto-trigger load if not initialized
        if (!this.initialized && !this.isLoading) {
            this.loadAllData();
        }

        return () => this.subscribers.delete(callback);
    }

    async loadAllData() {
        if (this.isLoading) return;

        // Don't fetch if no token (prevents noisy console errors)
        if (!localStorage.getItem('token')) {
            console.log('⏳ Client Service: Waiting for login...');
            return;
        }

        this.isLoading = true;
        this.notifySubscribers();

        try {
            const response = await apiClient.get('/api/clients');
            this.clients = response.data;
            this.lastUpdate = new Date();
            this.initialized = true;
            this.saveToLocalStorage();
            console.log(`✅ Service: Synchronized ${this.clients.length} clients from server`);
        } catch (error) {
            console.error('❌ Service: Failed to sync clients:', error);
        } finally {
            this.isLoading = false;
            this.notifySubscribers();
        }
    }

    // ⚡ Optimistic / Instant Updates
    addClientLocally(client) {
        console.log('⚡ Optimistic Add:', client.nom);
        // Add to the beginning of the list for visibility
        this.clients = [client, ...this.clients];
        this.notifySubscribers();
        this.saveToLocalStorage();
    }

    updateClientLocally(id, updatedData) {
        console.log('⚡ Optimistic Update ID:', id);
        this.clients = this.clients.map(c =>
            c.id === id ? { ...c, ...updatedData } : c
        );
        this.notifySubscribers();
        this.saveToLocalStorage();
    }

    deleteClientLocally(id) {
        this.clients = this.clients.filter(c => c.id !== id);
        this.notifySubscribers();
        this.saveToLocalStorage();
    }

    notifySubscribers() {
        const data = {
            clients: this.clients,
            isLoading: this.isLoading
        };
        this.subscribers.forEach(callback => callback(data));
    }

    getClients() {
        return this.clients;
    }

    async refresh() {
        await this.loadAllData();
    }

    clearCache() {
        localStorage.removeItem('cache_clients');
        this.clients = [];
        this.initialized = false;
        this.notifySubscribers();
    }
}

export const clientService = new ClientService();
export default clientService;
