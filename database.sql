-- ==========================================================
-- DominoPOS - Base de données complète MySQL (Prête pour hébergement)
-- Compatible phpMyAdmin (cPanel / VPS) & MySQL local
-- Tables : 24 (incluant Dépenses, Loyer, Personnel, Taux EUR/USD, Constantine & SNTP)
-- Compte admin par défaut : admin / admin123
-- ==========================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Note : Sur cPanel/phpMyAdmin, sélectionnez d'abord votre base puis importez ce fichier.
-- En local, exécutez : CREATE DATABASE IF NOT EXISTS couture; USE couture;

-- 1. Utilisateurs (Admins)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(100) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `role` VARCHAR(50) NOT NULL DEFAULT 'admin',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `users` (`id`, `username`, `password`, `role`) VALUES
(1, 'admin', '$2b$10$JrnyoH8sQtmJ.h7uS24zc.qCjUmUbl.MlFixs7dsDkWm4Q9DuPkeu', 'admin');

-- 2. Vendeurs / Employés POS (accès application)
CREATE TABLE IF NOT EXISTS `employes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(100) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `vente_stock` TINYINT(1) NOT NULL DEFAULT 1,
  `achat_produit` TINYINT(1) NOT NULL DEFAULT 0,
  `hide_benefit` TINYINT(1) NOT NULL DEFAULT 0,
  `telephone` VARCHAR(50) NULL,
  `credit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `employe_credit_history` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `employe_id` INT NOT NULL,
  `amount` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `type` VARCHAR(50) NOT NULL DEFAULT 'versement',
  `description` VARCHAR(255) NULL,
  `vente_id` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Catégories & Produits
