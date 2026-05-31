/**
 * AuraExpense - Application Engine (app.js)
 * High-fidelity, modular, responsive personal finance controller.
 */

// Initialize default state
const DEFAULT_CATEGORIES = [
    { name: 'Food', color: '#f43f5e', icon: 'utensils' },
    { name: 'Transport', color: '#06b6d4', icon: 'car' },
    { name: 'Shopping', color: '#ec4899', icon: 'shopping-bag' },
    { name: 'Entertainment', color: '#8b5cf6', icon: 'clapperboard' },
    { name: 'Utilities', color: '#10b981', icon: 'zap' },
    { name: 'Health', color: '#f59e0b', icon: 'activity' },
    { name: 'Others', color: '#6b7280', icon: 'help-circle' }
];

let state = {
    users: [],          // Stored users: [{ email, password }]
    currentUser: null,  // Logged-in user email: "user@example.com"
    expenses: [],
    categories: [...DEFAULT_CATEGORIES],
    budgets: {}, // Format: { "YYYY-MM": limit }
    activeMonth: "", // Format: "YYYY-MM"
    sorting: {
        column: 'date',
        direction: 'desc' // 'asc' or 'desc'
    },
    pagination: {
        currentPage: 1,
        pageSize: 5
    },
    filters: {
        search: '',
        category: ''
    }
};

// Global references for chart objects
let categoryChartInstance = null;
let trendChartInstance = null;

// =============================================================================
// 1. DOCKING LAYER (Persistence and Init)
// =============================================================================

function loadStateFromStorage() {
    try {
        // Load globally shared user roster & current active session
        const storedUsers = localStorage.getItem('aura_users');
        const activeUser = localStorage.getItem('aura_current_user');
        
        if (storedUsers) state.users = JSON.parse(storedUsers);
        if (activeUser && activeUser.trim() !== '') {
            state.currentUser = activeUser;
        } else {
            state.currentUser = null;
        }
        
        // Load user-scoped configurations if session is authenticated
        if (state.currentUser) {
            const userKey = state.currentUser.toLowerCase().replace(/[^a-z0-9]/g, '_');
            const storedExpenses = localStorage.getItem(`aura_expenses_${userKey}`);
            const storedCategories = localStorage.getItem(`aura_categories_${userKey}`);
            const storedBudgets = localStorage.getItem(`aura_budgets_${userKey}`);
            
            state.expenses = storedExpenses ? JSON.parse(storedExpenses) : [];
            state.categories = storedCategories ? JSON.parse(storedCategories) : [...DEFAULT_CATEGORIES];
            state.budgets = storedBudgets ? JSON.parse(storedBudgets) : {};
        } else {
            state.expenses = [];
            state.categories = [...DEFAULT_CATEGORIES];
            state.budgets = {};
        }
    } catch (e) {
        console.error("Critical: Failed to load local storage state. Resetting.", e);
    }
}

function saveStateToStorage() {
    try {
        // Save global shared user metadata
        localStorage.setItem('aura_users', JSON.stringify(state.users));
        localStorage.setItem('aura_current_user', state.currentUser || '');
        
        // Save user-scoped data if session is active
        if (state.currentUser) {
            const userKey = state.currentUser.toLowerCase().replace(/[^a-z0-9]/g, '_');
            localStorage.setItem(`aura_expenses_${userKey}`, JSON.stringify(state.expenses));
            localStorage.setItem(`aura_categories_${userKey}`, JSON.stringify(state.categories));
            localStorage.setItem(`aura_budgets_${userKey}`, JSON.stringify(state.budgets));
        }
    } catch (e) {
        console.error("Critical: Failed to write to local storage.", e);
    }
}

// Set initial month based on today's local date
function initializeActiveMonth() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    state.activeMonth = `${year}-${month}`;
}

// =============================================================================
// 2. HELPER CALCULATORS
// =============================================================================

// Get expenses for active month
function getFilteredMonthExpenses() {
    return state.expenses.filter(exp => {
        if (!exp.date) return false;
        return exp.date.substring(0, 7) === state.activeMonth;
    });
}

// Apply table level search / category filters
function getProcessedExpenses() {
    let list = getFilteredMonthExpenses();
    
    // Search Description
    if (state.filters.search) {
        const query = state.filters.search.toLowerCase();
        list = list.filter(exp => exp.description.toLowerCase().includes(query));
    }
    
    // Filter Category
    if (state.filters.category) {
        list = list.filter(exp => exp.category === state.filters.category);
    }
    
    // Sort
    const col = state.sorting.column;
    const dir = state.sorting.direction === 'asc' ? 1 : -1;
    
    list.sort((a, b) => {
        if (col === 'amount') {
            return (a.amount - b.amount) * dir;
        } else if (col === 'date') {
            return (new Date(a.date) - new Date(b.date)) * dir;
        } else {
            // String sorting
            const valA = (a[col] || '').toString().toLowerCase();
            const valB = (b[col] || '').toString().toLowerCase();
            return valA.localeCompare(valB) * dir;
        }
    });
    
    return list;
}

