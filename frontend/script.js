// script.js
const container = document.querySelector(".container");
const firstLogin = document.querySelector(".firstLogin");
const alertContainer = document.querySelector(".alert-container");
const onlinecountDiv = document.querySelector(".online-status-badge p");
const firstButton = firstLogin?.querySelector("button");
const firstInput = firstLogin?.querySelector("input");
const sendBox = container?.querySelector(".send-box");
const chats = container?.querySelector(".chats");
const SendBtn = sendBox?.querySelector(".send-btn");
const sendInput = sendBox?.querySelector(".send-input");

// متغیرهای وضعیت
let ws;
let clientID = null;
let clientName = null;

// لیست کاربران: { "نام کاربر": { id: 1, status: "online" } }
// برای مدیریت وضعیت آنلاین بودن
let clientsList = {};

// بارگذاری اولیه
window.addEventListener("load", () => {
  const storedId = localStorage.getItem("clientID");
  const storedName = localStorage.getItem("clientName");
  // const storedClients = localStorage.getItem("clientsList");

  // if (storedClients) {
  //   try {
  //     clientsList = JSON.parse(storedClients);
  //   } catch (e) {
  //     clientsList = {};
  //   }
  // }

  if (storedId && storedName) {
    // اینجا میتونیم لودر نمایش بدیم به جای صفحه اولیه تا زمانی که کانکشن برقرا بشه
    clientID = Number(storedId);
    clientName = storedName;
    connectWebSocket(clientID, clientName);
  } else {
    firstInput.focus();
  }
});

// اتصال به وب‌سوکت
const connectWebSocket = (id, name) => {
  if (ws) {
    ws.close();
  }

  const url = new URL(window.location.href);
  const protocol = url.protocol === "https:" ? "wss:" : "ws:";
  const host = url.hostname; // بهتر است از localhost در دمو استفاده کنید، در پرودشن آدرس سرور

  // در اینجا فرض بر این است که سرور روی همان هاست یا localhost است
  // برای تست محلی:
  const wsUrl = `ws://localhost:8080/?username=${encodeURIComponent(name)}&${
    id ? `userid=${id}` : ""
  }`;

  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    console.log("Connected to server");
    // تغییر UI
    if (firstLogin) firstLogin.classList.add("hidden");
    if (container) container.classList.remove("hidden");
  };

  ws.onmessage = (event) => {
    handleMessage(JSON.parse(event.data));
  };

  ws.onclose = () => {
    console.log("Connection closed. Trying to reconnect in 3s...");
    setTimeout(() => {
      if (clientID && clientName) {
        connectWebSocket(clientID, clientName);
      }
    }, 3000);
  };

  ws.onerror = (err) => {
    console.error("WebSocket error:", err);
  };
};

// نمایش آلرت موقت
const showAlert = (msg, duration = 3000) => {
  const div = document.createElement("div");
  div.classList.add("alert-item");
  div.innerText = msg;
  alertContainer.appendChild(div);

  setTimeout(() => {
    div.remove();
  }, duration);
};

// ارسال پیام
const sendMessage = () => {
  const val = sendInput?.value.trim();
  if (!val) return;

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(val);
    sendInput.value = "";
    sendInput.focus();
  } else {
    showAlert("اتصال قطع است...");
  }
};

// به‌روزرسانی وضعیت آنلاین/آفلاین
const updateClientStatus = (name, status) => {
  if (clientsList[name]?.status != status) {
    document.querySelectorAll(`.${name}`)?.forEach((item) => {
      item.classList.remove("online", "offline");
      item.classList.add(status);
    });
  }
  if (!clientsList[name]) {
    clientsList[name] = { id: null, status: status };
  } else {
    clientsList[name].status = status;
  }

  // saveClientsList();
  renderUserStatus();
};

// ذخیره لیست کاربران در لوکال استوریج
// const saveClientsList = () => {
//   localStorage.setItem("clientsList", JSON.stringify(clientsList));
// };

// رندر کردن وضعیت کاربران (برای نمایش در لیست پیام‌ها)
const renderUserStatus = () => {
  let onlineCount = 0;
  Object.values(clientsList).forEach((user) => {
    if (user.status === "online") onlineCount++;
  });
  if (onlinecountDiv) {
    onlinecountDiv.innerText = `${onlineCount} کاربر آنلاین`;
  }
};

// پردازش پیام‌های دریافتی
const handleMessage = (data) => {
  // 1. موفقیت در لاگین
  if (data.type === "login_success") {
    clientID = data.id;
    clientName = data.name;

    localStorage.setItem("clientID", clientID);
    localStorage.setItem("clientName", clientName);

    // اضافه کردن خود کاربر به لیست
    updateClientStatus(clientName, "online");

    // اضافه کردن کاربرانی که از قبل بودن
    const clients = data.clients;

    Object.entries(clients)?.forEach((item) => {
      const body = item[1];
      const status = body.active === true ? "online" : "offline";
      updateClientStatus(body.name, status);
    });

    // تغییر UI
    if (firstLogin) firstLogin.classList.add("hidden");
    if (container) container.classList.remove("hidden");

    showAlert(`خوش آمدید، ${clientName}`);
    sendInput.focus();
    return;
  }

  // 2. پیام چت جدید
  if (data.type === "chat_message") {
    const { id, name, text } = data;
    const isOwn = id == clientID;
    createMessageUI(text, isOwn, name, id);

    // اگر این کاربر قبلاً نبوده، اضافه‌اش کن (برای اینکه اگر بعداً پیام داد وضعیتش را داشته باشیم)
    if (!clientsList[name]) {
      clientsList[name] = { id: id, status: "online" };
      // saveClientsList();
    }
    renderUserStatus();
    return;
  }

  // 3. کاربر جدید وارد شد
  if (data.type === "new_client") {
    const { name, id } = data;
    updateClientStatus(name, "online");
    showAlert(`کاربر جدید: ${name} وارد شد`);
    return;
  }

  // 4. کاربر خارج شد
  if (data.type === "client_disconnected") {
    const { name, id } = data;
    updateClientStatus(name, "offline");
    return;
  }
};

// ساخت المان پیام در UI
const createMessageUI = (text, isOwn, senderName, senderId) => {
  const div = document.createElement("div");
  div.classList.add("chat-item", isOwn ? "own" : "other");

  const bubble = document.createElement("div");
  bubble.classList.add("chat-bubble");
  bubble.innerText = text;

  if (!isOwn) {
    const nameDiv = document.createElement("div");
    nameDiv.classList.add("sender-name");

    // وضعیت فعلی این کاربر را از لیست بگیر
    const userStatus = clientsList[senderName] ? clientsList[senderName].status : "offline";
    const dotClass = userStatus === "online" ? "online" : "offline";

    nameDiv.innerHTML = `${senderName}<span class="status-dot ${dotClass} ${senderName}"></span>`;

    div.appendChild(nameDiv);
  }

  div.appendChild(bubble);
  chats.appendChild(div);

  // اسکرول به پایین
  chats.scrollTop = chats.scrollHeight;
};

// ایونت لیسترها
firstButton?.addEventListener("click", () => {
  const name = firstInput?.value.trim();
  if (!name) {
    showAlert("لطفاً نام خود را وارد کنید");
    return;
  }
  connectWebSocket(null, name);
});

SendBtn?.addEventListener("click", sendMessage);

sendInput?.addEventListener("keypress", (e) => {
  if (e.code === "Enter" || e.code === "NumpadEnter") {
    e.preventDefault();
    sendMessage();
  }
});
