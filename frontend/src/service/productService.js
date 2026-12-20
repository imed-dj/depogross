import apiClient from "../utils/apiClient";
import { fetchProduits, fetchCategories } from "../api/produitApi";

class ProductService {
    constructor() {
        this.products = [];
        this.categories = [];
        this.subscribers = new Set();
        this.isLoading = false;
        this.lastUpdate = null;
        this.initialized = false;

        console.log('🚀 Product Service: Initializing...');
        this.loadFromLocalStorage();
        this.startAutoRefresh();
        this.startCrossTabSync();
        this.startFocusSync();
    }

    loadFromLocalStorage() {
        try {
            const cachedProducts = localStorage.getItem('cache_products');
            const cachedCategories = localStorage.getItem('cache_categories');

            if (cachedProducts) {
                this.products = JSON.parse(cachedProducts);
                console.log(`📦 Cache: Loaded ${this.products.length} products from LocalStorage`);
            }
            if (cachedCategories) {
                this.categories = JSON.parse(cachedCategories);
            }

            if (this.products.length > 0) {
                this.notifySubscribers();
            }
        } catch (e) {
            console.error("❌ Cache: Failed to load from LocalStorage", e);
        }
    }

    saveToLocalStorage() {
        try {
            localStorage.setItem('cache_products', JSON.stringify(this.products));
            localStorage.setItem('cache_categories', JSON.stringify(this.categories));
        } catch (e) {
            console.error("❌ Cache: Failed to save to LocalStorage", e);
        }
    }

    subscribe(callback) {
        this.subscribers.add(callback);
        callback({
            products: this.products,
            categories: this.categories,
            isLoading: this.isLoading,
            lastUpdate: this.lastUpdate
        });

        // Trigger safe initial load
        if (!this.initialized && !this.isLoading) {
            this.loadAllData();
        }

        return () => this.subscribers.delete(callback);
    }

    async loadAllData() {
        if (this.isLoading) return;
        if (!localStorage.getItem('token')) return;

        this.isLoading = true;
        this.notifySubscribers();

        try {
            console.log('🔄 Service: Synchronizing all products...');
            // Fetch ALL products to ensure everything is in sync as requested
            // Using a large limit to avoid pagination issues for now
            const [productsData, categoriesData] = await Promise.all([
                fetchProduits({ limit: 5000 }),
                fetchCategories()
            ]);

            this.products = productsData;
            this.categories = categoriesData;
            this.lastUpdate = new Date();
            this.initialized = true;

            this.saveToLocalStorage();
            console.log(`✅ Service: Synchronized ${this.products.length} products`);
        } catch (error) {
            console.error('❌ Service: Failed to sync products:', error);
        } finally {
            this.isLoading = false;
            this.notifySubscribers();
        }
    }

    async searchProducts(query) {
        if (!query || query.trim() === "") return this.products;

        try {
            // Local search FIRST for speed
            const localResults = this.products.filter(p =>
                p.nom.toLowerCase().includes(query.toLowerCase()) ||
                (p.code_barre && p.code_barre.includes(query)) ||
                (p.reference && p.reference.toLowerCase().includes(query.toLowerCase()))
            );

            // If we have some local results, we return them immediately 
            // but we could also fetch from API to be sure
            if (localResults.length > 5) return localResults;

            // API search for deeper results (or if local has few)
            const apiResults = await fetchProduits({ search: query, limit: 100 });
            return apiResults;
        } catch (error) {
            console.error("❌ Service: Search failed", error);
            // Fallback to local search
            return this.products.filter(p =>
                p.nom.toLowerCase().includes(query.toLowerCase())
            );
        }
    }

    // ⚡ Optimistic Updates
    addProductLocally(product) {
        this.products = [product, ...this.products];
        this.notifySubscribers();
        this.saveToLocalStorage();
    }

    updateProductLocally(id, data) {
        this.products = this.products.map(p => p.id === id ? { ...p, ...data } : p);
        this.notifySubscribers();
        this.saveToLocalStorage();
    }

    deleteProductLocally(id) {
        this.products = this.products.filter(p => p.id !== id);
        this.notifySubscribers();
        this.saveToLocalStorage();
    }

    startAutoRefresh() {
        // Only run refresh if tab is active to save resources
        setInterval(() => {
            if (document.visibilityState === 'visible') {
                this.loadAllData();
            }
        }, 5 * 60 * 1000);
    }

    async refresh() {
        await this.loadAllData();
    }

    notifySubscribers() {
        const data = {
            products: this.products,
            categories: this.categories,
            isLoading: this.isLoading,
            lastUpdate: this.lastUpdate
        };
        this.subscribers.forEach(callback => callback(data));
    }

    getProducts() { return this.products; }
    getCategories() { return this.categories; }

    startCrossTabSync() {
        window.addEventListener('storage', (e) => {
            if (e.key === 'cache_products' || e.key === 'cache_categories') {
                console.log(`📡 Product Sync: Detected change in another tab (${e.key})`);
                this.loadFromLocalStorage();
            }
        });
    }

    startFocusSync() {
        const FOCUS_COOLDOWN_MS = 3 * 60 * 1000; // Avoid spamming backend cold starts on every window focus
        window.addEventListener('focus', () => {
            if (this.lastUpdate && (Date.now() - this.lastUpdate.getTime()) < FOCUS_COOLDOWN_MS) {
                return;
            }
            console.log('✨ Product Sync: App focused, checking for fresh product data...');
            this.loadAllData();
        });
    }

    clearCache() {
        localStorage.removeItem('cache_products');
        localStorage.removeItem('cache_categories');
        this.products = [];
        this.categories = [];
        this.initialized = false;
        this.notifySubscribers();
    }
}

export const productService = new ProductService();
export default ProductService;