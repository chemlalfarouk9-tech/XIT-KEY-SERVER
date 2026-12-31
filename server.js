const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();

app.use(cors());
app.use(express.json({ limit: "10kb" }));

const PORT = process.env.PORT || 3000;
const ADMIN_SECRET = process.env.ADMIN_SECRET;
const APP_VERSION = process.env.APP_VERSION || "1.0";
const DATA_DIR = process.env.DATA_DIR || "/data";

if (!ADMIN_SECRET) {
    console.error("ADMIN_SECRET is missing!");
    process.exit(1);
}

fs.mkdirSync(DATA_DIR, { recursive: true });

const DB = path.join(DATA_DIR, "keys.json");

function loadKeys() {
    try {
        if (!fs.existsSync(DB)) return [];
        return JSON.parse(fs.readFileSync(DB, "utf8"));
    } catch (error) {
        console.error("Database read error:", error);
        throw error;
    }
}

function saveKeys(keys) {
    const temp = DB + ".tmp";
    fs.writeFileSync(temp, JSON.stringify(keys, null, 2));
    fs.renameSync(temp, DB);
}

function generateKey() {
    return "XIT-" + crypto.randomBytes(4)
        .toString("hex").toUpperCase();
}

function adminOnly(req, res, next) {
    const token = req.headers.authorization;

    if (token !== ADMIN_SECRET) {
        return res.status(401).json({
            success: false,
            error: "Unauthorized"
        });
    }

    next();
}

// الصفحة الرئيسية
app.get("/", (req, res) => {
    res.send("XIT KEY SERVER ONLINE");
});

// إنشاء مفتاح دائم من لوحة الإدارة
app.post("/admin/create", adminOnly, (req, res) => {
    const keys = loadKeys();
    let key;

    do {
        key = generateKey();
    } while (keys.some(k => k.key === key));

    keys.push({
        key: key,
        deviceId: null,
        blocked: false,
        createdAt: new Date().toISOString()
    });

    saveKeys(keys);

    res.json({
        success: true,
        key: key,
        permanent: true
    });
});

// حظر مفتاح
app.post("/admin/block", adminOnly, (req, res) => {
    const { key } = req.body;
    const keys = loadKeys();
    const item = keys.find(k => k.key === key);

    if (!item) {
        return res.status(404).json({
            success: false,
            error: "KEY_NOT_FOUND"
        });
    }

    item.blocked = true;
    saveKeys(keys);

    res.json({ success: true, blocked: true });
});

// إلغاء حظر مفتاح
app.post("/admin/unblock", adminOnly, (req, res) => {
    const { key } = req.body;
    const keys = loadKeys();
    const item = keys.find(k => k.key === key);

    if (!item) {
        return res.status(404).json({
            success: false,
            error: "KEY_NOT_FOUND"
        });
    }

    item.blocked = false;
    saveKeys(keys);

    res.json({ success: true, blocked: false });
});

// حذف مفتاح نهائياً
app.post("/admin/delete", adminOnly, (req, res) => {
    const { key } = req.body;
    const keys = loadKeys();
    const filtered = keys.filter(k => k.key !== key);

    if (filtered.length === keys.length) {
        return res.status(404).json({
            success: false,
            error: "KEY_NOT_FOUND"
        });
    }

    saveKeys(filtered);

    res.json({ success: true, deleted: true });
});

// إصدار مفتاح تلقائي خاص بكل جهاز
// ملاحظة: deviceId يجب أن ينشئه العميل ويحفظه محلياً بشكل ثابت.
const issueAttempts = new Map();

app.post("/issue", (req, res) => {
    const { deviceId, version } = req.body;

    if (
        typeof deviceId !== "string" ||
        !/^[A-Za-z0-9_-]{8,128}$/.test(deviceId) ||
        version !== APP_VERSION
    ) {
        return res.status(400).json({
            success: false,
            error: "INVALID_REQUEST"
        });
    }

    // حد مؤقت: طلب واحد كل 10 ثوانٍ لكل عنوان IP.
    const ip = req.ip;
    const now = Date.now();
    const previous = issueAttempts.get(ip) || 0;

    if (now - previous < 10000) {
        return res.status(429).json({
            success: false,
            error: "PLEASE_WAIT"
        });
    }

    issueAttempts.set(ip, now);

    const keys = loadKeys();

    // إعادة المفتاح نفسه إذا كان الجهاز قد حصل عليه سابقاً.
    const existing = keys.find(k => k.deviceId === deviceId);

    if (existing) {
        if (existing.blocked) {
            return res.json({
                success: false,
                error: "KEY_BLOCKED"
            });
        }

        return res.json({
            success: true,
            key: existing.key,
            permanent: true
        });
    }

    // إنشاء مفتاح جديد وفريد.
    let key;

    do {
        key = generateKey();
    } while (keys.some(k => k.key === key));

    keys.push({
        key: key,
        deviceId: deviceId,
        blocked: false,
        createdAt: new Date().toISOString()
    });

    saveKeys(keys);

    return res.json({
        success: true,
        key: key,
        permanent: true
    });
});

// التحقق من المفتاح وربطه بجهاز واحد
app.post("/verify", (req, res) => {
    const { key, version, deviceId } = req.body;

    if (
        typeof key !== "string" ||
        typeof deviceId !== "string" ||
        !/^[A-Za-z0-9_-]{8,128}$/.test(deviceId) ||
        version !== APP_VERSION
    ) {
        return res.status(400).json({
            valid: false,
            error: "INVALID_REQUEST"
        });
    }

    const keys = loadKeys();
    const item = keys.find(k => k.key === key);

    if (!item) {
        return res.json({
            valid: false,
            error: "KEY_NOT_FOUND"
        });
    }

    if (item.blocked) {
        return res.json({
            valid: false,
            error: "KEY_BLOCKED"
        });
    }

    // أول جهاز يستخدم المفتاح يصبح الجهاز المرتبط به.
    if (item.deviceId === null) {
        item.deviceId = deviceId;
        saveKeys(keys);
    } else if (item.deviceId !== deviceId) {
        return res.json({
            valid: false,
            error: "DEVICE_MISMATCH"
        });
    }

    res.json({
        valid: true,
        permanent: true
    });
});

app.listen(PORT, "0.0.0.0", () => {
    console.log("XIT KEY SERVER running on " + PORT);
});
