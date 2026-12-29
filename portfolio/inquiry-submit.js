// Loaded only when a visitor submits an inquiry. Never cache or reuse a challenge token.
let loading;
function loadWidget() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      clearTimeout(timer);
      loading = undefined;
      script.remove();
      reject(new Error('Verification could not load. Allow Cloudflare and try again.'));
    };
    const timer = setTimeout(fail, 15000);
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      if (!window.turnstile) return fail();
      resolve(window.turnstile);
    };
    document.head.append(script);
  });
  return loading;
}

async function verify(form, sitekey) {
  const api = await loadWidget();
  const slot = document.createElement('div');
  slot.style.gridColumn = '1 / -1';
  const group = [...form.children].find(child => child.matches('button[type=submit]') || child.querySelector('button[type=submit]'));
  form.insertBefore(slot, group || null);
  let widget, timer;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error('Verification was not completed. Please submit again.'));
      timer = setTimeout(fail, 120000);
      widget = api.render(slot, {
        sitekey, action:'inquiry', theme:'auto', size:slot.clientWidth < 320 ? 'compact' : 'flexible',
        'response-field':false, retry:'never',
        callback:token => token ? resolve(token) : fail(),
        'expired-callback':fail, 'timeout-callback':fail, 'error-callback':fail
      });
      if (slot.getBoundingClientRect().bottom > innerHeight) slot.scrollIntoView({block:'center'});
    });
  } finally {
    clearTimeout(timer);
    if (widget != null) api.remove(widget);
    slot.remove();
  }
}

export async function sendInquiry(form, data) {
  const config = await fetch('/api/public/inquiry-verification',{cache:'no-store', signal:AbortSignal.timeout(10000)});
  if (!config.ok) throw new Error('Verification settings unavailable. Please try again.');
  const {siteKey} = await config.json();
  const body = {...data};
  if (siteKey) body.turnstileToken = await verify(form,siteKey);
  return fetch('/api/public/inquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
}
