(() => {
  "use strict";

  // رابط السيرفر العام على Railway
  const API_BASE = "https://xit-key-server-production-44285e6d.up.railway.app";
  const APP_VERSION = "1.0";

  const $ = (id) => document.getElementById(id);
  const screens = ["welcome-screen", "gate-screen", "key-hero", "form-card", "result-card"];
  const channels = [
    { name: "تلجرام", url: "https://t.me/farouk_xit", logo: `<svg viewBox="0 0 24 24" role="img"><path fill="#29A9EB" d="M21.8 3.2 18.5 20c-.25 1.18-.92 1.47-1.87.92l-5.17-3.81-2.5 2.4c-.28.28-.52.52-1.07.52l.38-5.26 9.57-8.65c.42-.38-.09-.59-.65-.21L5.46 13.28.34 11.68c-1.12-.35-1.14-1.12.24-1.67L20.6 2.3c.93-.34 1.75.23 1.2.9Z"/></svg>` },
    { name: "يوتيوب", url: "https://www.youtube.com/@FAROUKXIT", logo: `<svg viewBox="0 0 24 24" role="img"><path fill="#FF0033" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/></svg>` },
    { name: "واتساب", url: "https://whatsapp.com/channel/0029Vb9SVjBLCoX2IICQc919", logo: `<svg viewBox="0 0 24 24" role="img"><path fill="#25D366" d="M12 .5a11.5 11.5 0 0 0-9.9 17.4L.5 23.5l5.8-1.5A11.5 11.5 0 1 0 12 .5Zm0 20.9a9.3 9.3 0 0 1-4.7-1.3l-.3-.2-3.4.9.9-3.3-.2-.4A9.3 9.3 0 1 1 12 21.4Zm5.1-7c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a7.5 7.5 0 0 1-2.2-1.4 8.3 8.3 0 0 1-1.5-1.9c-.2-.3 0-.5.2-.7l.5-.6.2-.5-.1-.5-.9-2.1c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.3 1 2.6 1.1 2.8a10.8 10.8 0 0 0 4.2 3.7c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4s-.2-.2-.5-.4Z"/></svg>` }
  ];

  let step = 0;
  let issueStarted = false;
  let countdownTimer = null;
  let countdownValue = 8;
  let counting = false;

  function show(id) {
    screens.forEach((screen) => {
      const el = $(screen);
      if (el) el.hidden = screen !== id;
    });
  }

  function status(message, isError = false) {
    const el = $("status");
    if (!el) return;
    el.textContent = message || "";
    el.classList.toggle("error", !!isError);
  }

  function deviceId() {
    const storageKey = "farouk_xit_device_id";
    let id = localStorage.getItem(storageKey);
    if (!id) {
      id = "FX-" + (crypto.randomUUID
        ? crypto.randomUUID().replace(/-/g, "")
        : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join(""));
      localStorage.setItem(storageKey, id);
    }
    return id;
  }

  function renderStep() {
    const item = channels[step];
    if (!item) return;
    $("step-label").textContent = `التحقق ${step + 1} من 3`;
    $("step-count").textContent = `${Math.round(((step + 1) / 3) * 100)}%`;
    $("progress-fill").style.width = `${((step + 1) / 3) * 100}%`;
    $("gate-symbol").innerHTML = item.logo;
    $("gate-title").textContent = `تابع قناة ${item.name}`;
    $("social-logo").innerHTML = item.logo;
    $("join-label").textContent = `فتح قناة ${item.name}`;
    $("join-link").href = item.url;
    $("join-link").classList.remove("is-counting");
    $("join-link").setAttribute("aria-disabled", "false");
    $("countdown-box").hidden = true;
    $("countdown-number").textContent = "8";
    $("countdown-text").textContent = "الانتقال للخطوة التالية بعد...";
    counting = false;
    clearInterval(countdownTimer);
  }

  function showGate() {
    show("gate-screen");
    renderStep();
    status("");
  }

  function issueKey() {
    if (issueStarted) return;
    issueStarted = true;
    show("key-hero");
    status("جارٍ الاتصال بالسيرفر وإنشاء مفتاحك...");
    fetch(`${API_BASE}/issue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: deviceId(), version: APP_VERSION }),
      cache: "no-store"
    })
      .then(async (response) => {
        let data;
        try { data = await response.json(); } catch (_) { data = {}; }
        if (!response.ok) {
          const error = data.error || `HTTP_${response.status}`;
          throw new Error(error);
        }
        return data;
      })
      .then((data) => {
        if (!data.success || !data.key) throw new Error(data.error || "ISSUE_FAILED");
        show("form-card");
        $("key-input").value = data.key;
        $("key-input").readOnly = true;
        status("تم إنشاء مفتاحك الدائم بنجاح.");
      })
      .catch((error) => {
        issueStarted = false;
        show("key-hero");
        const messages = {
          FAILED_TO_FETCH: "تعذر الاتصال بالسيرفر. تحقق من رابط السيرفر وإعدادات CORS.",
          PLEASE_WAIT: "انتظر 10 ثوانٍ ثم حاول مرة أخرى.",
          KEY_BLOCKED: "هذا المفتاح محظور. تواصل مع الإدارة.",
          INVALID_REQUEST: "إعدادات إصدار المفتاح غير متطابقة مع السيرفر."
        };
        const msg = messages[String(error.message).toUpperCase()] ||
          `فشل الاتصال بالسيرفر: ${error.message}`;
        status(msg, true);
      });
  }

  $("start-btn")?.addEventListener("click", () => {
    step = 0;
    showGate();
  });

  // يبدأ العداد فور الضغط على زر القناة: 8، 7، ...، 0.
  // يفتح الرابط في تبويب جديد، ويكمل العداد في صفحة البوابة.
  $("join-link")?.addEventListener("click", () => {
    if (counting) return;
    counting = true;
    countdownValue = 8;
    const box = $("countdown-box");
    const number = $("countdown-number");
    const text = $("countdown-text");
    const link = $("join-link");
    box.hidden = false;
    link.classList.add("is-counting");
    link.setAttribute("aria-disabled", "true");
    number.textContent = "8";
    box.querySelector(".countdown-ring").style.setProperty("--count-progress", "100%");
    text.textContent = "جارٍ العد التنازلي للخطوة التالية...";
    clearInterval(countdownTimer);
    countdownTimer = window.setInterval(() => {
      countdownValue -= 1;
      number.textContent = String(countdownValue);
      box.querySelector(".countdown-ring").style.setProperty("--count-progress", `${countdownValue / 8 * 100}%`);
      number.style.animation = "none";
      void number.offsetWidth;
      number.style.animation = "numberPop .35s ease";
      if (countdownValue <= 0) {
        clearInterval(countdownTimer);
        counting = false;
        text.textContent = "اكتمل العد التنازلي ✓";
        window.setTimeout(() => {
          step += 1;
          if (step < channels.length) renderStep();
          else issueKey();
        }, 450);
      }
    }, 1000);
  });

  $("verify-btn")?.addEventListener("click", async () => {
    const key = ($("key-input")?.value || "").trim().toUpperCase();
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, version: APP_VERSION, deviceId: deviceId() }),
        cache: "no-store"
      });
      const data = await response.json();
      if (!response.ok || !data.valid) throw new Error(data.error || `HTTP_${response.status}`);
      show("result-card");
      $("result-icon").textContent = "✓";
      $("result-title").textContent = "تم التحقق بنجاح";
      $("result-message").textContent = "مفتاحك صالح ومرتبط بهذا الجهاز.";
      status("");
    } catch (error) {
      status(`تعذر التحقق: ${error.message}`, true);
    } finally {
      button.disabled = false;
    }
  });

  $("again-btn")?.addEventListener("click", () => {
    issueStarted = false;
    show("welcome-screen");
    status("");
  });

  // فحص بسيط للسيرفر لا يعتمد على مسار إصدار المفاتيح.
  fetch(`${API_BASE}/`, { cache: "no-store" }).catch(() => {
    const online = document.querySelector(".online");
    if (online) online.innerHTML = '<span></span> تعذر فحص السيرفر';
  });
})();
