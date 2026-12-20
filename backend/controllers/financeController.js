const Transaction = require('../models/Transaction');
const path = require('path');
const fs = require('fs');
const upload = require('../middleware/upload');

// MAPPING UNIFIÉ : Toutes les langues → Base de données (ENUM)
const ALL_LANGUAGES_TO_DB = {
  // Français
  'Achats': 'Achats',
  'Ventes': 'Ventes',
  'Entretien': 'Entretien',
  'Salaires': 'Salaires',
  'Loyer': 'Loyer',
  'Factures': 'Factures',
  'Autres': 'Autres',
  'Charge Achat': 'charge_achat',
  'Charges Achats': 'charge_achat',
  'Charges Fixes': 'charge_fixe',
  'Charge Fixe': 'charge_fixe',

  // Anglais / Keys
  'purchases': 'Achats',
  'sales': 'Ventes',
  'charge_achat': 'charge_achat',
  'fixed_charges': 'charge_fixe',
  'charge_fixe': 'charge_fixe',
  'Purchases': 'Achats',
  'Sales': 'Ventes',
  'Maintenance': 'Entretien',
  'Salaries': 'Salaires',
  'Rent': 'Loyer',
  'Bills': 'Factures',
  'Others': 'Autres',
  'Stock in': 'Entrée stock',
  'Stock out': 'Sortie stock',

  // Arabe
  'المشتريات': 'Achats',
  'المبيعات': 'Ventes',
  'الصيانة': 'Entretien',
  'الرواتب': 'Salaires',
  'الإيجار': 'Loyer',
  'الفواتير': 'Factures',
  'أخرى': 'Autres',
};

// MAPPING INVERSE : DB (ENUM) → Clés de traduction frontend
const DB_TO_TRANSLATION_KEY = {
  'Achats': 'purchases',
  'Ventes': 'sales',
  'Entretien': 'maintenance',
  'Salaires': 'salaries',
  'Loyer': 'rent',
  'Factures': 'bills',
  'Autres': 'others',
  'charge_achat': 'charge_achat',
  'charge_fixe': 'fixed_charges',
  'Entrée stock': 'stock_in',
  'Sortie stock': 'stock_out',
  'Ajustement': 'adjustment',
  'Retour client': 'customer_return',
  'Retour fournisseur': 'supplier_return',
  'Transfert stock': 'stock_transfer',
  'Perte/Casse': 'loss_breakage',
  'Inventaire': 'inventory'
};

/**
 * Convertit n'importe quelle langue vers la base de données (FR)
 */
function anyLanguageToDatabase(category) {
  if (!category) return 'Autres';

  console.log('🔄 Conversion catégorie:', category);

  // Recherche directe dans le mapping
  const dbValue = ALL_LANGUAGES_TO_DB[category];
  if (dbValue) {
    console.log('✅ Trouvé:', category, '→', dbValue);
    return dbValue;
  }

  // Si non trouvé, essayer de trouver par valeur partielle
  for (const [key, value] of Object.entries(ALL_LANGUAGES_TO_DB)) {
    if (key.toLowerCase().includes(category.toLowerCase()) ||
        value.toLowerCase().includes(category.toLowerCase())) {
      console.log('🔍 Correspondance partielle:', category, '→', value);
      return value;
    }
  }

  console.warn('⚠️ Catégorie non trouvée:', category, '→ "Autres"');
  return 'Autres';
}

/**
 * Convertit DB (FR) vers clé de traduction
 */
function databaseToTranslationKey(category) {
  if (!category) return 'others';
  return DB_TO_TRANSLATION_KEY[category] || 'others';
}

/**
 * Convertit une transaction DB en format frontend (catégorie traduite, date locale)
 */
