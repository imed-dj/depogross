export const printCreditStatement = (entity, history, startDate, endDate, storeInfo, type = 'client') => {
    const isClient = type === 'client';
    const title = isClient ? 'Relevé de Compte Client' : 'Relevé de Compte Fournisseur';

    // Calculate summary
    const initialBalance = history.length > 0 ? history[history.length - 1].balance_after - history[history.length - 1].amount : 0;
    const finalBalance = history.length > 0 ? history[0].balance_after : initialBalance;

    const totalTransactions = history.reduce((acc, curr) => {
        if (curr.amount > 0) acc.positive += curr.amount;
        else acc.negative += Math.abs(curr.amount);
        return acc;
    }, { positive: 0, negative: 0 });

    const totalInvoiced = isClient ? totalTransactions.negative : totalTransactions.positive;
    const totalPaid = isClient ? totalTransactions.positive : totalTransactions.negative;

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        return new Date(dateStr).toLocaleDateString('fr-FR');
    };

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: 2 }).format(amount) + ' DA';
    };

    const htmlContent = `
        <!DOCTYPE html>
        <html lang="fr">
        <head>
            <meta charset="UTF-8">
            <title>${title} - ${entity.nom}</title>
            <style>
                @page { size: A4; margin: 15mm; }
                body { 
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                    line-height: 1.4; 
                    color: #1e293b; 
                    margin: 0; 
                    padding: 0; 
                    font-size: 11px; 
                }
                .container { width: 100%; }
                
                .header { 
                    display: flex; 
                    justify-content: space-between; 
                    align-items: flex-start;
                    margin-bottom: 25px; 
                    border-bottom: 1px solid #e2e8f0; 
                    padding-bottom: 15px; 
                }
                .store-info h1 { 
                    margin: 0; 
                    color: #0f172a; 
                    font-size: 18px; 
                    font-weight: 800;
                    letter-spacing: -0.5px;
                }
                .store-details { font-size: 10px; color: #64748b; margin-top: 4px; }
                
                .statement-title { text-align: right; }
                .statement-title h2 { 
                    margin: 0; 
                    color: #2563eb; 
                    font-size: 16px; 
                    font-weight: 700;
                    text-transform: uppercase; 
                    letter-spacing: 1px;
                }
                .period { font-size: 10px; color: #64748b; margin-top: 3px; font-weight: 500; }
                
                .info-grid { 
                    width: 100%;
                    margin-bottom: 20px; 
                }
                .info-box { 
                    background: #f8fafc; 
                    padding: 12px; 
                    border-radius: 6px; 
                    border: 1px solid #e2e8f0; 
                }
                .info-box h3 { 
                    margin: 0 0 8px 0; 
                    font-size: 10px; 
                    text-transform: uppercase; 
                    color: #475569; 
                    border-bottom: 1px solid #cbd5e1; 
                    padding-bottom: 4px; 
                    font-weight: 700;
                    letter-spacing: 0.5px;
                }
                .info-box p { margin: 3px 0; }
                .info-box strong { color: #0f172a; }

                table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
                th { 
                    background: #f1f5f9; 
                    color: #475569; 
                    text-transform: uppercase; 
                    font-size: 9px; 
                    padding: 10px 8px; 
                    text-align: left; 
                    border-bottom: 1px solid #cbd5e1; 
                    font-weight: 700;
                }
                td { padding: 8px; border-bottom: 1px solid #f1f5f9; font-size: 10px; }
                .amount { text-align: right; font-family: 'JetBrains Mono', 'Courier New', monospace; font-variant-numeric: tabular-nums; }
                
                .type-badge { 
                    padding: 1px 4px; 
                    border-radius: 3px; 
                    font-size: 8px; 
                    font-weight: 700; 
                    text-transform: uppercase; 
                }
                .type-pos { background: #fee2e2; color: #991b1b; }
                .type-neg { background: #dcfce7; color: #166534; }

                .totals-row { font-weight: 700; background: #f8fafc; }
                .final-balance-row { font-size: 12px; background: #eff6ff; border-top: 2px solid #2563eb; }
                
                .sign-area {
                    margin-top: 40px;
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 100px;
                }
                .sign-box {
                    border-top: 1px dashed #cbd5e1;
                    padding-top: 8px;
                    text-align: center;
                    font-size: 9px;
                    color: #64748b;
                }

                .footer { 
                    margin-top: 50px; 
                    text-align: center; 
                    font-size: 9px; 
                    color: #94a3b8; 
                    border-top: 1px solid #f1f5f9; 
                    padding-top: 15px; 
                }
                
                @media print {
                    .no-print { display: none; }
                    body { -webkit-print-color-adjust: exact; }
                }
            </style>
        </head>
        <body onload="window.print();">
            <div class="container">
                <div class="header">
                    <div class="store-info">
                        <h1>${storeInfo?.nom || 'Mon Entreprise'}</h1>
                        <div class="store-details">
                            <p>${storeInfo?.adresse || ''}</p>
                            <p>Tél: ${storeInfo?.numero || ''} | Email: ${storeInfo?.email || ''}</p>
                        </div>
                    </div>
                    <div class="statement-title">
                        <h2>${title}</h2>
                        <div class="period">
                            Période: ${startDate ? formatDate(startDate) : 'Début'} au ${endDate ? formatDate(endDate) : 'Ce jour'}
                        </div>
                        <div class="period" style="margin-top: 2px;">
                            Édité le: ${new Date().toLocaleDateString('fr-FR')}
                        </div>
                    </div>
                </div>

                <div class="info-grid">
                    <div class="info-box">
                        <h3>${isClient ? 'Informations Client' : 'Informations Fournisseur'}</h3>
                        <p><strong>Nom:</strong> ${entity.nom}</p>
                        <p><strong>Téléphone:</strong> ${entity.telephone || 'N/A'}</p>
                    </div>
                   
                </div>

                <table>
                    <thead>
                        <tr>
                            <th width="12%">DATE</th>
                            <th>DESCRIPTION</th>
                            <th class="amount" width="18%">DÉBIT</th>
                            <th class="amount" width="18%">CRÉDIT</th>
                            <th class="amount" width="18%">SOLDE</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${history.map(row => {
        const debit = row.amount > 0 ? row.amount : '';
        const credit = row.amount < 0 ? Math.abs(row.amount) : '';

        // 🧠 Simplify description: "Vente #233 - Total..." -> "Vente #233" | "Versement reçu: ... Reste: ..." -> "Versement"
        let displayDesc = row.description || (row.type === 'vente' ? 'Vente' : (row.type === 'verssment' || row.type === 'versement' ? 'Versement' : 'Opération'));
        
        if (displayDesc.includes(' - ')) displayDesc = displayDesc.split(' - ')[0];
        if (displayDesc.includes(' -')) displayDesc = displayDesc.split(' -')[0];
        if (displayDesc.includes(' | ')) displayDesc = displayDesc.split(' | ')[0];
        if (displayDesc.includes(' (')) displayDesc = displayDesc.split(' (')[0];
        if (displayDesc.includes('Reste:')) displayDesc = displayDesc.split('Reste:')[0].trim();
        if (displayDesc.includes('Versement reçu:')) displayDesc = 'Versement';
        if (displayDesc.endsWith('.')) displayDesc = displayDesc.slice(0, -1);
        if (displayDesc.endsWith(':')) displayDesc = displayDesc.slice(0, -1);

        return `
                                <tr>
                                    <td>${formatDate(row.date)}</td>
                                    <td>${displayDesc.trim()}</td>
                                    <td class="amount">${debit ? formatCurrency(debit).replace(' DA', '') : '-'}</td>
                                    <td class="amount">${credit ? formatCurrency(credit).replace(' DA', '') : '-'}</td>
                                    <td class="amount" style="background: #f8fafc;"><strong>${formatCurrency(row.balance_after).replace(' DA', '')}</strong></td>
                                </tr>
                            `;
    }).join('')}
                    </tbody>
                </table>

                <div class="sign-area">
                    <div class="sign-box">Cachet et Signature</div>
                    <div class="sign-box">Signature Client</div>
                </div>

                <div class="footer">
                    <p>Merci pour votre confiance.</p>
                    <p>${storeInfo?.nom || 'Mon Entreprise'} - ${new Date().getFullYear()}</p>
                </div>
            </div>
        </body>
        </html>
    `;

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    printWindow.document.write(htmlContent);
    printWindow.document.close();
};
