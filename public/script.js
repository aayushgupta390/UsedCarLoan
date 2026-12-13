const form = document.getElementById('leadForm');
const statusEl = document.getElementById('formStatus');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  statusEl.textContent = '';
  statusEl.className = '';

  if (!form.reportValidity()) return;

  const submitBtn = form.querySelector('.submit-btn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting...';

  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());
  payload.consent = form.consent.checked;

  try {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (res.ok && data.ok) {
      statusEl.textContent = 'Thank you! We received your details and will call you back shortly.';
      statusEl.className = 'success';
      form.reset();
    } else {
      statusEl.textContent = (data.errors && data.errors.join(' ')) || 'Something went wrong. Please try again.';
      statusEl.className = 'error';
    }
  } catch {
    statusEl.textContent = 'Network error. Please check your connection and try again.';
    statusEl.className = 'error';
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit My Details';
  }
});
