// State Management
let investments = JSON.parse(localStorage.getItem('bank_investments')) || [];
let currentFilter = 'all';
let currentView = 'dashboard';
let editId = null;
let currentMaturityFilter = 15; // Default to 15 days

// Selectors
const mainForm = document.getElementById('investment-form');
const totalAmountEl = document.getElementById('total-amount');
const avgInterestEl = document.getElementById('avg-interest');
const bankCountEl = document.getElementById('bank-count');
const viewTitleEl = document.getElementById('current-view-title');
const fdSelector = document.getElementById('fd-selector');
const mgmtContent = document.getElementById('fd-management-content');
const unifiedForm = document.getElementById('unified-tx-form');
const mgmtEditFdBtn = document.getElementById('mgmt-edit-fd-btn');

// Buttons
const submitBtn = document.getElementById('submit-btn');
const updateBtn = document.getElementById('update-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const themeToggle = document.getElementById('theme-toggle');

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    setupNavigation();
    setupFormAutoCalc();
    setupTheme();
    setupSettings(); // New
    initReportDates(); // Initialize report dates to fiscal year
    switchView('dashboard');
    document.getElementById('date').valueAsDate = new Date();
    document.getElementById('uni-date').valueAsDate = new Date(); // Initialize unified date
});

function initReportDates() {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth(); // 0-indexed

    let fiscalYearStart;
    if (currentMonth >= 3) { // April or later
        fiscalYearStart = currentYear;
    } else {
        fiscalYearStart = currentYear - 1;
    }

    const fromDate = `${fiscalYearStart}-04-01`;
    const toDate = `${fiscalYearStart + 1}-03-31`;

    const stmtFrom = document.getElementById('stmt-from-date');
    const stmtTo = document.getElementById('stmt-to-date');
    const projFrom = document.getElementById('proj-from-date');
    const projTo = document.getElementById('proj-to-date');

    if (stmtFrom) stmtFrom.value = fromDate;
    if (stmtTo) stmtTo.value = toDate;
    if (projFrom) projFrom.value = fromDate;
    if (projTo) projTo.value = toDate;
}

function setupSettings() {
    const openingSetting = document.getElementById('setting-show-opening');
    // Default to true if not set
    const saved = localStorage.getItem('setting_show_opening') !== 'false';
    openingSetting.checked = saved;
    if (localStorage.getItem('setting_show_opening') === null) {
        localStorage.setItem('setting_show_opening', 'true');
    }

    openingSetting.addEventListener('change', (e) => {
        localStorage.setItem('setting_show_opening', e.target.checked);
        // Force update if we are in manage-fd
        if (currentView === 'manage-fd') {
            const id = fdSelector.value;
            if (id) updateLedgerView(id);
        }
    });
}

// Theme Management
function setupTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        updateThemeUI(true);
    }

    themeToggle.addEventListener('click', () => {
        const isLight = document.body.classList.toggle('light-theme');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
        updateThemeUI(isLight);
    });
}

function updateThemeUI(isLight) {
    const moonIcon = document.getElementById('moon-icon');
    const sunIcon = document.getElementById('sun-icon');
    const themeText = document.getElementById('theme-text');

    if (isLight) {
        moonIcon.style.display = 'none';
        sunIcon.style.display = 'block';
        themeText.textContent = 'Night Mode';
    } else {
        moonIcon.style.display = 'block';
        sunIcon.style.display = 'none';
        themeText.textContent = 'Day Mode';
    }
}

// View Navigation Logic
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item[data-view]');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');

            const viewId = item.getAttribute('data-view');
            switchView(viewId);
        });
    });
}

function switchView(viewId) {
    currentView = viewId;
    document.body.setAttribute('data-current-view', viewId);

    // Hide all views
    document.querySelectorAll('.app-view').forEach(view => {
        view.classList.remove('active');
    });

    // Show selected view
    const activeView = document.getElementById(`view-${viewId}`);
    if (activeView) activeView.classList.add('active');

    // Reset edit states
    if (viewId !== 'manage-fd') {
        if (typeof cancelEditTransaction === 'function') cancelEditTransaction();
        if (mgmtEditFdBtn) mgmtEditFdBtn.style.display = 'none';
    }

    // Update header title
    const titles = {
        'dashboard': 'Home Dashboard',
        'deposit-open': 'Deposit Open',
        'all-investments': 'All Investments',
        'interest-statement': 'Interest Statement Report',
        'actual-interest': 'Actual Interest Summary',
        'interest-projections': 'Interest Projections Report',
        'manage-fd': 'Manage FD (Ledger)',
        'bank-report': 'Bank-wise Report',
        'quarterly-yield': 'Quarterly Interest Analysis',
        'deposit-report': 'Deposit-wise Report',
        'backup-restore': 'Backup & Restore',
        'closed-fds': 'Closed FD History'
    };
    viewTitleEl.textContent = titles[viewId] || 'Dashboard';

    if (viewId === 'quarterly-yield') renderQuarterlyYield();
    if (viewId === 'actual-interest') renderActualInterestSummary();
    if (viewId === 'monthly-maturity') {
        populateMonthlyYearSelect();
        renderMonthlyMaturity();
    }
    if (viewId === 'upcoming-maturity') {
        renderUpcomingMaturity();
    }

    updateUI();
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
}

function getDays360Inclusive(startDate, endDate) {
    let d1 = new Date(startDate);
    let d2 = new Date(endDate);

    let day1 = d1.getDate();
    let month1 = d1.getMonth();
    let year1 = d1.getFullYear();

    let day2 = d2.getDate();
    let month2 = d2.getMonth();
    let year2 = d2.getFullYear();

    // Standard 30/360 (Inclusive of the last day as often used in banking for full months)
    // Adjust days to 30 for months that are full
    if (day1 > 30) day1 = 30;
    if (day2 > 30) day2 = 30;

    // For inclusive range (like 1st to 31st), we add 1 day to the diff
    return (year2 - year1) * 360 + (month2 - month1) * 30 + (day2 - day1) + 1;
}

function toTitleCase(str) {
    if (!str) return '';
    return str.toLowerCase().split(' ').map(word => {
        return word.charAt(0).toUpperCase() + word.slice(1);
    }).join(' ');
}

function formatPeriod(inv) {
    if (!inv.period) return '-';
    // Handle both old (number) and new (value from dropdown) period storage
    // If period is an object, it's from the rejected tabbed version
    if (typeof inv.period === 'object') {
        const parts = [];
        if (inv.period.y) parts.push(`${inv.period.y}Y`);
        if (inv.period.m) parts.push(`${inv.period.m}M`);
        if (inv.period.d) parts.push(`${inv.period.d}D`);
        return parts.length > 0 ? parts.join(' ') : '0D';
    }
    const unit = inv.periodUnit || 'Month';
    return `${inv.period} ${unit}${inv.period > 1 ? 's' : ''}`;
}

// Maturity Date Logic
function setupFormAutoCalc() {
    const openingDateInput = document.getElementById('date');
    const maturityDateInput = document.getElementById('maturityDate');
    const amountInput = document.getElementById('amount');
    const interestInput = document.getElementById('interest');
    const interestTypeInput = document.getElementById('interestType');
    const maturityAmountInput = document.getElementById('maturityAmount');
    const misPayoutGroup = document.getElementById('misPayoutGroup');
    const misPayoutInput = document.getElementById('misPayout');

    // Period Inputs
    const periodInput = document.getElementById('period');
    const periodUnitInput = document.getElementById('period-unit');

    const updateCalculations = () => {
        // Update Maturity Date
        if (openingDateInput.value && periodInput.value) {
            const date = new Date(openingDateInput.value);
            const value = parseInt(periodInput.value) || 0;
            const unit = periodUnitInput.value;
            let totalMonths = 0;

            if (unit === 'Year') {
                date.setFullYear(date.getFullYear() + value);
                totalMonths = value * 12;
            } else if (unit === 'Month') {
                date.setMonth(date.getMonth() + value);
                totalMonths = value;
            } else if (unit === 'Days') {
                date.setDate(date.getDate() + value);
                totalMonths = value / 30.44;
            }

            if (!isNaN(date.getTime())) {
                maturityDateInput.value = date.toISOString().split('T')[0];
            }

            // Update Maturity Amount
            const P = parseFloat(amountInput.value);
            const r = parseFloat(interestInput.value) / 100;
            const type = interestTypeInput.value;

            if (!isNaN(P) && !isNaN(r) && totalMonths > 0) {
                let A = 0;
                const t = totalMonths / 12;

                if (type.startsWith('MIS')) {
                    A = P;
                } else if (type === 'Simple') {
                    A = P * (1 + r * t);
                } else {
                    let n = 1; // Default yearly
                    if (type === 'Quarterly') n = 4;
                    if (type === 'Half-yearly') n = 2;
                    A = P * Math.pow((1 + r / n), n * t);
                }
                maturityAmountInput.value = Math.round(A);

                // Update MIS Payout
                if (type === 'MIS Monthly') {
                    misPayoutGroup.style.display = 'block';
                    misPayoutInput.value = Math.round((P * r) / 12);
                } else if (type === 'MIS Quarterly') {
                    misPayoutGroup.style.display = 'block';
                    misPayoutInput.value = Math.round((P * r) / 4);
                } else {
                    misPayoutGroup.style.display = 'none';
                    misPayoutInput.value = '';
                }
            } else {
                maturityAmountInput.value = '';
                misPayoutGroup.style.display = 'none';
                misPayoutInput.value = '';
            }
        }
    };

    // Trigger on load if editing
    if (editId) updateCalculations();

    openingDateInput.addEventListener('change', updateCalculations);
    periodInput.addEventListener('input', updateCalculations);
    periodUnitInput.addEventListener('change', updateCalculations);
    amountInput.addEventListener('input', updateCalculations);
    interestInput.addEventListener('input', updateCalculations);
    interestTypeInput.addEventListener('change', updateCalculations);
}

// Form Actions
mainForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const invData = {
        bankName: toTitleCase(document.getElementById('bankName').value),
        bankGl: document.getElementById('bankGl').value.toUpperCase(),
        accNo: document.getElementById('accNo').value.toUpperCase(),
        branch: toTitleCase(document.getElementById('branch').value),
        date: document.getElementById('date').value,
        period: document.getElementById('period-unit').value === 'ymd'
            ? { y: parseInt(document.getElementById('period-y').value) || 0, m: parseInt(document.getElementById('period-m').value) || 0, d: parseInt(document.getElementById('period-d').value) || 0 }
            : document.getElementById('period').value,
        periodUnit: document.getElementById('period-unit').value,
        maturityDate: document.getElementById('maturityDate').value,
        interestType: document.getElementById('interestType').value,
        dayCount: document.getElementById('dayCount').value,
        maturityAmount: Math.round(parseFloat(document.getElementById('maturityAmount').value || 0)),
        amount: parseFloat(document.getElementById('amount').value),
        interest: parseFloat(document.getElementById('interest').value || 0),
        transactions: []
    };

    if (editId) {
        // Update existing
        const index = investments.findIndex(inv => inv.id === editId);
        investments[index] = { ...investments[index], ...invData };
        cancelEdit();
    } else {
        // Add new
        investments.push({ id: Date.now(), ...invData });
    }

    saveData();
    updateUI();

    if (editId) {
        cancelEdit();
        switchView('all-investments');
        updateNavActive('all-investments');
    } else {
        // Fast entry optimization: Keep on page, show feedback, reset and focus
        const originalText = submitBtn.innerHTML;
        submitBtn.innerHTML = '✅ Saved!';
        submitBtn.style.background = '#10b981';
        submitBtn.disabled = true;

        setTimeout(() => {
            submitBtn.innerHTML = originalText;
            submitBtn.style.background = '';
            submitBtn.disabled = false;

            mainForm.reset();
            document.getElementById('date').valueAsDate = new Date();
            document.getElementById('bankName').focus();
        }, 1500);
    }
});

updateBtn.addEventListener('click', () => {
    mainForm.requestSubmit();
});

cancelEditBtn.addEventListener('click', cancelEdit);

function cancelEdit() {
    editId = null;
    mainForm.reset();
    document.getElementById('edit-id').value = '';

    submitBtn.style.display = 'block';
    updateBtn.style.display = 'none';
    cancelEditBtn.style.display = 'none';

    document.getElementById('date').valueAsDate = new Date();
}

function updateNavActive(viewId) {
    const navItems = document.querySelectorAll('.nav-item[data-view]');
    navItems.forEach(i => {
        i.classList.toggle('active', i.getAttribute('data-view') === viewId);
    });
}

// UI Updates & Reporting Data
function updateUI() {
    updateStats();

    if (currentView === 'dashboard') renderDashboard();
    if (currentView === 'all-investments') renderAllInvestments();
    if (currentView === 'interest-statement') renderInterestStatement();
    if (currentView === 'interest-projections') renderInterestProjections();
    if (currentView === 'manage-fd') renderManageFD();
    if (currentView === 'bank-report') renderBankReport();
    if (currentView === 'bank-summary') renderBankSummary();
    if (currentView === 'quarterly-yield') renderQuarterlyYield();
    if (currentView === 'deposit-report') renderDepositReport();
    if (currentView === 'closed-fds') renderClosedFDs();

    renderTabs(); // Ensure bank filters and suggestions are always up to date
}

function updateStats() {
    const activeInvestments = investments.filter(inv => !inv.closed);
    const total = activeInvestments.reduce((sum, inv) => sum + inv.amount, 0);
    const uniqueBanks = new Set(activeInvestments.map(inv => inv.bankName)).size;
    let weightedSum = 0;
    activeInvestments.forEach(inv => weightedSum += (inv.amount * inv.interest));
    const avgInterest = total > 0 ? (weightedSum / total) : 0;

    totalAmountEl.textContent = `Rs. ${Math.round(total).toLocaleString('en-IN')}`;
    bankCountEl.textContent = uniqueBanks;
    avgInterestEl.textContent = `${avgInterest.toFixed(2)}%`;

    // Make cards clickable
    const avgCard = avgInterestEl.closest('.stat-card');
    if (avgCard) {
        avgCard.classList.add('clickable');
        avgCard.onclick = openRateModal;
        avgCard.title = "Click to see Bank-wise rates";
    }

    const bankCard = bankCountEl.closest('.stat-card');
    if (bankCard) {
        bankCard.classList.add('clickable');
        bankCard.onclick = openBankModal;
        bankCard.title = "Click to see Active Banks";
    }

    const balanceCard = document.getElementById('dash-total-balance') ? document.getElementById('dash-total-balance').closest('.dash-card') : null;
    if (balanceCard) {
        balanceCard.classList.add('clickable');
        balanceCard.onclick = openBalanceModal;
        balanceCard.title = "Click to see Bank-wise Balance";
    }
}

