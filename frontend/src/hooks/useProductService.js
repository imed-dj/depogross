import { useState, useEffect } from 'react';
import { productService } from '../service/productService';

export const useProductService = () => {
    const [data, setData] = useState({
        products: [],
        categories: [],
        isLoading: true,
        lastUpdate: null
    });

    useEffect(() => {
        // Subscribe to service updates
        const unsubscribe = productService.subscribe((newData) => {
            setData(newData);
        });

        // Cleanup on unmount
        return unsubscribe;
    }, []);

    return {
        products: data.products,
        categories: data.categories,
        isLoading: data.isLoading,
        lastUpdate: data.lastUpdate,
        refresh: () => productService.refresh(),
        updateProducts: (newProducts) => productService.updateProducts(newProducts),
        updateCategories: (newCategories) => productService.updateCategories(newCategories)
    };
};