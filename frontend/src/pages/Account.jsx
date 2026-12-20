import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
    FiUser, FiKey, FiLogOut, FiEdit3,
    FiSave, FiX, FiPlus, FiTrash2, FiLock
} from 'react-icons/fi';
import { useTranslation } from "react-i18next";
import API_BASE from "../utils/api";
import { clientService } from "../service/clientService";
import { productService } from "../service/productService";
import Swal from "sweetalert2";
import EmployeCreditModal from '../components/EmployeCreditModal';


const Account = () => {
    const [user, setUser] = useState(null);
    const [editingUser, setEditingUser] = useState(false);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState('success');
    const [passwordLoading, setPasswordLoading] = useState(false);

    // 🔹 Employees
    const [employes, setEmployes] = useState([]);
    const [newEmploye, setNewEmploye] = useState({ username: '', password: '', vente_stock: 0, achat_produit: 0, hide_benefit: 0, telephone: '' });
    const [editingEmployeId, setEditingEmployeId] = useState(null);
    const [loadingEmployes, setLoadingEmployes] = useState(false);
    const [selectedEmploye, setSelectedEmploye] = useState(null);
    const [isCreditModalOpen, setIsCreditModalOpen] = useState(false);

    // 🔹 Change employee password
    const [empPasswordModal, setEmpPasswordModal] = useState(null); // { id, username }
    const [empNewPassword, setEmpNewPassword] = useState('');
    const [empConfirmPassword, setEmpConfirmPassword] = useState('');
    const [empPasswordLoading, setEmpPasswordLoading] = useState(false);

    // 🔹 Password update for admin
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const token = localStorage.getItem('token');
    const { t } = useTranslation();

    useEffect(() => {
        if (!token) {
            window.location.href = '/';
            return;
        }

        const fetchUserData = async () => {
            try {
                const userRes = await axios.get(API_BASE + '/api/me', {
                    headers: { Authorization: `Bearer ${token}` }
                });

                setUser(userRes.data);
                setUsername(userRes.data.username);

                // Fetch employees if admin
                if (userRes.data.role === 'admin') {
                    fetchEmployes();
                }
            } catch (err) {
                console.error('Error fetching user data:', err);
                if (err.response?.status === 401) {
                    localStorage.removeItem('token');
                    window.location.href = '/';
                } else {
                    showMessage(t("error_loading_user_data"), 'error');
                }
            }
        };

        fetchUserData();
    }, [token]);

    const fetchEmployes = async () => {
        setLoadingEmployes(true);
        try {
            const res = await axios.get(API_BASE + '/api/employes', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setEmployes(res.data);
        } catch (err) {
            console.error('Error fetching employes:', err);
            showMessage(t("error_loading_employees"), 'error');
        } finally {
            setLoadingEmployes(false);
        }
    };

    const showMessage = (msg, type = 'success') => {
        setMessage(msg);
        setMessageType(type);
        setTimeout(() => setMessage(''), 5000);
    };

    const updateUser = async () => {
        try {
            await axios.put(`${API_BASE}/api/admin/users/${user.id}`, {
                username,
                password: password ? password : undefined
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            setUser(prev => ({ ...prev, username }));
            showMessage(t("info_updated_success"));
            setEditingUser(false);
            setPassword('');
        } catch (err) {
            console.error('Update error:', err);
            showMessage(err.response?.data?.message || t("error_updating"), 'error');
        }
    };

    // 🔹 Update Admin Password
    const updateAdminPassword = async () => {
        if (newPassword !== confirmPassword) {
            showMessage(t("passwords_do_not_match"), 'error');
            return;
        }

        if (newPassword.length < 6) {
            showMessage(t("password_min_length"), 'error');
            return;
        }

        setPasswordLoading(true);
        try {
            await axios.put(`${API_BASE}/api/admin/users/${user.id}`, {
                username: user.username, // Keep the same username
                password: newPassword
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            showMessage(t("password_updated_success"));
            setShowPasswordModal(false);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err) {
            console.error('Password update error:', err);
            showMessage(err.response?.data?.message || t("error_updating_password"), 'error');
        } finally {
            setPasswordLoading(false);
        }
    };

    // 🔹 CRUD Employees
    const addEmploye = async () => {
        if (!newEmploye.username || !newEmploye.password) {
            showMessage(t("fill_all_fields"), 'error');
            return;
        }

        try {
            await axios.post(API_BASE + '/api/employes/register', newEmploye, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showMessage(t("employee_added_success"));
            setNewEmploye({ username: '', password: '', vente_stock: 0, achat_produit: 0, hide_benefit: 0, telephone: '' });
            fetchEmployes();
        } catch (err) {
            console.error('Add employe error:', err);
            showMessage(t("error_adding_employee"), 'error');
        }
    };

    const updateEmploye = async (employe) => {
        try {
            await axios.put(`${API_BASE}/api/employes/${employe.id}`, employe, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showMessage(t("employee_updated_success"));
            setEditingEmployeId(null);
            fetchEmployes();
        } catch (err) {
            console.error('Update employe error:', err);
            showMessage(t("error_updating_employee"), 'error');
        }
    };

    const deleteEmploye = async (id) => {
        if (!window.confirm(t("confirm_delete_employee"))) return;
        try {
            await axios.delete(`${API_BASE}/api/employes/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showMessage(t("employee_deleted"));
            fetchEmployes();
        } catch (err) {
            console.error('Delete employe error:', err);
            showMessage(t("error_deleting_employee"), 'error');
        }
    };

    const openCreditModal = (employe) => {
        setSelectedEmploye(employe);
        setIsCreditModalOpen(true);
    };

    const openEmpPasswordModal = (emp) => {
        setEmpPasswordModal({ id: emp.id, username: emp.username });
        setEmpNewPassword('');
        setEmpConfirmPassword('');
    };

    const changeEmployePassword = async () => {
        if (!empNewPassword || empNewPassword.length < 4) {
            showMessage('Le mot de passe doit contenir au moins 4 caractères', 'error');
            return;
        }
        if (empNewPassword !== empConfirmPassword) {
            showMessage('Les mots de passe ne correspondent pas', 'error');
            return;
        }
        setEmpPasswordLoading(true);
        try {
            await axios.put(`${API_BASE}/api/employes/${empPasswordModal.id}`, {
                username: empPasswordModal.username,
                password: empNewPassword
            }, { headers: { Authorization: `Bearer ${token}` } });
            showMessage(`Mot de passe de ${empPasswordModal.username} mis à jour`);
            setEmpPasswordModal(null);
            setEmpNewPassword('');
            setEmpConfirmPassword('');
        } catch (err) {
            showMessage(err.response?.data?.message || 'Erreur lors de la mise à jour', 'error');
        } finally {
            setEmpPasswordLoading(false);
        }
    };

    if (!user) {
        return (
            <div className="flex justify-center items-center h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    return (
        <div className="p-4 md:p-8 bg-[#f8fafc] min-h-screen font-sans">
            <div className="max-w-7xl mx-auto">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{t("my_account")}</h1>
                        <p className="text-slate-500 mt-1">{t("manage_your_profile_and_team") || "Gérez votre profil et votre équipe"}</p>
                    </div>
                    <button
                        onClick={() => {
                            localStorage.removeItem('token');
                            window.location.href = '/';
                        }}
                        className="flex items-center gap-2 px-5 py-2.5 bg-rose-50 text-rose-600 rounded-xl hover:bg-rose-100 transition-all border border-rose-100 font-semibold"
                    >
                        <FiLogOut size={18} /> {t("logout")}
                    </button>
                </div>

                {/* Message Alert */}
                {message && (
                    <div className={`mb-8 p-4 rounded-xl flex items-center gap-3 shadow-sm animate-in fade-in slide-in-from-top-4 duration-300 ${messageType === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' : 'bg-rose-50 text-rose-800 border border-rose-100'}`}>
                        <div className={`w-2 h-2 rounded-full ${messageType === 'success' ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
                        <span className="font-medium">{message}</span>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Profile & Settings */}
                    <div className="lg:col-span-1 space-y-8">
                        {/* Profile Section */}
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
                                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                    <FiUser className="text-blue-600" /> {t("profile")}
                                </h2>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* Username */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{t("username")}</label>
                                    <div className="flex gap-2">
                                        {editingUser ? (
                                            <input
                                                value={username}
                                                onChange={e => setUsername(e.target.value)}
                                                className="w-full bg-slate-50 border border-slate-200 px-4 py-2 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                                                placeholder={t("username_placeholder")}
                                            />
                                        ) : (
                                            <div className="w-full px-4 py-2 bg-slate-50 rounded-xl border border-transparent font-semibold text-slate-700">
                                                {username}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Role */}
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{t("role")}</label>
                                    <div className="w-full px-4 py-2 bg-blue-50 text-blue-700 rounded-xl border border-blue-100 font-bold inline-flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                        {user.role}
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="pt-4 space-y-3">
                                    <button
                                        onClick={editingUser ? updateUser : () => setEditingUser(true)}
                                        className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold transition-all ${editingUser
                                                ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                            }`}
                                    >
                                        {editingUser ? <FiSave size={18} /> : <FiEdit3 size={18} />}
                                        {editingUser ? t("save") : t("edit_profile")}
                                    </button>

                                    {editingUser && (
                                        <button
                                            onClick={() => {
                                                setEditingUser(false);
                                                setUsername(user.username);
                                                setPassword('');
                                            }}
                                            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 font-bold transition-all"
                                        >
                                            <FiX size={18} /> {t("cancel")}
                                        </button>
                                    )}

                                    <button
                                        onClick={() => setShowPasswordModal(true)}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 font-bold transition-all border border-indigo-100"
                                    >
                                        <FiLock size={18} /> {t("change_password")}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Maintenance Section */}
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                            <h3 className="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2">
                                <FiTrash2 className="text-amber-500" /> {t("maintenance") || "Maintenance"}
                            </h3>
                            <p className="text-sm text-slate-500 mb-6 leading-relaxed">
                                {t("clear_cache_description") || "Si vous remarquez des données incorrectes ou des problèmes d'affichage, vous pouvez vider le cache local de l'application."}
                            </p>
                            <button
                                onClick={async () => {
                                    const result = await Swal.fire({
                                        title: t("confirm_clear_cache_title") || "Vider le cache ?",
                                        text: t("confirm_clear_cache_text") || "Cela rechargera les données depuis le serveur. Vos paniers en cours seront conservés.",
                                        icon: 'warning',
                                        showCancelButton: true,
                                        confirmButtonText: t("yes_clear") || "Oui, vider",
                                        cancelButtonText: t("cancel") || "Annuler",
                                        confirmButtonColor: '#3085d6',
                                        cancelButtonColor: '#d33',
                                        background: '#fff',
                                        borderRadius: '16px'
                                    });

                                    if (result.isConfirmed) {
                                        clientService.clearCache();
                                        productService.clearCache();

                                        await Swal.fire({
                                            title: t("cache_cleared") || "Cache vidé",
                                            text: t("cache_cleared_success") || "Le cache a été vidé avec succès.",
                                            icon: 'success',
                                            timer: 2000,
                                            showConfirmButton: false,
                                            background: '#fff',
                                            borderRadius: '16px'
                                        });

                                        window.location.reload();
                                    }
                                }}
                                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-amber-50 text-amber-700 rounded-xl hover:bg-amber-100 font-bold transition-all border border-amber-100"
                            >
                                <FiTrash2 size={18} /> {t("clear_app_cache") || "Vider le cache"}
                            </button>
                        </div>
                    </div>

                    {/* Right Column: Employee Management */}
                    <div className="lg:col-span-2 space-y-8">
                        {user.role === 'admin' && (
                            <>

                                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                                    <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                                        <h2 className="text-lg font-bold text-slate-800">{t("employee_management")}</h2>
                                    </div>

                                    <div className="p-6">
                                        {/* Add Employee Form */}
                                        <div className="bg-slate-50 rounded-2xl p-6 mb-8 border border-slate-200">
                                            <h3 className="text-sm font-bold text-slate-700 mb-4 uppercase tracking-wider">{t("add_new_employee") || "Ajouter un employé"}</h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-slate-400 ml-1">{t("username")}</label>
                                                    <input
                                                        placeholder={t("username_placeholder")}
                                                        value={newEmploye.username}
                                                        onChange={e => setNewEmploye({ ...newEmploye, username: e.target.value })}
                                                        className="w-full bg-white border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-slate-400 ml-1">{t("password")}</label>
                                                    <input
                                                        placeholder={t("password_placeholder")}
                                                        type="password"
                                                        value={newEmploye.password}
                                                        onChange={e => setNewEmploye({ ...newEmploye, password: e.target.value })}
                                                        className="w-full bg-white border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                                    />
                                                </div>
                                                <div className="space-y-1">
                                                    <label className="text-xs font-bold text-slate-400 ml-1">{t("telephone")}</label>
                                                    <input
                                                        placeholder="Ex: 0550..."
                                                        value={newEmploye.telephone}
                                                        onChange={e => setNewEmploye({ ...newEmploye, telephone: e.target.value })}
                                                        className="w-full bg-white border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
                                                <label className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
                                                    <input
                                                        type="checkbox"
                                                        checked={newEmploye.vente_stock}
                                                        onChange={e => setNewEmploye({ ...newEmploye, vente_stock: e.target.checked ? 1 : 0 })}
                                                        className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <span className="text-sm font-semibold text-slate-700">{t("sale_stock")}</span>
                                                </label>
                                                <label className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
                                                    <input
                                                        type="checkbox"
                                                        checked={newEmploye.achat_produit}
                                                        onChange={e => setNewEmploye({ ...newEmploye, achat_produit: e.target.checked ? 1 : 0 })}
                                                        className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <span className="text-sm font-semibold text-slate-700">{t("purchase_product")}</span>
                                                </label>
                                                <label className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors">
                                                    <input
                                                        type="checkbox"
                                                        checked={newEmploye.hide_benefit}
                                                        onChange={e => setNewEmploye({ ...newEmploye, hide_benefit: e.target.checked ? 1 : 0 })}
                                                        className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <span className="text-sm font-semibold text-slate-700">Cacher Bénéfices</span>
                                                </label>
                                            </div>

                                            <button
                                                onClick={addEmploye}
                                                className="mt-6 w-full flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-all font-bold shadow-lg shadow-slate-200"
                                            >
                                                <FiPlus size={20} /> {t("add_employee")}
                                            </button>
                                        </div>

                                        {/* Employee Table */}
                                        {loadingEmployes ? (
                                            <div className="flex justify-center py-12">
                                                <div className="animate-spin rounded-full h-10 w-10 border-4 border-slate-200 border-t-blue-600"></div>
                                            </div>
                                        ) : (
                                            <div className="overflow-x-auto -mx-6">
                                                <table className="w-full text-left">
                                                    <thead>
                                                        <tr className="bg-slate-50 border-y border-slate-100">
                                                            <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">{t("username")}</th>
                                                            <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">{t("telephone")}</th>

                                                            <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">{t("permissions") || "Permissions"}</th>
                                                            <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider text-center">{t("actions")}</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-50">
                                                        {employes.map(emp => (
                                                            <tr key={emp.id} className="group hover:bg-slate-50/80 transition-colors">
                                                                <td className="px-6 py-4">
                                                                    {editingEmployeId === emp.id ? (
                                                                        <input
                                                                            value={emp.username}
                                                                            onChange={e => setEmployes(employes.map(x => x.id === emp.id ? { ...x, username: e.target.value } : x))}
                                                                            className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold"
                                                                        />
                                                                    ) : (
                                                                        <span className="font-bold text-slate-700">{emp.username}</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-6 py-4 text-slate-500 font-medium">
                                                                    {editingEmployeId === emp.id ? (
                                                                        <input
                                                                            value={emp.telephone || ''}
                                                                            onChange={e => setEmployes(employes.map(x => x.id === emp.id ? { ...x, telephone: e.target.value } : x))}
                                                                            className="w-full bg-white border border-slate-200 px-3 py-1.5 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/20"
                                                                        />
                                                                    ) : (
                                                                        emp.telephone || '-'
                                                                    )}
                                                                </td>

                                                                <td className="px-6 py-4">
                                                                    <div className="flex justify-center gap-2">
                                                                        <div title={t("sale_stock")} className={`w-3 h-3 rounded-full ${emp.vente_stock ? 'bg-blue-500' : 'bg-slate-200'}`}></div>
                                                                        <div title={t("purchase_product")} className={`w-3 h-3 rounded-full ${emp.achat_produit ? 'bg-purple-500' : 'bg-slate-200'}`}></div>
                                                                        <div title="Cacher Bénéfices" className={`w-3 h-3 rounded-full ${emp.hide_benefit ? 'bg-orange-500' : 'bg-slate-200'}`}></div>
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4">
                                                                    <div className="flex gap-2 justify-center lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                                                                        {editingEmployeId === emp.id ? (
                                                                            <>
                                                                                <button onClick={() => updateEmploye(emp)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"><FiSave size={18} /></button>
                                                                                <button onClick={() => setEditingEmployeId(null)} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors"><FiX size={18} /></button>
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <button onClick={() => setEditingEmployeId(emp.id)} title={t("edit")} className="p-2.5 bg-slate-50 text-slate-600 hover:bg-slate-200 rounded-xl transition-all"><FiEdit3 size={18} /></button>
                                                                                <button onClick={() => openEmpPasswordModal(emp)} title="Changer le mot de passe" className="p-2.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white rounded-xl transition-all"><FiLock size={18} /></button>
                                                                                <button onClick={() => deleteEmploye(emp.id)} title={t("delete")} className="p-2.5 bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white rounded-xl transition-all"><FiTrash2 size={18} /></button>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Password Update Modal */}
                {showPasswordModal && (
                    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 animate-in zoom-in-95 duration-200">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-xl font-black text-slate-800">{t("change_password")}</h3>
                                <button
                                    onClick={() => {
                                        setShowPasswordModal(false);
                                        setNewPassword('');
                                        setConfirmPassword('');
                                    }}
                                    className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                                >
                                    <FiX size={24} />
                                </button>
                            </div>

                            <div className="space-y-5">
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                        {t("new_password")}
                                    </label>
                                    <input
                                        type="password"
                                        value={newPassword}
                                        onChange={e => setNewPassword(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono"
                                        placeholder="••••••••"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                        {t("confirm_password")}
                                    </label>
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={e => setConfirmPassword(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono"
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-4 mt-8">
                                <button
                                    onClick={() => {
                                        setShowPasswordModal(false);
                                        setNewPassword('');
                                        setConfirmPassword('');
                                    }}
                                    className="flex-1 px-6 py-3 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 font-bold transition-all"
                                >
                                    {t("cancel")}
                                </button>
                                <button
                                    onClick={updateAdminPassword}
                                    disabled={passwordLoading || !newPassword || !confirmPassword}
                                    className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-bold transition-all shadow-lg shadow-blue-200"
                                >
                                    {passwordLoading ? t("updating") : t("update_password")}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Employee Password Modal */}
                {empPasswordModal && (
                    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
                        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md p-8 animate-in zoom-in-95 duration-200">
                            <div className="flex justify-between items-center mb-2">
                                <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                                    <FiLock className="text-indigo-600" />
                                    Changer le mot de passe
                                </h3>
                                <button
                                    onClick={() => setEmpPasswordModal(null)}
                                    className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                                >
                                    <FiX size={24} />
                                </button>
                            </div>
                            <p className="text-sm text-slate-500 mb-6">
                                Employé : <span className="font-bold text-slate-700">{empPasswordModal.username}</span>
                            </p>

                            <div className="space-y-5">
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                        Nouveau mot de passe
                                    </label>
                                    <input
                                        type="password"
                                        value={empNewPassword}
                                        onChange={e => setEmpNewPassword(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono"
                                        placeholder="••••••••"
                                        autoFocus
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                                        Confirmer le mot de passe
                                    </label>
                                    <input
                                        type="password"
                                        value={empConfirmPassword}
                                        onChange={e => setEmpConfirmPassword(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && changeEmployePassword()}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono"
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-4 mt-8">
                                <button
                                    onClick={() => setEmpPasswordModal(null)}
                                    className="flex-1 px-6 py-3 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 font-bold transition-all"
                                >
                                    Annuler
                                </button>
                                <button
                                    onClick={changeEmployePassword}
                                    disabled={empPasswordLoading || !empNewPassword || !empConfirmPassword}
                                    className="flex-1 px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-bold transition-all shadow-lg shadow-indigo-200"
                                >
                                    {empPasswordLoading ? 'Mise à jour...' : 'Mettre à jour'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <EmployeCreditModal
                    isOpen={isCreditModalOpen}
                    onClose={() => {
                        setIsCreditModalOpen(false);
                        setSelectedEmploye(null);
                    }}
                    employe={selectedEmploye}
                    onUpdate={fetchEmployes}
                />
            </div>
        </div>
    );
};

export default Account;