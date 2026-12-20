const crypto = require("crypto");
const db = require("../db");

async function generateUniqueCodeBarre() {
    let code;
    let exists = true;

    while (exists) {
        // Generate random 12-digit code
        code = crypto.randomInt(100000000000, 999999999999).toString();

        const [rows] = await db.query(
            "SELECT id FROM produits WHERE code_barre = ?",
            [code]
        );
        exists = rows.length > 0;
    }

    return code;
}

module.exports = { generateUniqueCodeBarre };
