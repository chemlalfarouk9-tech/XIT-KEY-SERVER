(() => {
  "use strict";

  const API_BASE =
    "https://xit-key-server-production-44285e6d.up.railway.app";

  const APP_VERSION = "1.0";

  const $ = id => document.getElementById(id);

  const screens = [
    "welcome-screen",
    "gate-screen",
    "key-hero",
    "form-card",
    "result-card"
  ];

  const channels = [
    {
      name: "تلجرام",
      url: "https://t.me/farouk_xit",
      symbol: "✈"
    },
    {
      name: "يوتيوب",
      url: "https://www.youtube.com/@FAROUKXIT",
      symbol: "▶"
    },
    {
      name: "واتساب",
      url: "https://whatsapp.com/channel/0029Vb9SVjBLCoX2IICQc919",
      symbol: "◉"
    }
  ];

  let step = 0;
  let issueStarted = false;
  let openedAt = 0;
  let waitingTimer = null;

  function show(id) {
    screens.forEach(screen => {
      const element = $(screen);
      if (element) element.hidden = screen !== id;
    });
  }

  function status(message, error = false) {
    const element = $("status");
    if (!element) return;

    element.textContent = message || "";
    element.classList.toggle("error", error);
  }

  // إنشاء معرف ثابت للجهاز وحفظه محلياً.
  function deviceId() {
    const storageKey = "farouk_xit_device_id";

    let id = localStorage.getItem(storageKey);

    if (!id) {
      const random = crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, "")
        : Array.from(
            crypto.getRandomValues(new Uint8Array(16)),
            b => b.toString(16).padStart(2, "0")
          ).join("");

      id = "FX-" + random;
      localStorage.setItem(storageKey, id);
    }

    return id;
  }

  function renderStep() {
    const item = channels[step];
    if (!item) return;

    $("step-label").textContent =
      `التحقق ${step + 1} من 3`;

    $("step-count").textContent =
      `${Math.round(((step + 1) / 3) * 100)}%`;

    $("progress-fill").style.width =
      `${((step + 1) / 3) * 100}%`;

    $("gate-symbol").textContent = item.symbol;
    $("gate-title").textContent = `تابع قناة ${item.name}`;
    $("join-link").textContent = `فتح قناة ${item.name} ↗`;
    $("join-link").href = item.url;
  }

  function showGate() {
    show("gate-screen");
    renderStep();
    status("");
  }

  // إصدار مفتاح فريد من السيرفر.
  async function issueKey() {
    if (issueStarted) return;

    issueStarted = true;
    show("key-hero");

    status("جارٍ الاتصال بالسيرفر وإنشاء مفتاحك...");

    try {
      const response = await fetch(`${API_BASE}/issue`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          deviceId: deviceId(),
          version: APP_VERSION
        }),
        cache: "no-store"
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.key) {
        throw new Error(data.error || `HTTP_${response.status}`);
      }

      show("form-card");

      $("key-input").value = data.key;
      $("key-input").readOnly = true;

      status("تم إنشاء مفتاحك الدائم بنجاح.");

    } catch (error) {
      issueStarted = false;

      const messages = {
        FAILED_TO_FETCH:
          "تعذر الاتصال بالسيرفر. تحقق من إعدادات CORS ورابط السيرفر.",

        PLEASE_WAIT:
          "انتظر قليلاً ثم حاول مرة أخرى.",

        KEY_BLOCKED:
          "هذا المفتاح محظور. تواصل مع الإدارة.",

        INVALID_REQUEST:
          "إصدار التطبيق غير مطابق لإعدادات السيرفر."
      };

      status(
        messages[error.message] ||
        `فشل الاتصال بالسيرفر: ${error.message}`,
        true
      );
    }
  }

  // زر أخذ المفتاح.
  $("start-btn")?.addEventListener("click", () => {
    step = 0;
    showGate();
  });

  // تسجيل وقت فتح القناة.
  $("join-link")?.addEventListener("click", () => {
    openedAt = Date.now();
  });

  // الانتظار 10 ثوانٍ بعد الرجوع من القناة.
  document.addEventListener("visibilitychange", () => {
    if (
      document.visibilityState !== "visible" ||
      !openedAt
    ) return;

    const elapsed = Date.now() - openedAt;
    openedAt = 0;

    if (elapsed < 500) return;

    clearTimeout(waitingTimer);

    waitingTimer = setTimeout(() => {
      step++;

      if (step < channels.length) {
        renderStep();
      } else {
        issueKey();
      }
    }, 10000);
  });

  // التحقق من المفتاح.
  $("verify-btn")?.addEventListener("click", async () => {
    const key = (
      $("key-input")?.value || ""
    ).trim().toUpperCase();

    if (!/^XIT-[A-F0-9]{8}$/.test(key)) {
      status("صيغة المفتاح غير صحيحة.", true);
      return;
    }

    const button = $("verify-btn");
    button.disabled = true;

    status("جارٍ التحقق من المفتاح...");

    try {
      const response = await fetch(`${API_BASE}/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          key,
          version: APP_VERSION,
          deviceId: deviceId()
        }),
        cache: "no-store"
      });

      const data = await response.json();

      if (!response.ok || !data.valid) {
        throw new Error(data.error || "VERIFY_FAILED");
      }

      show("result-card");

      $("result-icon").textContent = "✓";
      $("result-title").textContent = "تم التحقق بنجاح";

      $("result-message").textContent =
        "مفتاحك صالح ومرتبط بهذا الجهاز.";

      status("");

    } catch (error) {
      status(
        `تعذر التحقق: ${error.message}`,
        true
      );

    } finally {
      button.disabled = false;
    }
  });

  // العودة إلى الصفحة الرئيسية.
  $("again-btn")?.addEventListener("click", () => {
    issueStarted = false;
    step = 0;

    clearTimeout(waitingTimer);

    show("welcome-screen");
    status("");
  });

  // فحص اتصال السيرفر.
  async function checkServer() {
    const online = document.querySelector(".online");

    try {
      const response = await fetch(`${API_BASE}/`, {
        cache: "no-store"
      });

      if (!response.ok) throw new Error("SERVER_ERROR");

      if (online) {
        online.innerHTML =
          '<span></span> السيرفر متصل';
      }

    } catch (_) {
      if (online) {
        online.textContent = "تعذر الاتصال بالسيرفر";
      }
    }
  }

  checkServer();

})();
