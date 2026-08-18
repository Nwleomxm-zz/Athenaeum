/* ============================================================
   Athenaeum — Auth page logic (index.html)
   ============================================================ */

(async function () {
  // If already logged in (server session), skip straight to the right dashboard.
  try {
    const existing = await Auth.me();
    if (existing) {
      window.location.href = existing.role === "admin" ? "admin.html" : "student.html";
      return;
    }
  } catch (e) {
    /* not logged in — continue to show the auth forms */
  }

  const tabs = document.querySelectorAll(".auth-tab");
  const views = {
    login: document.getElementById("view-login"),
    register: document.getElementById("view-register"),
  };
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      Object.values(views).forEach((v) => v.classList.remove("active"));
      tab.classList.add("active");
      views[tab.dataset.tab].classList.add("active");
    });
  });

  function showError(el, message) {
    el.textContent = message;
    el.classList.add("show");
  }
  function hideError(el) {
    el.classList.remove("show");
    el.textContent = "";
  }

  /* ---------------- Login ---------------- */
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideError(loginError);

    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;

    if (!username || !password) {
      showError(loginError, "Please enter both a username and password.");
      return;
    }

    const submitBtn = loginForm.querySelector("button[type=submit]");
    submitBtn.disabled = true;
    try {
      const user = await Auth.login(username, password);
      window.location.href = user.role === "admin" ? "admin.html" : "student.html";
    } catch (err) {
      showError(loginError, err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });

  /* ---------------- Register ---------------- */
  const registerForm = document.getElementById("register-form");
  const registerError = document.getElementById("register-error");
  const registerSuccess = document.getElementById("register-success");

  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideError(registerError);
    registerSuccess.classList.remove("show");

    const fullname = document.getElementById("reg-fullname").value.trim();
    const studentId = document.getElementById("reg-studentid").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const username = document.getElementById("reg-username").value.trim();
    const password = document.getElementById("reg-password").value;

    if (!fullname || !studentId || !email || !username || !password) {
      showError(registerError, "All fields are required.");
      return;
    }
    if (password.length < 4) {
      showError(registerError, "Password must be at least 4 characters.");
      return;
    }

    const submitBtn = registerForm.querySelector("button[type=submit]");
    submitBtn.disabled = true;
    try {
      await Auth.register({ fullname, studentId, email, username, password });

      registerSuccess.textContent = "Account created! You can now log in.";
      registerSuccess.classList.add("show");
      registerForm.reset();

      setTimeout(() => {
        document.querySelector('.auth-tab[data-tab="login"]').click();
        document.getElementById("login-username").value = username;
      }, 900);
    } catch (err) {
      showError(registerError, err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });
})();
