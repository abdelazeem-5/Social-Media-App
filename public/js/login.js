const API_BASE_URL = "http://localhost:3000";

const form = document.getElementById("loginForm");
const emailLabel = document.getElementById("emailLabel");
const emailInput = document.getElementById("email");
const passwordLabel = document.getElementById("passwordLabel");
const passwordInput = document.getElementById("password");
const otpLabel = document.getElementById("otpLabel");
const otpInput = document.getElementById("otp");
const errorEl = document.getElementById("error");
const button = document.getElementById("loginBtn");

let loginChallengeId = null;
let loginChallengeExpiresAt = 0;
let refreshInFlight = null;

function showMessage(message, isError = false) {
  errorEl.textContent = message;
  errorEl.className = isError ? "error" : "muted";
}

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function refreshSession() {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/refresh-token`, {
          method: "POST",
          credentials: "include",
        });
        const body = await readJson(response);
        return response.ok && body?.success === true;
      } catch {
        return false;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

async function checkExistingSession() {
  try {
    let response = await fetch(`${API_BASE_URL}/api/user/profile`, {
      credentials: "include",
    });
    let body = await readJson(response);

    if (response.status === 401 && await refreshSession()) {
      response = await fetch(`${API_BASE_URL}/api/user/profile`, {
        credentials: "include",
      });
      body = await readJson(response);
    }

    if (response.ok && body?.success === true && body.data) {
      window.location.replace("./chat.html");
      return;
    }

    if (response.status !== 401) {
      showMessage("Could not check the current session. You can still sign in.", true);
    }
  } catch {
    showMessage("Could not reach the server. You can still try to sign in.", true);
  }
}

function showOtpStep(challenge) {
  loginChallengeId = challenge.challengeId;
  loginChallengeExpiresAt = Date.now() + challenge.expiresIn * 1000;

  emailLabel.hidden = true;
  passwordLabel.hidden = true;
  emailInput.hidden = true;
  passwordInput.hidden = true;
  emailInput.disabled = true;
  passwordInput.disabled = true;
  otpLabel.hidden = false;
  otpInput.hidden = false;
  otpInput.disabled = false;
  button.textContent = "Verify Code";
  otpInput.focus();

  const expiryMinutes = Math.ceil(challenge.expiresIn / 60);
  showMessage(`A verification code was sent. It expires in ${expiryMinutes} minutes.`);
}

function returnToCredentials() {
  loginChallengeId = null;
  loginChallengeExpiresAt = 0;
  otpInput.value = "";
  otpInput.disabled = true;
  otpLabel.hidden = true;
  otpInput.hidden = true;
  emailLabel.hidden = false;
  passwordLabel.hidden = false;
  emailInput.hidden = false;
  passwordInput.hidden = false;
  emailInput.disabled = false;
  passwordInput.disabled = false;
  button.textContent = "Login";
  showMessage("");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("");
  button.disabled = true;

  try {
    if (!loginChallengeId) {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailInput.value.trim(),
          password: passwordInput.value,
        }),
      });
      const body = await readJson(response);

      if (!response.ok || body?.success !== true) {
        throw new Error(body?.message || "Login failed.");
      }

      const challenge = body.data;
      if (
        typeof challenge?.challengeId !== "string" ||
        !Number.isFinite(challenge.expiresIn) ||
        challenge.expiresIn <= 0
      ) {
        throw new Error("The server returned an invalid login challenge.");
      }

      passwordInput.value = "";
      showOtpStep(challenge);
      return;
    }

    if (Date.now() >= loginChallengeExpiresAt) {
      returnToCredentials();
      showMessage("The verification code expired. Please sign in again.", true);
      return;
    }

    const response = await fetch(`${API_BASE_URL}/api/auth/verify-login-otp`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        challengeId: loginChallengeId,
        otp: otpInput.value.trim(),
      }),
    });
    const body = await readJson(response);

    if (!response.ok || body?.success !== true) {
      throw new Error(body?.message || "Login verification failed.");
    }

    // Tokens are delivered only as HttpOnly cookies and are never read by this script.
    window.location.assign("./chat.html");
  } catch (error) {
    showMessage(error instanceof Error ? error.message : "Login failed.", true);
  } finally {
    button.disabled = false;
  }
});

void checkExistingSession();
