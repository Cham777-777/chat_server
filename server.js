require("dotenv").config();
const WebSocket = require("ws");

const PORT = process.env.PORT || 4000;
const wss = new WebSocket.Server({ port: PORT });

const ALLOWED_USERS = [
  process.env.USER1,
  process.env.USER2
].filter(Boolean);

const rooms = {}; // { roomName: [{ ws, username }] }

wss.on("connection", (ws) => {
  let currentUser = null;
  let currentRoom = null;

  ws.on("message", (msg) => {
    let data;
    try {
      data = JSON.parse(msg);
    } catch {
      return;
    }

    /* ================= JOIN ================= */
    if (data.type === "join") {
      const { username, room } = data;

      // 🔒 Username validation
      if (!ALLOWED_USERS.includes(username)) {
        ws.send(JSON.stringify({
          type: "error",
          message: "Unauthorized username"
        }));
        ws.close();
        return;
      }

      currentUser = username;
      currentRoom = room;

      if (!rooms[currentRoom]) rooms[currentRoom] = [];

      // ❌ Same username twice in same room not allowed
      if (rooms[currentRoom].some(u => u.username === username)) {
        ws.send(JSON.stringify({
          type: "error",
          message: "Username already in use"
        }));
        ws.close();
        return;
      }

      rooms[currentRoom].push({ ws, username });

      broadcast(currentRoom, {
        type: "system",
        text: `${username} joined`,
        users: getUsers(currentRoom)
      });
    }

    /* ================= CHAT ================= */
    if (data.type === "chat" && currentRoom && currentUser) {
      broadcast(currentRoom, {
        type: "chat",
        sender: currentUser,
        text: data.text,
        time: Date.now()
      });
    }
  });

  ws.on("close", () => {
    if (!currentRoom) return;

    rooms[currentRoom] =
      rooms[currentRoom].filter(u => u.ws !== ws);

    broadcast(currentRoom, {
      type: "system",
      text: `${currentUser} left`,
      users: getUsers(currentRoom)
    });
  });
});

/* ================= HELPERS ================= */

function broadcast(room, data) {
  if (!rooms[room]) return;
  rooms[room].forEach(u => {
    if (u.ws.readyState === WebSocket.OPEN) {
      u.ws.send(JSON.stringify(data));
    }
  });
}

function getUsers(room) {
  return rooms[room]?.map(u => u.username) || [];
}

console.log(`✅ WebSocket server running on port ${PORT}`);
