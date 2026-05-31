# 🌌 AuraExpense - Premium Personal Finance Web Application

Welcome to **AuraExpense**, a modern, high-fidelity personal finance tracking and visual analytics dashboard. Engineered from scratch with a gorgeous dark glassmorphic interface, AuraExpense provides real-time statistics, monthly budgeting, custom category management, multi-user isolation, and interactive data visualization for Indian users.

---

## 🚀 Quick Start: How to Run the Application

AuraExpense is built as a lightweight, static web application that requires no complex database configurations.

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed to run the local server script.

### Launching the Website
1. Open your terminal or Command Prompt.
2. Navigate to the project directory:
   ```bash
   cd "d:\MY PROJECTS\Expense Tracker"
   ```
3. Run the development server script:
   ```bash
   npm run dev
   ```
4. Open your web browser and go to:
   👉 **[http://localhost:3000](http://localhost:3000)**

---

## 🛠️ Technical Stack & Frameworks

*   **Structure**: Semantic HTML5 markup designed with search engine optimization (SEO) best practices.
*   **Styling**: Modern CSS3 tailored with custom **HSL color palettes** for glowing borders, dark glassmorphism effects (`backdrop-filter`), hover actions, and **Bootstrap 5** for grids.
*   **Core Logic**: Modular, object-oriented vanilla **ES6+ JavaScript**.
*   **Visualizations**: **Chart.js CDN** for beautiful, responsive vector graphs with color matching gradients.
*   **Iconography**: **Lucide Icons** CDN for lightweight vector icons.
*   **Currency Representation**: Indian Rupees (**₹**) displaying with **Indian localized numbering format (`en-IN`)** (e.g., ₹1,50,000.00 instead of ₹150,000.00).

---

## ✨ Primary Features

### 🔐 1. Client-Side Authentication
AuraExpense features a built-in login and registration portal to sandbox databases securely.
*   **SignUp & Login Forms**: Floating focus-responsive input controls.
*   **Form Validations**: Built-in validation check structures checking email syntax formatting and password minimum lengths (minimum 6 characters).
*   **Shake Animation Tremor**: Card visually shakes (`shake-warning` keyframe) to provide interactive feedback if input credentials fail format criteria.

### 👥 2. Scoped Multi-User Data Isolation
Supports multiple user accounts registered on the same browser. 
*   **Complete Sandboxing**: Databases (expenses, budgets, custom categories) are dynamically prefixed with a sanitized hash of the logged-in email.
*   *Bob* (`bob@example.com`) and *Alice* (`alice@example.com`) can switch accounts on the same machine without Alice seeing any of Bob’s transactions.

### 📊 3. Monthly Metrics & Budgeting Dashboard
A responsive KPI panel displaying critical data at a glance:
*   **Total Spent**: Live summation of transactions recorded in the current active month.
*   **Remaining Budget**: Dynamically tracks progress against user-specified limits. Displays an animated, color-shifting indicator bar:
    *   💚 `< 75% Spent`: **Safe Mode** (Calm Cyan Gradient)
    *   💛 `75% - 90% Spent`: **Warning Mode** (Amber Caution Bar)
    *   ❤️ `> 90% Spent`: **Critical Alert Mode** (Pulse Danger Rose Gradient)
*   **Daily Average**: Average expenditure calculated by days of the selected month.
*   **Top Category**: Displays the category consuming the largest share of the monthly budget.

### 📈 4. Interactive Double Visualizations
Toggle between two analytical panels:
*   **Category Share share (Doughnut Chart)**: Shows percentage and value breakdowns per category with clean hover overlays.
*   **6-Month Trends (Line Graph)**: Dynamic spline curve tracking expenditures across the last 6 months chronologically with glowing purple area gradients.

### 📋 5. Transaction Ledger (Sorting, Filtering, Pagination)
An interactive database grid:
*   **Live Search**: Filters records immediately on keyword keyups.
*   **Category Filter**: Slices ledger list immediately.
*   **Multi-Column Sorting**: Click column headers (Date, Description, Category, Amount) to toggle ASC/DESC ordering with indicator arrows (`↑` or `↓`).
*   **Pagination Panel**: Segment records into small, readable chunks (5 items per page) to prevent layout bloat.

### 🏷️ 6. Custom Category Customizer
A modular management portal:
*   **Predefined Categories**: Food, Transport, Shopping, Entertainment, Utilities, Health, Others.
*   **Dynamic Customization**: Add brand-new categories with a hex color-picker or delete them. Transaction entries automatically update their tags dynamically.

---

## 📖 Step-by-Step Website Usage Guide

### Step 1: Accessing & Logging In
1. Load **[http://localhost:3000](http://localhost:3000)**.
2. If it is your first time, click **"Sign Up"** at the bottom, enter a valid email (e.g., `user@example.com`) and a password (min 6 characters), then click **"Register & Sign In"**.
3. Next time, simply log in with these credentials.

### Step 2: Adding an Expense
1. Navigate to the **"Record New Expense"** form in the left column.
2. Select a Date, input the Merchant/Description (e.g., `Starbucks`), enter the Amount (in ₹), choose a Category from the dropdown, and click **"Add Expense"**.
3. The dashboard and active charts will recalculate and refresh instantly!

### Step 3: Setting your Monthly Budget
1. Click the **"Budget"** button in the header toolbar.
2. Enter your spending allowance (e.g., `₹50,000`) and click **"Save Changes"**.
3. The budget progress meter on your dashboard will update instantly.

### Step 4: Modifying & Deleting Records
1. Scroll down to the **Transaction Ledger**.
2. To edit a transaction: click the blue **pencil icon** (`edit-3`). The form at the top will preload with the selected details. Adjust values and click **"Save Adjustments"**.
3. To delete a transaction: click the red **trash icon** (`trash-2`) and confirm the pop-up prompt.

### Step 5: Customizing Category Tags
1. Click the **"Categories"** button in the header.
2. To add a category: enter a name (e.g., `Travel`), select a custom color using the palette, and click **"Add"**.
3. To delete a category: click the close icon next to it in the listings.
4. To edit category colors: click on the colored color box next to the category in the lists, select a new color, and all badges/charts will update instantly!

### Step 6: Backup, Export & Import
1. Click **"Data"** in the header.
2. To backup your ledger database: click **"Export JSON Database"** to instantly download your current data file.
3. To restore past backups: select a previously exported `.json` file and click **"Restore from File"** to override the active profile securely.

### Step 7: Signing Out
1. Click the red **log-out icon** inside the user pill in the top header.
2. Confirm the logout prompt. Your active chart drawings are securely torn down to prevent screen leaks, and the app transitions back to the frosted welcome screen.