function formatTransactionForFrontend(tx) {
  if (!tx) return null;
  
  // Formater la date en local YYYY-MM-DD HH:mm:ss pour éviter les décalages UTC
  const d = new Date(tx.date);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const localDate = `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;

  return {
    ...tx,
    category: databaseToTranslationKey(tx.category),
    date: localDate
  };
}

class FinanceController {
  // Récupérer toutes les transactions avec pagination et filtres
  async getTransactions(req, res) {
    try {
      const {
        page = 1,
        limit = 10,
        type,
        category,
        minAmount,
        maxAmount,
        startDate,
        endDate
      } = req.query;

      console.log('📥 Requête GET - Paramètres:', {
        page, limit, type,
        categoryReceived: category,
        minAmount, maxAmount, startDate, endDate
      });

      // CONVERSION CRITIQUE : Catégorie frontend → DB
      let dbCategory = null;
      if (category && category !== '') {
        dbCategory = anyLanguageToDatabase(category);
        console.log('🔍 Filtre catégorie converti:', category, '→', dbCategory);
      }

      const result = await Transaction.findAll({
        page: parseInt(page),
        limit: parseInt(limit),
        type,
        category: dbCategory,
        minAmount,
        maxAmount,
        startDate,
        endDate
      });

      console.log('📊 Résultat DB:', result.transactions.length, 'transactions');

      // Convertir pour le frontend
      const translatedTransactions = result.transactions.map(formatTransactionForFrontend);

      console.log('🌍 Transactions envoyées au frontend:',
          translatedTransactions.map(t => ({ id: t.id, category: t.category }))
      );

      res.json({
        success: true,
        data: translatedTransactions,
        pagination: result.pagination
      });
    } catch (error) {
      console.error('❌ Erreur getTransactions:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération des transactions',
        error: error.message
      });
    }
  }

  // Récupérer une transaction par ID
  async getTransactionById(req, res) {
    try {
      const { id } = req.params;
      const transaction = await Transaction.findById(id);

      if (!transaction) {
        return res.status(404).json({
          success: false,
          message: 'Transaction non trouvée'
        });
      }

      res.json({
        success: true,
        data: formatTransactionForFrontend(transaction)
      });
    } catch (error) {
      console.error('❌ Erreur getTransactionById:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération de la transaction',
        error: error.message
      });
    }
  }

  // Créer une nouvelle transaction
  async createTransaction(req, res) {
    try {
      const { amount, description, type, category, date, caisse_id } = req.body;

      console.log('📝 Création - Données reçues:', {
        amount, type,
        categoryReceived: category,
        description,
        date
      });

      // Validation
      if (!amount || !type || !date) {
        return res.status(400).json({
          success: false,
          message: 'Montant, type et date obligatoires'
        });
      }

      // CONVERSION CRITIQUE : Catégorie → DB (FR)
      const dbCategory = anyLanguageToDatabase(category);
      console.log('💾 Catégorie à enregistrer:', category, '→', dbCategory);

      // Gérer le fichier
      let receiptPath = null;
      if (req.file) {
        receiptPath = req.file.filename;
        console.log('📎 Fichier:', receiptPath);
      }

      // Formater la date : Si pas d'heure, on ajoute l'heure actuelle si c'est aujourd'hui, sinon 12:00:00
      let formattedDate = date;
      if (date && !date.includes(':')) {
        const today = new Date().toISOString().split('T')[0];
        if (date === today) {
          const now = new Date();
          const time = now.toTimeString().split(' ')[0]; // HH:mm:ss
          formattedDate = `${date} ${time}`;
        } else {
          formattedDate = `${date} 12:00:00`;
        }
      }

      const transactionData = {
        amount: parseFloat(amount),
        description: description || '',
        type,
        category: dbCategory,
        date: formattedDate,
        receipt: receiptPath,
        caisse_id: parseInt(caisse_id) || 1
      };

      console.log('💾 Données finales pour DB:', transactionData);

      const newTransaction = await Transaction.create(transactionData);

      res.status(201).json({
        success: true,
        message: 'Transaction créée avec succès',
        data: formatTransactionForFrontend(newTransaction)
      });
    } catch (error) {
      console.error('❌ Erreur createTransaction:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la création',
        error: error.message
      });
    }
  }

  // Mettre à jour une transaction
  async updateTransaction(req, res) {
    try {
      const { id } = req.params;
      const { amount, description, type, category, date, caisse_id } = req.body;

      console.log('✏️ Update #', id, '- Données reçues:', {
        amount, type,
        categoryReceived: category,
        date
      });

      // Vérifier existence
      const existingTransaction = await Transaction.findById(id);
      if (!existingTransaction) {
        return res.status(404).json({
          success: false,
          message: 'Transaction non trouvée'
        });
      }

      // CONVERSION : Catégorie → DB (FR)
      const dbCategory = category ? anyLanguageToDatabase(category) : existingTransaction.category;
      console.log('💾 Catégorie à enregistrer:', category, '→', dbCategory);

      // Gérer le fichier
      let receiptPath = existingTransaction.receipt;
      if (req.file) {
        if (receiptPath) {
          const oldPath = path.join(upload.uploadDir, receiptPath);
          if (fs.existsSync(oldPath)) {
            fs.unlinkSync(oldPath);
            console.log('🗑️ Ancien fichier supprimé');
          }
        }
        receiptPath = req.file.filename;
        console.log('📁 Nouveau fichier:', receiptPath);
      }

      // Formater la date
      let formattedDate = date || existingTransaction.date;
      if (date && !date.includes(':')) {
        const today = new Date().toISOString().split('T')[0];
        if (date === today) {
          const now = new Date();
          const time = now.toTimeString().split(' ')[0];
          formattedDate = `${date} ${time}`;
        } else {
          formattedDate = `${date} 12:00:00`;
        }
      }

      const transactionData = {
        amount: amount ? parseFloat(amount) : existingTransaction.amount,
        description: description || existingTransaction.description,
        type: type || existingTransaction.type,
        category: dbCategory,
        date: formattedDate,
        receipt: receiptPath,
        caisse_id: caisse_id ? parseInt(caisse_id) : existingTransaction.caisse_id
      };

      console.log('💾 Données finales update:', transactionData);

      const updatedTransaction = await Transaction.update(id, transactionData);

      res.json({
        success: true,
        message: 'Transaction mise à jour avec succès',
        data: formatTransactionForFrontend(updatedTransaction)
      });
    } catch (error) {
      console.error('❌ Erreur updateTransaction:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la mise à jour',
        error: error.message
      });
    }
  }

  // Supprimer une transaction
  async deleteTransaction(req, res) {
    try {
      const { id } = req.params;
      console.log('🗑️ Suppression #', id);

      const transaction = await Transaction.findById(id);
      if (!transaction) {
        return res.status(404).json({
          success: false,
          message: 'Transaction non trouvée'
        });
      }

      if (transaction.receipt) {
        const filePath = path.join(upload.uploadDir, transaction.receipt);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log('🗑️ Fichier supprimé');
        }
      }

      const deleted = await Transaction.delete(id);
      if (!deleted) {
        return res.status(404).json({
          success: false,
          message: 'Transaction non trouvée'
        });
      }

      console.log('✅ Transaction supprimée');

      res.json({
        success: true,
        message: 'Transaction supprimée avec succès'
      });
    } catch (error) {
      console.error('❌ Erreur deleteTransaction:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la suppression',
        error: error.message
      });
    }
  }

  // Statistiques
  async getStats(req, res) {
    try {
      const {
        type,
        category,
        minAmount,
        maxAmount,
        startDate,
        endDate
      } = req.query;

      // Convertir la catégorie
      const dbCategory = category ? anyLanguageToDatabase(category) : null;

      const stats = await Transaction.getStats({
        type,
        category: dbCategory,
        minAmount,
        maxAmount,
        startDate,
        endDate
      });

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('❌ Erreur getStats:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération des statistiques',
        error: error.message
      });
    }
  }

  // Servir les fichiers
  async serveFile(req, res) {
    try {
      const { filename } = req.params;
      const filePath = path.join(upload.uploadDir, filename);

      if (!fs.existsSync(filePath)) {
        return res.status(404).json({
          success: false,
          message: 'Fichier non trouvé'
        });
      }

      res.sendFile(filePath);
    } catch (error) {
      console.error('❌ Erreur serveFile:', error);
      res.status(500).json({
        success: false,
        message: 'Erreur lors du chargement du fichier',
        error: error.message
      });
    }
  }
}

// Exportez l'instance du contrôleur
module.exports = new FinanceController();

// Exportez aussi les fonctions de mapping si besoin
module.exports.anyLanguageToDatabase = anyLanguageToDatabase;
module.exports.databaseToTranslationKey = databaseToTranslationKey;