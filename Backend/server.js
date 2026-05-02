require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const { Server } = require("socket.io");
const http = require("http");

const clientIntiate = require("./Routes/ClientAdd/Initiate");
const clientOnTrack = require("./Routes/ClientAdd/OnTrack");
const clientBudgetary = require("./Routes/ClientAdd/Budgetary");
const clientOutcome = require("./Routes/ClientAdd/Outcome");
const clientDelete = require("./Routes/Activity/ClientDelete");
const AccessManagement = require("./Routes/Activity/AccessManagement");
const EmployeeRegister = require("./Routes/EmployeeDetails/EmployeeRegister");
const Login = require("./Routes/EmployeeDetails/Login");
const Profile = require("./Routes/EmployeeDetails/Profile");
const NewProjectDetails = require("./Routes/Projects/NewProjectsDetail");
const Project_Details = require("./Routes/Projects/ProjectDetails");
const TaskManagement = require("./Routes/Projects/TaskManagement");
const TaskReports = require("./Routes/Projects/TaskReports");
const DayReport =require("./Routes/Projects/DayTask")
const TaskCommunicate = require("./Routes/Projects/TaskCommunicate");
const Resources = require("./Routes/Projects/Resourses");
const ProjectCategory = require("./Routes/Activity/ProjectCategory");
const Department = require("./Routes/Activity/Department");
const Designation = require("./Routes/Activity/Designation");
const CostCategory = require("./Routes/Activity/CostCategory");
const Notification = require("./Routes/Notification/Notification");
const ROI = require("./Routes/Projects/ROIManagement");
const Calendar = require("./Routes/Calendar/calandar");
const Analytics = require("./Routes/Analytics/analytics");
const roiNotification = require("./Routes/Projects/roiNotifications");
const overdueProjects = require("./Routes/Projects/overdueProjects");
const UnschedulesTask = require("./Routes/Projects/UnscheduledTask");

const app = express();

app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    credentials: true,
  })
);

app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
    credentials: true,
  },
  transports: ["websocket", "polling"],
  allowEIO3: true,
  pingTimeout: 60000,
  pingInterval: 25000,
  connectTimeout: 45000,
  upgradeTimeout: 30000,
  maxHttpBufferSize: 1e6,
});

const userSockets = new Map();
const socketUsers = new Map();
const clientRooms = new Map();
const userSocketMap = new Map();

io.on("connection", (socket) => {
  clientRooms.set(socket.id, new Set());

  socket.on("register_user", ({ userId, role }) => {
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(socket.id);

    socketUsers.set(socket.id, { userId, role });
  });

  socket.on("register", (userId) => {
    if (!userId) return;
    socket.join(userId);
    userSocketMap.set(socket.id, userId);
  });

  socket.on("join_calendar_room", () => {
    socket.join("calendar_room");
    socket.emit("calendar_room_joined", { success: true, socketId: socket.id });
  });

  socket.on("leave_calendar_room", () => {
    socket.leave("calendar_room");
  });

  socket.on("join_task_room", ({ projectId, taskId, activityId }) => {
    const room = `${projectId}-${taskId}${activityId ? `-${activityId}` : ""}`;

    const currentRooms = clientRooms.get(socket.id) || new Set();

    socket.join(room);
    currentRooms.add(room);
    clientRooms.set(socket.id, currentRooms);

    const roomMembers = io.sockets.adapter.rooms.get(room);

    socket.emit("room_joined", {
      room,
      success: true,
      memberCount: roomMembers?.size || 0,
    });
  });

  socket.on("leave_task_room", ({ projectId, taskId, activityId }) => {
    const room = `${projectId}-${taskId}${activityId ? `-${activityId}` : ""}`;

    socket.leave(room);

    const currentRooms = clientRooms.get(socket.id);
    if (currentRooms) {
      currentRooms.delete(room);
    }
  });

  socket.on("ping", () => {
    socket.emit("pong");
  });

  socket.on("test_emit", (data) => {
    socket.emit("test_response", { received: true, data });
  });

  socket.on("disconnect", (reason) => {
    const userInfo = socketUsers.get(socket.id);
    if (userInfo) {
      const { userId } = userInfo;
      const userSocketSet = userSockets.get(userId);

      if (userSocketSet) {
        userSocketSet.delete(socket.id);

        if (userSocketSet.size === 0) {
          userSockets.delete(userId);
        }
      }

      socketUsers.delete(socket.id);
    }

    clientRooms.delete(socket.id);
  });

  socket.on("error", (error) => {
    console.error(`Socket error for ${socket.id}:`, error);
  });
});

