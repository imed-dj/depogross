import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ReceiptText,
  Store,
  UserCheck,
  Plus,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  Gift,
  Banknote,
  History,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api/client';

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
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('depenses'); // depenses | loyer | employes
  const [feedback, setFeedback] = useState(null);

  // --- Dépenses state ---
  const [depenses, setDepenses] = useState([]);
  const [depensesTotal, setDepensesTotal] = useState(0);
  const [depLoading, setDepLoading] = useState(false);
  const [titre, setTitre] = useState('');
  const [categorie, setCategorie] = useState('Fournitures');
  const [montant, setMontant] = useState('');
  const [dateDepense, setDateDepense] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');

  // --- Loyer state ---
  const [loyerConfig, setLoyerConfig] = useState({
    montant_mensuel: 0,
    jour_echeance: 1,
    derniere_date_paye: '',
    note: 'Loyer du magasin',
  });
  const [loyerHistory, setLoyerHistory] = useState([]);
  const [loyerSaving, setLoyerSaving] = useState(false);

  // --- Employés (Salariés) state ---
  const [employees, setEmployees] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [empForm, setEmpForm] = useState({
    nom: '',
    poste: '',
    telephone: '',
    salaire_mensuel: '',
    jour_paye: 1,
  });

  // Payment modal for an employee
  const [payModal, setPayModal] = useState(null); // { emp, type: 'avance'|'prime'|'salaire' }
  const [payMontant, setPayMontant] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState('');

  // History modal for an employee
  const [empHistoryModal, setEmpHistoryModal] = useState(null); // { emp, list }

  const showMsg = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadDepenses = async () => {
    setDepLoading(true);
    try {
      const { data } = await api.get('/api/depenses', { params: { month: selectedMonth } });
      setDepenses(data.depenses || []);
      setDepensesTotal(Number(data.total || 0));
    } catch (err) {
      console.error(err);
    } finally {
      setDepLoading(false);
    }
  };

  const loadLoyer = async () => {
    try {
      const { data } = await api.get('/api/depenses/loyer');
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
      console.error(err);
    }
  };

  const loadPersonnel = async () => {
    try {
      const { data } = await api.get('/api/depenses/personnel', {
        params: { month: selectedMonth },
      });
      setEmployees(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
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
      await api.post('/api/depenses', {
        titre: titre.trim(),
        categorie,
        montant: Number(montant),
        date_depense: dateDepense,
        description: description.trim() || null,
      });
      setTitre('');
      setMontant('');
      setDescription('');
      showMsg('success', t('Décaissement enregistré !'));
      loadDepenses();
    } catch (err) {
      showMsg('error', err.response?.data?.error || 'Erreur enregistrement');
    }
  };

  const handleDeleteDepense = async (id) => {
    try {
      await api.delete(`/api/depenses/${id}`);
      loadDepenses();
    } catch (err) {
      showMsg('error', 'Erreur suppression');
    }
  };

  const handleSaveLoyer = async (e) => {
    e.preventDefault();
    setLoyerSaving(true);
    try {
      await api.put('/api/depenses/loyer', loyerConfig);
      showMsg('success', t('Configuration loyer enregistrée !'));
      loadLoyer();
    } catch (err) {
      showMsg('error', 'Erreur sauvegarde loyer');
    } finally {
      setLoyerSaving(false);
    }
  };

  const handlePayerLoyer = async () => {
    if (!loyerConfig.montant_mensuel || Number(loyerConfig.montant_mensuel) <= 0) {
      showMsg('error', 'Veuillez définir le montant du loyer');
      return;
    }
    try {
      await api.post('/api/depenses/loyer/payer', {
        montant: Number(loyerConfig.montant_mensuel),
        date_paiement: new Date().toISOString().slice(0, 10),
        note: loyerConfig.note || 'Loyer du magasin',
      });
      showMsg('success', t('Loyer payé et marqué en décaissement !'));
      loadLoyer();
      loadDepenses();
    } catch (err) {
      showMsg('error', 'Erreur paiement loyer');
    }
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    if (!empForm.nom.trim()) return;
    try {
      await api.post('/api/depenses/personnel', {
        ...empForm,
        salaire_mensuel: Number(empForm.salaire_mensuel) || 0,
        jour_paye: Number(empForm.jour_paye) || 1,
      });
      setEmpForm({ nom: '', poste: '', telephone: '', salaire_mensuel: '', jour_paye: 1 });
      setShowAddEmp(false);
      showMsg('success', t('Employé ajouté !'));
      loadPersonnel();
    } catch (err) {
      showMsg('error', err.response?.data?.error || 'Erreur ajout employé');
    }
  };

  const openPayModal = (emp, type) => {
    setPayModal({ emp, type });
    setPayMontant(type === 'salaire' ? String(emp.reste_a_payer || emp.salaire_mensuel || '') : '');
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNote('');
  };

  const handleSubmitEmpPayment = async (e) => {
    e.preventDefault();
    if (!payModal || !payMontant || Number(payMontant) <= 0) return;
    try {
      await api.post(`/api/depenses/personnel/${payModal.emp.id}/paiements`, {
        type: payModal.type,
        montant: Number(payMontant),
        date_paiement: payDate,
        note: payNote.trim(),
      });
      setPayModal(null);
      showMsg('success', t('Paiement employé enregistré !'));
      loadPersonnel();
      loadDepenses();
    } catch (err) {
      showMsg('error', err.response?.data?.error || 'Erreur paiement');
    }
  };

  const openEmpHistory = async (emp) => {
    try {
      const { data } = await api.get(`/api/depenses/personnel/${emp.id}/paiements`);
      setEmpHistoryModal({ emp, list: Array.isArray(data) ? data : [] });
    } catch (err) {
      showMsg('error', 'Erreur chargement historique');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {t('Dépenses')} • المصاريف
          </h2>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-0.5">
            {t('Décaissements, Loyer & Employés')}
          </p>
        </div>
        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-black text-slate-700 dark:text-slate-200"
        />
      </div>

      {/* Feedback */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`p-3.5 rounded-2xl flex items-center gap-2 text-xs font-bold ${
              feedback.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/20'
                : 'bg-rose-500/15 text-rose-500 border border-rose-500/20'
            }`}
          >
            {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{feedback.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-2xl">
        {[
          { id: 'depenses', label: t('Dépenses'), icon: ReceiptText },
          { id: 'loyer', label: t('Loyer'), icon: Store },
          { id: 'employes', label: t('Employés'), icon: UserCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`py-2.5 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                active
                  ? 'bg-white dark:bg-slate-900 text-sky-500 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DEPENSES / DECAISSEMENTS */}
      {activeTab === 'depenses' && (
        <div className="space-y-4">
          <div className="card-mobile p-4 flex items-center justify-between">
            <span className="text-xs font-black uppercase text-slate-400">
              {t('Total décaissements')} ({selectedMonth})
            </span>
            <span className="text-xl font-black text-rose-500">{formatDA(depensesTotal)}</span>
          </div>

          <form onSubmit={handleAddDepense} className="card-mobile p-4 space-y-3">
            <p className="text-xs font-black uppercase tracking-wider text-slate-400">
              {t('Nouveau décaissement')}
            </p>

            {/* Quick Presets (Sachet, Scotch, etc.) */}
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTitre(p.label);
                    setCategorie(p.cat);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-all ${
                    titre === p.label
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                placeholder="Ex: Sachet, Scotch, Café..."
                className="px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold outline-none"
              />
              <input
                type="number"
                required
                min="1"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                placeholder="Montant (DA)"
                className="px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-black outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={categorie}
                onChange={(e) => setCategorie(e.target.value)}
                className="px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold outline-none"
              >
                <option value="Fournitures">Fournitures (Sachet, Scotch...)</option>
                <option value="Transport">Transport</option>
                <option value="Factures">Factures (Électricité, Eau, Internet)</option>
                <option value="Entretien">Entretien</option>
                <option value="Loyer">Loyer</option>
                <option value="Salaires">Salaires</option>
                <option value="Autre">Autre</option>
              </select>
              <input
                type="date"
                value={dateDepense}
                onChange={(e) => setDateDepense(e.target.value)}
                className="px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold outline-none"
              />
            </div>

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Note optionnelle..."
              className="w-full px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold outline-none"
            />

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-black text-sm shadow-lg shadow-rose-500/20 flex items-center justify-center gap-2"
            >
              <Plus size={16} />
              <span>{t('Marquer décaissement')}</span>
            </button>
          </form>

          {depLoading ? (
            <div className="py-8 flex justify-center">
              <Loader2 size={24} className="animate-spin text-sky-500" />
            </div>
          ) : (
            <div className="space-y-2">
              {depenses.map((d) => (
                <div
                  key={d.id}
                  className="card-mobile p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {d.titre}
                    </p>
                    <p className="text-[11px] font-bold text-slate-400">
                      {d.categorie} •{' '}
                      {d.date_depense ? new Date(d.date_depense).toLocaleDateString('fr-FR') : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-black text-rose-500">
                      -{formatDA(d.montant)}
                    </span>
                    <button
                      onClick={() => handleDeleteDepense(d.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LOYER MAGASIN */}
      {activeTab === 'loyer' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveLoyer} className="card-mobile p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {t('Loyer du magasin')}
              </h3>
              {loyerConfig.derniere_date_paye && (
                <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-500 text-[10px] font-black">
                  Dernier: {loyerConfig.derniere_date_paye}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                  Somme mensuelle (DA)
                </label>
                <input
                  type="number"
                  value={loyerConfig.montant_mensuel}
                  onChange={(e) =>
                    setLoyerConfig({ ...loyerConfig, montant_mensuel: e.target.value })
                  }
                  className="w-full px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-black outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                  Jour de paye (1-31)
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={loyerConfig.jour_echeance}
                  onChange={(e) =>
                    setLoyerConfig({ ...loyerConfig, jour_echeance: e.target.value })
                  }
                  className="w-full px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-black outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="submit"
                disabled={loyerSaving}
                className="py-3 rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-white font-black text-xs"
              >
                Enregistrer config
              </button>
              <button
                type="button"
                onClick={handlePayerLoyer}
                className="py-3 rounded-2xl bg-sky-500 text-white font-black text-xs shadow-lg shadow-sky-500/25"
              >
                Payer le loyer ({formatDA(loyerConfig.montant_mensuel)})
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {loyerHistory.map((h) => (
              <div key={h.id} className="card-mobile p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-black text-slate-900 dark:text-white">{h.titre}</p>
                  <p className="text-[11px] font-bold text-slate-400">
                    {h.date_depense ? new Date(h.date_depense).toLocaleDateString('fr-FR') : ''}
                  </p>
                </div>
                <span className="text-sm font-black text-rose-500">-{formatDA(h.montant)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: EMPLOYES (SALARIES) & PAYE / AVANCES / PRIMES */}
      {activeTab === 'employes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-400">
              {employees.length} {t('Employés')} (Paye par défaut: 1er du mois)
            </p>
            <button
              onClick={() => setShowAddEmp(!showAddEmp)}
              className="px-3.5 py-2 rounded-xl bg-sky-500 text-white text-xs font-black flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>Ajouter employé</span>
            </button>
          </div>

          {showAddEmp && (
            <form onSubmit={handleAddEmployee} className="card-mobile p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={empForm.nom}
                  onChange={(e) => setEmpForm({ ...empForm, nom: e.target.value })}
                  placeholder="Nom de l'employé"
                  className="px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold outline-none"
                />
                <input
                  type="text"
                  value={empForm.poste}
                  onChange={(e) => setEmpForm({ ...empForm, poste: e.target.value })}
                  placeholder="Poste (ex: Magasinier, Chauffeur)"
                  className="px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold outline-none"
                />
                <input
                  type="tel"
                  value={empForm.telephone}
                  onChange={(e) => setEmpForm({ ...empForm, telephone: e.target.value })}
                  placeholder="Téléphone"
                  className="px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold outline-none"
                />
                <input
                  type="number"
                  required
                  value={empForm.salaire_mensuel}
                  onChange={(e) => setEmpForm({ ...empForm, salaire_mensuel: e.target.value })}
                  placeholder="Salaire mensuel (DA)"
                  className="px-3.5 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-black outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1">
                  Jour de paye (par défaut 1 = 1er du mois)
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={empForm.jour_paye}
                  onChange={(e) => setEmpForm({ ...empForm, jour_paye: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm font-black outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-sky-500 text-white font-black text-xs"
              >
                Enregistrer employé
              </button>
            </form>
          )}

          <div className="space-y-3">
            {employees.map((emp) => (
              <div key={emp.id} className="card-mobile p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-black text-slate-900 dark:text-white">
                      {emp.nom}
                    </h4>
                    <p className="text-xs font-bold text-slate-400">
                      {emp.poste || 'Employé'} •{' '}
                      <span className="text-sky-500">
                        <Calendar size={11} className="inline mr-1" />
                        Paye le {emp.jour_paye || 1} du mois
                      </span>
                    </p>
                  </div>
                  <button
                    onClick={() => openEmpHistory(emp)}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500"
                    title="Historique"
                  >
                    <History size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-2xl">
                  <div>
                    <p className="text-[9px] font-black uppercase text-slate-400">Salaire</p>
                    <p className="text-xs font-black text-slate-800 dark:text-white">
                      {formatDA(emp.salaire_mensuel)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black uppercase text-emerald-500">+ Primes</p>
                    <p className="text-xs font-black text-emerald-500">
                      {formatDA(emp.total_primes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black uppercase text-amber-500">- Avances</p>
                    <p className="text-xs font-black text-amber-500">
                      {formatDA(emp.total_avances)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black uppercase text-sky-500">Reste</p>
                    <p className="text-xs font-black text-sky-500">
                      {formatDA(emp.reste_a_payer)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => openPayModal(emp, 'avance')}
                    className="py-2.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-black flex items-center justify-center gap-1"
                  >
                    <Banknote size={14} />
                    <span>Avance</span>
                  </button>
                  <button
                    onClick={() => openPayModal(emp, 'prime')}
                    className="py-2.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-black flex items-center justify-center gap-1"
                  >
                    <Gift size={14} />
                    <span>Prime</span>
                  </button>
                  <button
                    onClick={() => openPayModal(emp, 'salaire')}
                    className="py-2.5 rounded-xl bg-sky-500 text-white text-xs font-black flex items-center justify-center gap-1"
                  >
                    <CheckCircle2 size={14} />
                    <span>Payer</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Paiement Employé (Avance / Prime / Salaire) */}
      <AnimatePresence>
        {payModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <motion.form
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onSubmit={handleSubmitEmpPayment}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900 dark:text-white uppercase">
                  {payModal.type} • {payModal.emp.nom}
                </h3>
                <button
                  type="button"
                  onClick={() => setPayModal(null)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800"
                >
                  <X size={16} />
                </button>
              </div>

              <input
                type="number"
                required
                min="1"
                value={payMontant}
                onChange={(e) => setPayMontant(e.target.value)}
                placeholder="Montant (DA)"
                className="w-full px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-base font-black outline-none"
              />
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-bold outline-none"
              />
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Note (ex: Avance avant le 1er...)"
                className="w-full px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold outline-none"
              />

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-sky-500 text-white font-black text-sm"
              >
                Confirmer le versement
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Modal Historique Employé */}
      <AnimatePresence>
        {empHistoryModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-5 space-y-4 shadow-2xl max-h-[80vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Historique • {empHistoryModal.emp.nom}
                </h3>
                <button
                  onClick={() => setEmpHistoryModal(null)}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-2">
                {empHistoryModal.list.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">Aucun versement</p>
                ) : (
                  empHistoryModal.list.map((p) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs font-bold"
                    >
                      <div>
                        <span className="uppercase font-black text-sky-500">{p.type}</span>
                        <p className="text-slate-400">
                          {p.date_paiement
                            ? new Date(p.date_paiement).toLocaleDateString('fr-FR')
                            : ''}{' '}
                          {p.note ? `• ${p.note}` : ''}
                        </p>
                      </div>
                      <span className="font-black text-slate-900 dark:text-white">
                        {formatDA(p.montant)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
