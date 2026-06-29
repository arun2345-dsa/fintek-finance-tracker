

const STORAGE_KEY = "fintrack_pro_transactions_v1";
const SETTINGS_KEY = "fintrack_pro_settings_v1";

let state = {
    transactions: [],
    settings: {
        currency: "₹",
        darkMode: false,
        budget: 0
    },
    filter: "all",
    search: ""
};

let charts = {
    bar: null,
    pie: null,
    line: null
};


document.addEventListener("DOMContentLoaded", () => {
    loadState();
    applySettings();
    bindUI();
    renderAll();
});


function loadState() {
    const t = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));

    state.transactions = Array.isArray(t) ? t : [];

    if (s) state.settings = { ...state.settings, ...s };
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
}


function bindUI() {

    // modal open
    document.getElementById("addTransactionBtn").onclick = () => {
        openModal();
    };

    // modal close
    document.getElementById("closeModal").onclick = closeModal;

    window.onclick = (e) => {
        if (e.target.id === "transactionModal") closeModal();
    };

    // form submit
    document.getElementById("transactionForm").onsubmit = handleTransaction;

    // filters
    document.querySelectorAll(".filter-btn").forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            state.filter = btn.dataset.filter;
            renderTable();
        };
    });

    // search
    const search = document.createElement("input");
    search.placeholder = "Search transactions...";
    search.className = "search-box";
    search.oninput = (e) => {
        state.search = e.target.value.toLowerCase();
        renderTable();
    };
    document.querySelector(".filters").appendChild(search);

    // export
    const exportBtn = document.createElement("button");
    exportBtn.innerText = "Export CSV";
    exportBtn.onclick = exportCSV;
    document.querySelector(".filters").appendChild(exportBtn);

    // settings
    document.getElementById("saveSettingsBtn").onclick = saveSettings;
    document.getElementById("resetDataBtn").onclick = resetAll;
    document.getElementById("darkModeToggle").onchange = toggleDarkMode;

    // navigation
    document.getElementById("dashboardLink").onclick = () => showPage("dashboardPage");
    document.getElementById("settingsLink").onclick = () => showPage("settingsPage");
}

function handleTransaction(e) {
    e.preventDefault();

    const form = e.target;
    const editId = form.dataset.edit || null;

    const data = {
        type: type().value,
        description: desc().value,
        amount: Number(amount().value),
        date: date().value,
        category: cat().value
    };

    if (!data.description || !data.amount || !data.date || !data.category) {
        toast("Fill all fields");
        return;
    }

    if (editId) {
        const index = state.transactions.findIndex(t => t.id == editId);
        state.transactions[index] = { ...state.transactions[index], ...data };
        toast("Transaction updated");
    } else {
        state.transactions.push({
            id: Date.now(),
            ...data
        });
        toast("Transaction added");
    }

    saveState();
    closeModal();
    renderAll();
}

// delete
function deleteTransaction(id) {
    state.transactions = state.transactions.filter(t => t.id !== id);
    saveState();
    renderAll();
}

// edit
function editTransaction(id) {
    const t = state.transactions.find(x => x.id === id);

    openModal();
    type().value = t.type;
    desc().value = t.description;
    amount().value = t.amount;
    date().value = t.date;
    cat().value = t.category;

    document.getElementById("transactionForm").dataset.edit = id;
}

