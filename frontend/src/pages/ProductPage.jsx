import { useState, useMemo, useRef, useEffect } from "react";
import {
    fetchProduitsPaginated,
    createProduit,
    updateProduit,
    deleteProduit,
    generateCodeBarre,
    exportProduitsExcel,
    importProduitsExcel,
    toggleFavorite,
    changeCategory,
    fetchCategories
} from "../api/produitApi";
import { productService } from '../service/productService';
import Swal from "sweetalert2";
import {
    Search, Plus, Star, Edit, Trash2, X, Save, RotateCcw,
    Printer, Barcode, Image, Upload, Download, UploadCloud,
    Tag, RefreshCw, DollarSign, ChevronLeft, ChevronRight
} from "lucide-react";
import JsBarcode from "jsbarcode";
import { useTranslation } from "react-i18next";
import API_BASE from "../utils/api";


// Utility function for photo URLs
const getProductPhotoUrl = (photoPath) => {
    if (!photoPath) return null;
    let filename = photoPath;
    if (photoPath.includes('\\') || photoPath.includes('/')) {
        filename = photoPath.split('\\').pop().split('/').pop();
    }
    return `${API_BASE}/api/produits/uploads/${filename}?t=${Date.now()}`;
};

// Barcode Printing Component (keep the same)
const BarcodePrintModal = ({ product, onClose, onPrint }) => {
    const barcodeRef = useRef(null);
    const [copies, setCopies] = useState(1);
    const { t } = useTranslation();

    useEffect(() => {
        if (barcodeRef.current && product?.code_barre) {
            JsBarcode(barcodeRef.current, product.code_barre, {
                format: "CODE128",
                width: 2,
                height: 80,
                displayValue: true,
                fontOptions: "bold",
                fontSize: 16,
                margin: 10
            });
        }
    }, [product]);

    const handlePrint = () => {
        onPrint(copies);
    };

    if (!product) return null;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
                <div className="flex justify-between items-center p-4 border-b">
                    <h2 className="text-xl font-semibold">{t("print_barcode")}</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6">
                    <div className="mb-4">
                        <h3 className="font-medium text-lg mb-2">{product.nom}</h3>
                        <p className="text-gray-600">{t("code")}: {product.code_barre}</p>
                    </div>

                    <div className="flex justify-center mb-6 bg-white p-4 border rounded-lg">
                        <svg ref={barcodeRef} className="barcode" />
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm font-medium mb-2">
                            {t("number_of_copies")}:
                        </label>
                        <input
                            type="number"
                            min="1"
                            max="10"
                            value={copies}
                            onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-20 px-3 py-2 border rounded-md"
                        />
                    </div>

                    <div className="flex justify-end space-x-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                        >
                            {t("cancel")}
                        </button>
                        <button
                            onClick={handlePrint}
                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 flex items-center"
                        >
                            <Printer size={18} className="mr-2" />
                            {t("print")}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Price Label Print Modal
const PricePrintModal = ({ product, onClose, onPrint }) => {
    const [copies, setCopies] = useState(1);
    const [priceChoice, setPriceChoice] = useState('1');
    const { t } = useTranslation();

    if (!product) return null;

    const hasPrix2 = product.prix_vente_2 && parseFloat(product.prix_vente_2) > 0;
    const displayPrice = priceChoice === '2' && hasPrix2
        ? parseFloat(product.prix_vente_2).toFixed(2)
        : parseFloat(product.prix_vente).toFixed(2);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
                <div className="flex justify-between items-center p-4 border-b">
                    <h2 className="text-xl font-semibold">🏷️ {t("print_price_label") || "Imprimer étiquette prix"}</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6">
                    {/* Price selector */}
                    {hasPrix2 && (
                        <div className="mb-5 flex gap-3">
                            <label className={`flex-1 flex items-center justify-center gap-2 p-3 border-2 rounded-lg cursor-pointer transition-colors ${priceChoice === '1' ? 'border-green-500 bg-green-50 text-green-700' : 'border-gray-200 hover:border-gray-300'
                                }`}>
                                <input type="radio" name="priceChoice" value="1" checked={priceChoice === '1'} onChange={() => setPriceChoice('1')} className="hidden" />
                                <span className="font-semibold text-sm">Prix vente 1<br /><span className="text-lg font-black">{parseFloat(product.prix_vente).toFixed(2)} DA</span></span>
                            </label>
                            <label className={`flex-1 flex items-center justify-center gap-2 p-3 border-2 rounded-lg cursor-pointer transition-colors ${priceChoice === '2' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300'
                                }`}>
                                <input type="radio" name="priceChoice" value="2" checked={priceChoice === '2'} onChange={() => setPriceChoice('2')} className="hidden" />
                                <span className="font-semibold text-sm">Prix vente 2<br /><span className="text-lg font-black">{parseFloat(product.prix_vente_2).toFixed(2)} DA</span></span>
                            </label>
                        </div>
                    )}

                    {/* Live preview */}
                    <div className="mb-5">
                        <div className="flex justify-center mb-2">
                            <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center" style={{ width: '160px', minHeight: '72px', background: '#fff' }}>
                                <div className="font-bold text-sm leading-tight mb-2 text-gray-800" style={{ wordBreak: 'break-word' }}>{product.nom}</div>
                                <div className={`font-black text-xl ${priceChoice === '2' ? 'text-blue-700' : 'text-green-700'}`}>
                                    {displayPrice} <span className="text-sm">DA</span>
                                </div>
                            </div>
                        </div>
                        <p className="text-xs text-gray-400 text-center">Aperçu étiquette (40×20mm)</p>
                    </div>

                    <div className="mb-5">
                        <label className="block text-sm font-medium mb-2">
                            {t("number_of_copies") || "Nombre de copies"}:
                        </label>
                        <input
                            type="number" min="1" max="100" value={copies}
                            onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-20 px-3 py-2 border rounded-md"
                        />
                    </div>

                    <div className="flex justify-end space-x-3">
                        <button onClick={onClose} className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50">
                            {t("cancel") || "Annuler"}
                        </button>
                        <button
                            onClick={() => onPrint(copies, priceChoice)}
                            className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 flex items-center"
                        >
                            <Printer size={18} className="mr-2" />
                            {t("print") || "Imprimer"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Category Select Modal (keep the same)
const CategorySelectModal = ({ product, categories, onClose, onCategoryChange }) => {
    const [selectedCategory, setSelectedCategory] = useState(product?.category_id || "");
    const { t } = useTranslation();

    const handleSave = async () => {
        try {
            await onCategoryChange(product.id, selectedCategory);
            onClose();
        } catch (error) {
            Swal.fire(t("error"), t("error_changing_category"), "error");
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
                <div className="flex justify-between items-center p-4 border-b">
                    <h2 className="text-xl font-semibold">{t("change_category")}</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6">
                    <div className="mb-4">
                        <h3 className="font-medium text-lg mb-2">{product.nom}</h3>
                    </div>

                    <div className="mb-6">
                        <label className="block text-sm font-medium mb-2">
                            {t("select_category")}:
                        </label>
                        <select
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="">{t("no_category")}</option>
                            {categories.map(category => (
                                <option key={category.id} value={category.id}>
                                    {category.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex justify-end space-x-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                        >
                            {t("cancel")}
                        </button>
                        <button
                            onClick={handleSave}
                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                        >
                            {t("save")}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default function ProductPage() {
    const { t } = useTranslation();

    // 🚀 USE SERVICE HOOK - Instant data, auto-refresh every 5 minutes
    // Local state for UI
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [totalCount, setTotalCount] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [page, setPage] = useState(1);
    const [perPage] = useState(40);

    // Local state for UI
    const [selectedProduit, setSelectedProduit] = useState(null);
    const [printProduct, setPrintProduct] = useState(null);
    const [printPriceProduct, setPrintPriceProduct] = useState(null);
    const [categoryModalProduct, setCategoryModalProduct] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("");
    const [showFavorites, setShowFavorites] = useState(false);
    const [loadingImages, setLoadingImages] = useState({});
    const [showForm, setShowForm] = useState(false);
    const [imagePreview, setImagePreview] = useState(null);
    const [formData, setFormData] = useState({
        nom: "", code_barre: "", prix_achat: "", prix_vente: "",
        prix_vente_2: "", reference: "", category_id: "", photo: null
    });

    // Pagination for rendering performance
    const [itemsToShow, setItemsToShow] = useState(50);

    // 🚀 SERVER-SIDE PAGINATED FETCHING
    const fetchProduits = async () => {
        setIsLoading(true);
        try {
            const data = await fetchProduitsPaginated({
                search: searchTerm,
                category: selectedCategory,
                favorite: showFavorites ? 1 : undefined,
                page,
                limit: perPage
            });
            setProducts(data.results || []);
            setTotalCount(data.totalCount || 0);
            setTotalPages(data.totalPages || 1);
        } catch (error) {
            console.error("Error fetching products:", error);
            Swal.fire(t("error"), t("error_fetching_products"), "error");
        } finally {
            setIsLoading(false);
        }
    };

    // Initial load for categories
    useEffect(() => {
        const loadCategories = async () => {
            try {
                const cats = await fetchCategories();
                setCategories(cats);
            } catch (error) {
                console.error("Error loading categories:", error);
            }
        };
        loadCategories();
    }, []);

    // Load products when page/filters change
    useEffect(() => {
        fetchProduits();
    }, [page, searchTerm, selectedCategory, showFavorites]);

    // Reset to page 1 when filters change
    useEffect(() => {
        setPage(1);
    }, [searchTerm, selectedCategory, showFavorites]);

    // Stats (approximate or just from totalCount)
    const stats = {
        total: totalCount,
        // Since we are paginated, we don't have total favorites/withoutCategory easily unless we fetch them separately
        // For performance, we'll just show the total for now or fetch them in a separate stats API if needed
    };

    const refresh = () => fetchProduits();

    const getCategoryName = (categoryId) => {
        if (!categoryId) return t("none");
        const category = categories.find(c => c.id === categoryId);
        return category ? category.name : t("none");
    };

    // Handlers that update the service
    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const submitData = new FormData();
            Object.keys(formData).forEach(key => {
                if (formData[key] !== null && formData[key] !== undefined) {
                    submitData.append(key, formData[key]);
                }
            });

            if (selectedProduit?.id) {
                await updateProduit(selectedProduit.id, submitData);
                // API returns only { message }, not the product — build merged product from form values
                const mergedProduct = {
                    ...selectedProduit,
                    nom: formData.nom,
                    code_barre: formData.code_barre,
                    prix_achat: parseFloat(formData.prix_achat) || 0,
                    prix_vente: parseFloat(formData.prix_vente) || 0,
                    prix_vente_2: parseFloat(formData.prix_vente_2) || 0,
                    reference: formData.reference || null,
                    category_id: formData.category_id || null,
                    favorite: selectedProduit.favorite, // Preserve favorite
                    photo: formData.remove_photo ? null : (formData.photo ? (typeof formData.photo === 'string' ? formData.photo : URL.createObjectURL(formData.photo)) : selectedProduit.photo)
                };
                setProducts(prev => prev.map(p =>
                    p.id === selectedProduit.id ? mergedProduct : p
                ));
                Swal.fire(t("success"), t("product_updated"), "success");
                productService.refresh();
            } else {
                const newProduct = await createProduit(submitData);
                // 🚀 Update local state & service for instant sync
                setProducts(prev => [...prev, newProduct]);
                productService.addProductLocally(newProduct);

                Swal.fire(t("success"), t("product_added"), "success");
                productService.refresh();
            }

            setShowForm(false);
            resetForm();
        } catch (error) {
            const message = error.response?.data?.error || t("operation_failed");
            Swal.fire(t("error"), message, "error");
        }
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: t("delete_product_title"),
            text: t("delete_product_warning"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: t("yes_delete"),
            cancelButtonText: t("cancel"),
        });

        if (result.isConfirmed) {
            try {
                await deleteProduit(id);
                // 🚀 Instant service update
                setProducts(prev => prev.filter(p => p.id !== id));
                productService.deleteProductLocally(id);

                Swal.fire(t("deleted"), t("product_deleted_success"), "success");
                productService.refresh();
            } catch (error) {
                const message = error.response?.data?.error || t("error_deleting");
                Swal.fire(t("error"), message, "error");
            }
        }
    };

    const handleToggleFavorite = async (produit) => {
        const newFavoriteValue = produit.favorite ? 0 : 1;

        // 1. Optimistic local state update (current tab)
        setProducts(prev => prev.map(p =>
            p.id === produit.id ? { ...p, favorite: newFavoriteValue } : p
        ));

        // 2. Immediate service update (cross-tab sync + POS update)
        productService.updateProductLocally(produit.id, { favorite: newFavoriteValue });

        try {
            const result = await toggleFavorite(produit.id);
            // Sync with server's actual value in case of custom logic
            if (result.favorite !== newFavoriteValue) {
                setProducts(prev => prev.map(p =>
                    p.id === produit.id ? { ...p, favorite: result.favorite } : p
                ));
                productService.updateProductLocally(produit.id, { favorite: result.favorite });
            }
        } catch (err) {
            console.error("Error toggling favorite:", err);
            // Rollback on error
            setProducts(prev => prev.map(p =>
                p.id === produit.id ? { ...p, favorite: produit.favorite } : p
            ));
            productService.updateProductLocally(produit.id, { favorite: produit.favorite });
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'error',
                title: t("error_updating_favorite"),
                showConfirmButton: false,
                timer: 2000
            });
        }
    };

    const handleCategoryChange = async (productId, categoryId) => {
        try {
            await changeCategory(productId, categoryId);
            // 🚀 Update service - all components get instant update
            const updatedProducts = products.map(p =>
                p.id === productId ? { ...p, category_id: categoryId } : p
            );
            setProducts(updatedProducts);
            Swal.fire(t("success"), t("category_changed"), "success");
            productService.refresh();
        } catch (error) {
            console.error("Error changing category:", error);
            Swal.fire(t("error"), t("error_changing_category"), "error");
        }
    };

    const handleEdit = (produit) => {
        setSelectedProduit(produit);
        setFormData({
            nom: produit.nom,
            code_barre: produit.code_barre,
            prix_achat: produit.prix_achat,
            prix_vente: produit.prix_vente,
            prix_vente_2: produit.prix_vente_2 || "",
            reference: produit.reference || "",
            category_id: produit.category_id || "",
            favorite: produit.favorite || 0,
            photo: null,
            remove_photo: false
        });
        setImagePreview(produit.photo ? getProductPhotoUrl(produit.photo) : null);
        setShowForm(true);
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
            const maxSize = 5 * 1024 * 1024;

            if (!validTypes.includes(file.type)) {
                Swal.fire(t("error"), t("invalid_image_format"), "error");
                return;
            }

            if (file.size > maxSize) {
                Swal.fire(t("error"), t("image_too_large"), "error");
                return;
            }

            setFormData(prev => ({ ...prev, photo: file, remove_photo: false }));

            const reader = new FileReader();
            reader.onload = (e) => setImagePreview(e.target.result);
            reader.onerror = () => Swal.fire(t("error"), t("error_loading_image"), "error");
            reader.readAsDataURL(file);
        }
    };

    const handleImageLoad = (productId) => {
        setLoadingImages(prev => ({ ...prev, [productId]: false }));
    };

    const handleImageError = (productId) => {
        setLoadingImages(prev => ({ ...prev, [productId]: false }));
    };

    const handleGenerateBarcode = async () => {
        try {
            const res = await generateCodeBarre();
            setFormData({ ...formData, code_barre: res.code_barre });
        } catch (error) {
            Swal.fire(t("error"), t("error_generating_barcode"), "error");
        }
    };

    const resetForm = () => {
        setSelectedProduit(null);
        setFormData({
            nom: "", code_barre: "", prix_achat: "", prix_vente: "",
            prix_vente_2: "", reference: "", category_id: "", favorite: 0, photo: null, remove_photo: false
        });
        setImagePreview(null);
    };

    const handleNewProduct = () => {
        resetForm();
        setShowForm(true);
    };

    const handleExport = async () => {
        try {
            const res = await exportProduitsExcel();
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", `produits_${new Date().toISOString().split('T')[0]}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            Swal.fire(t("error"), t("error_exporting_products"), "error");
        }
    };

    const handleImport = async (file) => {
        if (!file) return;
        try {
            await importProduitsExcel(file);
            // 🚀 Refresh service data after import
            refresh();
            productService.refresh();
            Swal.fire(t("success"), t("products_imported_success"), "success");
        } catch (err) {
            Swal.fire(t("error"), t("error_importing_excel"), "error");
        }
    };

    // Barcode printing (keep the same)
    // Professional barcode printing
    const handleActualPrint = (copies) => {
        const printWindow = window.open('', '_blank');

        const html = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>Print Barcode</title>
            <style>
                @page {
                    margin: 0;
                    size: 40mm 20mm;
                }
                
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                
                body {
                    margin: 0;
                    padding: 0;
                    width: 40mm;
                    height: 20mm;
                    background: white;
                }
                
                .label {
                    width: 40mm;
                    height: 20mm;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 1mm;
                    background: white;
                    page-break-after: always;
                }
                
                .label:last-child {
                    page-break-after: avoid;
                }
                
                .barcode-container {
                    width: 38mm;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                }
                
                .barcode-svg {
                    width: 100%;
                    height: auto;
                    max-height: 15mm;
                }
                
                .code-text {
                    font-family: 'Courier New', 'Courier', monospace;
                    font-size: 9pt;
                    font-weight: bold;
                    text-align: center;
                    color: #000;
                    letter-spacing: 1px;
                    margin-top: 0.5mm;
                    line-height: 1;
                }
                
                @media print {
                    body {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                }
            </style>
        </head>
        <body>
            ${Array(copies).fill().map((_, index) => `
                <div class="label">
                    <div class="barcode-container">
                        <svg class="barcode-svg" id="barcode-${index}"></svg>
                        <div class="code-text">${printProduct.code_barre}</div>
                    </div>
                </div>
            `).join('')}
            
            <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"></script>
            <script>
                document.querySelectorAll('.barcode-svg').forEach((svg) => {
                    JsBarcode(svg, '${printProduct.code_barre}', {
                        format: "CODE128",
                        width: 1.8,
                        height: 40,
                        displayValue: false,
                        margin: 1,
                        marginTop: 2,
                        marginBottom: 2,
                        background: "#ffffff",
                        lineColor: "#000000"
                    });
                });
                
                setTimeout(() => {
                    window.print();
                    setTimeout(() => window.close(), 100);
                }, 300);
            </script>
        </body>
        </html>
    `;

        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
    };

    // Professional price label printing
    const handleActualPricePrint = (copies, priceChoice) => {
        const printWindow = window.open('', '_blank');
        const nom = printPriceProduct.nom;
        const hasPrix2 = printPriceProduct.prix_vente_2 && parseFloat(printPriceProduct.prix_vente_2) > 0;
        const prix = priceChoice === '2' && hasPrix2
            ? parseFloat(printPriceProduct.prix_vente_2).toFixed(2)
            : parseFloat(printPriceProduct.prix_vente).toFixed(2);

        const label = `
            <div class="label">
                <div class="name">${nom}</div>
                <div class="price">${prix} <span class="da">DA</span></div>
            </div>`;

        const html = `<!DOCTYPE html>
<html>
<head>
    <title>Étiquette Prix</title>
    <style>
        @page { margin: 0; size: 40mm 20mm; }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { margin: 0; padding: 0; width: 40mm; background: white; }
        .label {
            width: 40mm;
            height: 20mm;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 1.5mm 2mm;
            background: white;
            page-break-after: always;
            border: 0.3mm solid #ccc;
        }
        .label:last-child { page-break-after: avoid; }
        .name {
            font-family: Arial, sans-serif;
            font-size: 7.5pt;
            font-weight: bold;
            text-align: center;
            color: #111;
            line-height: 1.2;
            max-width: 38mm;
            word-break: break-word;
            margin-bottom: 1mm;
        }
        .price {
            font-family: Arial, sans-serif;
            font-size: 12pt;
            font-weight: 900;
            text-align: center;
            color: #1a6b2f;
            line-height: 1;
        }
        .da { font-size: 8pt; font-weight: bold; color: #555; }
        .price2 {
            font-family: Arial, sans-serif;
            font-size: 7pt;
            font-weight: bold;
            color: #1a4b8b;
            text-align: center;
            margin-top: 0.5mm;
        }
        @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
    </style>
</head>
<body>
    ${Array(copies).fill(label).join('')}
    <script>
        setTimeout(() => { window.print(); setTimeout(() => window.close(), 100); }, 200);
    <\/script>
</body>
</html>`;

        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
    };

    return (
        <div className="p-6 max-w-8xl mx-auto">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">{t("product_management")}</h1>
                    <p className="text-gray-600 mt-1">
                        {t("total")}: {stats.total}
                    </p>
                </div>

                <div className="flex space-x-3">
                    {/* Refresh Button */}
                    <button
                        onClick={refresh}
                        disabled={isLoading}
                        className="flex items-center bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
                    >
                        <RefreshCw size={18} className={`mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                        {isLoading ? t("refreshing") : t("refresh")}
                    </button>

                    <button
                        onClick={handleExport}
                        className="flex items-center bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors"
                    >
                        <Download size={18} className="mr-2" />
                        {t("export")}
                    </button>

                    <label className="flex items-center bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-colors cursor-pointer">
                        <UploadCloud size={18} className="mr-2" />
                        {t("import")}
                        <input
                            type="file"
                            accept=".xlsx,.xls"
                            className="hidden"
                            onChange={(e) => handleImport(e.target.files[0])}
                        />
                    </label>

                    <button
                        onClick={handleNewProduct}
                        className="flex items-center bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
                    >
                        <Plus size={18} className="mr-2" />
                        {t("new_product")}
                    </button>
                </div>
            </div>


            {/* Filters */}
            <div className="flex flex-col md:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search size={18} className="text-gray-400" />
                    </div>
                    <input
                        type="text"
                        placeholder={t("search_placeholder")}
                        className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                <div className="flex gap-2">
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="">{t("all_categories")}</option>
                        {categories.map(category => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                            </option>
                        ))}
                    </select>

                    <button
                        onClick={() => setShowFavorites(!showFavorites)}
                        className={`flex items-center px-3 py-2 rounded-lg transition-colors ${showFavorites
                            ? "bg-yellow-500 text-white"
                            : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                            }`}
                        title={t("show_favorites")}
                    >
                        <Star size={18} className={showFavorites ? "fill-current" : ""} />
                    </button>
                </div>
            </div>

            {/* Products Table */}
            {/* Products Table */}
            <div className="bg-white rounded-xl w-full shadow-sm border border-gray-200 overflow-hidden">
                {isLoading ? (
                    <div className="p-8 text-center">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                        <p className="mt-2 text-gray-600">{t("loading_products")}</p>
                    </div>
                ) : products.length === 0 ? (
                    <div className="p-8 text-center">
                        <Barcode size={48} className="mx-auto text-gray-400" />
                        <p className="mt-4 text-gray-600">{t("no_products_found")}</p>
                        {searchTerm && (
                            <button
                                onClick={() => setSearchTerm("")}
                                className="mt-2 text-blue-600 hover:text-blue-800"
                            >
                                {t("show_all_products")}
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("favorite")}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("photo")}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("name")}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("category")}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("reference")}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("barcode")}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("purchase_price")}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("sale_price")}</th>
                                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">{t("sale_price_2")}</th>
                                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">{t("actions")}</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {products.map((p) => (
                                    <tr key={p.id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <button
                                                onClick={() => handleToggleFavorite(p)}
                                                className={`p-1 rounded-full ${p.favorite
                                                    ? "text-yellow-500 hover:text-yellow-600"
                                                    : "text-gray-400 hover:text-gray-600"
                                                    }`}
                                                title={p.favorite ? t("remove_from_favorites") : t("add_to_favorites")}
                                            >
                                                <Star size={18} className={p.favorite ? "fill-current" : ""} />
                                            </button>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            {p.photo ? (
                                                <div className="relative">
                                                    {loadingImages[p.id] && (
                                                        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded">
                                                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                                                        </div>
                                                    )}
                                                    <img
                                                        src={getProductPhotoUrl(p.photo)}
                                                        alt={p.nom}
                                                        className="h-10 w-10 rounded object-cover"
                                                        onLoad={() => handleImageLoad(p.id)}
                                                        onError={() => handleImageError(p.id)}
                                                        loading="lazy"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="h-10 w-10 rounded bg-gray-200 flex items-center justify-center">
                                                    <Image size={16} className="text-gray-400" />
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">{p.nom}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-gray-600">
                                                {getCategoryName(p.category_id)}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-gray-600">{p.reference || "-"}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-gray-600 font-mono">{p.code_barre}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm text-gray-600">{parseFloat(p.prix_achat).toFixed(2)} DA</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-semibold text-green-600">{parseFloat(p.prix_vente).toFixed(2)} DA</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-semibold text-blue-600">{p.prix_vente_2 ? `${parseFloat(p.prix_vente_2).toFixed(2)} DA` : "-"}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                            <div className="flex justify-end space-x-2">
                                                <button
                                                    onClick={() => setPrintPriceProduct(p)}
                                                    className="text-green-600 hover:text-green-900 p-1 rounded-md hover:bg-green-50 transition-colors"
                                                    title={t("print_price_label") || "Imprimer étiquette prix"}
                                                >
                                                    <DollarSign size={18} />
                                                </button>
                                                <button
                                                    onClick={() => setPrintProduct(p)}
                                                    className="text-blue-600 hover:text-blue-900 p-1 rounded-md hover:bg-blue-50 transition-colors"
                                                    title={t("print_barcode")}
                                                >
                                                    <Printer size={18} />
                                                </button>
                                                <button
                                                    onClick={() => setCategoryModalProduct(p)}
                                                    className="text-purple-600 hover:text-purple-900 p-1 rounded-md hover:bg-purple-50 transition-colors"
                                                    title={t("change_category")}
                                                >
                                                    <Tag size={18} />
                                                </button>
                                                <button
                                                    onClick={() => handleEdit(p)}
                                                    className="text-indigo-600 hover:text-indigo-900 p-1 rounded-md hover:bg-indigo-50 transition-colors"
                                                    title={t("edit")}
                                                >
                                                    <Edit size={18} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(p.id)}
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

                        {/* Pagination Controls */}
                        <div className="p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
                            <div className="text-sm text-gray-600">
                                {t("showing")} <span className="font-semibold">{products.length}</span> {t("of")} <span className="font-semibold">{totalCount}</span> {t("products")}
                            </div>

                            <div className="flex items-center space-x-2">
                                <button
                                    onClick={() => setPage(prev => Math.max(1, prev - 1))}
                                    disabled={page === 1}
                                    className="p-2 border border-gray-300 rounded-lg hover:bg-white disabled:opacity-50 transition-colors"
                                >
                                    <ChevronLeft size={18} />
                                </button>

                                <div className="flex items-center space-x-1">
                                    {[...Array(Math.min(5, totalPages))].map((_, i) => {
                                        let pageNum;
                                        if (totalPages <= 5) {
                                            pageNum = i + 1;
                                        } else {
                                            const start = Math.max(1, Math.min(page - 2, totalPages - 4));
                                            pageNum = start + i;
                                        }

                                        return (
                                            <button
                                                key={pageNum}
                                                onClick={() => setPage(pageNum)}
                                                className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors ${page === pageNum
                                                    ? "bg-blue-600 text-white"
                                                    : "bg-white border border-gray-300 text-gray-700 hover:bg-gray-50"
                                                    }`}
                                            >
                                                {pageNum}
                                            </button>
                                        );
                                    })}
                                </div>

                                <button
                                    onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
                                    disabled={page === totalPages}
                                    className="p-2 border border-gray-300 rounded-lg hover:bg-white disabled:opacity-50 transition-colors"
                                >
                                    <ChevronRight size={18} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
            {/* Product Form Modal */}
            {showForm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl">
                        <div className="flex justify-between items-center p-6 border-b border-gray-200">
                            <h2 className="text-xl font-semibold text-gray-800">
                                {selectedProduit ? t("edit_product") : t("new_product")}
                            </h2>
                            <button
                                onClick={() => setShowForm(false)}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("product_name")}</label>
                                    <input
                                        type="text"
                                        placeholder={t("product_name_placeholder")}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        value={formData.nom}
                                        onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("reference")}</label>
                                    <input
                                        type="text"
                                        placeholder={t("internal_reference")}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        value={formData.reference}
                                        onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("barcode")}</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder={t("barcode_placeholder")}
                                            className={`flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${selectedProduit ? "bg-gray-100" : ""
                                                }`}
                                            value={formData.code_barre}
                                            onChange={(e) => !selectedProduit && setFormData({
                                                ...formData,
                                                code_barre: e.target.value
                                            })}
                                            disabled={!!selectedProduit}
                                        />

                                        {!selectedProduit && (
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    try {
                                                        const res = await generateCodeBarre();
                                                        setFormData({
                                                            ...formData,
                                                            code_barre: res.code_barre,
                                                        });
                                                    } catch (error) {
                                                        console.error("Barcode generation error:", error);
                                                        Swal.fire(t("error"), t("error_generating_barcode"), "error");
                                                    }
                                                }}
                                                className="flex items-center px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
                                                title={t("generate_barcode")}
                                            >
                                                <RotateCcw size={16} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("category")}</label>
                                    <select
                                        value={formData.category_id}
                                        onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="">{t("select_category")}</option>
                                        {categories.map(category => (
                                            <option key={category.id} value={category.id}>
                                                {category.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("purchase_price")} (DA)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="0.00"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        value={formData.prix_achat}
                                        onChange={(e) => setFormData({ ...formData, prix_achat: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("sale_price")} (DA)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="0.00"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        value={formData.prix_vente}
                                        onChange={(e) => setFormData({ ...formData, prix_vente: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("sale_price_2")} (DA)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder="0.00"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        value={formData.prix_vente_2}
                                        onChange={(e) => setFormData({ ...formData, prix_vente_2: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">{t("product_photo")}</label>
                                <div className="flex items-center space-x-4">
                                    <label className="flex flex-col items-center px-4 py-6 bg-white text-blue-600 rounded-lg border-2 border-dashed border-blue-600 cursor-pointer hover:bg-blue-50">
                                        <Upload size={20} />
                                        <span className="mt-2 text-sm">{t("choose_image")}</span>
                                        <input
                                            type="file"
                                            className="hidden"
                                            accept="image/*"
                                            onChange={handleImageChange}
                                        />
                                    </label>
                                    {imagePreview && (
                                        <div className="relative">
                                            <img
                                                src={imagePreview}
                                                alt="Preview"
                                                className="h-16 w-16 rounded object-cover"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setImagePreview(null);
                                                    setFormData(prev => ({ ...prev, photo: null, remove_photo: true }));
                                                }}
                                                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="flex justify-end space-x-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                                >
                                    {t("cancel")}
                                </button>
                                <button
                                    type="submit"
                                    className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                                >
                                    <Save size={18} className="mr-2" />
                                    {selectedProduit ? t("update") : t("save")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Price Label Print Modal */}
            {printPriceProduct && (
                <PricePrintModal
                    product={printPriceProduct}
                    onClose={() => setPrintPriceProduct(null)}
                    onPrint={handleActualPricePrint}
                />
            )}

            {/* Barcode Print Modal */}
            {printProduct && (
                <BarcodePrintModal
                    product={printProduct}
                    onClose={() => setPrintProduct(null)}
                    onPrint={handleActualPrint}
                />
            )}

            {/* Category Select Modal */}
            {categoryModalProduct && (
                <CategorySelectModal
                    product={categoryModalProduct}
                    categories={categories}
                    onClose={() => setCategoryModalProduct(null)}
                    onCategoryChange={handleCategoryChange}
                />
            )}
        </div>
    );
}
