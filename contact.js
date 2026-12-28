'use strict';
// Replace the empty value with the form ID from Formspree (the part after /f/).
const FORM_ID = 'mqpbnaae';
const form = document.getElementById('contact-form');
if (/^[a-z0-9]{6,32}$/i.test(FORM_ID) && form) {
  form.action = 'https://formspree.io/f/' + FORM_ID;
  document.querySelectorAll('[data-online]').forEach(element => { element.hidden = false; });
  const status = document.getElementById('form-status');
  const submit = form.querySelector('button[type="submit"]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.dataset.state = '';
    status.textContent = 'Sending your message…';
    try {
      const payload = new FormData(form);
      const response = await fetch(form.action, {
        method: 'POST', body: payload, headers: { Accept: 'application/json' }
      });
      if (!response.ok) throw new Error('Submission failed');
      form.reset();
      status.dataset.state = 'success';
      status.textContent = 'Your message was sent. Thank you! We will contact you about your inquiry.';
      // Only the category is shared with the optional customer account.
      document.dispatchEvent(new CustomEvent('plumbing-request-sent', { detail: { serviceType: String(payload.get('service') || '') } }));
    } catch {
      status.dataset.state = 'error';
      status.textContent = 'Your message could not be sent. Please try again or call (931) 219-7488.';
    } finally {
      submit.disabled = false;
    }
  });
}
