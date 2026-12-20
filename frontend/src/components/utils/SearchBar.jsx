import React from 'react';

export default function SearchBar({ search, onChange }) {
    return (
        <input
            type="text"
            placeholder="Rechercher par fournisseur..."
            value={search}
            onChange={(e) => onChange(e.target.value)}
            className="border p-2 rounded w-full mb-4"
        />
    );
}
