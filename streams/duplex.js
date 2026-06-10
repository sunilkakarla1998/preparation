const net = require('net');

// Create a server where every connection is a Duplex Stream
const server = net.createServer((socket) => {
  console.log('A new user connected via a Duplex socket connection!');

  // 1. READ Channel: Listen for incoming data sent by the user
  socket.on('data', (data) => {
    const message = data.toString().trim();
    console.log(`Received from user: ${message}`);

    // 2. WRITE Channel: Push data back down to the user over the same stream
    socket.write(`Server Echo: You said "${message}"\n`);
    
    if (message.toLowerCase() === 'exit') {
      socket.end('Goodbye!\n');
    }
  });
});

// Run the server on port 3000
server.listen(3000, () => {
  console.log('Real-time Duplex Server running on port 3000...');
});


// How to test it in real-time:
// Open your laptop terminal and run the script. Then open a second terminal tab and use the native networking tool netcat (or nc) to talk to it:

// Bash
// nc localhost 3000
// Anything you type will flow into the server, and the server's response will instantly stream back into your terminal view over that single open connection.