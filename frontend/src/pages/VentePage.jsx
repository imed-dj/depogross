import React, { useState, useEffect, useRef, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
    Barcode, Trash2, Check, Plus, Minus, Image,
    Search, Calendar, CreditCard, Percent, X, Printer, Edit,
    ShoppingCart, Package, Tag, User, Clock, Receipt,
    Settings, Filter, Grid, List, Zap, Star, Eye
} from "lucide-react";
import Swal from 'sweetalert2';
import API_BASE from '../utils/api';
import { productService } from '../service/productService';
import { clientService } from '../service/clientService';

const VentePage = () => {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    // Lazy state initialization for better persistence and zero-race conditions
    const [panier, setPanier] = useState(() => {
        const saved = localStorage.getItem('pos_carts');
        const activeId = localStorage.getItem('active_cart_id');
        if (saved && activeId) {
            const parsed = JSON.parse(saved);
            const active = parsed.find(c => c.id === Number(activeId));
            return active?.panier || [];
        }
        return [];
    });

    const [produits, setProduits] = useState(() => productService.getProducts());
    const [categories, setCategories] = useState(() => productService.getCategories());
    const [selectedCategory, setSelectedCategory] = useState("");
    const [barcode, setBarcode] = useState("");
    const [search, setSearch] = useState("");
    const [total, setTotal] = useState(0);
    const [storeInfo, setStoreInfo] = useState(null);
    const [usePrix2, setUsePrix2] = useState(false);
    const [showPhotos, setShowPhotos] = useState(true);
    const [viewMode, setViewMode] = useState('grid');
    const [directConfirmMode, setDirectConfirmMode] = useState(false);
    const [keyboardMode, setKeyboardMode] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Vendeur (Admin mode)
    const [vendeurs, setVendeurs] = useState([]);
    const [selectedVendeur, setSelectedVendeur] = useState(() => {
        const saved = localStorage.getItem('pos_carts');
        const activeId = localStorage.getItem('active_cart_id');
        if (saved && activeId) {
            const parsed = JSON.parse(saved);
            const active = parsed.find(c => c.id === Number(activeId));
            if (active?.selectedVendeur) return active.selectedVendeur;
        }
        return null;
    });

    useEffect(() => {
        const storedUser = JSON.parse(localStorage.getItem('user'));
        const uid = storedUser ? (storedUser.id || storedUser.userId) : null;

        // Only set default if not already set from cart persistence
        if (selectedVendeur === null) {
            setSelectedVendeur(uid);
        }

        if (storedUser && (storedUser.role === 'admin' || storedUser.role === 'vendeur')) {
            fetch(`${API_BASE}/api/employes`)
                .then(res => res.json())
                .then(data => {
                    const adminEntry = { id: uid, username: storedUser.username + (storedUser.role === 'admin' ? ' (Admin)' : ''), role: storedUser.role };
                    // Filter out duplicates if the user is also in the data
                    const otherEmployes = data.filter(e => e.id !== uid);
                    setVendeurs([adminEntry, ...otherEmployes]);
                })
                .catch(err => console.error("Error loading vendeurs:", err));
        }
    }, [selectedVendeur]);

    // Vente settings
    const [dateVente, setDateVente] = useState(() => {
        const saved = localStorage.getItem('pos_carts');
        const activeId = localStorage.getItem('active_cart_id');
        if (saved && activeId) {
            const parsed = JSON.parse(saved);
            const active = parsed.find(c => c.id === Number(activeId));
            return active?.dateVente || new Date().toISOString().split('T')[0];
        }
        return new Date().toISOString().split('T')[0];
    });

    const [paymentType, setPaymentType] = useState(() => {
        const saved = localStorage.getItem('pos_carts');
        const activeId = localStorage.getItem('active_cart_id');
        if (saved && activeId) {
            const parsed = JSON.parse(saved);
            const active = parsed.find(c => c.id === Number(activeId));
            return active?.paymentType || 'cash';
        }
        return 'cash';
    });

    const [remiseType, setRemiseType] = useState('percent');
    const [remiseValue, setRemiseValue] = useState(0);

    // Client state
    const [client, setClient] = useState(() => {
        const saved = localStorage.getItem('pos_carts');
        const activeId = localStorage.getItem('active_cart_id');
        if (saved && activeId) {
            const parsed = JSON.parse(saved);
            const active = parsed.find(c => c.id === Number(activeId));
            return active?.client || null;
        }
        return null;
    });

    const [versement, setVersement] = useState(() => {
        const saved = localStorage.getItem('pos_carts');
        const activeId = localStorage.getItem('active_cart_id');
        if (saved && activeId) {
            const parsed = JSON.parse(saved);
            const active = parsed.find(c => c.id === Number(activeId));
            return active?.versement || 0;
        }
        return 0;
    });

    const [venteDescription, setVenteDescription] = useState(() => {
        const saved = localStorage.getItem('pos_carts');
        const activeId = localStorage.getItem('active_cart_id');
        if (saved && activeId) {
            const parsed = JSON.parse(saved);
            const active = parsed.find(c => c.id === Number(activeId));
            return active?.venteDescription || "";
        }
        return "";
    });

    // Modal states
    const [showQuantityModal, setShowQuantityModal] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [productStock, setProductStock] = useState(null);

    const [editVenteId, setEditVenteId] = useState(null);

    // Refs for input focus
    const barcodeRef = useRef(null);
    const quantityInputRef = useRef(null);

    // Multi-cart state
    const [carts, setCarts] = useState(() => {
        const saved = localStorage.getItem('pos_carts');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error("Error parsing pos_carts:", e);
            }
        }
        return [{
            id: Date.now(),
            name: 'P1',
            panier: [],
            client: null,
            selectedVendeur: null, // New field
            versement: 0,
            paymentType: 'cash',
            remiseType: 'percent',
            remiseValue: 0,
            dateVente: new Date().toISOString().split('T')[0],
            editVenteId: null
        }];
    });

    const [activeCartId, setActiveCartId] = useState(() => {
        const saved = localStorage.getItem('active_cart_id');
        if (saved) return Number(saved);
        return carts[0]?.id;
    });

    const isSwitchingRef = useRef(false);

    // Load products with filtering
    const fetchProduits = useCallback(() => {
        let filtered = productService.getProducts();

        // 1. Filter by category if selected
        if (selectedCategory) {
            filtered = filtered.filter(p => p.category_id === Number(selectedCategory));
        }

        // 2. Filter by search if exists
        if (search.trim() !== "") {
            filtered = filtered.filter(p =>
                p.nom.toLowerCase().includes(search.toLowerCase()) ||
                p.reference?.toLowerCase().includes(search.toLowerCase())
            );
        } else if (!selectedCategory) {
            // 3. Default view (no search, no category): Show favorites
            filtered = filtered.filter(p => p.favorite === 1 || p.favorite === true);
        }

        setProduits(filtered);
    }, [selectedCategory, search]);

    // Persist carts whenever they change
    useEffect(() => {
        localStorage.setItem('pos_carts', JSON.stringify(carts));
        localStorage.setItem('active_cart_id', activeCartId.toString());
    }, [carts, activeCartId]);

    // Update active cart in the array whenever local state changes
    useEffect(() => {
        if (isSwitchingRef.current) {
            return;
        }

        setCarts(prevCarts => {
            const currentCart = prevCarts.find(c => c.id === activeCartId);
            // Deep compare or simple check to avoid unnecessary state updates
            if (!currentCart) return prevCarts;

            // Check if any value actually changed to prevent loops
            const shifted =
                currentCart.panier !== panier ||
                currentCart.client !== client ||
                currentCart.selectedVendeur !== selectedVendeur ||
                currentCart.versement !== versement ||
                currentCart.paymentType !== paymentType ||
                currentCart.remiseType !== remiseType ||
                currentCart.remiseValue !== remiseValue ||
                currentCart.dateVente !== dateVente ||
                currentCart.editVenteId !== editVenteId;

            if (!shifted) return prevCarts;

            return prevCarts.map(cart => {
                if (cart.id === activeCartId) {
                    return {
                        ...cart,
                        panier,
                        client,
                        selectedVendeur,
                        versement,
                        venteDescription,
                        paymentType,
                        remiseType,
                        remiseValue,
                        dateVente,
                        editVenteId
                    };
                }
                return cart;
            });
        });
    }, [panier, client, selectedVendeur, versement, venteDescription, paymentType, remiseType, remiseValue, dateVente, editVenteId, activeCartId]);

    // 🔄 Subscribe to Caching Services (Offline-First)
    useEffect(() => {
        const unsubscribeProd = productService.subscribe(data => {
            if (data.categories.length > 0) setCategories(data.categories);
            // Instead of setting products directly, trigger the filtering logic
            fetchProduits();
        });

        return () => {
            unsubscribeProd();
        };
    }, [selectedCategory, search, fetchProduits]); // Re-subscribe if filters change or just make fetchProduits available

    // 🔄 Subscribe to Client Service (Keep selected client and list in sync)
    useEffect(() => {
        const unsubscribeClients = clientService.subscribe(data => {
            // Update selected client if they are in the updated list
            if (client && data.clients.length > 0) {
                const updatedMe = data.clients.find(c => c.id === client.id);
                if (updatedMe && JSON.stringify(updatedMe) !== JSON.stringify(client)) {
                    console.log('🔄 Sync: Updating selected client credit/data from service');
                    setClient(updatedMe);
                }
            }

            // Also update all stored carts to ensure consistent data when switching
            setCarts(prevCarts => {
                let changed = false;
                const newCarts = prevCarts.map(cart => {
                    if (cart.client) {
                        const fresh = data.clients.find(c => c.id === cart.client.id);
                        if (fresh && JSON.stringify(fresh) !== JSON.stringify(cart.client)) {
                            changed = true;
                            return { ...cart, client: fresh };
                        }
                    }
                    return cart;
                });
                return changed ? newCarts : prevCarts;
            });
        });

        return () => {
            unsubscribeClients();
        };
    }, [client]);
    useEffect(() => {
        const editId = searchParams.get('editId');
        if (editId) {
            setEditVenteId(editId);
            loadVenteForEdit(editId);
        }
    }, [searchParams]);

    const switchCart = (cartId) => {
        if (cartId === activeCartId) return;
        const targetCart = carts.find(c => c.id === cartId);
        if (!targetCart) return;

        isSwitchingRef.current = true;

        // Update all local states
        setPanier(targetCart.panier || []);
        setClient(targetCart.client || null);
        setSelectedVendeur(targetCart.selectedVendeur || null);
        setVersement(targetCart.versement || 0);
        setVenteDescription(targetCart.venteDescription || "");
        setPaymentType(targetCart.paymentType || 'cash');
        setRemiseType(targetCart.remiseType || 'percent');
        setRemiseValue(targetCart.remiseValue || 0);
        setDateVente(targetCart.dateVente || new Date().toISOString().split('T')[0]);
        setEditVenteId(targetCart.editVenteId || null);
        setActiveCartId(cartId);

        // A longer timeout to ensure state propagation before unlocking sync
        setTimeout(() => {
            isSwitchingRef.current = false;
        }, 150);
    };

    const addCart = () => {
        const newId = Date.now();
        const existingNames = carts.map(c => c.name);
        let nextNum = 1;
        while (existingNames.includes(`P${nextNum}`)) {
            nextNum++;
        }

        const newCart = {
            id: newId,
            name: `P${nextNum}`,
            panier: [],
            client: null,
            selectedVendeur: selectedVendeur, // Carry over current seller
            versement: 0,
            venteDescription: "",
            paymentType: 'cash',
            remiseType: 'percent',
            remiseValue: 0,
            dateVente: new Date().toISOString().split('T')[0],
            editVenteId: null
        };

        setCarts(prev => [...prev, newCart]);
        // Delay switch slightly to ensure setCarts is processed
        setTimeout(() => switchCart(newId), 50);
    };

    const removeCart = (e, cartId) => {
        e.stopPropagation();
        if (carts.length <= 1) return;

        const newCarts = carts.filter(c => c.id !== cartId);
        setCarts(newCarts);
        if (activeCartId === cartId) {
            switchCart(newCarts[0].id);
        }
    };

    const loadVenteForEdit = async (id) => {
        try {
            const response = await fetch(`${API_BASE}/api/ventes/${id}`);
            if (!response.ok) throw new Error('Failed to fetch sale');
            const data = await response.json();

            const { vente, items } = data;

            const vTotal = Number(vente.prix_total) || 0;
            const vVersement = Number(vente.versement) || 0;
            const vCreditUsed = Number(vente.credit_used) || 0;

            const mappedItems = items.map(item => ({
                id: item.produit_id,
                nom: item.produit_nom,
                prix: Number(item.prix_unitaire),
                quantite: Number(item.quantite),
                tailles: item.tailles || [],
                reference: ''
            }));

            setPanier(mappedItems);
            const subtotal = mappedItems.reduce((acc, item) => acc + item.prix * item.quantite, 0);

            setClient(vente.client_id ? { id: vente.client_id, nom: vente.client_nom, credit: 0 } : null);
            setPaymentType(vente.type);
            setVersement(vVersement);
            setVenteDescription(vente.description || "");

            // Input type="date" needs YYYY-MM-DD
            const isoDate = vente.date_vente;
            setDateVente(isoDate ? isoDate.split('T')[0] : new Date().toISOString().split('T')[0]);

            if (subtotal > vTotal) {
                setRemiseValue(subtotal - vTotal);
                setRemiseType('amount');
            } else {
                setRemiseValue(0);
            }

            setTotal(vTotal);

        } catch (error) {
            console.error("Error loading sale for edit:", error);
            Swal.fire('Error', 'Could not load sale data', 'error');
        }
    };

    const clearPOS = () => {
        setPanier([]);
        setTotal(0);
        setRemiseValue(0);
        setDateVente(new Date().toISOString().split('T')[0]);
        setPaymentType('cash');
        setVersement(0);
        setClient(null);
        setEditVenteId(null);
        setVenteDescription("");
        navigate('/vente');
    };

    // Load clients from API
    const fetchClients = async (searchTerm = "") => {
        const allClients = clientService.getClients();
        if (!searchTerm) return allClients;

        return allClients.filter(c =>
            c.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (c.telephone && c.telephone.includes(searchTerm))
        );
    };

    // Show client selection modal
    const showClientSelectionModal = async () => {
        let searchTerm = "";

        const { value: selectedClient } = await Swal.fire({
            title: `👤 ${t('select_client')}`,
            html: `
                <div class="text-left">
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-700 mb-2">
                            ${t('search_client')}:
                        </label>
                        <input 
                            type="text" 
                            id="client-search" 
                            class="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="${t('client_search_placeholder')}"
                            oninput="window.handleClientSearch(this.value)"
                        >
                    </div>
                    <div id="clients-list" class="max-h-60 overflow-y-auto space-y-2">
                        <!-- Clients will be loaded here -->
                    </div>
                </div>
            `,
            width: '600px',
            showCancelButton: true,
            confirmButtonText: t('select'),
            cancelButtonText: t('cancel'),
            showDenyButton: true,
            denyButtonText: t('no_client'),
            customClass: {
                popup: 'rounded-xl shadow-2xl',
                confirmButton: 'bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg',
                cancelButton: 'bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg',
                denyButton: 'bg-gray-300 hover:bg-gray-400 text-gray-700 px-4 py-2 rounded-lg'
            },
            didOpen: () => {
                // Load initial clients
                loadClientsList('');

                // Focus search input
                setTimeout(() => {
                    const searchInput = document.getElementById('client-search');
                    if (searchInput) searchInput.focus();
                }, 100);
            },
            preConfirm: () => {
                const selected = document.querySelector('input[name="client"]:checked');
                if (!selected) {
                    Swal.showValidationMessage(t('select_client_validation'));
                    return false;
                }
                return JSON.parse(selected.value);
            }
        });

        if (selectedClient) {
            setClient(selectedClient);
            // Auto-set versement to total for cash payments
            if (paymentType === 'cash') {
                setVersement(total);
            }
        }
    };
    const getProductPhotoUrl = (photoPath) => {
        if (!photoPath) return null;

        let filename = photoPath;
        if (photoPath.includes('\\') || photoPath.includes('/')) {
            filename = photoPath.split('\\').pop().split('/').pop();
        }

        // Ajouter un timestamp pour éviter le cache en temps réel
        return `${API_BASE}/api/produits/uploads/${filename}?t=${Date.now()}`;
    };

    // Load clients list for the modal
    const loadClientsList = async (searchTerm) => {
        const clients = await fetchClients(searchTerm);
        const clientsList = document.getElementById('clients-list');

        if (clientsList) {
            if (clients.length === 0) {
                clientsList.innerHTML = `
                    <div class="text-center py-4 text-gray-500">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 mx-auto mb-2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                        </svg>
                        <p>${t('no_clients_found')}</p>
                    </div>
                `;
            } else {
                clientsList.innerHTML = clients.map(client => `
                    <div class="flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                        <label class="flex items-center flex-1 cursor-pointer">
                            <input type="radio" name="client" value='${JSON.stringify(client)}' class="mr-3">
                            <div class="flex-1">
                                <div class="font-medium text-gray-900">${client.nom}</div>
                                <div class="text-sm text-gray-500">${client.telephone || t('no_phone')}</div>
                                <div class="text-xs ${client.credit > 0 ? 'text-red-600 font-bold' : 'text-gray-400'}">
                                    ${t('credit')}: ${client.credit} ${t('currency')}
                                </div>
                            </div>
                        </label>
                        <button 
                            onclick="event.preventDefault(); window.openClientHistoryInPOS(${client.id})"
                            class="ml-2 p-2 text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                            title="${t('view_history')}"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="10"/></svg>
                        </button>
                    </div>
                `).join('');
            }
        }
    };

    // View client history in POS
    const openClientHistoryInPOS = async (clientId, startDate = '', endDate = '') => {
        try {
            const url = new URL(`${API_BASE}/api/clients/${clientId}/history`);
            if (startDate) url.searchParams.append('startDate', startDate);
            if (endDate) url.searchParams.append('endDate', endDate);

            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to fetch history');
            const data = await response.json();

            // Fetch store info for printing
            const storeRes = await fetch(`${API_BASE}/api/store-info`);
            const storeInfo = await storeRes.json();

            const historyContent = `
                <div class="mb-4 flex flex-wrap gap-2 items-end bg-gray-50 p-3 rounded-lg no-print">
                    <div class="flex-1 min-w-[140px]">
                        <label class="block text-xs font-medium text-gray-500 mb-1">${t('start_date')}</label>
                        <input type="date" id="swal-start-date" class="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-200" value="${startDate}">
                    </div>
                    <div class="flex-1 min-w-[140px]">
                        <label class="block text-xs font-medium text-gray-500 mb-1">${t('end_date')}</label>
                        <input type="date" id="swal-end-date" class="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring focus:ring-blue-200" value="${endDate}">
                    </div>
                    <button onclick="window.filterPOSHistory(${clientId})" class="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-md transition-colors flex items-center gap-1 text-sm font-medium">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
                        ${t('filter')}
                    </button>
                    <button onclick="window.printPOSHistory(${clientId})" class="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-md transition-colors flex items-center gap-1 text-sm font-medium">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                        ${t('print')}
                    </button>
                </div>
                ${data.credit_history && data.credit_history.length > 0
                    ? `
                <div class="overflow-x-auto max-h-[400px]">
                    <table class="w-full text-sm text-left">
                        <thead class="bg-gray-50 sticky top-0">
                            <tr>
                                <th class="px-3 py-2 text-gray-600 font-semibold">${t('date')}</th>
                                <th class="px-3 py-2 text-gray-600 font-semibold">${t('description')}</th>
                                <th class="px-3 py-2 text-right text-gray-600 font-semibold">${t('amount')}</th>
                                <th class="px-3 py-2 text-right text-gray-600 font-semibold">${t('balance')}</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-100">
                            ${data.credit_history.map(record => {
                        const isIncrease = record.amount < 0; // In client history, negative amount usually means debt/sale, positive means payment
                        const typeColor = isIncrease ? 'text-red-600' : 'text-green-600';
                        return `
                                    <tr class="hover:bg-gray-50 transition-colors">
                                        <td class="px-3 py-2 text-gray-600 whitespace-nowrap">${new Date(record.date).toLocaleDateString()}</td>
                                        <td class="px-3 py-2 text-gray-700">${record.description || (record.type === 'vente' ? 'Vente' : 'Versement')}</td>
                                        <td class="px-3 py-2 text-right font-bold ${typeColor}">${record.amount > 0 ? '+' : ''}${record.amount}</td>
                                        <td class="px-3 py-2 text-right font-bold text-gray-800">${record.balance_after}</td>
                                    </tr>
                                `;
                    }).join('')}
                        </tbody>
                    </table>
                </div>
                `
                    : `<p class="text-gray-500 text-center py-6">${t('no_credit_history')}</p>`}
            `;

            // Setup global functions for the modal actions
            window.filterPOSHistory = (cid) => {
                const sDate = document.getElementById('swal-start-date').value;
                const eDate = document.getElementById('swal-end-date').value;
                openClientHistoryInPOS(cid, sDate, eDate);
            };

            const { printCreditStatement } = await import('../utils/printStatement');
            window.printPOSHistory = (cid) => {
                const sDate = document.getElementById('swal-start-date').value;
                const eDate = document.getElementById('swal-end-date').value;
                printCreditStatement(data, data.credit_history, sDate, eDate, storeInfo, 'client');
            };

            Swal.fire({
                title: `📜 ${t('credit_history')} - ${data.nom}`,
                html: historyContent,
                width: '750px',
                showCloseButton: true,
                showConfirmButton: false,
                customClass: {
                    popup: 'rounded-xl shadow-2xl'
                }
            });
        } catch (err) {
            console.error("Error fetching client history in POS:", err);
            Swal.fire({
                title: '❌ ' + t('error'),
                text: t('error_loading_history'),
                icon: 'error',
                confirmButtonText: t('ok'),
                customClass: { popup: 'rounded-xl' }
            });
        }
    };

    // Expose search and history functions to window for the modal
    useEffect(() => {
        window.handleClientSearch = (searchTerm) => {
            loadClientsList(searchTerm);
        };

        window.openClientHistoryInPOS = (clientId) => {
            openClientHistoryInPOS(clientId);
        };

        return () => {
            delete window.handleClientSearch;
            delete window.openClientHistoryInPOS;
        };
    }, []);

    // Update versement when total changes for cash payments
    useEffect(() => {
        if (paymentType === 'cash' && client) {
            setVersement(total);
        }
    }, [total, paymentType, client]);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
                return;
            }

            switch (e.key) {
                case 'F1':
                    e.preventDefault();
                    handleConfirm();
                    break;
                case 'F2':
                    e.preventDefault();
                    if (panier.length > 0) {
                        printTicket();
                    }
                    break;
                case 'F3':
                    e.preventDefault();
                    if (panier.length > 0) {
                        Swal.fire({
                            title: t('clear_cart_confirm_title'),
                            text: t('clear_cart_confirm_text'),
                            icon: 'warning',
                            showCancelButton: true,
                            confirmButtonText: t('yes_clear'),
                            cancelButtonText: t('cancel')
                        }).then((result) => {
                            if (result.isConfirmed) {
                                setPanier([]);
                                setTotal(0);
                                setRemiseValue(0);
                                if (barcodeRef.current) {
                                    barcodeRef.current.focus();
                                }
                            }
                        });
                    }
                    break;
                case 'F4':
                    e.preventDefault();
                    if (barcodeRef.current) {
                        barcodeRef.current.focus();
                        barcodeRef.current.select();
                    }
                    break;
                case 'F5':
                    e.preventDefault();
                    showClientSelectionModal();
                    break;
                case 'Escape':
                    if (showQuantityModal) {
                        setShowQuantityModal(false);
                        setSelectedProduct(null);
                    }
                    break;
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [panier, showQuantityModal]);

    // Load initial data
    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/categories`);
                const data = await res.json();
                setCategories(data);
            } catch (err) {
                console.error("Error loading categories:", err);
            }
        };

        fetchCategories();
    }, []);


    useEffect(() => {
        fetchProduits();
    }, [selectedCategory, search]);

    // Get stock for a product
    const fetchProductStock = async (productId) => {
        try {
            const res = await fetch(`${API_BASE}/api/stocks?produit_id=${productId}&per_page=1`);
            const data = await res.json();

            // Handle new pagination structure
            if (data.results && data.results.stocks && data.results.stocks.length > 0) {
                return data.results.stocks[0];
            }

            return null;
        } catch (err) {
            console.error("Error loading stock:", err);
            return null;
        }
    };
    // Check if a product is in cart
    const isProductInCart = (productId) => {
        return panier.some(item => item.id === productId);
    };

    // Check if product has "default" size only or no sizes defined (treat as default)
    const hasDefaultSizeOnly = (stock) => {
        if (!stock) return false;
        // If no sizes array or empty, treat as default-only for UI purposes if total_quantite is there
        if (!stock.tailles || stock.tailles.length === 0) return true;

        return stock.tailles.length === 1 &&
            stock.tailles[0].taille.toLowerCase() === 'default';
    };

    // Enhanced barcode scan with quantity modal - OPTIMIZED for speed
    const handleBarcodeScan = async (e) => {
        if (e.key === "Enter" && barcode.trim() !== "") {
            const scanValue = barcode.trim();
            setBarcode(""); // Clear immediately for next scan

            try {
                // 1. Try local search first for instant results
                let product = produits.find(p =>
                    (p.code_barre && p.code_barre === scanValue) ||
                    (p.reference && p.reference === scanValue)
                );

                // 2. If not found locally, try API
                if (!product) {
                    const res = await fetch(`${API_BASE}/api/produits?search=${scanValue}`);
                    const data = await res.json();
                    if (data && data.length > 0) {
                        product = data[0];
                    }
                }

                if (product) {
                    // 3. Fast-track adding to cart
                    await handleProductSelection(product);
                } else {
                    Swal.fire({
                        title: t('product_not_found'),
                        text: t('no_product_for_barcode'),
                        icon: 'warning',
                        timer: 1500,
                        showConfirmButton: false,
                        customClass: { popup: 'rounded-xl shadow-2xl' }
                    });
                }
            } catch (err) {
                console.error("Error scanning barcode:", err);
            }
        }
    };

    // Handle product selection/modification - OPTIMIZED for speed
    const handleProductSelection = async (product) => {
        const isInCart = isProductInCart(product.id);
        const prixVente = usePrix2 ? Number(product.prix_vente_2 || product.prix_vente) : Number(product.prix_vente);

        // check if we can skip fetch if product info already has quantite
        const available = product.total_quantite !== undefined ? Number(product.total_quantite) : null;

        // 1. If out of stock, block instantly
        if (available !== null && available <= 0) {
            Swal.fire({
                title: '❌ ' + t('error'),
                html: `
                    <div class="text-center">
                        <p class="text-red-600 font-bold mb-2">${t('product_not_in_stock') || 'Produit en rupture de stock'}</p>
                        <p class="text-gray-600 text-sm">${t('refusal_no_stock_message')}</p>
                    </div>
                `,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
                customClass: { popup: 'rounded-xl shadow-2xl' }
            });
            return;
        }

        // 2. If not in cart or keyboard mode: add directly with qty 1
        if (!isInCart || keyboardMode) {
            addToPanierDirect(product, [{ taille: 'default', quantite: 1 }], 1);
        } else {
            // Already in cart: increment by 1 (original behavior)
            const itemInCart = panier.find(p => p.id === product.id && p.prix === prixVente);
            if (available !== null && itemInCart && itemInCart.quantite >= available) {
                Swal.fire({
                    title: '⚠️ ' + t('insufficient_stock'),
                    text: `${t('only_rest')} ${available} ${t('pieces_available')}`,
                    icon: 'warning',
                    timer: 1500,
                    showConfirmButton: false
                });
                return;
            }
            updateQuantite(product.id, prixVente, 1);
        }
    };

    useEffect(() => {
        const fetchStoreInfo = async () => {
            try {
                const res = await fetch(`${API_BASE}/api/store-info`);
                const data = await res.json();
                setStoreInfo(data);
            } catch (err) {
                console.error("Error loading store info:", err);
            }
        };

        fetchStoreInfo();
    }, []);

    // Show size selection modal using SweetAlert2
    const showSizeSelectionModal = async (product, stock, defaultQuantity = 1, isEditing = false, existingItem = null) => {
        let initialValues = {};

        if (isEditing && existingItem && existingItem.tailles) {
            existingItem.tailles.forEach(t => {
                initialValues[t.taille] = t.quantite;
            });
        }

        // Create a unique ID for this modal to handle keyboard events
        const modalId = `size-modal-${Date.now()}`;

        // Add keyboard event listener for arrow keys, Enter and Escape
        const handleKeyDown = (e) => {
            // Only handle these keys if they're pressed without modifier keys
            if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    // Find and click the confirm button
                    const confirmButton = document.querySelector('.swal2-confirm');
                    if (confirmButton) confirmButton.click();
                }
                else if (e.key === 'Escape') {
                    e.preventDefault();
                    // Find and click the cancel button
                    const cancelButton = document.querySelector('.swal2-cancel');
                    if (cancelButton) cancelButton.click();
                }
                else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    const inputs = Array.from(document.querySelectorAll('input[type="number"]'));
                    const activeInput = document.activeElement;
                    const currentIndex = inputs.indexOf(activeInput);

                    if (currentIndex !== -1) {
                        if (e.key === 'ArrowDown' && currentIndex < inputs.length - 1) {
                            inputs[currentIndex + 1].focus();
                        }
                        else if (e.key === 'ArrowUp' && currentIndex > 0) {
                            inputs[currentIndex - 1].focus();
                        }
                    } else if (inputs.length > 0) {
                        // If no input is focused, focus the first one
                        inputs[0].focus();
                    }
                }
            }
        };

        // Create HTML for the modal
        let htmlContent = `
