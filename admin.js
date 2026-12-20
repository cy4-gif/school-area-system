
/**************************************************
 * SCHOOL AREA SYSTEM
 * ADMIN LOGIN
 **************************************************/

const API_URL = "https://script.google.com/macros/s/AKfycbxwj1thWYn9DgKGWNtYEiempizdzz35QQFOqGk1dmtNTH0t5AE61Z8ZAeiEj2yZMPI8KQ/exec";

const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const buttonText = document.getElementById("buttonText");
const loginMessage = document.getElementById("loginMessage");

/**
 * แสดงข้อความ
 */
function showMessage(message, type) {
    loginMessage.textContent = message;
    loginMessage.className = "message " + type;
}

/**
 * เปิดใช้งานปุ่ม
 */
function setLoading(isLoading) {
    loginButton.disabled = isLoading;

    buttonText.textContent = isLoading
        ? "กำลังตรวจสอบ..."
        : "เข้าสู่ระบบ";
}

/**
 * ตรวจสอบการเข้าสู่ระบบ
 */
loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const username = document
        .getElementById("username")
        .value
        .trim();

    const password = document
        .getElementById("password")
        .value;

    if (!username || !password) {
        showMessage("กรุณากรอกชื่อผู้ใช้และรหัสผ่าน", "error");
        return;
    }

    setLoading(true);
    loginMessage.className = "message";

    try {

        const response = await fetch(API_URL, {
            method: "POST",

            headers: {
                "Content-Type": "text/plain;charset=utf-8"
            },

            body: JSON.stringify({
                action: "login",
                username: username,
                password: password
            }),

            redirect: "follow"
        });

        if (!response.ok) {
            throw new Error("ไม่สามารถเชื่อมต่อระบบได้");
        }

        const result = await response.json();

        if (!result.success) {
            showMessage(
                result.message || "เข้าสู่ระบบไม่สำเร็จ",
                "error"
            );

            return;
        }

        if (!result.token || !result.admin) {
            throw new Error("ข้อมูลการเข้าสู่ระบบไม่สมบูรณ์");
        }

        /*
         * เก็บ Token ไว้ใน Session Storage
         * จะถูกลบเมื่อปิดแท็บเบราว์เซอร์
         */
        sessionStorage.setItem(
            "school_admin_token",
            result.token
        );

        sessionStorage.setItem(
            "school_admin_info",
            JSON.stringify(result.admin)
        );

        showMessage("เข้าสู่ระบบสำเร็จ กำลังเข้าสู่หน้าผู้ดูแล...", "success");

        /*
         * หน้าผู้ดูแลจะสร้างในขั้นตอนถัดไป
         */
        setTimeout(function() {
            window.location.href = "dashboard.html";
        }, 1000);

    } catch (error) {

        console.error("Admin Login Error:", error);

        showMessage(
            "เชื่อมต่อระบบไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตหรือ API URL",
            "error"
        );

    } finally {

        setLoading(false);

    }

});
