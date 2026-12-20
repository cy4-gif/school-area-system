
// ==========================================
// SCHOOL AREA SYSTEM
// ADMIN MANAGEMENT - VERSION 1.0
// ==========================================

// URL ของ Google Apps Script Web App
const API_URL = "https://script.google.com/macros/s/AKfycbxwj1thWYn9DgKGWNtYEiempizdzz35QQFOqGk1dmtNTH0t5AE61Z8ZAeiEj2yZMPI8KQ/exec";

// ==========================================
// ELEMENTS
// ==========================================

const adminToken = sessionStorage.getItem("school_admin_token");

const adminTableBody = document.getElementById("adminTableBody");
const adminCount = document.getElementById("adminCount");

const passwordForm = document.getElementById("passwordForm");
const currentPasswordInput = document.getElementById("currentPassword");
const newPasswordInput = document.getElementById("newPassword");
const confirmPasswordInput = document.getElementById("confirmPassword");
const passwordMessage = document.getElementById("passwordMessage");
const changePasswordButton = document.getElementById("changePasswordButton");

const sidebarAdminName = document.getElementById("sidebarAdminName");
const welcomeName = document.getElementById("welcomeName");

const refreshButton = document.getElementById("refreshButton");
const logoutButton = document.getElementById("logoutButton");

const menuToggle = document.getElementById("menuToggle");
const sidebarOverlay = document.getElementById("sidebarOverlay");

// ==========================================
// API CONNECTION
// ==========================================

async function postAPI(data) {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        throw new Error("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    }

    const result = await response.json();

    if (result.success === false) {
        throw new Error(result.message || "เกิดข้อผิดพลาดจากเซิร์ฟเวอร์");
    }

    return result;
}

// ==========================================
// GET RESPONSE DATA
// ==========================================

function getResponseData(result) {
    return result.data || result.result || result;
}

// ==========================================
// VERIFY ADMIN SESSION
// ==========================================

async function verifyAdmin() {
    if (!adminToken) {
        window.location.href = "admin.html";
        return false;
    }

    try {
        const result = await postAPI({
            action: "verify",
            token: adminToken
        });

        if (!result.success) {
            throw new Error("เซสชันหมดอายุ");
        }

        const data = getResponseData(result);

        const admin =
            data.admin ||
            result.admin ||
            data;

        const fullname =
            admin.fullname ||
            admin.name ||
            "ผู้ดูแลระบบ";

        if (sidebarAdminName) {
            sidebarAdminName.textContent = fullname;
        }

        if (welcomeName) {
            welcomeName.textContent = fullname;
        }

        return true;

    } catch (error) {
        alert("กรุณาเข้าสู่ระบบใหม่อีกครั้ง");

        sessionStorage.removeItem("school_admin_token");
        sessionStorage.removeItem("school_admin_info");

        window.location.href = "admin.html";
        return false;
    }
}

// ==========================================
// LOAD ADMIN DIRECTORY
// ==========================================

async function loadAdminDirectory() {
    if (!adminTableBody) return;

    adminTableBody.replaceChildren();

    const loadingRow = document.createElement("tr");
    const loadingCell = document.createElement("td");

    loadingCell.colSpan = 6;
    loadingCell.className = "empty-message";
    loadingCell.textContent = "กำลังโหลดข้อมูลบัญชีผู้ดูแล...";

    loadingRow.appendChild(loadingCell);
    adminTableBody.appendChild(loadingRow);

    try {
        const result = await postAPI({
            action: "admins",
            token: adminToken
        });

        if (!result.success) {
            throw new Error(result.message || "ไม่สามารถโหลดข้อมูลได้");
        }

        const data = getResponseData(result);

        const admins = Array.isArray(data)
            ? data
            : (
                data.admins ||
                data.accounts ||
                result.admins ||
                []
            );

        displayAdminDirectory(admins);

    } catch (error) {
        adminTableBody.replaceChildren();

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.className = "empty-message";
        cell.textContent = error.message || "เกิดข้อผิดพลาดในการโหลดข้อมูล";

        row.appendChild(cell);
        adminTableBody.appendChild(row);

        if (adminCount) {
            adminCount.textContent = "0";
        }
    }
}

// ==========================================
// DISPLAY ADMIN DIRECTORY
// ==========================================

function displayAdminDirectory(admins) {
    if (!adminTableBody) return;

    adminTableBody.replaceChildren();

    if (adminCount) {
        adminCount.textContent = admins.length;
    }

    if (admins.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.className = "empty-message";
        cell.textContent = "ยังไม่มีข้อมูลบัญชีผู้ดูแล";

        row.appendChild(cell);
        adminTableBody.appendChild(row);

        return;
    }

    admins.forEach((admin, index) => {
        const row = document.createElement("tr");

        // ลำดับ
        addTableCell(row, index + 1);

        // ชื่อผู้ดูแล
        addTableCell(
            row,
            admin.fullname || "-"
        );

        // ชื่อผู้ใช้
        addTableCell(
            row,
            admin.username || "-"
        );

        // บทบาท
        addTableCell(
            row,
            getRoleName(admin.role)
        );

        // สถานะ
        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");

        const isActive =
            String(admin.status || "").toLowerCase() === "active";

        statusBadge.className = isActive
            ? "status-badge status-active"
            : "status-badge status-inactive";

        statusBadge.textContent = isActive
            ? "ใช้งาน"
            : "ระงับ";

        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);

        // วันที่สร้างบัญชี
        addTableCell(
            row,
            formatDate(admin.created_at)
        );

        adminTableBody.appendChild(row);
    });
}

