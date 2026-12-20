import { useState, useEffect } from "react";
import Sidebar from '../components/Sidebar';
import {
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
} from "../api/produitApi";
import Swal from "sweetalert2";
import {
    Plus,
    Edit,
    Trash2,
    X,
    Save,
    Tag,
    Search,
    RefreshCw,
} from "lucide-react";
import { useTranslation } from "react-i18next";

export default function CategoryPage() {
    const [categories, setCategories] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [showForm, setShowForm] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [formData, setFormData] = useState({
        name: "",
        description: "",
    });

    const { t } = useTranslation();

    // Charger les catégories
    const loadCategories = async () => {
        try {
            setIsLoading(true);
            const categoriesData = await fetchCategories();
            setCategories(categoriesData);
        } catch (error) {
            console.error("Error loading categories:", error);
            Swal.fire(t("error"), t("error_loading_categories"), "error");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadCategories();
    }, []);

    // Filtrer les catégories
    const filteredCategories = categories.filter((category) =>
        category.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // Gérer les changements de formulaire
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    // Soumettre le formulaire (créer ou modifier)
    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (editingCategory) {
                // Modification
                await updateCategory(editingCategory.id, formData);
                Swal.fire(t("success"), t("category_updated"), "success");
            } else {
                // Création
                await createCategory(formData);
                Swal.fire(t("success"), t("category_created"), "success");
            }

            // Réinitialiser le formulaire et recharger les données
            setFormData({ name: "", description: "" });
            setEditingCategory(null);
            setShowForm(false);
            loadCategories();
        } catch (error) {
            console.error("Error saving category:", error);
            const message = error.response?.data?.message || error.response?.data?.error || t("error_operation");
            Swal.fire(t("error"), message, "error");
        }
    };

    // Modifier une catégorie
    const handleEdit = (category) => {
        setEditingCategory(category);
        setFormData({
            name: category.name,
            description: category.description || "",
        });
        setShowForm(true);
    };

    // Supprimer une catégorie
    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: t("confirm_delete_category"),
            text: t("delete_category_warning"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: t("yes_delete"),
            cancelButtonText: t("cancel"),
            confirmButtonColor: "#dc2626",
        });

        if (result.isConfirmed) {
            try {
                await deleteCategory(id);
                Swal.fire(t("deleted"), t("category_deleted"), "success");
                loadCategories();
            } catch (error) {
                console.error("Error deleting category:", error);
                const message = error.response?.data?.message || error.response?.data?.error || t("error_deleting");
                Swal.fire(t("error"), message, "error");
            }
        }
    };

    // Annuler l'édition/création
    const handleCancel = () => {
        setFormData({ name: "", description: "" });
        setEditingCategory(null);
        setShowForm(false);
    };

    return (
        <div className="flex h-screen bg-gray-100">


            <div className="flex-1 p-6 max-w-4xl mx-auto overflow-auto">
                {/* Header */}
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">{t("category_management")}</h1>
                        <p className="text-gray-600">{t("category_management_description")}</p>
                    </div>

                    <div className="flex space-x-3">
                        <button
                            onClick={() => setShowForm(true)}
                            className="flex items-center bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
                        >
                            <Plus size={18} className="mr-2" />
                            {t("new_category")}
                        </button>

                        <button
                            onClick={loadCategories}
                            className="flex items-center bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg transition-colors"
                        >
                            <RefreshCw size={18} className="mr-2" />
                            {t("refresh")}
                        </button>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="relative mb-6">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={18} className="text-gray-400" />
                    </div>
                    <input
                        type="text"
                        placeholder={t("search_category_placeholder")}
                        className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* Categories List */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    {isLoading ? (
                        <div className="p-8 text-center">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                            <p className="mt-2 text-gray-600">{t("loading_categories")}</p>
                        </div>
                    ) : filteredCategories.length === 0 ? (
                        <div className="p-8 text-center">
                            <Tag size={48} className="mx-auto text-gray-400" />
                            <p className="mt-4 text-gray-600">
                                {searchTerm ? t("no_category_found") : t("no_category_created")}
                            </p>
                            {searchTerm && (
                                <button
                                    onClick={() => setSearchTerm("")}
                                    className="mt-2 text-blue-600 hover:text-blue-800"
                                >
                                    {t("show_all_categories")}
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {t("name")}
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {t("description")}
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {t("creation_date")}
                                    </th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {t("actions")}
                                    </th>
                                </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                {filteredCategories.map((category) => (
                                    <tr key={category.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">{category.name}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm text-gray-600 max-w-md truncate">
                                                {category.description || t("no_description")}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-gray-600">
                                                {new Date(category.created_at).toLocaleDateString()}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <div className="flex justify-end space-x-2">
                                                <button
                                                    onClick={() => handleEdit(category)}
                                                    className="text-indigo-600 hover:text-indigo-900 p-1 rounded-md hover:bg-indigo-50 transition-colors"
                                                    title={t("edit")}
                                                >
                                                    <Edit size={18} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(category.id)}
                                                    className="text-red-600 hover:text-red-900 p-1 rounded-md hover:bg-red-50 transition-colors"
                                                    title={t("delete")}
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Category Form Modal */}
                {showForm && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                        <div className="bg-white rounded-xl shadow-lg w-full max-w-md">
                            <div className="flex justify-between items-center p-6 border-b border-gray-200">
                                <h2 className="text-xl font-semibold text-gray-800">
                                    {editingCategory ? t("edit_category") : t("new_category")}
                                </h2>
                                <button
                                    onClick={handleCancel}
                                    className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition-colors"
                                >
                                    <X size={24} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="p-6 space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        {t("category_name")} *
                                    </label>
                                    <input
                                        type="text"
                                        name="name"
                                        placeholder={t("category_name_placeholder")}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        value={formData.name}
                                        onChange={handleInputChange}
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        {t("description")}
                                    </label>
                                    <textarea
                                        name="description"
                                        placeholder={t("category_description_placeholder")}
                                        rows={3}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        value={formData.description}
                                        onChange={handleInputChange}
                                    />
                                </div>

                                <div className="flex justify-end space-x-3 pt-4">
                                    <button
                                        type="button"
                                        onClick={handleCancel}
                                        className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                                    >
                                        {t("cancel")}
                                    </button>
                                    <button
                                        type="submit"
                                        className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                                    >
                                        <Save size={18} className="mr-2" />
                                        {editingCategory ? t("update") : t("create")}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}