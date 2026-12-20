import React, { useState, useEffect } from 'react';
import { X, FileText } from 'lucide-react';
import API_BASE from "../utils/api";


const PrintFacture = ({ venteId, onClose }) => {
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
                    telephone: data.telephone || '',
                    adresse: data.adresse || ''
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

    // CALCUL DES TOTAUX À PARTIR DES ITEMS
    const calculateTotals = () => {
        // Total HT calculé à partir des items
        const totalHT = items.reduce((sum, item) => {
            const quantite = parseFloat(item.quantite) || 0;
            const prixUnitaire = parseFloat(item.prix_unitaire) || 0;
            return sum + (quantite * prixUnitaire);
        }, 0);

        // Si le total envoyé par l'API est différent du calcul, c'est qu'il y a une remise
        const totalAPITotal = parseFloat(vente?.prix_total) || 0;
        const remise = totalAPITotal > 0 ? totalHT - totalAPITotal : 0;

        // TVA (Get from storeInfo or default 0)
        const showTva = storeInfo?.show_tva === 1 || storeInfo?.show_tva === true;
        const tvaRate = parseFloat(storeInfo?.tva_percentage) || 0;
        const tvaMontant = showTva ? (totalAPITotal * (tvaRate / 100)) : 0;

        // Timbre (Get from storeInfo or default 0)
        const showTimbre = storeInfo?.show_timbre === 1 || storeInfo?.show_timbre === true;
        const timbreMontant = showTimbre ? (parseFloat(storeInfo?.timbre_amount) || 0) : 0;

        // Net à payer = total API + TVA + Timbre
        const netAPayer = totalAPITotal + tvaMontant + timbreMontant;

        return {
            totalHT,
            remise,
            tva: tvaRate,
            tvaMontant,
            timbre: showTimbre ? (parseFloat(storeInfo?.timbre_amount) || 0) : 0,
            timbreMontant,
            netAPayer,
            totalAPITotal,
            showTva,
            showTimbre
        };
    };

    // FONCTION POUR OUVRIR ET IMPRIMER LA FACTURE
    const handlePrintInNewWindow = (format = 'a4') => {
        const totals = calculateTotals();
        const totalHT = totals.totalHT;
        const remise = totals.remise;
        const netAPayer = totals.netAPayer;
        const hasRemise = remise > 0;

        // DESIGN FACTURE PROFESSIONNEL
        const isCompact = storeInfo?.invoice_design === 'compact';
        const showVendeur = storeInfo?.show_vendeur === 1 || storeInfo?.show_vendeur === true;
        const showVendeurPhone = storeInfo?.show_vendeur_phone === 1 || storeInfo?.show_vendeur_phone === true;

        const printContent = `
            <!DOCTYPE html>
            <html lang="fr">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Facture #${vente.id}</title>
                <style>
                    @page {
                        size: ${format === 'ticket' ? '80mm auto' : 'A4'};
                        margin: ${format === 'ticket' ? '0' : (isCompact ? '5mm 10mm' : '10mm 15mm')};
                    }
                    
                    body {
                        margin: 0;
                        padding: ${format === 'ticket' ? '2mm' : '0'};
                        font-family: 'Arial', sans-serif;
                        color: #000;
                        background: white;
                        font-size: ${format === 'ticket' ? '10px' : (isCompact ? '11px' : '12px')};
                        width: ${format === 'ticket' ? '80mm' : '100%'};
                        max-width: ${format === 'ticket' ? '80mm' : '100%'};
                    }
                    
                    .facture {
                        width: ${format === 'ticket' ? '100%' : '210mm'};
                        min-height: ${format === 'ticket' ? 'auto' : (isCompact ? 'auto' : '297mm')};
                        padding: ${format === 'ticket' ? '4mm' : (isCompact ? '5mm 10mm' : '10mm 15mm')};
                        box-sizing: border-box;
                        margin: ${format === 'ticket' ? '0 auto' : '0'};
                    }
                    
                    /* En-tête facture */
                    .header {
                        border-bottom: ${format === 'ticket' ? '1px dashed #000' : '2px solid #000'};
                        padding-bottom: ${format === 'ticket' ? '8px' : '15px'};
                        margin-bottom: ${format === 'ticket' ? '10px' : '20px'};
                        display: flex;
                        flex-direction: ${format === 'ticket' ? 'column' : 'row'};
                        justify-content: ${format === 'ticket' ? 'center' : 'space-between'};
                        align-items: ${format === 'ticket' ? 'center' : 'flex-start'};
                        text-align: ${format === 'ticket' ? 'center' : 'left'};
                    }
                    
                    .logo-section {
                        flex: ${format === 'ticket' ? 'none' : '1'};
                        margin-bottom: ${format === 'ticket' ? '10px' : '0'};
                    }
                    
                    .store-name {
                        font-size: ${format === 'ticket' ? '14px' : '18px'};
                        font-weight: bold;
                        margin-bottom: ${format === 'ticket' ? '3px' : '5px'};
                    }
                    
                    .store-details {
                        font-size: ${format === 'ticket' ? '9px' : '10px'};
                        line-height: 1.4;
                    }
                    
                    .facture-info {
                        text-align: ${format === 'ticket' ? 'center' : 'right'};
                        flex: ${format === 'ticket' ? 'none' : '1'};
                        width: 100%;
                    }
                    
                    .facture-title {
                        font-size: ${format === 'ticket' ? '14px' : '20px'};
                        font-weight: bold;
                        margin-bottom: ${format === 'ticket' ? '5px' : '10px'};
                        text-transform: uppercase;
                    }
                    
                    .facture-number {
                        font-size: ${format === 'ticket' ? '12px' : '14px'};
                        font-weight: bold;
                    }
                    
                    /* Section client */
                    .client-section {
                        margin: ${format === 'ticket' ? '10px 0' : (isCompact ? '10px 0' : '20px 0')};
                        padding: ${format === 'ticket' ? '8px' : '12px'};
                        background: ${format === 'ticket' ? 'transparent' : '#f9f9f9'};
                        border-radius: ${format === 'ticket' ? '0' : '4px'};
                        border: ${format === 'ticket' ? '1px dashed #ddd' : '1px solid #ddd'};
                    }
                    
                    .client-title {
                        font-weight: bold;
                        margin-bottom: ${format === 'ticket' ? '4px' : '8px'};
                        font-size: ${format === 'ticket' ? '11px' : '13px'};
                        color: #333;
                    }
                    
                    .client-details {
                        font-size: ${format === 'ticket' ? '9px' : '11px'};
                    }
                    
                    /* Tableau articles */
                    .articles-table {
                        width: 100%;
                        border-collapse: collapse;
                        margin: ${format === 'ticket' ? '10px 0' : (isCompact ? '10px 0' : '20px 0')};
                        font-size: ${format === 'ticket' ? '9px' : '10px'};
                    }
                    
                    .articles-table th {
                        background: ${format === 'ticket' ? 'transparent' : '#e0e0e0'};
                        border-top: ${format === 'ticket' ? '1px dashed #000' : '1px solid #000'};
                        border-bottom: ${format === 'ticket' ? '1px dashed #000' : '1px solid #000'};
                        border-left: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        border-right: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        padding: ${format === 'ticket' ? '4px 2px' : '6px 8px'};
                        text-align: center;
                        font-weight: bold;
                        font-size: ${format === 'ticket' ? '9px' : '10px'};
                    }
                    
                    .articles-table td {
                        border-bottom: ${format === 'ticket' ? '1px dotted #ccc' : '1px solid #000'};
                        border-left: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        border-right: ${format === 'ticket' ? 'none' : '1px solid #000'};
                        padding: ${format === 'ticket' ? '4px 2px' : '6px 8px'};
                        text-align: center;
                        font-size: ${format === 'ticket' ? '9px' : '10px'};
                    }
                    
                    .articles-table td:nth-child(2) {
                        text-align: left;
                    }
                    
                    .articles-table td:nth-child(3),
                    .articles-table td:nth-child(4),
                    .articles-table td:nth-child(5) {
                        text-align: right;
                    }
                    
                    /* Section totaux */
                    .totals-section {
                        margin-top: ${format === 'ticket' ? '10px' : (isCompact ? '15px' : '30px')};
                        width: ${format === 'ticket' ? '100%' : '50%'};
                        margin-left: auto;
                    }
                    
                    .totals-table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: ${format === 'ticket' ? '10px' : '11px'};
                    }
                    
                    .totals-table td {
                        padding: ${format === 'ticket' ? '4px 0' : '6px 10px'};
                        border-bottom: ${format === 'ticket' ? '1px dotted #e0e0e0' : '1px solid #ddd'};
                    }
                    
                    .totals-table td:first-child {
                        text-align: left;
                        font-weight: normal;
                    }
                    
                    .totals-table td:last-child {
                        text-align: right;
                        font-weight: bold;
                        width: ${format === 'ticket' ? 'auto' : '120px'};
                    }
                    
                    .total-row {
                        border-top: ${format === 'ticket' ? '1px dashed #000' : '2px solid #000'} !important;
                        font-weight: bold !important;
                        font-size: ${format === 'ticket' ? '10px' : '12px'} !important;
                    }
                    
                    /* Pied de page */
                    .footer {
                        margin-top: ${format === 'ticket' ? '20px' : (isCompact ? '30px' : '80px')};
                        padding-top: ${format === 'ticket' ? '10px' : '15px'};
                        border-top: 1px solid #ccc;
                        font-size: 9px;
                        color: #666;
                        text-align: center;
                    }
                    
                    .signature-section {
                        margin-top: ${format === 'ticket' ? '20px' : (isCompact ? '20px' : '40px')};
                        text-align: right;
                        font-size: 10px;
                        display: ${format === 'ticket' ? 'none' : 'block'};
                    }
                    
                    .signature-line {
                        width: 200px;
                        height: 1px;
                        border-top: 1px solid #000;
                        margin: 30px 0 5px auto;
                    }
                    
                    /* Impression */
                    @media print {
                        body * {
                            visibility: hidden;
                        }
                        .facture, .facture * {
                            visibility: visible;
                        }
                        .facture {
                            position: absolute;
                            left: 0;
                            top: 0;
                        }
                    }
                </style>
            </head>
            <body onload="window.print(); setTimeout(() => window.close(), 500);">
                <div class="facture">
                    <!-- En-tête -->
                    <div class="header">
                        <div class="logo-section">
                            <div class="store-name">${storeInfo?.nom || ''}</div>
                            <div class="store-details">
                                ${storeInfo?.adresse || ''}<br>
                                ${storeInfo?.numero || ''} <br>
                                ${storeInfo?.email || ''}
                            </div>
                        </div>
                        
                        <div class="facture-info">
                            <div class="facture-title">FACTURE</div>
                            <div class="facture-number">N° ${vente.id}</div>
                            <div>Date: ${formatDate(vente.date_vente)}</div>
                            ${showVendeur ? `
                            <div style="margin-top: 5px; font-weight: bold; color: #444;">
                                Vendeur: ${vente.vendeur || 'Inconnu'}
                                ${showVendeurPhone && vente.vendeur_telephone ? ` | Tel: ${vente.vendeur_telephone}` : ''}
                            </div>
                            ` : ''}
                        </div>
                    </div>
                    
                    <!-- Client -->
                    <div class="client-section">
                        <div class="client-title">CLIENT</div>
                        <div class="client-details">
                            <strong>Nom:</strong> ${client ? client.nom : (vente.client_id ? `Client #${vente.client_id}` : 'Client Passager')}<br>
                            ${client?.telephone ? `<strong>Téléphone:</strong> ${client.telephone}<br>` : ''}
                            ${client?.adresse ? `<strong>Adresse:</strong> ${client.adresse}<br>` : ''}
                        </div>
                    </div>
                    
                    <!-- Tableau des articles -->
                    <table class="articles-table">
                        <thead>
                            <tr>
                                ${format === 'ticket' ? `
                                <th style="width: 50%">DÉSIGNATION</th>
                                <th style="width: 15%">Qté</th>
                                <th style="width: 35%">Total</th>
                                ` : `
                                <th style="width: 5%">#</th>
                                <th style="width: 45%">DÉSIGNATION</th>
                                <th style="width: 10%">Qté</th>
                                <th style="width: 20%">Prix Unitaire HT</th>
                                <th style="width: 20%">Total HT</th>
                                `}
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map((item, index) => {
                const quantite = parseFloat(item.quantite) || 0;
                const prixUnitaire = parseFloat(item.prix_unitaire) || 0;
                const totalItem = quantite * prixUnitaire;

                if (format === 'ticket') {
                    return `
                    <tr>
                        <td>${item.produit_nom || 'Produit'}</td>
                        <td>${quantite}</td>
                        <td>${formatPrice(totalItem)}</td>
                    </tr>
                `;
                } else {
                    return `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${item.produit_nom || 'Produit'}</td>
                        <td>${quantite}</td>
                        <td>${formatPrice(prixUnitaire)}</td>
                        <td>${formatPrice(totalItem)}</td>
                    </tr>
                `;
                }
            }).join('')}
                        </tbody>
                    </table>
                    
                    <!-- Totaux -->
                    <div class="totals-section">
                        <table class="totals-table">
                            <tr>
                                <td>Total HT</td>
                                <td>${formatPrice(totalHT)}</td>
                            </tr>
                            
                            ${hasRemise ? `
                                <tr>
                                    <td>Remise</td>
                                    <td>- ${formatPrice(remise)}</td>
                                </tr>
                                <tr>
                                    <td>Total après remise</td>
                                    <td>${formatPrice(totalHT - remise)}</td>
                                </tr>
                            ` : ''}
                            
                            ${totals.showTva ? `
                            <tr>
                                <td>TVA (${totals.tva}%)</td>
                                <td>${formatPrice(totals.tvaMontant)}</td>
                            </tr>
                            ` : ''}
                            
                            ${totals.showTimbre ? `
                            <tr>
                                <td>Timbre</td>
                                <td>${formatPrice(totals.timbreMontant)}</td>
                            </tr>
                            ` : ''}
                            
                            <tr class="total-row">
                                <td>NET À PAYER</td>
                                <td>${formatPrice(netAPayer)}</td>
                            </tr>
                        </table>
                    </div>
                    
                    <!-- Pied de page -->
                    <div class="footer">
                        <div>Facture N° ${vente.id} - Date d'émission: ${formatDate(new Date())}</div>
                        <div>${storeInfo?.ticket_footer || 'Merci pour votre confiance'}</div>
                    </div>
                </div>
            </body>
            </html>
        `;

        // Ouvrir une nouvelle fenêtre
        const printWindow = window.open('', '_blank', 'width=800,height=600');

        if (!printWindow) {
            alert("Veuillez autoriser les popups pour imprimer la facture.");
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
                        <p className="text-gray-700">Chargement de la facture...</p>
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

    const totals = calculateTotals();
    const hasRemise = totals.remise > 0;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
                {/* En-tête */}
                <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4 text-white">
                    <div className="flex justify-between items-start">
                        <div className="flex items-center">
                            <FileText className="w-5 h-5 mr-2 mt-1" />
                            <div>
                                <h2 className="text-lg font-bold leading-tight">Facture</h2>
                                <p className="text-blue-100 text-xs shadow-sm inline-block px-2 py-0.5 rounded-full bg-black/20 mt-1">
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
                            className="text-white hover:text-blue-200 transition-colors bg-white/10 p-1.5 rounded-full"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Contenu */}
                <div className="p-6">
                    <div className="space-y-4">
                        {/* Informations client */}
                        <div className="bg-gray-50 rounded-lg p-4">
                            <h3 className="font-medium text-gray-700 mb-2">Client</h3>
                            <div className="text-sm">
                                <p className="font-medium">{client ? client.nom : (vente.client_id ? `Client #${vente.client_id}` : 'Client Passager')}</p>
                                {client?.telephone && (
                                    <p className="text-gray-600 mt-1">📱 {client.telephone}</p>
                                )}
                                {client?.adresse && (
                                    <p className="text-gray-600 mt-1">📍 {client.adresse}</p>
                                )}
                            </div>
                        </div>

                        {/* Récapitulatif des articles */}
                        <div>
                            <h3 className="font-medium text-gray-700 mb-2">Articles ({items.length})</h3>
                            <div className="max-h-40 overflow-y-auto border rounded-lg">
                                <table className="w-full text-xs">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="py-2 px-3 text-left">Produit</th>
                                            <th className="py-2 px-3 text-center">Qté</th>
                                            <th className="py-2 px-3 text-right">Prix U.</th>
                                            <th className="py-2 px-3 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {items.map((item, index) => {
                                            const quantite = parseFloat(item.quantite) || 0;
                                            const prixUnitaire = parseFloat(item.prix_unitaire) || 0;
                                            const totalItem = quantite * prixUnitaire;

                                            return (
                                                <tr key={item.id} className="hover:bg-gray-50">
                                                    <td className="py-2 px-3">{item.produit_nom || 'Produit'}</td>
                                                    <td className="py-2 px-3 text-center">{quantite}</td>
                                                    <td className="py-2 px-3 text-right">{formatPrice(prixUnitaire)}</td>
                                                    <td className="py-2 px-3 text-right font-medium">
                                                        {formatPrice(totalItem)}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Résumé financier */}
                        <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
                            <h4 className="font-medium text-blue-800 mb-2">Résumé financier</h4>
                            <div className="space-y-1 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-700">Total HT:</span>
                                    <span className="font-medium">{formatPrice(totals.totalHT)}</span>
                                </div>
                                {hasRemise && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-700">Remise:</span>
                                        <span className="font-medium text-red-600">- {formatPrice(totals.remise)}</span>
                                    </div>
                                )}
                                {totals.showTva && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-700">TVA ({totals.tva}%):</span>
                                        <span className="font-medium">{formatPrice(totals.tvaMontant)}</span>
                                    </div>
                                )}
                                {totals.showTimbre && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-700">Timbre:</span>
                                        <span className="font-medium">{formatPrice(totals.timbreMontant)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between pt-2 border-t border-blue-200">
                                    <span className="text-blue-800 font-bold">Net à payer:</span>
                                    <span className="text-green-600 font-bold">{formatPrice(totals.netAPayer)}</span>
                                </div>
                            </div>
                        </div>

                        {/* Note d'impression */}
                        <div className="bg-green-50 border border-green-100 rounded-lg p-3">
                            <p className="text-green-800 text-xs font-medium">
                                📄 Choisissez le format d'impression
                            </p>
                            <p className="text-green-700 text-xs mt-1">
                                Le document s'imprimera automatiquement dans le format choisi.
                            </p>
                        </div>

                        {/* Boutons */}
                        <div className="flex flex-col gap-3 pt-2">
                            <div className="flex gap-3">
                                <button
                                    onClick={() => handlePrintInNewWindow('a4')}
                                    className="flex-1 px-3 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 font-medium text-sm transition-all flex items-center justify-center gap-1"
                                >
                                    <FileText className="w-4 h-4" />
                                    Format A4
                                </button>
                                <button
                                    onClick={() => handlePrintInNewWindow('ticket')}
                                    className="flex-1 px-3 py-3 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-lg hover:from-teal-600 hover:to-emerald-700 font-medium text-sm transition-all flex items-center justify-center gap-1"
                                >
                                    <FileText className="w-4 h-4" />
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

export default PrintFacture;