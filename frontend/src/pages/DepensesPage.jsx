import React, { useEffect, useState } from 'react';
import {
  Receipt,
  Store,
  UserCheck,
  Plus,
  Trash2,
  Calendar,
  CheckCircle,
  Banknote,
  Gift,
  History,
  Loader2,
} from 'lucide-react';
import Swal from 'sweetalert2';
import API_BASE from '../utils/api';

const formatDA = (val) => `${Number(val || 0).toLocaleString('fr-FR')} DA`;

const EXPENSE_PRESETS = [
  { label: 'Sachet', cat: 'Fournitures' },
  { label: 'Scotch', cat: 'Fournitures' },
  { label: 'Transport', cat: 'Transport' },
  { label: 'Électricité / Eau', cat: 'Factures' },
  { label: 'Entretien', cat: 'Entretien' },
  { label: 'Autre', cat: 'Autre' },
];

export default function DepensesPage() {
  const [activeTab, setActiveTab] = useState('depenses'); // depenses | loyer | employes
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));

  // Dépenses
  const [depenses, setDepenses] = useState([]);
  const [depensesTotal, setDepensesTotal] = useState(0);
  const [loadingDep, setLoadingDep] = useState(false);
  const [titre, setTitre] = useState('');
  const [categorie, setCategorie] = useState('Fournitures');
  const [montant, setMontant] = useState('');
  const [dateDepense, setDateDepense] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');

  // Loyer
  const [loyerConfig, setLoyerConfig] = useState({
    montant_mensuel: 0,
    jour_echeance: 1,
    derniere_date_paye: '',
    note: 'Loyer du magasin',
  });
  const [loyerHistory, setLoyerHistory] = useState([]);

  // Employés (Salariés)
  const [employees, setEmployees] = useState([]);
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [empForm, setEmpForm] = useState({
    nom: '',
    poste: '',
    telephone: '',
    salaire_mensuel: '',
    jour_paye: 1,
  });

  const loadDepenses = async () => {
    setLoadingDep(true);
    try {
      const res = await fetch(`${API_BASE}/api/depenses?month=${selectedMonth}`);
      const data = await res.json();
      setDepenses(data.depenses || []);
      setDepensesTotal(Number(data.total || 0));
    } catch (err) {
      console.error('Erreur chargement dépenses:', err);
    } finally {
      setLoadingDep(false);
    }
  };

  const loadLoyer = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/depenses/loyer`);
      const data = await res.json();
      if (data.config) {
        setLoyerConfig({
          montant_mensuel: data.config.montant_mensuel || 0,
          jour_echeance: data.config.jour_echeance || 1,
          derniere_date_paye: data.config.derniere_date_paye
            ? String(data.config.derniere_date_paye).slice(0, 10)
            : '',
          note: data.config.note || 'Loyer du magasin',
        });
      }
      setLoyerHistory(data.history || []);
    } catch (err) {
      console.error('Erreur chargement loyer:', err);
    }
  };

  const loadPersonnel = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/depenses/personnel?month=${selectedMonth}`);
      const data = await res.json();
      setEmployees(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Erreur chargement personnel:', err);
    }
  };

  useEffect(() => {
    loadDepenses();
    loadLoyer();
    loadPersonnel();
  }, [selectedMonth]);

  const handleAddDepense = async (e) => {
    e.preventDefault();
    if (!titre.trim() || !montant || Number(montant) <= 0) return;
    try {
      const res = await fetch(`${API_BASE}/api/depenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titre: titre.trim(),
          categorie,
          montant: Number(montant),
          date_depense: dateDepense,
          description: description.trim() || null,
        }),
      });
      if (!res.ok) throw new Error('Erreur enregistrement');
      setTitre('');
      setMontant('');
      setDescription('');
      Swal.fire({ title: '✅ Décaissement enregistré', icon: 'success', timer: 1600, showConfirmButton: false });
      loadDepenses();
    } catch (err) {
      Swal.fire('❌ Erreur', err.message, 'error');
    }
  };

  const handleDeleteDepense = async (id) => {
    const confirm = await Swal.fire({
      title: 'Supprimer cette dépense ?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
    });
    if (!confirm.isConfirmed) return;
    await fetch(`${API_BASE}/api/depenses/${id}`, { method: 'DELETE' });
    loadDepenses();
  };

  const handleSaveLoyer = async (e) => {
    e.preventDefault();
    await fetch(`${API_BASE}/api/depenses/loyer`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(loyerConfig),
    });
    Swal.fire({ title: '✅ Configuration loyer enregistrée', icon: 'success', timer: 1600, showConfirmButton: false });
    loadLoyer();
  };

  const handlePayerLoyer = async () => {
    if (!loyerConfig.montant_mensuel || Number(loyerConfig.montant_mensuel) <= 0) {
      return Swal.fire('Attention', 'Veuillez définir le montant du loyer.', 'warning');
    }
    await fetch(`${API_BASE}/api/depenses/loyer/payer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        montant: Number(loyerConfig.montant_mensuel),
        date_paiement: new Date().toISOString().slice(0, 10),
        note: loyerConfig.note || 'Loyer du magasin',
      }),
    });
    Swal.fire({ title: '✅ Loyer payé et enregistré', icon: 'success', timer: 1800, showConfirmButton: false });
    loadLoyer();
    loadDepenses();
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!empForm.nom.trim()) return;
    await fetch(`${API_BASE}/api/depenses/personnel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...empForm,
        salaire_mensuel: Number(empForm.salaire_mensuel) || 0,
        jour_paye: Number(empForm.jour_paye) || 1,
      }),
    });
    setEmpForm({ nom: '', poste: '', telephone: '', salaire_mensuel: '', jour_paye: 1 });
    setShowAddEmp(false);
    Swal.fire({ title: '✅ Employé ajouté', icon: 'success', timer: 1600, showConfirmButton: false });
    loadPersonnel();
  };

  const handleEmpPayment = async (emp, type) => {
    const labelMap = { avance: 'Avance (avant paye)', prime: 'Prime', salaire: 'Salaire du mois' };
    const defaultVal = type === 'salaire' ? emp.reste_a_payer || emp.salaire_mensuel : '';
    const today = new Date().toISOString().slice(0, 10);

    const { value: formValues } = await Swal.fire({
      title: `${labelMap[type]} — ${emp.nom}`,
      html: `
        <div class="text-left space-y-3">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Montant (DA) *</label>
            <input id="emp-pay-amount" type="number" class="swal2-input !m-0 w-full" value="${defaultVal}" placeholder="0">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input id="emp-pay-date" type="date" class="swal2-input !m-0 w-full" value="${today}">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Note</label>
            <input id="emp-pay-note" type="text" class="swal2-input !m-0 w-full" placeholder="Note optionnelle...">
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Confirmer',
      cancelButtonText: 'Annuler',
      preConfirm: () => {
        const montantVal = document.getElementById('emp-pay-amount').value;
        const dateVal = document.getElementById('emp-pay-date').value;
        const noteVal = document.getElementById('emp-pay-note').value;
        if (!montantVal || Number(montantVal) <= 0) {
          Swal.showValidationMessage('Montant invalide');
          return false;
        }
        return { montant: Number(montantVal), date_paiement: dateVal, note: noteVal };
      },
    });

    if (!formValues) return;

    await fetch(`${API_BASE}/api/depenses/personnel/${emp.id}/paiements`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, ...formValues }),
    });
    Swal.fire({ title: '✅ Versement enregistré', icon: 'success', timer: 1600, showConfirmButton: false });
    loadPersonnel();
    loadDepenses();
  };

  const handleEmpHistory = async (emp) => {
    const res = await fetch(`${API_BASE}/api/depenses/personnel/${emp.id}/paiements`);
    const list = await res.json();
    const rowsHtml =
      list.length === 0
        ? '<p class="text-gray-500 text-sm py-4">Aucun versement enregistré</p>'
        : list
            .map(
              (p) => `
          <div class="flex justify-between items-center p-2.5 bg-gray-50 rounded-lg mb-2 text-sm">
            <div class="text-left">
              <span class="font-bold uppercase text-blue-600">${p.type}</span>
              <div class="text-xs text-gray-500">${String(p.date_paiement).slice(0, 10)} ${
                p.note ? '• ' + p.note : ''
              }</div>
            </div>
            <span class="font-bold text-gray-900">${formatDA(p.montant)}</span>
          </div>
        `
            )
            .join('');

    Swal.fire({
      title: `Historique — ${emp.nom}`,
      html: `<div class="max-h-80 overflow-y-auto">${rowsHtml}</div>`,
      width: '480px',
      confirmButtonText: 'Fermer',
    });
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dépenses & Décaissements (المصاريف)</h1>
          <p className="text-sm text-gray-500">
            Gestion des dépenses (sachet, scotch...), loyer du magasin et salaires des employés
          </p>
        </div>
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-semibold bg-white"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-gray-100 p-1.5 rounded-xl w-fit">
        {[
          { id: 'depenses', label: 'Dépenses / Décaissements', icon: Receipt },
          { id: 'loyer', label: 'Loyer Magasin', icon: Store },
          { id: 'employes', label: 'Employés & Paye', icon: UserCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition ${
                activeTab === tab.id
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DEPENSES */}
      {activeTab === 'depenses' && (
        <div className="space-y-6">
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
            <span className="font-semibold text-red-800">
              Total des décaissements ({selectedMonth})
            </span>
            <span className="text-2xl font-bold text-red-600">{formatDA(depensesTotal)}</span>
          </div>

          <form onSubmit={handleAddDepense} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-sm">
            <h2 className="font-bold text-gray-800">Marquer une dépense / décaissement</h2>
            <div className="flex flex-wrap gap-2">
              {EXPENSE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTitre(p.label);
                    setCategorie(p.cat);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    titre === p.label
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-gray-50 text-gray-700 border-gray-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                placeholder="Titre (ex: Sachet, Scotch...)"
                className="px-3 py-2.5 border border-gray-300 rounded-lg text-sm"
              />
              <select
                value={categorie}
                onChange={(e) => setCategorie(e.target.value)}
                className="px-3 py-2.5 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="Fournitures">Fournitures (Sachet, Scotch...)</option>
                <option value="Transport">Transport</option>
                <option value="Factures">Factures (Électricité, Eau...)</option>
                <option value="Entretien">Entretien</option>
                <option value="Loyer">Loyer</option>
                <option value="Salaires">Salaires</option>
                <option value="Autre">Autre</option>
              </select>
              <input
                type="number"
                required
                min="1"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                placeholder="Montant (DA)"
                className="px-3 py-2.5 border border-gray-300 rounded-lg text-sm font-bold"
              />
              <input
                type="date"
                value={dateDepense}
                onChange={(e) => setDateDepense(e.target.value)}
                className="px-3 py-2.5 border border-gray-300 rounded-lg text-sm"
              />
            </div>

            <div className="flex gap-3">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Note / Description optionnelle..."
                className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg text-sm"
              />
              <button
                type="submit"
                className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg text-sm flex items-center gap-2"
              >
                <Plus size={16} />
                <span>Marquer décaissement</span>
              </button>
            </div>
          </form>

          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            {loadingDep ? (
              <div className="p-8 flex justify-center">
                <Loader2 className="animate-spin text-blue-600" />
              </div>
            ) : depenses.length === 0 ? (
              <p className="p-8 text-center text-gray-400 text-sm">Aucune dépense pour ce mois</p>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Titre</th>
                    <th className="px-4 py-3">Catégorie</th>
                    <th className="px-4 py-3">Montant</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {depenses.map((d) => (
                    <tr key={d.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-gray-500">
                        {d.date_depense ? new Date(d.date_depense).toLocaleDateString('fr-FR') : ''}
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-900">{d.titre}</td>
                      <td className="px-4 py-3 text-gray-600">{d.categorie}</td>
                      <td className="px-4 py-3 font-bold text-red-600">-{formatDA(d.montant)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteDepense(d.id)}
                          className="text-gray-400 hover:text-red-600 p-1"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LOYER MAGASIN */}
      {activeTab === 'loyer' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveLoyer} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-gray-800">Configuration du Loyer du Magasin</h2>
              {loyerConfig.derniere_date_paye && (
                <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold">
                  Dernier paiement: {loyerConfig.derniere_date_paye}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">
                  Somme mensuelle (DA)
                </label>
                <input
                  type="number"
                  value={loyerConfig.montant_mensuel}
                  onChange={(e) =>
                    setLoyerConfig({ ...loyerConfig, montant_mensuel: e.target.value })
                  }
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">
                  Jour de paye du loyer (1-31)
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={loyerConfig.jour_echeance}
                  onChange={(e) =>
                    setLoyerConfig({ ...loyerConfig, jour_echeance: e.target.value })
                  }
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg font-bold"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  className="px-4 py-2.5 bg-gray-800 text-white rounded-lg text-sm font-semibold"
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  onClick={handlePayerLoyer}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold"
                >
                  Payer le loyer ({formatDA(loyerConfig.montant_mensuel)})
                </button>
              </div>
            </div>
          </form>

          <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
            <h3 className="font-bold text-gray-800 mb-2">Historique des loyers payés</h3>
            {loyerHistory.map((h) => (
              <div key={h.id} className="flex justify-between p-3 bg-gray-50 rounded-lg text-sm">
                <span>
                  {h.titre} — {h.date_depense ? new Date(h.date_depense).toLocaleDateString('fr-FR') : ''}
                </span>
                <span className="font-bold text-red-600">-{formatDA(h.montant)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: EMPLOYES SALARIES */}
      {activeTab === 'employes' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-600">
              {employees.length} employés enregistrés (jour de paye par défaut : le 1er de chaque mois)
            </p>
            <button
              onClick={() => setShowAddEmp(!showAddEmp)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold flex items-center gap-2"
            >
              <Plus size={16} />
              <span>Ajouter un employé</span>
            </button>
          </div>

          {showAddEmp && (
            <form onSubmit={handleAddEmployee} className="bg-white border border-gray-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
              <input
                type="text"
                required
                value={empForm.nom}
                onChange={(e) => setEmpForm({ ...empForm, nom: e.target.value })}
                placeholder="Nom complet"
                className="px-3 py-2 border rounded-lg text-sm"
              />
              <input
                type="text"
                value={empForm.poste}
                onChange={(e) => setEmpForm({ ...empForm, poste: e.target.value })}
                placeholder="Poste"
                className="px-3 py-2 border rounded-lg text-sm"
              />
              <input
                type="number"
                required
                value={empForm.salaire_mensuel}
                onChange={(e) => setEmpForm({ ...empForm, salaire_mensuel: e.target.value })}
                placeholder="Salaire mensuel (DA)"
                className="px-3 py-2 border rounded-lg text-sm font-bold"
              />
              <input
                type="number"
                min="1"
                max="31"
                value={empForm.jour_paye}
                onChange={(e) => setEmpForm({ ...empForm, jour_paye: e.target.value })}
                placeholder="Jour paye (1)"
                className="px-3 py-2 border rounded-lg text-sm"
              />
              <button type="submit" className="bg-green-600 text-white rounded-lg text-sm font-bold">
                Enregistrer
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {employees.map((emp) => (
              <div key={emp.id} className="bg-white border border-gray-200 rounded-xl p-4 space-y-3 shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-gray-900 text-lg">{emp.nom}</h3>
                    <p className="text-xs text-gray-500">
                      {emp.poste || 'Employé'} •{' '}
                      <span className="text-blue-600 font-semibold">
                        <Calendar size={12} className="inline mr-1" />
                        Paye le {emp.jour_paye || 1} du mois
                      </span>
                    </p>
                  </div>
                  <button
                    onClick={() => handleEmpHistory(emp)}
                    className="p-2 bg-gray-100 rounded-lg text-gray-600 hover:bg-gray-200"
                    title="Historique"
                  >
                    <History size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2 bg-gray-50 p-3 rounded-lg text-center">
                  <div>
                    <div className="text-[11px] text-gray-500">Salaire</div>
                    <div className="text-xs font-bold">{formatDA(emp.salaire_mensuel)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-green-600">+ Primes</div>
                    <div className="text-xs font-bold text-green-600">{formatDA(emp.total_primes)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-amber-600">- Avances</div>
                    <div className="text-xs font-bold text-amber-600">{formatDA(emp.total_avances)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-blue-600">Reste</div>
                    <div className="text-xs font-bold text-blue-600">{formatDA(emp.reste_a_payer)}</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => handleEmpPayment(emp, 'avance')}
                    className="py-2 rounded-lg bg-amber-100 text-amber-700 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Banknote size={14} /> Avance
                  </button>
                  <button
                    onClick={() => handleEmpPayment(emp, 'prime')}
                    className="py-2 rounded-lg bg-green-100 text-green-700 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Gift size={14} /> Prime
                  </button>
                  <button
                    onClick={() => handleEmpPayment(emp, 'salaire')}
                    className="py-2 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <CheckCircle size={14} /> Payer
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
