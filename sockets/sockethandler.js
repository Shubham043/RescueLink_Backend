import { Server } from "socket.io";

let io;

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: [
        "http://localhost:5173",
        "https://rescue-link-three.vercel.app",
      ],
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    console.log("⚡ User connected:", socket.id);

    /*
      WHY rooms?
      - Each emergency gets its own isolated room "alert:ALERT_ID"
      - Only victim + assigned rescuer join that room
      - Location updates only go to people in that room
      - Without rooms, every user sees every rescuer's location
    */

    // Victim joins their alert's room to receive rescuer location
    socket.on("joinAlertRoom", (alertId) => {
      socket.join(`alert:${alertId}`);
      console.log(`User ${socket.id} joined room alert:${alertId}`);
    });

    // Rescuer joins the room after accepting emergency
    socket.on("joinRescuerRoom", (alertId) => {
      socket.join(`alert:${alertId}`);
      console.log(`Rescuer ${socket.id} joined room alert:${alertId}`);
    });

    /*
      WHY relay location on server instead of direct peer to peer?
      - Victim's socket id is unknown to rescuer
      - Server knows all rooms and members
      - Server acts as relay — rescuer sends to server,
        server broadcasts to everyone in that alert room
      - Also lets us add server side logic later
        (e.g. log location history, detect if rescuer is offline)
    */
    socket.on("rescuerLocationUpdate", ({ alertId, lat, lng }) => {
      /*
        WHY broadcast instead of emit?
        - socket.emit sends back to the SENDER (rescuer)
        - socket.to(room).emit sends to everyone EXCEPT sender
        - Rescuer doesn't need their own location sent back to them
      */
      socket.to(`alert:${alertId}`).emit("rescuerLocationUpdate", {
        lat,
        lng,
      });
    });

    // Victim leaves room when they close the tracking page
    socket.on("leaveAlertRoom", (alertId) => {
      socket.leave(`alert:${alertId}`);
      console.log(`User ${socket.id} left room alert:${alertId}`);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
      /*
        WHY no manual room cleanup on disconnect?
        - Socket.io automatically removes disconnected sockets
          from all rooms they were in
        - No manual cleanup needed
      */
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) throw new Error("Socket.io not initialized");
  return io;
};