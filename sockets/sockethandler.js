import { Server } from "socket.io";

let io;

export const initSocket = (server) => {
    io = new Server(server, { cors: {  origin: "http://localhost:5173",
    methods: ["GET", "POST"],  
    credentials: true } });
    
    io.on("connection", (socket) => {
        console.log("⚡ A user connected: ", socket.id);

        socket.on("disconnect", () => {
            console.log("User disconnect: ", socket.id);
        });

    });
    
    return io;
}

export const getIO = () => {
    if (!io) throw new Error("Socket.io not initialized");
    return io;
}