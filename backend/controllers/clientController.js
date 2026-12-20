const Client = require('../models/clientModel');

exports.getClients = async (req, res) => {
    try {
        const search = req.query.search || '';
        const clients = await Client.getAll(search);
        res.json(clients);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getClientById = async (req, res) => {
    try {
        const client = await Client.getById(req.params.id);
        if (!client) return res.status(404).json({ message: 'Client not found' });
        res.json(client);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createClient = async (req, res) => {
    try {
        const { nom, telephone, credit = 0 } = req.body;

        if (!nom || !telephone) {
            return res.status(400).json({ message: 'Name and telephone are required' });
        }

        const newClient = await Client.create({ nom, telephone, credit });
        res.status(201).json(newClient);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateClient = async (req, res) => {
    try {
        const success = await Client.update(req.params.id, req.body);
        if (!success) return res.status(404).json({ message: 'Client not found' });
        res.json({ message: 'Client updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteClient = async (req, res) => {
    try {
        const success = await Client.delete(req.params.id);
        if (!success) return res.status(404).json({ message: 'Client not found' });
        res.json({ message: 'Client deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Credit Management Controllers
exports.addCredit = async (req, res) => {
    try {
        const { amount } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({ message: 'Valid amount is required' });
        }

        const success = await Client.addCredit(req.params.id, parseFloat(amount));
        if (!success) return res.status(404).json({ message: 'Client not found' });

        const updatedClient = await Client.getById(req.params.id);
        res.json({
            message: 'Credit added successfully',
            new_credit: updatedClient.credit,
            client: updatedClient
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.addVersement = async (req, res) => {
    try {
        const { amount, description } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({ message: 'Valid amount is required' });
        }

        const success = await Client.addVersement(req.params.id, parseFloat(amount), description);
        if (!success) return res.status(404).json({ message: 'Client not found' });

        const updatedClient = await Client.getById(req.params.id);
        res.json({
            message: 'Versement recorded successfully',
            new_credit: updatedClient.credit,
            client: updatedClient
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deductCredit = async (req, res) => {
    try {
        const { amount, description } = req.body;

        if (!amount || amount <= 0) {
            return res.status(400).json({ message: 'Valid amount is required' });
        }

        const client = await Client.getById(req.params.id);
        if (!client) return res.status(404).json({ message: 'Client not found' });

        const success = await Client.deductCredit(req.params.id, parseFloat(amount), description);
        if (!success) return res.status(404).json({ message: 'Client not found' });

        const updatedClient = await Client.getById(req.params.id);
        res.json({
            message: 'Credit deducted successfully',
            new_credit: updatedClient.credit,
            client: updatedClient
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.setCredit = async (req, res) => {
    try {
        const { amount } = req.body;

        if (amount < 0) {
            return res.status(400).json({ message: 'Credit cannot be negative' });
        }

        const success = await Client.setCredit(req.params.id, parseFloat(amount));
        if (!success) return res.status(404).json({ message: 'Client not found' });

        const updatedClient = await Client.getById(req.params.id);
        res.json({
            message: 'Credit set successfully',
            new_credit: updatedClient.credit,
            client: updatedClient
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getClientWithHistory = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const client = await Client.getClientWithCreditHistory(req.params.id, startDate, endDate);
        if (!client) return res.status(404).json({ message: 'Client not found' });
        res.json(client);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getHighCreditClients = async (req, res) => {
    try {
        const threshold = req.query.threshold || 1000;
        const clients = await Client.getClientsWithHighCredit(parseFloat(threshold));
        res.json(clients);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getTotalCredit = async (req, res) => {
    try {
        const totalCredit = await Client.getTotalCredit();
        res.json({ total_credit: totalCredit });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteHistoryEntry = async (req, res) => {
    try {
        const success = await Client.deleteCreditHistory(req.params.historyId);
        if (!success) return res.status(404).json({ message: 'History record not found' });
        res.json({ message: 'History record deleted and balance rolled back' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
