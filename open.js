// Adresteki değeri doğrular ve uygulama bağlantısını kurar.
const targets = {
  venue: { param: 'id', pattern: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, link: (v) => `meetspot://venue/${v}` },
  register: { param: 'ref', pattern: /^[A-Za-z0-9_-]{1,64}$/, link: (v) => `meetspot://register?ref=${v}` },
};
const target = targets[document.body.dataset.target];
const value = new URLSearchParams(location.search).get(target.param) ?? '';
if (target.pattern.test(value)) {
  document.querySelector('.open').href = target.link(value);
  for (const el of document.querySelectorAll('[data-code]')) el.textContent = value;
} else {
  document.getElementById('valid').hidden = true;
  document.getElementById('invalid').hidden = false;
}