function renderTable() {

    const tbody = document.getElementById("transactionTableBody");
    tbody.innerHTML = "";

    let data = [...state.transactions];

  
    if (state.filter !== "all") {
        data = data.filter(t => t.type === state.filter);
    }

   
    if (state.search) {
        data = data.filter(t =>
            t.description.toLowerCase().includes(state.search)
        );
    }

    data.sort((a, b) => b.id - a.id);

    if (data.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6">No transactions found</td>
            </tr>
        `;
        return;
    }

    data.forEach(t => {
        const tr = document.createElement("tr");

        tr.innerHTML = `
            <td>${t.date}</td>
            <td>${t.description}</td>
            <td>${t.category}</td>
            <td>${t.type}</td>
            <td style="color:${t.type === "income" ? "#22c55e" : "#ef4444"}">
                ${state.settings.currency}${t.amount}
            </td>
            <td>
                <button onclick="editTransaction(${t.id})">Edit</button>
                <button onclick="deleteTransaction(${t.id})">Delete</button>
            </td>
        `;

        tbody.appendChild(tr);
    });
}

function renderCharts() {

    const income = sum("income");
    const expense = sum("expense");

    const categories = groupByCategory();

    // BAR
    if (charts.bar) charts.bar.destroy();
    charts.bar = new Chart(document.getElementById("cashFlowChart"), {
        type: "bar",
        data: {
            labels: ["Income", "Expense"],
            datasets: [{
                data: [income, expense],
                backgroundColor: ["#22c55e", "#ef4444"]
            }]
        }
    });

    // PIE
    if (charts.pie) charts.pie.destroy();
    charts.pie = new Chart(document.createElement("canvas"), {
        type: "pie",
        data: {
            labels: Object.keys(categories),
            datasets: [{
                data: Object.values(categories),
                backgroundColor: [
                    "#4f46e5", "#22c55e", "#ef4444",
                    "#f59e0b", "#06b6d4", "#a855f7"
                ]
            }]
        }
    });
}


function sum(type) {
    return state.transactions
        .filter(t => t.type === type)
        .reduce((a, b) => a + b.amount, 0);
}

function groupByCategory() {
    const map = {};

    state.transactions.forEach(t => {
        map[t.category] = (map[t.category] || 0) + t.amount;
    });

    return map;
}


function updateCards() {

    const income = sum("income");
    const expense = sum("expense");

    document.getElementById("incomeAmount").innerText =
        state.settings.currency + income;

    document.getElementById("expenseAmount").innerText =
        state.settings.currency + expense;

    document.getElementById("balanceAmount").innerText =
        state.settings.currency + (income - expense);

    document.getElementById("transactionCount").innerText =
        state.transactions.length;
}


function renderAll() {
    updateCards();
    renderTable();
    renderCharts();
}


function saveSettings() {
    state.settings.currency = document.getElementById("currencySelect").value;
    state.settings.budget = Number(prompt("Set budget:") || 0);

    saveState();
    renderAll();
    toast("Settings saved");
}

function applySettings() {
    document.body.classList.toggle("dark", state.settings.darkMode);
}


function toggleDarkMode(e) {
    state.settings.darkMode = e.target.checked;
    document.body.classList.toggle("dark", state.settings.darkMode);
    saveState();
}

function exportCSV() {
    let csv = "Date,Description,Category,Type,Amount\n";

    state.transactions.forEach(t => {
        csv += `${t.date},${t.description},${t.category},${t.type},${t.amount}\n`;
    });

    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fintrack_pro.csv";
    a.click();
}


function openModal() {
    document.getElementById("transactionModal").style.display = "flex";
}

function closeModal() {
    document.getElementById("transactionModal").style.display = "none";
    document.getElementById("transactionForm").reset();
    delete document.getElementById("transactionForm").dataset.edit;
}

function showPage(id) {
    document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
    document.getElementById(id).classList.add("active");
}

function resetAll() {
    if (confirm("Reset all data?")) {
        localStorage.clear();
        location.reload();
    }
}


function toast(msg) {
    const div = document.createElement("div");
    div.innerText = msg;
    div.style.cssText = `
        position:fixed;
        bottom:20px;
        right:20px;
        background:#111;
        color:#fff;
        padding:10px 15px;
        border-radius:8px;
        z-index:9999;
    `;
    document.body.appendChild(div);
    setTimeout(() => div.remove(), 2000);
}

// inputs
const type = () => document.getElementById("type");
const desc = () => document.getElementById("description");
const amount = () => document.getElementById("amount");
const date = () => document.getElementById("date");
const cat = () => document.getElementById("category");