// تسجيل دخول المسؤول عبر FastAPI، وليس مجرد التحقق المحلي.
const loginForm = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const errorMessage = document.getElementById("errorMessage");
const loginButton = loginForm.querySelector('button[type="submit"]');

QatraAPI.clearSession();
if (new URLSearchParams(location.search).get("expired") === "1") {
    errorMessage.textContent = "انتهت جلسة الدخول. يرجى تسجيل الدخول مجدداً.";
    errorMessage.hidden = false;
}

loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (loginButton.disabled) return;
    errorMessage.hidden = true;
    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
        errorMessage.textContent = "يرجى تعبئة جميع الحقول.";
        errorMessage.hidden = false;
        return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "جارٍ تسجيل الدخول…";
    try {
        await QatraAPI.login(username, password);
        passwordInput.value = "";
        window.location.replace("dashboard.html");
    } catch (error) {
        errorMessage.textContent = error.message;
        errorMessage.hidden = false;
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "تسجيل الدخول";
    }
});

const togglePassword = document.getElementById("togglePassword");
togglePassword.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    togglePassword.textContent = show ? "إخفاء" : "إظهار";
    togglePassword.setAttribute("aria-pressed", String(show));
});