// ==========================================
// CREATE TABLE CELL
// ==========================================

function addTableCell(row, value) {
    const cell = document.createElement("td");

    cell.textContent = value ?? "-";

    row.appendChild(cell);
}

// ==========================================
// ROLE NAME
// ==========================================

function getRoleName(role) {
    const roles = {
        admin: "ผู้ดูแลระบบ",
        superadmin: "ผู้ดูแลหลัก",
        staff: "เจ้าหน้าที่"
    };

    return roles[String(role || "").toLowerCase()] || role || "-";
}

// ==========================================
// FORMAT DATE
// ==========================================

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleString("th-TH", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

// ==========================================
// PASSWORD MESSAGE
// ==========================================

function showPasswordMessage(message, type) {
    if (!passwordMessage) return;

    passwordMessage.textContent = message;
    passwordMessage.className = "password-message " + type;
}

function clearPasswordMessage() {
    if (!passwordMessage) return;

    passwordMessage.textContent = "";
    passwordMessage.className = "password-message";
}

// ==========================================
// CHANGE OWN PASSWORD
// ==========================================

if (passwordForm) {
    passwordForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        clearPasswordMessage();

        const currentPassword = currentPasswordInput.value.trim();
        const newPassword = newPasswordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        // ตรวจสอบช่องว่าง
        if (!currentPassword || !newPassword || !confirmPassword) {
            showPasswordMessage(
                "กรุณากรอกข้อมูลให้ครบทุกช่อง",
                "error"
            );
            return;
        }

        // ตรวจสอบความยาวรหัสผ่าน
        if (newPassword.length < 8) {
            showPasswordMessage(
                "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร",
                "error"
            );
            return;
        }

        // ตรวจสอบรหัสผ่านใหม่
        if (newPassword !== confirmPassword) {
            showPasswordMessage(
                "รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน",
                "error"
            );
            return;
        }

        // ตรวจสอบไม่ให้ใช้รหัสผ่านเดิม
        if (newPassword === currentPassword) {
            showPasswordMessage(
                "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม",
                "error"
            );
            return;
        }

        if (changePasswordButton) {
            changePasswordButton.disabled = true;
            changePasswordButton.textContent = "กำลังเปลี่ยนรหัสผ่าน...";
        }

        try {
            const result = await postAPI({
                action: "changePassword",
                token: adminToken,
                currentPassword: currentPassword,
                newPassword: newPassword
            });

            if (!result.success) {
                throw new Error(
                    result.message || "ไม่สามารถเปลี่ยนรหัสผ่านได้"
                );
            }

            showPasswordMessage(
                "เปลี่ยนรหัสผ่านสำเร็จ กำลังออกจากระบบเพื่อให้เข้าสู่ระบบใหม่",
                "success"
            );

            passwordForm.reset();

            // เซิร์ฟเวอร์ยกเลิก token ปัจจุบันหลังเปลี่ยนรหัสผ่าน
            sessionStorage.removeItem("school_admin_token");
            sessionStorage.removeItem("school_admin_info");

            setTimeout(function () {
                window.location.href = "admin.html";
            }, 2000);

        } catch (error) {
            showPasswordMessage(
                error.message || "เกิดข้อผิดพลาด กรุณาลองใหม่",
                "error"
            );

            if (changePasswordButton) {
                changePasswordButton.disabled = false;
                changePasswordButton.textContent = "เปลี่ยนรหัสผ่าน";
            }
        }
    });
}

// ==========================================
// REFRESH ADMIN DIRECTORY
// ==========================================

if (refreshButton) {
    refreshButton.addEventListener("click", function () {
        loadAdminDirectory();
    });
}

// ==========================================
// LOGOUT
// ==========================================

if (logoutButton) {
    logoutButton.addEventListener("click", async function () {
        const confirmed = confirm("ต้องการออกจากระบบใช่หรือไม่?");

        if (!confirmed) return;

        try {
            await postAPI({
                action: "logout",
                token: adminToken
            });
        } catch (error) {
            // ล้างข้อมูลในเครื่องแม้เซิร์ฟเวอร์ไม่ตอบกลับ
        }

        sessionStorage.removeItem("school_admin_token");
        sessionStorage.removeItem("school_admin_info");

        window.location.href = "admin.html";
    });
}

// ==========================================
// MOBILE SIDEBAR
// ==========================================

function closeSidebar() {
    const sidebar = document.querySelector(".sidebar");

    if (sidebar) {
        sidebar.classList.remove("active");
    }

    if (sidebarOverlay) {
        sidebarOverlay.classList.remove("active");
    }
}

if (menuToggle) {
    menuToggle.addEventListener("click", function () {
        const sidebar = document.querySelector(".sidebar");

        if (!sidebar) return;

        sidebar.classList.toggle("active");

        if (sidebarOverlay) {
            sidebarOverlay.classList.toggle("active");
        }
    });
}

if (sidebarOverlay) {
    sidebarOverlay.addEventListener("click", closeSidebar);
}

// ==========================================
// START SYSTEM
// ==========================================

async function startAdminManagement() {
    const isValid = await verifyAdmin();

    if (!isValid) return;

    await loadAdminDirectory();
}

startAdminManagement();
