import React, { useState, useEffect } from 'react';
import { X, Truck } from 'lucide-react';
import API_BASE from "../utils/api";


const PrintBonLivraison = ({ venteId, onClose }) => {
    const [loading, setLoading] = useState(true);
    const [vente, setVente] = useState(null);
    const [items, setItems] = useState([]);
    const [error, setError] = useState(null);
    const [storeInfo, setStoreInfo] = useState(null);
    const [client, setClient] = useState(null);

    useEffect(() => {
        if (venteId) {
            fetchVenteDetails();
            fetchStoreInfo();
        }
    }, [venteId]);

    const fetchVenteDetails = async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await fetch(`${API_BASE}/api/ventes/${venteId}`);

            if (!response.ok) throw new Error(`Erreur: ${response.status}`);

            const data = await response.json();

            if (data.vente) {
                setVente(data.vente);
                setItems(data.items || []);
                if (data.vente.client_id) fetchClientInfo(data.vente.client_id);
            } else {
                setError('Format invalide');
            }
        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    const fetchClientInfo = async (clientId) => {
        try {
            const response = await fetch(`${API_BASE}/api/clients/${clientId}`);
            if (response.ok) {
                const data = await response.json();
                setClient({
                    nom: data.nom || `Client #${clientId}`,
                    telephone: data.telephone || ''
                });
            }
        } catch (error) {
            console.warn('Client non chargé:', error);
        }
    };

    const fetchStoreInfo = async () => {
        try {
            const response = await fetch(API_BASE + '/api/store-info');
            if (response.ok) {
                const data = await response.json();
                setStoreInfo(data);
            }
        } catch (error) {
            console.warn('Magasin non chargé:', error);
        }
    };

    const formatPrice = (price) => {
        return new Intl.NumberFormat('fr-DZ', {
            minimumFractionDigits: 0
        }).format(price || 0) + ' DA';
    };

    const formatDate = (date) => {
        if (!date) return '';
        try {
            return new Date(date).toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return '';
        }
    };

    // FONCTION POUR OUVRIR ET IMPRIMER DANS UNE NOUVELLE FENÊTRE
    const handlePrintInNewWindow = (format = 'a4') => {
        const totalPrix = items.reduce((sum, item) => sum + (parseFloat(item.prix_total) || 0), 0);

        // DESIGN ADAPTABLE A4 OU TICKET
        const printContent = `
            <!DOCTYPE html>
            <html lang="fr">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Bon de Livraison #${vente.id}</title>
                <style>
                    @page {
                        size: ${format === 'ticket' ? '80mm auto' : 'A4'};
                        margin: ${format === 'ticket' ? '0' : '10mm 15mm'};
                    }
                    
                    body {
                        margin: 0;
                        padding: ${format === 'ticket' ? '2mm' : '0'};
                        font-family: 'Arial', sans-serif;
                        color: #000;
                        background: white;
                        font-size: ${format === 'ticket' ? '10px' : '12px'};
                        width: ${format === 'ticket' ? '80mm' : '100%'};
                        max-width: ${format === 'ticket' ? '80mm' : '100%'};
                    }
                    
                    .document {
                        width: ${format === 'ticket' ? '100%' : '210mm'};
                        min-height: ${format === 'ticket' ? 'auto' : '297mm'};
                        padding: ${format === 'ticket' ? '4mm' : '10mm 15mm'};
                        margin: ${format === 'ticket' ? '0 auto' : '0'};
                        box-sizing: border-box;
                    }
                    
                    /* Header comme dans le PDF */
                    .header {
                        text-align: center;
                        margin-bottom: ${format === 'ticket' ? '10px' : '20px'};
                        padding-bottom: ${format === 'ticket' ? '8px' : '15px'};
                        border-bottom: ${format === 'ticket' ? '1px dashed #000' : '2px solid #000'};
                    }
                    
                    .title {
                        font-size: ${format === 'ticket' ? '16px' : '24px'};
                        font-weight: bold;
                        margin-bottom: ${format === 'ticket' ? '5px' : '10px'};
                        text-transform: uppercase;
                    }
                    
                    .store-info {
                        font-size: ${format === 'ticket' ? '9px' : '12px'};
                        line-height: 1.4;
                    }
                    
                    .store-name {
                        font-weight: bold;
                        font-size: ${format === 'ticket' ? '12px' : '14px'};
                        margin-bottom: 5px;
                    }
                    
                    /* Document info */
                    .doc-info {
                        text-align: ${format === 'ticket' ? 'left' : 'right'};
                        margin-bottom: ${format === 'ticket' ? '10px' : '25px'};
                        font-size: ${format === 'ticket' ? '10px' : '11px'};
                    }
                    
                    /* Client info simple */
                    .client-section {
                        margin-bottom: ${format === 'ticket' ? '15px' : '20px'};
                        padding: ${format === 'ticket' ? '8px' : '10px'};
                        background: ${format === 'ticket' ? 'transparent' : '#f5f5f5'};
                        border: ${format === 'ticket' ? '1px dashed #ccc' : 'none'};
                        border-radius: ${format === 'ticket' ? '0' : '4px'};
                        font-size: ${format === 'ticket' ? '10px' : '11px'};
                    }
                    
                    .client-title {
                        font-weight: bold;
                        margin-bottom: 8px;
                        font-size: ${format === 'ticket' ? '11px' : '12px'};
                    }
                    
                    .client-details {
                        display: flex;
                        flex-direction: ${format === 'ticket' ? 'column' : 'row'};
                        justify-content: space-between;
                        gap: ${format === 'ticket' ? '4px' : '0'};
                    }
                    
                    /* Table SIMPLE et PETIT comme dans le PDF */
                    .items-table {
                        width: 100%;
                        border-collapse: collapse;
                        margin: ${format === 'ticket' ? '15px 0' : '25px 0'};
                        font-size: ${format === 'ticket' ? '9px' : '10px'};
                    }
                    
                    .items-table th {
                        background: ${format === 'ticket' ? 'transparent' : '#e0e0e0'};
                        border-top: ${format === 'ticket' ? '1px dashed #000' : '1px solid #000'};
                        border-bottom: ${format === 'ticket' ? '1px dashed #000' : '1px solid #000'};
                        border-left: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        border-right: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        padding: ${format === 'ticket' ? '4px 2px' : '6px 8px'};
                        text-align: left;
                        font-weight: bold;
                    }
                    
                    .items-table td {
                        border-bottom: ${format === 'ticket' ? '1px dotted #ccc' : '1px solid #000'};
                        border-top: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        border-left: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        border-right: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        padding: ${format === 'ticket' ? '4px 2px' : '6px 8px'};
                        text-align: left;
                        font-weight: bold;
                    }
                    
                    .items-table td:nth-child(1) {
                        text-align: center;
                        width: ${format === 'ticket' ? '20px' : '40px'};
                    }
                    
                    .items-table td:nth-child(3),
                    .items-table td:nth-child(4) {
                        text-align: right;
                        font-weight: bold;
                    }
                    
                    /* TOTAL comme dans le PDF */
                    .total-row {
                        background: ${format === 'ticket' ? 'transparent' : '#000'} !important;
                        color: ${format === 'ticket' ? '#000' : 'white'} !important;
                    }
                    
                    .total-row td {
                        background: ${format === 'ticket' ? 'transparent' : '#000'} !important;
                        color: ${format === 'ticket' ? '#000' : 'white'} !important;
                        font-weight: bold !important;
                        padding: 8px !important;
                        border-top: ${format === 'ticket' ? '2px dashed #000' : 'none'} !important;
                        border-bottom: ${format === 'ticket' ? '2px dashed #000' : 'none'} !important;
                    }
                    
                    /* Signatures alignées */
                    .signatures {
                        display: ${format === 'ticket' ? 'block' : 'flex'};
                        justify-content: space-between;
                        margin-top: ${format === 'ticket' ? '30px' : '80px'};
                        padding-top: 20px;
                        border-top: 1px solid #ccc;
                        text-align: center;
                    }
                    
                    .signature-box {
                        text-align: center;
                        width: ${format === 'ticket' ? '100%' : '45%'};
                        margin-bottom: ${format === 'ticket' ? '30px' : '0'};
                    }
                    
                    .signature-line {
                        width: 100%;
                        height: 1px;
                        border-top: 2px solid #000;
                        margin: ${format === 'ticket' ? '20px 0 5px 0' : '40px 0 10px 0'};
                    }
                    
                    .signature-label {
                        font-weight: bold;
                        font-size: ${format === 'ticket' ? '10px' : '11px'};
                        margin-top: 5px;
                    }
                    
                    /* Footer */
                    .footer {
                        text-align: center;
                        margin-top: ${format === 'ticket' ? '20px' : '40px'};
                        font-size: 9px;
                        color: #666;
                        border-top: 1px solid #ccc;
                        padding-top: 15px;
                    }
                    
                    /* Hide everything when printing */
                    @media print {
                        body * {
                            visibility: hidden;
                        }
                        .document, .document * {
                            visibility: visible;
                        }
                        .document {
                            position: absolute;
                            left: 0;
                            top: 0;
                        }
                    }
                </style>
            </head>
            <body onload="window.print(); setTimeout(() => window.close(), 500);">
                <div class="document">
                    <!-- En-tête -->
                    <div class="header">
                        <div class="title">BON DE LIVRAISON</div>
                        <div class="store-info">
                            <div class="store-name">${storeInfo?.nom || ''}</div>
                            <div>${storeInfo?.adresse || ''}</div>
                            <div>${storeInfo?.numero || ''}</div>
                        </div>
                    </div>
                    
                    <!-- Infos document -->
                    <div class="doc-info">
                        <div><strong>Généré le:</strong> ${formatDate(new Date())}</div>
                        <div><strong>B.L N°:</strong> ${vente.id}</div>
                        <div><strong>Date:</strong> ${formatDate(vente.date_vente)}</div>
                        ${(storeInfo?.show_vendeur === 1 || storeInfo?.show_vendeur === true) ? `
                        <div style="margin-top: 5px;"><strong>Vendeur:</strong> <span style="font-weight: normal;">${vente.vendeur || 'Inconnu'}
                        ${(storeInfo?.show_vendeur_phone === 1 || storeInfo?.show_vendeur_phone === true) && vente.vendeur_telephone ? ` | Tel: ${vente.vendeur_telephone}` : ''}
                        </span></div>
                        ` : ''}
                    </div>
                    
                    <!-- Infos client -->
                    <div class="client-section">
                        <div class="client-title">CLIENT</div>
                        <div class="client-details">
                            <div><strong>Nom:</strong> ${client ? client.nom : (vente.client_id ? `Client #${vente.client_id}` : 'Client Passager')}</div>
                            <div><strong>Tel:</strong> ${client ? client.telephone : 'Non spécifié'}</div>
                        </div>
                    </div>
                    
                    <!-- Tableau des articles - SIMPLE ET PETIT -->
                    <table class="items-table">
                        <thead>
                            <tr>
                                ${format === 'ticket' ? `
                                <th>Qté</th>
                                <th>Desc.</th>
                                <th>Total</th>
                                ` : `
                                <th>Qté</th>
                                <th>Description</th>
                                <th>Prix U.</th>
                                <th>Total</th>
                                `}
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map(item => {
                if (format === 'ticket') {
                    return `
                                <tr>
                                    <td>${item.quantite || 1}</td>
                                    <td>${item.produit_nom || 'Produit'}</td>
                                    <td>${formatPrice(item.prix_total)}</td>
                                </tr>
                                `;
                } else {
                    return `
                                <tr>
                                    <td>${item.quantite || 1}</td>
                                    <td>${item.produit_nom || 'Produit'}</td>
                                    <td>${formatPrice(item.prix_unitaire)}</td>
                                    <td>${formatPrice(item.prix_total)}</td>
                                </tr>
                                `;
                }
            }).join('')}
                        </tbody>
                        <tfoot>
                            <tr class="total-row">
                                <td colspan="${format === 'ticket' ? '2' : '3'}" style="text-align: right; font-weight: bold;">TOTAL</td>
                                <td style="font-weight: bold;">${formatPrice(totalPrix)}</td>
                            </tr>
                        </tfoot>
                    </table>
                    
                    ${format === 'ticket' ? '' : `
                    <div class="signatures">
                        <div class="signature-box">
                            <div class="signature-line"></div>
                            <div class="signature-label">Signature Magasin</div>
                        </div>
                        <div class="signature-box">
                            <div class="signature-line"></div>
                            <div class="signature-label">Signature Client (Bon pour accord)</div>
                        </div>
                    </div>
                    `}
                    
                    <!-- Pied de page -->
                    <div class="footer">
                        <div>B.L N° ${vente.id} - ${formatDate(new Date())}</div>
                        <div>${storeInfo?.ticket_footer || 'Document généré automatiquement'}</div>
                    </div>
                </div>
            </body>
            </html>
        `;

        // Ouvrir une nouvelle fenêtre
        const printWindow = window.open('', '_blank', 'width=800,height=600');

        if (!printWindow) {
            alert("Veuillez autoriser les popups pour imprimer le document.");
            return;
        }

        // Écrire le contenu
        printWindow.document.write(printContent);
        printWindow.document.close();

        // Focus sur la nouvelle fenêtre
        printWindow.focus();

        // Fermer la modal actuelle
        onClose();
    };

    if (loading) {
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white p-6 rounded-lg shadow-xl">
                    <div className="flex flex-col items-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
                        <p className="text-gray-700">Chargement du bon de livraison...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (error || !vente) {
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white p-6 rounded-lg shadow-xl">
                    <div className="text-center">
                        <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <X className="w-6 h-6 text-red-600" />
                        </div>
                        <p className="text-red-600 font-medium mb-3">{error || 'Erreur de chargement'}</p>
                        <button
                            onClick={onClose}
                            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-800 font-medium transition-colors"
                        >
                            Fermer
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const totalPrix = items.reduce((sum, item) => sum + (parseFloat(item.prix_total) || 0), 0);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
                {/* En-tête */}
                <div className="bg-gradient-to-r from-gray-800 to-gray-900 px-6 py-4 text-white">
                    <div className="flex justify-between items-start">
                        <div className="flex items-center">
                            <Truck className="w-5 h-5 mr-2 mt-1" />
                            <div>
                                <h2 className="text-lg font-bold leading-tight">Bon de Livraison</h2>
                                <p className="text-gray-300 text-xs shadow-sm inline-block px-2 py-0.5 rounded-full bg-black/30 mt-1">
                                    N° {vente.id} • Vendeur: {
                                        (!vente.vendeur || vente.vendeur === 'Inconnu')
                                            ? (localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')).username : 'Admin')
                                            : vente.vendeur
                                    }
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-white hover:text-gray-300 transition-colors bg-white/10 p-1.5 rounded-full"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Contenu */}
                <div className="p-6">
                    <div className="space-y-4">
                        {/* Info rapide */}
                        <div className="bg-gray-50 rounded-lg p-4">
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div>
                                    <p className="text-gray-500 text-xs">Client</p>
                                    <p className="font-medium">{client ? client.nom : (vente.client_id ? `Client #${vente.client_id}` : 'Client Passager')}</p>
                                </div>
                                <div>
                                    <p className="text-gray-500 text-xs">Date</p>
                                    <p className="font-medium">{formatDate(vente.date_vente)}</p>
                                </div>
                                <div>
                                    <p className="text-gray-500 text-xs">Vendeur</p>
                                    <p className="font-medium text-blue-600">{
                                        (!vente.vendeur || vente.vendeur === 'Inconnu')
                                            ? (localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')).username : 'Admin')
                                            : vente.vendeur
                                    }</p>
                                </div>
                                <div>
                                    <p className="text-gray-500 text-xs">Total</p>
                                    <p className="font-medium text-green-600">{formatPrice(totalPrix)}</p>
                                </div>
                            </div>
                        </div>

                        {/* Liste des articles */}
                        <div>
                            <h3 className="font-medium text-gray-700 mb-2">Articles à livrer:</h3>
                            <div className="max-h-40 overflow-y-auto border rounded-lg">
                                <table className="w-full text-xs">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="py-2 px-3 text-left text-xs">Produit</th>
                                            <th className="py-2 px-3 text-center text-xs">Qté</th>
                                            <th className="py-2 px-3 text-right text-xs">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {items.map((item) => (
                                            <tr key={item.id} className="hover:bg-gray-50">
                                                <td className="py-2 px-3">{item.produit_nom || 'Produit'}</td>
                                                <td className="py-2 px-3 text-center">{item.quantite || 1}</td>
                                                <td className="py-2 px-3 text-right font-medium">
                                                    {formatPrice(item.prix_total)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Note d'impression */}
                        <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                            <p className="text-blue-800 text-xs font-medium mb-1">
                                📄 Impression
                            </p>
                            <p className="text-blue-700 text-xs">
                                Choisissez votre format d'impression ci-dessous.
                            </p>
                        </div>

                        {/* Boutons */}
                        <div className="flex flex-col gap-3 pt-2">
                            <div className="flex gap-3">
                                <button
                                    onClick={() => handlePrintInNewWindow('a4')}
                                    className="flex-1 px-3 py-3 bg-gradient-to-r from-gray-700 to-gray-900 text-white rounded-lg hover:from-gray-800 hover:to-black font-medium text-sm transition-all flex items-center justify-center gap-1"
                                >
                                    <Truck className="w-4 h-4" />
                                    Format A4
                                </button>
                                <button
                                    onClick={() => handlePrintInNewWindow('ticket')}
                                    className="flex-1 px-3 py-3 bg-gradient-to-r from-teal-600 to-emerald-700 text-white rounded-lg hover:from-teal-700 hover:to-emerald-800 font-medium text-sm transition-all flex items-center justify-center gap-1"
                                >
                                    <Truck className="w-4 h-4" />
                                    Format Ticket
                                </button>
                            </div>
                            <button
                                onClick={onClose}
                                className="w-full px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium text-sm transition-colors"
                            >
                                Annuler
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PrintBonLivraison;