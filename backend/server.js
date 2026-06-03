// backend/server.js
import { createServer } from "http";
import WebSocket, { WebSocketServer } from "ws";

const server = createServer();
const wss = new WebSocketServer({ server });

// ذخیره اطلاعات کاربران: { id: { name: "Ali", active: true } }
const clients = new Map();
let globalIdCounter = 1;

const getUniqueID = () => {
  return globalIdCounter++;
};

// تابع تولید نام یکتا
const generateUniqueName = (baseName, currentClients) => {
  let finalName = baseName;
  let counter = 1;

  // بررسی تکراری بودن نام در بین کلاینت‌های متصل
  while (true) {
    let nameExists = false;
    for (const [, value] of currentClients) {
      if (value.name === finalName) {
        nameExists = true;
        break;
      }
    }
    if (!nameExists) break;
    finalName = `${baseName}_${counter}`;
    counter++;
  }
  return finalName;
};

wss.on("connection", (socket, req) => {
  const urlParams = new URL(req.url, `http://${req.headers.host}`);
  const username = urlParams.searchParams.get("username");
  if (!username) throw Error("send your username");
  const userid = urlParams.searchParams.get("userid");

  const isReturningUser = userid && !isNaN(Number(userid)) && username && username != "";

  let clientId;
  let clientName;

  if (isReturningUser) {
    const userIdNum = Number(userid);
    if (clients.has(userIdNum) && clients.get(userIdNum).name == username) {
      // کاربر قبلاً بوده، فقط وضعیتش را آنلاین کن
      clientId = userIdNum;
      const existingData = clients.get(userIdNum);
      clientName = existingData.name;
      existingData.active = true;
    } else {
      // ID قدیم دارد اما در لیست نیست (احتمالاً رفرش شدید یا پاک شدن حافظه سرور)
      // بهتر است یک ID جدید بدهیم یا خطا بدهیم. اینجا ID جدید می‌دهیم.
      clientId = getUniqueID();
      clientName = generateUniqueName(username, clients);
    }
  } else {
    // کاربر جدید
    clientId = getUniqueID();
    clientName = generateUniqueName(username, clients);
  }

  // ذخیره در مپ
  clients.set(clientId, { name: clientName, active: true });

  // 1. ارسال اطلاعات لاگین به کلاینت
  socket.send(
    JSON.stringify({
      type: "login_success",
      id: clientId,
      name: clientName,
      active: true,
      // clients: Object.fromEntries(clients.entries()),
      clients: Object.fromEntries(clients),
    })
  );

  // 2. اطلاع‌رسانی به بقیه درباره ورود جدید
  const loginMessage = JSON.stringify({
    type: "new_client",
    name: clientName,
    id: clientId,
    action: "online",
  });

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && client !== socket) {
      client.send(loginMessage);
    }
    // if (client.readyState === WebSocket.OPEN) {
    //   console.log("client.readyState === WebSocket.OPEN");
    //   client.send(loginMessage);
    // }
  });

  // 3. مدیریت دریافت پیام
  socket.on("message", (data) => {
    try {
      const messageText = data.toString().trim();
      if (!messageText) return;

      const senderData = clients.get(clientId);
      const senderName = senderData ? senderData.name : "Unknown";

      const messagePayload = JSON.stringify({
        type: "chat_message",
        id: clientId,
        name: senderName,
        text: messageText,
      });

      // ارسال به همه (شامل فرستنده)
      wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(messagePayload);
        }
      });
    } catch (error) {
      console.error("Error processing message:", error);
    }
  });

  // 4. مدیریت قطع اتصال
  socket.on("close", () => {
    console.log(`Client ${clientId} disconnected.`);

    // وضعیت را به آفلاین تغییر می‌دهیم (اما از Map پاک نمی‌کنیم تا تاریخچه نام حفظ شود
    if (clients.has(clientId)) {
      clients.set(clientId, { name: clientName, active: false });
    }

    // اطلاع‌رسانی قطع شدن به بقیه
    const disconnectMessage = JSON.stringify({
      type: "client_disconnected",
      name: clientName,
      id: clientId,
    });

    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(disconnectMessage);
      }
    });
  });

  socket.on("error", (err) => {
    console.error(`Error with client ${clientId}:`, err);
  });
});

server.listen(8080, () => {
  console.log("WebSocket server is running on port 8080");
});