io.emitToUser = function (userId, event, data) {
  const socketIds = userSockets.get(userId);
  if (socketIds) {
    let emitCount = 0;
    socketIds.forEach((socketId) => {
      const socket = io.sockets.sockets.get(socketId);
      if (socket) {
        socket.emit(event, data);
        emitCount++;
      }
    });
    return emitCount;
  }
  return 0;
};

io.emitToUserInRoom = function (userId, room, event, data) {
  const socketIds = userSockets.get(userId);
  if (socketIds) {
    let emitCount = 0;
    socketIds.forEach((socketId) => {
      const socket = io.sockets.sockets.get(socketId);
      if (socket && socket.rooms.has(room)) {
        socket.emit(event, data);
        emitCount++;
      }
    });
    return emitCount;
  }
  return 0;
};

app.use((req, res, next) => {
  req.io = io;
  req.userSockets = userSockets;
  req.socketUsers = socketUsers;
  next();
});

app.set("io", io);
app.set("userSockets", userSockets);
app.set("socketUsers", socketUsers);

app.use("/api/login", Login);
app.use("/api/employeeRegister", EmployeeRegister);
app.use("/api/Profile", Profile);
app.use("/api/Images", express.static(path.join(__dirname, "Images")));
app.use("/api/InitiateInsert", clientIntiate);
app.use("/api/client_on_track", clientOnTrack);
app.use("/api/client_Budgetary", clientBudgetary);
app.use("/api/client_Outcome", clientOutcome);
app.use("/api/DeleteClient", clientDelete);
app.use("/api/access", AccessManagement);
app.use("/api/NewProjectDetails", NewProjectDetails);
app.use("/api/projects", Project_Details);
app.use("/api/tasks", TaskManagement);
app.use("/api/tasksReports", TaskReports);
app.use("/api/dayReport", DayReport)
app.use("/api/taskCommunicate", TaskCommunicate);
app.use("/api/resources", Resources);
app.use("/api/projectcategory", ProjectCategory);
app.use("/api/department", Department);
app.use("/api/designation", Designation);
app.use("/api/costcategory", CostCategory);
app.use("/api/notification", Notification);
app.use("/api/ReturnInvestment", ROI);
app.use("/api/events", Calendar);
app.use("/api/analytics", Analytics);
app.use("/api/roiNotifications", roiNotification);
app.use("/api/overdueProjects", overdueProjects);
app.use("/api/unscheduledTask", UnschedulesTask);


app.use((req, res, next) => {
  if (req.path.startsWith("/Images/")) {
    res.status(404).json({ error: "File not found" });
  } else {
    next();
  }
});

// const mongooseOptions = {};


//   mongooseOptions.tls = true;
//   mongooseOptions.tlsAllowInvalidCertificates = true;


// mongoose
//   .connect(process.env.MONGO_URI, mongooseOptions)
//   .then(() => {
//     server.listen(process.env.PORT, () => {
//       console.log(`Server running on port ${process.env.PORT}`);
//     });
//   })
//   .catch((err) => console.error("DB connection error:", err));


mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    server.listen(process.env.PORT, () => {
      console.log(`Server running on port ${process.env.PORT}`);
    });
  })
  .catch((err) => console.error("DB connection error:", err));
