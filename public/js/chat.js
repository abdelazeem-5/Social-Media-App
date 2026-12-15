const API_BASE_URL = "http://localhost:3000";

const state = {
    friends: [],
    groups: [],
    active: null,
    unread: {},
};

const keyOf = (type, id) => `${type}:${id}`;
const $ = (id) => document.getElementById(id);
const friendsList = $("friendsList");
const groupsList = $("groupsList");
const messagesEl = $("messages");
const form = $("messageForm");
const input = $("messageInput");
const typingEl = $("typing");
const chatTitle = $("chatTitle");
const meName = $("meName");
const logoutButton = $("logoutBtn");
const connStatus = $("connStatus");

let me = null;
let socket = null;
let redirectingToLogin = false;
let logoutInProgress = false;
let refreshGeneration = 0;
let refreshInFlight = null;
let lastRefreshOutcome = null;

class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

function showPageMessage(message, isError = false) {
    typingEl.textContent = message;
    typingEl.className = isError ? "error" : "muted";
}

function setStatus(online) {
    connStatus.textContent = online ? "online" : "offline";
    connStatus.className = `status ${online ? "online" : "offline"}`;
}

async function readJson(response) {
    try {
        return await response.json();
    } catch {
        return null;
    }
}

function redirectToLogin() {
    if (redirectingToLogin) return;
    redirectingToLogin = true;
    socket?.disconnect();
    window.location.replace("./index.html");
}