CREATE TABLE IF NOT EXISTS `categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(150) NOT NULL,
  `description` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `produits` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nom` VARCHAR(255) NOT NULL,
  `reference` VARCHAR(100) NULL,
  `code_barre` VARCHAR(100) NULL,
  `prix_achat` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `last_prix_achat` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `prix_vente` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `prix_vente_2` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `photo` VARCHAR(255) NULL,
  `favorite` TINYINT(1) NOT NULL DEFAULT 0,
  `category_id` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FULLTEXT KEY `ft_produit_search` (`nom`, `reference`, `code_barre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Stocks (avec séparation Constantine & SNTP)
CREATE TABLE IF NOT EXISTS `stocks` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `produit_id` INT NOT NULL UNIQUE,
  `total_quantite` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `quantite_constantine` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `quantite_sntp` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Clients
CREATE TABLE IF NOT EXISTS `clients` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nom` VARCHAR(150) NOT NULL,
  `telephone` VARCHAR(50) NULL,
  `credit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `client_credit_history` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `client_id` INT NOT NULL,
  `amount` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `type` VARCHAR(50) NOT NULL DEFAULT 'vente',
  `description` VARCHAR(255) NULL,
  `vente_id` INT NULL,
  `ref_id` INT NULL,
  `balance_after` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Fournisseurs
CREATE TABLE IF NOT EXISTS `fournisseurs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nom` VARCHAR(150) NOT NULL,
  `telephone` VARCHAR(50) NULL,
  `email` VARCHAR(150) NULL,
  `adresse` VARCHAR(255) NULL,
  `credit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `fournisseur_credit_history` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `fournisseur_id` INT NOT NULL,
  `amount` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `type` VARCHAR(50) NOT NULL DEFAULT 'versement',
  `description` VARCHAR(255) NULL,
  `ref_id` INT NULL,
  `balance_after` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `achat_id` INT NULL,
  `date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Achats (avec répartition Constantine & SNTP) & Ventes
CREATE TABLE IF NOT EXISTS `achats` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `date_achat` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `etat_paiement` VARCHAR(50) NOT NULL DEFAULT 'non payé',
  `montant_paye` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `fournisseur_id` INT NULL,
  `prix_total` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `achat_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `achat_id` INT NOT NULL,
  `produit_id` INT NOT NULL,
  `prix_unitaire_achat` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `quantite_totale` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `quantite_constantine` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `quantite_sntp` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `prix_total` DECIMAL(15,2) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ventes` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `date_vente` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `client_id` INT NULL,
  `user_id` INT NULL,
  `prix_total` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `type` VARCHAR(30) NOT NULL DEFAULT 'cash',
  `versement` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `credit_used` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `status` VARCHAR(30) NOT NULL DEFAULT 'valide',
  `description` VARCHAR(255) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `vente_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `vente_id` INT NOT NULL,
  `produit_id` INT NOT NULL,
  `quantite` DECIMAL(15,2) NOT NULL DEFAULT 1,
  `prix_unitaire` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `prix_achat` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `prix_total` DECIMAL(15,2) GENERATED ALWAYS AS (`quantite` * `prix_unitaire`) STORED,
  `benefice` DECIMAL(15,2) GENERATED ALWAYS AS ((`prix_unitaire` - `prix_achat`) * `quantite`) STORED
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. Caisses & Finance
CREATE TABLE IF NOT EXISTS `caisses` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nom` VARCHAR(150) NOT NULL,
  `balance` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `caisses` (`id`, `nom`, `balance`, `is_default`) VALUES
(1, 'Caisse Principale', 0, 1);

CREATE TABLE IF NOT EXISTS `caisse_transfers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `from_caisse_id` INT NOT NULL,
  `to_caisse_id` INT NOT NULL,
  `amount` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `description` VARCHAR(255) NULL,
  `date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `transactions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `amount` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `description` VARCHAR(255) NULL,
  `type` VARCHAR(30) NOT NULL DEFAULT 'entree',
  `category` VARCHAR(100) NOT NULL DEFAULT 'Autres',
  `date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `receipt` VARCHAR(255) NULL,
  `photo` VARCHAR(255) NULL,
  `caisse_id` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `finance_stats_daily` (
  `date` DATE PRIMARY KEY,
  `total_income` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `total_expense_achat` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `total_expense_charge_achat` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `total_expense_others` DECIMAL(15,2) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ventes_stats_daily` (
  `date` DATE PRIMARY KEY,
  `total_revenue` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `total_profit` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `count_sales` INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. Infos Magasin & Logs
CREATE TABLE IF NOT EXISTS `store_info` (
  `id` INT PRIMARY KEY DEFAULT 1,
  `nom` VARCHAR(150) NULL,
  `adresse` VARCHAR(255) NULL,
  `telephone` VARCHAR(50) NULL,
  `email` VARCHAR(150) NULL,
  `logo` VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `store_info` (`id`, `nom`) VALUES (1, 'DominoPOS');

CREATE TABLE IF NOT EXISTS `logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `user_name` VARCHAR(100) NULL,
  `action` VARCHAR(100) NOT NULL,
  `details` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. Dépenses, Loyer, Employés (Salariés), Taux EUR/USD
CREATE TABLE IF NOT EXISTS `depenses` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `titre` VARCHAR(255) NOT NULL,
  `categorie` VARCHAR(100) NOT NULL DEFAULT 'Autre',
  `montant` DECIMAL(15, 2) NOT NULL DEFAULT 0,
  `date_depense` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `description` TEXT NULL,
  `caisse_id` INT NULL DEFAULT 1,
  `transaction_id` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `loyer_config` (
  `id` INT PRIMARY KEY DEFAULT 1,
  `montant_mensuel` DECIMAL(15, 2) NOT NULL DEFAULT 0,
  `jour_echeance` INT NOT NULL DEFAULT 1,
  `derniere_date_paye` DATE NULL,
  `note` VARCHAR(255) NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `loyer_config` (`id`, `montant_mensuel`, `jour_echeance`, `note`)
VALUES (1, 0, 1, 'Loyer du magasin');

CREATE TABLE IF NOT EXISTS `personnel` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `nom` VARCHAR(150) NOT NULL,
  `poste` VARCHAR(100) NULL,
  `telephone` VARCHAR(50) NULL,
  `salaire_mensuel` DECIMAL(15, 2) NOT NULL DEFAULT 0,
  `jour_paye` INT NOT NULL DEFAULT 1,
  `actif` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `personnel_paiements` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `personnel_id` INT NOT NULL,
  `type` ENUM('avance', 'prime', 'salaire') NOT NULL DEFAULT 'avance',
  `montant` DECIMAL(15, 2) NOT NULL DEFAULT 0,
  `date_paiement` DATE NOT NULL,
  `note` VARCHAR(255) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_personnel_paiement` FOREIGN KEY (`personnel_id`)
    REFERENCES `personnel`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `currency_rates` (
  `id` INT PRIMARY KEY DEFAULT 1,
  `eur_100` DECIMAL(15, 2) NOT NULL DEFAULT 27000,
  `usd_100` DECIMAL(15, 2) NOT NULL DEFAULT 24500,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `currency_rates` (`id`, `eur_100`, `usd_100`)
VALUES (1, 27000, 24500);

SET FOREIGN_KEY_CHECKS = 1;