window.openBalanceModal = () => {
    const activeInvestments = investments.filter(inv => !inv.closed);
    const bankData = {};

    activeInvestments.forEach(inv => {
        if (!bankData[inv.bankName]) {
            bankData[inv.bankName] = { principal: 0, interest: 0, tds: 0 };
        }
        bankData[inv.bankName].principal += inv.amount;

        (inv.transactions || []).forEach(t => {
            const intAmnt = t.interestAmount || 0;
            const tdsAmnt = t.tdsAmount || 0;
            if (t.impact === 'fd') {
                bankData[inv.bankName].interest += intAmnt;
                bankData[inv.bankName].tds += tdsAmnt;
            } else {
                // Bank entries don't affect FD principal balance but are part of the 'total growth'
                // However, for 'Current Balance' of the FD portfolio, we usually track what's in the FDs.
                // If the user wants 'Bank Account' impact to be included in 'Bank-wise Balance', we add it.
                bankData[inv.bankName].interest += intAmnt;
                bankData[inv.bankName].tds += tdsAmnt;
            }
        });
    });

    const content = document.getElementById('balance-breakdown-content');
    const sortedBanks = Object.keys(bankData).sort();

    if (sortedBanks.length === 0) {
        content.innerHTML = '<p style="text-align:center; padding: 2rem; opacity: 0.6;">No active investments found.</p>';
    } else {
        content.innerHTML = sortedBanks.map(bank => {
            const data = bankData[bank];
            const netBalance = data.principal + data.interest - data.tds;
            return `
                <div style="padding: 1.2rem; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <div style="font-weight: 600; font-size: 1.1rem; margin-bottom: 0.25rem;">${bank}</div>
                        <div style="font-size: 0.8rem; opacity: 0.7;">
                            Principal: ₹${Math.round(data.principal).toLocaleString('en-IN')} | 
                            Int: <span style="color:#10b981;">+₹${Math.round(data.interest).toLocaleString('en-IN')}</span> | 
                            TDS: <span style="color:#ef4444;">-₹${Math.round(data.tds).toLocaleString('en-IN')}</span>
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 0.8rem; opacity: 0.6; margin-bottom: 0.2rem;">Net Balance</div>
                        <div style="font-weight: 700; font-size: 1.2rem; color: var(--primary);">
                            ₹${Math.round(netBalance).toLocaleString('en-IN')}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }
    document.getElementById('balance-breakdown-modal').style.display = 'flex';
};

window.closeBalanceModal = () => {
    document.getElementById('balance-breakdown-modal').style.display = 'none';
};

window.exportBalanceModalPDF = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const activeInvestments = investments.filter(inv => !inv.closed);
    const bankData = {};

    activeInvestments.forEach(inv => {
        if (!bankData[inv.bankName]) {
            bankData[inv.bankName] = { principal: 0, interest: 0, tds: 0 };
        }
        bankData[inv.bankName].principal += inv.amount;
        (inv.transactions || []).forEach(t => {
            bankData[inv.bankName].interest += (t.interestAmount || 0);
            bankData[inv.bankName].tds += (t.tdsAmount || 0);
        });
    });

    const tableData = [];
    let grandP = 0, grandI = 0, grandT = 0;

    Object.keys(bankData).sort().forEach(bank => {
        const d = bankData[bank];
        const net = d.principal + d.interest - d.tds;
        grandP += d.principal; grandI += d.interest; grandT += d.tds;
        tableData.push([
            bank,
            Math.round(d.principal).toLocaleString('en-IN'),
            Math.round(d.interest).toLocaleString('en-IN'),
            Math.round(d.tds).toLocaleString('en-IN'),
            Math.round(net).toLocaleString('en-IN')
        ]);
    });

    tableData.push([
        'GRAND TOTAL',
        Math.round(grandP).toLocaleString('en-IN'),
        Math.round(grandI).toLocaleString('en-IN'),
        Math.round(grandT).toLocaleString('en-IN'),
        Math.round(grandP + grandI - grandT).toLocaleString('en-IN')
    ]);

    doc.setFontSize(18);
    doc.text("Bank-wise Balance Breakdown", 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);

    doc.autoTable({
        head: [['Bank Name', 'Principal', 'Total Interest', 'Total TDS', 'Net Balance']],
        body: tableData,
        startY: 40,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
        didParseCell: (data) => {
            if (data.section === 'body' && data.row.index === tableData.length - 1) {
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.fillColor = [240, 240, 240];
            }
        }
    });

    doc.save(`Bank_wise_Balance_Report_${new Date().toISOString().split('T')[0]}.pdf`);
};

window.openBankModal = () => {
    const activeInvestments = investments.filter(inv => !inv.closed);
    const uniqueBanks = [...new Set(activeInvestments.map(inv => inv.bankName))].sort();

    const content = document.getElementById('bank-list-content');
    if (uniqueBanks.length === 0) {
        content.innerHTML = '<p style="text-align:center; padding: 2rem; opacity: 0.6;">No active banks found.</p>';
    } else {
        content.innerHTML = uniqueBanks.map(bank => `
            <div style="padding: 1rem; border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 1rem;">
                <div style="width: 40px; height: 40px; border-radius: 50%; background: var(--primary); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; flex-shrink: 0;">
                    ${bank.charAt(0).toUpperCase()}
                </div>
                <div style="font-weight: 500; font-size: 1.1rem;">${bank}</div>
            </div>
        `).join('');
    }
    document.getElementById('bank-list-modal').style.display = 'flex';
};

window.closeBankModal = () => {
    document.getElementById('bank-list-modal').style.display = 'none';
};

window.openRateModal = () => {
    const activeInvestments = investments.filter(inv => !inv.closed);
    const bankRates = {};

    activeInvestments.forEach(inv => {
        if (!bankRates[inv.bankName]) {
            bankRates[inv.bankName] = { weightedSum: 0, totalAmount: 0, count: 0 };
        }
        bankRates[inv.bankName].weightedSum += (inv.amount * inv.interest);
        bankRates[inv.bankName].totalAmount += inv.amount;
        bankRates[inv.bankName].count++;
    });

    const list = document.getElementById('rate-breakdown-list');
    const sorted = Object.entries(bankRates).sort((a, b) => b[1].totalAmount - a[1].totalAmount);

    if (sorted.length === 0) {
        list.innerHTML = '<p style="text-align:center; opacity:0.6;">No active investments found.</p>';
    } else {
        list.innerHTML = sorted.map(([name, data]) => {
            const avg = data.weightedSum / data.totalAmount;
            return `
                <div class="rate-item">
                    <div class="rate-info">
                        <span class="rate-bank">${name}</span>
                        <span class="rate-details">${data.count} Deposits • Rs. ${Math.round(data.totalAmount).toLocaleString('en-IN')}</span>
                    </div>
                    <span class="rate-value">${avg.toFixed(2)}%</span>
                </div>
            `;
        }).join('');
    }

    document.getElementById('rate-breakdown-modal').style.display = 'flex';
};

window.closeRateModal = () => {
    document.getElementById('rate-breakdown-modal').style.display = 'none';
};

window.exportRateBreakdownPDF = () => {
    const activeInvestments = investments.filter(inv => !inv.closed);
    if (activeInvestments.length === 0) {
        alert("No active investments to export.");
        return;
    }

    const bankRates = {};
    activeInvestments.forEach(inv => {
        if (!bankRates[inv.bankName]) {
            bankRates[inv.bankName] = { weightedSum: 0, totalAmount: 0, count: 0 };
        }
        bankRates[inv.bankName].weightedSum += (inv.amount * inv.interest);
        bankRates[inv.bankName].totalAmount += inv.amount;
        bankRates[inv.bankName].count++;
    });

    const sorted = Object.entries(bankRates).sort((a, b) => b[1].totalAmount - a[1].totalAmount);

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'pt');

    doc.setFontSize(18);
    doc.text("Interest Rate Breakdown Report", 40, 45);
    doc.setFontSize(10);
    doc.text(`Generated on: ${formatDate(new Date().toISOString().split('T')[0])}`, 40, 65);

    const rows = sorted.map(([name, data]) => {
        const avg = data.weightedSum / data.totalAmount;
        return [
            name,
            data.count,
            `Rs. ${Math.round(data.totalAmount).toLocaleString('en-IN')}`,
            `${avg.toFixed(2)}%`
        ];
    });

    doc.autoTable({
        head: [['Bank Name', 'Deposits', 'Total Invested', 'Avg. Rate']],
        body: rows,
        startY: 85,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
        styles: { fontSize: 10 }
    });

    doc.save(`Interest_Rate_Breakdown_${new Date().toISOString().split('T')[0]}.pdf`);
};

function renderDashboard() {
    const activeInvestments = investments.filter(inv => !inv.closed);
    const totalOpening = activeInvestments.reduce((sum, inv) => sum + inv.amount, 0);
    const totalMaturityValue = activeInvestments.reduce((sum, inv) => sum + (inv.maturityAmount || 0), 0);

    let totalEarnedNet = 0;
    activeInvestments.forEach(inv => {
        const totalInt = (inv.transactions || [])
            .filter(t => t.impact === 'fd')
            .reduce((sum, t) => sum + (t.interestAmount || 0), 0);
        const totalTds = (inv.transactions || [])
            .filter(t => t.impact === 'fd')
            .reduce((sum, t) => sum + (t.tdsAmount || 0), 0);
        totalEarnedNet += (totalInt - totalTds);
    });

    const currentPortfolioValue = totalOpening + totalEarnedNet;
    const activeCount = activeInvestments.length;

    // Update Cards
    document.getElementById('dash-total-principal').textContent = `Rs. ${Math.round(totalOpening).toLocaleString('en-IN')}`;
    document.getElementById('dash-total-balance').textContent = `Rs. ${Math.round(currentPortfolioValue).toLocaleString('en-IN')}`;
    document.getElementById('dash-total-maturity').textContent = `Rs. ${Math.round(totalMaturityValue).toLocaleString('en-IN')}`;
    document.getElementById('dash-total-interest').textContent = `Rs. ${Math.round(totalEarnedNet).toLocaleString('en-IN')}`;
    document.getElementById('dash-active-count').textContent = activeCount;

    // Update labels to be more descriptive if possible, or just keep figures
    // (We'll assume labels are: Opening, Target Maturity, Earned Int, Active)

    // Render Recent Activity (Last 5)
    const recentList = document.getElementById('recent-deposits-list');
    const recent = [...activeInvestments].sort((a, b) => b.id - a.id).slice(0, 5);

    if (recent.length === 0) {
        recentList.innerHTML = '<div class="empty-state">No investments added yet.</div>';
    } else {
        recentList.innerHTML = recent.map(inv => `
            <div class="activity-item">
                <div class="activity-info">
                    <strong>${inv.bankName}</strong>
                    <small>${formatDate(inv.date)} • ${inv.interest}%</small>
                </div>
                <div class="activity-amount">Rs. ${Math.round(inv.amount).toLocaleString('en-IN')}</div>
            </div>
        `).join('');
    }

    // Render Bank breakdown
    const bankBreakdownList = document.getElementById('bank-breakdown-list');
    const bankGroups = {};
    activeInvestments.forEach(inv => {
        bankGroups[inv.bankName] = (bankGroups[inv.bankName] || 0) + inv.amount;
    });

    const sortedBanks = Object.entries(bankGroups).sort((a, b) => b[1] - a[1]).slice(0, 5);

    if (sortedBanks.length === 0) {
        bankBreakdownList.innerHTML = '<div class="empty-state">No data available.</div>';
    } else {
        bankBreakdownList.innerHTML = sortedBanks.map(([name, total]) => `
            <div class="bank-mini-item">
                <span>${name}</span>
                <strong>Rs. ${Math.round(total).toLocaleString('en-IN')}</strong>
            </div>
        `).join('');
    }
}

function renderAllInvestments() {
    const container = document.getElementById('all-investments-body');
    const showClosed = document.getElementById('toggle-closed-fd') && document.getElementById('toggle-closed-fd').checked;

    let base = currentFilter === 'all' ? investments : investments.filter(inv => inv.bankName === currentFilter);
    if (!showClosed) base = base.filter(inv => !inv.closed);

    renderTabs();

    // Ensure toggle exists
    let toggleBar = document.getElementById('closed-fd-toggle-bar');
    if (!toggleBar) {
        toggleBar = document.createElement('div');
        toggleBar.id = 'closed-fd-toggle-bar';
        toggleBar.style.cssText = 'display:flex;align-items:center;gap:0.5rem;padding:0.5rem 0;font-size:0.85rem;color:var(--text-muted);';
        toggleBar.innerHTML = `<label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;">
            <input type="checkbox" id="toggle-closed-fd" onchange="renderAllInvestments()" style="accent-color:#6366f1;width:16px;height:16px;">
            Show Closed FDs
        </label>`;
        container.parentElement.insertBefore(toggleBar, container);
    }

    // Sort by bank name for grouping
    const filtered = base.sort((a, b) => a.bankName.localeCompare(b.bankName));

    let html = '';
    let lastBank = '';

    filtered.forEach(inv => {
        const totalInt = (inv.transactions || [])
            .filter(t => t.impact === 'fd')
            .reduce((sum, t) => sum + (t.interestAmount || 0), 0);
        const totalTds = (inv.transactions || [])
            .filter(t => t.impact === 'fd')
            .reduce((sum, t) => sum + (t.tdsAmount || 0), 0);
        const currentBalance = inv.amount + totalInt - totalTds;
        const hasTx = inv.transactions && inv.transactions.length > 0;

        const isNewBank = inv.bankName !== lastBank;
        if (isNewBank) lastBank = inv.bankName;

        html += `
            <tr class="inv-row ${inv.closed ? 'closed-fd-row' : ''}" onclick="toggleInvDetail('tx-${inv.id}')" style="cursor:pointer;${inv.closed ? 'opacity:0.65;' : ''}">
                <td>${formatDate(inv.date)}</td>
                <td>
                    ${isNewBank ? `<strong>${inv.bankName}</strong><br><small>${inv.bankGl || '-'}</small>` : ''}
                </td>
                <td>${inv.accNo}<br><small>${inv.branch || '-'}</small></td>
                <td>${formatPeriod(inv)}<br><small>${inv.interest}% ${inv.interestType || 'Simple'}</small></td>
                <td>Rs. ${Math.round(inv.amount).toLocaleString('en-IN')}</td>
                <td style="color:#10b981;">+ Rs. ${Math.round(totalInt).toLocaleString('en-IN')}</td>
                <td style="color:#ef4444;">- Rs. ${Math.round(totalTds).toLocaleString('en-IN')}</td>
                <td style="font-weight:700;">Rs. ${Math.round(currentBalance).toLocaleString('en-IN')}</td>
                <td>${formatDate(inv.maturityDate)}</td>
                <td>Rs. ${Math.round(inv.maturityAmount).toLocaleString('en-IN')}</td>
                <td>
                    ${inv.closed
                ? `<span class="status-badge matured" title="Closed on ${formatDate(inv.closedDate)}">🔒 Closed</span><br><small style="color:var(--text-muted);">${formatDate(inv.closedDate)}</small>`
                : `<div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                            <button class="btn-edit" onclick="event.stopPropagation();prepareEdit(${inv.id})">Edit</button>
                            <button class="btn-delete" onclick="event.stopPropagation();deleteInvestment(${inv.id})">Delete</button>
                            <button class="btn-close-fd" onclick="event.stopPropagation();openCloseFDModal(${inv.id})" title="Close this FD">🔒 Close</button>
                          </div>`
            }
                </td>
            </tr>`;

        if (hasTx) {
            html += `<tr id="tx-${inv.id}" style="display:none;">
                <td colspan="11" style="padding:0;">
                    <table style="width:100%;border-collapse:collapse;background:rgba(99,102,241,0.04);">
                        <thead><tr style="background:rgba(99,102,241,0.12);font-size:0.8rem;">
                            <th style="padding:0.4rem 0.75rem;">Tx Date</th>
                            <th>Remarks</th>
                            <th style="color:#10b981;">Interest</th>
                            <th style="color:#ef4444;">TDS</th>
                            <th>Net</th>
                            <th>Effect</th>
                        </tr></thead><tbody>`;
            inv.transactions.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(t => {
                const net = (t.interestAmount || 0) - (t.tdsAmount || 0);
                html += `<tr style="font-size:0.82rem;">
                    <td style="padding:0.35rem 0.75rem;">${formatDate(t.date)}<br><small>${t.remarks || ''}</small></td>
                    <td>${t.remarks || '-'}</td>
                    <td style="color:#10b981;">+ Rs. ${Math.round(t.interestAmount || 0).toLocaleString('en-IN')}</td>
                    <td style="color:#ef4444;">- Rs. ${Math.round(t.tdsAmount || 0).toLocaleString('en-IN')}</td>
                    <td>Rs. ${Math.round(net).toLocaleString('en-IN')}</td>
                    <td><span class="mgmt-effect-badge ${t.impact}">${t.impact === 'fd' ? 'FD' : 'Bank'}</span></td>
                </tr>`;
            });
            html += `</tbody></table></td></tr>`;
        }
    });

    container.innerHTML = html;

    let totalOpening = 0, totalInt = 0, totalTds = 0, totalBalance = 0, totalMaturity = 0;
    filtered.forEach(inv => {
        const invInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const invTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        totalOpening += inv.amount;
        totalInt += invInt;
        totalTds += invTds;
        totalBalance += (inv.amount + invInt - invTds);
        totalMaturity += (inv.maturityAmount || 0);
    });
    const footer = document.getElementById('all-investments-footer');
    if (footer) {
        document.getElementById('all-total-opening').textContent = `Rs. ${Math.round(totalOpening).toLocaleString('en-IN')}`;
        document.getElementById('all-total-int').textContent = `Rs. ${Math.round(totalInt).toLocaleString('en-IN')}`;
        document.getElementById('all-total-tds').textContent = `Rs. ${Math.round(totalTds).toLocaleString('en-IN')}`;
        document.getElementById('all-total-balance').textContent = `Rs. ${Math.round(totalBalance).toLocaleString('en-IN')}`;
        document.getElementById('all-total-maturity').textContent = `Rs. ${Math.round(totalMaturity).toLocaleString('en-IN')}`;
    }
}

function toggleInvDetail(id) {
    const row = document.getElementById(id);
    if (row) row.style.display = row.style.display === 'none' ? '' : 'none';
}

function renderBankReport() {
    const container = document.getElementById('bank-report-body');
    const bankGroups = {};
    const activeInvestments = investments.filter(inv => !inv.closed);

    activeInvestments.forEach(inv => {
        if (!bankGroups[inv.bankName]) {
            bankGroups[inv.bankName] = {
                amount: 0,
                currentBalance: 0,
                maturityAmount: 0,
                weightedInterest: 0,
                fds: []
            };
        }

        const fdInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const fdTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const currentBal = inv.amount + fdInt - fdTds;

        bankGroups[inv.bankName].amount += inv.amount;
        bankGroups[inv.bankName].currentBalance += currentBal;
        bankGroups[inv.bankName].maturityAmount += (inv.maturityAmount || 0);
        bankGroups[inv.bankName].weightedInterest += (inv.amount * (inv.interest || 0));
        bankGroups[inv.bankName].fds.push({ ...inv, currentBal });
    });

    let html = '';
    let srNo = 1;
    let totalOpening = 0, totalCurrent = 0, totalMaturity = 0;

    Object.entries(bankGroups).sort().forEach(([name, data]) => {
        const avgInt = data.amount > 0 ? (data.weightedInterest / data.amount).toFixed(2) : "0.00";

        data.fds.forEach((fd, idx) => {
            totalOpening += fd.amount;
            totalCurrent += fd.currentBal;
            totalMaturity += (fd.maturityAmount || 0);

            html += `
            <tr>
                <td>${srNo++}</td>
                <td>${idx === 0 ? `<strong>${name}</strong>` : ''}</td>
                <td>${fd.bankGl || '-'}</td>
                <td>${formatDate(fd.date)}</td>
                <td>${formatDate(fd.maturityDate)}</td>
                <td>₹${Math.round(fd.amount).toLocaleString('en-IN')}</td>
                <td>₹${Math.round(fd.currentBal).toLocaleString('en-IN')}</td>
                <td>₹${Math.round(fd.maturityAmount || 0).toLocaleString('en-IN')}</td>
                <td>${idx === 0 ? `<strong>${avgInt}%</strong>` : ''}</td>
            </tr>`;
        });

        // Bank Sub-total Row
        html += `
        <tr style="background:rgba(99,102,241,0.05); font-weight:bold; border-top:1px solid rgba(99,102,241,0.2);">
            <td colspan="5" style="text-align:right; padding-right:1rem;">Total for ${name}</td>
            <td>₹${Math.round(data.amount).toLocaleString('en-IN')}</td>
            <td>₹${Math.round(data.currentBalance).toLocaleString('en-IN')}</td>
            <td>₹${Math.round(data.maturityAmount).toLocaleString('en-IN')}</td>
            <td>${avgInt}%</td>
        </tr>`;
    });

    if (activeInvestments.length === 0) {
        container.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:3rem;opacity:0.6;">No active investments found.</td></tr>';
    }

    // Update Footer Totals
    const openEl = document.getElementById('bank-total-opening');
    const currEl = document.getElementById('bank-total-current');
    const matEl = document.getElementById('bank-total-maturity');

    if (openEl) openEl.textContent = `₹${Math.round(totalOpening).toLocaleString('en-IN')}`;
    if (currEl) currEl.textContent = `₹${Math.round(totalCurrent).toLocaleString('en-IN')}`;
    if (matEl) matEl.textContent = `₹${Math.round(totalMaturity).toLocaleString('en-IN')}`;

    const avgEl = document.getElementById('bank-total-avg-int');
    if (avgEl) {
        let totalWeighted = 0;
        activeInvestments.forEach(inv => totalWeighted += (inv.amount * (inv.interest || 0)));
        const grandAvg = totalOpening > 0 ? (totalWeighted / totalOpening).toFixed(2) : "0.00";
        avgEl.textContent = `${grandAvg}%`;
    }
}

function renderBankSummary() {
    const container = document.getElementById('bank-summary-body');
    if (!container) return;
    const bankGroups = {};
    const activeInvestments = investments.filter(inv => !inv.closed);

    activeInvestments.forEach(inv => {
        if (!bankGroups[inv.bankName]) {
            bankGroups[inv.bankName] = {
                count: 0,
                amount: 0,
                currentBalance: 0,
                maturityAmount: 0,
                weightedInterest: 0
            };
        }

        const fdInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const fdTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const currentBal = inv.amount + fdInt - fdTds;

        bankGroups[inv.bankName].count++;
        bankGroups[inv.bankName].amount += inv.amount;
        bankGroups[inv.bankName].currentBalance += currentBal;
        bankGroups[inv.bankName].maturityAmount += (inv.maturityAmount || 0);
        bankGroups[inv.bankName].weightedInterest += (inv.amount * (inv.interest || 0));
    });

    let html = '';
    let srNo = 1;
    let totalO = 0, totalC = 0, totalM = 0;

    Object.entries(bankGroups).sort().forEach(([name, data]) => {
        const avgInt = data.amount > 0 ? (data.weightedInterest / data.amount).toFixed(2) : "0.00";
        totalO += data.amount;
        totalC += data.currentBalance;
        totalM += data.maturityAmount;

        html += `
    <tr>
        <td>${srNo++}</td>
        <td><strong>${name}</strong></td>
        <td>${data.count}</td>
        <td>₹${Math.round(data.amount).toLocaleString('en-IN')}</td>
        <td>₹${Math.round(data.currentBalance).toLocaleString('en-IN')}</td>
        <td>₹${Math.round(data.maturityAmount).toLocaleString('en-IN')}</td>
        <td><strong>${avgInt}%</strong></td>
    </tr>`;
    });

    if (activeInvestments.length === 0) {
        container.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:3rem;opacity:0.6;">No data available.</td></tr>';
    } else {
        container.innerHTML = html;
    }

    // Update Summary Footer
    const openEl = document.getElementById('summary-total-opening');
    const currEl = document.getElementById('summary-total-current');
    const matEl = document.getElementById('summary-total-maturity');

    if (openEl) openEl.textContent = `₹${Math.round(totalO).toLocaleString('en-IN')}`;
    if (currEl) currEl.textContent = `₹${Math.round(totalC).toLocaleString('en-IN')}`;
    if (matEl) matEl.textContent = `₹${Math.round(totalM).toLocaleString('en-IN')}`;

    const avgEl = document.getElementById('summary-total-avg-int');
    if (avgEl) {
        let totalWeighted = 0;
        activeInvestments.forEach(inv => totalWeighted += (inv.amount * (inv.interest || 0)));
        const grandAvg = totalO > 0 ? (totalWeighted / totalO).toFixed(2) : "0.00";
        avgEl.textContent = `${grandAvg}%`;
    }
}

function renderDepositReport() {
    const container = document.getElementById('deposit-report-body');
    const today = new Date();
    const activeInvestments = investments.filter(inv => !inv.closed);

    // Sort by bank name
    const sorted = activeInvestments.sort((a, b) => a.bankName.localeCompare(b.bankName));

    let html = '';
    let lastBank = '';
    sorted.forEach(inv => {
        const totalInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const totalTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const currentBal = inv.amount + totalInt - totalTds;
        const isMatured = inv.maturityDate && new Date(inv.maturityDate) < today;
        const hasTx = inv.transactions && inv.transactions.length > 0;

        const isNewBank = inv.bankName !== lastBank;
        if (isNewBank) lastBank = inv.bankName;

        html += `
            <tr onclick="toggleInvDetail('dep-tx-${inv.id}')" style="cursor:pointer;">
                <td>${isNewBank ? `<strong>${inv.bankName}</strong>` : ''}<br><small>${inv.bankGl || ''} ${inv.accNo}</small></td>
                <td>${formatDate(inv.date)}</td>
                <td>${inv.period || '-'} Months</td>
                <td>${formatDate(inv.maturityDate)}</td>
                 <td><small>O: Rs. ${Math.round(inv.amount).toLocaleString('en-IN')}</small><br><strong style="color:#6366f1;">C: Rs. ${Math.round(currentBal).toLocaleString('en-IN')}</strong></td>
                <td><small>Int: + Rs. ${Math.round(totalInt).toLocaleString('en-IN')}</small><br><small>TDS: - Rs. ${Math.round(totalTds).toLocaleString('en-IN')}</small></td>
                <td><span class="status-badge ${isMatured ? 'matured' : 'active-dep'}">${isMatured ? 'Matured' : 'Active'}</span></td>
                <td>
                    <button class="btn-close-fd" onclick="event.stopPropagation();openCloseFDModal(${inv.id})" title="Close this FD">🔒 Close</button>
                </td>
            </tr>`;

        if (hasTx) {
            html += `<tr id="dep-tx-${inv.id}" style="display:none;">
                <td colspan="8" style="padding:0;">
                    <table style="width:100%;border-collapse:collapse;background:rgba(99,102,241,0.04);font-size:0.82rem;">
                        <thead><tr style="background:rgba(99,102,241,0.12);">
                            <th style="padding:0.3rem 0.75rem;">Date</th><th>Remarks</th><th style="color:#10b981;">Interest</th><th style="color:#ef4444;">TDS</th><th>Net</th><th>Effect</th>
                        </tr></thead><tbody>
                        ${inv.transactions.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).map(t => `
                            <tr><td style="padding:0.25rem 0.75rem;">${formatDate(t.date)}</td><td>${t.remarks || '-'}</td>
                            <td style="color:#10b981;">Rs. ${Math.round(t.interestAmount || 0).toLocaleString('en-IN')}</td>
                            <td style="color:#ef4444;">Rs. ${Math.round(t.tdsAmount || 0).toLocaleString('en-IN')}</td>
                            <td>Rs. ${Math.round((t.interestAmount || 0) - (t.tdsAmount || 0)).toLocaleString('en-IN')}</td>
                            <td><span class="mgmt-effect-badge ${t.impact}">${t.impact === 'fd' ? 'FD' : 'Bank'}</span></td></tr>`).join('')}
                        </tbody></table>
                </td></tr>`;
        }
    });

    container.innerHTML = html;

    let totalOpening = 0, totalCurrent = 0;
    activeInvestments.forEach(inv => {
        const invInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const invTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        totalOpening += inv.amount;
        totalCurrent += (inv.amount + invInt - invTds);
    });

    const depTotalOpeningEl = document.getElementById('dep-total-opening');
    if (depTotalOpeningEl) {
        depTotalOpeningEl.textContent = `Rs. ${Math.round(totalOpening).toLocaleString('en-IN')}`;
        document.getElementById('dep-total-balance').textContent = `Rs. ${Math.round(totalCurrent).toLocaleString('en-IN')}`;
    }
}

function renderTabs() {
    const container = document.getElementById('bank-tabs');
    const banks = ['all', ...new Set(investments.map(inv => inv.bankName))];

    container.innerHTML = banks.map(bank => `
        <button class="tab ${currentFilter === bank ? 'active' : ''}" onclick="setFilter('${bank}')">
            ${bank === 'all' ? 'All Banks' : bank}
        </button>
    `).join('');

    // Also update Interest Statement Filters
    const stmtBankSelector = document.getElementById('stmt-bank-filter');
    const stmtFdSelector = document.getElementById('stmt-fd-filter');
    const actBankSelector = document.getElementById('act-bank-filter');

    if (stmtBankSelector) {
        const prevBank = stmtBankSelector.value;
        const bankOptions = '<option value="all">All Banks</option>' +
            [...new Set(investments.map(i => i.bankName))].map(b => `<option value="${b}">${b}</option>`).join('');
        stmtBankSelector.innerHTML = bankOptions;
        stmtBankSelector.value = prevBank || 'all';

        // Populate FD filter based on initial/previous bank selection
        populateStmtFdFilter();

        if (actBankSelector) {
            actBankSelector.innerHTML = bankOptions;
            actBankSelector.value = prevBank || 'all';
        }
    }

    if (stmtFdSelector) {
        // We now handle this dynamically via populateStmtFdFilter()
        // But we need an initial "All" option if it's empty
        if (stmtFdSelector.innerHTML === "") {
            stmtFdSelector.innerHTML = '<option value="all">All FDs</option>';
        }
    }

    // Populate Bank List Datalist
    const bankDatalist = document.getElementById('bank-list');
    if (bankDatalist) {
        const uniqueBanks = [...new Set(investments.map(inv => inv.bankName))];
        bankDatalist.innerHTML = uniqueBanks.map(bank => `<option value="${bank}">`).join('');
    }
}

// Global Helpers
window.setFilter = (bank) => {
    currentFilter = bank;
    renderAllInvestments();
};

window.prepareEdit = (id) => {
    const inv = investments.find(inv => inv.id === id);
    if (!inv) return;

    editId = id;
    document.getElementById('bankName').value = inv.bankName;
    document.getElementById('bankGl').value = inv.bankGl;
    document.getElementById('accNo').value = inv.accNo;
    document.getElementById('branch').value = inv.branch;
    document.getElementById('date').value = inv.date;

    // Handle Period format
    if (typeof inv.period === 'object') {
        // Fallback for previous tabbed version if any
        document.getElementById('period').value = inv.period.m || '';
        document.getElementById('period-unit').value = 'Month';
    } else {
        document.getElementById('period').value = inv.period;
        document.getElementById('period-unit').value = inv.periodUnit || 'Month';
    }

    document.getElementById('maturityDate').value = inv.maturityDate;
    document.getElementById('maturityAmount').value = inv.maturityAmount || '';
    document.getElementById('amount').value = inv.amount;
    document.getElementById('interest').value = inv.interest;
    document.getElementById('interestType').value = inv.interestType || 'Simple';
    document.getElementById('dayCount').value = inv.dayCount || '30/360';
    document.getElementById('edit-id').value = id;

    submitBtn.style.display = 'none';
    updateBtn.style.display = 'block';
    cancelEditBtn.style.display = 'block';

    switchView('deposit-open');
    updateNavActive('deposit-open');
    // Trigger calculation update for MIS payout display
    document.getElementById('interestType').dispatchEvent(new Event('change'));
};

window.deleteInvestment = (id) => {
    if (confirm('Delete this investment record?')) {
        investments = investments.filter(inv => inv.id !== id);
        saveData();
        updateUI();
    }
};

function saveData() {
    localStorage.setItem('bank_investments', JSON.stringify(investments));
}

// FD Management (Ledger) Logic
function renderManageFD() {
    const bankFilter = document.getElementById('mgmt-bank-filter');
    if (!bankFilter) return;

    // Populate Bank Filter
    const currentBank = bankFilter.value || 'all';
    const banks = [...new Set(investments.map(i => i.bankName))].sort();
    bankFilter.innerHTML = '<option value="all">All Banks</option>' +
        banks.map(b => `<option value="${b}" ${b === currentBank ? 'selected' : ''}>${b}</option>`).join('');

    filterMgmtFds(true); // Populate FD selector, preserve selection if possible
}

window.filterMgmtFds = (preserveSelection = false) => {
    const bankFilter = document.getElementById('mgmt-bank-filter');
    const bank = bankFilter.value;
    const currentVal = fdSelector.value;

    let filtered = investments;
    if (bank !== 'all') {
        filtered = investments.filter(i => i.bankName === bank);
    }

    fdSelector.innerHTML = '<option value="">-- Select FD --</option>' +
        filtered.map(inv => `
            <option value="${inv.id}" ${preserveSelection && inv.id == currentVal ? 'selected' : ''}>
                ${inv.bankName} - ${inv.bankGl || 'No GL'} (${inv.accNo})
            </option>
        `).join('');

    if (fdSelector.value) {
        mgmtContent.style.display = 'block';
        updateLedgerView(fdSelector.value);
    } else {
        mgmtContent.style.display = 'none';
    }
};

fdSelector.addEventListener('change', (e) => {
    if (e.target.value) {
        mgmtContent.style.display = 'block';
        updateLedgerView(e.target.value);
        // Auto-focus first field
        setTimeout(() => {
            const dateInput = document.getElementById('uni-date');
            if (dateInput) dateInput.focus();
        }, 100);
    } else {
        mgmtContent.style.display = 'none';
    }
});

// Unified form calculation logic removed as per user request (Months field removed)

function updateLedgerView(id) {
    const inv = investments.find(i => i.id == id);
    if (!inv) return;

    // Show Edit FD button
    if (mgmtEditFdBtn) {
        mgmtEditFdBtn.style.display = 'block';
        mgmtEditFdBtn.onclick = () => prepareEdit(inv.id);
    }

    if (!inv.transactions) inv.transactions = [];

    // Show/Hide opening tray based on settings
    const showOpening = localStorage.getItem('setting_show_opening') !== 'false'; // Defaults to true
    const tray = document.getElementById('opening-tray');
    const label = document.getElementById('opening-balance-label');

    if (tray) tray.style.display = showOpening ? 'block' : 'none';
    if (label) label.style.display = showOpening ? 'block' : 'none';

    // Populate Opening field if exists in transactions
    const openTx = inv.transactions.find(t => t.isOpening);
    if (openTx) {
        document.getElementById('open-interest').value = openTx.interestAmount || 0;
        document.getElementById('open-tds').value = openTx.tdsAmount || 0;
        document.getElementById('open-impact').value = openTx.impact || 'fd';
        document.getElementById('open-date').value = openTx.date || '';
    } else {
        document.getElementById('open-interest').value = '';
        document.getElementById('open-tds').value = '';
        document.getElementById('open-date').value = '';
    }

    const totalInt = inv.transactions
        .filter(t => t.impact === 'fd')
        .reduce((sum, t) => sum + (t.interestAmount || 0), 0);

    const totalTds = inv.transactions
        .filter(t => t.impact === 'fd')
        .reduce((sum, t) => sum + (t.tdsAmount || 0), 0);

    const balance = inv.amount + totalInt - totalTds;

    // Update Stats
    document.getElementById('mgmt-opening').textContent = `Rs. ${Math.round(inv.amount).toLocaleString('en-IN')}`;
    document.getElementById('mgmt-total-int').textContent = `+ Rs. ${Math.round(totalInt).toLocaleString('en-IN')}`;
    document.getElementById('mgmt-total-tds').textContent = `- Rs. ${Math.round(totalTds).toLocaleString('en-IN')}`;
    document.getElementById('mgmt-balance').textContent = `Rs. ${Math.round(balance).toLocaleString('en-IN')}`;

    // Update History
    const historyBody = document.getElementById('tx-history-body');
    const sortedTxs = [...inv.transactions].sort((a, b) => new Date(b.date) - new Date(a.date));

    historyBody.innerHTML = sortedTxs.map((t, idx) => `
        <tr id="txrow-${t.txId}">
            <td>${formatDate(t.date)}<br><small>${t.remarks || '-'}</small></td>
            <td style="color: #10b981;">+ Rs. ${Math.round(t.interestAmount || 0).toLocaleString('en-IN')}</td>
            <td style="color: #ef4444;">- Rs. ${Math.round(t.tdsAmount || 0).toLocaleString('en-IN')}</td>
            <td>
                <span class="mgmt-effect-badge ${t.impact}">
                    ${t.impact === 'fd' ? 'FD Principal' : 'Bank Account'}
                </span>
            </td>
            <td style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                <button class="btn-text" style="color: #6366f1;" onclick="editTransaction(${id}, ${t.txId})">Edit</button>
                <button class="btn-text" style="color: #ef4444;" onclick="deleteTransaction(${id}, ${t.txId})">Delete</button>
            </td>
        </tr>
    `).join('');

    // --- NEW: Set defaults for next entry based on history ---
    const uniImpact = document.getElementById('uni-impact');
    const openImpact = document.getElementById('open-impact');

    // Determine last selected impact
    let lastImpact = 'bank'; // Default for first time
    if (inv.transactions.length > 0) {
        // Get the truly "last" transaction (latest date, then latest ID)
        const sortedForDefault = [...inv.transactions].sort((a, b) => {
            const dateDiff = new Date(b.date) - new Date(a.date);
            return dateDiff !== 0 ? dateDiff : b.txId - a.txId;
        });
        lastImpact = sortedForDefault[0].impact || 'bank';
    }

    if (uniImpact) uniImpact.value = lastImpact;
    if (openImpact) openImpact.value = lastImpact;
}

let editingTxId = null; // Track which tx is being edited

unifiedForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = fdSelector.value;
    const invIndex = investments.findIndex(i => i.id == id);
    if (invIndex === -1) return;

    const showOpening = localStorage.getItem('setting_show_opening') === 'true';
    const interest = parseFloat(document.getElementById('uni-interest').value || 0);
    const tds = parseFloat(document.getElementById('uni-tds').value || 0);
    const date = document.getElementById('uni-date').value;
    const impact = document.getElementById('uni-impact').value;
    const remarks = toTitleCase(document.getElementById('uni-remarks').value) || 'Regular Contribution';

    if (editingTxId !== null) {
        // --- EDIT MODE: update existing transaction ---
        const txIndex = investments[invIndex].transactions.findIndex(t => t.txId === editingTxId);
        if (txIndex !== -1) {
            investments[invIndex].transactions[txIndex] = {
                ...investments[invIndex].transactions[txIndex],
                date,
                impact,
                interestAmount: interest,
                tdsAmount: tds,
                remarks
            };
        }
        editingTxId = null;
        const submitLabel = document.getElementById('uni-submit-label');
        if (submitLabel) submitLabel.textContent = 'Save Entry';
        const cancelBtn = document.getElementById('cancel-tx-edit-btn');
        if (cancelBtn) cancelBtn.style.display = 'none';
    } else {
        // --- ADD MODE: new transaction ---
        if (interest > 0 || tds > 0) {
            const tx = {
                txId: Date.now(),
                date,
                impact,
                interestAmount: interest,
                tdsAmount: tds,
                remarks
            };
            investments[invIndex].transactions.push(tx);
        }

        // Opening Balance (if enabled)
        if (showOpening) {
            const oInt = parseFloat(document.getElementById('open-interest').value || 0);
            const oTds = parseFloat(document.getElementById('open-tds').value || 0);
            const oDate = document.getElementById('open-date').value;
            const oImpact = document.getElementById('open-impact').value;

            if (oInt > 0 || oTds > 0) {
                investments[invIndex].transactions = investments[invIndex].transactions.filter(t => !t.isOpening);
                const openTx = {
                    txId: Date.now() + 1,
                    date: oDate || date,
                    impact: oImpact,
                    interestAmount: oInt,
                    tdsAmount: oTds,
                    remarks: 'Initial Opening Balance',
                    isOpening: true
                };
                investments[invIndex].transactions.push(openTx);
            }
        }
    }

    saveData();
    updateUI();

    // Fast entry optimization: Only clear amount fields and remarks
    const interestInput = document.getElementById('uni-interest');
    const tdsInput = document.getElementById('uni-tds');
    const remarksInput = document.getElementById('uni-remarks');

    if (interestInput) interestInput.value = '';
    if (tdsInput) tdsInput.value = '';
    if (remarksInput) remarksInput.value = '';

    // Feedback on button
    const submitBtn = document.querySelector('#unified-tx-form button[type="submit"]');
    const originalText = submitBtn ? submitBtn.innerHTML : 'Save Entry';
    if (submitBtn) {
        submitBtn.innerHTML = '✅ Saved!';
        submitBtn.style.background = '#10b981';
        setTimeout(() => {
            submitBtn.innerHTML = originalText;
            submitBtn.style.background = '';
        }, 1500);
    }

    // Auto-focus amount for next entry
    if (interestInput) interestInput.focus();

    // Call updateLedgerView AFTER updates so it can re-apply the correct defaults to form fields
    updateLedgerView(id);
});


window.deleteTransaction = (fdId, txId) => {
    const invIndex = investments.findIndex(i => i.id == fdId);
    if (invIndex === -1) return;

    investments[invIndex].transactions = investments[invIndex].transactions.filter(t => t.txId !== txId);
    saveData();
    updateLedgerView(fdId);
};

window.editTransaction = (fdId, txId) => {
    const inv = investments.find(i => i.id == fdId);
    if (!inv) return;

    const tx = (inv.transactions || []).find(t => t.txId === txId);
    if (!tx) return;

    // Pre-fill form
    document.getElementById('uni-date').value = tx.date || '';
    document.getElementById('uni-interest').value = tx.interestAmount || '';
    document.getElementById('uni-tds').value = tx.tdsAmount || '';
    document.getElementById('uni-impact').value = tx.impact || 'fd';
    document.getElementById('uni-remarks').value = tx.remarks || '';

    // Switch to edit mode
    editingTxId = txId;
    const submitLabel = document.getElementById('uni-submit-label');
    if (submitLabel) submitLabel.textContent = 'Update Entry';
    const cancelBtn = document.getElementById('cancel-tx-edit-btn');
    if (cancelBtn) cancelBtn.style.display = 'inline-block';

    // Scroll to form
    document.getElementById('unified-tx-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
};

window.cancelEditTransaction = () => {
    editingTxId = null;
    const submitLabel = document.getElementById('uni-submit-label');
    if (submitLabel) submitLabel.textContent = 'Save Entry';
    const cancelBtn = document.getElementById('cancel-tx-edit-btn');
    if (cancelBtn) cancelBtn.style.display = 'none';

    // Reset form
    unifiedForm.reset();
    document.getElementById('uni-date').valueAsDate = new Date();
    document.getElementById('uni-interest').value = '';
    document.getElementById('uni-tds').value = '';
};


// Interest & TDS Report Logic
let currentStmtSubView = 'all';

window.switchStmtSubView = (view) => {
    currentStmtSubView = view;

    // Update active tab UI
    document.querySelectorAll('.sub-tab').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`tab-stmt-${view}`).classList.add('active');

    // Toggle container segments
    document.getElementById('stmt-all-view').style.display = view === 'all' ? 'block' : 'none';
    document.getElementById('stmt-bank-view').style.display = view === 'bank' ? 'block' : 'none';
    document.getElementById('stmt-fd-view').style.display = view === 'fd' ? 'block' : 'none';

    renderInterestStatement();
};

function renderInterestStatement() {
    const fromDate = document.getElementById('stmt-from-date').value;
    const toDate = document.getElementById('stmt-to-date').value;
    const type = document.getElementById('stmt-type-filter').value;

    if (!fromDate || !toDate) {
        return; // Dates not yet initialized, skip silently
    }

    const start = new Date(fromDate);
    const end = new Date(toDate);
    const bankFilter = document.getElementById('stmt-bank-filter').value;
    const fdFilter = document.getElementById('stmt-fd-filter').value;

    // Dynamically update Headers based on Report Type
    const showInt = type === 'both' || type === 'interest';
    const showTds = type === 'both' || type === 'tds';
    const showNet = type === 'both';

    // Detailed View Headers
    document.getElementById('th-stmt-int').style.display = showInt ? 'table-cell' : 'none';
    document.getElementById('th-stmt-tds').style.display = showTds ? 'table-cell' : 'none';
    document.getElementById('th-stmt-net').style.display = showNet ? 'table-cell' : 'none';

    // Bank View Headers
    document.getElementById('th-bank-int').style.display = showInt ? 'table-cell' : 'none';
    document.getElementById('th-bank-tds').style.display = showTds ? 'table-cell' : 'none';
    document.getElementById('th-bank-net').style.display = showNet ? 'table-cell' : 'none';

    // FD View Headers
    document.getElementById('th-fd-int').style.display = showInt ? 'table-cell' : 'none';
    document.getElementById('th-fd-tds').style.display = showTds ? 'table-cell' : 'none';
    document.getElementById('th-fd-net').style.display = showNet ? 'table-cell' : 'none';

    let allTx = [];
    investments.forEach(inv => {
        if (bankFilter !== 'all' && inv.bankName !== bankFilter) return;
        if (fdFilter !== 'all' && inv.id != fdFilter) return;

        if (inv.transactions) {
            inv.transactions.forEach(tx => {
                const txDateStr = (tx.date || '').substring(0, 10); // 'YYYY-MM-DD'
                if (txDateStr >= fromDate && txDateStr <= toDate) {
                    // Type Filter check
                    if (type === 'interest' && !(tx.interestAmount > 0)) return;
                    if (type === 'tds' && !(tx.tdsAmount > 0)) return;

                    allTx.push({ ...tx, bankName: inv.bankName, accNo: inv.accNo, bankGl: inv.bankGl });
                }
            });
        }
    });

    // Sort by bankName then by date
    allTx.sort((a, b) => {
        const bankSide = a.bankName.localeCompare(b.bankName);
        if (bankSide !== 0) return bankSide;
        return new Date(a.date) - new Date(b.date);
    });

    const allTxBody = document.getElementById('statement-body');
    const bankBody = document.getElementById('stmt-bank-body');
    const fdBody = document.getElementById('stmt-fd-body');

    let totalInt = 0, totalTds = 0;
    let bankTotals = {}, fdTotals = {};
    let lastBank = '';

    // 1. All Details View
    allTxBody.innerHTML = allTx.map(t => {
        const net = (t.interestAmount || 0) - (t.tdsAmount || 0);
        totalInt += (t.interestAmount || 0);
        totalTds += (t.tdsAmount || 0);

        if (!bankTotals[t.bankName]) bankTotals[t.bankName] = { int: 0, tds: 0, count: new Set() };
        bankTotals[t.bankName].int += (t.interestAmount || 0);
        bankTotals[t.bankName].tds += (t.tdsAmount || 0);
        bankTotals[t.bankName].count.add(t.accNo);

        const fdKey = `${t.bankName} (${t.accNo.slice(-4)})`;
        if (!fdTotals[fdKey]) fdTotals[fdKey] = { int: 0, tds: 0 };
        fdTotals[fdKey].int += (t.interestAmount || 0);
        fdTotals[fdKey].tds += (t.tdsAmount || 0);

        const isNewBank = t.bankName !== lastBank;
        if (isNewBank) lastBank = t.bankName;

        return `
            <tr>
                <td>${formatDate(t.date)}</td>
                <td>${isNewBank ? `<strong>${t.bankName}</strong>` : ''}</td>
                <td>${t.bankGl || '-'}<br><small>${t.accNo}</small></td>
                <td style="color: #10b981; display: ${showInt ? 'table-cell' : 'none'};">Rs. ${Math.round(t.interestAmount || 0).toLocaleString('en-IN')}</td>
                <td style="color: #ef4444; display: ${showTds ? 'table-cell' : 'none'};">Rs. ${Math.round(t.tdsAmount || 0).toLocaleString('en-IN')}</td>
                <td style="font-weight: 600; display: ${showNet ? 'table-cell' : 'none'};">Rs. ${Math.round(net).toLocaleString('en-IN')}</td>
                <td>
                    <span class="mgmt-effect-badge ${t.impact}">
                        ${t.impact === 'fd' ? 'FD' : 'Bank'}
                    </span>
                </td>
            </tr>
        `;
    }).join('') || `<tr><td colspan="${showNet ? 7 : 6}" style="text-align: center; padding: 2rem;">No entries found for this period.</td></tr>`;

    // 2. Bank-wise Summary View
    bankBody.innerHTML = Object.entries(bankTotals).sort((a, b) => b[1].int - a[1].int).map(([name, data]) => `
        <tr>
            <td><strong>${name}</strong></td>
            <td style="color: #10b981; display: ${showInt ? 'table-cell' : 'none'};">Rs. ${Math.round(data.int).toLocaleString('en-IN')}</td>
            <td style="color: #ef4444; display: ${showTds ? 'table-cell' : 'none'};">Rs. ${Math.round(data.tds).toLocaleString('en-IN')}</td>
            <td style="font-weight: 600; display: ${showNet ? 'table-cell' : 'none'};">Rs. ${Math.round(data.int - data.tds).toLocaleString('en-IN')}</td>
            <td>${data.count.size} Deposits</td>
        </tr>
    `).join('') || `<tr><td colspan="${showNet ? 5 : 4}" style="text-align: center; padding: 2rem;">No entries found.</td></tr>`;

    // 3. FD-wise Summary View
    fdBody.innerHTML = Object.entries(fdTotals).sort((a, b) => b[1].int - a[1].int).map(([name, data]) => `
        <tr>
            <td>${name}</td>
            <td style="color: #10b981; display: ${showInt ? 'table-cell' : 'none'};">Rs. ${Math.round(data.int).toLocaleString('en-IN')}</td>
            <td style="color: #ef4444; display: ${showTds ? 'table-cell' : 'none'};">Rs. ${Math.round(data.tds).toLocaleString('en-IN')}</td>
            <td style="font-weight: 600; display: ${showNet ? 'table-cell' : 'none'};">Rs. ${Math.round(data.int - data.tds).toLocaleString('en-IN')}</td>
        </tr>
    `).join('') || `<tr><td colspan="${showNet ? 4 : 3}" style="text-align: center; padding: 2rem;">No entries found.</td></tr>`;

    // Footer update
    const intCell = document.getElementById('stmt-total-int');
    const tdsCell = document.getElementById('stmt-total-tds');
    const netCell = document.getElementById('stmt-total-net');

    intCell.textContent = `Rs. ${Math.round(totalInt).toLocaleString('en-IN')}`;
    intCell.style.display = showInt ? 'table-cell' : 'none';

    tdsCell.textContent = `Rs. ${Math.round(totalTds).toLocaleString('en-IN')}`;
    tdsCell.style.display = showTds ? 'table-cell' : 'none';

    netCell.textContent = `Rs. ${Math.round(totalInt - totalTds).toLocaleString('en-IN')}`;
    netCell.colSpan = showNet ? 2 : 1;
    netCell.style.display = (showInt || showTds) ? 'table-cell' : 'none';

    // Adjust first cell colspan based on what's visible
    intCell.previousElementSibling.colSpan = showInt ? 3 : (showTds ? 4 : 5);
}

window.populateStmtFdFilter = () => {
    const bankFilter = document.getElementById('stmt-bank-filter').value;
    const fdSelector = document.getElementById('stmt-fd-filter');
    if (!fdSelector) return;

    const prevValue = fdSelector.value;
    let filtered = investments;
    if (bankFilter !== 'all') {
        filtered = investments.filter(i => i.bankName === bankFilter);
    }

    fdSelector.innerHTML = '<option value="all">All FDs</option>' +
        filtered.map(i => `<option value="${i.id}">${i.bankName} (${i.bankGl || i.accNo.slice(-4)})</option>`).join('');

    // Try to restore previous value if it still exists in the list
    fdSelector.value = Array.from(fdSelector.options).some(o => o.value === prevValue) ? prevValue : 'all';
};

let currentProjSubView = 'fd';

window.switchProjSubView = (view) => {
    currentProjSubView = view;
    document.querySelectorAll('#view-interest-projections .sub-tab').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`tab-proj-${view}`).classList.add('active');
    document.getElementById('proj-fd-view').style.display = view === 'fd' ? 'block' : 'none';
    document.getElementById('proj-bank-view').style.display = view === 'bank' ? 'block' : 'none';
    renderInterestProjections();
};

function renderInterestProjections() {
    const fromDateVal = document.getElementById('proj-from-date').value;
    const toDateVal = document.getElementById('proj-to-date').value;

    if (!fromDateVal || !toDateVal) return;

    const start = new Date(fromDateVal);
    const end = new Date(toDateVal);
    const body = document.getElementById('projections-body');
    const bankBody = document.getElementById('proj-bank-body');
    const summaryCards = document.getElementById('proj-summary-cards');
    if (!body || !bankBody || !summaryCards) return;

    let totalProjected = 0;
    let bankWise = {};

    investments.forEach(inv => {
        const openingDate = new Date(inv.date);
        const maturityDate = new Date(inv.maturityDate);

        // Calculate overlap of selected range and FD duration
        const overlapStart = new Date(Math.max(start, openingDate));
        const overlapEnd = new Date(Math.min(end, maturityDate));

        let projectedInt = 0;
        if (overlapEnd >= overlapStart) {
            const method = inv.dayCount || '30/360';
            let t = 0;
            if (method === 'Actual/365') {
                const diffTime = overlapEnd - overlapStart;
                const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                t = days / 365;
            } else {
                const days = getDays360Inclusive(overlapStart, overlapEnd);
                t = days / 360;
            }

            const r = inv.interest / 100;
            const type = inv.interestType || 'Simple';

            let P = inv.amount;
            // For compounding, P starts from (original + net interest already earned before overlapStart)
            if (type !== 'Simple' && !type.startsWith('MIS')) {
                (inv.transactions || []).forEach(tx => {
                    const txDate = tx.date.substring(0, 10);
                    const startStr = fromDateVal;
                    if (txDate < startStr && tx.impact !== 'bank') {
                        P += (tx.interestAmount || 0) - (tx.tdsAmount || 0);
                    }
                });
            }

            if (type.startsWith('MIS') || type === 'Simple') {
                projectedInt = P * r * t;
            } else {
                let n = 1;
                if (type === 'Quarterly') n = 4;
                if (type === 'Half-yearly') n = 2;
                // Tax-adjusted compounding: only 90% of interest is added to principal each period
                projectedInt = (P * (Math.pow((1 + (r / n) * 0.9), n * t) - 1)) / 0.9;
            }
        }

        totalProjected += projectedInt;

        if (!bankWise[inv.bankName]) {
            bankWise[inv.bankName] = {
                projectedInt: 0,
                openingBal: 0,
                fds: []
            };
        }
        bankWise[inv.bankName].projectedInt += projectedInt;
        bankWise[inv.bankName].openingBal += inv.amount;
        bankWise[inv.bankName].fds.push({ ...inv, projectedInt });
    });

    // --- Render FD-wise View ---
    let fdHtml = '';
    const allFds = [];
    investments.forEach(inv => {
        const data = bankWise[inv.bankName];
        if (data) {
            const fdEntry = data.fds.find(f => f.id === inv.id);
            if (fdEntry && fdEntry.projectedInt > 0) {
                allFds.push(fdEntry);
            }
        }
    });

    if (allFds.length === 0) {
        fdHtml = '<tr><td colspan="7" style="text-align: center;">No active FDs found for this period.</td></tr>';
    } else {
        // Sort by bank name
        allFds.sort((a, b) => a.bankName.localeCompare(b.bankName));

        let lastBank = '';
        allFds.forEach(fd => {
            const fdNet = fd.projectedInt * 0.9;
            const isNewBank = fd.bankName !== lastBank;
            if (isNewBank) lastBank = fd.bankName;

            fdHtml += `
                <tr>
                    <td><strong>${fd.bankGl || fd.accNo.slice(-4)}</strong></td>
                    <td>${isNewBank ? `<strong>${fd.bankName}</strong>` : ''}</td>
                    <td>${fd.interest}%</td>
                    <td>Rs. ${Math.round(fd.amount).toLocaleString('en-IN')}</td>
                    <td style="color: #6366f1;">Rs. ${Math.round(fd.projectedInt).toLocaleString('en-IN')}</td>
                    <td style="color: #6366f1;">Rs. ${Math.round(fdNet).toLocaleString('en-IN')}</td>
                    <td style="font-weight: 600;">Rs. ${Math.round(fd.amount + fd.projectedInt).toLocaleString('en-IN')}</td>
                </tr>
            `;
        });
    }
    body.innerHTML = fdHtml;

    // --- Render Bank-wise View ---
    let bankHtml = '';
    const sortedBanks = Object.keys(bankWise).sort();
    if (sortedBanks.length === 0) {
        bankHtml = '<tr><td colspan="7" style="text-align: center;">No active FDs found.</td></tr>';
    } else {
        sortedBanks.forEach(bankName => {
            const data = bankWise[bankName];
            const estNet = data.projectedInt * 0.9;
            const avgRate = data.fds.length > 0 ? (data.fds.reduce((sum, f) => sum + parseFloat(f.interest), 0) / data.fds.length) : 0;

            bankHtml += `
                <tr>
                    <td><strong>${bankName}</strong></td>
                    <td>${data.fds.length} FDs</td>
                    <td>${avgRate.toFixed(2)}%</td>
                    <td>Rs. ${Math.round(data.openingBal).toLocaleString('en-IN')}</td>
                    <td style="color: #6366f1;">Rs. ${Math.round(data.projectedInt).toLocaleString('en-IN')}</td>
                    <td style="color: #6366f1;">Rs. ${Math.round(estNet).toLocaleString('en-IN')}</td>
                    <td style="font-weight: 600;">Rs. ${Math.round(data.openingBal + data.projectedInt).toLocaleString('en-IN')}</td>
                </tr>
            `;
        });
    }
    bankBody.innerHTML = bankHtml;

    // Calculate and Show Totals for Projections
    const footer = document.getElementById('projections-footer');
    if (sortedBanks.length > 0) {
        let totalOpening = 0, totalProjInt = 0;
        Object.values(bankWise).forEach(data => {
            totalOpening += data.openingBal;
            totalProjInt += data.projectedInt;
        });
        const totalEstimatedNet = totalProjInt * 0.9;

        footer.style.display = 'table-footer-group';
        document.getElementById('proj-total-opening').textContent = `Rs. ${Math.round(totalOpening).toLocaleString('en-IN')}`;
        document.getElementById('proj-total-int').textContent = `Rs. ${Math.round(totalProjInt).toLocaleString('en-IN')}`;
        document.getElementById('proj-total-net').textContent = `Rs. ${Math.round(totalEstimatedNet).toLocaleString('en-IN')}`;
        document.getElementById('proj-total-closing').textContent = `Rs. ${Math.round(totalOpening + totalProjInt).toLocaleString('en-IN')}`;
    } else {
        footer.style.display = 'none';
    }

    // Summary Cards
    const topBankEntry = Object.entries(bankWise).sort((a, b) => b[1].projectedInt - a[1].projectedInt)[0];
    summaryCards.innerHTML = `
        <div class="dash-card">
            <div class="dash-card-info">
                <span class="dash-label">Total Projected Int</span>
                <h2 style="color: #6366f1;">Rs. ${Math.round(totalProjected).toLocaleString('en-IN')}</h2>
            </div>
        </div>
        <div class="dash-card">
            <div class="dash-card-info">
                <span class="dash-label">Approx. TDS (10%)</span>
                <h2 style="color: #ef4444;">- Rs. ${Math.round(totalProjected * 0.1).toLocaleString('en-IN')}</h2>
            </div>
        </div>
        <div class="dash-card">
            <div class="dash-card-info">
                <span class="dash-label">Top Earning Bank</span>
                <h2>${topBankEntry ? topBankEntry[0] : '-'}</h2>
                <small>₹${topBankEntry ? Math.round(topBankEntry[1].projectedInt).toLocaleString('en-IN') : 0}</small>
            </div>
        </div>
    `;
}

// Toggle logic for grouped rows
window.toggleBankDetails = (safeBankName) => {
    const rows = document.querySelectorAll(`.detail-${safeBankName}`);
    const header = document.getElementById(`header-${safeBankName}`);
    const isExpanded = header.classList.toggle('expanded');

    rows.forEach(row => {
        row.style.display = isExpanded ? 'table-row' : 'none';
    });
};

// --- Export Functionality ---

window.exportProjectionsPDF = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'pt');

    const fromDate = document.getElementById('proj-from-date').value;
    const toDate = document.getElementById('proj-to-date').value;

    doc.setFontSize(18);
    const title = currentProjSubView === 'bank' ? "Bank-wise Interest Projections" : "Interest Projections Report";
    doc.text(title, 40, 40);
    doc.setFontSize(10);
    doc.text(`Period: ${formatDate(fromDate)} to ${formatDate(toDate)}`, 40, 60);

    const tableData = [];

    // We need to calculate projection data again for export to ensure it's fresh
    // Similar to renderInterestProjections()
    const start = new Date(fromDate);
    const end = new Date(toDate);
    let bankWise = {};

    investments.forEach(inv => {
        const openingDate = new Date(inv.date);
        const maturityDate = new Date(inv.maturityDate);
        const overlapStart = new Date(Math.max(start, openingDate));
        const overlapEnd = new Date(Math.min(end, maturityDate));

        let projectedInt = 0;
        if (overlapEnd >= overlapStart) {
            const method = inv.dayCount || '30/360';
            let t = 0;
            if (method === 'Actual/365') {
                const diffTime = overlapEnd - overlapStart;
                const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                t = days / 365;
            } else {
                const days = getDays360Inclusive(overlapStart, overlapEnd);
                t = days / 360;
            }
            const r = inv.interest / 100;
            const type = inv.interestType || 'Simple';
            let P = inv.amount;
            if (type !== 'Simple' && !type.startsWith('MIS')) {
                (inv.transactions || []).forEach(tx => {
                    const txDate = tx.date.substring(0, 10);
                    if (txDate < fromDate && tx.impact !== 'bank') {
                        P += (tx.interestAmount || 0) - (tx.tdsAmount || 0);
                    }
                });
            }
            if (type.startsWith('MIS') || type === 'Simple') {
                projectedInt = P * r * t;
            } else {
                let n = 1;
                if (type === 'Quarterly') n = 4;
                if (type === 'Half-yearly') n = 2;
                projectedInt = (P * (Math.pow((1 + (r / n) * 0.9), n * t) - 1)) / 0.9;
            }
        }

        if (!bankWise[inv.bankName]) {
            bankWise[inv.bankName] = { projectedInt: 0, openingBal: 0, fds: [] };
        }
        bankWise[inv.bankName].projectedInt += projectedInt;
        bankWise[inv.bankName].openingBal += inv.amount;
        bankWise[inv.bankName].fds.push({ ...inv, projectedInt });
    });

    let grandOpening = 0, grandProjected = 0;
    let totalFdsQty = 0;
    let totalRatesSum = 0;
    const sortedBanks = Object.keys(bankWise).sort();
    let serialNo = 1;

    if (currentProjSubView === 'bank') {
        // SUMMARIZED VIEW
        sortedBanks.forEach(bankName => {
            const data = bankWise[bankName];
            grandOpening += data.openingBal;
            grandProjected += data.projectedInt;
            totalFdsQty += data.fds.length;
            const bankRatesSum = data.fds.reduce((sum, f) => sum + parseFloat(f.interest), 0);
            totalRatesSum += bankRatesSum;
            const avgRate = data.fds.length > 0 ? (bankRatesSum / data.fds.length) : 0;

            tableData.push([
                serialNo++,
                bankName,
                data.fds.length,
                avgRate.toFixed(2) + "%",
                Math.round(data.openingBal).toLocaleString('en-IN'),
                Math.round(data.projectedInt).toLocaleString('en-IN')
            ]);
        });
    } else {
        // DETAILED VIEW (FD-wise)
        let lastBank = "";
        sortedBanks.forEach(bankName => {
            const data = bankWise[bankName];
            data.fds.forEach(fd => {
                grandOpening += fd.amount;
                grandProjected += fd.projectedInt;
                totalFdsQty += 1;
                totalRatesSum += parseFloat(fd.interest);
                tableData.push([
                    serialNo++,
                    bankName === lastBank ? "" : bankName,
                    fd.accNo,
                    fd.interest + "%",
                    Math.round(fd.amount).toLocaleString('en-IN'),
                    Math.round(fd.projectedInt).toLocaleString('en-IN')
                ]);
                lastBank = bankName;
            });
        });
    }

    const grandAvgRate = totalFdsQty > 0 ? (totalRatesSum / totalFdsQty) : 0;

    // Add TOTAL row at the bottom
    tableData.push([
        '',
        'TOTAL',
        currentProjSubView === 'bank' ? totalFdsQty : '',
        grandAvgRate.toFixed(2) + "%",
        Math.round(grandOpening).toLocaleString('en-IN'),
        Math.round(grandProjected).toLocaleString('en-IN')
    ]);

    const headers = currentProjSubView === 'bank'
        ? [['S.No', 'Bank Name', 'Qty', 'Avg Rate', 'Opening Bal', 'Projected Int']]
        : [['S.No', 'Bank Name', 'Acc No / GL', 'Rate', 'Opening Bal', 'Projected Int']];

    // Define column styles for alignment
    const colStyles = {
        0: { halign: 'center' }, // S.No
        2: { halign: currentProjSubView === 'bank' ? 'right' : 'left' }, // Qty or Acc No
        3: { halign: 'right' }, // Avg Rate or Rate
        4: { halign: 'right' }, // Opening Bal
        5: { halign: 'right' }  // Projected Int
    };

    doc.autoTable({
        head: headers,
        body: tableData,
        startY: 80,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241], halign: 'center' },
        columnStyles: colStyles,
        didParseCell: (data) => {
            if (data.section === 'body' && data.row.index === tableData.length - 1) {
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.fillColor = [230, 230, 250];
                data.cell.styles.textColor = [50, 50, 150];
            }
        }
    });

    doc.save(`${title.replace(/ /g, '_')}_${fromDate}_to_${toDate}.pdf`);
};


// We'll export the full detailed list for the PDF



window.exportProjectionsExcel = () => {
    const fromDate = document.getElementById('proj-from-date').value;
    const toDate = document.getElementById('proj-to-date').value;

    const start = new Date(fromDate);
    const end = new Date(toDate);
    let bankWise = {};

    investments.forEach(inv => {
        const openingDate = new Date(inv.date);
        const maturityDate = new Date(inv.maturityDate);
        const overlapStart = new Date(Math.max(start, openingDate));
        const overlapEnd = new Date(Math.min(end, maturityDate));

        let projectedInt = 0;
        if (overlapEnd >= overlapStart) {
            const method = inv.dayCount || '30/360';
            let t = 0;
            if (method === 'Actual/365') {
                const diffTime = overlapEnd - overlapStart;
                const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                t = days / 365;
            } else {
                const days = getDays360Inclusive(overlapStart, overlapEnd);
                t = days / 360;
            }
            const r = inv.interest / 100;
            const type = inv.interestType || 'Simple';
            let P = inv.amount;
            if (type !== 'Simple' && !type.startsWith('MIS')) {
                (inv.transactions || []).forEach(tx => {
                    const txDate = tx.date.substring(0, 10);
                    if (txDate < fromDate && tx.impact !== 'bank') {
                        P += (tx.interestAmount || 0) - (tx.tdsAmount || 0);
                    }
                });
            }
            if (type.startsWith('MIS') || type === 'Simple') {
                projectedInt = P * r * t;
            } else {
                let n = 1;
                if (type === 'Quarterly') n = 4;
                if (type === 'Half-yearly') n = 2;
                projectedInt = (P * (Math.pow((1 + (r / n) * 0.9), n * t) - 1)) / 0.9;
            }
        }

        if (!bankWise[inv.bankName]) {
            bankWise[inv.bankName] = { projectedInt: 0, openingBal: 0, fds: [] };
        }
        bankWise[inv.bankName].projectedInt += projectedInt;
        bankWise[inv.bankName].openingBal += inv.amount;
        bankWise[inv.bankName].fds.push({ ...inv, projectedInt });
    });

    let exportData = [];
    const sortedBanks = Object.keys(bankWise).sort();

    if (currentProjSubView === 'bank') {
        sortedBanks.forEach(bankName => {
            const data = bankWise[bankName];
            const avgRate = data.fds.length > 0 ? (data.fds.reduce((sum, f) => sum + parseFloat(f.interest), 0) / data.fds.length) : 0;
            exportData.push({
                "Bank Name": bankName,
                "FD Quantity": data.fds.length,
                "Average Rate": avgRate.toFixed(2) + "%",
                "Opening Balance Sum": Math.round(data.openingBal),
                "Projected Interest Sum": Math.round(data.projectedInt),
                "Estimated Net (90%)": Math.round(data.projectedInt * 0.9),
                "Closing Balance Sum": Math.round(data.openingBal + data.projectedInt)
            });
        });
    } else {
        sortedBanks.forEach(bankName => {
            const data = bankWise[bankName];
            data.fds.forEach(fd => {
                exportData.push({
                    "Bank Name": bankName,
                    "FD No / GL": fd.bankGl || fd.accNo,
                    "Interest Rate": fd.interest + "%",
                    "Opening Balance": Math.round(fd.amount),
                    "Projected Interest": Math.round(fd.projectedInt),
                    "Estimated Net (90%)": Math.round(fd.projectedInt * 0.9),
                    "Closing Balance": Math.round(fd.amount + fd.projectedInt)
                });
            });
        });
    }

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    const sheetName = currentProjSubView === 'bank' ? "Bank Summary" : "FD Details";
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    XLSX.writeFile(workbook, `Interest_Projections_${currentProjSubView}_${fromDate}_to_${toDate}.xlsx`);
};

window.exportInterestStatementPDF = () => {
    const fromDate = document.getElementById('stmt-from-date').value;
    const toDate = document.getElementById('stmt-to-date').value;
    const type = document.getElementById('stmt-type-filter').value;
    if (!fromDate || !toDate) { alert("Please generate the report first."); return; }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'pt');

    // Title based on type
    let title = "Interest & TDS Statement Report";
    if (type === 'interest') title = "Interest Only Statement Report";
    if (type === 'tds') title = "TDS Only Statement Report";

    doc.setFontSize(18); doc.text(title, 40, 40);
    doc.setFontSize(10); doc.text(`Period: ${formatDate(fromDate)} to ${formatDate(toDate)}`, 40, 60);

    const bankFilter = document.getElementById('stmt-bank-filter').value;
    const fdFilter = document.getElementById('stmt-fd-filter').value;

    let allTx = [];
    investments.forEach(inv => {
        if (bankFilter !== 'all' && inv.bankName !== bankFilter) return;
        if (fdFilter !== 'all' && inv.id != fdFilter) return;
        (inv.transactions || []).forEach(tx => {
            const txDateStr = (tx.date || '').substring(0, 10);
            if (txDateStr >= fromDate && txDateStr <= toDate) {
                if (type === 'interest' && !(tx.interestAmount > 0)) return;
                if (type === 'tds' && !(tx.tdsAmount > 0)) return;
                allTx.push({ ...tx, bankName: inv.bankName, accNo: inv.accNo });
            }
        });
    });
    allTx.sort((a, b) => new Date(a.date) - new Date(b.date));

    const showInt = type === 'both' || type === 'interest';
    const showTds = type === 'both' || type === 'tds';
    const showNet = type === 'both';

    const head = ['Date', 'Bank', 'Acc No', 'Remarks'];
    if (showInt) head.push('Interest');
    if (showTds) head.push('TDS');
    if (showNet) head.push('Net Amount');
    head.push('Impact');

    const rows = allTx.map(t => {
        const row = [formatDate(t.date), t.bankName, t.accNo, t.remarks || '-'];
        if (showInt) row.push(Math.round(t.interestAmount || 0).toLocaleString('en-IN'));
        if (showTds) row.push(Math.round(t.tdsAmount || 0).toLocaleString('en-IN'));
        if (showNet) row.push(Math.round((t.interestAmount || 0) - (t.tdsAmount || 0)).toLocaleString('en-IN'));
        row.push(t.impact === 'fd' ? 'FD' : 'Bank');
        return row;
    });

    const totalInt = allTx.reduce((s, t) => s + (t.interestAmount || 0), 0);
    const totalTds = allTx.reduce((s, t) => s + (t.tdsAmount || 0), 0);

    const totalRow = ['TOTAL', '', '', ''];
    if (showInt) totalRow.push(Math.round(totalInt).toLocaleString('en-IN'));
    if (showTds) totalRow.push(Math.round(totalTds).toLocaleString('en-IN'));
    if (showNet) totalRow.push(Math.round(totalInt - totalTds).toLocaleString('en-IN'));
    totalRow.push('');
    rows.push(totalRow);

    doc.autoTable({
        head: [head],
        body: rows, startY: 80, theme: 'grid', headStyles: { fillColor: [99, 102, 241] },
        didParseCell: d => { if (d.section === 'body' && d.row.index === rows.length - 1) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = [230, 230, 250]; } }
    });
    doc.save(`${title.replace(/ /g, '_')}_${fromDate}_to_${toDate}.pdf`);
};

window.exportInterestStatementExcel = () => {
    const fromDate = document.getElementById('stmt-from-date').value;
    const toDate = document.getElementById('stmt-to-date').value;
    const type = document.getElementById('stmt-type-filter').value;
    if (!fromDate || !toDate) { alert("Please generate the report first."); return; }

    const bankFilter = document.getElementById('stmt-bank-filter').value;
    const fdFilter = document.getElementById('stmt-fd-filter').value;

    let allTx = [];
    investments.forEach(inv => {
        if (bankFilter !== 'all' && inv.bankName !== bankFilter) return;
        if (fdFilter !== 'all' && inv.id != fdFilter) return;
        (inv.transactions || []).forEach(tx => {
            const txDateStr = (tx.date || '').substring(0, 10);
            if (txDateStr >= fromDate && txDateStr <= toDate) {
                if (type === 'interest' && !(tx.interestAmount > 0)) return;
                if (type === 'tds' && !(tx.tdsAmount > 0)) return;
                allTx.push({ ...tx, bankName: inv.bankName, accNo: inv.accNo });
            }
        });
    });
    allTx.sort((a, b) => new Date(a.date) - new Date(b.date));

    const showInt = type === 'both' || type === 'interest';
    const showTds = type === 'both' || type === 'tds';
    const showNet = type === 'both';

    const exportData = allTx.map(t => {
        const item = {
            "Date": formatDate(t.date),
            "Bank": t.bankName,
            "Account No": t.accNo,
            "Remarks": t.remarks || ''
        };
        if (showInt) item["Interest"] = Math.round(t.interestAmount || 0);
        if (showTds) item["TDS"] = Math.round(t.tdsAmount || 0);
        if (showNet) item["Net Amount"] = Math.round((t.interestAmount || 0) - (t.tdsAmount || 0));
        item["Impact"] = t.impact === 'fd' ? 'FD Principal' : 'Bank Account';
        return item;
    });

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Interest Statement");
    XLSX.writeFile(wb, `Interest_Statement_${type}_${fromDate}_to_${toDate}.xlsx`);
};

// --- Backup & Restore ---
function backupData() {
    const data = {
        version: '2.0',
        exportDate: new Date().toISOString(),
        investments: investments,
        theme: localStorage.getItem('theme') || 'dark'
    };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    a.href = url;
    a.download = `InvestPro_Backup_${dd}-${mm}-${yyyy}.json`;
    a.click();
    URL.revokeObjectURL(url);
}

function restoreData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const statusEl = document.getElementById('restore-status');
    const reader = new FileReader();

    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);

            if (!data.investments || !Array.isArray(data.investments)) {
                throw new Error('Invalid backup file format.');
            }

            if (!confirm(`This will replace ALL current data with ${data.investments.length} records from the backup (created on ${data.exportDate ? formatDate(data.exportDate.split('T')[0]) : 'unknown date'}). Are you sure?`)) {
                statusEl.style.display = 'none';
                event.target.value = '';
                return;
            }

            investments = data.investments;
            localStorage.setItem('bank_investments', JSON.stringify(investments));

            if (data.theme) {
                localStorage.setItem('theme', data.theme);
                if (data.theme === 'light') {
                    document.body.classList.add('light-theme');
                    updateThemeUI(true);
                } else {
                    document.body.classList.remove('light-theme');
                    updateThemeUI(false);
                }
            }

            updateUI();
            statusEl.style.display = 'block';
            statusEl.style.background = 'rgba(16, 185, 129, 0.15)';
            statusEl.style.border = '1px solid #10b981';
            statusEl.style.color = '#10b981';
            statusEl.textContent = `✅ Restore successful! ${investments.length} investments loaded.`;

        } catch (err) {
            statusEl.style.display = 'block';
            statusEl.style.background = 'rgba(239, 68, 68, 0.15)';
            statusEl.style.border = '1px solid #ef4444';
            statusEl.style.color = '#ef4444';
            statusEl.textContent = `❌ Restore failed: ${err.message}`;
        }
        event.target.value = '';
    };

    reader.readAsText(file);
}

// --- All Investments Export ---
window.exportAllInvestmentsPDF = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'pt');
    doc.setFontSize(16); doc.text('All Investments Report', 40, 35);
    doc.setFontSize(9); doc.text(`Generated: ${formatDate(new Date().toISOString().split('T')[0])}`, 40, 52);

    const filtered = currentFilter === 'all' ? investments : investments.filter(i => i.bankName === currentFilter);
    const rows = [];
    let gO = 0, gI = 0, gT = 0, gB = 0, gM = 0;

    filtered.forEach(inv => {
        const tI = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const tT = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const bal = inv.amount + tI - tT;
        gO += inv.amount; gI += tI; gT += tT; gB += bal; gM += (inv.maturityAmount || 0);
        rows.push([formatDate(inv.date), inv.bankName + '\n' + (inv.bankGl || ''), inv.accNo + '\n' + (inv.branch || ''),
        inv.period + 'M ' + inv.interest + '%', Math.round(inv.amount).toLocaleString('en-IN'),
        Math.round(tI).toLocaleString('en-IN'), Math.round(tT).toLocaleString('en-IN'),
        Math.round(bal).toLocaleString('en-IN'), formatDate(inv.maturityDate), Math.round(inv.maturityAmount || 0).toLocaleString('en-IN')]);

        (inv.transactions || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(t => {
            rows.push(['  ↳ ' + formatDate(t.date), '', t.remarks || '-', '', '', Math.round(t.interestAmount || 0).toLocaleString('en-IN'),
            Math.round(t.tdsAmount || 0).toLocaleString('en-IN'), Math.round((t.interestAmount || 0) - (t.tdsAmount || 0)).toLocaleString('en-IN'), '', '']);
        });
    });
    rows.push(['TOTAL', '', '', '', Math.round(gO).toLocaleString('en-IN'), Math.round(gI).toLocaleString('en-IN'),
        Math.round(gT).toLocaleString('en-IN'), Math.round(gB).toLocaleString('en-IN'), '', Math.round(gM).toLocaleString('en-IN')]);

    doc.autoTable({
        head: [['Date', 'Bank/GL', 'Acc/Branch', 'Period', 'Opening', 'Interest', 'TDS', 'Balance', 'Maturity Date', 'Maturity Amt']],
        body: rows, startY: 65, theme: 'grid', headStyles: { fillColor: [99, 102, 241] },
        didParseCell: d => {
            if (d.section === 'body' && d.cell.raw && String(d.cell.raw).startsWith('  ↳')) d.cell.styles.fillColor = [240, 240, 255];
            if (d.section === 'body' && d.row.index === rows.length - 1) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = [230, 230, 250]; }
        }
    });
    doc.save(`All_Investments_${new Date().toISOString().split('T')[0]}.pdf`);
};

window.exportAllInvestmentsExcel = () => {
    const filtered = currentFilter === 'all' ? investments : investments.filter(i => i.bankName === currentFilter);
    const rows = [];
    filtered.forEach(inv => {
        const tI = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const tT = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        rows.push({ 'Date': formatDate(inv.date), 'Bank': inv.bankName, 'GL': inv.bankGl || '', 'Acc No': inv.accNo, 'Branch': inv.branch || '', 'Period': inv.period, 'Rate': inv.interest + '%', 'Type': inv.interestType || 'Simple', 'Opening': Math.round(inv.amount), 'Interest': Math.round(tI), 'TDS': Math.round(tT), 'Balance': Math.round(inv.amount + tI - tT), 'Maturity Date': formatDate(inv.maturityDate), 'Maturity Amt': Math.round(inv.maturityAmount || 0), 'Row Type': 'FD' });
        (inv.transactions || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(t => {
            rows.push({ 'Date': formatDate(t.date), 'Bank': inv.bankName, 'GL': inv.bankGl || '', 'Acc No': inv.accNo, 'Branch': '', 'Period': '', 'Rate': '', 'Type': '', 'Opening': '', 'Interest': Math.round(t.interestAmount || 0), 'TDS': Math.round(t.tdsAmount || 0), 'Balance': Math.round((t.interestAmount || 0) - (t.tdsAmount || 0)), 'Maturity Date': '', 'Maturity Amt': '', 'Row Type': 'Transaction', 'Remarks': t.remarks || '' });
        });
    });
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'All Investments');
    XLSX.writeFile(wb, `All_Investments_${new Date().toISOString().split('T')[0]}.xlsx`);
};

// --- Bank-wise Export ---
window.exportBankReportPDF = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'pt');
    doc.setFontSize(16); doc.text('Bank-wise Invest Report', 40, 35);
    doc.setFontSize(9); doc.text(`Generated: ${new Date().toLocaleDateString()}`, 40, 52);

    const bankGroups = {};
    const activeInvestments = investments.filter(inv => !inv.closed);

    activeInvestments.forEach(inv => {
        if (!bankGroups[inv.bankName]) {
            bankGroups[inv.bankName] = { amount: 0, currentBalance: 0, maturityAmount: 0, weightedInterest: 0, fds: [] };
        }

        const fdInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const fdTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const currentBal = inv.amount + fdInt - fdTds;

        bankGroups[inv.bankName].amount += inv.amount;
        bankGroups[inv.bankName].currentBalance += currentBal;
        bankGroups[inv.bankName].maturityAmount += (inv.maturityAmount || 0);
        bankGroups[inv.bankName].weightedInterest += (inv.amount * (inv.interest || 0));
        bankGroups[inv.bankName].fds.push({ ...inv, currentBal });
    });

    const rows = [];
    let srNo = 1;
    let totalO = 0, totalC = 0, totalM = 0;

    Object.entries(bankGroups).sort().forEach(([name, data]) => {
        const avgInt = data.amount > 0 ? (data.weightedInterest / data.amount).toFixed(2) : "0.00";

        data.fds.forEach((fd, idx) => {
            totalO += fd.amount;
            totalC += fd.currentBal;
            totalM += (fd.maturityAmount || 0);

            rows.push([
                srNo++,
                idx === 0 ? name : '',
                fd.bankGl || '-',
                formatDate(fd.date),
                formatDate(fd.maturityDate),
                Math.round(fd.amount).toLocaleString('en-IN'),
                Math.round(fd.currentBal).toLocaleString('en-IN'),
                Math.round(fd.maturityAmount || 0).toLocaleString('en-IN'),
                idx === 0 ? `${avgInt}%` : ''
            ]);
        });

        // Bank Sub-total row in PDF
        rows.push([
            { content: `Total for ${name}`, colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', fillColor: [240, 240, 255] } },
            { content: Math.round(data.amount).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [240, 240, 255] } },
            { content: Math.round(data.currentBalance).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [240, 240, 255] } },
            { content: Math.round(data.maturityAmount).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [240, 240, 255] } },
            { content: `${avgInt}%`, styles: { fontStyle: 'bold', fillColor: [240, 240, 255], halign: 'center' } }
        ]);
    });

    let grandTotalWeighted = activeInvestments.reduce((sum, inv) => sum + (inv.amount * (inv.interest || 0)), 0);
    const grandAvgInt = totalO > 0 ? (grandTotalWeighted / totalO).toFixed(2) : "0.00";

    // Add Grand Total Row
    rows.push([
        { content: 'GRAND TOTAL', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255 } },
        { content: Math.round(totalO).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255 } },
        { content: Math.round(totalC).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255 } },
        { content: Math.round(totalM).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255 } },
        { content: `${grandAvgInt}%`, styles: { fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255, halign: 'center' } }
    ]);

    doc.autoTable({
        head: [['S.No', 'Bank Name', 'Bank GL', 'Start Date', 'Maturity Date', 'Opening Amt', 'Current Amt', 'Maturity Amt', 'Avg. Int']],
        body: rows,
        startY: 65,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
        columnStyles: {
            0: { halign: 'center' },
            5: { halign: 'right' },
            6: { halign: 'right' },
            7: { halign: 'right' },
            8: { halign: 'center' }
        }
    });

    doc.save(`Bank_Invest_Report_${new Date().toISOString().split('T')[0]}.pdf`);
};

window.exportBankReportExcel = () => {
    const bankGroups = {};
    const activeInvestments = investments.filter(inv => !inv.closed);

    activeInvestments.forEach(inv => {
        if (!bankGroups[inv.bankName]) {
            bankGroups[inv.bankName] = { amount: 0, currentBalance: 0, maturityAmount: 0, weightedInterest: 0, fds: [] };
        }

        const fdInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const fdTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const currentBal = inv.amount + fdInt - fdTds;

        bankGroups[inv.bankName].fds.push({ ...inv, currentBal });
        bankGroups[inv.bankName].amount += inv.amount;
        bankGroups[inv.bankName].weightedInterest += (inv.amount * (inv.interest || 0));
    });

    const rows = [];
    let srNo = 1;

    Object.entries(bankGroups).sort().forEach(([name, data]) => {
        const avgInt = data.amount > 0 ? (data.weightedInterest / data.amount).toFixed(2) : "0.00";

        data.fds.forEach((fd, idx) => {
            rows.push({
                'Sr No': srNo++,
                'Bank Name': idx === 0 ? name : '',
                'Bank GL': fd.bankGl || '-',
                'Acc No': fd.accNo || '-',
                'Start Date': formatDate(fd.date),
                'Maturity Date': formatDate(fd.maturityDate),
                'Opening Amount': Math.round(fd.amount),
                'Current Amount': Math.round(fd.currentBal),
                'Maturity Amount': Math.round(fd.maturityAmount || 0),
                'Avg Int (Bank-wise)': idx === 0 ? `${avgInt}%` : ''
            });
        });

        // Bank Sub-total row in Excel
        rows.push({
            'Sr No': '',
            'Bank Name': `Total for ${name}`,
            'Bank GL': '',
            'Acc No': '',
            'Start Date': '',
            'Maturity Date': '',
            'Opening Amount': Math.round(data.amount),
            'Current Amount': Math.round(data.currentBalance),
            'Maturity Amount': Math.round(data.maturityAmount),
            'Avg Int (Bank-wise)': `${avgInt}%`
        });
    });

    // Add Grand Total Row
    const totalO = activeInvestments.reduce((sum, inv) => sum + inv.amount, 0);
    const totalC = activeInvestments.reduce((sum, inv) => {
        const int = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const tds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        return sum + inv.amount + int - tds;
    }, 0);
    const totalM = activeInvestments.reduce((sum, inv) => sum + (inv.maturityAmount || 0), 0);
    const totalWeighted = activeInvestments.reduce((sum, inv) => sum + (inv.amount * (inv.interest || 0)), 0);
    const grandAvg = totalO > 0 ? (totalWeighted / totalO).toFixed(2) : "0.00";

    rows.push({
        'Sr No': '',
        'Bank Name': 'GRAND TOTAL',
        'Bank GL': '',
        'Acc No': '',
        'Start Date': '',
        'Maturity Date': '',
        'Opening Amount': Math.round(totalO),
        'Current Amount': Math.round(totalC),
        'Maturity Amount': Math.round(totalM),
        'Avg Int (Bank-wise)': `${grandAvg}%`
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Bank Invest Report');
    XLSX.writeFile(wb, `Bank_Invest_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
};

// --- Bank Investment Summary Export ---
window.exportBankSummaryPDF = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'pt');
    doc.setFontSize(16); doc.text('Bank Investment Summary Report', 40, 35);
    doc.setFontSize(9); doc.text(`Generated: ${new Date().toLocaleDateString()}`, 40, 52);

    const bankGroups = {};
    const activeInvestments = investments.filter(inv => !inv.closed);

    activeInvestments.forEach(inv => {
        if (!bankGroups[inv.bankName]) {
            bankGroups[inv.bankName] = { count: 0, amount: 0, currentBalance: 0, maturityAmount: 0, weightedInterest: 0 };
        }
        const fdInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const fdTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const currentBal = inv.amount + fdInt - fdTds;

        bankGroups[inv.bankName].count++;
        bankGroups[inv.bankName].amount += inv.amount;
        bankGroups[inv.bankName].currentBalance += currentBal;
        bankGroups[inv.bankName].maturityAmount += (inv.maturityAmount || 0);
        bankGroups[inv.bankName].weightedInterest += (inv.amount * (inv.interest || 0));
    });

    const rows = [];
    let srNo = 1;
    let tO = 0, tC = 0, tM = 0;

    Object.entries(bankGroups).sort().forEach(([name, data]) => {
        const avgInt = data.amount > 0 ? (data.weightedInterest / data.amount).toFixed(2) : "0.00";
        tO += data.amount; tC += data.currentBalance; tM += data.maturityAmount;

        rows.push([
            srNo++,
            name,
            data.count,
            Math.round(data.amount).toLocaleString('en-IN'),
            Math.round(data.currentBalance).toLocaleString('en-IN'),
            Math.round(data.maturityAmount).toLocaleString('en-IN'),
            `${avgInt}%`
        ]);
    });

    let grandTotalWeighted = activeInvestments.reduce((sum, inv) => sum + (inv.amount * (inv.interest || 0)), 0);
    const grandAvgInt = tO > 0 ? (grandTotalWeighted / tO).toFixed(2) : "0.00";

    rows.push([
        { content: 'GRAND TOTAL', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255 } },
        { content: Math.round(tO).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255 } },
        { content: Math.round(tC).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255 } },
        { content: Math.round(tM).toLocaleString('en-IN'), styles: { fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255 } },
        { content: `${grandAvgInt}%`, styles: { fontStyle: 'bold', fillColor: [99, 102, 241], textColor: 255, halign: 'center' } }
    ]);

    doc.autoTable({
        head: [['S.No', 'Bank Name', 'FD Qty', 'Total Opening', 'Total Current', 'Total Maturity', 'Avg. Int']],
        body: rows,
        startY: 65,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
        columnStyles: {
            0: { halign: 'center' },
            2: { halign: 'center' },
            3: { halign: 'right' },
            4: { halign: 'right' },
            5: { halign: 'right' },
            6: { halign: 'center' }
        }
    });

    doc.save(`Bank_Investment_Summary_${new Date().toISOString().split('T')[0]}.pdf`);
};

