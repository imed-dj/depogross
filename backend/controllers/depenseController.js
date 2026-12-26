const depenseModel = require('../models/depenseModel');

exports.getDepenses = async (req, res) => {
  try {
    const data = await depenseModel.getDepenses(req.query);
    res.json(data);
  } catch (err) {
    console.error('Error fetching depenses:', err);
    res.status(500).json({ error: err.message });
  }
};

exports.createDepense = async (req, res) => {
  try {
    const { titre, categorie, montant, date_depense, description } = req.body;
    if (!titre || !montant || Number(montant) <= 0) {
      return res.status(400).json({ error: 'Titre et montant positif requis' });
    }
    const created = await depenseModel.createDepense({
      titre,
      categorie,
      montant,
      date_depense,
      description,
    });
    res.status(201).json(created);
  } catch (err) {
    console.error('Error creating depense:', err);
    res.status(500).json({ error: err.message });
  }
};

exports.deleteDepense = async (req, res) => {
  try {
    const ok = await depenseModel.deleteDepense(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Dépense introuvable' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Loyer
exports.getLoyer = async (req, res) => {
  try {
    const data = await depenseModel.getLoyer();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateLoyer = async (req, res) => {
  try {
    const data = await depenseModel.updateLoyer(req.body);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.payerLoyer = async (req, res) => {
  try {
    const data = await depenseModel.payerLoyer(req.body);
    res.status(201).json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Personnel (Employés salariés)
exports.getPersonnel = async (req, res) => {
  try {
    const list = await depenseModel.getPersonnel(req.query.month);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.createPersonnel = async (req, res) => {
  try {
    const { nom } = req.body;
    if (!nom) return res.status(400).json({ error: 'Nom requis' });
    const created = await depenseModel.createPersonnel(req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updatePersonnel = async (req, res) => {
  try {
    const ok = await depenseModel.updatePersonnel(req.params.id, req.body);
    if (!ok) return res.status(404).json({ error: 'Employé introuvable' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deletePersonnel = async (req, res) => {
  try {
    const ok = await depenseModel.deletePersonnel(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Employé introuvable' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getPersonnelPaiements = async (req, res) => {
  try {
    const list = await depenseModel.getPersonnelPaiements(req.params.id);
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.addPersonnelPaiement = async (req, res) => {
  try {
    const { montant } = req.body;
    if (!montant || Number(montant) <= 0) {
      return res.status(400).json({ error: 'Montant positif requis' });
    }
    const created = await depenseModel.addPersonnelPaiement(req.params.id, req.body);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deletePersonnelPaiement = async (req, res) => {
  try {
    const ok = await depenseModel.deletePersonnelPaiement(req.params.paiementId);
    if (!ok) return res.status(404).json({ error: 'Paiement introuvable' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Currency Rates
exports.getRates = async (req, res) => {
  try {
    const rates = await depenseModel.getRates();
    res.json(rates);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateRates = async (req, res) => {
  try {
    const rates = await depenseModel.updateRates(req.body);
    res.json(rates);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
