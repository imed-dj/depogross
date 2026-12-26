import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  UserPlus,
  CheckCircle2,
  X,
  Phone,
  Star,
  PackageCheck,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api/client';

const formatDA = (val) => `${Number(val || 0).toLocaleString('fr-FR')} DA`;

export default function VendrePage({ user }) {
  const { t } = useTranslation();
  const [products, setProducts] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // all | fav | available
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Checkout state
  const [selectedClient, setSelectedClient] = useState(null);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClientNom, setNewClientNom] = useState('');
  const [newClientTel, setNewClientTel] = useState('');

  const [paymentType, setPaymentType] = useState('cash'); // cash | credit
  const [versement, setVersement] = useState('');
  const [note, setNote] = useState('');
  const [saleStatus, setSaleStatus] = useState('valide'); // valide | en_attente
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [prodRes, clientRes] = await Promise.all([
        api.get('/api/produits'),
        api.get('/api/clients').catch(() => ({ data: [] })),
      ]);
      const prodList = Array.isArray(prodRes.data)
        ? prodRes.data
        : prodRes.data?.produits || prodRes.data?.results || [];
      setProducts(prodList);
      setClients(Array.isArray(clientRes.data) ? clientRes.data : []);
    } catch (err) {
      console.error('Error loading POS data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === 'fav' && !p.favorite) return false;
      if (filter === 'available' && Number(p.total_quantite || 0) <= 0) return false;
      if (!q) return true;
      return (
        (p.nom || '').toLowerCase().includes(q) ||
        (p.code_barre || '').toLowerCase().includes(q) ||
        (p.reference || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, filter]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        (c.nom || '').toLowerCase().includes(q) ||
        (c.telephone || '').toLowerCase().includes(q)
    );
  }, [clients, clientSearch]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantite * item.prix_unitaire, 0),
    [cart]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantite, 0),
    [cart]
  );

  const addToCart = (product) => {
    const available = Number(product.total_quantite || 0);
    if (available <= 0) {
      setFeedback({ type: 'error', message: `${product.nom}: ${t('Rupture')}` });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.produit_id === product.id);
      if (existing) {
        if (existing.quantite + 1 > available) {
          setFeedback({
            type: 'error',
            message: `Stock max atteint (${available}) pour ${product.nom}`,
          });
          return prev;
        }
        return prev.map((i) =>
          i.produit_id === product.id ? { ...i, quantite: i.quantite + 1 } : i
        );
      }
      return [
        ...prev,
        {
          produit_id: product.id,
          nom: product.nom,
          quantite: 1,
          maxStock: available,
          prix_vente: Number(product.prix_vente || 0),
          prix_vente_2: Number(product.prix_vente_2 || 0),
          prix_unitaire: Number(product.prix_vente || 0),
          tier: 1,
        },
      ];
    });
  };

  const updateCartQty = (produitId, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.produit_id !== produitId) return item;
          const next = item.quantite + delta;
          if (next <= 0) return null;
          if (next > item.maxStock) {
            setFeedback({
              type: 'error',
              message: `Stock max (${item.maxStock}) pour ${item.nom}`,
            });
            return item;
          }
          return { ...item, quantite: next };
        })
        .filter(Boolean)
    );
  };

  const setItemTier = (produitId, tier) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.produit_id !== produitId) return item;
        const price = tier === 2 && item.prix_vente_2 > 0 ? item.prix_vente_2 : item.prix_vente;
        return { ...item, tier, prix_unitaire: price };
      })
    );
  };

  const setItemPrice = (produitId, val) => {
    const num = Math.max(0, Number(val) || 0);
    setCart((prev) =>
      prev.map((item) =>
        item.produit_id === produitId ? { ...item, prix_unitaire: num, tier: 0 } : item
      )
    );
  };

  const handleCreateClient = async (e) => {
    e.preventDefault();
    if (!newClientNom.trim() || !newClientTel.trim()) return;
    try {
      const { data } = await api.post('/api/clients', {
        nom: newClientNom.trim(),
        telephone: newClientTel.trim(),
        credit: 0,
      });
      setClients((prev) => [data, ...prev]);
      setSelectedClient(data);
      setNewClientNom('');
      setNewClientTel('');
      setShowNewClient(false);
      setShowClientPicker(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Erreur création client',
      });
    }
  };

  const handleSubmitSale = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setFeedback(null);

    const paid =
      paymentType === 'cash' ? cartTotal : Math.min(cartTotal, Math.max(0, Number(versement) || 0));
    const reste = paymentType === 'cash' ? 0 : Math.max(0, cartTotal - paid);

    try {
      await api.post('/api/ventes', {
        date_vente: new Date().toISOString(),
        client_id: selectedClient?.id || null,
        user_id: user?.id || null,
        prix_total: cartTotal,
        type: paymentType,
        versement: paid,
        reste,
        status: saleStatus,
        description: note.trim() ? `[Téléphone] ${note.trim()}` : '[Vente Téléphone]',
        items: cart.map((i) => ({
          produit_id: i.produit_id,
          quantite: i.quantite,
          prix_unitaire: i.prix_unitaire,
        })),
      });

      setCart([]);
      setSelectedClient(null);
      setVersement('');
      setNote('');
      setCartOpen(false);
      setFeedback({ type: 'success', message: t('Vente enregistrée !') });
      fetchData();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || err.message || 'Erreur lors de la vente',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Title */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {t('Vendre par téléphone')}
          </h2>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">
            {t('Nouvelle Vente')} • POS Mobile
          </p>
        </div>
        <button
          onClick={() => setCartOpen(true)}
          className="relative px-4 py-2.5 rounded-2xl bg-sky-500 text-white font-black text-xs flex items-center gap-2 shadow-lg shadow-sky-500/25 active:scale-95 transition-all"
        >
          <ShoppingCart size={16} />
          <span>{t('Panier')}</span>
          {cartCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-white text-sky-600 text-[10px] font-black">
              {cartCount}
            </span>
          )}
        </button>
      </div>

      {/* Feedback Banner */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`p-4 rounded-2xl flex items-center justify-between text-xs font-bold ${
              feedback.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/20'
                : 'bg-rose-500/15 text-rose-500 border border-rose-500/20'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{feedback.message}</span>
            </div>
            <button onClick={() => setFeedback(null)}>
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Rechercher un produit...')}
            className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 outline-none focus:border-sky-500 text-sm font-semibold text-slate-900 dark:text-white shadow-sm"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: 'all', label: t('Tous'), icon: null },
            { id: 'fav', label: t('Favoris'), icon: Star },
            { id: 'available', label: t('Disponible'), icon: PackageCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 transition-all ${
                  filter === tab.id
                    ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
                    : 'bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {Icon && <Icon size={14} />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-slate-400 gap-3">
          <Loader2 size={28} className="animate-spin text-sky-500" />
          <span className="text-xs font-bold">{t('Chargement')}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredProducts.slice(0, 60).map((prod) => {
            const qty = Number(prod.total_quantite || 0);
            const inCart = cart.find((i) => i.produit_id === prod.id);
            return (
              <motion.div
                key={prod.id}
                whileTap={{ scale: 0.98 }}
                onClick={() => addToCart(prod)}
                className={`card-mobile p-4 cursor-pointer transition-all flex items-center justify-between gap-3 ${
                  inCart ? 'ring-2 ring-sky-500 bg-sky-500/5' : 'hover:border-sky-500/50'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-sm text-slate-900 dark:text-white truncate">
                      {prod.nom}
                    </h3>
                    {prod.favorite ? (
                      <Star size={12} className="text-amber-400 fill-amber-400 shrink-0" />
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm font-black text-sky-500">
                      {formatDA(prod.prix_vente)}
                    </span>
                    {Number(prod.prix_vente_2) > 0 && (
                      <span className="text-[11px] font-bold text-slate-400">
                        • {t('Prix 2')}: {formatDA(prod.prix_vente_2)}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                        qty <= 0
                          ? 'bg-rose-500/15 text-rose-500'
                          : qty <= 10
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-emerald-500/15 text-emerald-500'
                      }`}
                    >
                      {qty <= 0 ? t('Rupture') : `${qty} ${t('Disponible')}`}
                    </span>
                    {prod.code_barre && (
                      <span className="text-[10px] font-mono text-slate-400 truncate">
                        {prod.code_barre}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {inCart ? (
                    <span className="w-9 h-9 rounded-xl bg-sky-500 text-white font-black text-sm flex items-center justify-center shadow-md shadow-sky-500/25">
                      {inCart.quantite}
                    </span>
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                      <Plus size={18} />
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Floating Cart Bar */}
      <AnimatePresence>
        {cartCount > 0 && !cartOpen && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-28 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-lg z-40"
          >
            <button
              onClick={() => setCartOpen(true)}
              className="w-full py-4 px-5 rounded-2xl bg-sky-500 text-white shadow-2xl shadow-sky-500/30 flex items-center justify-between font-black active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-sm">
                  {cartCount}
                </span>
                <span className="text-sm">{t('Panier')}</span>
              </div>
              <span className="text-base">{formatDA(cartTotal)}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cart & Checkout Modal */}
      <AnimatePresence>
        {cartOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 260 }}
              className="w-full max-w-lg max-h-[92vh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    {t('Panier')} ({cartCount})
                  </h3>
                  <p className="text-xs font-bold text-sky-500">{formatDA(cartTotal)}</p>
                </div>
                <button
                  onClick={() => setCartOpen(false)}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 overflow-y-auto space-y-5 flex-1">
                {cart.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <ShoppingCart size={36} className="mx-auto mb-3 opacity-30" />
                    <p className="text-sm font-bold">{t('Panier vide')}</p>
                    <p className="text-xs mt-1">{t('Ajouter des produits')}</p>
                  </div>
                ) : (
                  <>
                    {/* Client Selector */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                          {t('Clients')}
                        </span>
                        <button
                          onClick={() => setShowNewClient(!showNewClient)}
                          className="text-xs font-black text-sky-500 flex items-center gap-1"
                        >
                          <UserPlus size={14} />
                          <span>{t('Nouveau client')}</span>
                        </button>
                      </div>

                      {showNewClient && (
                        <form
                          onSubmit={handleCreateClient}
                          className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-2 border border-slate-200 dark:border-slate-700"
                        >
                          <input
                            type="text"
                            required
                            value={newClientNom}
                            onChange={(e) => setNewClientNom(e.target.value)}
                            placeholder={t('Nom')}
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 text-xs font-semibold outline-none border border-slate-200 dark:border-slate-700"
                          />
                          <input
                            type="tel"
                            required
                            value={newClientTel}
                            onChange={(e) => setNewClientTel(e.target.value)}
                            placeholder={t('Téléphone')}
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 text-xs font-semibold outline-none border border-slate-200 dark:border-slate-700"
                          />
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              className="flex-1 py-2 rounded-xl bg-sky-500 text-white text-xs font-black"
                            >
                              {t('Ajouter')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowNewClient(false)}
                              className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-bold"
                            >
                              {t('Annuler')}
                            </button>
                          </div>
                        </form>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowClientPicker(!showClientPicker)}
                        className="w-full p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-sm font-bold text-slate-800 dark:text-white"
                      >
                        <span>{selectedClient ? selectedClient.nom : t('Client de passage')}</span>
                        <span className="text-xs text-sky-500">
                          {selectedClient?.telephone || 'Changer'}
                        </span>
                      </button>

                      {showClientPicker && (
                        <div className="p-2 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2 max-h-48 overflow-y-auto">
                          <input
                            type="text"
                            value={clientSearch}
                            onChange={(e) => setClientSearch(e.target.value)}
                            placeholder={t('Rechercher un client...')}
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 text-xs font-semibold outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedClient(null);
                              setShowClientPicker(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-sky-500/10 text-sky-500"
                          >
                            {t('Client de passage')}
                          </button>
                          {filteredClients.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSelectedClient(c);
                                setShowClientPicker(false);
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold hover:bg-slate-200/60 dark:hover:bg-slate-700 flex items-center justify-between"
                            >
                              <span>{c.nom}</span>
                              <span className="text-slate-400">{c.telephone}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Cart Items */}
                    <div className="space-y-2.5">
                      {cart.map((item) => (
                        <div
                          key={item.produit_id}
                          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-black text-slate-900 dark:text-white leading-tight">
                              {item.nom}
                            </p>
                            <button
                              onClick={() =>
                                setCart((prev) =>
                                  prev.filter((i) => i.produit_id !== item.produit_id)
                                )
                              }
                              className="text-rose-500 p-1"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => setItemTier(item.produit_id, 1)}
                                className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                                  item.tier === 1
                                    ? 'bg-sky-500 text-white'
                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                                }`}
                              >
                                {t('Prix 1')}
                              </button>
                              {item.prix_vente_2 > 0 && (
                                <button
                                  onClick={() => setItemTier(item.produit_id, 2)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                                    item.tier === 2
                                      ? 'bg-sky-500 text-white'
                                      : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                                  }`}
                                >
                                  {t('Prix 2')}
                                </button>
                              )}
                              <input
                                type="number"
                                value={item.prix_unitaire}
                                onChange={(e) => setItemPrice(item.produit_id, e.target.value)}
                                className="w-20 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-right"
                              />
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => updateCartQty(item.produit_id, -1)}
                                className="w-8 h-8 rounded-xl bg-white dark:bg-slate-700 flex items-center justify-center shadow-sm"
                              >
                                <Minus size={14} />
                              </button>
                              <span className="w-6 text-center text-sm font-black">
                                {item.quantite}
                              </span>
                              <button
                                onClick={() => updateCartQty(item.produit_id, 1)}
                                className="w-8 h-8 rounded-xl bg-sky-500 text-white flex items-center justify-center shadow-sm"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Payment & Status */}
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentType('cash')}
                          className={`py-3 rounded-2xl text-xs font-black transition-all ${
                            paymentType === 'cash'
                              ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {t('Espèces')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaymentType('credit')}
                          className={`py-3 rounded-2xl text-xs font-black transition-all ${
                            paymentType === 'credit'
                              ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {t('Crédit')}
                        </button>
                      </div>

                      {paymentType === 'credit' && (
                        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span>{t('Versement')} (DA)</span>
                            <span className="text-amber-500">
                              {t('Reste')}:{' '}
                              {formatDA(Math.max(0, cartTotal - (Number(versement) || 0)))}
                            </span>
                          </div>
                          <input
                            type="number"
                            min="0"
                            max={cartTotal}
                            value={versement}
                            onChange={(e) => setVersement(e.target.value)}
                            placeholder="0"
                            className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-500/30 text-sm font-black outline-none"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSaleStatus('valide')}
                          className={`py-2.5 rounded-xl text-xs font-black ${
                            saleStatus === 'valide'
                              ? 'bg-sky-500/15 text-sky-500 border border-sky-500/30'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                          }`}
                        >
                          {t('Validée')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSaleStatus('en_attente')}
                          className={`py-2.5 rounded-xl text-xs font-black ${
                            saleStatus === 'en_attente'
                              ? 'bg-sky-500/15 text-sky-500 border border-sky-500/30'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                          }`}
                        >
                          {t('En attente')}
                        </button>
                      </div>

                      <div className="relative">
                        <Phone
                          size={15}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          type="text"
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder={t('Note')}
                          className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Modal Footer */}
              {cart.length > 0 && (
                <div className="p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-black uppercase text-slate-400">
                      {t('Total')}
                    </span>
                    <span className="text-xl font-black text-slate-900 dark:text-white">
                      {formatDA(cartTotal)}
                    </span>
                  </div>
                  <button
                    onClick={handleSubmitSale}
                    disabled={submitting}
                    className="w-full py-4 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-black text-sm shadow-xl shadow-sky-500/25 flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {submitting && <Loader2 size={18} className="animate-spin" />}
                    <span>{t('Valider la vente')}</span>
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
