
$(document).ready(function () {

    // ==================================
    // 1. DATABASE - LOCAL STORAGE
    // ==================================

    const keys = [
        "purchases",
        "production",
        "sales",
        "expenses",
        "partners",
        "samples",
        "damages"
    ];

    let db = {};

    keys.forEach(key => {
        try {
            db[key] = JSON.parse(
                localStorage.getItem("water_" + key)
            ) || [];

            if (!Array.isArray(db[key])) {
                db[key] = [];
            }

        } catch (error) {
            db[key] = [];
        }
    });

    function save() {
        keys.forEach(key => {
            localStorage.setItem(
                "water_" + key,
                JSON.stringify(db[key])
            );
        });
    }

    function money(value) {
        return "Rs. " + Number(value || 0).toLocaleString("en-PK", {
            maximumFractionDigits: 2
        });
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function formData(form) {
        return Object.fromEntries(
            new FormData(form).entries()
        );
    }

    function today() {
        const date = new Date();
        const offset = date.getTimezoneOffset() * 60000;

        return new Date(date.getTime() - offset)
            .toISOString()
            .slice(0, 10);
    }

    function setDates() {
        $("input[type=date]").each(function () {
            if (!this.value) {
                this.value = today();
            }
        });
    }

    $("#today").text(new Date().toLocaleDateString("en-PK", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }));


    // ==================================
    // 2. PAGE NAVIGATION
    // ==================================

    $(".nav").click(function () {

        let page = $(this).data("page");

        $(".nav").removeClass("active");
        $(this).addClass("active");

        $(".page").removeClass("active");
        $("#" + page).addClass("active");

        $("#pageTitle").text($(this).text());

    });


    // ==================================
    // 3. TABLE MODULE MAPPING
    // ==================================

    const moduleMap = {
        purchase: "purchases",
        production: "production",
        sales: "sales",
        expense: "expenses",
        partner: "partners",
        sample: "samples",
        damage: "damages"
    };


    // ==================================
    // 4. TABLE RENDER FUNCTION
    // ==================================

    function renderTable(id, headers, rows) {

        let html = "<thead><tr>";

        headers.forEach(header => {
            html += "<th>" + escapeHTML(header) + "</th>";
        });

        html += "<th>Action</th></tr></thead><tbody>";

        if (rows.length === 0) {

            html += `
                <tr>
                    <td colspan="${headers.length + 1}">
                        No Records Available
                    </td>
                </tr>
            `;

        }

        rows.forEach(row => {

            html += "<tr>";

            row.values.forEach(value => {
                html += "<td>" + escapeHTML(value) + "</td>";
            });

            const databaseModule = moduleMap[id];

            html += `
                <td>
                    <button
                        type="button"
                        class="deleteBtn"
                        data-module="${databaseModule}"
                        data-id="${escapeHTML(row.id)}">
                        Delete
                    </button>
                </td>
            `;

            html += "</tr>";

        });

        html += "</tbody>";

        $("#" + id + "Table").html(html);

    }


    // ==================================
    // 5. PURCHASE MANAGEMENT
    // ==================================

    function renderPurchases() {

        let rows = db.purchases.map(x => ({
            id: x.id,
            values: [
                x.date,
                x.supplier,
                x.item,
                x.qty + " " + x.unit,
                money(x.rate),
                money(x.total),
                money(x.paid),
                money(x.total - x.paid)
            ]
        }));

        renderTable("purchase", [
            "Date",
            "Supplier",
            "Item",
            "Quantity",
            "Rate",
            "Total",
            "Paid",
            "Remaining"
        ], rows);

    }

    $("#purchaseForm").submit(function (e) {

        e.preventDefault();

        let x = formData(this);

        x.qty = Number(x.qty);
        x.rate = Number(x.rate);
        x.paid = Number(x.paid || 0);

        x.total = x.qty * x.rate;

        if (x.paid > x.total) {
            alert("Paid amount cannot exceed purchase total.");
            return;
        }

        x.id = Date.now();

        db.purchases.push(x);

        save();

        this.reset();
        setDates();
        refresh();

        alert("Purchase saved successfully!");

    });


    // ==================================
    // 6. PRODUCTION / STOCK IN
    // ==================================

    function renderProduction() {

        let rows = db.production.map(x => ({
            id: x.id,
            values: [
                x.date,
                x.size,
                x.crates,
                x.size === "500ml" ? "12" : "6",
                x.remarks || "-"
            ]
        }));

        renderTable("production", [
            "Date",
            "Size",
            "Produced Crates",
            "Bottles Per Crate",
            "Remarks"
        ], rows);

    }

    $("#productionForm").submit(function (e) {

        e.preventDefault();

        let x = formData(this);

        x.crates = Number(x.crates);
        x.id = Date.now();

        db.production.push(x);

        save();

        this.reset();
        setDates();
        refresh();

        alert("Production added to stock!");

    });


    // ==================================
    // 7. STOCK CALCULATION
    // ==================================

    function getStock(size) {

        let production = db.production
            .filter(x => x.size === size)
            .reduce((sum, x) => sum + Number(x.crates || 0), 0);

        let sales = db.sales
            .filter(x => x.size === size)
            .reduce((sum, x) => sum + Number(x.crates || 0), 0);

        let samples = db.samples
            .filter(x => x.size === size)
            .reduce((sum, x) => sum + Number(x.crates || 0), 0);

        let damages = db.damages
            .filter(x => x.size === size)
            .reduce((sum, x) => sum + Number(x.crates || 0), 0);

        return production - sales - samples - damages;

    }


    // ==================================
    // 8. SALES MANAGEMENT
    // ==================================

    function renderSales() {

        let rows = db.sales.map(x => ({
            id: x.id,
            values: [
                x.date,
                x.invoice,
                x.customer,
                x.size,
                x.crates,
                x.bottles,
                money(x.total),
                money(x.cost),
                money(x.delivery),
                money(x.profit),
                money(x.received),
                money(x.balance),
                Number(x.balance || 0) === 0 ? "Paid" : "Pending"
            ]
        }));

        renderTable("sales", [
            "Date",
            "Invoice",
            "Customer",
            "Size",
            "Crates",
            "Bottles",
            "Sales",
            "Product Cost",
            "Delivery",
            "Profit",
            "Received",
            "Balance",
            "Status"
        ], rows);

    }

    $("#salesForm").submit(function (e) {

        e.preventDefault();

        let x = formData(this);

        x.crates = Number(x.crates);
        x.price = Number(x.price);
        x.cost = Number(x.cost || 0);
        x.delivery = Number(x.delivery || 0);
        x.received = Number(x.received || 0);

        if (x.crates > getStock(x.size)) {

            alert(
                "Insufficient stock! Available: " +
                getStock(x.size) + " crates."
            );

            return;
        }

        x.bottles = x.crates *
            (x.size === "500ml" ? 12 : 6);

        x.total = x.crates * x.price;

        x.productCost = x.crates * x.cost;

        x.profit = x.total -
            x.productCost -
            x.delivery;

        x.balance = x.total - x.received;

        if (x.received > x.total) {
            alert("Received amount cannot exceed total sales.");
            return;
        }

        x.id = Date.now();

        db.sales.push(x);

        save();

        this.reset();
        setDates();
        refresh();

        alert("Sale saved successfully!");

    });


    // ==================================
    // 9. EXPENSE MANAGEMENT
    // ==================================

    function renderExpenses() {

        let rows = db.expenses.map(x => ({
            id: x.id,
            values: [
                x.date,
                x.category,
                money(x.amount),
                x.description || "-"
            ]
        }));

        renderTable("expense", [
            "Date",
            "Category",
            "Amount",
            "Description"
        ], rows);

    }

    $("#expenseForm").submit(function (e) {

        e.preventDefault();

        let x = formData(this);

        x.amount = Number(x.amount);
        x.id = Date.now();

        db.expenses.push(x);

        save();

        this.reset();
        setDates();
        refresh();

        alert("Expense saved successfully!");

    });


    // ==================================
    // 10. PARTNERS LEDGER
    // ==================================

    function renderPartners() {

        let summary = {};

        db.partners.forEach(x => {

            if (!summary[x.partner]) {

                summary[x.partner] = {
                    deposit: 0,
                    withdraw: 0
                };

            }

            if (x.type === "deposit") {
                summary[x.partner].deposit += Number(x.amount || 0);
            } else {
                summary[x.partner].withdraw += Number(x.amount || 0);
            }

        });

        let html = `
            <thead>
                <tr>
                    <th>Partner</th>
                    <th>Total Given</th>
                    <th>Total Taken</th>
                    <th>Net Contribution</th>
                </tr>
            </thead>
            <tbody>
        `;

        Object.entries(summary).forEach(([name, x]) => {

            html += `
                <tr>
                    <td>${escapeHTML(name)}</td>
                    <td>${money(x.deposit)}</td>
                    <td>${money(x.withdraw)}</td>
                    <td>${money(x.deposit - x.withdraw)}</td>
                </tr>
            `;

        });

        if (!Object.keys(summary).length) {
            html += `
                <tr>
                    <td colspan="4">No Partner Records</td>
                </tr>
            `;
        }

        $("#partnerSummary").html(html + "</tbody>");

        let rows = db.partners.map(x => ({
            id: x.id,
            values: [
                x.date,
                x.partner,
                x.type === "deposit" ? "Investment" : "Withdrawal",
                money(x.amount),
                x.remarks || "-"
            ]
        }));

        renderTable("partner", [
            "Date",
            "Partner",
            "Transaction",
            "Amount",
            "Remarks"
        ], rows);

    }

    $("#partnerForm").submit(function (e) {

        e.preventDefault();

        let x = formData(this);

        x.amount = Number(x.amount);
        x.id = Date.now();

        db.partners.push(x);

        save();

        this.reset();
        setDates();
        refresh();

        alert("Partner transaction saved!");

    });


    // ==================================
    // 11. SAMPLE MANAGEMENT
    // ==================================

    function renderSamples() {

        let rows = db.samples.map(x => ({
            id: x.id,
            values: [
                x.date,
                x.customer,
                x.size,
                x.crates,
                x.remarks || "-"
            ]
        }));

        renderTable("sample", [
            "Date",
            "Customer",
            "Size",
            "Crates",
            "Purpose"
        ], rows);

    }

    $("#sampleForm").submit(function (e) {

        e.preventDefault();

        let x = formData(this);

        x.crates = Number(x.crates);

        if (x.crates > getStock(x.size)) {
            alert("Not enough stock for samples!");
            return;
        }

        x.id = Date.now();

        db.samples.push(x);

        save();

        this.reset();
        setDates();
        refresh();

        alert("Sample record saved!");

    });


    // ==================================
    // 12. DAMAGE MANAGEMENT
    // ==================================

    function renderDamages() {

        let rows = db.damages.map(x => ({
            id: x.id,
            values: [
                x.date,
                x.size,
                x.crates,
                x.reason
            ]
        }));

        renderTable("damage", [
            "Date",
            "Size",
            "Damaged Crates",
            "Reason"
        ], rows);

    }

    $("#damageForm").submit(function (e) {

        e.preventDefault();

        let x = formData(this);

        x.crates = Number(x.crates);

        if (x.crates > getStock(x.size)) {
            alert("Damage quantity cannot exceed available stock!");
            return;
        }

        x.id = Date.now();

        db.damages.push(x);

        save();

        this.reset();
        setDates();
        refresh();

        alert("Damage record saved!");

    });


    // ==================================
    // 13. DASHBOARD
    // ==================================

    let chart = null;

    function renderDashboard() {

        let sales = db.sales.reduce(
            (s, x) => s + Number(x.total || 0), 0
        );

        let purchase = db.purchases.reduce(
            (s, x) => s + Number(x.total || 0), 0
        );

        let expense = db.expenses.reduce(
            (s, x) => s + Number(x.amount || 0), 0
        );

        let profit = db.sales.reduce(
            (s, x) => s + Number(x.profit || 0), 0
        ) - expense;

        $("#dSales").text(money(sales));
        $("#dPurchase").text(money(purchase));
        $("#dExpense").text(money(expense));
        $("#dProfit").text(money(profit));

        $("#d500").text(getStock("500ml"));
        $("#d1500").text(getStock("1500ml"));

        $("#dSamples").text(
            db.samples.reduce(
                (s, x) => s + Number(x.crates || 0), 0
            )
        );

        $("#dDamages").text(
            db.damages.reduce(
                (s, x) => s + Number(x.crates || 0), 0
            )
        );

        let ctx = document.getElementById("businessChart");

        if (ctx && typeof Chart !== "undefined") {

            if (chart) {
                chart.destroy();
            }

            chart = new Chart(ctx, {

                type: "bar",

                data: {

                    labels: [
                        "Sales",
                        "Purchase",
                        "Expenses",
                        "Profit"
                    ],

                    datasets: [{
                        label: "Business Amount (RS)",

                        data: [
                            sales,
                            purchase,
                            expense,
                            profit
                        ],

                        backgroundColor: [
                            "#2785D8",
                            "#10A77B",
                            "#F0A33C",
                            "#7756C9"
                        ],

                        borderRadius: 7
                    }]

                },

                options: {

                    responsive: true,

                    plugins: {
                        legend: {
                            display: false
                        }
                    },

                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }

                }

            });

        }


        // RECENT ACTIVITIES

        let all = [];

        keys.forEach(key => {

            db[key].forEach(x => {

                all.push({

                    date: x.date || "",

                    module: key,

                    description:
                        x.customer ||
                        x.supplier ||
                        x.partner ||
                        x.category ||
                        x.item ||
                        x.size ||
                        "Business Record"

                });

            });

        });

        all.sort((a, b) =>
            String(b.date).localeCompare(String(a.date))
        );

        $("#recentActivity").html(

            all.slice(0, 8).map(x => `
                <p>
                    ${escapeHTML(x.date)} —
                    <b>${escapeHTML(x.module)}</b> —
                    ${escapeHTML(x.description)}
                </p>
            `).join("") || "No records available yet."

        );

    }


    // ==================================
    // 14. DAILY & MONTHLY REPORTS
    // ==================================

    $("#reportType").change(function () {

        let type = $(this).val();

        $("#reportDate").prop(
            "hidden",
            type !== "daily"
        );

        $("#reportMonth").prop(
            "hidden",
            type !== "monthly"
        );

    });

    $("#reportDate").val(today());
    $("#reportMonth").val(today().slice(0, 7));

    function showReport() {

        let type = $("#reportType").val();

        let selected = type === "daily"
            ? $("#reportDate").val()
            : $("#reportMonth").val();

        if (!selected) {
            alert("Please select a date or month.");
            return;
        }

        function filtered(key) {

            return db[key].filter(x => {

                return type === "daily"
                    ? x.date === selected
                    : String(x.date || "").startsWith(selected);

            });

        }

        let purchases = filtered("purchases");
        let production = filtered("production");
        let sales = filtered("sales");
        let expenses = filtered("expenses");
        let partners = filtered("partners");
        let samples = filtered("samples");
        let damages = filtered("damages");

        let sum = (arr, field) =>

            arr.reduce(
                (s, x) => s + Number(x[field] || 0),
                0
            );

        let totalSales = sum(sales, "total");
        let totalPurchase = sum(purchases, "total");
        let totalExpense = sum(expenses, "amount");
        let productCost = sum(sales, "productCost");
        let delivery = sum(sales, "delivery");

        let profit = totalSales -
            productCost -
            delivery -
            totalExpense;

        let deposit = partners
            .filter(x => x.type === "deposit")
            .reduce((s, x) => s + Number(x.amount || 0), 0);

        let withdraw = partners
            .filter(x => x.type === "withdraw")
            .reduce((s, x) => s + Number(x.amount || 0), 0);

        let values = [

            ["Total Purchase", money(totalPurchase)],

            ["Total Sales", money(totalSales)],

            ["Product Cost", money(productCost)],

            ["Delivery Expenses", money(delivery)],

            ["Other Expenses", money(totalExpense)],

            ["Net Profit / Loss", money(profit)],

            ["Amount Received", money(sum(sales, "received"))],

            ["Customer Balance", money(sum(sales, "balance"))],

            ["Supplier Balance", money(
                purchases.reduce(
                    (s, x) =>
                        s + Number(x.total || 0) - Number(x.paid || 0),
                    0
                )
            )],

            ["Partner Investment", money(deposit)],

            ["Partner Withdrawals", money(withdraw)],

            ["Production", sum(production, "crates") + " Crates"],

            ["Samples", sum(samples, "crates") + " Crates"],

            ["Damages", sum(damages, "crates") + " Crates"],

            [
                "500ml Sales",
                sum(
                    sales.filter(x => x.size === "500ml"),
                    "crates"
                ) + " Crates"
            ],

            [
                "1500ml Sales",
                sum(
                    sales.filter(x => x.size === "1500ml"),
                    "crates"
                ) + " Crates"
            ]

        ];

        $("#reportHeading").text(
            type === "daily"
                ? "Daily Report: " + selected
                : "Monthly Report: " + selected
        );

        let html = `<div class="reportGrid">`;

        values.forEach(x => {

            html += `
                <div class="reportItem">
                    <span>${escapeHTML(x[0])}</span>
                    <h3>${escapeHTML(x[1])}</h3>
                </div>
            `;

        });

        html += "</div>";

        $("#reportResult").html(html);

    }

    $("#generateReport").click(showReport);



    // ==========================================
    // 15. DELETE RECORDS - CATEGORY FIX
    // ==========================================

    $(document).on("click", ".deleteBtn", function (e) {

        e.preventDefault();

        const rawModule = this.getAttribute("data-module");
        const id = this.getAttribute("data-id");

        // Convert table names into database names
        const moduleAliases = {
            purchase: "purchases",
            expense: "expenses",
            production: "production",
            sales: "sales",
            partner: "partners",
            sample: "samples",
            damage: "damages"
        };

        const module = moduleAliases[rawModule] || rawModule;

        console.log("Original module:", rawModule);
        console.log("Correct database module:", module);
        console.log("Record ID:", id);

        if (!module || !keys.includes(module)) {
            alert("Invalid record category: " + rawModule);
            return;
        }

        if (!Array.isArray(db[module])) {
            alert("Database list not found: " + module);
            return;
        }

        const recordExists = db[module].some(record =>
            String(record.id) === String(id)
        );

        if (!recordExists) {
            alert("Record not found! ID: " + id);
            return;
        }

        if (!confirm("Are you sure you want to delete this record?")) {
            return;
        }

        db[module] = db[module].filter(record =>
            String(record.id) !== String(id)
        );

        save();
        refresh();

        alert("Record deleted successfully!");

    });



    // ==================================
    // 16. FULL DATA BACKUP
    // ==================================

    $("#exportData").click(function () {

        let backup = {

            application: "Water Business Management",

            backupDate: new Date().toISOString(),

            data: db

        };

        let file = new Blob(

            [JSON.stringify(backup, null, 2)],

            { type: "application/json" }

        );

        downloadFile(
            file,
            "Water_Business_Backup.json"
        );

    });


    // ==================================
    // 17. RESTORE BACKUP
    // ==================================

    $("#importData").click(function () {

        let file = $("#importFile")[0].files[0];

        if (!file) {

            alert("Please select a backup file.");

            return;

        }

        if (!confirm(
            "Restore backup? Current records will be replaced."
        )) {

            return;

        }

        let reader = new FileReader();

        reader.onload = function (e) {

            try {

                let backup = JSON.parse(e.target.result);

                let imported = backup.data || backup;

                if (!keys.every(key =>
                    Array.isArray(imported[key])
                )) {

                    throw new Error("Invalid backup");

                }

                keys.forEach(key => {

                    db[key] = imported[key];

                });

                save();

                refresh();

                alert("Backup restored successfully!");

            } catch (error) {

                console.error(error);

                alert("Invalid backup file!");

            }

        };

        reader.readAsText(file);

    });


    // ==================================
    // 18. DOWNLOAD FILE FUNCTION
    // ==================================

    function downloadFile(file, name) {

        let url = URL.createObjectURL(file);

        let a = document.createElement("a");

        a.href = url;

        a.download = name;

        document.body.appendChild(a);

        a.click();

        a.remove();

        URL.revokeObjectURL(url);

    }


    // ==================================
    // 19. CSV EXPORT
    // ==================================

    $("#exportCSV").click(function () {

        let module = $("#exportModule").val();

        let records = db[module];

        if (!Array.isArray(records) || !records.length) {

            alert("No records available!");

            return;

        }

        let headers = Object.keys(records[0]);

        let csv = [

            headers.join(","),

            ...records.map(x =>

                headers.map(h =>

                    '"' +
                    String(x[h] ?? "").replace(/"/g, '""') +
                    '"'

                ).join(",")

            )

        ].join("\n");

        let blob = new Blob(

            ["\uFEFF" + csv],

            { type: "text/csv;charset=utf-8" }

        );

        downloadFile(
            blob,
            module + "_records.csv"
        );

    });


    // ==================================
    // 20. REFRESH ALL SYSTEM DATA
    // ==================================

    function refresh() {

        renderPurchases();

        renderProduction();

        renderSales();

        renderExpenses();

        renderPartners();

        renderSamples();

        renderDamages();

        renderDashboard();

    }


    // ==================================
    // 21. INITIALIZE WEBSITE
    // ==================================

    setDates();

    refresh();

});
