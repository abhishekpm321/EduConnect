import { io, type Socket } from "socket.io-client";

export type SocketRole = "superadmin" | "teacher" | "student";

let socket: Socket | null = null;
let socketRole: SocketRole | null = null;

export function connectSocket(role: SocketRole): Socket {
  // Reuse the connection if it already belongs to this role.
  if (socket && socketRole === role) {
    if (!socket.connected && !socket.active) {
      socket.connect();
    }

    return socket;
  }

  // Disconnect an existing connection if the role changes.
  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socketRole = role;

  socket = io(
    process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000",
    {
      auth: {
        role,
      },
      withCredentials: true,
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    }
  );

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
    socketRole = null;
  }
}