// State and Data
const ITEMS = [
    { id: 13, title: '□ガソリン代', short: 'ガソリン代', type: 'variable', isWithdrawal: false },
    { id: 14, title: '□灯油代', short: '灯油代', type: 'variable', isWithdrawal: false },
    { id: 17, title: '□ネット通販 カード買い物', short: 'ネット通販', type: 'variable', isWithdrawal: false },
    { id: 19, title: '□その他経費', short: 'その他経費', type: 'variable', isWithdrawal: false },
    { id: 23, title: '□高速代', short: '高速代', type: 'variable', isWithdrawal: false },
    { id: 32, title: '□その他', short: 'その他', type: 'variable', isWithdrawal: false },
    { id: 34, title: '△補填 (マイナス計算)', short: '補填', type: 'hoten', isWithdrawal: false }
];

const INCOME_ITEMS = [
    { id: 'inc1', title: '収入' }
];

let globalData = {
    customFixedItems: [],
    monthly: {},
    history: []
};

let currentViewMonth = new Date();

// Initialize
function init() {
    loadData();
    setupTabs();
    setupMonthNavigation();
    setupFixedEvents();
    setupHistoryEvents();
    renderFixedSettings();
    updateMonthlyView();
    renderHistory();
}

function loadData() {
    const data = localStorage.getItem('kakkei_data');
    if (data) {
        globalData = JSON.parse(data);
        if (!globalData.monthly) globalData.monthly = {};
        if (!globalData.history) globalData.history = [];
        if (!globalData.customFixedItems) globalData.customFixedItems = [{ id: Date.now(), title: '基本となる年間固定費', amount: 0 }];
    } else {
        globalData.customFixedItems = [{ id: Date.now(), title: '基本となる年間固定費', amount: 0 }];
    }
}

function saveData() {
    localStorage.setItem('kakkei_data', JSON.stringify(globalData));
}

const fmt = (num) => new Intl.NumberFormat('ja-JP').format(Math.round(num || 0));

function setupTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

            e.target.classList.add('active');
            const targetId = e.target.getAttribute('data-target');
            document.getElementById(targetId).classList.add('active');

            if (targetId === 'tab-results') {
                calculateAndRenderResults();
            } else if (targetId === 'tab-monthly') {
                updateMonthlyView();
            }
        });
    });
}

function setupFixedEvents() {
    document.getElementById('add-fixed-item').addEventListener('click', () => {
        globalData.customFixedItems.push({ id: Date.now(), title: '', amount: 0 });
        renderFixedSettings();
    });

    document.getElementById('save-settings').addEventListener('click', () => {
        const container = document.getElementById('settings-form');
        const titles = container.querySelectorAll('.cf-title');
        const amounts = container.querySelectorAll('.cf-amount');
        
        globalData.customFixedItems = [];
        titles.forEach((tInput, idx) => {
            const title = tInput.value;
            const amount = parseInt(amounts[idx].value) || 0;
            globalData.customFixedItems.push({ id: Date.now() + idx, title, amount });
        });
        
        saveData();
        renderFixedSettings();
        alert('保存しました。月額が再計算されました。');
    });
}

function renderFixedSettings() {
    const container = document.getElementById('settings-form');
    container.innerHTML = '';

    if (globalData.customFixedItems.length === 0) {
        globalData.customFixedItems.push({ id: Date.now(), title: '', amount: 0 });
    }

    globalData.customFixedItems.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'input-group custom-fixed-row';
        div.style.flexWrap = 'wrap';
        div.style.alignItems = 'center';
        const monthlyVal = Math.round((item.amount || 0) / 12);

        div.innerHTML = `
            <div style="flex: 1; min-width: 150px; margin-bottom: 5px; margin-right: 10px;">
                <input type="text" class="cf-title" data-index="${index}" value="${item.title}" placeholder="項目名" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 8px; font-size: 1rem;">
            </div>
            <div class="input-wrapper" style="margin-right: 10px;">
                <span>¥</span>
                <input type="number" class="cf-amount" data-index="${index}" value="${item.amount || ''}" placeholder="年間金額">
            </div>
            <button type="button" class="del-cf-btn" data-index="${index}" style="background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #ff4d4f; padding: 5px;">🗑️</button>
            <div style="width: 100%; font-size: 0.8rem; color: var(--primary-color); text-align: right; margin-top: 5px;">月額: ¥${fmt(monthlyVal)}</div>
        `;
        container.appendChild(div);
    });

    container.querySelectorAll('.del-cf-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.getAttribute('data-index'));
            globalData.customFixedItems.splice(idx, 1);
            if (globalData.customFixedItems.length === 0) {
                globalData.customFixedItems.push({ id: Date.now(), title: '', amount: 0 });
            }
            renderFixedSettings();
        });
    });
}

function getMonthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function setupMonthNavigation() {
    document.getElementById('prev-month').addEventListener('click', () => {
        currentViewMonth.setMonth(currentViewMonth.getMonth() - 1);
        updateMonthlyView();
    });
    document.getElementById('next-month').addEventListener('click', () => {
        currentViewMonth.setMonth(currentViewMonth.getMonth() + 1);
        updateMonthlyView();
    });
}

function ensureMonthlyData(key) {
    if (!globalData.monthly[key]) {
        globalData.monthly[key] = {
            incomes: {},
            variables: {},
            memo: ''
        };
    }
}

function updateMonthlyView() {
    const m = currentViewMonth.getMonth() + 1;
    document.getElementById('current-month-display').innerHTML = `${m}月分`;

    const key = getMonthKey(currentViewMonth);
    ensureMonthlyData(key);
    const mData = globalData.monthly[key];

    // Memo
    const memoEl = document.getElementById('monthly-memo');
    if (memoEl) memoEl.value = mData.memo || '';

    // Incomes
    const incCont = document.getElementById('income-inputs');
    incCont.innerHTML = '';
    INCOME_ITEMS.forEach(inc => {
        const div = document.createElement('div');
        div.className = 'input-group';
        div.innerHTML = `
            <label>${inc.title}</label>
            <div class="input-wrapper">
                <span>¥</span>
                <input type="number" class="inc-input" data-id="${inc.id}" value="${mData.incomes[inc.id] || ''}">
            </div>
        `;
        incCont.appendChild(div);
    });

    // Variables & Hoten
    const varCont = document.getElementById('variable-inputs');
    varCont.innerHTML = '';

    ITEMS.filter(item => item.type === 'variable' || item.type === 'hoten').forEach(item => {
        const div = document.createElement('div');
        div.className = 'input-group';
        div.innerHTML = `
            <label>${item.title}</label>
            <div class="input-wrapper">
                <span>¥</span>
                <input type="number" class="var-input" data-id="${item.id}" value="${mData.variables[item.id] || ''}">
            </div>
        `;
        varCont.appendChild(div);
    });

    document.querySelectorAll('.inc-input, .var-input, #monthly-memo').forEach(el => {
        el.addEventListener('input', () => {
            saveMonthlyData();
            updateLiveIncomeSum();
        });
    });

    updateLiveIncomeSum();
}

function saveMonthlyData() {
    const key = getMonthKey(currentViewMonth);
    ensureMonthlyData(key);
    const mData = globalData.monthly[key];

    document.querySelectorAll('.inc-input').forEach(el => {
        mData.incomes[el.getAttribute('data-id')] = parseInt(el.value) || 0;
    });
    document.querySelectorAll('.var-input').forEach(el => {
        mData.variables[el.getAttribute('data-id')] = parseInt(el.value) || 0;
    });
    const memoEl = document.getElementById('monthly-memo');
    if (memoEl) mData.memo = memoEl.value;

    saveData();
}

function updateLiveIncomeSum() {
    const key = getMonthKey(currentViewMonth);
    const mData = globalData.monthly[key];
    let sum = 0;
    if (mData && mData.incomes) {
        sum = Object.values(mData.incomes).reduce((acc, val) => acc + (val || 0), 0);
    }
    document.getElementById('total-income-display').innerText = `¥${fmt(sum)}`;
}

