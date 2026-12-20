const db = require('../db');

const StoreInfo = {
    // Récupérer les informations du magasin
    get: async () => {
        const query = 'SELECT * FROM store_info WHERE id = 1';
        const [rows] = await db.query(query);
        return rows[0];
    },

    // Mettre à jour les informations du magasin
    update: async (data) => {
        const nom = data.nom || null;
        const adresse = data.adresse || null;
        const numero = data.numero || null;
        const email = data.email || null;
        const logo = data.logo || null;
        const show_tva = data.show_tva !== undefined ? data.show_tva : 0;
        const show_timbre = data.show_timbre !== undefined ? data.show_timbre : 0;
        const tva_percentage = data.tva_percentage || 19.00;
        const timbre_amount = data.timbre_amount || 0.00;
        const show_vendeur = data.show_vendeur !== undefined ? data.show_vendeur : 1;
        const show_vendeur_phone = data.show_vendeur_phone !== undefined ? data.show_vendeur_phone : 1;
        const ticket_footer = data.ticket_footer || null;
        const invoice_design = data.invoice_design || 'standard';

        const query = `
            INSERT INTO store_info (id, nom, adresse, numero, email, logo, updated_at, 
                                    show_tva, show_timbre, tva_percentage, timbre_amount, 
                                    show_vendeur, show_vendeur_phone, ticket_footer, invoice_design)
            VALUES (1, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                                     nom = VALUES(nom),
                                     adresse = VALUES(adresse),
                                     numero = VALUES(numero),
                                     email = VALUES(email),
                                     logo = VALUES(logo),
                                     show_tva = VALUES(show_tva),
                                     show_timbre = VALUES(show_timbre),
                                     tva_percentage = VALUES(tva_percentage),
                                     timbre_amount = VALUES(timbre_amount),
                                     show_vendeur = VALUES(show_vendeur),
                                     show_vendeur_phone = VALUES(show_vendeur_phone),
                                     ticket_footer = VALUES(ticket_footer),
                                     invoice_design = VALUES(invoice_design),
                                     updated_at = NOW()
        `;
        const [result] = await db.query(query, [
            nom, adresse, numero, email, logo, 
            show_tva, show_timbre, tva_percentage, timbre_amount, 
            show_vendeur, show_vendeur_phone, ticket_footer, invoice_design
        ]);
        return result;
    }
};

module.exports = StoreInfo;