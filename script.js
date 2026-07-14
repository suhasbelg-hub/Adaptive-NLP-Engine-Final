document.addEventListener("DOMContentLoaded", () => {
    const API_BASE_URL = "http://127.0.0.1:5000";
    let activeAudioPlayer = null;

    // Login Card Targets
    const authScreen = document.getElementById("auth-screen");
    const mainPlatformScreen = document.getElementById("main-platform-screen");
    const authUsernameInput = document.getElementById("auth-username");
    const authEmailInput = document.getElementById("auth-email");
    const authPasswordInput = document.getElementById("auth-password");
    const loginBtn = document.getElementById("login-btn");
    const registerBtn = document.getElementById("register-btn");
    const authStatusMsg = document.getElementById("auth-status-msg");
    const displayUserProfile = document.getElementById("display-user-profile");
    const logoutTriggerBtn = document.getElementById("logout-trigger-btn");

    // Dynamic View Containers
    const standardAuthInputs = document.getElementById("standard-auth-inputs");
    const forgotPasswordInputs = document.getElementById("forgot-password-inputs");
    const authActionCluster = document.getElementById("auth-action-cluster");
    const recoveryBackCluster = document.getElementById("recovery-back-cluster");
    const emailInputContainer = document.getElementById("email-input-container");

    // Structural Toggles
    const forgotPasswordTrigger = document.getElementById("forgot-password-trigger");
    const backToLoginTrigger = document.getElementById("back-to-login-trigger");
    
    // Recovery Subsystem Components
    const forgotUsername = document.getElementById("forgot-username");
    const forgotEmail = document.getElementById("forgot-email");
    const sendOtpBtn = document.getElementById("send-otp-btn");
    const otpVerificationBlock = document.getElementById("otp-verification-block");
    const verificationOtp = document.getElementById("verification-otp");
    const recoveryNewPassword = document.getElementById("recovery-new-password");
    const resetPasswordBtn = document.getElementById("reset-password-btn");

    // Translation Workspace Nodes
    const inputText = document.getElementById("input-text");
    const outputText = document.getElementById("output-text");
    const transliterationText = document.getElementById("transliteration-text"); 
    const charCount = document.getElementById("char-count");
    const translateBtn = document.getElementById("translate-trigger");
    const exportPdfBtn = document.getElementById("export-pdf-trigger");
    const clearWorkspaceBtn = document.getElementById("clear-workspace-trigger"); // Target node mapped
    const swapBtn = document.getElementById("swap-languages");
    const fromLang = document.getElementById("from-lang");
    const toLang = document.getElementById("to-lang");
    const copyBtn = document.getElementById("copy-trigger");
    const speakerBtn = document.getElementById("speaker-trigger");
    
    // Evaluation Board Slots
    const metricsDisplayBlock = document.getElementById("metrics-display-block");
    const usageBarsPanel = document.getElementById("usage-bars-panel");
    const vectorTokensPanel = document.getElementById("vector-tokens-panel");
    const signatureBadgePanel = document.getElementById("signature-badge-panel");

    // Sidebar Panels
    const historyList = document.getElementById("history-list");
    const clearHistoryBtn = document.getElementById("clear-history");
    const sidebarToggle = document.getElementById("sidebar-toggle");
    const sidebarPanel = document.getElementById("sidebar-panel");
    const micBtn = document.getElementById("mic-trigger");

    emailInputContainer.style.display = "none"; 

    forgotPasswordTrigger.addEventListener("click", () => {
        standardAuthInputs.style.display = "none";
        authActionCluster.style.display = "none";
        forgotPasswordInputs.style.display = "block";
        recoveryBackCluster.style.display = "block";
        updateAuthMessage("Password Recovery System Engaged.", "#64dfdf");
    });

    backToLoginTrigger.addEventListener("click", () => {
        forgotPasswordInputs.style.display = "none";
        recoveryBackCluster.style.display = "none";
        standardAuthInputs.style.display = "block";
        authActionCluster.style.display = "flex";
        emailInputContainer.style.display = "none"; 
        otpVerificationBlock.style.display = "none";
        updateAuthMessage("Enter credentials to unlock innovation workspace", "#b0c4de");
    });

    async function authorizedFetch(url, options = {}) {
        options.credentials = 'include'; 
        options.headers = { 'Content-Type': 'application/json', ...options.headers };
        return fetch(url, options);
    }

    async function checkExistingSession() {
        const cachedUser = localStorage.getItem("ephyra_active_user");
        if (!cachedUser) { showAuthScreen(); return; }
        try {
            const response = await authorizedFetch(`${API_BASE_URL}/translate`, {
                method: 'POST', body: JSON.stringify({ text: "test", from: "en", to: "en" })
            });
            if (response.ok) { showMainPlatform(cachedUser); } else { clearLocalSession(); }
        } catch (error) { showMainPlatform(cachedUser); }
    }

    registerBtn.addEventListener("click", () => {
        if (emailInputContainer.style.display === "none") {
            emailInputContainer.style.display = "block";
            updateAuthMessage("Fill out Username, Gmail, and Password to create user.", "#64dfdf");
        } else {
            executeAuthentication('register');
        }
    });

    loginBtn.addEventListener("click", () => {
        emailInputContainer.style.display = "none";
        executeAuthentication('login');
    });

    async function executeAuthentication(endpoint) {
        const username = authUsernameInput.value.trim();
        const password = authPasswordInput.value;
        const email_id = authEmailInput.value.trim();

        const payload = { username, password };
        if (endpoint === 'register') {
            if (!email_id) { updateAuthMessage("Email reference token missing.", "#ff5555"); return; }
            payload.email_id = email_id;
        }

        try {
            const response = await authorizedFetch(`${API_BASE_URL}/${endpoint}`, {
                method: 'POST', body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (response.ok) {
                if (endpoint === 'login') {
                    localStorage.setItem("ephyra_active_user", data.username);
                    showMainPlatform(data.username);
                } else {
                    updateAuthMessage(data.success, "#64dfdf");
                    authPasswordInput.value = "";
                    authEmailInput.value = "";
                    emailInputContainer.style.display = "none";
                }
            } else { updateAuthMessage(data.error || "Authentication rejected.", "#ff5555"); }
        } catch (error) { updateAuthMessage("Connection error to server workspace.", "#ff5555"); }
    }

    sendOtpBtn.addEventListener("click", async () => {
        const username = forgotUsername.value.trim();
        const email_id = forgotEmail.value.trim();

        if(!username || !email_id) { updateAuthMessage("Provide registered username and profile Gmail.", "#ff5555"); return; }

        try {
            const response = await authorizedFetch(`${API_BASE_URL}/forgot-password/request`, {
                method: 'POST', body: JSON.stringify({ username, email_id })
            });
            const data = await response.json();
            if(response.ok) {
                updateAuthMessage(data.success, "#64dfdf");
                otpVerificationBlock.style.display = "block";
            } else { updateAuthMessage(data.error, "#ff5555"); }
        } catch (e) { updateAuthMessage("Transmission error. Verify if backend is active.", "#ff5555"); }
    });

    resetPasswordBtn.addEventListener("click", async () => {
        const email_id = forgotEmail.value.trim();
        const otp = verificationOtp.value.trim();
        const new_password = recoveryNewPassword.value;

        if(!email_id || !otp || !new_password) { updateAuthMessage("All fields required.", "#ff5555"); return; }

        try {
            const response = await authorizedFetch(`${API_BASE_URL}/forgot-password/verify`, {
                method: 'POST', body: JSON.stringify({ email_id, otp, new_password })
            });
            const data = await response.json();
            if(response.ok) {
                alert(data.success);
                backToLoginTrigger.click();
            } else { updateAuthMessage(data.error, "#ff5555"); }
        } catch(e) { updateAuthMessage("Database sync failure.", "#ff5555"); }
    });

    authPasswordInput.addEventListener("keypress", (e) => { if (e.key === "Enter") executeAuthentication('login'); });
    logoutTriggerBtn.addEventListener("click", async () => { try { await authorizedFetch(`${API_BASE_URL}/logout`, { method: 'POST' }); } catch(e){} clearLocalSession(); });

    function showMainPlatform(username) { authScreen.style.display = "none"; mainPlatformScreen.style.display = "flex"; displayUserProfile.innerHTML = `<i class="fa-solid fa-circle-user"></i> ${escapeHtml(username)}`; renderHistory(); }
    function showAuthScreen() { mainPlatformScreen.style.display = "none"; authScreen.style.display = "flex"; sidebarPanel.classList.remove("active"); }
    function clearLocalSession() { localStorage.removeItem("ephyra_active_user"); authUsernameInput.value = ""; authPasswordInput.value = ""; showAuthScreen(); updateAuthMessage("Session logged out successfully.", "#64dfdf"); }
    function updateAuthMessage(msg, textColor) { authStatusMsg.textContent = msg; authStatusMsg.style.color = textColor; }

    function renderLinguisticMetrics(metrics) {
        metricsDisplayBlock.style.display = "block";
        usageBarsPanel.innerHTML = "";
        
        Object.entries(metrics.language_usage).forEach(([langName, percentage]) => {
            const barHTML = `
                <div class="usage-bar-row">
                    <div class="usage-label-info">
                        <span>${langName}</span>
                        <span>${percentage}%</span>
                    </div>
                    <div class="usage-progress-bg">
                        <div class="usage-progress-fill" style="width: ${percentage}%"></div>
                    </div>
                </div>`;
            usageBarsPanel.insertAdjacentHTML("beforeend", barHTML);
        });

        vectorTokensPanel.innerHTML = "";
        metrics.regional_vector.forEach(([word, langCode]) => {
            const tokenHTML = `
                <div class="token-tuple">
                    ('${escapeHtml(word)}', <span class="token-lang">'${langCode}'</span>)
                </div>`;
            vectorTokensPanel.insertAdjacentHTML("beforeend", tokenHTML);
        });

        signatureBadgePanel.textContent = metrics.dominant_signature;
    }

    sidebarToggle.addEventListener("click", () => sidebarPanel.classList.toggle("active"));
    inputText.addEventListener("input", () => charCount.textContent = `${inputText.value.length}/1000`);
    swapBtn.addEventListener("click", () => { const temp = fromLang.value; fromLang.value = toLang.value; toLang.value = temp; });

    translateBtn.addEventListener("click", async () => {
        const text = inputText.value.trim();
        const sourceLang = fromLang.value;
        const targetLang = toLang.value;

        if (!text) { alert("Please enter some text to translate."); return; }
        if (activeAudioPlayer) { activeAudioPlayer.pause(); speakerBtn.classList.remove("speaking"); }

        metricsDisplayBlock.style.display = "block";
        transliterationText.textContent = "Transliterating script patterns...";
        outputText.textContent = "Processing linguistic analysis model context...";

        try {
            const response = await authorizedFetch(`${API_BASE_URL}/translate`, {
                method: 'POST', body: JSON.stringify({ text: text, from: sourceLang, to: targetLang })
            });
            const data = await response.json();
            
            if (response.ok) {
                transliterationText.textContent = data.transliteration || text;
                outputText.textContent = data.translation;
                if (data.metrics) renderLinguisticMetrics(data.metrics);
                saveToHistory(text, data.translation, data.transliteration || text, sourceLang, targetLang, data.metrics);
                exportPdfBtn.style.display = "inline-block"; 
            } else {
                outputText.textContent = "Error: " + data.error;
                transliterationText.textContent = "Failed to compile translation matrix.";
            }
        } catch (error) {
            outputText.textContent = "Cannot connect to server. Ensure Flask (app.py) is active.";
            transliterationText.textContent = "Network timeout.";
        }
    });

    // Requirement Met: Reset Architecture execution handler callback
    clearWorkspaceBtn.addEventListener("click", () => {
        if (activeAudioPlayer) { activeAudioPlayer.pause(); speakerBtn.classList.remove("speaking"); }
        
        // Wipe inputs and structural placeholders
        inputText.value = "";
        charCount.textContent = "0/1000";
        transliterationText.textContent = "Transliterated text script placeholder...";
        outputText.textContent = "Translation response will generate here...";
        
        // Collapse analytics grid cards downward and clear button views
        metricsDisplayBlock.style.display = "none";
        exportPdfBtn.style.display = "none";
        
        // Focus client target vector straight back into clean input fields
        inputText.focus();
    });

    exportPdfBtn.addEventListener("click", () => {
        const targetElement = document.querySelector(".ephyra-card");
        const activeUser = localStorage.getItem("ephyra_active_user") || "Guest";

        const elementsToHide = [
            document.getElementById("sidebar-toggle"),
            document.getElementById("translate-trigger"),
            document.querySelector(".controls-row"),
            document.querySelector(".response-actions-cluster"),
            document.getElementById("mic-trigger")
        ];
        elementsToHide.forEach(el => { if(el) el.style.visibility = "hidden"; });

        const opt = {
            margin:       0.3,
            filename:     `Ephyra_Linguistic_Report_${activeUser}.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#172232' },
            jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
        };

        html2pdf().set(opt).from(targetElement).save().then(() => {
            elementsToHide.forEach(el => { if(el) el.style.visibility = "visible"; });
        });
    });

    copyBtn.addEventListener("click", () => {
        const textToCopy = outputText.textContent;
        if(textToCopy && !textToCopy.startsWith("Translation response") && !textToCopy.startsWith("Processing")) {
            navigator.clipboard.writeText(textToCopy).then(() => {
                const originalIcon = copyBtn.innerHTML;
                copyBtn.innerHTML = '<i class="fa-solid fa-check" style="color: #64dfdf;"></i>';
                setTimeout(() => { copyBtn.innerHTML = originalIcon; }, 1500);
            });
        }
    });

    speakerBtn.addEventListener("click", () => {
        const targetSpeechText = outputText.textContent;
        const targetLanguageCode = toLang.value;
        if (!targetSpeechText || targetSpeechText.startsWith("Translation response") || targetSpeechText.startsWith("Processing")) return;

        if (speakerBtn.classList.contains("speaking") && activeAudioPlayer) {
            activeAudioPlayer.pause();
            speakerBtn.classList.remove("speaking");
            return;
        }

        speakerBtn.classList.add("speaking");
        const audioUrl = `${API_BASE_URL}/tts?text=${encodeURIComponent(targetSpeechText)}&lang=${targetLanguageCode}`;
        
        if(activeAudioPlayer) activeAudioPlayer.pause();
        activeAudioPlayer = new Audio(audioUrl);
        activeAudioPlayer.onended = () => speakerBtn.classList.remove("speaking");
        activeAudioPlayer.onerror = () => speakerBtn.classList.remove("speaking");
        activeAudioPlayer.play().catch(() => speakerBtn.classList.remove("speaking"));
    });

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;

        micBtn.addEventListener("click", () => {
            recognition.lang = fromLang.value;
            if (micBtn.classList.contains("listening")) { recognition.stop(); } else { inputText.value = ""; recognition.start(); }
        });

        recognition.onstart = () => { micBtn.classList.add("listening"); metricsDisplayBlock.style.display = "none"; };
        recognition.onerror = (event) => { micBtn.classList.remove("listening"); alert("Mic error: " + event.error); };
        recognition.onend = () => micBtn.classList.remove("listening");
        recognition.onresult = (event) => {
            const transcriptResult = event.results[0][0].transcript;
            inputText.value = transcriptResult;
            charCount.textContent = `${transcriptResult.length}/1000`;
            translateBtn.click();
        };
    } else { micBtn.style.display = "none"; }

    function getHistoryKey() { return `ephyra_history_${localStorage.getItem("ephyra_active_user") || "guest"}`; }

    function saveToHistory(original, translated, transliterated, from, to, metrics) {
        const key = getHistoryKey();
        let history = JSON.parse(localStorage.getItem(key)) || [];
        const newEntry = { original, translated, transliterated, fromVal: from, toVal: to, pair: `${from.toUpperCase()} ➔ ${to.toUpperCase()}`, metrics, id: Date.now() };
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
            historyList.innerHTML = `<p style="color: rgba(255,255,255,0.25); font-size: 0.85rem; padding: 15px;">Recent metrics history will appear here.</p>`;
            return;
        }

        history.forEach((item, index) => {
            const itemHTML = `
                <div class="history-item" data-index="${index}">
                    <div class="history-text">
                        <div class="history-original">${escapeHtml(item.original)}</div>
                        <div class="history-translated">${escapeHtml(item.translated)}</div>
                    </div>
                    <div class="history-meta">${escapeHtml(item.pair)}</div>
                </div>`;
            historyList.insertAdjacentHTML("beforeend", itemHTML);
        });

        historyList.querySelectorAll(".history-item").forEach(element => {
            element.addEventListener("click", () => {
                const selected = history[element.getAttribute("data-index")];
                inputText.value = selected.original;
                outputText.textContent = selected.translated;
                transliterationText.textContent = selected.transliterated || selected.original;
                fromLang.value = selected.fromVal;
                toLang.value = selected.toVal;
                charCount.textContent = `${selected.original.length}/1000`;
                if(selected.metrics) { renderLinguisticMetrics(selected.metrics); } else { metricsDisplayBlock.style.display = "none"; }
                exportPdfBtn.style.display = "inline-block";
            });
        });
    }

    clearHistoryBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if(confirm("Wipe workspace translation history logs?")) { localStorage.removeItem(getHistoryKey()); renderHistory(); metricsDisplayBlock.style.display = "none"; exportPdfBtn.style.display = "none"; }
    });

    function escapeHtml(unsafeStr) { return unsafeStr.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }

    function executeServerHeartbeatCheck() {
        fetch(`${API_BASE_URL}/translate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: "ping" })
        })
        .then(response => {
            updateNetworkStatusUI(true);
        })
        .catch(error => {
            updateNetworkStatusUI(false);
        });
    }

    function updateNetworkStatusUI(isOnline) {
        const pills = document.querySelectorAll(".api-status-pill");
        pills.forEach(pill => {
            const text = pill.querySelector(".status-text");
            if (isOnline) {
                pill.className = "api-status-pill connection-online";
                text.textContent = "API ONLINE";
            } else {
                pill.className = "api-status-pill connection-offline";
                text.textContent = "API OFFLINE";
            }
        });
    }

    executeServerHeartbeatCheck();
    setInterval(executeServerHeartbeatCheck, 10000);

    checkExistingSession();
});