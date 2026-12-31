// إصدار مفتاح تلقائي خاص بكل جهاز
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

    // تحديد عدد الطلبات من نفس عنوان IP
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

    // البحث عن مفتاح الجهاز السابق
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

    // إنشاء مفتاح جديد وفريد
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
