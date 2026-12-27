const db = require('../db');
const Transaction = require('./Transaction');

let tablesInitialized = false;

function mapDepenseCategoryToFinance(cat) {
  const allowed = ['Loyer', 'Salaires', 'Entretien', 'Factures', 'Achats'];
  return allowed.includes(cat) ? cat : 'Autres';
}

async function ensureTables() {
  if (tablesInitialized) return;

  await db.query(`
    CREATE TABLE IF NOT EXISTS depenses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      titre VARCHAR(255) NOT NULL,
      categorie VARCHAR(100) NOT NULL DEFAULT 'Autre',
      montant DECIMAL(15, 2) NOT NULL DEFAULT 0,
      date_depense DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      description TEXT NULL,
      caisse_id INT NULL DEFAULT 1,
      transaction_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Ensure caisse_id & transaction_id exist on older depenses tables
  try {
    await db.query('ALTER TABLE depenses ADD COLUMN caisse_id INT NULL DEFAULT 1, ADD COLUMN transaction_id INT NULL');
  } catch (_) {}

  await db.query(`
    CREATE TABLE IF NOT EXISTS loyer_config (
      id INT PRIMARY KEY DEFAULT 1,
      montant_mensuel DECIMAL(15, 2) NOT NULL DEFAULT 0,
      jour_echeance INT NOT NULL DEFAULT 1,
      derniere_date_paye DATE NULL,
      note VARCHAR(255) NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await db.query(`
    INSERT IGNORE INTO loyer_config (id, montant_mensuel, jour_echeance, note)
    VALUES (1, 0, 1, 'Loyer du magasin');
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS personnel (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nom VARCHAR(150) NOT NULL,
      poste VARCHAR(100) NULL,
      telephone VARCHAR(50) NULL,
      salaire_mensuel DECIMAL(15, 2) NOT NULL DEFAULT 0,
      jour_paye INT NOT NULL DEFAULT 1,
      actif TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS personnel_paiements (
      id INT AUTO_INCREMENT PRIMARY KEY,
      personnel_id INT NOT NULL,
      type ENUM('avance', 'prime', 'salaire') NOT NULL DEFAULT 'avance',
      montant DECIMAL(15, 2) NOT NULL DEFAULT 0,
      date_paiement DATE NOT NULL,
      note VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_personnel_paiement FOREIGN KEY (personnel_id)
        REFERENCES personnel(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS currency_rates (
      id INT PRIMARY KEY DEFAULT 1,
      eur_100 DECIMAL(15, 2) NOT NULL DEFAULT 27000,
      usd_100 DECIMAL(15, 2) NOT NULL DEFAULT 24500,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await db.query(`
    INSERT IGNORE INTO currency_rates (id, eur_100, usd_100)
    VALUES (1, 27000, 24500);
  `);

  tablesInitialized = true;
}

// -------------------- DEPENSES --------------------
exports.getDepenses = async ({ month, category } = {}) => {
  await ensureTables();
  let query = 'SELECT * FROM depenses WHERE 1=1';
  const params = [];

  if (month) {
    query += ' AND DATE_FORMAT(date_depense, "%Y-%m") = ?';
    params.push(month);
  }
  if (category && category !== 'all') {
    query += ' AND categorie = ?';
    params.push(category);
  }

  query += ' ORDER BY date_depense DESC, id DESC LIMIT 200';
  const [rows] = await db.query(query, params);
  const total = rows.reduce((sum, r) => sum + Number(r.montant || 0), 0);
  return { depenses: rows, total };
};

exports.createDepense = async ({ titre, categorie = 'Autre', montant, date_depense, description = null, caisse_id = 1 }) => {
  await ensureTables();
  const dt = date_depense ? new Date(date_depense) : new Date();
  const numMontant = Number(montant) || 0;
  const targetCaisseId = parseInt(caisse_id, 10) || 1;

  // Format local datetime for transactions table
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  const txDate = `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;

  const txDesc = description ? `${titre} (${description})` : titre;
  const tx = await Transaction.create({
    amount: numMontant,
    description: txDesc,
    type: 'décaissement',
    category: mapDepenseCategoryToFinance(categorie),
    date: txDate,
    caisse_id: targetCaisseId,
  });

  const [result] = await db.query(
    `INSERT INTO depenses (titre, categorie, montant, date_depense, description, caisse_id, transaction_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [titre, categorie, numMontant, dt, description, targetCaisseId, tx?.id || null]
  );
  const [[created]] = await db.query('SELECT * FROM depenses WHERE id = ?', [result.insertId]);
  return created;
};

exports.deleteDepense = async (id) => {
  await ensureTables();
  const [[existing]] = await db.query('SELECT transaction_id FROM depenses WHERE id = ?', [id]);
  if (!existing) return false;
  if (existing.transaction_id) {
    await Transaction.delete(existing.transaction_id).catch(() => {});
  }
  const [res] = await db.query('DELETE FROM depenses WHERE id = ?', [id]);
  return res.affectedRows > 0;
};

// -------------------- LOYER --------------------
exports.getLoyer = async () => {
  await ensureTables();
  const [[config]] = await db.query('SELECT * FROM loyer_config WHERE id = 1');
  const [history] = await db.query(
    `SELECT * FROM depenses WHERE categorie = 'Loyer' ORDER BY date_depense DESC LIMIT 24`
  );
  return { config, history };
};

exports.updateLoyer = async ({ montant_mensuel, jour_echeance, derniere_date_paye, note }) => {
  await ensureTables();
  const day = Math.min(31, Math.max(1, parseInt(jour_echeance, 10) || 1));
  await db.query(
    `UPDATE loyer_config
     SET montant_mensuel = ?, jour_echeance = ?, derniere_date_paye = COALESCE(?, derniere_date_paye), note = ?
     WHERE id = 1`,
    [Number(montant_mensuel) || 0, day, derniere_date_paye || null, note || 'Loyer du magasin']
  );
  return exports.getLoyer();
};

exports.payerLoyer = async ({ montant, date_paiement, note }) => {
  await ensureTables();
  const [[config]] = await db.query('SELECT * FROM loyer_config WHERE id = 1');
  const amount = Number(montant || config?.montant_mensuel || 0);
  const payDate = date_paiement ? new Date(date_paiement) : new Date();
  const dateOnly = payDate.toISOString().split('T')[0];

  const depense = await exports.createDepense({
    titre: note || 'Loyer du magasin',
    categorie: 'Loyer',
    montant: amount,
    date_depense: payDate,
    description: `Paiement loyer (${dateOnly})`,
  });

  await db.query('UPDATE loyer_config SET derniere_date_paye = ? WHERE id = 1', [dateOnly]);
  return { depense, loyer: await exports.getLoyer() };
};

// -------------------- PERSONNEL (EMPLOYES SALARIES) --------------------
exports.getPersonnel = async (monthStr) => {
  await ensureTables();
  const targetMonth = monthStr || new Date().toISOString().slice(0, 7); // YYYY-MM

  const [employees] = await db.query(
    `SELECT p.*,
      COALESCE((SELECT SUM(montant) FROM personnel_paiements pp WHERE pp.personnel_id = p.id AND pp.type = 'avance' AND DATE_FORMAT(pp.date_paiement, '%Y-%m') = ?), 0) AS total_avances,
      COALESCE((SELECT SUM(montant) FROM personnel_paiements pp WHERE pp.personnel_id = p.id AND pp.type = 'prime' AND DATE_FORMAT(pp.date_paiement, '%Y-%m') = ?), 0) AS total_primes,
      COALESCE((SELECT SUM(montant) FROM personnel_paiements pp WHERE pp.personnel_id = p.id AND pp.type = 'salaire' AND DATE_FORMAT(pp.date_paiement, '%Y-%m') = ?), 0) AS total_salaires_payes
     FROM personnel p
     WHERE p.actif = 1
     ORDER BY p.nom ASC`,
    [targetMonth, targetMonth, targetMonth]
  );

  return employees.map((emp) => {
    const salaire = Number(emp.salaire_mensuel || 0);
    const avances = Number(emp.total_avances || 0);
    const primes = Number(emp.total_primes || 0);
    const payes = Number(emp.total_salaires_payes || 0);
    const reste = Math.max(0, salaire + primes - avances - payes);
    return {
      ...emp,
      salaire_mensuel: salaire,
      total_avances: avances,
      total_primes: primes,
      total_salaires_payes: payes,
      reste_a_payer: reste,
      month: targetMonth,
    };
  });
};

exports.createPersonnel = async ({ nom, poste = '', telephone = '', salaire_mensuel = 0, jour_paye = 1 }) => {
  await ensureTables();
  const day = Math.min(31, Math.max(1, parseInt(jour_paye, 10) || 1));
  const [res] = await db.query(
    `INSERT INTO personnel (nom, poste, telephone, salaire_mensuel, jour_paye)
     VALUES (?, ?, ?, ?, ?)`,
    [nom, poste, telephone, Number(salaire_mensuel) || 0, day]
  );
  const [[emp]] = await db.query('SELECT * FROM personnel WHERE id = ?', [res.insertId]);
  return emp;
};

exports.updatePersonnel = async (id, { nom, poste, telephone, salaire_mensuel, jour_paye }) => {
  await ensureTables();
  const day = Math.min(31, Math.max(1, parseInt(jour_paye, 10) || 1));
  const [res] = await db.query(
    `UPDATE personnel
     SET nom = ?, poste = ?, telephone = ?, salaire_mensuel = ?, jour_paye = ?
     WHERE id = ?`,
    [nom, poste || '', telephone || '', Number(salaire_mensuel) || 0, day, id]
  );
  return res.affectedRows > 0;
};

exports.deletePersonnel = async (id) => {
  await ensureTables();
  const [res] = await db.query('DELETE FROM personnel WHERE id = ?', [id]);
  return res.affectedRows > 0;
};

exports.getPersonnelPaiements = async (personnelId) => {
  await ensureTables();
  const [rows] = await db.query(
    `SELECT * FROM personnel_paiements WHERE personnel_id = ? ORDER BY date_paiement DESC, id DESC LIMIT 100`,
    [personnelId]
  );
  return rows;
};

exports.addPersonnelPaiement = async (personnelId, { type = 'avance', montant, date_paiement, note = '' }) => {
  await ensureTables();
  const [[emp]] = await db.query('SELECT * FROM personnel WHERE id = ?', [personnelId]);
  if (!emp) throw new Error('Employé introuvable');

  const dateStr = (date_paiement || new Date().toISOString()).slice(0, 10);
  const amount = Number(montant) || 0;

  const [res] = await db.query(
    `INSERT INTO personnel_paiements (personnel_id, type, montant, date_paiement, note)
     VALUES (?, ?, ?, ?, ?)`,
    [personnelId, type, amount, dateStr, note]
  );

  // Enregistrer aussi comme décaissement dans depenses
  const labelMap = {
    avance: 'Avance salaire',
    prime: 'Prime employé',
    salaire: 'Salaire employé',
  };
  await exports.createDepense({
    titre: `${labelMap[type] || 'Paye'} - ${emp.nom}`,
    categorie: 'Salaires',
    montant: amount,
    date_depense: dateStr,
    description: note || `${labelMap[type] || type} (${emp.nom})`,
  });

  const [[created]] = await db.query('SELECT * FROM personnel_paiements WHERE id = ?', [res.insertId]);
  return created;
};

exports.deletePersonnelPaiement = async (paiementId) => {
  await ensureTables();
  const [res] = await db.query('DELETE FROM personnel_paiements WHERE id = ?', [paiementId]);
  return res.affectedRows > 0;
};

// -------------------- CURRENCY RATES --------------------
exports.getRates = async () => {
  await ensureTables();
  const [[row]] = await db.query('SELECT * FROM currency_rates WHERE id = 1');
  return row || { eur_100: 27000, usd_100: 24500 };
};

exports.updateRates = async ({ eur_100, usd_100 }) => {
  await ensureTables();
  await db.query(
    `UPDATE currency_rates SET eur_100 = ?, usd_100 = ? WHERE id = 1`,
    [Number(eur_100) || 27000, Number(usd_100) || 24500]
  );
  return exports.getRates();
};
