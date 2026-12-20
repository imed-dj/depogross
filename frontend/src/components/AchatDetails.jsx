import React, { useState, useEffect } from 'react';
import { FiEdit, FiChevronDown, FiChevronRight, FiX, FiCalendar, FiTruck, FiBox, FiPrinter } from 'react-icons/fi';
import { useTranslation } from "react-i18next";
import API_BASE from "../utils/api";


const AchatDetails = ({
    achat,
    fournisseurs,
    produits,
    onUpdate,
    onClose,
    formatCurrency,
    getStatusBadge
}) => {
    const { t } = useTranslation();
    const [expandedItem, setExpandedItem] = useState(null);
    const [storeInfo, setStoreInfo] = useState(null);

    useEffect(() => {
        fetchStoreInfo();
    }, []);

    const fetchStoreInfo = async () => {
        try {
            const response = await fetch(API_BASE + '/api/store-info');
            if (response.ok) {
                const data = await response.json();
                setStoreInfo(data);
            }
        } catch (error) {
            console.error('Error fetching store info:', error);
        }
    };

    if (!achat) return null;

    const fournisseur = fournisseurs.find(f => f.id === achat.achat.fournisseur_id) || { nom: 'N/A' };
    const remainingBalance = achat.achat.prix_total - achat.achat.montant_paye;

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
                <head>
                    <title>Facture Achat #${achat.achat.id}</title>
                    <style>
                        body { font-family: sans-serif; margin: 40px; font-size: 11px; }
                        .header { display: flex; justify-content: space-between; border-bottom: 2px solid #eee; padding-bottom: 20px; margin-bottom: 30px; }
                        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 30px; }
                        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                        th { background: #f9fafb; border-bottom: 2px solid #eee; padding: 10px; text-align: left; }
                        td { padding: 10px; border-bottom: 1px solid #eee; }
                        .total { text-align: right; margin-top: 30px; font-size: 14px; font-weight: bold; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div>
                            <h1 style="margin:0">${storeInfo?.nom || 'CASUAL DZ'}</h1>
                            <p>${storeInfo?.adresse || ''}</p>
                            <p>${storeInfo?.numero || ''}</p>
                        </div>
                        <div style="text-align:right">
                            <h2 style="margin:0; color:#2563eb">ACHAT #${achat.achat.id}</h2>
                            <p>Date: ${new Date(achat.achat.date_achat).toLocaleDateString('fr-FR')}</p>
                        </div>
                    </div>
                    <div class="info-grid">
                        <div>
                            <p style="text-transform:uppercase; color:#666; margin-bottom:5px">Fournisseur</p>
                            <p><strong>${fournisseur.nom}</strong></p>
                            <p>${fournisseur.adresse || ''}</p>
                            <p>${fournisseur.telephone || ''}</p>
                        </div>
                        <div style="text-align:right">
                            <p style="text-transform:uppercase; color:#666; margin-bottom:5px">Résumé Paiement</p>
                            <p>Total: ${formatCurrency(achat.achat.prix_total)}</p>
                            <p>Payé: ${formatCurrency(achat.achat.montant_paye)}</p>
                            <p>Solde: ${formatCurrency(remainingBalance)}</p>
                        </div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>Produit</th>
                                <th>Qté</th>
                                <th>Prix Unitaire</th>
                                <th style="text-align:right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${achat.items.map(item => {
            const produit = produits.find(p => p.id === item.produit_id) || { nom: 'N/A' };
            return `
                                    <tr>
                                        <td>${produit.nom}</td>
                                        <td>${item.quantite_totale}</td>
                                        <td>${formatCurrency(item.prix_total / item.quantite_totale)}</td>
                                        <td style="text-align:right">${formatCurrency(item.prix_total)}</td>
                                    </tr>
                                `;
        }).join('')}
                        </tbody>
                    </table>
                    <div class="total">TOTAL GÉNÉRAL: ${formatCurrency(achat.achat.prix_total)}</div>
                </body>
            </html>
        `);
        printWindow.document.close();
        setTimeout(() => { printWindow.print(); printWindow.close(); }, 250);
    };

    return (
        <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col">

                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-white">
                    <div className="flex items-center gap-3">
                        <FiBox className="text-indigo-600" size={24} />
                        <h2 className="text-xl font-bold text-gray-800">ACHAT #{achat.achat.id}</h2>
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-xs font-bold rounded uppercase">
                            {achat.achat.etat_paiement}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={handlePrint} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-gray-50 rounded-lg transition-all" title={t('print')}>
                            <FiPrinter size={20} />
                        </button>
                        <button onClick={onClose} className="p-2 text-gray-400 hover:text-red-500 hover:bg-gray-50 rounded-lg transition-all">
                            <FiX size={24} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">

                    {/* Info Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gray-50 p-4 rounded-lg">
                        <div className="space-y-2">
                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t('supplier')}</h3>
                            <p className="font-bold text-gray-800">{fournisseur.nom}</p>
                            <p className="text-sm text-gray-500">{fournisseur.telephone || '—'}</p>
                            <p className="text-sm text-gray-500">{fournisseur.adresse || '—'}</p>
                        </div>
                        <div className="space-y-2 md:text-right">
                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Résumé</h3>
                            <p className="text-sm text-gray-600">Date: <span className="font-semibold">{new Date(achat.achat.date_achat).toLocaleDateString('fr-FR')}</span></p>
                            <p className="text-sm text-gray-600">Total: <span className="font-bold text-gray-900">{formatCurrency(achat.achat.prix_total)}</span></p>
                            <p className="text-sm text-gray-600">Payé: <span className="font-bold text-green-600">{formatCurrency(achat.achat.montant_paye)}</span></p>
                            <p className="text-sm text-gray-600 text-red-600 font-bold">Reste: {formatCurrency(remainingBalance)}</p>
                        </div>
                    </div>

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
                                {achat.items.map((item) => {
                                    const produit = produits.find(p => p.id === item.produit_id) || { nom: 'N/A' };
                                    return (
                                        <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="py-3 px-4">
                                                <span className="text-sm font-semibold text-gray-800">{produit.nom}</span>
                                            </td>
                                            <td className="py-3 px-4 text-center">
                                                <span className="text-sm text-gray-600">{item.quantite_totale}</span>
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <span className="text-sm text-gray-500">{formatCurrency(item.prix_total / item.quantite_totale)}</span>
                                            </td>
                                            <td className="py-3 px-4 text-right">
                                                <span className="text-sm font-bold text-indigo-600">{formatCurrency(item.prix_total)}</span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3 bg-gray-50">
                    <button onClick={onClose} className="px-5 py-2 text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-all">
                        {t('close')}
                    </button>
                    <button onClick={() => onUpdate(achat.achat.id)} className="px-5 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700 transition-all flex items-center gap-2">
                        <FiEdit size={16} /> {t('modify')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AchatDetails;