function refreshSession(observedGeneration) {
    if (refreshInFlight) return refreshInFlight;

    if (lastRefreshOutcome && lastRefreshOutcome.generation > observedGeneration) {
        return Promise.resolve(lastRefreshOutcome.result);
    }

    const generation = ++refreshGeneration;
    refreshInFlight = (async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/auth/refresh-token`, {
                method: "POST",
                credentials: "include",
            });

            if (response.status === 401) return "unauthorized";
            if (!response.ok) return "unavailable";

            const body = await readJson(response);
            return body?.success === true ? "refreshed" : "unavailable";
        } catch {
            return "unavailable";
        }
    })().then((result) => {
        lastRefreshOutcome = { generation, result };
        return result;
    }).finally(() => {
        refreshInFlight = null;
    });

    return refreshInFlight;
}

async function sendApiRequest(path, options) {
    return fetch(`${API_BASE_URL}${path}`, {
        ...options,
        credentials: "include",
        headers: { ...(options?.headers ?? {}) },
    });
}

async function api(path, options = {}) {
    const observedRefreshGeneration = refreshGeneration;
    let response = await sendApiRequest(path, options);

    if (response.status === 401) {
        const refreshResult = await refreshSession(observedRefreshGeneration);

        if (refreshResult === "unauthorized") {
            redirectToLogin();
            throw new ApiError("Your session has expired. Please sign in again.", 401);
        }

        if (refreshResult !== "refreshed") {
            throw new ApiError("The session could not be refreshed. Please try again.", 503);
        }

        response = await sendApiRequest(path, options);
        if (response.status === 401) {
            redirectToLogin();
            throw new ApiError("Your session is no longer valid. Please sign in again.", 401);
        }
    }

    const body = await readJson(response);
    if (!response.ok || body?.success === false) {
        throw new ApiError(
            body?.message || `Request failed (${response.status}).`,
            response.status
        );
    }

    return body;
}

function normalizeProfile(profile) {
    const id = profile?._id ?? profile?.id;
    if (typeof id !== "string" || typeof profile?.userName !== "string") {
        throw new Error("The profile response is incomplete.");
    }

    return { id, userName: profile.userName };
}

function normalizeFriend(entry) {
    const user = entry?.friendId;
    const id = user?._id ?? user?.id;
    if (typeof id !== "string" || typeof user?.userName !== "string") return null;

    return { id, userName: user.userName, online: false };
}

function normalizeGroup(group) {
    const id = group?._id ?? group?.id;
    if (typeof id !== "string" || typeof group?.name !== "string") return null;

    return {
        id,
        name: group.name,
        membersCount: Array.isArray(group.users) ? group.users.length : 0,
    };
}

function renderLists() {
    friendsList.innerHTML = "";
    state.friends.forEach((friend) => {
        const li = document.createElement("li");
        li.className = state.active?.type === "private" && state.active.id === friend.id ? "active" : "";
        li.innerHTML = '<span class="dot"></span><span class="name"></span><span class="badge"></span>';
        li.querySelector(".dot").classList.toggle("on", friend.online);
        li.querySelector(".name").textContent = friend.userName;
        li.querySelector(".badge").textContent = state.unread[keyOf("private", friend.id)] || "";
        li.onclick = () => openChat("private", friend.id, friend.userName);
        friendsList.appendChild(li);
    });

    groupsList.innerHTML = "";
    state.groups.forEach((group) => {
        const li = document.createElement("li");
        li.className = state.active?.type === "group" && state.active.id === group.id ? "active" : "";
        li.innerHTML = '<span class="group-icon">#</span><span class="name"></span><span class="badge"></span>';
        li.querySelector(".name").textContent = `${group.name} (${group.membersCount})`;
        li.querySelector(".badge").textContent = state.unread[keyOf("group", group.id)] || "";
        li.onclick = () => openChat("group", group.id, group.name);
        groupsList.appendChild(li);
    });
}

function appendMessage(message) {
    if (!me || !message?.from) return;

    const div = document.createElement("div");
    const senderId = message.from._id ?? message.from.id;
    const mine = senderId === me.id;
    div.className = `msg ${mine ? "mine" : ""}`;

    const meta = document.createElement("div");
    meta.className = "meta";
    const time = new Date(message.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
    });
    meta.textContent = mine ? time : `${message.from.userName} · ${time}`;

    const text = document.createElement("div");
    text.textContent = message.text;

    div.append(meta, text);
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function openChat(type, id, name) {
    state.active = { type, id, name };
    state.unread[keyOf(type, id)] = 0;
    chatTitle.textContent = type === "group" ? `# ${name}` : name;
    showPageMessage("");
    form.hidden = false;
    renderLists();
    messagesEl.innerHTML = "";

    try {
        const response = await api(`/api/message/${type}/${id}`);
        const history = response?.data;
        if (!Array.isArray(history)) {
            throw new Error("Message history is not available yet.");
        }
        history.forEach(appendMessage);
        input.focus();
    } catch (error) {
        if (!redirectingToLogin) {
            showPageMessage(error instanceof Error ? error.message : "Could not load this conversation.", true);
        }
    }
}

function handleIncoming(type, message) {
    if (!me || !message?.from) return;

    const senderId = message.from._id ?? message.from.id;
    const chatId = type === "group"
        ? message.to
        : senderId === me.id ? message.to : senderId;

    if (state.active?.type === type && state.active.id === chatId) {
        appendMessage(message);
        showPageMessage("");
    } else {
        const key = keyOf(type, chatId);
        state.unread[key] = (state.unread[key] || 0) + 1;
        renderLists();
    }
}

function setFriendOnline(userId, online) {
    const friend = state.friends.find((entry) => entry.id === userId);
    if (friend) {
        friend.online = online;
        renderLists();
    }
}

function initializeSocket() {
    if (typeof window.io !== "function") {
        setStatus(false);
        return;
    }

    try {
        socket = window.io(API_BASE_URL, { withCredentials: true });
    } catch {
        setStatus(false);
        return;
    }

    socket.on("connect", () => setStatus(true));
    socket.on("disconnect", () => setStatus(false));
    socket.on("connect_error", () => {
        setStatus(false);
        // A Socket.IO failure must not interrupt REST authentication or loading.
    });

    socket.on("private:message", (message) => handleIncoming("private", message));
    socket.on("group:message", (message) => handleIncoming("group", message));
    socket.on("presence:online", ({ userId }) => setFriendOnline(userId, true));
    socket.on("presence:offline", ({ userId }) => setFriendOnline(userId, false));
    socket.on("typing", ({ from, groupId }) => {
        const active = state.active;
        const fromId = from?._id ?? from?.id;
        const relevant = groupId
            ? active?.type === "group" && active.id === groupId
            : active?.type === "private" && active.id === fromId;
        if (!relevant) return;

        showPageMessage(`${from?.name ?? from?.userName ?? "Someone"} is typing...`);
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => showPageMessage(""), 1500);
    });
}