window.exportBankSummaryExcel = () => {
    const bankGroups = {};
    const activeInvestments = investments.filter(inv => !inv.closed);

    activeInvestments.forEach(inv => {
        if (!bankGroups[inv.bankName]) {
            bankGroups[inv.bankName] = { count: 0, amount: 0, currentBalance: 0, maturityAmount: 0, weightedInterest: 0 };
        }
        const fdInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const fdTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const currentBal = inv.amount + fdInt - fdTds;

        bankGroups[inv.bankName].count++;
        bankGroups[inv.bankName].amount += inv.amount;
        bankGroups[inv.bankName].currentBalance += currentBal;
        bankGroups[inv.bankName].maturityAmount += (inv.maturityAmount || 0);
        bankGroups[inv.bankName].weightedInterest += (inv.amount * (inv.interest || 0));
    });

    const rows = [];
    let srNo = 1;

    Object.entries(bankGroups).sort().forEach(([name, data]) => {
        const avgInt = data.amount > 0 ? (data.weightedInterest / data.amount).toFixed(2) : "0.00";
        rows.push({
            'Sr No': srNo++,
            'Bank Name': name,
            'FD Quantity': data.count,
            'Total Opening': Math.round(data.amount),
            'Total Current': Math.round(data.currentBalance),
            'Total Maturity': Math.round(data.maturityAmount),
            'Average Interest': `${avgInt}%`
        });
    });

    // Add Grand Total Row
    const totalO = activeInvestments.reduce((sum, inv) => sum + inv.amount, 0);
    const totalC = activeInvestments.reduce((sum, inv) => {
        const int = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const tds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        return sum + inv.amount + int - tds;
    }, 0);
    const totalM = activeInvestments.reduce((sum, inv) => sum + (inv.maturityAmount || 0), 0);
    const totalQty = activeInvestments.length;
    const totalWeighted = activeInvestments.reduce((sum, inv) => sum + (inv.amount * (inv.interest || 0)), 0);
    const grandAvg = totalO > 0 ? (totalWeighted / totalO).toFixed(2) : "0.00";

    rows.push({
        'Sr No': '',
        'Bank Name': 'GRAND TOTAL',
        'FD Quantity': totalQty,
        'Total Opening': Math.round(totalO),
        'Total Current': Math.round(totalC),
        'Total Maturity': Math.round(totalM),
        'Average Interest': `${grandAvg}%`
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Bank Summary');
    XLSX.writeFile(wb, `Bank_Investment_Summary_${new Date().toISOString().split('T')[0]}.xlsx`);
};

// --- Deposit-wise Export ---
window.exportDepositReportPDF = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'pt');
    doc.setFontSize(16); doc.text('Deposit-wise Report', 40, 35);
    doc.setFontSize(9); doc.text(`Generated: ${formatDate(new Date().toISOString().split('T')[0])}`, 40, 52);
    const today = new Date();
    const rows = [];
    investments.forEach(inv => {
        const tI = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const tT = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const bal = inv.amount + tI - tT;
        const status = inv.maturityDate && new Date(inv.maturityDate) < today ? 'Matured' : 'Active';
        rows.push([inv.bankName + ' ' + (inv.accNo), formatDate(inv.date), inv.period + 'M', formatDate(inv.maturityDate), Math.round(inv.amount).toLocaleString('en-IN'), Math.round(tI).toLocaleString('en-IN'), Math.round(tT).toLocaleString('en-IN'), Math.round(bal).toLocaleString('en-IN'), status]);
        (inv.transactions || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(t => {
            rows.push(['  ↳ ' + formatDate(t.date), t.remarks || '', '', '', '', Math.round(t.interestAmount || 0).toLocaleString('en-IN'), Math.round(t.tdsAmount || 0).toLocaleString('en-IN'), Math.round((t.interestAmount || 0) - (t.tdsAmount || 0)).toLocaleString('en-IN'), '']);
        });
    });
    doc.autoTable({
        head: [['Bank/Acc', 'Opened', 'Period', 'Maturity', 'Opening', 'Interest', 'TDS', 'Balance', 'Status']], body: rows, startY: 65, theme: 'grid', headStyles: { fillColor: [99, 102, 241] },
        didParseCell: d => { if (d.section === 'body' && d.cell.raw && String(d.cell.raw).startsWith('  ↳')) d.cell.styles.fillColor = [240, 240, 255]; }
    });
    doc.save(`Deposit_Report_${new Date().toISOString().split('T')[0]}.pdf`);
};

window.exportDepositReportExcel = () => {
    const today = new Date(); const rows = [];
    investments.forEach(inv => {
        const tI = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const tT = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
        const status = inv.maturityDate && new Date(inv.maturityDate) < today ? 'Matured' : 'Active';
        rows.push({ 'Bank': inv.bankName, 'GL': inv.bankGl || '', 'Acc No': inv.accNo, 'Opened': formatDate(inv.date), 'Period': inv.period, 'Maturity': formatDate(inv.maturityDate), 'Opening': Math.round(inv.amount), 'Interest': Math.round(tI), 'TDS': Math.round(tT), 'Balance': Math.round(inv.amount + tI - tT), 'Status': status, 'Row Type': 'FD' });
        (inv.transactions || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(t => {
            rows.push({ 'Bank': inv.bankName, 'GL': inv.bankGl || '', 'Acc No': inv.accNo, 'Opened': formatDate(t.date), 'Period': '', 'Maturity': '', 'Opening': '', 'Interest': Math.round(t.interestAmount || 0), 'TDS': Math.round(t.tdsAmount || 0), 'Balance': Math.round((t.interestAmount || 0) - (t.tdsAmount || 0)), 'Status': '', 'Row Type': 'Transaction', 'Remarks': t.remarks || '' });
        });
    });
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Deposit Report');
    XLSX.writeFile(wb, `Deposit_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
};

// --- FD Closure Logic ---
window.openCloseFDModal = (id) => {
    const inv = investments.find(i => i.id === id);
    if (!inv) return;

    document.getElementById('close-fd-label').textContent = `Closing: ${inv.bankName} (${inv.accNo})`;
    document.getElementById('close-fd-modal').style.display = 'flex';
    document.getElementById('close-fd-date').valueAsDate = new Date();

    // Suggest current balance as received amount
    const totalInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
    const totalTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);
    document.getElementById('close-fd-amount').value = Math.round(inv.amount + totalInt - totalTds);

    // Store id for confirmation
    window.closingFDId = id;
};

window.cancelCloseFD = () => {
    document.getElementById('close-fd-modal').style.display = 'none';
};

window.confirmCloseFD = () => {
    const id = window.closingFDId;
    const closeDate = document.getElementById('close-fd-date').value;
    const closeAmount = parseFloat(document.getElementById('close-fd-amount').value);

    if (!closeDate || isNaN(closeAmount)) {
        alert("Please enter a valid date and amount.");
        return;
    }

    const index = investments.findIndex(i => i.id === id);
    if (index === -1) return;

    investments[index].closed = true;
    investments[index].closedDate = closeDate;
    investments[index].receivedAmount = closeAmount;

    saveData();
    cancelCloseFD();
    updateUI();

    if (currentView === 'all-investments') renderAllInvestments();
};

function renderClosedFDs() {
    const container = document.getElementById('closed-fds-body');
    const closed = investments.filter(inv => inv.closed);

    if (closed.length === 0) {
        container.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 2rem;">No closed FDs found in history.</td></tr>';
        document.getElementById('closed-total-principal').textContent = 'Rs. 0';
        document.getElementById('closed-total-int').textContent = 'Rs. 0';
        document.getElementById('closed-total-tds').textContent = 'Rs. 0';
        document.getElementById('closed-total-received').textContent = 'Rs. 0';
        return;
    }

    let totalPrincipal = 0, totalInt = 0, totalTds = 0, totalReceived = 0;

    container.innerHTML = closed.sort((a, b) => new Date(b.closedDate) - new Date(a.closedDate)).map(inv => {
        const invInt = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.interestAmount || 0), 0);
        const invTds = (inv.transactions || []).filter(t => t.impact === 'fd').reduce((s, t) => s + (t.tdsAmount || 0), 0);

        totalPrincipal += inv.amount;
        totalInt += invInt;
        totalTds += invTds;
        totalReceived += (inv.receivedAmount || 0);

        const hasTx = inv.transactions && inv.transactions.length > 0;

        let row = `
            <tr onclick="toggleInvDetail('closed-tx-${inv.id}')" style="cursor:pointer; background: rgba(255,255,255,0.02);">
                <td><strong>${formatDate(inv.closedDate)}</strong></td>
                <td><strong>${inv.bankName}</strong><br><small>${inv.bankGl || '-'}</small></td>
                <td>${inv.accNo}<br><small>Opened: ${formatDate(inv.date)}</small></td>
                <td>Rs. ${Math.round(inv.amount).toLocaleString('en-IN')}</td>
                <td style="color:#10b981;">+ Rs. ${Math.round(invInt).toLocaleString('en-IN')}</td>
                <td style="color:#ef4444;">- Rs. ${Math.round(invTds).toLocaleString('en-IN')}</td>
                <td style="font-weight:700; color:#10b981;">Rs. ${Math.round(inv.receivedAmount || 0).toLocaleString('en-IN')}</td>
                <td>
                    <button class="btn-text" style="color: #ef4444;" onclick="event.stopPropagation();reopenFD(${inv.id})">Re-open</button>
                    ${hasTx ? '<span style="font-size:0.7rem; opacity:0.5;">▼ Detail</span>' : ''}
                </td>
            </tr>`;

        if (hasTx) {
            row += `<tr id="closed-tx-${inv.id}" style="display:none;">
                <td colspan="8" style="padding:0;">
                    <table style="width:100%;border-collapse:collapse;background:rgba(99,102,241,0.04);font-size:0.82rem;">
                        <thead><tr style="background:rgba(99,102,241,0.12);">
                            <th style="padding:0.3rem 0.75rem;">Date</th><th>Remarks</th><th style="color:#10b981;">Interest</th><th style="color:#ef4444;">TDS</th><th>Net</th>
                        </tr></thead><tbody>
                        ${inv.transactions.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).map(t => `
                            <tr><td style="padding:0.25rem 0.75rem;">${formatDate(t.date)}</td><td>${t.remarks || '-'}</td>
                            <td style="color:#10b981;">Rs. ${Math.round(t.interestAmount || 0).toLocaleString('en-IN')}</td>
                            <td style="color:#ef4444;">Rs. ${Math.round(t.tdsAmount || 0).toLocaleString('en-IN')}</td>
                            <td>Rs. ${Math.round((t.interestAmount || 0) - (t.tdsAmount || 0)).toLocaleString('en-IN')}</td></tr>`).join('')}
                        </tbody></table>
                </td></tr>`;
        }
        return row;
    }).join('');

    document.getElementById('closed-total-principal').textContent = `Rs. ${Math.round(totalPrincipal).toLocaleString('en-IN')}`;
    document.getElementById('closed-total-int').textContent = `Rs. ${Math.round(totalInt).toLocaleString('en-IN')}`;
    document.getElementById('closed-total-tds').textContent = `Rs. ${Math.round(totalTds).toLocaleString('en-IN')}`;
    document.getElementById('closed-total-received').textContent = `Rs. ${Math.round(totalReceived).toLocaleString('en-IN')}`;
}

window.reopenFD = (id) => {
    if (!confirm("Re-open this FD? It will move back to active investments.")) return;
    const index = investments.findIndex(i => i.id === id);
    if (index === -1) return;

    delete investments[index].closed;
    delete investments[index].closedDate;
    delete investments[index].receivedAmount;

    saveData();
    updateUI();
};

function renderQuarterlyYield() {
    const container = document.getElementById('quarterly-yield-body');
    const yearSelect = document.getElementById('qtr-year-select');
    if (!container || !yearSelect) return;

    // Get available fiscal years
    const years = new Set();
    const now = new Date();
    const currentFiscalYear = now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear();
    years.add(currentFiscalYear);

    investments.forEach(inv => {
        const d = new Date(inv.date);
        const yr = d.getMonth() < 3 ? d.getFullYear() - 1 : d.getFullYear();
        years.add(yr);
    });

    const sortedYears = Array.from(years).sort((a, b) => b - a);
    if (yearSelect.options.length === 0) {
        yearSelect.innerHTML = sortedYears.map(y => `<option value="${y}">FY ${y}-${(y + 1).toString().slice(-2)}</option>`).join('');
    }

    const selectedYear = parseInt(yearSelect.value) || currentFiscalYear;
    const quarters = [
        { start: new Date(selectedYear, 3, 1), end: new Date(selectedYear, 5, 30), label: 'Q1' },
        { start: new Date(selectedYear, 6, 1), end: new Date(selectedYear, 8, 30), label: 'Q2' },
        { start: new Date(selectedYear, 9, 1), end: new Date(selectedYear, 11, 31), label: 'Q3' },
        { start: new Date(selectedYear + 1, 0, 1), end: new Date(selectedYear + 1, 2, 31), label: 'Q4' }
    ];

    const bankGroups = {};

    investments.forEach(inv => {
        const openingDate = new Date(inv.date);
        const maturityDate = inv.maturityDate ? new Date(inv.maturityDate) : new Date(selectedYear + 2, 0, 1);
        const fiscalStart = new Date(selectedYear, 3, 1);
        const fiscalEnd = new Date(selectedYear + 1, 2, 31);

        if (openingDate <= fiscalEnd && (maturityDate >= fiscalStart)) {
            if (!bankGroups[inv.bankName]) {
                bankGroups[inv.bankName] = {
                    principal: 0, q1: 0, q2: 0, q3: 0, q4: 0,
                    weightedNominalSum: 0,
                    q1WPrincipal: 0, q2WPrincipal: 0, q3WPrincipal: 0, q4WPrincipal: 0
                };
            }
            bankGroups[inv.bankName].principal += inv.amount;
            bankGroups[inv.bankName].weightedNominalSum += (inv.amount * (inv.interest || 0));

            // Calculate Weighted Principal for each quarter
            quarters.forEach((q, idx) => {
                const overlapStart = new Date(Math.max(q.start, openingDate));
                const overlapEnd = new Date(Math.min(q.end, maturityDate));
                if (overlapEnd >= overlapStart) {
                    const diffTime = overlapEnd - overlapStart;
                    const daysActive = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                    const qDays = Math.ceil((q.end - q.start) / (1000 * 60 * 60 * 24)) + 1;
                    const weighted = inv.amount * (daysActive / qDays);
                    bankGroups[inv.bankName][`q${idx + 1}WPrincipal`] += weighted;
                }
            });
        }

        (inv.transactions || []).forEach(t => {
            const d = new Date(t.date);
            const m = d.getMonth();
            const y = d.getFullYear();
            let fiscalYear = m < 3 ? y - 1 : y;
            if (fiscalYear !== selectedYear) return;

            if (!bankGroups[inv.bankName]) {
                bankGroups[inv.bankName] = {
                    principal: 0, q1: 0, q2: 0, q3: 0, q4: 0,
                    weightedNominalSum: 0,
                    q1WPrincipal: 0, q2WPrincipal: 0, q3WPrincipal: 0, q4WPrincipal: 0
                };
            }

            const interest = t.interestAmount || 0;
            if (m >= 3 && m <= 5) bankGroups[inv.bankName].q1 += interest;
            else if (m >= 6 && m <= 8) bankGroups[inv.bankName].q2 += interest;
            else if (m >= 9 && m <= 11) bankGroups[inv.bankName].q3 += interest;
            else if (m === 0 || m === 1 || m === 2) bankGroups[inv.bankName].q4 += interest;
        });
    });

    let html = '';
    let gPrincipal = 0, gQ1 = 0, gQ2 = 0, gQ3 = 0, gQ4 = 0, gWeightedNominalSum = 0;
    let gQ1WPrincipal = 0, gQ2WPrincipal = 0, gQ3WPrincipal = 0, gQ4WPrincipal = 0;

    Object.entries(bankGroups).sort().forEach(([name, data]) => {
        const principal = data.principal || 0;
        const nominalRate = principal ? (data.weightedNominalSum / principal) : 0;
        const annualInt = data.q1 + data.q2 + data.q3 + data.q4;

        // Annualized/Average Yield: using the sum of weighted principals as a base if any
        const avgWPrincipal = (data.q1WPrincipal + data.q2WPrincipal + data.q3WPrincipal + data.q4WPrincipal) / 4;
        const actYield = avgWPrincipal > 0 ? (annualInt / avgWPrincipal) * 100 : 0;
        const diff = actYield - nominalRate;

        const q1Pct = data.q1WPrincipal > 0 ? (data.q1 / data.q1WPrincipal) * 100 : 0;
        const q2Pct = data.q2WPrincipal > 0 ? (data.q2 / data.q2WPrincipal) * 100 : 0;
        const q3Pct = data.q3WPrincipal > 0 ? (data.q3 / data.q3WPrincipal) * 100 : 0;
        const q4Pct = data.q4WPrincipal > 0 ? (data.q4 / data.q4WPrincipal) * 100 : 0;

        gPrincipal += principal;
        gQ1 += data.q1; gQ2 += data.q2; gQ3 += data.q3; gQ4 += data.q4;
        gWeightedNominalSum += data.weightedNominalSum;
        gQ1WPrincipal += data.q1WPrincipal; gQ2WPrincipal += data.q2WPrincipal;
        gQ3WPrincipal += data.q3WPrincipal; gQ4WPrincipal += data.q4WPrincipal;

        const diffColor = diff >= 0 ? '#10b981' : '#ef4444';
        const diffSign = diff >= 0 ? '+' : '';

        html += `
            <tr>
                   <td>
                    <div style="font-weight: 600;">${name}</div>
                    <div style="font-size: 0.75rem; color: var(--text-muted); opacity: 0.8;">Bank Account / FD</div>
                </td>
                <td>₹${Math.round(principal).toLocaleString('en-IN')}</td>
                <td>${nominalRate.toFixed(2)}%</td>
                <td style="color: #10b981; font-weight: 500;">${actYield.toFixed(2)}%</td>
                <td style="color: ${diffColor}; font-weight: 500;">${diffSign}${diff.toFixed(2)}%</td>
                <td style="color:#6366f1;">${q1Pct > 0 ? q1Pct.toFixed(2) + '%' : '--'}</td>
                <td style="color:#6366f1;">${q2Pct > 0 ? q2Pct.toFixed(2) + '%' : '--'}</td>
                <td style="color:#6366f1;">${q3Pct > 0 ? q3Pct.toFixed(2) + '%' : '--'}</td>
                <td style="color:#6366f1;">${q4Pct > 0 ? q4Pct.toFixed(2) + '%' : '--'}</td>
            </tr>`;
    });

    if (Object.keys(bankGroups).length === 0) {
        container.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:3rem;opacity:0.6;">No interest data available for this year.</td></tr>';
    } else {
        container.innerHTML = html;
    }

    // Grand totals
    const gAnnualInt = gQ1 + gQ2 + gQ3 + gQ4;
    const gAvgNominalRate = gPrincipal ? (gWeightedNominalSum / gPrincipal) : 0;
    const gAvgWPrincipalTotal = (gQ1WPrincipal + gQ2WPrincipal + gQ3WPrincipal + gQ4WPrincipal) / 4;
    const gActYield = gAvgWPrincipalTotal > 0 ? (gAnnualInt / gAvgWPrincipalTotal) * 100 : 0;
    const gDiff = gActYield - gAvgNominalRate;

    document.getElementById('qtr-total-principal').textContent = `₹${Math.round(gPrincipal).toLocaleString('en-IN')}`;
    document.getElementById('qtr-total-annual-pct').textContent = `${gAvgNominalRate.toFixed(2)}%`;
    document.getElementById('qtr-total-actual-pct').textContent = `${gActYield.toFixed(2)}%`;
    document.getElementById('qtr-total-diff-pct').textContent = (gDiff >= 0 ? '+' : '') + gDiff.toFixed(2) + '%';
    document.getElementById('qtr-total-q1-pct').textContent = `${(gQ1WPrincipal ? (gQ1 / gQ1WPrincipal) * 100 : 0).toFixed(2)}%`;
    document.getElementById('qtr-total-q2-pct').textContent = `${(gQ2WPrincipal ? (gQ2 / gQ2WPrincipal) * 100 : 0).toFixed(2)}%`;
    document.getElementById('qtr-total-q3-pct').textContent = `${(gQ3WPrincipal ? (gQ3 / gQ3WPrincipal) * 100 : 0).toFixed(2)}%`;
    document.getElementById('qtr-total-q4-pct').textContent = `${(gQ4WPrincipal ? (gQ4 / gQ4WPrincipal) * 100 : 0).toFixed(2)}%`;
}

// Global Escape listener to return to Dashboard
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentView !== 'dashboard') {
        const dashboardBtn = document.querySelector('.nav-item[data-view="dashboard"]');
        if (dashboardBtn) dashboardBtn.click();
    }
});

window.exportQuarterlyYieldPDF = () => {
    const yearSelect = document.getElementById('qtr-year-select');
    const year = yearSelect ? yearSelect.value : new Date().getFullYear();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'pt');

    doc.setFontSize(18);
    doc.text(`Quarterly Interest Yield (${year}-${parseInt(year) + 1}) `, 40, 45);
    doc.setFontSize(10);
    doc.text(`Excludes TDS • Generated on: ${formatDate(new Date().toISOString().split('T')[0])}`, 40, 65);

    const rows = [];
    const tableRows = document.querySelectorAll('#quarterly-yield-body tr');
    tableRows.forEach(tr => {
        const cells = tr.querySelectorAll('td');
        if (cells.length > 0) {
            rows.push(Array.from(cells).map(c => c.textContent.trim()));
        }
    });

    // Add totals row
    rows.push([
        'TOTAL',
        document.getElementById('qtr-total-q1').textContent,
        document.getElementById('qtr-total-q2').textContent,
        document.getElementById('qtr-total-q3').textContent,
        document.getElementById('qtr-total-q4').textContent,
        document.getElementById('qtr-total-annual').textContent
    ]);

    doc.autoTable({
        head: [['Bank Name', 'Q1 (Apr-Jun)', 'Q2 (Jul-Sep)', 'Q3 (Oct-Dec)', 'Q4 (Jan-Mar)', 'Annual Total']],
        body: rows,
        startY: 85,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
        styles: { fontSize: 10 }
    });

    doc.save(`Quarterly_Yield_${year}.pdf`);
};

window.exportQuarterlyYieldExcel = () => {
    const yearSelect = document.getElementById('qtr-year-select');
    const year = yearSelect ? yearSelect.value : new Date().getFullYear();
    let csv = 'Bank Name\tQ1 (Apr-Jun)\tQ2 (Jul-Sep)\tQ3 (Oct-Dec)\tQ4 (Jan-Mar)\tAnnual Total\n';

    const tableRows = document.querySelectorAll('#quarterly-yield-body tr');
    tableRows.forEach(tr => {
        const cells = tr.querySelectorAll('td');
        csv += Array.from(cells).map(c => c.textContent.trim().replace('Rs. ', '').replace(/,/g, '')).join('\t') + '\n';
    });

    csv += `TOTAL\t${document.getElementById('qtr-total-q1').textContent.replace('Rs. ', '').replace(/,/g, '')}\t${document.getElementById('qtr-total-q2').textContent.replace('Rs. ', '').replace(/,/g, '')}\t${document.getElementById('qtr-total-q3').textContent.replace('Rs. ', '').replace(/,/g, '')}\t${document.getElementById('qtr-total-q4').textContent.replace('Rs. ', '').replace(/,/g, '')}\t${document.getElementById('qtr-total-annual').textContent.replace('Rs. ', '').replace(/,/g, '')}\n`;

    const blob = new Blob([csv], { type: 'application/vnd.ms-excel' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Quarterly_Yield_${year}.xls`;
    a.click();
};


function renderActualInterestSummary() {
    const fromDateVal = document.getElementById('act-from-date').value;
    const toDateVal = document.getElementById('act-to-date').value;
    const bankFilter = document.getElementById('act-bank-filter').value;

    if (!fromDateVal || !toDateVal) {
        initReportDates(); // Ensure dates are set
    }

    const fromDate = document.getElementById('act-from-date').value;
    const toDate = document.getElementById('act-to-date').value;

    const body = document.getElementById('actual-interest-body');
    const footer = document.getElementById('actual-interest-footer');
    const summaryCards = document.getElementById('act-summary-cards');
    if (!body || !footer || !summaryCards) return;

    let totalPrincipal = 0, totalInt = 0, totalTds = 0, totalNet = 0;
    let bankWise = {};

    investments.forEach(inv => {
        if (bankFilter !== 'all' && inv.bankName !== bankFilter) return;

        let fdInt = 0, fdTds = 0;
        (inv.transactions || []).forEach(tx => {
            const txDate = tx.date.substring(0, 10);
            if (txDate >= fromDate && txDate <= toDate) {
                fdInt += (tx.interestAmount || 0);
                fdTds += (tx.tdsAmount || 0);
            }
        });

        if (fdInt === 0 && fdTds === 0) return;

        if (!bankWise[inv.bankName]) {
            bankWise[inv.bankName] = { principal: 0, int: 0, tds: 0, fds: [] };
        }

        const net = fdInt - fdTds;
        bankWise[inv.bankName].principal += inv.amount;
        bankWise[inv.bankName].int += fdInt;
        bankWise[inv.bankName].tds += fdTds;
        bankWise[inv.bankName].fds.push({ ...inv, fdInt, fdTds, net });

        totalPrincipal += inv.amount;
        totalInt += fdInt;
        totalTds += fdTds;
        totalNet += net;
    });

    const sortedBanks = Object.keys(bankWise).sort();
    let html = '';

    if (sortedBanks.length === 0) {
        html = '<tr><td colspan="6" style="text-align: center; padding: 2rem;">No actual interest entries found for this period.</td></tr>';
        footer.style.display = 'none';
    } else {
        sortedBanks.forEach(bankName => {
            const data = bankWise[bankName];
            const safeBankName = bankName.replace(/[^a-z0-9]/gi, '_');

            html += `
                <tr class="row-group-header" onclick="toggleBankDetails('act_${safeBankName}')" id="header-act_${safeBankName}">
                    <td><span class="expand-icon">▶</span><strong>${bankName}</strong><br><small>${data.fds.length} FDs</small></td>
                    <td>Rs. ${Math.round(data.principal).toLocaleString('en-IN')}</td>
                    <td style="color: #10b981;">Rs. ${Math.round(data.int).toLocaleString('en-IN')}</td>
                    <td style="color: #ef4444;">Rs. ${Math.round(data.tds).toLocaleString('en-IN')}</td>
                    <td style="font-weight: 600;">Rs. ${Math.round(data.int - data.tds).toLocaleString('en-IN')}</td>
                    <td>-</td>
                </tr>
            `;

            data.fds.forEach(fd => {
                html += `
                    <tr class="detail-row detail-act_${safeBankName}" style="display: none;">
                        <td><small style="margin-left: 20px;">${fd.bankGl || fd.accNo.slice(-4)} (${formatDate(fd.date)})</small></td>
                        <td>Rs. ${Math.round(fd.amount).toLocaleString('en-IN')}</td>
                        <td>Rs. ${Math.round(fd.fdInt).toLocaleString('en-IN')}</td>
                        <td>Rs. ${Math.round(fd.fdTds).toLocaleString('en-IN')}</td>
                        <td>Rs. ${Math.round(fd.net).toLocaleString('en-IN')}</td>
                        <td>Rs. ${Math.round(fd.amount + fd.net).toLocaleString('en-IN')}</td>
                    </tr>
                `;
            });
        });

        footer.style.display = 'table-footer-group';
        document.getElementById('act-total-principal').textContent = `Rs. ${Math.round(totalPrincipal).toLocaleString('en-IN')}`;
        document.getElementById('act-total-interest').textContent = `Rs. ${Math.round(totalInt).toLocaleString('en-IN')}`;
        document.getElementById('act-total-tds').textContent = `Rs. ${Math.round(totalTds).toLocaleString('en-IN')}`;
        document.getElementById('act-total-net').textContent = `Rs. ${Math.round(totalNet).toLocaleString('en-IN')}`;
        document.getElementById('act-total-balance').textContent = `Rs. ${Math.round(totalPrincipal + totalNet).toLocaleString('en-IN')}`;
    }

    body.innerHTML = html;

    summaryCards.innerHTML = `
        <div class="dash-card">
            <div class="dash-card-info">
                <span class="dash-label">Actual Total Interest</span>
                <h2 style="color: #10b981;">Rs. ${Math.round(totalInt).toLocaleString('en-IN')}</h2>
            </div>
        </div>
        <div class="dash-card">
            <div class="dash-card-info">
                <span class="dash-label">Actual Total TDS</span>
                <h2 style="color: #ef4444;">Rs. ${Math.round(totalTds).toLocaleString('en-IN')}</h2>
            </div>
        </div>
        <div class="dash-card">
            <div class="dash-card-info">
                <span class="dash-label">Net Actual Growth</span>
                <h2 style="color: var(--primary);">Rs. ${Math.round(totalNet).toLocaleString('en-IN')}</h2>
            </div>
        </div>
    `;
}

window.exportActualInterestPDF = () => {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'pt');

    const fromDate = document.getElementById('act-from-date').value;
    const toDate = document.getElementById('act-to-date').value;

    doc.setFontSize(18);
    doc.text("Actual Interest Summary Report", 40, 40);
    doc.setFontSize(10);
    doc.text(`Period: ${formatDate(fromDate)} to ${formatDate(toDate)}`, 40, 60);

    const tableData = [];
    let totalP = 0, totalI = 0, totalT = 0, totalN = 0;

    investments.forEach(inv => {
        let fdInt = 0, fdTds = 0;
        (inv.transactions || []).forEach(tx => {
            const txDate = tx.date.substring(0, 10);
            if (txDate >= fromDate && txDate <= toDate) {
                fdInt += (tx.interestAmount || 0);
                fdTds += (tx.tdsAmount || 0);
            }
        });

        if (fdInt > 0 || fdTds > 0) {
            const net = fdInt - fdTds;
            totalP += inv.amount; totalI += fdInt; totalT += fdTds; totalN += net;
            tableData.push([
                `${inv.bankName} (${inv.bankGl || inv.accNo.slice(-4)})`,
                Math.round(inv.amount).toLocaleString('en-IN'),
                Math.round(fdInt).toLocaleString('en-IN'),
                Math.round(fdTds).toLocaleString('en-IN'),
                Math.round(net).toLocaleString('en-IN'),
                Math.round(inv.amount + net).toLocaleString('en-IN')
            ]);
        }
    });

    tableData.push([
        'GRAND TOTAL',
        Math.round(totalP).toLocaleString('en-IN'),
        Math.round(totalI).toLocaleString('en-IN'),
        Math.round(totalT).toLocaleString('en-IN'),
        Math.round(totalN).toLocaleString('en-IN'),
        Math.round(totalP + totalN).toLocaleString('en-IN')
    ]);

    doc.autoTable({
        head: [['Bank / FD', 'Principal', 'Interest', 'TDS', 'Net Interest', 'Growth']],
        body: tableData,
        startY: 80,
        theme: 'grid',
        headStyles: { fillColor: [16, 185, 129] },
        didParseCell: (data) => {
            if (data.section === 'body' && data.row.index === tableData.length - 1) {
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.fillColor = [230, 250, 240];
            }
        }
    });

    doc.save(`Actual_Interest_Summary_${fromDate}_to_${toDate}.pdf`);
};

function populateMonthlyYearSelect() {
    const select = document.getElementById('monthly-year-select');
    if (!select || select.options.length > 0) return;

    const currentYear = new Date().getFullYear();
    const years = [];
    for (let i = -2; i <= 3; i++) {
        years.push(currentYear + i);
    }

    years.forEach(yr => {
        const opt = document.createElement('option');
        opt.value = yr;
        opt.textContent = `FY ${yr}-${(yr + 1).toString().slice(-2)}`;
        if (yr === currentYear || (new Date().getMonth() < 3 && yr === currentYear - 1)) {
            opt.selected = true;
        }
        select.appendChild(opt);
    });
}

function renderMonthlyMaturity() {
    const grid = document.getElementById('monthly-maturity-grid');
    const yearSelect = document.getElementById('monthly-year-select');
    if (!grid || !yearSelect) return;

    const selectedYear = parseInt(yearSelect.value);
    const months = [
        { name: 'April', m: 3, yrOffset: 0 },
        { name: 'May', m: 4, yrOffset: 0 },
        { name: 'June', m: 5, yrOffset: 0 },
        { name: 'July', m: 6, yrOffset: 0 },
        { name: 'August', m: 7, yrOffset: 0 },
        { name: 'September', m: 8, yrOffset: 0 },
        { name: 'October', m: 9, yrOffset: 0 },
        { name: 'November', m: 10, yrOffset: 0 },
        { name: 'December', m: 11, yrOffset: 0 },
        { name: 'January', m: 0, yrOffset: 1 },
        { name: 'February', m: 1, yrOffset: 1 },
        { name: 'March', m: 2, yrOffset: 1 }
    ];

    grid.innerHTML = months.map(mInfo => {
        const targetMonth = mInfo.m;
        const targetYear = selectedYear + mInfo.yrOffset;

        const maturingFds = investments.filter(inv => {
            if (!inv.maturityDate) return false;
            const d = new Date(inv.maturityDate);
            return d.getMonth() === targetMonth && d.getFullYear() === targetYear;
        });

        const totalMaturity = maturingFds.reduce((sum, inv) => sum + (inv.maturityAmount || 0), 0);
        const hasValue = totalMaturity > 0;

        return `
            <div class="maturity-card ${hasValue ? 'has-value' : ''}" onclick="showMonthlyMaturityDetails(${targetMonth}, ${targetYear}, this)">
                ${hasValue ? `<span class="count-badge">${maturingFds.length} FDs</span>` : ''}
                <div class="month-name">${mInfo.name} ${targetYear}</div>
                <div class="maturity-total">₹${Math.round(totalMaturity).toLocaleString('en-IN')}</div>
            </div>
        `;
    }).join('');
}

function showMonthlyMaturityDetails(month, year, element) {
    const section = document.getElementById('monthly-detail-section');
    const body = document.getElementById('monthly-detail-body');
    const title = document.getElementById('monthly-detail-title');
    const totalP = document.getElementById('monthly-detail-total-principal');
    const totalM = document.getElementById('monthly-detail-total-maturity');

    // UI Feedback: Highlight active card
    document.querySelectorAll('.maturity-card').forEach(c => c.classList.remove('active-selection'));
    if (element) element.classList.add('active-selection');

    const maturingFds = investments.filter(inv => {
        if (!inv.maturityDate) return false;
        const d = new Date(inv.maturityDate);
        return d.getMonth() === month && d.getFullYear() === year;
    }).sort((a, b) => new Date(a.maturityDate) - new Date(b.maturityDate));

    if (maturingFds.length === 0) {
        section.style.display = 'none';
        return;
    }

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    title.textContent = `Maturity Details: ${monthNames[month]} ${year}`;

    let sumP = 0, sumM = 0;
    body.innerHTML = maturingFds.map(inv => {
        sumP += inv.amount;
        sumM += (inv.maturityAmount || 0);
        return `
            <tr>
                <td>${formatDate(inv.maturityDate)}</td>
                <td><strong>${inv.bankName}</strong><br><small>${inv.bankGl || '-'}</small></td>
                <td>${inv.accNo}</td>
                <td>Rs. ${Math.round(inv.amount).toLocaleString('en-IN')}</td>
                <td>${inv.interest}%</td>
                <td style="font-weight:700; color:var(--primary);">Rs. ${Math.round(inv.maturityAmount || 0).toLocaleString('en-IN')}</td>
            </tr>
        `;
    }).join('');

    totalP.textContent = `Rs. ${Math.round(sumP).toLocaleString('en-IN')}`;
    totalM.textContent = `Rs. ${Math.round(sumM).toLocaleString('en-IN')}`;

    section.style.display = 'block';
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** --- UPCOMING MATURITY TAB --- **/

function setMaturityFilter(days) {
    currentMaturityFilter = days;

    // Update UI active state
    const buttons = document.querySelectorAll('#maturity-filters .pill');
    buttons.forEach(btn => {
        const btnDays = parseInt(btn.getAttribute('onclick').match(/\d+/)[0]);
        if (btnDays === days) btn.classList.add('active');
        else btn.classList.remove('active');
    });

    renderUpcomingMaturity();
}

function renderUpcomingMaturity() {
    const container = document.getElementById('upcoming-maturity-body');
    if (!container) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const horizon = new Date(today);
    horizon.setDate(today.getDate() + currentMaturityFilter);

    const upcoming = investments.filter(inv => {
        if (!inv.maturityDate || inv.closed) return false;
        const mDate = new Date(inv.maturityDate);
        return mDate >= today && mDate <= horizon;
    }).sort((a, b) => new Date(a.maturityDate) - new Date(b.maturityDate));

    if (upcoming.length === 0) {
        container.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 3rem; opacity: 0.6;">No maturities found within the next ${currentMaturityFilter} days.</td></tr>`;
        return;
    }

    container.innerHTML = upcoming.map(inv => {
        const mDate = new Date(inv.maturityDate);
        const diff = Math.ceil((mDate - today) / (1000 * 60 * 60 * 24));
        const maturityAmt = (inv.transactions || []).reduce((sum, t) => sum + (t.interestAmount || 0) - (t.tdsAmount || 0), inv.amount);

        return `
            <tr>
                <td><strong>${inv.bankName}</strong></td>
                <td>${inv.accNo || 'N/A'}</td>
                <td>₹${Math.round(inv.amount).toLocaleString('en-IN')}</td>
                <td>${formatDate(inv.maturityDate)}</td>
                <td>
                    <span class="badge ${diff <= 7 ? 'badge-danger' : 'badge-warning'}" style="padding: 0.25rem 0.6rem; border-radius: 4px; font-size: 0.75rem; color: white; background: ${diff <= 7 ? '#ef4444' : '#f59e0b'};">
                        ${diff} days left
                    </span>
                </td>
                <td>${inv.interest}%</td>
                <td>₹${Math.round(maturityAmt).toLocaleString('en-IN')}</td>
            </tr>
        `;
    }).join('');
}

function exportUpcomingPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const horizon = new Date(today);
    horizon.setDate(today.getDate() + currentMaturityFilter);

    const upcoming = investments.filter(inv => {
        if (!inv.maturityDate || inv.closed) return false;
        const mDate = new Date(inv.maturityDate);
        return mDate >= today && mDate <= horizon;
    }).sort((a, b) => new Date(a.maturityDate) - new Date(b.maturityDate));

    doc.setFontSize(18);
    doc.text(`Upcoming Maturities (${currentMaturityFilter} Days)`, 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 28);

    const body = upcoming.map((inv, idx) => {
        const mDate = new Date(inv.maturityDate);
        const diff = Math.ceil((mDate - today) / (1000 * 60 * 60 * 24));
        const maturityAmt = (inv.transactions || []).reduce((sum, t) => sum + (t.interestAmount || 0) - (t.tdsAmount || 0), inv.amount);
        return [
            idx + 1,
            inv.bankName,
            inv.accNo || 'N/A',
            Math.round(inv.amount).toLocaleString('en-IN'),
            formatDate(inv.maturityDate),
            `${diff} Days`,
            Math.round(maturityAmt).toLocaleString('en-IN')
        ];
    });

    doc.autoTable({
        head: [['S.No', 'Bank', 'Acc No', 'Principal', 'Maturity Date', 'Days Left', 'Maturity Amt']],
        body: body,
        startY: 35,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
        columnStyles: {
            3: { halign: 'right' },
            6: { halign: 'right' }
        }
    });

    doc.save(`Upcoming_Maturities_${currentMaturityFilter}Days.pdf`);
}

function exportUpcomingExcel() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const horizon = new Date(today);
    horizon.setDate(today.getDate() + currentMaturityFilter);

    const upcoming = investments.filter(inv => {
        if (!inv.maturityDate || inv.closed) return false;
        const mDate = new Date(inv.maturityDate);
        return mDate >= today && mDate <= horizon;
    });

    const data = upcoming.map(inv => {
        const mDate = new Date(inv.maturityDate);
        const diff = Math.ceil((mDate - today) / (1000 * 60 * 60 * 24));
        const maturityAmt = (inv.transactions || []).reduce((sum, t) => sum + (t.interestAmount || 0) - (t.tdsAmount || 0), inv.amount);
        return {
            'Bank Name': inv.bankName,
            'Account No': inv.accNo,
            'Principal': inv.amount,
            'Maturity Date': inv.maturityDate,
            'Days Remaining': diff,
            'Interest Rate': inv.interest,
            'Estimated Maturity Amount': maturityAmt
        };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Upcoming");
    XLSX.writeFile(workbook, `Upcoming_Maturities_${currentMaturityFilter}Days.xlsx`);
}
