async function issuePersonalKey(){
  $('gate-screen').hidden = true;
  $('key-hero').hidden = false;
  $('form-card').hidden = true;
  $('result-card').hidden = true;

  $('status').textContent = 'جارٍ إنشاء مفتاحك الشخصي...';

  try {
    const response = await fetch(API_BASE + '/issue', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        version: APP_VERSION,
        deviceId: getDeviceId()
      }),
      cache: 'no-store'
    });

    const raw = await response.text();

    let data;

    try {
      data = raw ? JSON.parse(raw) : {};
    } catch (error) {
      throw new Error('السيرفر أرسل بيانات غير صالحة.');
    }

    if (!response.ok) {
      throw new Error(
        data.error || data.message ||
        'خطأ في السيرفر: ' + response.status
      );
    }

    if (!data.key) {
      throw new Error('لم يتم إنشاء المفتاح.');
    }

    $('form-card').hidden = false;
    input.value = data.key;

    $('status').textContent =
      'تم إنشاء مفتاحك بنجاح. احتفظ به.';

  } catch (error) {
    $('status').textContent =
      error.message || 'تعذر الاتصال بالسيرفر.';
  }
}
