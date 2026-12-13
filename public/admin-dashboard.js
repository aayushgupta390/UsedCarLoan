function esc(s) {
  const d = document.createElement('div');
  d.textContent = s ?? '';
  return d.innerHTML;
}

// Prefills a request template from known lead data; DSA fills in the rest
// (ApplicationFormNo, OTP, dealer/vehicle details) once the loan is sanctioned.
function buildIciciTemplate(action, lead) {
  const [firstName, ...rest] = (lead.fullName || '').trim().split(/\s+/);
  const lastName = rest.join(' ');

  if (action === 'file-generator') {
    return {
      toemail: lead.email || '',
      filetype: 'Sanction',
      Ecode: '',
      Referral_code: '',
      FirstName: firstName || '',
      LastName: lastName || '',
      Dob: '',
      Pan: '',
      Gender: '',
      Manufacturer_Id: '',
      MailingAddress: lead.city || '',
      Email: lead.email || '',
      MobileNo: lead.phone || '',
      City: lead.city || '',
      State: '',
      Pincode: '',
      BankName: 'ICICI',
      AccountNo: '',
      BranchId: '',
      BranchName: '',
      Loan_amount: lead.loanAmount || '',
      Tenure: '',
      Rate_of_Interest: '',
      ProcessingFee: '',
      EMI: '',
      Title: '',
      ApplicationFormNo: '',
    };
  }

  if (action === 'auto-mail') {
    return {
      toemail: lead.email || '',
      filetype: 'Sanction',
      ApplicationFormNo: '',
      file: '',
      Dealer: '',
      FirstName: firstName || '',
      LastName: lastName || '',
      RateOfInterest: '',
      EMI_Start_Date: '',
      EMI_End_Date: '',
      LoanAmount: lead.loanAmount || '',
      LoanTenure: '',
      EMI: '',
    };
  }

  // loan-disbursal
  return {
    MobileNumber: lead.phone || '',
    TransactionIdentifier: '',
    ApplicationFormNo: '',
    OTP: '',
    DealerAcctNumber: '',
    ProductCode: '',
    LoanAmount: lead.loanAmount || '',
    LoanTenure: '',
    EMI: '',
    RateOfInterest: '',
    toemail: lead.email || '',
    filetype: 'DeliveryOrder',
    Dealer_Supplier_Name: '',
    Registration_Type: '',
    City: lead.city || '',
    State: '',
    Pincode: '',
    FacilityType: 'Loan',
    Customer: 'ICICI',
    Disbursement_amount: '',
    loan_amount: lead.loanAmount || '',
    EMI_amount: '',
    Processing_fees: '',
    Stamp_duty: '',
    Documentation_charges: '',
    CIBIL_charges: '',
    RC_collection_fees: '',
    ExShowroom_price: '',
    OnRoad_price: '',
    Margin_Money: '',
    Manufacturer_name: '',
    Model: lead.carMakeModel || '',
    SubModel: '',
    favour: 'ICICI BANK',
    Sold_to: lead.fullName || '',
    txn_Date_Time: '',
    EMI_Start_Date: '',
    EMI_End_Date: '',
    Branch_Code: '',
    Cust_FNAME: firstName || '',
    Cust_LNAME: lastName || '',
    DOB: '',
    add1: '',
    add2: '',
    add3: '',
    zipcode: '',
    Manufacturer_ID: '',
    Make_ID: '',
    Model_ID: '',
    Bank_Acc_No: '',
    Acct_Number: '',
    sex: '',
    Marital_Status: '',
    Cust_ID: '',
    panno: '',
    CustEmailID: lead.email || '',
    applicationId: '',
  };
}

let currentLeadId = null;

function openIciciModal(lead) {
  currentLeadId = lead.id;
  const select = document.getElementById('iciciAction');
  document.getElementById('iciciResult').style.display = 'none';
  document.getElementById('iciciPayload').value = JSON.stringify(buildIciciTemplate(select.value, lead), null, 2);
  document.getElementById('iciciModal').dataset.lead = JSON.stringify(lead);
  document.getElementById('iciciModal').classList.add('open');
}

document.getElementById('iciciAction').addEventListener('change', () => {
  const lead = JSON.parse(document.getElementById('iciciModal').dataset.lead || '{}');
  document.getElementById('iciciPayload').value = JSON.stringify(buildIciciTemplate(document.getElementById('iciciAction').value, lead), null, 2);
});

document.getElementById('iciciClose').addEventListener('click', () => {
  document.getElementById('iciciModal').classList.remove('open');
});

document.getElementById('iciciSend').addEventListener('click', async () => {
  const action = document.getElementById('iciciAction').value;
  const resultEl = document.getElementById('iciciResult');
  let payload;
  try {
    payload = JSON.parse(document.getElementById('iciciPayload').value);
  } catch {
    resultEl.style.display = 'block';
    resultEl.textContent = 'Payload is not valid JSON.';
    return;
  }
  resultEl.style.display = 'block';
  resultEl.textContent = 'Sending...';
  try {
    const res = await fetch(`/admin/api/leads/${encodeURIComponent(currentLeadId)}/icici/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    resultEl.textContent = JSON.stringify(data, null, 2);
  } catch (err) {
    resultEl.textContent = `Request failed: ${err.message}`;
  }
});

async function loadLeads() {
  const res = await fetch('/admin/api/leads');
  if (res.status === 401) { window.location.href = '/admin/login.html'; return; }
  const data = await res.json();
  const tbody = document.querySelector('#leadsTable tbody');
  tbody.innerHTML = '';
  if (!data.leads.length) {
    document.getElementById('emptyMsg').style.display = 'block';
    return;
  }
  for (const l of data.leads) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${esc(new Date(l.submittedAt).toLocaleString())}</td>
      <td>${esc(l.fullName)}</td>
      <td>${esc(l.phone)}</td>
      <td>${esc(l.email)}</td>
      <td>${esc(l.city)}</td>
      <td>${esc(l.carType)}</td>
      <td>${esc(l.carMakeModel)}</td>
      <td>${esc(l.loanAmount)}</td>
      <td>${esc(l.downPayment)}</td>
      <td>${esc(l.employmentType)}</td>
      <td>${esc(l.employer)}</td>
      <td>${esc(l.monthlyIncome)}</td>
      <td>${esc(l.message)}</td>
      <td></td>
    `;
    const btn = document.createElement('button');
    btn.className = 'icici-btn';
    btn.textContent = 'ICICI API';
    btn.addEventListener('click', () => openIciciModal(l));
    tr.lastElementChild.appendChild(btn);
    tbody.appendChild(tr);
  }
}

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await fetch('/admin/api/logout', { method: 'POST' });
  window.location.href = '/admin/login.html';
});

loadLeads();
