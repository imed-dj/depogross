import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Printer, Download, History } from 'lucide-react';
import ReactToPrint from 'react-to-print';

const PrintHistorique = ({ filters, stats, ventes, onClose }) => {
    const { t } = useTranslation();
    const printRef = useRef();

    const savedUser = localStorage.getItem('user');
    const user = savedUser ? JSON.parse(savedUser) : null;
    const hideBenefit = user && user.role !== 'admin' && !!user.hide_benefit;

    const formatPrice = (price) => {
        return new Intl.NumberFormat('fr-DZ', {
            style: 'currency',
            currency: 'DZD',
            minimumFractionDigits: 0
        }).format(price || 0);
    };

    const formatDate = (date) => {
        if (!date) return 'N/A';
        return new Date(date).toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="flex justify-between items-center bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 text-white">
                    <div className="flex items-center">
                        <History className="w-6 h-6 mr-3" />
                        <h2 className="text-xl font-bold">{t('print_historique') || 'Imprimer Historique'}</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-white hover:text-purple-200 transition-colors p-1 rounded-full hover:bg-purple-700"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Print Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    <div ref={printRef} className="bg-white p-8">
                        {/* En-tête d'impression */}
                        <div className="text-center border-b-2 border-gray-300 pb-6 mb-6">
                            <h1 className="text-3xl font-bold text-gray-900 mb-2">
                                {t('historique_de_vente') || 'Historique des Ventes'}
                            </h1>
                            <div className="text-gray-600">
                                <p className="text-lg">Période: {
                                    filters.date_from && filters.date_to
                                        ? `${formatDate(filters.date_from)} au ${formatDate(filters.date_to)}`
                                        : 'Toutes les dates'
                                }</p>
                                <p className="text-sm">Généré le: {formatDate(new Date())}</p>
                            </div>
                        </div>

                        {/* Statistiques résumées */}
                        <div className="mb-8">
                            <h2 className="text-xl font-bold text-gray-800 mb-4">Résumé des Ventes</h2>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <p className="text-sm text-gray-600">Total des Ventes</p>
                                    <p className="text-2xl font-bold text-emerald-600">{formatPrice(stats?.totalRevenue)}</p>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <p className="text-sm text-gray-600">Nombre de Transactions</p>
                                    <p className="text-2xl font-bold text-blue-600">{stats?.totalSales || 0}</p>
                                </div>
                                {!hideBenefit && (
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <p className="text-sm text-gray-600">Bénéfice Total</p>
                                    <p className="text-2xl font-bold text-green-600">{formatPrice(stats?.totalProfit)}</p>
                                </div>
                                )}
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <p className="text-sm text-gray-600">Ventes en Espèces</p>
                                    <p className="text-2xl font-bold text-orange-600">{formatPrice(stats?.cashSales)}</p>
                                </div>
                            </div>
                        </div>

                        {/* Tableau des ventes */}
                        <div className="mb-8">
                            <h2 className="text-xl font-bold text-gray-800 mb-4">Détail des Ventes</h2>
                            <table className="w-full border-collapse">
                                <thead>
                                <tr className="bg-gray-100">
                                    <th className="border border-gray-300 px-4 py-3 text-left">ID</th>
                                    <th className="border border-gray-300 px-4 py-3 text-left">Date</th>
                                    <th className="border border-gray-300 px-4 py-3 text-left">Type</th>
                                    <th className="border border-gray-300 px-4 py-3 text-left">Montant</th>
                                    {!hideBenefit && <th className="border border-gray-300 px-4 py-3 text-left">Bénéfice</th>}
                                </tr>
                                </thead>
                                <tbody>
                                {ventes?.map((vente, index) => (
                                    <tr key={vente.id} className={index % 2 === 0 ? 'bg-gray-50' : 'bg-white'}>
                                        <td className="border border-gray-300 px-4 py-3">#{vente.id}</td>
                                        <td className="border border-gray-300 px-4 py-3">{formatDate(vente.date_vente)}</td>
                                        <td className="border border-gray-300 px-4 py-3">
                                                <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                                    vente.type === 'cash'
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : 'bg-amber-100 text-amber-800'
                                                }`}>
                                                    {vente.type === 'cash' ? 'Espèces' : 'Crédit'}
                                                </span>
                                        </td>
                                        <td className="border border-gray-300 px-4 py-3 font-bold">
                                            {formatPrice(vente.prix_total)}
                                        </td>
                                        {!hideBenefit && (
                                        <td className={`border border-gray-300 px-4 py-3 font-bold ${
                                            vente.benefice >= 0 ? 'text-green-600' : 'text-red-600'
                                        }`}>
                                            {formatPrice(vente.benefice)}
                                        </td>
                                        )}
                                    </tr>
                                ))}
                                </tbody>
                                <tfoot>
                                <tr className="bg-gray-800 text-white font-bold">
                                    <td className="border border-gray-700 px-4 py-3" colSpan="3">TOTAL</td>
                                    <td className="border border-gray-700 px-4 py-3">{formatPrice(stats?.totalRevenue)}</td>
                                    {!hideBenefit && <td className="border border-gray-700 px-4 py-3">{formatPrice(stats?.totalProfit)}</td>}
                                </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* Pied de page */}
                        <div className="border-t-2 border-gray-300 pt-6 text-center text-gray-600 text-sm">
                            <p>Document généré automatiquement - © {new Date().getFullYear()} Système de Gestion Commerciale</p>
                            <p>Page 1 sur 1</p>
                        </div>
                    </div>
                </div>

                {/* Footer avec boutons d'action */}
                <div className="border-t border-gray-200 px-6 py-4 bg-gray-50">
                    <div className="flex justify-between items-center">
                        <div className="text-sm text-gray-600">
                            {ventes?.length || 0} ventes à imprimer
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={onClose}
                                className="px-5 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                            >
                                {t('cancel') || 'Annuler'}
                            </button>

                            <ReactToPrint
                                trigger={() => (
                                    <button className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg hover:from-indigo-700 hover:to-purple-700 transition-all duration-200 font-medium flex items-center gap-2">
                                        <Printer className="w-4 h-4" />
                                        {t('print') || 'Imprimer'}
                                    </button>
                                )}
                                content={() => printRef.current}
                                documentTitle={`Historique_Ventes_${new Date().toISOString().split('T')[0]}`}
                                pageStyle="@page { size: A4; margin: 1cm; } @media print { body { -webkit-print-color-adjust: exact; } }"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PrintHistorique;