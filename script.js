document.addEventListener("DOMContentLoaded", () => {
    // Auth DOM Reference Components
    const authScreen = document.getElementById("auth-screen");
    const mainPlatformScreen = document.getElementById("main-platform-screen");
    const authUsernameInput = document.getElementById("auth-username");
    const authPasswordInput = document.getElementById("auth-password");
    const loginBtn = document.getElementById("login-btn");
    const registerBtn = document.getElementById("register-btn");
    const authStatusMsg = document.getElementById("auth-status-msg");
    const displayUserProfile = document.getElementById("display-user-profile");
    const logoutTriggerBtn = document.getElementById("logout-trigger-btn");

    // Translation Core Components
    const inputText = document.getElementById("input-text");
    const outputText = document.getElementById("output-text");
    const charCount = document.getElementById("char-count");
    const translateBtn = document.getElementById("translate-trigger");
    const swapBtn = document.getElementById("swap-languages");
    const fromLang = document.getElementById("from-lang");
    const toLang = document.getElementById("to-lang");
    const copyBtn = document.getElementById("copy-trigger");
    const historyList = document.getElementById("history-list");
    const clearHistoryBtn = document.getElementById("clear-history");
    const sidebarToggle = document.getElementById("sidebar-toggle");
    const sidebarPanel = document.getElementById("sidebar-panel");

    // Persistent User Auth Status Check
    const storedSessionUser = localStorage.getItem("ephyra_active_user");
    if (storedSessionUser) {
        showMainPlatform(storedSessionUser);
    }

    // --- Authentication Pipelines ---
    async function executeAuthentication(endpoint) {
        const username = authUsernameInput.value.trim();
        const password = authPasswordInput.value;

        if (!username || !password) {
            updateAuthMessage("Please fill in all entry fields.", "#ff5555");
            return;
        }

        try {
            const response = await fetch(`http://127.0.0.1:5000/${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await response.json();

            if (response.ok) {
                if (endpoint === 'login') {
                    localStorage.setItem("ephyra_active_user", data.username);
                    showMainPlatform(data.username);
                } else {
                    updateAuthMessage(data.success, "#64dfdf");
                    authPasswordInput.value = "";
                }
            } else {
                updateAuthMessage(data.error, "#ff5555");
            }
        } catch (error) {
            updateAuthMessage("Cannot connect to authentication service.", "#ff5555");
        }
    }

    loginBtn.addEventListener("click", () => executeAuthentication('login'));
    registerBtn.addEventListener("click", () => executeAuthentication('register'));

    logoutTriggerBtn.addEventListener("click", async () => {
        try {
            await fetch('http://127.0.0.1:5000/logout', { method: 'POST' });
        } catch(e) {}
        localStorage.removeItem("ephyra_active_user");
        mainPlatformScreen.style.display = "none";
        authScreen.style.display = "flex";
        authUsernameInput.value = "";
        authPasswordInput.value = "";
        updateAuthMessage("Session signed out successfully.", "#64dfdf");
    });

    function showMainPlatform(username) {
        authScreen.style.display = "none";
        mainPlatformScreen.style.display = "flex";
        displayUserProfile.innerHTML = `<i class="fa-solid fa-circle-user"></i> ${username}`;
        renderHistory();
    }

    function updateAuthMessage(msg, textColor) {
        authStatusMsg.textContent = msg;
        authStatusMsg.style.color = textColor;
    }

    // --- Core Translation Functional Controllers ---
    sidebarToggle.addEventListener("click", () => {
        sidebarPanel.classList.toggle("active");
    });

    inputText.addEventListener("input", () => {
        charCount.textContent = `${inputText.value.length}/1000`;
    });

    swapBtn.addEventListener("click", () => {
        const tempValue = fromLang.value;
        fromLang.value = toLang.value;
        toLang.value = tempValue;
    });

    translateBtn.addEventListener("click", async () => {
        const text = inputText.value.trim();
        const sourceLang = fromLang.value;
        const targetLang = toLang.value;

        if (!text) {
            outputText.textContent = "Please enter some text to translate.";
            return;
        }

        outputText.textContent = "Processing and Translating...";

        try {
            const response = await fetch('http://127.0.0.1:5000/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: text, from: sourceLang, to: targetLang })
            });
            
            const data = await response.json();
            
            if (data.translation) {
                let textToSave = text;
                if (data.transliterated_input) {
                    inputText.value = data.transliterated_input;
                    textToSave = data.transliterated_input; 
                    charCount.textContent = `${data.transliterated_input.length}/1000`;
                }
                outputText.textContent = data.translation;
                saveToHistory(textToSave, data.translation, sourceLang, targetLang);
            } else if (data.error) {
                outputText.textContent = "Error: " + data.error;
            }
        } catch (error) {
            outputText.textContent = "Cannot connect to backend. Please check if app.py is running.";
        }
    });

    copyBtn.addEventListener("click", () => {
        const textToCopy = outputText.textContent;
        if(textToCopy && !textToCopy.startsWith("Translation response") && !textToCopy.startsWith("Processing")) {
            navigator.clipboard.writeText(textToCopy).then(() => {
                alert("Copied to clipboard!");
            });
        }
    });

    // --- History Profile Isolation Logic ---
    function getHistoryKey() {
        const user = localStorage.getItem("ephyra_active_user") || "guest";
        return `ephyra_history_${user}`;
    }

    function saveToHistory(original, translated, from, to) {
        const key = getHistoryKey();
        let history = JSON.parse(localStorage.getItem(key)) || [];
        if (history.length > 0 && history[0].original === original && history[0].translated === translated) return;

        const newEntry = { original, translated, fromVal: from, toVal: to, pair: `${from.toUpperCase()} ➔ ${to.toUpperCase()}`, id: Date.now() };
        history.unshift(newEntry);
        if (history.length > 25) history.pop(); 

        localStorage.setItem(key, JSON.stringify(history));
        renderHistory();
    }

    function renderHistory() {
        const key = getHistoryKey();
        let history = JSON.parse(localStorage.getItem(key)) || [];
        historyList.innerHTML = "";

        if (history.length === 0) {
            historyList.innerHTML = `<p style="color: rgba(255,255,255,0.25); font-size: 0.85rem; padding: 15px;">Recent searches will appear here.</p>`;
            return;
        }

        history.forEach((item, index) => {
            const itemHTML = `
                <div class="history-item" data-index="${index}">
                    <div class="history-text">
                        <div class="history-original">${item.original}</div>
                        <div class="history-translated">${item.translated}</div>
                    </div>
                    <div class="history-meta">${item.pair}</div>
                </div>`;
            historyList.insertAdjacentHTML("beforeend", itemHTML);
        });

        document.querySelectorAll(".history-item").forEach(element => {
            element.addEventListener("click", () => {
                const idx = element.getAttribute("data-index");
                const selected = history[idx];
                inputText.value = selected.original;
                outputText.textContent = selected.translated;
                fromLang.value = selected.fromVal;
                toLang.value = selected.toVal;
                charCount.textContent = `${selected.original.length}/1000`;
            });
        });
    }

    clearHistoryBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if(confirm("Clear history?")) {
            localStorage.removeItem(getHistoryKey());
            renderHistory();
        }
    });
});