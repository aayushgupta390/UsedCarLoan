// Server-side validation & sanitization for the public lead form.
// Never trust client input - re-validate everything here.

const MAX_LEN = {
  fullName: 100,
  phone: 20,
  email: 100,
  city: 60,
  carType: 20,
  carMakeModel: 100,
  loanAmount: 20,
  downPayment: 20,
  employmentType: 30,
  employer: 100,
  monthlyIncome: 20,
  message: 500,
};

const PHONE_RE = /^[0-9+\-\s()]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateLead(body) {
  const errors = [];

  const fullName = clean(body.fullName, MAX_LEN.fullName);
  if (!fullName) errors.push('Full name is required.');

  const phone = clean(body.phone, MAX_LEN.phone);
  if (!phone || !PHONE_RE.test(phone)) errors.push('A valid phone number is required.');

  const email = clean(body.email, MAX_LEN.email);
  if (email && !EMAIL_RE.test(email)) errors.push('Email address looks invalid.');

  const city = clean(body.city, MAX_LEN.city);
  const carType = clean(body.carType, MAX_LEN.carType);
  const carMakeModel = clean(body.carMakeModel, MAX_LEN.carMakeModel);
  const loanAmount = clean(body.loanAmount, MAX_LEN.loanAmount);
  const downPayment = clean(body.downPayment, MAX_LEN.downPayment);
  const employmentType = clean(body.employmentType, MAX_LEN.employmentType);
  const employer = clean(body.employer, MAX_LEN.employer);
  const monthlyIncome = clean(body.monthlyIncome, MAX_LEN.monthlyIncome);
  const message = clean(body.message, MAX_LEN.message);
  const consent = body.consent === true || body.consent === 'true' || body.consent === 'on';

  if (!consent) errors.push('You must agree to be contacted before submitting.');

  return {
    valid: errors.length === 0,
    errors,
    data: {
      fullName,
      phone,
      email,
      city,
      carType,
      carMakeModel,
      loanAmount,
      downPayment,
      employmentType,
      employer,
      monthlyIncome,
      message,
      consent: true,
    },
  };
}

module.exports = { validateLead };