// Convert month string "2026-05" into visual title "May 2026"
function formatMonthDisplay(monthStr) {
    if (!monthStr) return "";
    const [year, month] = monthStr.split('-');
    const date = new Date(year, parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// Get standard category colors or fallback to neutral grey
function getCategoryColor(catName) {
    const matched = state.categories.find(c => c.name.toLowerCase() === catName.toLowerCase());
    return matched ? matched.color : '#6b7280';
}

// =============================================================================
// 3. CORE UI RENDERING DYNAMICS
// =============================================================================

// Update stats (Total spent, daily average, top categories, budget meters)
function renderDashboardStats() {
    const monthExpenses = getFilteredMonthExpenses();
    
    // 1. Total Spent
    const totalSpent = monthExpenses.reduce((sum, item) => sum + item.amount, 0);
    document.getElementById('val-total-spent').innerText = `₹${totalSpent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    // 2. Remaining Budget Tracker
    const budgetLimit = state.budgets[state.activeMonth] || 0;
    const budgetDisplay = document.getElementById('budget-cap-display');
    const remainingVal = document.getElementById('val-remaining-budget');
    const percentDisplay = document.getElementById('budget-progress-percent');
    const progressBar = document.getElementById('budget-progress-bar');
    
    if (budgetLimit > 0) {
        const remaining = budgetLimit - totalSpent;
        const usedPercent = Math.min(Math.round((totalSpent / budgetLimit) * 100), 100);
        
        remainingVal.innerText = `₹${remaining.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        if (remaining < 0) {
            remainingVal.classList.add('text-danger');
        } else {
            remainingVal.classList.remove('text-danger');
        }
        
        budgetDisplay.innerText = `Limit: ₹${budgetLimit.toLocaleString('en-IN')}`;
        percentDisplay.innerText = `${usedPercent}% Used`;
        
        progressBar.style.width = `${usedPercent}%`;
        
        // Progress Colors (Safe, Warning, Danger pulse)
        progressBar.className = "progress-bar-fill";
        if (usedPercent >= 90) {
            progressBar.classList.add('danger');
        } else if (usedPercent >= 75) {
            progressBar.classList.add('warning');
        } else {
            progressBar.classList.add('safe');
        }
    } else {
        remainingVal.innerText = "N/A";
        remainingVal.classList.remove('text-danger');
        budgetDisplay.innerText = "Limit: Unset";
        percentDisplay.innerText = "0% Used";
        progressBar.style.width = "0%";
        progressBar.className = "progress-bar-fill safe";
    }
    
    // 3. Daily Average
    const [year, month] = state.activeMonth.split('-');
    const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();
    
    // Get unique expense days in active month to show active days
    const uniqueDays = [...new Set(monthExpenses.map(e => e.date))];
    const daysDisplay = document.getElementById('days-count-display');
    daysDisplay.innerText = `${uniqueDays.length} active purchase days`;
    
    const dailyAvg = totalSpent / daysInMonth;
    document.getElementById('val-daily-average').innerText = `₹${dailyAvg.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    // 4. Top Category Indicator
    const catTotals = {};
    monthExpenses.forEach(exp => {
        catTotals[exp.category] = (catTotals[exp.category] || 0) + exp.amount;
    });
    
    let topCat = "None";
    let topCatAmount = 0;
    
    Object.keys(catTotals).forEach(cat => {
        if (catTotals[cat] > topCatAmount) {
            topCat = cat;
            topCatAmount = catTotals[cat];
        }
    });
    
    const topCatEl = document.getElementById('val-top-category');
    const topCatSub = document.getElementById('sub-top-category-amount');
    
    if (topCatAmount > 0) {
        topCatEl.innerText = topCat;
        topCatSub.querySelector('span').innerText = `₹${topCatAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} spent`;
    } else {
        topCatEl.innerText = "None";
        topCatSub.querySelector('span').innerText = "₹0.00 spent";
    }
}

// Render dynamic forms & selectors category options
function renderCategoryDropdowns() {
    const selectForm = document.getElementById('expense-category');
    const selectFilter = document.getElementById('filter-category');
    
    // Store current values
    const prevFormVal = selectForm.value;
    const prevFilterVal = selectFilter.value;
    
    // Clear out options keeping headers
    selectForm.innerHTML = '<option value="" disabled selected>Select</option>';
    selectFilter.innerHTML = '<option value="">All Categories</option>';
    
    state.categories.forEach(cat => {
        // Add to main entry form
        const opt1 = document.createElement('option');
        opt1.value = cat.name;
        opt1.innerText = cat.name;
        selectForm.appendChild(opt1);
        
        // Add to bottom search filters
        const opt2 = document.createElement('option');
        opt2.value = cat.name;
        opt2.innerText = cat.name;
        selectFilter.appendChild(opt2);
    });
    
    // Restore previous options if they still exist
    if (state.categories.some(c => c.name === prevFormVal)) {
        selectForm.value = prevFormVal;
    }
    if (state.categories.some(c => c.name === prevFilterVal) || prevFilterVal === '') {
        selectFilter.value = prevFilterVal;
    }
}

// Render primary transaction list history table
function renderExpensesTable() {
    const list = getProcessedExpenses();
    const tbody = document.getElementById('expenses-tbody');
    const emptyState = document.getElementById('table-empty-state');
    const pagination = document.getElementById('pagination-panel');
    
    tbody.innerHTML = '';
    
    if (list.length === 0) {
        emptyState.classList.remove('d-none');
        pagination.classList.add('d-none');
        return;
    }
    
    emptyState.classList.add('d-none');
    pagination.classList.remove('d-none');
    
    // Setup pagination pagination items slicing
    const totalItems = list.length;
    const size = state.pagination.pageSize;
    const totalPages = Math.ceil(totalItems / size);
    
    // Avoid page index bounds errors
    if (state.pagination.currentPage > totalPages) {
        state.pagination.currentPage = totalPages;
    }
    if (state.pagination.currentPage < 1) {
        state.pagination.currentPage = 1;
    }
    
    const startIdx = (state.pagination.currentPage - 1) * size;
    const endIdx = Math.min(startIdx + size, totalItems);
    const paginatedList = list.slice(startIdx, endIdx);
    
    // Update pagination labels
    document.getElementById('pagination-details').innerText = `Showing ${startIdx + 1}-${endIdx} of ${totalItems} items`;
    
    // Disable/Enable page switch buttons
    document.getElementById('btn-page-prev').disabled = state.pagination.currentPage === 1;
    document.getElementById('btn-page-next').disabled = state.pagination.currentPage === totalPages;
    
    paginatedList.forEach(exp => {
        const tr = document.createElement('tr');
        tr.id = `expense-row-${exp.id}`;
        
        // Color dot details for Category labels
        const catColor = getCategoryColor(exp.category);
        
        // Format Date
        const formattedDate = new Date(exp.date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
        
        tr.innerHTML = `
            <td>${formattedDate}</td>
            <td><strong>${escapeHTML(exp.description)}</strong></td>
            <td>
                <span class="badge-category" style="background: ${catColor}15; color: ${catColor}; border: 1px solid ${catColor}25;">
                    <span class="badge-circle" style="background: ${catColor};"></span>
                    ${escapeHTML(exp.category)}
                </span>
            </td>
            <td><strong>₹${exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
            <td class="text-end">
                <button class="btn-action btn-action-edit" data-id="${exp.id}" title="Edit Transaction" aria-label="Edit">
                    <i data-lucide="edit-3" style="width: 15px; height: 15px;"></i>
                </button>
                <button class="btn-action btn-action-delete" data-id="${exp.id}" title="Delete Transaction" aria-label="Delete">
                    <i data-lucide="trash-2" style="width: 15px; height: 15px;"></i>
                </button>
            </td>
        `;
        
        tbody.appendChild(tr);
    });
    
    // Refresh newly appended Lucide icons
    lucide.createIcons();
    
    // Attach dynamically rendered row triggers
    document.querySelectorAll('.btn-action-edit').forEach(btn => {
        btn.addEventListener('click', (e) => handleEditClick(e.currentTarget.dataset.id));
    });
    
    document.querySelectorAll('.btn-action-delete').forEach(btn => {
        btn.addEventListener('click', (e) => handleDeleteClick(e.currentTarget.dataset.id));
    });
}

// Render dynamic tables sorting headers arrow indices
function updateSortingHeaders() {
    const cols = ['date', 'description', 'category', 'amount'];
    cols.forEach(col => {
        const el = document.getElementById(`sort-icon-${col}`);
        if (!el) return;
        
        if (state.sorting.column === col) {
            el.innerText = state.sorting.direction === 'asc' ? '↑' : '↓';
            el.style.opacity = '1';
        } else {
            el.innerText = '↕';
            el.style.opacity = '0.4';
        }
    });
}

// Categories Management modal panel listing
function renderCategoryModalItems() {
    const listContainer = document.getElementById('categories-management-list');
    listContainer.innerHTML = '';
    
    state.categories.forEach(cat => {
        const div = document.createElement('div');
        div.className = 'category-item';
        div.innerHTML = `
            <div class="d-flex align-items-center gap-2">
                <input type="color" class="category-badge-color" data-cat="${cat.name}" value="${cat.color}" style="border:none; padding:0; background:none; width:22px; height:22px;">
                <span class="fw-semibold">${escapeHTML(cat.name)}</span>
            </div>
            <button class="btn btn-sm btn-outline-danger border-0 p-1 btn-delete-custom-cat" data-cat="${cat.name}" title="Delete Category" style="border-radius: 6px;">
                <i data-lucide="x" style="width: 16px; height: 16px;"></i>
            </button>
        `;
        listContainer.appendChild(div);
    });
    
    lucide.createIcons();
    
    // Color inputs hooks
    listContainer.querySelectorAll('.category-badge-color').forEach(picker => {
        picker.addEventListener('change', (e) => {
            const catName = e.target.dataset.cat;
            const newColor = e.target.value;
            const matched = state.categories.find(c => c.name === catName);
            if (matched) {
                matched.color = newColor;
                saveStateToStorage();
                triggerFullUIRender();
            }
        });
    });
    
    // Category items deletions
    listContainer.querySelectorAll('.btn-delete-custom-cat').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const catName = e.currentTarget.dataset.cat;
            
            // Confirm block
            if (confirm(`Are you sure you want to delete the category "${catName}"? Existing transactions in this category will display as "Others".`)) {
                // Remove category item
                state.categories = state.categories.filter(c => c.name !== catName);
                
                // Relabel transactions
                state.expenses.forEach(exp => {
                    if (exp.category === catName) {
                        exp.category = 'Others';
                    }
                });
                
                saveStateToStorage();
                triggerFullUIRender();
            }
        });
    });
}

// Helper to escape HTML to prevent XSS in tables
function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
        tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
}

// =============================================================================
// 4. CHART.JS ANALYTICS LAYER
// =============================================================================

function renderCategoryBreakdownChart() {
    const canvas = document.getElementById('categoryChart');
    const placeholder = document.getElementById('no-category-chart-placeholder');
    const monthExpenses = getFilteredMonthExpenses();
    
    if (monthExpenses.length === 0) {
        canvas.classList.add('d-none');
        placeholder.classList.remove('d-none');
        if (categoryChartInstance) {
            categoryChartInstance.destroy();
            categoryChartInstance = null;
        }
        return;
    }
    
    canvas.classList.remove('d-none');
    placeholder.classList.add('d-none');
    
    // Sum totals per category
    const catSum = {};
    monthExpenses.forEach(exp => {
        catSum[exp.category] = (catSum[exp.category] || 0) + exp.amount;
    });
    
    const labels = Object.keys(catSum);
    const dataValues = Object.values(catSum);
    const backgroundColors = labels.map(cat => getCategoryColor(cat));
    
    const ctx = canvas.getContext('2d');
    
    if (categoryChartInstance) {
        categoryChartInstance.data.labels = labels;
        categoryChartInstance.data.datasets[0].data = dataValues;
        categoryChartInstance.data.datasets[0].backgroundColor = backgroundColors;
        categoryChartInstance.update();
    } else {
        categoryChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: dataValues,
                    backgroundColor: backgroundColors,
                    borderWidth: 2,
                    borderColor: '#0f1420',
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            color: '#9ca3af',
                            font: { family: 'Plus Jakarta Sans', size: 12 },
                            padding: 12
                        }
                    },
                    tooltip: {
                        backgroundColor: '#0f1420',
                        titleColor: '#f3f4f6',
                        bodyColor: '#9ca3af',
                        borderColor: 'rgba(255,255,255,0.08)',
                        borderWidth: 1,
                        padding: 10,
                        callbacks: {
                            label: function(context) {
                                const val = context.raw;
                                const sum = context.dataset.data.reduce((a,b)=>a+b, 0);
                                const percent = Math.round((val / sum) * 100);
                                return ` ₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${percent}%)`;
                            }
                        }
                    }
                },
                cutout: '70%'
            }
        });
    }
}

function renderMonthTrendsChart() {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;
    
    // Generate label indexes back 6 months from active month
    const months = [];
    const [actYear, actMonth] = state.activeMonth.split('-').map(Number);
    
    for (let i = 5; i >= 0; i--) {
        const d = new Date(actYear, actMonth - 1 - i, 1);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        months.push(`${y}-${m}`);
    }
    
    // Total expenses calculated for each of these months
    const totals = months.map(mStr => {
        return state.expenses
            .filter(exp => exp.date && exp.date.substring(0, 7) === mStr)
            .reduce((sum, item) => sum + item.amount, 0);
    });
    
    const visualLabels = months.map(mStr => {
        const [y, m] = mStr.split('-');
        const date = new Date(y, parseInt(m) - 1, 1);
        return date.toLocaleDateString('en-US', { month: 'short' });
    });
    
    const ctx = canvas.getContext('2d');
    
    // Set up beautiful gradient under the line chart
    const lineGlow = ctx.createLinearGradient(0, 0, 0, 200);
    lineGlow.addColorStop(0, 'rgba(139, 92, 246, 0.4)');
    lineGlow.addColorStop(1, 'rgba(139, 92, 246, 0.0)');
    
    if (trendChartInstance) {
        trendChartInstance.data.labels = visualLabels;
        trendChartInstance.data.datasets[0].data = totals;
        trendChartInstance.update();
    } else {
        trendChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: visualLabels,
                datasets: [{
                    label: 'Spent Amount (₹)',
                    data: totals,
                    borderColor: '#8b5cf6',
                    borderWidth: 3,
                    pointBackgroundColor: '#06b6d4',
                    pointBorderColor: '#8b5cf6',
                    pointHoverRadius: 7,
                    tension: 0.35,
                    fill: true,
                    backgroundColor: lineGlow
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#0f1420',
                        titleColor: '#f3f4f6',
                        bodyColor: '#9ca3af',
                        borderColor: 'rgba(255,255,255,0.08)',
                        borderWidth: 1,
                        padding: 10
                    }
                },
                scales: {
                    x: {
                        grid: { color: 'rgba(255, 255, 255, 0.03)' },
                        ticks: { color: '#9ca3af', font: { family: 'Plus Jakarta Sans' } }
                    },
                    y: {
                        grid: { color: 'rgba(255, 255, 255, 0.03)' },
                        ticks: {
                            color: '#9ca3af',
                            font: { family: 'Plus Jakarta Sans' },
                            callback: function(val) { return `₹${val.toLocaleString('en-IN')}`; }
                        }
                    }
                }
            }
        });
    }
}

// Trigger all visual elements to redraw
function triggerFullUIRender() {
    renderDashboardStats();
    renderCategoryDropdowns();
    renderExpensesTable();
    updateSortingHeaders();
    renderCategoryBreakdownChart();
    renderMonthTrendsChart();
    renderCategoryModalItems();
}

// =============================================================================
// 5. INTERACTION LOGIC & EVENT LISTENERS
// =============================================================================

// Action Form resets
function resetForm() {
    document.getElementById('expense-id').value = '';
    document.getElementById('expense-date').value = new Date().toISOString().substring(0, 10);
    document.getElementById('expense-description').value = '';
    document.getElementById('expense-amount').value = '';
    document.getElementById('expense-category').value = '';
    
    document.getElementById('form-action-title').innerText = "Record New Expense";
    document.getElementById('btn-submit-expense').innerText = "Add Expense";
    document.getElementById('btn-cancel-edit').classList.add('d-none');
}

// Edit actions row click handler
function handleEditClick(id) {
    const expense = state.expenses.find(e => e.id === id);
    if (!expense) return;
    
    document.getElementById('expense-id').value = expense.id;
    document.getElementById('expense-date').value = expense.date;
    document.getElementById('expense-description').value = expense.description;
    document.getElementById('expense-amount').value = expense.amount;
    document.getElementById('expense-category').value = expense.category;
    
    document.getElementById('form-action-title').innerText = "Modify Recorded Expense";
    document.getElementById('btn-submit-expense').innerText = "Save Adjustments";
    document.getElementById('btn-cancel-edit').classList.remove('d-none');
    
    // Smooth scroll back to top of form
    document.getElementById('expense-input-card').scrollIntoView({ behavior: 'smooth' });
}

// Delete transaction helper
function handleDeleteClick(id) {
    const expense = state.expenses.find(e => e.id === id);
    if (!expense) return;
    
    if (confirm(`Remove this transaction: "${expense.description}" for ₹${expense.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}?`)) {
        state.expenses = state.expenses.filter(e => e.id !== id);
        saveStateToStorage();
        triggerFullUIRender();
        
        // Reset form if current editing transaction is deleted
        if (document.getElementById('expense-id').value === id) {
            resetForm();
        }
    }
}

// Setup full event hookup triggers
function setupEventListeners() {
    // A. Month Picker Nav
    document.getElementById('prev-month-btn').addEventListener('click', () => {
        const [year, month] = state.activeMonth.split('-').map(Number);
        const prevDate = new Date(year, month - 2, 1);
        const y = prevDate.getFullYear();
        const m = String(prevDate.getMonth() + 1).padStart(2, '0');
        state.activeMonth = `${y}-${m}`;
        document.getElementById('current-month-display').innerText = formatMonthDisplay(state.activeMonth);
        state.pagination.currentPage = 1;
        triggerFullUIRender();
        resetForm();
    });
    
    document.getElementById('next-month-btn').addEventListener('click', () => {
        const [year, month] = state.activeMonth.split('-').map(Number);
        const nextDate = new Date(year, month, 1);
        const y = nextDate.getFullYear();
        const m = String(nextDate.getMonth() + 1).padStart(2, '0');
        state.activeMonth = `${y}-${m}`;
        document.getElementById('current-month-display').innerText = formatMonthDisplay(state.activeMonth);
        state.pagination.currentPage = 1;
        triggerFullUIRender();
        resetForm();
    });

    // B. Transaction Record Form Submit
    const form = document.getElementById('expense-form');
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const dateInput = document.getElementById('expense-date');
        const descInput = document.getElementById('expense-description');
        const amtInput = document.getElementById('expense-amount');
        const catInput = document.getElementById('expense-category');
        
        let isValid = true;
        
        // Form validations
        if (!dateInput.value) { dateInput.classList.add('is-invalid'); isValid = false; }
        else { dateInput.classList.remove('is-invalid'); }
        
        if (!descInput.value.trim()) { descInput.classList.add('is-invalid'); isValid = false; }
        else { descInput.classList.remove('is-invalid'); }
        
        const amount = parseFloat(amtInput.value);
        if (isNaN(amount) || amount <= 0) { amtInput.classList.add('is-invalid'); isValid = false; }
        else { amtInput.classList.remove('is-invalid'); }
        
        if (!catInput.value) { catInput.classList.add('is-invalid'); isValid = false; }
        else { catInput.classList.remove('is-invalid'); }
        
        if (!isValid) return;
        
        const expId = document.getElementById('expense-id').value;
        
        if (expId) {
            // Edit existing
            const matched = state.expenses.find(x => x.id === expId);
            if (matched) {
                matched.date = dateInput.value;
                matched.description = descInput.value.trim();
                matched.amount = amount;
                matched.category = catInput.value;
            }
        } else {
            // Add new
            const newExpense = {
                id: 'exp_' + Math.random().toString(36).substring(2, 11),
                date: dateInput.value,
                description: descInput.value.trim(),
                amount: amount,
                category: catInput.value
            };
            state.expenses.push(newExpense);
            
            // Auto switch active view month to the newly added item month so the user sees it!
            const newMonthStr = newExpense.date.substring(0, 7);
            if (state.activeMonth !== newMonthStr) {
                state.activeMonth = newMonthStr;
                document.getElementById('current-month-display').innerText = formatMonthDisplay(state.activeMonth);
            }
        }
        
        saveStateToStorage();
        resetForm();
        triggerFullUIRender();
    });
    
    // Cancel Edit Trigger
    document.getElementById('btn-cancel-edit').addEventListener('click', resetForm);
    
    // C. Budget Limits Save
    document.getElementById('btn-save-budget').addEventListener('click', () => {
        const inputLimit = document.getElementById('input-budget-limit');
        const limit = parseFloat(inputLimit.value) || 0;
        
        if (limit >= 0) {
            state.budgets[state.activeMonth] = limit;
            saveStateToStorage();
            triggerFullUIRender();
            
            // Close Modal using Bootstrap methods
            const modalEl = document.getElementById('budgetModal');
            const modalInstance = bootstrap.Modal.getInstance(modalEl);
            if (modalInstance) modalInstance.hide();
        }
    });
    
    // Open Budget Limit modal - preload inputs
    document.getElementById('budgetModal').addEventListener('show.bs.modal', () => {
        const activeLimit = state.budgets[state.activeMonth] || 0;
        document.getElementById('input-budget-limit').value = activeLimit > 0 ? activeLimit : '';
    });

    // D. Custom Category management additions
    const addCatForm = document.getElementById('add-category-form');
    addCatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const inputName = document.getElementById('input-cat-name');
        const inputColor = document.getElementById('input-cat-color');
        
        const catName = inputName.value.trim();
        if (!catName) return;
        
        // Prevent duplicate categories
        if (state.categories.some(c => c.name.toLowerCase() === catName.toLowerCase())) {
            alert(`Category name "${catName}" already exists!`);
            return;
        }
        
        state.categories.push({
            name: catName,
            color: inputColor.value,
            icon: 'tag'
        });
        
        inputName.value = '';
        saveStateToStorage();
        triggerFullUIRender();
    });

    // E. Live Filters (Search & Select Dropdown)
    document.getElementById('filter-search').addEventListener('input', (e) => {
        state.filters.search = e.target.value;
        state.pagination.currentPage = 1;
        renderExpensesTable();
    });
    
    document.getElementById('filter-category').addEventListener('change', (e) => {
        state.filters.category = e.target.value;
        state.pagination.currentPage = 1;
        renderExpensesTable();
    });

    // F. Table Column Sorting headers click hooks
    document.querySelectorAll('.sortable-header').forEach(header => {
        header.addEventListener('click', (e) => {
            const col = e.currentTarget.dataset.sort;
            if (state.sorting.column === col) {
                // Toggle direction
                state.sorting.direction = state.sorting.direction === 'asc' ? 'desc' : 'asc';
            } else {
                state.sorting.column = col;
                state.sorting.direction = 'desc'; // Default to desc on new click
            }
            state.pagination.currentPage = 1;
            renderExpensesTable();
            updateSortingHeaders();
        });
    });

    // G. Table Pagination triggers
    document.getElementById('btn-page-prev').addEventListener('click', () => {
        if (state.pagination.currentPage > 1) {
            state.pagination.currentPage--;
            renderExpensesTable();
        }
    });
    
    document.getElementById('btn-page-next').addEventListener('click', () => {
        const totalItems = getProcessedExpenses().length;
        const totalPages = Math.ceil(totalItems / state.pagination.pageSize);
        if (state.pagination.currentPage < totalPages) {
            state.pagination.currentPage++;
            renderExpensesTable();
        }
    });

    // H. Exporter and Importers Events
    document.getElementById('btn-export-json').addEventListener('click', () => {
        const dump = {
            expenses: state.expenses,
            categories: state.categories,
            budgets: state.budgets
        };
        
        const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `AuraExpense_backup_${new Date().toISOString().substring(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });

    document.getElementById('btn-import-json').addEventListener('click', () => {
        const fileInput = document.getElementById('input-import-file');
        const errDiv = document.getElementById('import-error');
        const succDiv = document.getElementById('import-success');
        
        errDiv.classList.add('d-none');
        succDiv.classList.add('d-none');
        
        if (!fileInput.files || fileInput.files.length === 0) {
            errDiv.innerText = "Please select a JSON file first.";
            errDiv.classList.remove('d-none');
            return;
        }
        
        const file = fileInput.files[0];
        const reader = new FileReader();
        
        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target.result);
                
                // Structure integrity validations
                if (!data.expenses || !Array.isArray(data.expenses)) throw new Error("Missing expenses array");
                
                state.expenses = data.expenses;
                if (data.categories && Array.isArray(data.categories)) state.categories = data.categories;
                if (data.budgets) state.budgets = data.budgets;
                
                saveStateToStorage();
                triggerFullUIRender();
                
                succDiv.classList.remove('d-none');
                fileInput.value = '';
                
                // Hide modal shortly after success
                setTimeout(() => {
                    const modalEl = document.getElementById('backupModal');
                    const modalInstance = bootstrap.Modal.getInstance(modalEl);
                    if (modalInstance) modalInstance.hide();
                    succDiv.classList.add('d-none');
                }, 1500);
                
            } catch (err) {
                console.error(err);
                errDiv.innerText = "Failed to parse database file. Verify JSON format integrity.";
                errDiv.classList.remove('d-none');
            }
        };
        
        reader.readAsText(file);
    });
}

