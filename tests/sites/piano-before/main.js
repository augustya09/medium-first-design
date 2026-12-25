// Navigation, FAQ, booking form and click tracking.
document.getElementById('navToggle').addEventListener('click', () => {
  document.getElementById('navLinks').classList.toggle('open');
});
document.querySelectorAll('.faq-q').forEach((q) => {
  q.addEventListener('click', () => q.parentElement.classList.toggle('open'));
});
window.trackLog = [];
document.querySelectorAll('[data-track]').forEach((el) => {
  el.addEventListener('click', () => window.trackLog.push(el.dataset.track));
});
const form = document.getElementById('bookingForm');
const statusEl = document.getElementById('formStatus');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!form.checkValidity()) {
    statusEl.textContent = 'Please fill in your name, email and the service you need.';
    return;
  }
  // The live site posts to /api/booking; this copy only confirms.
  statusEl.textContent = 'Thank you. We will call you back within one working day.';
  form.reset();
});