function calculateAndRenderResults() {
    const key = getMonthKey(currentViewMonth);
    ensureMonthlyData(key);
    const mData = globalData.monthly[key];

    document.getElementById('result-month-title').innerText = `${currentViewMonth.getMonth() + 1}月分`;

    // 収入
    let totalIncome = Object.values(mData.incomes).reduce((a, b) => a + (b || 0), 0);

    // 経費 (固定費)
    let totalFixed = 0;
    if (globalData.customFixedItems) {
        globalData.customFixedItems.forEach(item => {
            totalFixed += Math.round((item.amount || 0) / 12);
        });
    }

    // 変動費
    let totalVariable = 0;
    ITEMS.forEach(item => {
        if (item.type === 'variable') {
            totalVariable += mData.variables[item.id] || 0;
        } else if (item.type === 'hoten') {
            totalVariable -= (mData.variables[item.id] || 0); 
        }
    });

    let totalExpenses = totalFixed + totalVariable;

    // 使える金額 (残った金額)
    let usableAmount = totalIncome - totalExpenses;

    // 保存用データに格納
    mData.totalIncome = totalIncome;
    mData.totalExpenses = totalExpenses;
    mData.usableAmount = usableAmount;

    // DOM Update
    document.getElementById('res-usable-amount').innerText = `¥${fmt(usableAmount)}`;
}

function setupHistoryEvents() {
    document.getElementById('save-month-result').addEventListener('click', saveCurrentMonthToHistory);
    document.getElementById('download-csv').addEventListener('click', downloadHistoryCSV);
}

function saveCurrentMonthToHistory() {
    calculateAndRenderResults(); // 確実にもう一度計算
    const key = getMonthKey(currentViewMonth);
    const mData = globalData.monthly[key];

    // yyyy-mm を ◯年◯月分 に変換
    const [y, mStr] = key.split('-');
    const displayMonth = `${y}年${parseInt(mStr)}月分`;

    // 既存の同じ月の履歴があれば上書き、なければ追加
    const existingIndex = globalData.history.findIndex(h => h.key === key);

    const historyItem = {
        key: key,
        displayMonth: displayMonth,
        totalIncome: mData.totalIncome || 0,
        usableAmount: mData.usableAmount || 0
    };

    if (existingIndex >= 0) {
        globalData.history[existingIndex] = historyItem;
    } else {
        globalData.history.push(historyItem);
    }

    // 年月順に降順ソート
    globalData.history.sort((a, b) => b.key.localeCompare(a.key));

    saveData();
    renderHistory();
    alert(`${displayMonth}の結果を履歴に保存しました。`);
}

function renderHistory() {
    const tbody = document.getElementById('history-tbody');
    tbody.innerHTML = '';

    globalData.history.forEach((h, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${h.displayMonth}</td>
            <td>¥${fmt(h.totalIncome)}</td>
            <td>¥${fmt(h.usableAmount)}</td>
            <td><button class="del-history-btn" data-index="${index}">削除</button></td>
        `;
        tbody.appendChild(tr);
    });

    document.querySelectorAll('.del-history-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = e.target.getAttribute('data-index');
            if (confirm('この履歴を削除しますか？')) {
                globalData.history.splice(index, 1);
                saveData();
                renderHistory();
            }
        });
    });
}

function downloadHistoryCSV() {
    if (globalData.history.length === 0) {
        alert('保存された履歴がありません。');
        return;
    }

    // BOM for Excel
    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += "月分,収入,残った金額\n";

    globalData.history.forEach(h => {
        const row = [
            h.displayMonth,
            h.totalIncome,
            h.usableAmount
        ];
        csvContent += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "家計管理_履歴.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// SW Registration
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(reg => console.log('SW Registered', reg))
            .catch(err => console.log('SW Reg FAIL', err));
    });
}

init();