<div class="bg-gray-50 p-4 rounded-lg mb-4">
    <h4 class="font-bold text-lg text-gray-800 mb-1">${product.nom}</h4>
    <p class="text-sm text-gray-600 mb-2">${product.reference}</p>
    <div class="inline-flex items-center gap-2 bg-white px-3 py-1 rounded-full shadow-sm">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-blue-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
            <line x1="7" y1="7" x2="7.01" y2="7"></line>
        </svg>
        <span class="text-blue-600 font-bold">
            ${usePrix2 ? product.prix_vente_2 || product.prix_vente : product.prix_vente} ${t('currency')}
        </span>
    </div>
</div>
<div class="text-left space-y-3 max-h-96 overflow-y-auto">
`;

        // Add size inputs
        stock.tailles.forEach((taille, index) => {
            const currentValue = initialValues[taille.taille] || 0;

            htmlContent += `
    <div class="bg-white p-3 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200">
        <label class="block text-xs font-semibold mb-1 text-gray-600 tracking-wide">
            ${t('size')} ${taille.taille} <span class="text-gray-400">(${t('stock')}: ${taille.quantite})</span>
        </label>

        <div class="flex items-center gap-1.5">
            <!-- Minus Button -->
            <button 
                type="button" 
                onclick="
                    const input = document.getElementById('taille_${taille.taille}_${modalId}');
                    const currentValue = parseInt(input.value || 0);
                    if (currentValue > 0) {
                        input.value = currentValue - 1;
                        // Update button states directly without calling global function
                        const minusBtn = document.getElementById('minus_${taille.taille}_${modalId}');
                        const plusBtn = document.getElementById('plus_${taille.taille}_${modalId}');
                        if (minusBtn) minusBtn.disabled = (currentValue - 1) <= 0;
                        if (plusBtn) plusBtn.disabled = (currentValue - 1) >= ${taille.quantite};
                    }
                "
                class="w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-md border border-gray-300 transition-all text-sm font-bold disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
                id="minus_${taille.taille}_${modalId}"
            >−</button>

            <!-- Input -->
            <input 
                type="number"
                id="taille_${taille.taille}_${modalId}" 
                class="w-16 px-2 py-1.5 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-400 focus:border-transparent text-center text-sm font-medium text-gray-700"
                value="${currentValue}"
                min="0"
                max="${taille.quantite}"
                placeholder="0"
                oninput="
                    const value = parseInt(this.value) || 0;
                    const maxStock = ${taille.quantite};
                    if (!window.currentlyTyping && value > maxStock) {
                        this.value = maxStock;
                    } else if (!window.currentlyTyping && value < 0) {
                        this.value = 0;
                    }
                    // Update button states directly
                    const minusBtn = document.getElementById('minus_${taille.taille}_${modalId}');
                    const plusBtn = document.getElementById('plus_${taille.taille}_${modalId}');
                    if (minusBtn) minusBtn.disabled = value <= 0;
                    if (plusBtn) plusBtn.disabled = value >= maxStock;
                "
                onchange="
                    // Update button states directly on change
                    const value = parseInt(this.value) || 0;
                    const maxStock = ${taille.quantite};
                    const minusBtn = document.getElementById('minus_${taille.taille}_${modalId}');
                    const plusBtn = document.getElementById('plus_${taille.taille}_${modalId}');
                    if (minusBtn) minusBtn.disabled = value <= 0;
                    if (plusBtn) plusBtn.disabled = value >= maxStock;
                "
                onkeydown="
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        const confirmBtn = document.querySelector('.swal2-confirm');
                        if (confirmBtn) confirmBtn.click();
                    } else if (event.key === 'Escape') {
                        event.preventDefault();
                        const cancelBtn = document.querySelector('.swal2-cancel');
                        if (cancelBtn) cancelBtn.click();
                    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                        event.preventDefault();
                        const inputs = Array.from(document.querySelectorAll('input[type=\\'number\\']'));
                        const currentIndex = inputs.indexOf(this);
                        if (event.key === 'ArrowDown' && currentIndex < inputs.length - 1) {
                            inputs[currentIndex + 1].focus();
                        } else if (event.key === 'ArrowUp' && currentIndex > 0) {
                            inputs[currentIndex - 1].focus();
                        }
                    } else if (event.key >= '0' && event.key <= '9') {
                        window.currentlyTyping = true;
                        if (parseInt(this.value) === 0) {
                            this.value = '';
                        }
                    } else if (event.key === 'Backspace' || event.key === 'Delete') {
                        window.currentlyTyping = true;
                    }
                "
                onfocus="
                    window.currentlyTyping = true;
                    if (parseInt(this.value) === 0) {
                        this.value = '';
                    }
                    setTimeout(() => this.select(), 10);
                "
                onblur="
                    window.currentlyTyping = false;
                    if (!this.value || isNaN(parseInt(this.value))) {
                        this.value = 0;
                    }
                    const value = parseInt(this.value);
                    const maxStock = ${taille.quantite};
                    if (value < 0) {
                        this.value = 0;
                    } else if (value > maxStock) {
                        this.value = maxStock;
                    }
                    // Update button states
                    const minusBtn = document.getElementById('minus_${taille.taille}_${modalId}');
                    const plusBtn = document.getElementById('plus_${taille.taille}_${modalId}');
                    if (minusBtn) minusBtn.disabled = value <= 0;
                    if (plusBtn) plusBtn.disabled = value >= maxStock;
                "
            >

            <!-- Plus Button -->
            <button 
                type="button" 
                onclick="
                    const input = document.getElementById('taille_${taille.taille}_${modalId}');
                    const currentValue = parseInt(input.value || 0);
                    if (currentValue < ${taille.quantite}) {
                        input.value = currentValue + 1;
                        // Update button states directly without calling global function
                        const minusBtn = document.getElementById('minus_${taille.taille}_${modalId}');
                        const plusBtn = document.getElementById('plus_${taille.taille}_${modalId}');
                        if (minusBtn) minusBtn.disabled = (currentValue + 1) <= 0;
                        if (plusBtn) plusBtn.disabled = (currentValue + 1) >= ${taille.quantite};
                    }
                "
                class="w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-md border border-gray-300 transition-all text-sm font-bold disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
                id="plus_${taille.taille}_${modalId}"
            >+</button>
        </div>
    </div>
    `;
        });

        htmlContent += `</div>`;

        // Add keyboard shortcut hint
        htmlContent += `
