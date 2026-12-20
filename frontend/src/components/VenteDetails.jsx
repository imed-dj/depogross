import React, { useState, useEffect } from 'react';
import { X, User, ShoppingBag, Edit, Package } from 'lucide-react';
import Swal from 'sweetalert2';
import API_BASE from "../utils/api";
import { useTranslation } from 'react-i18next';

const VenteDetails = ({ venteId, onClose, onUpdate }) => {
    const { t } = useTranslation();
    const [vente, setVente] = useState(null);
    const [loading, setLoading] = useState(true);
    const [produits, setProduits] = useState([]);
    const [client, setClient] = useState({ nom: 'Client' });

    useEffect(() => {
        if (venteId) {
            fetchVenteDetails();
            fetchProduits();
        }
    }, [venteId]);

    const fetchVenteDetails = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${API_BASE}/api/ventes/${venteId}`);
            if (!response.ok) throw new Error('Failed to fetch');
            const data = await response.json();
            setVente(data);
            if (data.vente?.client_id) fetchClientDetails(data.vente.client_id);
        } catch (error) {
            Swal.fire('Erreur', 'Impossible de charger les détails', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchProduits = async () => {
        // Optimization: Product names are already in the items or can be retrieved from local cache if needed.
        // We avoid calling the global products API to keep the modal load super fast.
        return;
    };

    const fetchClientDetails = async (clientId) => {
        try {
            const response = await fetch(`${API_BASE}/api/clients/${clientId}`);
            if (response.ok) {
                const data = await response.json();
                setClient(data);
            }
        } catch { }
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('fr-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(amount || 0);
    };



    if (!venteId) return null;

    const remainingBalance = (vente?.vente?.prix_total || 0) - (vente?.vente?.versement || 0);

    return (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">

                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-white">
                    <div className="flex items-center gap-3">
                        <ShoppingBag className="text-indigo-600" size={24} />
                        <h2 className="text-xl font-bold text-gray-800">VENTE #{vente?.vente?.id || venteId}</h2>
                        {vente?.vente?.etat_paiement && (
                            <span className={`px-2 py-0.5 text-xs font-bold rounded uppercase ${vente.vente.etat_paiement === 'payé' ? 'bg-green-50 text-green-700' : 'bg-orange-50 text-orange-700'
                                }`}>
                                {vente.vente.etat_paiement}
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-2">

                        <button onClick={onClose} className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-50 rounded-lg transition-all">
                            <X size={24} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {loading ? (
                        <div className="text-center py-10">Chargement...</div>
                    ) : vente ? (
                        <>
                            {/* Info Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gray-50 p-4 rounded-lg">
                                <div className="space-y-2">
                                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t('client')}</h3>
                                    <p className="font-bold text-gray-800">{client.nom}</p>
                                    <p className="text-sm text-gray-500">{client.telephone || '—'}</p>
                                    <p className="text-sm text-gray-500">{client.adresse || '—'}</p>
                                </div>
                                <div className="space-y-2 md:text-right">
                                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Résumé</h3>
                                    <p className="text-sm text-gray-600">Date: <span className="font-semibold">{new Date(vente.vente.date_vente).toLocaleDateString('fr-FR')}</span></p>
                                    <p className="text-sm text-gray-600">Total: <span className="font-bold text-gray-900">{formatCurrency(vente.vente.prix_total)}</span></p>
                                    <p className="text-sm text-gray-600">Versé: <span className="font-bold text-green-600">{formatCurrency(vente.vente.versement)}</span></p>
                                    <p className="text-sm text-gray-600 text-red-600 font-bold">Reste: {formatCurrency(remainingBalance)}</p>
                                </div>
                            </div>

                            {/* Description Section */}
                            {vente.vente.description && (
                                <div className="bg-indigo-50/50 border border-indigo-100 p-4 rounded-lg">
                                    <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                                        <Edit size={12} /> Description
                                    </h3>
                                    <p className="text-sm text-gray-700 italic">"{vente.vente.description}"</p>
                                </div>
                            )}

                            {/* Items Table */}
                            <div className="border border-gray-200 rounded-lg overflow-hidden">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="py-3 px-4 text-xs font-bold text-gray-500 uppercase">{t('product')}</th>
                                            <th className="py-3 px-4 text-xs font-bold text-gray-500 uppercase text-center">Qté</th>
                                            <th className="py-3 px-4 text-xs font-bold text-gray-500 uppercase text-right">P. Unitaire</th>
                                            <th className="py-3 px-4 text-xs font-bold text-gray-500 uppercase text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {vente.items.map((item) => {
                                            const produit = produits.find(p => p.id === item.produit_id) || { nom: item.produit_nom || 'N/A' };
                                            return (
                                                <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                                                    <td className="py-3 px-4">
                                                        <span className="text-sm font-semibold text-gray-800">{produit.nom}</span>
                                                    </td>
                                                    <td className="py-3 px-4 text-center">
                                                        <span className="text-sm text-gray-600">{item.quantite} {item.taille ? `(${item.taille})` : ''}</span>
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <span className="text-sm text-gray-500">{formatCurrency(item.prix_unitaire)}</span>
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <span className="text-sm font-bold text-indigo-600">{formatCurrency(item.prix_unitaire * item.quantite)}</span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-20 text-gray-400 tracking-widest font-bold uppercase">Erreur de chargement</div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3 bg-gray-50">
                    <button onClick={onClose} className="px-5 py-2 text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-all">
                        {t('close')}
                    </button>
                    {onUpdate && vente && (
                        <button onClick={() => onUpdate(vente.vente.id)} className="px-5 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700 transition-all flex items-center gap-2">
                            <Edit size={16} /> {t('modify')}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default VenteDetails;