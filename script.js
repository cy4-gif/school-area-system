/**************************************************
 * SCHOOL AREA SYSTEM
 * FRONTEND API CONNECTION
 * VERSION 2.1
 **************************************************/

// URL ของ Google Apps Script Web App VERSION 6.0
const API_URL = "https://script.google.com/macros/s/AKfycbxwj1thWYn9DgKGWNtYEiempizdzz35QQFOqGk1dmtNTH0t5AE61Z8ZAeiEj2yZMPI8KQ/exec";

// เก็บข้อมูลพื้นที่ทั้งหมด
let allAreas = [];

// สถานะการเชื่อมต่อ
let isLoading = false;


/**************************************************
 * 1. START SYSTEM
 **************************************************/

document.addEventListener("DOMContentLoaded", () => {
  showCurrentDate();
  setupNavigation();
  setupSearch();
  setupButtons();
  setupMobileMenu();
  loadAreas();
});


/**************************************************
 * 2. SHOW CURRENT DATE
 **************************************************/

function showCurrentDate() {
  const dateElement = document.getElementById("currentDate");

  if (!dateElement) return;

  dateElement.textContent = new Date().toLocaleDateString("th-TH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}


/**************************************************
 * 3. NAVIGATION
 **************************************************/

function setupNavigation() {
  const navItems = document.querySelectorAll("[data-page]");

  navItems.forEach(item => {
    item.addEventListener("click", () => {
      const page = item.dataset.page;
      showPage(page);

      navItems.forEach(nav => nav.classList.remove("active"));
      item.classList.add("active");

      const sidebar = document.getElementById("sidebar");
      if (sidebar) sidebar.classList.remove("show");
    });
  });
}


function showPage(page) {
  const dashboardPage = document.getElementById("dashboardPage");
  const areasPage = document.getElementById("areasPage");
  const pageTitle = document.getElementById("pageTitle");

  if (dashboardPage) {
    dashboardPage.style.display =
      page === "dashboard" ? "block" : "none";
  }

  if (areasPage) {
    areasPage.style.display =
      page === "areas" ? "block" : "none";
  }

  if (pageTitle) {
    pageTitle.textContent =
      page === "areas"
        ? "ตรวจสอบเขตพื้นที่"
        : "ภาพรวมระบบ";
  }
}


/**************************************************
 * 4. MOBILE MENU
 **************************************************/

function setupMobileMenu() {
  const mobileMenu = document.getElementById("mobileMenu");
  const sidebar = document.getElementById("sidebar");

  if (!mobileMenu || !sidebar) return;

  mobileMenu.addEventListener("click", () => {
    sidebar.classList.toggle("show");
  });
}


/**************************************************
 * 5. BUTTONS
 **************************************************/

function setupButtons() {
  const refreshButton = document.getElementById("refreshButton");

  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      loadAreas();
    });
  }
}


/**************************************************
 * 6. SEARCH
 **************************************************/

function setupSearch() {
  const searchInput = document.getElementById("searchInput");
  const areaSearchInput = document.getElementById("areaSearchInput");

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      renderTable(searchInput.value);
    });
  }

  if (areaSearchInput) {
    areaSearchInput.addEventListener("input", () => {
      renderAreaCards(areaSearchInput.value);
    });
  }
}


/**************************************************
 * 7. LOAD DATA FROM GOOGLE SHEETS
 **************************************************/

async function loadAreas() {
  if (isLoading) return;

  isLoading = true;
  showToast("กำลังเชื่อมต่อ Google Sheets...", "info");

  try {
    // ใช้ action=today เพื่อรับสถานะตรวจล่าสุดของวันนี้จาก AreaChecks
    const response = await fetch(API_URL + "?action=today", {
      method: "GET",
      cache: "no-store"
    });

    if (!response.ok) throw new Error("ไม่สามารถเรียก API ได้");

    const result = await response.json();
    if (!result.success) throw new Error(result.message || "เกิดข้อผิดพลาดจาก API");

    allAreas = Array.isArray(result.data) ? result.data : [];
    updateDashboard(result);
    renderTable();
    renderAreaCards();
    showToast("เชื่อมต่อ Google Sheets สำเร็จ", "success");

  } catch (error) {
    console.error("API ERROR:", error);
    allAreas = [];
    updateDashboard();
    renderTable();
    renderAreaCards();
    showToast("เชื่อมต่อข้อมูลไม่สำเร็จ: " + error.message, "error");

  } finally {
    isLoading = false;
  }
}

/**************************************************
 * 8. GET AREA STATUS
 **************************************************/

function getAreaStatus(area) {
  const status = String(area.today_status || "not_checked").trim().toLowerCase();
  if (status === "completed") return "completed";
  if (status === "pending") return "pending";
  return "unchecked";
}


function getStatusText(status) {
  switch (status) {
    case "completed":
      return "เรียบร้อย";

    case "pending":
      return "ต้องปรับปรุง";

    default:
      return "ยังไม่ตรวจสอบ";
  }
}


