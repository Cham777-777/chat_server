require("dotenv").config();
const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 4000;

// ✅ Create HTTP server
const server = http.createServer((req, res) => {
  res.writeHead(200);
  res.end("Chat WebSocket Server Running");
});

// ✅ Attach WebSocket to HTTP server
const wss = new WebSocket.Server({ server });

const ALLOWED_USERS = [
  process.env.USER1,
  process.env.USER2
].filter(Boolean);

const rooms = {};

wss.on("connection", (ws) => {
  let currentUser = null;
  let currentRoom = null;

  ws.on("message", (msg) => {
    const data = JSON.parse(msg);

    // JOIN
    if (data.type === "join") {
      if (!ALLOWED_USERS.includes(data.username)) {
        ws.send(JSON.stringify({
          type: "error",
          message: "Unauthorized user"
        }));
        ws.close();
        return;
      }

      currentUser = data.username;
      currentRoom = data.room;

      if (!rooms[currentRoom]) rooms[currentRoom] = [];
      rooms[currentRoom].push({ ws, username: currentUser });

      broadcast(currentRoom, {
        type: "system",
        text: `${currentUser} joined`,
        users: rooms[currentRoom].map(u => u.username)
      });
    }

    // CHAT
    if (data.type === "chat") {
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
    rooms[currentRoom] = rooms[currentRoom].filter(u => u.ws !== ws);
  });
});

function broadcast(room, data) {
  if (!rooms[room]) return;
  rooms[room].forEach(u => {
    if (u.ws.readyState === WebSocket.OPEN) {
      u.ws.send(JSON.stringify(data));
    }
  });
}

// ✅ Listen via HTTP server
server.listen(PORT, () => {
  console.log("WebSocket server running on port", PORT);
});