<div class="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
    <p class="text-sm text-blue-700 font-medium flex items-center gap-2">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"></path>
        </svg>
        ${t('keyboard_tip')}
    </p>
</div>
`;

        try {
            const { value: formValues, isConfirmed, isDenied } = await Swal.fire({
                title: `${isEditing ? '✏️ ' + t('edit_sizes') : '➕ ' + t('select_sizes')}`,
                html: htmlContent,
                width: '800px',
                focusConfirm: false,
                showCancelButton: true,
                confirmButtonText: `${isEditing ? '✅ ' + t('modify') : '🛒 ' + t('add_to_cart')}`,
                cancelButtonText: '❌ ' + t('cancel'),
                showDenyButton: isEditing,
                denyButtonText: '🗑️ ' + t('delete'),
                customClass: {
                    popup: 'rounded-xl shadow-2xl',
                    confirmButton: 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white px-6 py-2 rounded-lg font-medium',
                    cancelButton: 'bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white px-6 py-2 rounded-lg font-medium',
                    denyButton: 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-6 py-2 rounded-lg font-medium'
                },
                didOpen: () => {
                    // Add event listener when modal opens
                    document.addEventListener('keydown', handleKeyDown);

                    // Focus the first input
                    const firstInput = document.querySelector('input[type="number"]');
                    if (firstInput) firstInput.focus();

                    // Initialize currentlyTyping flag
                    window.currentlyTyping = false;

                    // Initialize button states
                    stock.tailles.forEach(taille => {
                        const input = document.getElementById(`taille_${taille.taille}_${modalId}`);
                        const minusBtn = document.getElementById(`minus_${taille.taille}_${modalId}`);
                        const plusBtn = document.getElementById(`plus_${taille.taille}_${modalId}`);

                        if (input && minusBtn && plusBtn) {
                            const value = parseInt(input.value) || 0;
                            minusBtn.disabled = value <= 0;
                            plusBtn.disabled = value >= taille.quantite;
                        }
                    });
                },
                willClose: () => {
                    // Remove event listener when modal closes
                    document.removeEventListener('keydown', handleKeyDown);
                },
                preConfirm: () => {
                    const values = {};
                    let totalQty = 0;

                    stock.tailles.forEach(taille => {
                        const input = document.getElementById(`taille_${taille.taille}_${modalId}`);
                        let qty = parseInt(input.value) || 0;

                        // Final validation
                        if (qty > taille.quantite) {
                            qty = taille.quantite;
                        } else if (qty < 0) {
                            qty = 0;
                        }

                        if (qty > 0) {
                            values[taille.taille] = qty;
                            totalQty += qty;
                        }
                    });

                    if (totalQty === 0) {
                        Swal.showValidationMessage(t('select_at_least_one_size'));
                        return false;
                    }

                    return values;
                }
            });

            if (formValues) {
                const selectedSizes = Object.entries(formValues).map(([taille, quantite]) => ({
                    taille,
                    quantite: parseInt(quantite)
                }));

                if (isEditing) {
                    // Update existing item
                    setPanier(prev => prev.map(item => {
                        if (item.id === existingItem.id && item.prix === existingItem.prix) {
                            return {
                                ...item,
                                quantite: selectedSizes.reduce((sum, s) => sum + s.quantite, 0),
                                tailles: selectedSizes
                            };
                        }
                        return item;
                    }));

                    // Focus quantity input if keyboard mode is on
                    if (keyboardMode) {
                        setTimeout(() => {
                            const input = document.getElementById(`qty-input-${existingItem.id}-${existingItem.prix}`);
                            if (input) {
                                input.focus();
                                input.select();
                            }
                        }, 100);
                    }
                } else {
                    addToPanierDirect(product, selectedSizes, selectedSizes.reduce((sum, s) => sum + s.quantite, 0));
                }
            } else if (isDenied && isEditing) {
                // Delete item if deny button was clicked
                removeFromPanier(existingItem.id, existingItem.prix);
            }
        } catch (error) {
            console.error("Error showing size selection modal:", error);
            // Ensure we remove the event listener even if there's an error
            document.removeEventListener('keydown', handleKeyDown);
        }
    };

    // Add product to cart directly (for clicking on product)
    const addToPanier = async (produit) => {
        // Reuse pre-loaded quantity if possible
        const available = produit.total_quantite !== undefined ? Number(produit.total_quantite) : null;

        // Fast path for out of stock
        if (available !== null && available <= 0) {
            Swal.fire({
                title: '❌ ' + t('error'),
                html: `
                    <div class="text-center">
                        <p class="text-red-600 font-bold mb-2">${t('product_not_in_stock')}</p>
                        <p class="text-gray-600 text-sm">${t('refusal_no_stock_message')}</p>
                    </div>
                `,
                icon: 'error',
                timer: 1500,
                showConfirmButton: false,
                customClass: { popup: 'rounded-xl shadow-2xl' }
            });
            return;
        }

        const stock = await fetchProductStock(produit.id);

        // Check if product has no stock record at all or 0 quantity
        const isOutOfStock = !stock || Number(stock.total_quantite) <= 0;

        if (hasDefaultSizeOnly(stock) && !isOutOfStock) {
            // Product with default size - add directly with quantity 1
            addToPanierDirect(produit, [{ taille: 'default', quantite: 1 }], 1);
        } else if (stock && stock.tailles && stock.tailles.length > 0 && !isOutOfStock) {
            // Product with sizes - show size selection modal
            showSizeSelectionModal(produit, stock);
        } else {
            // Product without stock or no sizes
            if (isOutOfStock) {
                // Refuse adding products with no stock
                Swal.fire({
                    title: '❌ ' + t('error'),
                    html: `
                    <div class="text-center">
                        <p class="text-red-600 font-bold mb-2">${t('product_not_in_stock')}</p>
                        <p class="text-gray-600 text-sm">${t('refusal_no_stock_message') || 'Impossible d\'ajouter ce produit car le stock est insuffisant (0).'}</p>
                    </div>
                `,
                    icon: 'error',
                    confirmButtonText: t('ok'),
                    customClass: {
                        popup: 'rounded-xl shadow-2xl',
                        confirmButton: 'bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg'
                    }
                });
                return;
            } else {
                // Normal product without sizes
                if (keyboardMode) {
                    // In keyboard mode, add directly with qty 1 and focus in cart
                    addToPanierDirect(produit, null, 1);
                } else {
                    // Otherwise show quantity modal directly
                    setSelectedProduct(produit);
                    setProductStock(stock);
                    setShowQuantityModal(true);
                }
            }
        }
    };
    // Add product directly to cart
    const addToPanierDirect = (produit, selectedSizes = null, quantity = 1) => {
        const prix = usePrix2 ? Number(produit.prix_vente_2 || produit.prix_vente) : Number(produit.prix_vente);

        setPanier((prev) => {
            const existIndex = prev.findIndex(p => p.id === produit.id && p.prix === prix);

            if (existIndex >= 0) {
                // Update existing item — use immutable copy to avoid StrictMode double-mutation bug
                const updated = prev.map((item, idx) => {
                    if (idx !== existIndex) return item;
                    if (selectedSizes) {
                        // Deep-copy existing sizes then merge — prevents reference mutation
                        const existingSizes = (item.tailles || []).map(s => ({ ...s }));
                        selectedSizes.forEach(newSize => {
                            const found = existingSizes.findIndex(s => s.taille === newSize.taille);
                            if (found >= 0) {
                                existingSizes[found].quantite += newSize.quantite;
                            } else {
                                existingSizes.push({ ...newSize });
                            }
                        });
                        return {
                            ...item,
                            tailles: existingSizes,
                            quantite: existingSizes.reduce((sum, s) => sum + s.quantite, 0)
                        };
                    } else {
                        return { ...item, quantite: item.quantite + quantity };
                    }
                });
                return updated;
            } else {
                // Add new item
                const newItem = {
                    ...produit,
                    prix,
                    quantite: selectedSizes ? selectedSizes.reduce((sum, s) => sum + s.quantite, 0) : quantity,
                    tailles: selectedSizes ? selectedSizes.map(s => ({ ...s })) : [],
                    hasSizes: selectedSizes && selectedSizes.length > 0
                };
                return [...prev, newItem];
            }
        });

        // Focus quantity input if keyboard mode is on
        if (keyboardMode) {
            setTimeout(() => {
                const input = document.getElementById(`qty-input-${produit.id}-${prix}`);
                if (input) {
                    input.focus();
                    input.select();
                }
            }, 100);
        }
    };

    // Handle clicking on cart item (for size selection)
    const handlePanierItemClick = async (item) => {
        if (item.hasSizes || (item.tailles && item.tailles.length > 0)) {
            const stock = await fetchProductStock(item.id);

            // Check if it's a default size item
            if (hasDefaultSizeOnly(stock)) {
                // For default size items, just add 1 more
                updateQuantite(item.id, item.prix, 1);
            } else {
                // For multi-size items, show size selection modal
                showSizeSelectionModal(item, stock, item.quantite, true, item);
            }
        } else {
            // For products without sizes
            if (keyboardMode) {
                // In keyboard mode, just focus the input
                const input = document.getElementById(`qty-input-${item.id}-${item.prix}`);
                if (input) {
                    input.focus();
                    input.select();
                }
            } else {
                // For products without sizes, open quantity modal
                setSelectedProduct(item);
                setShowQuantityModal(true);
            }
        }
    };

    // Remove product from cart
    const removeFromPanier = (id, prix) => {
        setPanier((prev) => prev.filter((p) => !(p.id === id && p.prix === prix)));
    };

    // Update quantity
    const updateQuantite = (id, prix, delta) => {
        setPanier((prev) =>
            prev.map((p) => {
                if (p.id === id && p.prix === prix) {
                    const newQuantite = Math.max(1, p.quantite + delta);
                    // If product has sizes, adjust proportionally
                    if (p.tailles && p.tailles.length > 0) {
                        const ratio = newQuantite / p.quantite;
                        const newTailles = p.tailles.map(t => ({
                            ...t,
                            quantite: Math.max(1, Math.round(t.quantite * ratio))
                        }));
                        return {
                            ...p,
                            quantite: newTailles.reduce((sum, t) => sum + t.quantite, 0),
                            tailles: newTailles
                        };
                    }
                    return { ...p, quantite: newQuantite };
                }
                return p;
            })
        );
    };

    // Update item price
    const updateItemPrice = (id, oldPrix, newPrix) => {
        if (newPrix < 0 || isNaN(newPrix)) return;
        setPanier((prev) =>
            prev.map((p) => {
                if (p.id === id && p.prix === oldPrix) {
                    return { ...p, prix: newPrix };
                }
                return p;
            })
        );
    };

    // Search product
    const handleSearch = async (e) => {
        if (e.key === "Enter" && search.trim() !== "") {
            try {
                const res = await fetch(`${API_BASE}/api/produits?search=${search}`);
                const data = await res.json();
                if (!data || data.length === 0) {
                    Swal.fire({
                        title: t('product_not_found'),
                        text: t('no_product_for_search'),
                        icon: 'warning',
                        confirmButtonText: t('ok')
                    });
                    return;
                }
                await handleProductSelection(data[0]);
                setSearch("");
            } catch (err) {
                console.error("Error searching:", err);
            }
        }
    };

    useEffect(() => {
        const subtotal = panier.reduce((acc, item) => acc + item.prix * item.quantite, 0);
        let finalTotal = subtotal;
        if (remiseType === 'percent') {
            finalTotal = subtotal * (1 - (Number(remiseValue) || 0) / 100);
        } else {
            finalTotal = subtotal - (Number(remiseValue) || 0);
        }
        setTotal(Math.max(0, finalTotal));
    }, [panier, remiseType, remiseValue]);
    // Enhanced handleConfirm function with client credit management
    const handleConfirm = async () => {
        if (isSubmitting) return;

        if (panier.length === 0) {
            Swal.fire({
                title: '🛒 ' + t('empty_cart'),
                text: t('add_products_before_confirm'),
                icon: 'warning',
                confirmButtonText: t('ok')
            });
            return;
        }

        // VALIDATION: Credit mode REQUIRES a client
        if (paymentType === 'credit' && !client) {
            Swal.fire({
                title: '❌ ' + t('error'),
                text: t('select_client_for_credit') || 'Veuillez sélectionner un client pour le mode crédit',
                icon: 'error',
                confirmButtonText: t('ok')
            });
            return;
        }

        // VALIDATION: Payment CAN be 0 for credit sales
        if (paymentType === 'credit') {
            if (versement < 0) {
                Swal.fire({
                    title: '❌ ' + t('invalid_payment'),
                    text: t('payment_cannot_be_negative'),
                    icon: 'error',
                    confirmButtonText: t('ok')
                });
                return;
            }

            if (versement > total) {
                Swal.fire({
                    title: '❌ ' + t('invalid_payment'),
                    text: t('payment_exceeds_total'),
                    icon: 'error',
                    confirmButtonText: t('ok')
                });
                return;
            }
        }

        // 1. Mandatory Description Check
        if (!venteDescription || venteDescription.trim() === "") {
            Swal.fire({
                title: '⚠️ Description manquante',
                text: 'Une description est obligatoire pour valider la vente.',
                icon: 'warning',
                confirmButtonText: t('ok')
            });
            return;
        }

        setIsSubmitting(true);

        try {
            const storedUser = JSON.parse(localStorage.getItem('user'));
            const currentUserId = storedUser ? (storedUser.id || storedUser.userId) : null;
            const user_id = selectedVendeur || currentUserId;
            const finalTotal = Number(total);
            const remainingBalance = Math.max(0, finalTotal - Number(versement));

            const currentUser = localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null;
            const selectedVendeurObj = selectedVendeur ? vendeurs.find(v => v.id === selectedVendeur) : null;
            const vendeurName = selectedVendeurObj
                ? (selectedVendeurObj.username || 'Inconnu')
                : (currentUser ? currentUser.username : 'Inconnu');

            const formattedDescription = `[${vendeurName}] - ${venteDescription}`;
            const creditUsedInSale = 0; // Fixed: Defined missing variable

            // Create sale data
            const venteData = {
                date_vente: dateVente,
                original_date: editVenteId ? dateVente : null,
                client_id: client ? client.id : null,
                user_id: user_id,
                prix_total: finalTotal,
                type: paymentType,
                versement: paymentType === 'credit' ? versement : finalTotal,
                reste: paymentType === 'credit' ? (finalTotal - versement) : 0,
                credit_used: 0,
                status: directConfirmMode ? 'valide' : 'en_attente',
                description: formattedDescription,
                items: panier.map(item => ({
                    produit_id: item.id,
                    quantite: Number(item.quantite),
                    prix_unitaire: Number(item.prix),
                    prix_total: Number(item.prix) * Number(item.quantite),
                    tailles: item.tailles || []
                }))
            };

            console.log(editVenteId ? "Updating sale:" : "Creating sale:", venteData);

            let url = editVenteId ? `${API_BASE}/api/ventes/${editVenteId}` : `${API_BASE}/api/ventes`;
            const method = editVenteId ? "PUT" : "POST";

            // Append user info for edit logging (backend handles before/after comparison)
            if (editVenteId && storedUser) {
                url += `?user_id=${storedUser.id}&user_name=${encodeURIComponent(storedUser.username || storedUser.nom || 'Inconnu')}`;
            }

            const venteRes = await fetch(url, {
                method: method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(venteData)
            });

            if (!venteRes.ok) {
                let errorMsg = "Erreur inconnue";
                let isStockError = false;
                let productName = "";

                try {
                    const errorText = await venteRes.text();
                    try {
                        const errorData = JSON.parse(errorText);
                        errorMsg = errorData.message || errorText;
                    } catch (e) {
                        errorMsg = errorText;
                    }

                    if (errorMsg.toLowerCase().includes('stock insuffisant') || errorMsg.includes('INSUFFICIENT_STOCK')) {
                        isStockError = true;
                        const match = errorMsg.match(/pour \"(.*?)\"/);
                        if (match) {
                            productName = match[1];
                        }
                    }
                } catch (e) {
                    errorMsg = "Erreur de connexion au serveur";
                }

                const err = new Error(errorMsg);
                err.isStockError = isStockError;
                err.productName = productName;
                throw err;
            }

            const venteResult = await venteRes.json();
            const venteId = editVenteId || venteResult.id;

            console.log("Sale saved with ID:", venteId);

            // Client credit is now updated automatically by the backend transaction
            // Re-fetch client data to ensure perfect sync across the app
            if (client) {
                try {
                    const clientRes = await fetch(`${API_BASE}/api/clients/${client.id}`);
                    if (clientRes.ok) {
                        const updatedClient = await clientRes.json();

                        // Update local page state
                        setClient(updatedClient);

                        // ⚡ Update global service cache so other pages (like ClientPage) see it instantly
                        clientService.updateClientLocally(client.id, updatedClient);
                    }
                } catch (clientErr) {
                    console.error("Error refreshing client data:", clientErr);
                }
            }

            // Refresh product list so stock counts update instantly
            fetchProduits();

            // Show success message
            let successMessage = `
            <div class="text-center">
                <div class="text-6xl mb-4">✅</div>
                <p class="text-lg font-medium">${t('sale')} #${venteId} ${editVenteId ? t('updated_successfully') : t('confirmed_successfully')}!</p>
                <div class="mt-4 p-3 bg-green-50 rounded-lg">
                    <p class="text-green-800 font-bold">${t('total')}: ${Number(finalTotal).toFixed(2)} ${t('currency')}</p>
        `;

            if (paymentType === 'credit') {
                successMessage += `
                <p class="text-green-700">${t('payment')}: ${Number(versement).toFixed(2)} ${t('currency')}</p>
                <p class="text-orange-600 font-bold">${t('remaining_balance')}: ${Number(remainingBalance).toFixed(2)} ${t('currency')}</p>
            `;
                if (client && remainingBalance > 0) {
                    successMessage += `<p class="text-blue-600 text-sm">${t('credit_added_to_client')}</p>`;
                }

                // Show message when payment is 0
                if (versement === 0) {
                    successMessage += `<p class="text-purple-600 text-sm font-medium">${t('full_credit_sale')}</p>`;
                }
            }

            // Credit usage display removed as per 'dont use creditUsedInSale' error fix

            successMessage += `</div></div>`;

            // CREATE AUDIT LOG FOR SALE CREATION/EDIT
            if (storedUser) {
                try {
                    // Skip frontend log for EDIT — backend handles it with before/after comparison
                    if (!editVenteId) {
                        const itemsDesc = panier.map(item => {
                            return `${item.quantite}x ${item.nom} (${item.prix} DA)`;
                        }).join('\n');

                        await fetch(`${API_BASE}/api/logs/create`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                employe_id: storedUser.id,
                                employe_nom: storedUser.username || storedUser.nom || 'Inconnu',
                                action: 'CREATE_VENTE',
                                description: `Création de la vente #${venteId}. Total: ${finalTotal} DA.\nMode: ${paymentType}\nArticles:\n${itemsDesc}`
                            })
                        });
                    }
                } catch (logErr) {
                    console.error("Warning: Failed to create audit log", logErr);
                }
            }

            // If directConfirmMode is on, skip success modal — auto-reset and focus barcode
            if (directConfirmMode) {
                clearPOS();
                setTimeout(() => { if (barcodeRef.current) barcodeRef.current.focus(); }, 300);
                return;
            }

            Swal.fire({
                title: '🎉 ' + t('success') + '!',
                html: successMessage,
                icon: 'success',
                confirmButtonText: '🖨️ ' + t('print_ticket'),
                showCancelButton: true,
                cancelButtonText: '➡️ ' + t('continue_without_print'),
                customClass: {
                    popup: 'rounded-xl shadow-2xl'
                }
            }).then((result) => {
                if (result.isConfirmed) {
                    printTicket(venteId);
                }

                // Reset
                clearPOS();
                // Keep client for next sale

                // Focus back to barcode
                setTimeout(() => {
                    if (barcodeRef.current) {
                        barcodeRef.current.focus();
                    }
                }, 500);
            });

        } catch (err) {
            console.error("Error confirming sale:", err);

            if (err.isStockError) {
                Swal.fire({
                    title: '⚠️ Stock insuffisant',
                    html: `<div class="text-left">
                        <p class="font-semibold text-gray-800 mb-2">Produit: <span class="text-red-600">${err.productName || ''}</span></p>
                        <p class="text-gray-600 whitespace-pre-line">${err.message}</p>
                    </div>`,
                    icon: 'warning',
                    confirmButtonText: t('modify_quantity') || 'Modifier la quantité',
                    customClass: { popup: 'rounded-xl' }
                });
            } else {
                Swal.fire({
                    title: '❌ ' + t('error') + '!',
                    text: err.message || t('error_confirming_sale'),
                    icon: 'error',
                    confirmButtonText: t('ok')
                });
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const printTicket = (venteId = null) => {
        const ticketWindow = window.open('', '_blank', 'width=320,height=800');
        const currentUser = localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null;
        const selectedVendeurObj = selectedVendeur ? vendeurs.find(v => v.id === selectedVendeur) : null;
        const vendeurName = selectedVendeurObj
            ? (selectedVendeurObj.username || 'Inconnu')
            : (currentUser ? currentUser.username : 'Inconnu');
        const vendeurPhone = selectedVendeurObj
            ? (selectedVendeurObj.telephone || '')
            : (currentUser ? (currentUser.telephone || '') : '');

        const showVendeur = storeInfo?.show_vendeur === 1 || storeInfo?.show_vendeur === true;
        const showVendeurPhone = storeInfo?.show_vendeur_phone === 1 || storeInfo?.show_vendeur_phone === true;
        const showTva = storeInfo?.show_tva === 1 || storeInfo?.show_tva === true;
        const showTimbre = storeInfo?.show_timbre === 1 || storeInfo?.show_timbre === true;

        const subtotal = panier.reduce((acc, item) => acc + item.prix * item.quantite, 0);
        const remiseMontant = remiseType === 'percent' ? (subtotal * (remiseValue / 100)) : Number(remiseValue);
        const totalApresRemise = subtotal - remiseMontant;

        const tvaRate = parseFloat(storeInfo?.tva_percentage) || 0;
        const tvaMontant = showTva ? (totalApresRemise * (tvaRate / 100)) : 0;
        const timbreMontant = showTimbre ? (parseFloat(storeInfo?.timbre_amount) || 0) : 0;
        const grandTotal = totalApresRemise + tvaMontant + timbreMontant;

        const ticketContent = `
    <html>
    <head>
      <title>Sale Ticket ${venteId || 'Preview'}</title>
      <style>
        @page { margin: 0; }
        body { font-family: 'Courier New', monospace; font-size: 13px; margin: auto; padding: 10px; max-width: 320px; background: white; height: auto; }
        .header { clear: both; text-align: center; border-bottom: 2px dashed #000; padding-bottom: 10px; margin-bottom: 10px; }
        .item { display: flex; justify-content: space-between; margin: 6px 0; padding: 2px 0; border-bottom: 1px dotted #eee; page-break-inside: avoid; }
        .total { border-top: 2px dashed #000; padding-top: 10px; font-weight: bold; margin-top: 10px; }
        .sizes { font-size: 11px; color: #555; margin-left: 20px; }
        .footer { text-align: center; margin-top: 20px; font-size: 11px; border-top: 1px dashed #000; padding-top: 10px; page-break-inside: avoid; }
        .store-name { font-size: 20px; font-weight: 900; margin-bottom: 5px; text-transform: uppercase; }
        .store-info { font-size: 11px; margin-bottom: 5px; }
        .client-info { border: 1px solid #ccc; padding: 5px; margin: 5px 0; border-radius: 3px; text-align: left; }
        .number-highlight { font-size: 16px; font-weight: 900; }
        .price-text { font-size: 14px; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="header">
        ${storeInfo ? `
          <div class="store-name">${storeInfo.nom || ''}</div>
          <div class="store-info">${storeInfo.adresse || ''}</div>
          <div class="store-info" style="font-weight: 900; font-size: 14px;">${storeInfo.numero || ''}</div>
        ` : ''}
        <div style="font-size: 12px; margin-bottom: 5px;"><strong>Date:</strong> ${new Date(dateVente).toLocaleDateString('fr-FR')}</div>
        ${showVendeur ? `<div style="font-size: 12px; margin-bottom: 10px;"><strong>Vendeur:</strong> ${vendeurName} ${showVendeurPhone && vendeurPhone ? `(${vendeurPhone})` : ''}</div>` : ''}
        ${client ? `
          <div class="client-info">
            <strong>Client:</strong> ${client.nom} ${client.prenom}<br>
            ${client.telephone ? `<strong>Phone:</strong> <span style="font-weight: bold; font-size: 13px;">${client.telephone}</span>` : ''}
          </div>
        ` : ''}
        ${paymentType === 'credit' ? `<div style="color: red; font-weight: bold;">Credit Sale</div>` : ''}
      </div>
      <div class="items">
        ${panier.map(item => `
          <div class="item">
            <div style="flex: 2; padding-right: 5px; word-break: break-word;">
              <strong>${item.nom}</strong><br>
            </div>
            <div style="text-align: right; white-space: nowrap;">
              <span style="font-size: 12px;">${item.quantite} x ${(Number(item.prix)).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span><br>
              <strong class="number-highlight" style="font-size: 14px;">${(Number(item.prix) * Number(item.quantite)).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DA</strong>
            </div>
          </div>
          ${item.tailles && item.tailles.length > 0 && item.tailles[0].taille.toLowerCase() !== 'default'
                ? item.tailles.map(sizeItem => `<div class="sizes">• Size ${sizeItem.taille}: ${sizeItem.quantite}</div>`).join('')
                : ''
            }
        `).join('')}
      </div>
      <div class="total">
        <div class="item">
          <span style="font-size: 14px;">Sous-total:</span>
          <span class="price-text">${subtotal.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA</span>
        </div>
        ${remiseValue > 0 ? `
          <div class="item">
            <span style="font-size: 14px;">Remise (${remiseType === 'percent' ? `${remiseValue}%` : `${remiseValue} DA`}):</span>
            <span class="price-text" style="color: #e74c3c;">-${remiseMontant.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA</span>
          </div>
        ` : ''}
        ${showTva ? `
          <div class="item">
            <span style="font-size: 14px;">TVA (${tvaRate}%):</span>
            <span class="price-text">${tvaMontant.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA</span>
          </div>
        ` : ''}
        ${showTimbre ? `
          <div class="item">
            <span style="font-size: 14px;">Timbre:</span>
            <span class="price-text">${timbreMontant.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA</span>
          </div>
        ` : ''}
        <div class="item" style="font-size: 20px; background: #f8f9fa; border: 2px solid #000; padding: 10px; margin-top: 10px;">
          <span><strong>TOTAL:</strong></span>
          <span class="number-highlight" style="font-size: 20px;"><strong>${grandTotal.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA</strong></span>
        </div>
        ${paymentType === 'credit' ? `
          <div class="item">
            <span style="font-size: 14px;">Versé:</span>
            <span class="price-text">${Number(versement).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA</span>
          </div>
          <div class="item" style="color: red; font-size: 16px; font-weight: bold; border-top: 1px dotted #000; padding-top: 5px;">
            <span>RESTE:</span>
            <span>${(grandTotal - versement).toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA</span>
          </div>
        ` : ''}
      </div>
      <div class="footer">
        <p>${storeInfo?.ticket_footer || '🙏 Thank you!'}</p>
      </div>
    </body>
  </html>
    `;

        ticketWindow.document.write(ticketContent);
        ticketWindow.document.close();
        ticketWindow.print();



    };


    // Quantity selection modal
    const QuantityModal = () => {
        const [quantity, setQuantity] = useState(
            selectedProduct && isProductInCart(selectedProduct.id)
                ? panier.find(item => item.id === selectedProduct.id)?.quantite || 1
                : "1"
        );

        const handleConfirmQuantity = () => {
            const qty = parseInt(quantity) || 1;

            // Check stock if available
            const totalAvailable = productStock ? Number(productStock.total_quantite || 0) : 0;

            if (productStock && qty > totalAvailable) {
                Swal.fire({
                    title: '⚠️ ' + t('insufficient_stock'),
                    text: `${t('only_rest')} ${totalAvailable} ${t('pieces_available') || 'pièces disponibles'}`,
                    icon: 'warning',
                    confirmButtonText: t('ok')
                });
                setQuantity(totalAvailable.toString());
                return;
            }

            if (isProductInCart(selectedProduct.id)) {
                // Update existing quantity
                setPanier(prev => prev.map(item => {
                    if (item.id === selectedProduct.id) {
                        return { ...item, quantite: qty };
                    }
                    return item;
                }));
            } else {
                // Add new product
                addToPanierDirect(selectedProduct, null, qty);
            }

            setShowQuantityModal(false);
            setSelectedProduct(null);
            setQuantity("1");

            // Focus back to barcode
            setTimeout(() => {
                if (barcodeRef.current) {
                    barcodeRef.current.focus();
                }
            }, 100);
        };

        const handleKeyDown = (e) => {
            if (e.key === 'Enter') {
                handleConfirmQuantity();
            } else if (e.key === 'Escape') {
                setShowQuantityModal(false);
                setSelectedProduct(null);
                setTimeout(() => {
                    if (barcodeRef.current) {
                        barcodeRef.current.focus();
                    }
                }, 100);
            }
        };

        if (!selectedProduct) return null;

        const isEditing = isProductInCart(selectedProduct.id);

        return (
            <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 backdrop-blur-sm">
                <div className="bg-white rounded-2xl shadow-2xl w-80 mx-4 overflow-hidden">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6">
                        <div className="flex justify-between items-center">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                                {isEditing ? <Edit size={20} /> : <Plus size={20} />}
                                {isEditing ? t('edit_quantity') : t('add_to_cart')}
                            </h3>
                            <button
                                onClick={() => {
                                    setShowQuantityModal(false);
                                    setSelectedProduct(null);
                                }}
                                className="text-white hover:text-gray-200 transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>
                    </div>

                    {/* Product Info */}
                    <div className="p-6">
                        <div className="bg-gradient-to-br from-gray-50 to-gray-100 p-4 rounded-xl mb-6">
                            <div className="text-center">
                                <h4 className="font-bold text-lg text-gray-800 mb-1">{selectedProduct.nom}</h4>
                                <p className="text-sm text-gray-600 mb-2">{selectedProduct.reference}</p>
                                <div className="inline-flex items-center gap-2 bg-white px-3 py-1 rounded-full shadow-sm">
                                    <Tag size={16} className="text-blue-600" />
                                    <span className="text-blue-600 font-bold text-lg">
                                        {usePrix2 ? selectedProduct.prix_vente_2 || selectedProduct.prix_vente : selectedProduct.prix_vente} {t('currency')}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Quantity Input */}
                        <div className="mb-6">
                            <label className="block text-sm font-semibold mb-3 text-gray-700 flex items-center gap-2">
                                <Package size={16} />
                                {t('quantity')}:
                            </label>
                            <div className="relative">
                                <input
                                    ref={quantityInputRef}
                                    type="number"
                                    min="1"
                                    value={quantity === 0 || quantity === "0" ? "" : quantity}
                                    onFocus={(e) => e.target.select()}
                                    onChange={(e) => setQuantity(e.target.value)}
                                    onBlur={(e) => {
                                        if (!e.target.value || parseInt(e.target.value) <= 0) {
                                            setQuantity("1");
                                        }
                                    }}
                                    onKeyDown={handleKeyDown}
                                    className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-center text-2xl font-bold focus:border-blue-500 focus:ring-4 focus:ring-blue-200 transition-all"
                                    autoFocus
                                />
                                <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400">
                                    {t('pieces')}
                                </div>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowQuantityModal(false);
                                    setSelectedProduct(null);
                                }}
                                className="flex-1 px-4 py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium rounded-xl transition-colors"
                            >
                                {t('cancel')}
                            </button>
                            <button
                                onClick={handleConfirmQuantity}
                                className="flex-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-medium rounded-xl transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
                            >
                                {isEditing ? <Check size={18} /> : <ShoppingCart size={18} />}
                                {isEditing ? t('modify') : t('add')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="flex h-screen bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden">
            {/* Left section - Products */}
            <div className="w-2/3 p-1.5 flex flex-col h-full border-r overflow-hidden">
                {/* Header */}
                <div className="mb-1 flex items-center justify-between">
                    {editVenteId && (
                        <div className="p-2 bg-amber-50 border border-amber-200 rounded flex items-center gap-2 animate-pulse">
                            <Edit className="w-4 h-4 text-amber-800" />
                            <span className="text-xs font-bold text-amber-800">{t('editing_sale')} #{editVenteId}</span>
                            <button onClick={clearPOS} className="text-amber-800 hover:text-amber-900 ml-2 underline text-[10px]">
                                {t('cancel')}
                            </button>
                        </div>
                    )}
                    <div className="text-[10px] text-gray-500 bg-white px-2 py-0.5 rounded shadow-sm">
                        <Clock size={10} className="inline mr-1" />
                        {new Date().toLocaleTimeString('fr-FR')}
                    </div>
                </div>

                {/* Filters and Controls */}
                <div className="bg-white rounded shadow-sm p-1.5 mb-1.5 border border-gray-100">
                    <div className="flex gap-2 mb-2 items-center">
                        {/* Category Filter */}
                        <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-0.5">
                            <Filter size={14} className="text-gray-500" />
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="bg-transparent border-none outline-none text-xs text-gray-700 h-7 min-w-[80px]"
                            >
                                <option value="">{t('all')}</option>
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Price Mode Toggle */}
                        <button
                            onClick={() => setUsePrix2(!usePrix2)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 h-8 border ${usePrix2
                                ? "bg-green-50 border-green-200 text-green-700"
                                : "bg-gray-50 border-gray-200 text-gray-700"
                                }`}
                        >
                            <Tag size={13} />
                            Prix {usePrix2 ? "2" : "1"}
                        </button>

                        {/* Direct Confirm Toggle */}
                        <button
                            onClick={() => setDirectConfirmMode(!directConfirmMode)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 h-8 border ${directConfirmMode
                                ? "bg-green-50 border-green-200 text-green-700"
                                : "bg-gray-50 border-gray-200 text-gray-700"
                                }`}
                        >
                            <Zap size={13} fill={directConfirmMode ? "currentColor" : "none"} />
                            {directConfirmMode ? t('direct_validation') || "Validation Directement" : t('manual_confirm') || "Validation manuelle"}
                        </button>

                        {/* Keyboard Mode Toggle */}
                        <button
                            onClick={() => setKeyboardMode(!keyboardMode)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 h-8 border ${keyboardMode
                                ? "bg-blue-50 border-blue-200 text-blue-700"
                                : "bg-gray-50 border-gray-200 text-gray-700"
                                }`}
                        >
                            <Zap size={13} />
                            {keyboardMode ? "Clavier On" : "Clavier Off"}
                        </button>

                        {/* View Mode Toggle */}
                        <div className="flex items-center gap-1 ml-auto">
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-gray-100 text-blue-600 shadow-inner' : 'text-gray-400 hover:bg-gray-50'
                                    }`}
                                title="Grille"
                            >
                                <Grid size={16} />
                            </button>
                            <button
                                onClick={() => setViewMode('list')}
                                className={`p-1.5 rounded-lg transition-all ${viewMode === 'list' ? 'bg-gray-100 text-blue-600 shadow-inner' : 'text-gray-400 hover:bg-gray-50'
                                    }`}
                                title="Liste"
                            >
                                <List size={16} />
                            </button>
                        </div>
                    </div>

                    {/* Search and Barcode */}
                    <div className="flex gap-1.5">
                        <div className="flex items-center bg-gray-50 border border-gray-200 rounded px-2 flex-1 focus-within:border-blue-500 transition-all">
                            <Search className="w-4 h-4 text-gray-500 mr-1.5" />
                            <input
                                type="text"
                                placeholder={t('search')}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={handleSearch}
                                className="py-1.5 outline-none w-full bg-transparent text-xs"
                            />
                        </div>
                        <div className="flex items-center bg-blue-50 border border-blue-200 rounded px-2 flex-1 focus-within:border-blue-500 transition-all">
                            <Barcode className="w-4 h-4 text-blue-600 mr-1.5" />
                            <input
                                ref={barcodeRef}
                                type="text"
                                placeholder={t('barcode')}
                                value={barcode}
                                onChange={(e) => setBarcode(e.target.value)}
                                onKeyDown={handleBarcodeScan}
                                className="py-1.5 outline-none w-full bg-transparent font-medium text-xs"
                                autoFocus
                            />
                        </div>
                    </div>
                </div>

                {/* Products Section */}
                <div className="bg-white rounded shadow-sm p-1.5 flex-1 flex flex-col overflow-hidden">
                    <div className="flex items-center justify-between mb-1">
                        <h2 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                            <Package size={16} className="text-blue-600" />
                            {search ? t('search_results') : t('favorite_products')}
                            <span className="bg-blue-100 text-blue-800 text-[10px] px-1.5 py-0.5 rounded-full">
                                {produits.length}
                            </span>
                        </h2>
                    </div>

                    {/* Products Grid/List */}
                    <div
                        className={`overflow-y-auto hide-scrollbar flex-1 ${viewMode === 'grid'
                            ? 'grid grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-6 gap-0 content-start auto-rows-min'
                            : 'space-y-0'
                            }`}
                    >
                        {produits.map((p) => {
                            const isInCart = isProductInCart(p.id);

                            if (viewMode === 'grid') {
                                return (
                                    <div
                                        key={p.id}
                                        onClick={() => handleProductSelection(p)}
                                        className={`relative bg-white border-2 rounded-lg p-1.5 cursor-pointer transition-all duration-200 hover:shadow-md group flex flex-col justify-between h-[150px] ${isInCart
                                            ? 'border-green-400 bg-green-50 shadow-sm'
                                            : 'border-gray-100 hover:border-blue-300'
                                            }`}
                                    >
                                        {/* In Cart Indicator */}
                                        {isInCart && (
                                            <div className="absolute -top-2 -right-2 bg-green-500 text-white rounded-full p-1 shadow-lg">
                                                <Check size={12} />
                                            </div>
                                        )}

                                        {/* Product Image */}
                                        {showPhotos && (
                                            <div className="h-14 w-full mb-1 bg-gray-50 rounded flex items-center justify-center overflow-hidden flex-shrink-0">
                                                {p.photo ? (
                                                    <img
                                                        src={getProductPhotoUrl(p.photo)} // âš ï¸ CORRECTION ICI
                                                        alt={p.nom}
                                                        className="h-full w-full object-contain"
                                                    />
                                                ) : (
                                                    <Package className="text-gray-300" size={24} />
                                                )}
                                            </div>
                                        )}

                                        {/* Product Info */}
                                        <div className="text-center flex-1 flex flex-col justify-center overflow-hidden">
                                            <p className="font-bold text-[11px] leading-tight mb-0.5 text-gray-800 group-hover:text-blue-600 transition-colors line-clamp-2">
                                                {p.nom}
                                            </p>
                                            <p className="text-[10px] text-gray-500 line-clamp-1">{p.reference}</p>
                                        </div>

                                        {/* Price */}
                                        <div className="text-center mt-auto">
                                            <div className={`font-bold text-sm ${isInCart ? 'text-green-600' : 'text-blue-600'}`}>
                                                {usePrix2 ? p.prix_vente_2 || p.prix_vente : p.prix_vente}
                                            </div>
                                        </div>

                                        {/* Hover Action */}
                                        <div className="absolute inset-0 bg-blue-600 bg-opacity-0 group-hover:bg-opacity-10 rounded-xl transition-all duration-200 flex items-center justify-center">
                                            <div className="bg-blue-600 text-white px-3 py-1 rounded-full opacity-0 group-hover:opacity-100 transform scale-75 group-hover:scale-100 transition-all duration-200 text-sm font-medium">
                                                {isInCart ? t('modify') : t('add')}
                                            </div>
                                        </div>
                                    </div>
                                );
                            } else {
                                return (
                                    <div
                                        key={p.id}
                                        onClick={() => handleProductSelection(p)}
                                        className={`flex items-center p-3 border-2 rounded-lg cursor-pointer transition-all duration-200 hover:shadow-md ${isInCart
                                            ? 'border-green-400 bg-green-50'
                                            : 'border-gray-200 hover:border-blue-300'
                                            }`}
                                    >
                                        {/* Status Indicator */}
                                        <div className={`w-3 h-3 rounded-full mr-3 ${isInCart ? 'bg-green-500' : 'bg-gray-300'}`} />

                                        {/* Product Image */}
                                        {showPhotos && (
                                            <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center mr-3 overflow-hidden">
                                                {p.photo ? (
                                                    <img
                                                        src={getProductPhotoUrl(p.photo)} // âš ï¸ CORRECTION ICI
                                                        alt={p.nom}
                                                        className="w-full h-full object-contain"
                                                    />
                                                ) : (
                                                    <Package className="text-gray-400" size={20} />
                                                )}
                                            </div>
                                        )}

                                        {/* Product Info */}
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="font-bold text-sm text-gray-800">{p.nom}</p>
                                                    <p className="text-xs text-gray-500">{p.reference}</p>
                                                    <p className="text-xs text-blue-600">{p.category_name}</p>
                                                </div>
                                                <div className="text-right">
                                                    <div className={`font-bold ${isInCart ? 'text-green-600' : 'text-blue-600'}`}>
                                                        {usePrix2 ? p.prix_vente_2 || p.prix_vente : p.prix_vente} {t('currency')}
                                                    </div>
                                                    {isInCart && (
                                                        <div className="text-xs text-green-600 font-medium mt-1">
                                                            {t('in_cart')}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Action Icon */}
                                        <div className="ml-3">
                                            {isInCart ? (
                                                <Edit className="text-green-600" size={16} />
                                            ) : (
                                                <Plus className="text-blue-600" size={16} />
                                            )}
                                        </div>
                                    </div>
                                );
                            }
                        })}
                    </div>
                </div>
            </div>

            {/* Right section - Cart */}
            <div className="w-1/3 bg-white shadow-xl h-full flex flex-col overflow-hidden">
                {/* Multi-Cart Tabs */}
                <div className="flex bg-gray-200 border-b overflow-x-auto no-scrollbar scroll-smooth shadow-inner">
                    {carts.map((cart) => (
                        <div
                            key={cart.id}
                            onClick={() => switchCart(cart.id)}
                            className={`flex items-center gap-2 px-4 py-3 cursor-pointer transition-all border-r border-gray-300 relative group min-w-[80px] justify-center ${activeCartId === cart.id
                                ? 'bg-white border-t-2 border-t-blue-600 font-bold text-blue-600 shadow-[0_2px_0_0_#fff]'
                                : 'bg-gray-100 hover:bg-gray-50 text-gray-500'
                                }`}
                        >
                            <ShoppingCart size={14} className={activeCartId === cart.id ? 'text-blue-600' : 'text-gray-400'} />
                            <span className="text-xs whitespace-nowrap">{cart.name}</span>
                            {carts.length > 1 && (
                                <button
                                    onClick={(e) => removeCart(e, cart.id)}
                                    className="ml-1 p-0.5 rounded-full hover:bg-gray-200 text-gray-400 hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                                >
                                    <X size={10} />
                                </button>
                            )}
                        </div>
                    ))}
                    <button
                        onClick={addCart}
                        className="px-4 py-3 hover:bg-gray-100 text-gray-400 hover:text-blue-600 transition-colors border-r border-gray-300 flex items-center justify-center bg-gray-50"
                        title={t('add_cart') || 'Nouveau Panier'}
                    >
                        <Plus size={18} />
                    </button>
                </div>

                {/* Client Selection Section */}
                <div className="p-2 bg-gray-50 border-b">
                    <div className="flex gap-2 mb-3">
                        {/* Client Selection */}
                        <div className="flex-1">
                            <label className="block text-[11px] font-medium text-gray-700 mb-1 flex items-center gap-1">
                                <User size={12} />
                                {t('client')}:
                            </label>
                            <div className="flex gap-1">
                                <button
                                    onClick={showClientSelectionModal}
                                    className={`flex-1 px-2 py-1.5 rounded-lg border transition-all text-sm ${client
                                        ? 'bg-green-50 border-green-400 text-green-700 hover:bg-green-100'
                                        : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                                        }`}
                                >
                                    {client ? (
                                        <div className="text-left leading-tight">
                                            <div className="font-bold truncate max-w-[100px]">{client.nom}</div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-1 justify-center">
                                            <Plus size={12} />
                                            <span className="text-[11px]">{t('select_client') || 'Client'}</span>
                                        </div>
                                    )}
                                </button>
                                {client && (
                                    <button
                                        onClick={() => setClient(null)}
                                        className="p-1 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
                                    >
                                        <X size={12} />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Vendeur Selection */}
                        {vendeurs.length > 0 && (
                            <div className="flex-1">
                                <label className="block text-[11px] font-medium text-gray-700 mb-1 flex items-center gap-1">
                                    <User size={12} />
                                    {t('vendeur') || 'Vendeur'}:
                                </label>
                                <select
                                    value={selectedVendeur || ''}
                                    onChange={(e) => setSelectedVendeur(Number(e.target.value))}
                                    className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent h-[34px]"
                                >
                                    {vendeurs.map(v => (
                                        <option key={`vendeur-${v.id}-${v.username}`} value={v.id}>{v.username}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    {/* Sale Settings */}
                    <div className="grid grid-cols-2 gap-2 mb-2">
                        <div className="flex items-center gap-2">
                            <Calendar size={16} className="text-gray-600" />
                            <input
                                type="date"
                                value={dateVente}
                                onChange={(e) => setDateVente(e.target.value)}
                                className="flex-1 border border-gray-200 rounded-lg px-2 py-1 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-200"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <CreditCard size={16} className="text-gray-600" />
                            <select
                                value={paymentType}
                                onChange={(e) => {
                                    setPaymentType(e.target.value);
                                    if (e.target.value === 'cash' && client) {
                                        setVersement(total);
                                    } else if (e.target.value === 'credit') {
                                        setVersement(0);
                                    }
                                }}
                                className="flex-1 border border-gray-200 rounded-lg px-2 py-1 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-200"
                            >
                                <option value="cash">{t('cash')}</option>
                                <option value="credit">{t('credit')}</option>
                            </select>
                        </div>
                    </div>

                    {/* Description Section */}
                    <div className="mb-2">
                        <label className="block text-[11px] font-medium text-gray-700 mb-1 flex items-center gap-2">
                            <Edit size={12} />
                            Description (Mandatoire):
                        </label>
                        <textarea
                            value={venteDescription}
                            onChange={(e) => setVenteDescription(e.target.value)}
                            placeholder="Entrez une description pour cette vente..."
                            className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs focus:border-blue-500 focus:ring-1 focus:ring-blue-200 h-14 resize-none"
                            required
                        />
                    </div>

                    {/* Versement Section for Credit */}
                    {paymentType === 'credit' && client && (
                        <div className="mb-2">
                            <label className="block text-[11px] font-medium text-gray-700 mb-1 flex items-center gap-2">
                                <CreditCard size={14} />
                                {t('payment')} (0 = {t('full_credit') || 'credit'})
                            </label>

                            <div className="flex gap-1">
                                <input
                                    type="number"
                                    value={versement}
                                    onChange={(e) => {
                                        const value = Number(e.target.value);
                                        if (value >= 0 && value <= total) {
                                            setVersement(value);
                                        } else if (value > total) {
                                            setVersement(total);
                                        }
                                    }}
                                    className="flex-1 border border-gray-200 rounded px-2 py-0.5 text-xs focus:border-blue-500"
                                    placeholder={t('enter_payment_amount')}
                                    min="0"
                                    max={total}
                                    step="0.01"
                                />
                                <button
                                    onClick={() => setVersement(total)}
                                    className="px-2 py-0.5 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors text-[10px]"
                                >
                                    {t('total')}
                                </button>
                                <button
                                    onClick={() => setVersement(0)}
                                    className="px-2 py-0.5 bg-purple-500 text-white rounded hover:bg-purple-600 transition-colors text-[10px]"
                                    title={t('full_credit_sale')}
                                >
                                    0
                                </button>
                            </div>

                            <div className="mt-0.5 text-[10px] text-gray-600">
                                {t('remaining_balance')}: {(total - versement).toFixed(2)}
                            </div>
                        </div>
                    )}
                </div>


                {/* Cart Items */}
                <div className="flex-1 overflow-hidden">
                    <div className="h-full overflow-y-auto hide-scrollbar">
                        {panier.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-gray-500">
                                <ShoppingCart size={48} className="mb-4 text-gray-300" />
                                <p className="text-lg font-medium mb-2">{t('empty_cart')}</p>
                                <p className="text-sm text-center px-4">
                                    {t('cart_instructions')}
                                </p>
                            </div>
                        ) : (
                            <table className="w-full text-[11px]">
                                <thead className="bg-gray-100 sticky top-0 z-10">
                                    <tr>
                                        <th className="p-2 text-left font-medium text-gray-700">{t('product')}</th>
                                        <th className="p-2 text-center font-medium text-gray-700">{t('qty')}</th>
                                        <th className="p-2 text-right font-medium text-gray-700 whitespace-nowrap">P.U</th>
                                        <th className="p-2 text-right font-medium text-gray-700 whitespace-nowrap">{t('total')}</th>
                                        <th className="p-2 w-8"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {panier.map((item, idx) => (
                                        <tr key={`${item.id}-${idx}`} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                                            <td className="p-2">
                                                <div
                                                    className={`cursor-pointer ${(item.hasSizes || (item.tailles && item.tailles.length > 0)) &&
                                                        !(item.tailles && item.tailles.length === 1 && item.tailles[0].taille.toLowerCase() === 'default')
                                                        ? 'hover:text-blue-600' : ''
                                                        }`}
                                                    onClick={() => handlePanierItemClick(item)}
                                                >
                                                    <div className="flex items-start gap-1">
                                                        <div className="flex-1">
                                                            <p className="font-medium text-gray-800 text-[10px] leading-tight line-clamp-1">{item.nom}</p>
                                                        </div>
                                                        {(item.hasSizes || (item.tailles && item.tailles.length > 0)) &&
                                                            !(item.tailles && item.tailles.length === 1 && item.tailles[0].taille.toLowerCase() === 'default') && (
                                                                <Edit size={10} className="text-orange-500 flex-shrink-0" />
                                                            )}
                                                    </div>

                                                    {/* Size display (hide default) */}
                                                    {item.tailles && item.tailles.length > 0 &&
                                                        !(item.tailles.length === 1 && item.tailles[0].taille.toLowerCase() === 'default') && (
                                                            <div className="flex flex-wrap gap-0.5 mt-0.5">
                                                                {item.tailles.map((t, i) => (
                                                                    <span key={i} className="text-[9px] bg-blue-50 text-blue-700 px-1 rounded">
                                                                        {t.taille}Ã—{t.quantite}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                </div>
                                            </td>
                                            <td className="p-2">
                                                <div className="flex items-center justify-center gap-0.5">
                                                    <button
                                                        onClick={() => updateQuantite(item.id, item.prix, -1)}
                                                        className="w-5 h-5 flex items-center justify-center bg-gray-200 hover:bg-gray-300 text-gray-600 rounded transition-colors"
                                                    >
                                                        <Minus size={10} />
                                                    </button>
                                                    <input
                                                        id={`qty-input-${item.id}-${item.prix}`}
                                                        type="number"
                                                        value={item.quantite === 0 ? "" : item.quantite}
                                                        onFocus={(e) => e.target.select()}
                                                        onChange={(e) => {
                                                            const val = e.target.value;
                                                            if (val === "" || val === "0") {
                                                                // Reset quantite AND tailles together to keep them in sync
                                                                setPanier((prev) =>
                                                                    prev.map((p) => {
                                                                        if (p.id === item.id && p.prix === item.prix) {
                                                                            return {
                                                                                ...p,
                                                                                quantite: 0,
                                                                                tailles: (p.tailles || []).map(t => ({ ...t, quantite: 0 }))
                                                                            };
                                                                        }
                                                                        return p;
                                                                    })
                                                                );
                                                                return;
                                                            }

                                                            const newQty = parseInt(val) || 0;
                                                            setPanier((prev) =>
                                                                prev.map((p) => {
                                                                    if (p.id === item.id && p.prix === item.prix) {
                                                                        if (p.tailles && p.tailles.length > 0) {
                                                                            // Single default-size: set directly — avoids ratio accumulation bug
                                                                            if (p.tailles.length === 1) {
                                                                                return {
                                                                                    ...p,
                                                                                    quantite: newQty,
                                                                                    tailles: [{ ...p.tailles[0], quantite: newQty }]
                                                                                };
                                                                            }
                                                                            // Multi-size: proportional ratio (only when current qty > 0)
                                                                            const ratio = newQty / (p.quantite || newQty || 1);
                                                                            const newTailles = p.tailles.map(t => ({
                                                                                ...t,
                                                                                quantite: Math.max(1, Math.round(t.quantite * ratio))
                                                                            }));
                                                                            return {
                                                                                ...p,
                                                                                quantite: newTailles.reduce((sum, t) => sum + t.quantite, 0),
                                                                                tailles: newTailles
                                                                            };
                                                                        }
                                                                        return { ...p, quantite: newQty };
                                                                    }
                                                                    return p;
                                                                })
                                                            );
                                                        }}
                                                        onBlur={(e) => {
                                                            const val = parseInt(e.target.value) || 0;
                                                            if (!e.target.value || val <= 0) {
                                                                // Reset to 1 if left empty or zero
                                                                setPanier(prev => prev.map(p =>
                                                                    (p.id === item.id && p.prix === item.prix) ? { ...p, quantite: 1 } : p
                                                                ));
                                                            } else {
                                                                // Proactive stock check for products without sizes (for multi-sizes, they use the modal)
                                                                const productInfo = produits.find(p => p.id === item.id);
                                                                if (productInfo && val > productInfo.stock_total && (!item.tailles || item.tailles.length <= 1)) {
                                                                    Swal.fire({
                                                                        title: 'âš ï¸ ' + t('insufficient_stock'),
                                                                        text: `${t('only_rest')} ${productInfo.stock_total} ${t('pieces_available') || 'piÃ¨ces disponibles'} `,
                                                                        icon: 'warning',
                                                                        confirmButtonText: t('ok')
                                                                    });

                                                                    setPanier(prev => prev.map(p =>
                                                                        (p.id === item.id && p.prix === item.prix) ? { ...p, quantite: productInfo.stock_total || 1 } : p
                                                                    ));
                                                                }
                                                            }
                                                        }}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                if (barcodeRef.current) {
                                                                    barcodeRef.current.focus();
                                                                    barcodeRef.current.select();
                                                                }
                                                            }
                                                        }}
                                                        onFocus={(e) => e.target.select()}
                                                        className="w-10 border border-gray-200 rounded px-1 py-0.5 text-center focus:border-blue-500 text-[11px] font-medium"
                                                        min="1"
                                                    />
                                                    <button
                                                        onClick={() => updateQuantite(item.id, item.prix, 1)}
                                                        className="w-5 h-5 flex items-center justify-center bg-gray-200 hover:bg-gray-300 text-gray-600 rounded transition-colors"
                                                    >
                                                        <Plus size={10} />
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="p-2 text-right">
                                                <input
                                                    type="number"
                                                    value={item.prix}
                                                    onChange={(e) => updateItemPrice(item.id, item.prix, Number(e.target.value))}
                                                    className="w-20 border border-gray-200 rounded px-1 py-0.5 text-right focus:border-blue-500 text-[11px] tabular-nums"
                                                    min="0"
                                                    step="0.01"
                                                />
                                            </td>
                                            <td className="p-2 text-right whitespace-nowrap">
                                                <span className="font-bold text-gray-800 tabular-nums">
                                                    {(item.prix * item.quantite).toFixed(2)}
                                                </span>
                                            </td>
                                            <td className="p-2">
                                                <button
                                                    onClick={() => removeFromPanier(item.id, item.prix)}
                                                    className="w-6 h-6 flex items-center justify-center text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* Total and Actions */}
                <div className="border-t bg-gray-50 p-2">
                    {/* Summary */}
                    <div className="space-y-1 mb-2">
                        <div className="flex justify-between text-xs text-gray-600 whitespace-nowrap gap-4">
                            <span>{t('subtotal')}:</span>
                            <span className="font-semibold tabular-nums">{panier.reduce((acc, item) => acc + item.prix * item.quantite, 0).toFixed(2)}</span>
                        </div>
                        {paymentType === 'credit' && client && versement > 0 && (
                            <>
                                <div className="flex justify-between text-[11px] text-blue-600">
                                    <span>{t('payment')}:</span>
                                    <span>{versement.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-[11px] text-red-600 font-bold">
                                    <span>{t('remaining_balance')}:</span>
                                    <span>{(total - versement).toFixed(2)}</span>
                                </div>
                            </>
                        )}
                        <div className="flex justify-between text-base font-bold text-gray-800 pt-1 border-t whitespace-nowrap gap-4">
                            <span>{t('total')}:</span>
                            <span className="text-blue-600 tabular-nums">{total.toFixed(2)}</span>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                        <button
                            onClick={() => printTicket()}
                            disabled={panier.length === 0}
                            className="px-2 py-1.5 bg-purple-600 text-white rounded flex items-center justify-center gap-1 disabled:bg-gray-400 hover:bg-purple-700 transition-colors text-xs font-medium"
                        >
                            <Printer size={12} />
                            F2
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={isSubmitting || panier.length === 0 || (paymentType === 'credit' && versement < 0)}
                            className={`px-2 py-1.5 bg-gradient-to-r ${isSubmitting ? 'from-gray-400 to-gray-500' : 'from-green-600 to-green-700'} text-white rounded flex items-center justify-center gap-1 disabled:bg-gray-400 hover:from-green-700 hover:to-green-800 transition-all text-xs font-medium shadow-md disabled:shadow-none`}
                        >
                            {isSubmitting ? (
                                <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                <Check size={12} />
                            )}
                            {isSubmitting ? t('saving') || 'En cours...' : 'F1'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Modals */}
            {showQuantityModal && <QuantityModal />}
        </div>
    );
};

export default VentePage;