/**************************************************
 * 9. UPDATE DASHBOARD STATISTICS
 **************************************************/

function updateDashboard(summary = null) {
  const total = summary && Number.isFinite(Number(summary.total_areas))
    ? Number(summary.total_areas) : allAreas.length;
  const completed = summary && Number.isFinite(Number(summary.completed_areas))
    ? Number(summary.completed_areas)
    : allAreas.filter(area => getAreaStatus(area) === "completed").length;
  const pending = summary && Number.isFinite(Number(summary.pending_areas))
    ? Number(summary.pending_areas)
    : allAreas.filter(area => getAreaStatus(area) === "pending").length;
  const unchecked = summary && Number.isFinite(Number(summary.not_checked_areas))
    ? Number(summary.not_checked_areas)
    : allAreas.filter(area => getAreaStatus(area) === "unchecked").length;

  setText("totalAreas", total);
  setText("completedAreas", completed);
  setText("pendingAreas", pending);
  setText("uncheckedAreas", unchecked);
}


function setText(id, value) {
  const element = document.getElementById(id);

  if (element) {
    element.textContent = value;
  }
}


/**************************************************
 * 10. RENDER DASHBOARD TABLE
 **************************************************/

function renderTable(keyword = "") {
  const tableBody = document.getElementById("areaTableBody");
  const tableCount = document.getElementById("tableCount");

  if (!tableBody) return;

  tableBody.replaceChildren();

  const search = String(keyword).trim().toLowerCase();

  const filteredAreas = allAreas.filter(area => {
    const name = String(area.area_name || "").toLowerCase();
    const room = String(area.responsible_room || "").toLowerCase();
    const description = String(area.description || "").toLowerCase();

    return (
      name.includes(search) ||
      room.includes(search) ||
      description.includes(search)
    );
  });

  if (tableCount) {
    tableCount.textContent = filteredAreas.length;
  }

  if (filteredAreas.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 5;
    cell.className = "empty-state";
    cell.textContent = allAreas.length === 0
      ? "ยังไม่มีข้อมูลพื้นที่ในระบบ"
      : "ไม่พบพื้นที่ที่ค้นหา";

    row.appendChild(cell);
    tableBody.appendChild(row);
    return;
  }

  filteredAreas.forEach((area, index) => {
    const row = document.createElement("tr");
    const status = getAreaStatus(area);

    const values = [
      index + 1,
      area.area_name || "-",
      area.responsible_room || "-",
      getStatusText(status)
    ];

    values.forEach((value, cellIndex) => {
      const cell = document.createElement("td");

      if (cellIndex === 3) {
        const badge = document.createElement("span");
        badge.className = "status-badge " + status;
        badge.textContent = value;
        cell.appendChild(badge);
      } else {
        cell.textContent = value;
      }

      row.appendChild(cell);
    });

    tableBody.appendChild(row);
  });
}


/**************************************************
 * 11. RENDER AREA CARDS
 **************************************************/

function renderAreaCards(keyword = "") {
  const container = document.getElementById("areaCards");

  if (!container) return;

  container.replaceChildren();

  const search = String(keyword).trim().toLowerCase();

  const filteredAreas = allAreas.filter(area => {
    const name = String(area.area_name || "").toLowerCase();
    const room = String(area.responsible_room || "").toLowerCase();
    const description = String(area.description || "").toLowerCase();

    return (
      name.includes(search) ||
      room.includes(search) ||
      description.includes(search)
    );
  });

  if (filteredAreas.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = allAreas.length === 0
      ? "ยังไม่มีข้อมูลพื้นที่ในระบบ"
      : "ไม่พบพื้นที่ที่ค้นหา";

    container.appendChild(empty);
    return;
  }

  filteredAreas.forEach(area => {
    const status = getAreaStatus(area);

    const card = document.createElement("div");
    card.className = "area-card";

    const heading = document.createElement("h3");
    heading.textContent = area.area_name || "ไม่มีชื่อพื้นที่";

    const description = document.createElement("p");
    description.textContent = area.description || "ไม่มีรายละเอียด";

    const room = document.createElement("p");
    room.textContent =
      "ห้องรับผิดชอบ: " + (area.responsible_room || "-");

    const badge = document.createElement("span");
    badge.className = "status-badge " + status;
    badge.textContent = getStatusText(status);

    card.appendChild(heading);
    card.appendChild(description);
    card.appendChild(room);
    card.appendChild(badge);

    container.appendChild(card);
  });
}


/**************************************************
 * 12. TOAST NOTIFICATION
 **************************************************/

function showToast(message, type = "info") {
  const toast = document.getElementById("toast");

  if (!toast) return;

  toast.textContent = message;
  toast.className = "toast show " + type;

  if (showToast.timeout) {
    clearTimeout(showToast.timeout);
  }

  showToast.timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 3500);
}


/**************************************************
 * 13. CONSOLE INFORMATION
 **************************************************/

console.log("SCHOOL AREA SYSTEM");
console.log("Frontend Version: 2.1");
console.log("Google Sheets API: Version 6.0");