async function loadChatData() {
    chatTitle.textContent = "Checking your session...";
    showPageMessage("Loading your profile...");

    const profileResponse = await api("/api/user/profile");
    me = normalizeProfile(profileResponse?.data);
    meName.textContent = me.userName;
    chatTitle.textContent = "Select a friend or group";
    showPageMessage("Loading friends and groups...");

    const [friendsResult, groupsResult] = await Promise.allSettled([
        api("/api/user/friends"),
        api("/api/user/groups"),
    ]);

    if (redirectingToLogin) return;

    const errors = [];
    if (friendsResult.status === "fulfilled") {
        const friends = friendsResult.value?.data?.friends;
        if (Array.isArray(friends)) {
            state.friends = friends.map(normalizeFriend).filter(Boolean);
        } else {
            errors.push("Friends response was invalid.");
        }
    } else {
        errors.push(friendsResult.reason?.message || "Could not load friends.");
    }

    if (groupsResult.status === "fulfilled") {
        const groups = groupsResult.value?.data?.groups;
        if (Array.isArray(groups)) {
            state.groups = groups.map(normalizeGroup).filter(Boolean);
        } else {
            errors.push("Groups response was invalid.");
        }
    } else {
        errors.push(groupsResult.reason?.message || "Could not load groups.");
    }

    renderLists();
    showPageMessage(errors.length ? errors.join(" ") : "");
}

async function logout() {
    if (logoutInProgress) return;
    logoutInProgress = true;
    logoutButton.disabled = true;
    showPageMessage("Signing out...");

    try {
        const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
            method: "POST",
            credentials: "include",
        });
        const body = await readJson(response);
        if (!response.ok || body?.success !== true) {
            throw new Error(body?.message || "Logout could not be confirmed.");
        }

        socket?.disconnect();
        state.friends = [];
        state.groups = [];
        state.active = null;
        me = null;
        window.location.replace("./index.html");
    } catch (error) {
        logoutInProgress = false;
        logoutButton.disabled = false;
        showPageMessage(error instanceof Error ? error.message : "Logout failed. Please try again.", true);
    }
}

logoutButton.addEventListener("click", logout);

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || !state.active) return;
    if (!socket) {
        showPageMessage("Live messaging is unavailable right now.", true);
        return;
    }

    const { type, id } = state.active;
    const eventName = type === "group" ? "group:send" : "private:send";
    const payload = type === "group" ? { groupId: id, text } : { to: id, text };

    socket.emit(eventName, payload, (response) => {
        if (!response?.ok) showPageMessage(response?.error || "Message could not be sent.", true);
    });
    input.value = "";
});

let typingTimer;
let lastTyping = 0;
input.addEventListener("input", () => {
    if (!socket || !state.active || Date.now() - lastTyping < 800) return;
    lastTyping = Date.now();
    const { type, id } = state.active;
    socket.emit("typing", type === "group" ? { groupId: id } : { to: id });
});

initializeSocket();
void loadChatData().catch((error) => {
    if (redirectingToLogin) return;

    chatTitle.textContent = "Chat is not ready";
    meName.textContent = "...";
    showPageMessage(
        error instanceof Error ? error.message : "Could not load your session. Please retry.",
        true
    );
});
