import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());


let users = {}; // username: socket.id
let messages = []; // {from, to, text}

io.on('connection', (socket) => {
  let currentUser = null;

  socket.on('login', (username, callback) => {
    if (!username || users[username]) {
      callback({ success: false, error: 'Username taken or invalid' });
      return;
    }
    users[username] = socket.id;
    currentUser = username;
    callback({ success: true, users: Object.keys(users) });
    io.emit('users', Object.keys(users));
    // Send only messages relevant to this user
    const userMessages = messages.filter(m => m.from === username || m.to === username);
    socket.emit('init', userMessages);
  });

  socket.on('message', (msg) => {
    // msg: {from, to, text}
    if (!msg.from || !msg.to || !msg.text) return;
    messages.push(msg);
    // Send to recipient if online
    const toSocket = users[msg.to];
    if (toSocket) {
      io.to(toSocket).emit('message', msg);
    }
    // Also send to sender (for their chat window)
    socket.emit('message', msg);
  });

  socket.on('disconnect', () => {
    if (currentUser) {
      delete users[currentUser];
      io.emit('users', Object.keys(users));
    }
  });
});

app.get('/', (req, res) => {
  res.send('WhatsApp-SD Backend Running');
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
