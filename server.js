const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const ADMIN_SECRET = process.env.ADMIN_SECRET || "CHANGE_THIS_SECRET";
const APP_VERSION = process.env.APP_VERSION || "1.0";

const DATA_DIR = process.env.DATA_DIR || "/data";

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB = path.join(DATA_DIR, "keys.json");

function loadKeys() {
    if (!fs.existsSync(DB)) return [];
    return JSON.parse(fs.readFileSync(DB, "utf8"));
}

function saveKeys(keys) {
    fs.writeFileSync(DB, JSON.stringify(keys, null, 2));
}

function generateKey() {
    return "XIT-" + crypto.randomBytes(4)
        .toString("hex").toUpperCase();
}

// الصفحة الرئيسية
app.get("/", (req, res) => {
    res.send("XIT KEY SERVER ONLINE");
});

// إنشاء مفتاح
app.post("/admin/create", (req, res) => {
    if (req.headers.authorization !== ADMIN_SECRET) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    const keys = loadKeys();
    let key;

    do {
        key = generateKey();
    } while (keys.some(k => k.key === key));

    keys.push({
        key,
        activations: {},
        blocked: false
    });

    saveKeys(keys);

    res.json({
        success: true,
        key
    });
});

// التحقق من المفتاح
app.post("/verify", (req, res) => {
    const { key, version } = req.body;

    if (!key || version !== APP_VERSION) {
        return res.status(400).json({
            valid: false,
            error: "Invalid request"
        });
    }

    const keys = loadKeys();
    const item = keys.find(k => k.key === key);

    if (!item || item.blocked) {
        return res.json({ valid: false });
    }

    const now = Date.now();

    if (!item.activations[version]) {
        item.activations[version] = now + 48 * 60 * 60 * 1000;
        saveKeys(keys);
    }

    const expiry = item.activations[version];

    if (now >= expiry) {
        return res.json({
            valid: false,
            error: "KEY_EXPIRED"
        });
    }

    res.json({
        valid: true,
        expiresAt: expiry
    });
});

app.listen(PORT, () => {
    console.log("XIT KEY SERVER running on " + PORT);
});