// =============================================================================
// 6. MAIN SYSTEM BOOTSTRAP
// =============================================================================

document.addEventListener('DOMContentLoaded', () => {
    // Load globally shared user databases
    loadStateFromStorage();
    
    // Set up local authentication systems
    setupAuthSystem();
    
    // Setup event listeners for forms and controls (only bind once)
    setupEventListeners();
    
    if (state.currentUser) {
        // Authenticated Session: show dashboard
        initializeActiveMonth();
        document.getElementById('current-month-display').innerText = formatMonthDisplay(state.activeMonth);
        resetForm();
        transitionToDashboard();
    } else {
        // Unauthenticated Session: show login screen
        transitionToLogin();
    }
});

// =============================================================================
// 7. CLIENT-SIDE AUTHENTICATION ENGINE
// =============================================================================

let isSignUpMode = false;

function setupAuthSystem() {
    const authForm = document.getElementById('auth-form');
    const authEmail = document.getElementById('auth-email');
    const authPassword = document.getElementById('auth-password');
    const authToggleBtn = document.getElementById('auth-toggle-btn');
    const authToggleMsg = document.getElementById('auth-toggle-msg');
    const btnAuthSubmit = document.getElementById('btn-auth-submit');
    const authTitle = document.getElementById('auth-title');
    const authSubtitle = document.getElementById('auth-subtitle-text');
    const authAlert = document.getElementById('auth-alert');
    const btnSignout = document.getElementById('btn-signout');

    // Toggle between Login & Registration Modes
    authToggleBtn.addEventListener('click', () => {
        isSignUpMode = !isSignUpMode;
        authAlert.classList.add('d-none');
        authEmail.classList.remove('is-invalid');
        authPassword.classList.remove('is-invalid');
        
        if (isSignUpMode) {
            authTitle.innerText = "Create Account";
            authSubtitle.innerText = "Register to start recording your personal finance ledger";
            btnAuthSubmit.innerText = "Register & Sign In";
            authToggleMsg.innerText = "Already have an account?";
            authToggleBtn.innerText = "Sign In";
        } else {
            authTitle.innerText = "Welcome back to AuraExpense";
            authSubtitle.innerText = "Please sign in to access your dashboard";
            btnAuthSubmit.innerText = "Sign In";
            authToggleMsg.innerText = "Don't have an account?";
            authToggleBtn.innerText = "Sign Up";
        }
    });

    // Form Submissions
    authForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const email = authEmail.value.trim();
        const password = authPassword.value;
        
        let isValid = true;
        
        // Strict format validations
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            authEmail.classList.add('is-invalid');
            isValid = false;
        } else {
            authEmail.classList.remove('is-invalid');
        }
        
        if (!password || password.length < 6) {
            authPassword.classList.add('is-invalid');
            isValid = false;
        } else {
            authPassword.classList.remove('is-invalid');
        }
        
        if (!isValid) {
            const card = document.querySelector('.auth-card');
            card.classList.add('shake-warning');
            setTimeout(() => card.classList.remove('shake-warning'), 400);
            return;
        }
        
        authAlert.classList.add('d-none');
        
        if (isSignUpMode) {
            // Check for duplicate account registrations
            if (state.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
                authAlert.innerText = "An account with this email address already exists.";
                authAlert.classList.remove('d-none');
                return;
            }
            
            // Register & Auth new session
            const newUser = { email, password };
            state.users.push(newUser);
            state.currentUser = email;
            
            saveStateToStorage();
            loadStateFromStorage(); // reloads user-scoped configurations
            
            // Set calendar views
            initializeActiveMonth();
            document.getElementById('current-month-display').innerText = formatMonthDisplay(state.activeMonth);
            resetForm();
            
            transitionToDashboard();
        } else {
            // Validate login credentials lookup
            const matchedUser = state.users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
            if (!matchedUser) {
                authAlert.innerText = "Invalid credentials. Please verify your email and password.";
                authAlert.classList.remove('d-none');
                
                const card = document.querySelector('.auth-card');
                card.classList.add('shake-warning');
                setTimeout(() => card.classList.remove('shake-warning'), 400);
                return;
            }
            
            state.currentUser = matchedUser.email;
            saveStateToStorage();
            loadStateFromStorage(); // reloads user-scoped configurations
            
            // Set calendar views
            initializeActiveMonth();
            document.getElementById('current-month-display').innerText = formatMonthDisplay(state.activeMonth);
            resetForm();
            
            transitionToDashboard();
        }
    });

    // Logout Events listener
    btnSignout.addEventListener('click', () => {
        if (confirm("Are you sure you want to sign out of your AuraExpense dashboard?")) {
            // Clear current active drawings to prevent visual leaks
            if (categoryChartInstance) {
                categoryChartInstance.destroy();
                categoryChartInstance = null;
            }
            if (trendChartInstance) {
                trendChartInstance.destroy();
                trendChartInstance = null;
            }
            
            state.currentUser = null;
            saveStateToStorage();
            loadStateFromStorage();
            
            authEmail.value = '';
            authPassword.value = '';
            isSignUpMode = false;
            
            // Reset portal layouts
            authTitle.innerText = "Welcome back to AuraExpense";
            authSubtitle.innerText = "Please sign in to access your dashboard";
            btnAuthSubmit.innerText = "Sign In";
            authToggleMsg.innerText = "Don't have an account?";
            authToggleBtn.innerText = "Sign Up";
            
            transitionToLogin();
        }
    });
}

function transitionToDashboard() {
    const authContainer = document.getElementById('auth-container');
    const mainContent = document.getElementById('main-content');
    const profilePill = document.getElementById('user-profile-pill');
    const profileEmail = document.getElementById('user-profile-email');
    const profileAvatar = document.getElementById('user-profile-avatar');
    
    // Set Profile metrics
    profileEmail.innerText = state.currentUser;
    profileAvatar.innerText = state.currentUser.charAt(0).toUpperCase();
    
    // Show Dashboard view
    authContainer.classList.add('d-none');
    mainContent.classList.remove('d-none');
    profilePill.classList.remove('d-none');
    
    // Trigger dashboard renders
    triggerFullUIRender();
}

function transitionToLogin() {
    const authContainer = document.getElementById('auth-container');
    const mainContent = document.getElementById('main-content');
    const profilePill = document.getElementById('user-profile-pill');
    
    authContainer.classList.remove('d-none');
    mainContent.classList.add('d-none');
    profilePill.classList.add('d-none');
}
