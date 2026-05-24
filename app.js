(() => {
  "use strict";

  const STORAGE_KEY = "cultiwisePomodoroWebData.v1";
  const TRIGGER_KEY = "cultiwisePomodoroTriggeredAlarms.v1";

  const DEFAULT_DATA = {
    items_countdown: [
      { name: "工作", type: "countdown", val1: 40, val2: 0 },
      { name: "短休息", type: "countdown", val1: 5, val2: 0 },
      { name: "運動", type: "countdown", val1: 15, val2: 0 },
      { name: "閉眼睛休息", type: "countdown", val1: 2, val2: 0 }
    ],
    items_alarm: [
      { name: "午休結束", type: "alarm", val1: 13, val2: 30 },
      { name: "關閉所有3C", type: "alarm", val1: 23, val2: 0 },
      { name: "運動提醒", type: "alarm", val1: 16, val2: 15 }
    ],
    groups: {},
    alarmSound: null,
    autoNext: true
  };

  DEFAULT_DATA.groups = {
    "下午做事": [
      { ...DEFAULT_DATA.items_alarm[0] },
      { ...DEFAULT_DATA.items_countdown[0] },
      { ...DEFAULT_DATA.items_countdown[3] },
      { ...DEFAULT_DATA.items_countdown[1] },
      { ...DEFAULT_DATA.items_countdown[0] },
      { ...DEFAULT_DATA.items_countdown[3] },
      { ...DEFAULT_DATA.items_countdown[1] },
      { ...DEFAULT_DATA.items_countdown[0] },
      { ...DEFAULT_DATA.items_countdown[3] },
      { ...DEFAULT_DATA.items_countdown[1] },
      { ...DEFAULT_DATA.items_alarm[2] },
      { ...DEFAULT_DATA.items_countdown[2] },
      { ...DEFAULT_DATA.items_alarm[1] }
    ],
    "番茄鐘": [
      { ...DEFAULT_DATA.items_countdown[0] },
      { ...DEFAULT_DATA.items_countdown[3] },
      { ...DEFAULT_DATA.items_countdown[1] },
      { ...DEFAULT_DATA.items_alarm[1] }
    ]
  };

  const $ = (selector) => document.querySelector(selector);

  const dom = {
    groupTitle: $("#groupTitle"),
    modePill: $("#modePill"),
    itemName: $("#itemName"),
    timeDisplay: $("#timeDisplay"),
    startPauseBtn: $("#startPauseBtn"),
    resetBtn: $("#resetBtn"),
    prevBtn: $("#prevBtn"),
    nextBtn: $("#nextBtn"),
    autoNextCheck: $("#autoNextCheck"),
    soundName: $("#soundName"),
    soundInput: $("#soundInput"),
    testSoundBtn: $("#testSoundBtn"),
    resetSoundBtn: $("#resetSoundBtn"),
    notificationBtn: $("#notificationBtn"),
    countdownTab: $("#countdownTab"),
    alarmTab: $("#alarmTab"),
    poolList: $("#poolList"),
    itemNameInput: $("#itemNameInput"),
    val1Input: $("#val1Input"),
    val2Input: $("#val2Input"),
    val1Label: $("#val1Label"),
    val2Label: $("#val2Label"),
    addPoolBtn: $("#addPoolBtn"),
    editPoolBtn: $("#editPoolBtn"),
    deletePoolBtn: $("#deletePoolBtn"),
    addToGroupBtn: $("#addToGroupBtn"),
    groupSelect: $("#groupSelect"),
    createGroupBtn: $("#createGroupBtn"),
    renameGroupBtn: $("#renameGroupBtn"),
    deleteGroupBtn: $("#deleteGroupBtn"),
    groupList: $("#groupList"),
    moveUpBtn: $("#moveUpBtn"),
    moveDownBtn: $("#moveDownBtn"),
    removeFromGroupBtn: $("#removeFromGroupBtn"),
    exportDataBtn: $("#exportDataBtn"),
    importDataInput: $("#importDataInput"),
    toast: $("#toast")
  };

  let state = loadState();
  let selectedPoolType = "countdown";
  let selectedPoolIndex = 0;
  let selectedGroupIndex = null;
  let currentGroupName = Object.keys(state.groups)[0] || "預設組別";
  let currentIndex = 0;
  let timeLeft = 0;
  let isRunning = false;
  let tickTimer = null;
  let targetEndAt = 0;
  let audioContext = null;
  let toastTimer = null;
  let triggeredAlarms = loadTriggeredAlarms();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredCloneSafe(DEFAULT_DATA);
      const parsed = JSON.parse(raw);
      const merged = {
        ...structuredCloneSafe(DEFAULT_DATA),
        ...parsed
      };
      if (!merged.groups || Object.keys(merged.groups).length === 0) {
        merged.groups = structuredCloneSafe(DEFAULT_DATA.groups);
      }
      return merged;
    } catch (error) {
      console.warn("讀取資料失敗，已載入預設值", error);
      return structuredCloneSafe(DEFAULT_DATA);
    }
  }

  function structuredCloneSafe(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      alert("資料儲存失敗。可能是自訂鈴聲檔案太大，請改用較短的音效檔。\n\n" + error.message);
    }
  }

  function loadTriggeredAlarms() {
    try {
      const raw = localStorage.getItem(TRIGGER_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveTriggeredAlarms() {
    localStorage.setItem(TRIGGER_KEY, JSON.stringify(triggeredAlarms));
  }

  function todayKey(date = new Date()) {
    return date.toISOString().slice(0, 10);
  }

  function calculateSeconds(item) {
    if (!item || item.type !== "countdown") return 0;
    return Math.max(0, Number(item.val1 || 0) * 60 + Number(item.val2 || 0));
  }

  function formatTime(seconds) {
    const safeSeconds = Math.max(0, Math.ceil(seconds));
    const hrs = Math.floor(safeSeconds / 3600);
    const mins = Math.floor((safeSeconds % 3600) / 60);
    const secs = safeSeconds % 60;
    if (hrs > 0) {
      return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatItemText(item) {
    if (!item) return "—";
    if (item.type === "alarm") {
      return `${String(item.val1).padStart(2, "0")}:${String(item.val2).padStart(2, "0")}`;
    }
    return formatTime(calculateSeconds(item));
  }

  function getCurrentItems() {
    return state.groups[currentGroupName] || [];
  }

  function getCurrentItem() {
    const items = getCurrentItems();
    return items[currentIndex] || null;
  }

  function stopTick() {
    if (tickTimer) {
      window.clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function startTick() {
    stopTick();
    tickTimer = window.setInterval(updateRunningTimer, 250);
  }

  function resetTimer() {
    isRunning = false;
    stopTick();
    targetEndAt = 0;
    const item = getCurrentItem();
    timeLeft = item?.type === "countdown" ? calculateSeconds(item) : 0;
    render();
  }

  function toggleTimer() {
    const item = getCurrentItem();
    if (!item || item.type !== "countdown") return;

    if (isRunning) {
      timeLeft = Math.max(0, Math.ceil((targetEndAt - Date.now()) / 1000));
      isRunning = false;
      stopTick();
      render();
      return;
    }

    if (timeLeft <= 0) timeLeft = calculateSeconds(item);
    if (timeLeft <= 0) return;

    isRunning = true;
    targetEndAt = Date.now() + timeLeft * 1000;
    startTick();
    render();
  }

  function updateRunningTimer() {
    if (!isRunning) return;
    const nextTimeLeft = Math.max(0, Math.ceil((targetEndAt - Date.now()) / 1000));
    if (nextTimeLeft !== timeLeft) {
      timeLeft = nextTimeLeft;
      renderTimerOnly();
    }

    if (timeLeft <= 0) finishCurrentCountdown();
  }

  function finishCurrentCountdown() {
    const item = getCurrentItem();
    isRunning = false;
    stopTick();
    timeLeft = 0;
    playAlarmSound();
    notify(`時間到！【${item?.name || "目前項目"}】結束了。`);

    if (state.autoNext) {
      const nextIndex = findNextCountdownIndex(currentIndex + 1);
      if (nextIndex !== -1) {
        currentIndex = nextIndex;
        timeLeft = calculateSeconds(getCurrentItem());
        isRunning = true;
        targetEndAt = Date.now() + timeLeft * 1000;
        startTick();
      }
    }
    render();
  }

  function findNextCountdownIndex(startIndex) {
    const items = getCurrentItems();
    if (!items.length) return -1;
    let idx = ((startIndex % items.length) + items.length) % items.length;
    const origin = idx;
    do {
      if (items[idx]?.type === "countdown") return idx;
      idx = (idx + 1) % items.length;
    } while (idx !== origin);
    return -1;
  }

  function goToItem(direction) {
    const items = getCurrentItems();
    if (!items.length) return;
    currentIndex = (currentIndex + direction + items.length) % items.length;
    resetTimer();
  }

  function render() {
    renderGroupSelect();
    renderPoolList();
    renderGroupList();
    renderTimerOnly();
    renderInputsForTab();
    dom.autoNextCheck.checked = Boolean(state.autoNext);
    dom.soundName.textContent = state.alarmSound?.name || "系統預設短嗶聲";
  }

  function renderTimerOnly() {
    const item = getCurrentItem();
    dom.groupTitle.textContent = `目前組別：【${currentGroupName}】`;

    if (!item) {
      dom.itemName.textContent = "此組別尚無項目";
      dom.timeDisplay.textContent = "00:00";
      dom.modePill.textContent = "尚未設定";
      dom.startPauseBtn.textContent = "開始";
      dom.startPauseBtn.disabled = true;
      document.title = "自定義番茄鐘｜網頁版";
      return;
    }

    if (item.type === "alarm") {
      const alarmText = formatItemText(item);
      dom.itemName.textContent = `${item.name}（背景監控中）`;
      dom.timeDisplay.textContent = alarmText;
      dom.modePill.textContent = "指定時間鬧鐘";
      dom.startPauseBtn.textContent = "開始";
      dom.startPauseBtn.disabled = true;
      document.title = `⏰ ${alarmText} - ${item.name}`;
      return;
    }

    dom.itemName.textContent = item.name;
    dom.timeDisplay.textContent = formatTime(timeLeft);
    dom.modePill.textContent = "倒數計時";
    dom.startPauseBtn.disabled = false;
    dom.startPauseBtn.textContent = isRunning ? "暫停" : timeLeft <= 0 ? "重新開始" : "開始";
    document.title = `${formatTime(timeLeft)} - ${item.name}`;
  }

  function renderPoolList() {
    const list = selectedPoolType === "countdown" ? state.items_countdown : state.items_alarm;
    dom.poolList.innerHTML = "";

    dom.countdownTab.classList.toggle("active", selectedPoolType === "countdown");
    dom.alarmTab.classList.toggle("active", selectedPoolType === "alarm");

    if (!list.length) {
      dom.poolList.innerHTML = `<div class="empty-state">目前沒有項目。<br>可以在下方新增一個。</div>`;
      return;
    }

    list.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `item-row ${selectedPoolIndex === index ? "active" : ""}`;
      btn.innerHTML = `
        <div>
          <strong>${escapeHtml(item.name)}</strong>
          <span>${item.type === "alarm" ? "指定時間" : "倒數時間"}</span>
        </div>
        <span class="item-badge">${formatItemText(item)}</span>
      `;
      btn.addEventListener("click", () => selectPoolItem(index));
      dom.poolList.appendChild(btn);
    });
  }

  function renderGroupSelect() {
    const groupNames = Object.keys(state.groups);
    if (!groupNames.includes(currentGroupName)) {
      currentGroupName = groupNames[0] || "預設組別";
      if (!state.groups[currentGroupName]) state.groups[currentGroupName] = [];
    }

    dom.groupSelect.innerHTML = "";
    Object.keys(state.groups).forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      option.selected = name === currentGroupName;
      dom.groupSelect.appendChild(option);
    });
  }

  function renderGroupList() {
    const items = getCurrentItems();
    dom.groupList.innerHTML = "";

    if (!items.length) {
      dom.groupList.innerHTML = `<div class="empty-state">此組別尚無流程。<br>從左側選擇項目後加入。</div>`;
      return;
    }

    items.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const classes = ["item-row"];
      if (currentIndex === index) classes.push("current");
      if (selectedGroupIndex === index) classes.push("active");
      btn.className = classes.join(" ");
      btn.innerHTML = `
        <div>
          <strong>${index + 1}. ${escapeHtml(item.name)}</strong>
          <span>${currentIndex === index ? "▶ 目前項目" : item.type === "alarm" ? "指定時間鬧鐘" : "倒數計時"}</span>
        </div>
        <span class="item-badge">${formatItemText(item)}</span>
      `;
      btn.addEventListener("click", () => {
        selectedGroupIndex = index;
        currentIndex = index;
        resetTimer();
      });
      dom.groupList.appendChild(btn);
    });
  }

  function renderInputsForTab() {
    if (selectedPoolType === "countdown") {
      dom.val1Label.textContent = "分";
      dom.val2Label.textContent = "秒";
      dom.val1Input.min = "0";
      dom.val1Input.max = "999";
      dom.val2Input.min = "0";
      dom.val2Input.max = "59";
    } else {
      dom.val1Label.textContent = "時（24）";
      dom.val2Label.textContent = "分";
      dom.val1Input.min = "0";
      dom.val1Input.max = "23";
      dom.val2Input.min = "0";
      dom.val2Input.max = "59";
    }
  }

  function selectPoolItem(index) {
    selectedPoolIndex = index;
    const list = selectedPoolType === "countdown" ? state.items_countdown : state.items_alarm;
    const item = list[index];
    if (!item) return;
    dom.itemNameInput.value = item.name;
    dom.val1Input.value = item.val1;
    dom.val2Input.value = item.val2;
    renderPoolList();
  }

  function switchPoolType(type) {
    selectedPoolType = type;
    selectedPoolIndex = 0;
    renderInputsForTab();
    const list = selectedPoolType === "countdown" ? state.items_countdown : state.items_alarm;
    if (list.length) selectPoolItem(0);
    else {
      dom.itemNameInput.value = "";
      dom.val1Input.value = type === "countdown" ? "25" : "9";
      dom.val2Input.value = "0";
      renderPoolList();
    }
  }

  function getInputItem() {
    const name = dom.itemNameInput.value.trim() || "自訂項目";
    const v1 = Number.parseInt(dom.val1Input.value || "0", 10);
    const v2 = Number.parseInt(dom.val2Input.value || "0", 10);

    if (!Number.isFinite(v1) || !Number.isFinite(v2)) {
      alert("請輸入有效的數字。");
      return null;
    }

    if (selectedPoolType === "countdown") {
      if (v1 < 0 || v2 < 0 || v2 > 59 || (v1 === 0 && v2 === 0)) {
        alert("倒數計時請輸入有效時間，秒數需為 0～59，且總時間不能是 0。");
        return null;
      }
    } else if (v1 < 0 || v1 > 23 || v2 < 0 || v2 > 59) {
      alert("指定時間請使用 24 小時制：小時 0～23，分鐘 0～59。");
      return null;
    }

    return { name, type: selectedPoolType, val1: v1, val2: v2 };
  }

  function addPoolItem() {
    const item = getInputItem();
    if (!item) return;
    const list = selectedPoolType === "countdown" ? state.items_countdown : state.items_alarm;
    list.push(item);
    selectedPoolIndex = list.length - 1;
    saveState();
    render();
    showToast("已新增到範本庫。番茄已入庫，請安心栽培。🍅");
  }

  function editPoolItem() {
    const item = getInputItem();
    if (!item) return;
    const list = selectedPoolType === "countdown" ? state.items_countdown : state.items_alarm;
    if (selectedPoolIndex == null || !list[selectedPoolIndex]) {
      alert("請先選擇要修改的項目。");
      return;
    }
    list[selectedPoolIndex] = item;
    saveState();
    render();
    showToast("已修改範本庫項目。");
  }

  function deletePoolItem() {
    const list = selectedPoolType === "countdown" ? state.items_countdown : state.items_alarm;
    if (selectedPoolIndex == null || !list[selectedPoolIndex]) {
      alert("請先選擇要刪除的項目。");
      return;
    }
    if (!confirm(`確定刪除「${list[selectedPoolIndex].name}」嗎？這不會移除已加入組別的既有項目。`)) return;
    list.splice(selectedPoolIndex, 1);
    selectedPoolIndex = Math.min(selectedPoolIndex, list.length - 1);
    saveState();
    render();
    showToast("已刪除範本庫項目。");
  }

  function addToGroup() {
    const list = selectedPoolType === "countdown" ? state.items_countdown : state.items_alarm;
    const item = list[selectedPoolIndex];
    if (!item) {
      alert("請先在左側選擇要加入的項目。");
      return;
    }
    state.groups[currentGroupName].push({ ...item });
    if (state.groups[currentGroupName].length === 1) {
      currentIndex = 0;
      selectedGroupIndex = 0;
      resetTimer();
    }
    saveState();
    render();
    showToast(`已加入「${currentGroupName}」。`);
  }

  function createGroup() {
    const name = prompt("請輸入新組別名稱：", "新組別");
    if (!name) return;
    const cleanName = name.trim();
    if (!cleanName) return;
    if (state.groups[cleanName]) {
      alert("此組別名稱已存在。");
      return;
    }
    state.groups[cleanName] = [];
    currentGroupName = cleanName;
    currentIndex = 0;
    selectedGroupIndex = null;
    saveState();
    resetTimer();
    showToast("已新增組別。");
  }

  function renameGroup() {
    const oldName = currentGroupName;
    const name = prompt(`請輸入「${oldName}」的新名稱：`, oldName);
    if (!name) return;
    const cleanName = name.trim();
    if (!cleanName || cleanName === oldName) return;
    if (state.groups[cleanName]) {
      alert("此組別名稱已存在。");
      return;
    }
    const nextGroups = {};
    Object.entries(state.groups).forEach(([key, value]) => {
      nextGroups[key === oldName ? cleanName : key] = value;
    });
    state.groups = nextGroups;
    currentGroupName = cleanName;
    saveState();
    render();
    showToast("已重新命名組別。");
  }

  function deleteGroup() {
    const groupNames = Object.keys(state.groups);
    if (groupNames.length <= 1) {
      alert("至少需要保留一個組別。");
      return;
    }
    if (!confirm(`確定刪除組別「${currentGroupName}」嗎？`)) return;
    delete state.groups[currentGroupName];
    currentGroupName = Object.keys(state.groups)[0];
    currentIndex = 0;
    selectedGroupIndex = null;
    saveState();
    resetTimer();
    showToast("已刪除組別。");
  }

  function moveGroupItem(direction) {
    const items = getCurrentItems();
    const idx = selectedGroupIndex ?? currentIndex;
    const nextIdx = idx + direction;
    if (!items[idx] || nextIdx < 0 || nextIdx >= items.length) return;
    [items[idx], items[nextIdx]] = [items[nextIdx], items[idx]];

    if (currentIndex === idx) currentIndex = nextIdx;
    else if (currentIndex === nextIdx) currentIndex = idx;
    selectedGroupIndex = nextIdx;
    saveState();
    render();
  }

  function removeFromGroup() {
    const items = getCurrentItems();
    const idx = selectedGroupIndex ?? currentIndex;
    if (!items[idx]) return;
    if (!confirm(`確定從組別移除「${items[idx].name}」嗎？`)) return;
    items.splice(idx, 1);
    currentIndex = Math.min(currentIndex, Math.max(0, items.length - 1));
    selectedGroupIndex = null;
    saveState();
    resetTimer();
    showToast("已從組別移除項目。");
  }

  function monitorAlarms() {
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const dateKey = todayKey(now);
    const items = getCurrentItems();

    if (!triggeredAlarms[dateKey]) {
      triggeredAlarms = { [dateKey]: [] };
    }

    items.forEach((item) => {
      if (item.type !== "alarm") return;
      if (Number(item.val1) === hour && Number(item.val2) === minute) {
        const alarmId = `${item.name}_${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
        if (!triggeredAlarms[dateKey].includes(alarmId)) {
          triggeredAlarms[dateKey].push(alarmId);
          saveTriggeredAlarms();
          playAlarmSound();
          notify(`鬧鐘提醒：【${item.name}】時間到了！`);
        }
      }
    });
  }

  function getAudioContext() {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioContext = new AudioContextClass();
    }
    return audioContext;
  }

  async function playAlarmSound() {
    try {
      if (state.alarmSound?.dataUrl) {
        const audio = new Audio(state.alarmSound.dataUrl);
        audio.volume = 0.85;
        await audio.play();
        return;
      }
    } catch (error) {
      console.warn("自訂鈴聲播放失敗，改用預設音效", error);
    }

    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      if (ctx.state === "suspended") await ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, ctx.currentTime);
      oscillator.frequency.setValueAtTime(660, ctx.currentTime + 0.18);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.78);
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.82);
    } catch (error) {
      console.warn("預設音效播放失敗", error);
    }
  }

  function handleSoundFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) {
      alert("建議選擇 3.5MB 以下的短音效，避免瀏覽器儲存失敗。");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      state.alarmSound = {
        name: file.name,
        type: file.type || "audio/*",
        dataUrl: reader.result
      };
      saveState();
      render();
      playAlarmSound();
      showToast("已更新自訂鈴聲。");
    };
    reader.onerror = () => alert("讀取音效檔失敗，請換一個檔案試試看。");
    reader.readAsDataURL(file);
  }

  function resetSound() {
    state.alarmSound = null;
    saveState();
    render();
    playAlarmSound();
    showToast("已恢復預設短嗶聲。");
  }

  async function requestNotifications() {
    if (!("Notification" in window)) {
      alert("這個瀏覽器不支援通知功能。");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") showToast("瀏覽器提醒已啟用。");
    else showToast("尚未啟用瀏覽器提醒，仍會在頁面內顯示提示。");
  }

  function notify(message) {
    showToast(message);
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("自定義番茄鐘", {
        body: message,
        icon: "./icon.svg"
      });
    }
  }

  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => dom.toast.classList.remove("show"), 3600);
  }

  function exportData() {
    const payload = {
      ...state,
      exportedAt: new Date().toISOString(),
      app: "自定義番茄鐘網頁版"
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pomodoro-data-${todayKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed.items_countdown || !parsed.items_alarm || !parsed.groups) {
          throw new Error("資料格式不符合番茄鐘設定檔。");
        }
        state = {
          ...structuredCloneSafe(DEFAULT_DATA),
          ...parsed
        };
        currentGroupName = Object.keys(state.groups)[0] || "預設組別";
        currentIndex = 0;
        selectedGroupIndex = null;
        selectedPoolIndex = 0;
        saveState();
        resetTimer();
        showToast("已匯入資料。");
      } catch (error) {
        alert("匯入失敗：" + error.message);
      }
    };
    reader.readAsText(file, "utf-8");
    event.target.value = "";
  }

  function escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function bindEvents() {
    dom.startPauseBtn.addEventListener("click", toggleTimer);
    dom.resetBtn.addEventListener("click", resetTimer);
    dom.prevBtn.addEventListener("click", () => goToItem(-1));
    dom.nextBtn.addEventListener("click", () => goToItem(1));
    dom.autoNextCheck.addEventListener("change", () => {
      state.autoNext = dom.autoNextCheck.checked;
      saveState();
    });

    dom.soundInput.addEventListener("change", handleSoundFile);
    dom.testSoundBtn.addEventListener("click", playAlarmSound);
    dom.resetSoundBtn.addEventListener("click", resetSound);
    dom.notificationBtn.addEventListener("click", requestNotifications);

    dom.countdownTab.addEventListener("click", () => switchPoolType("countdown"));
    dom.alarmTab.addEventListener("click", () => switchPoolType("alarm"));
    dom.addPoolBtn.addEventListener("click", addPoolItem);
    dom.editPoolBtn.addEventListener("click", editPoolItem);
    dom.deletePoolBtn.addEventListener("click", deletePoolItem);
    dom.addToGroupBtn.addEventListener("click", addToGroup);

    dom.groupSelect.addEventListener("change", () => {
      currentGroupName = dom.groupSelect.value;
      currentIndex = 0;
      selectedGroupIndex = null;
      resetTimer();
    });
    dom.createGroupBtn.addEventListener("click", createGroup);
    dom.renameGroupBtn.addEventListener("click", renameGroup);
    dom.deleteGroupBtn.addEventListener("click", deleteGroup);
    dom.moveUpBtn.addEventListener("click", () => moveGroupItem(-1));
    dom.moveDownBtn.addEventListener("click", () => moveGroupItem(1));
    dom.removeFromGroupBtn.addEventListener("click", removeFromGroup);

    dom.exportDataBtn.addEventListener("click", exportData);
    dom.importDataInput.addEventListener("change", importData);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && isRunning) updateRunningTimer();
    });
  }

  function registerServiceWorker() {
    if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
      navigator.serviceWorker.register("./service-worker.js").catch((error) => {
        console.info("Service Worker 註冊失敗，仍可正常使用。", error);
      });
    }
  }

  function init() {
    if (!state.groups[currentGroupName]) state.groups[currentGroupName] = [];
    bindEvents();
    switchPoolType("countdown");
    resetTimer();
    window.setInterval(monitorAlarms, 1000);
    registerServiceWorker();
  }

  init();
})();
