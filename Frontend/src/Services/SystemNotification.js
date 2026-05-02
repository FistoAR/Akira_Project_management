import { useEffect } from "react";
import { getSocket } from "../utils/SocketManager";
import socketManager from "../utils/SocketManager";
import { useNotification } from "../components/NotificationContext";

let SOCKET_INITIALIZED = false;

const getUserData = () => {
  const userData = JSON.parse(
    localStorage.getItem("user") || sessionStorage.getItem("user") || "{}"
  );
  return userData?.id || userData?._id;
};

const playNotificationSound = () => {
  const sound = new Audio("/notificationAudio.wav");
  sound.volume = 0.5;
  sound.play().catch((err) => console.log("Sound error:", err));
};

let notifyFunction = null;

const handleSystemNotification = (data) => {
  const currentUserId = getUserData();

  if (data.message.senderId === currentUserId) return;

  if (data.receiverIds && Array.isArray(data.receiverIds)) {
    const isReceiver = data.receiverIds.some(
      (receiverId) => receiverId.toString() === currentUserId.toString()
    );
    if (!isReceiver) return;
  }

  if (Notification.permission === "granted") {
    new Notification(
      `Message from ${data.message.senderDetails.employeeName} ( ${data.projectName} )`,
      {
        body: `${data.message.message || "You have a new update."} `,
        icon: "/AkiraNotification.png",
        tag: `system-${data.message._id || Date.now()}`,
      }
    );
    playNotificationSound();
  } else if (notifyFunction) {
    notifyFunction({
      title: "Info",
      message:
        `You have message from ${data.message.senderDetails.employeeName} \nPlease enable notifications in your browser settings. `,
    });
  }
};

const handleCalendarEventCreated = (data) => {
  const currentUserId = getUserData();

  if (data.data?.employeeID === currentUserId) {
    return;
  }

  if (Notification.permission === "granted") {
    try {
      const notification = new Notification("📅 New Calendar Event", {
        body: `${data.data.title} - ${data.data.eventtype}`,
        icon: "/AkiraNotification.png",
        tag: `calendar-${data.data._id || data.data.id}`,
        requireInteraction: false,
        silent: false,
        renotify: true,
      });

      notification.onerror = (error) => {
        console.error("Notification error:", error);
      };

      notification.onclick = () => {
        window.focus();
        notification.close();
      };

      setTimeout(() => playNotificationSound(), 100);
    } catch (error) {
      console.error("Failed to create notification:", error);
    }
  } else if (notifyFunction) {
    notifyFunction({
      title: "Info",
      message:
        `📅 New Calendar Event \nPlease enable notifications in your browser settings. `,
    });
  }
};

const handleCalendarEventUpdated = (data) => {
  const currentUserId = getUserData();

  if (data.data?.employeeID === currentUserId) {
    return;
  }

  if (Notification.permission === "granted") {
    try {
      const notification = new Notification("📅 Calendar Event Updated", {
        body: `${data.data.title} has been updated`,
        icon: "/AkiraNotification.png",
        tag: `calendar-update-${data.data._id || data.data.id}`,
        requireInteraction: false,
        silent: false,
        renotify: true,
      });

      notification.onerror = (e) => console.error("Error:", e);

      setTimeout(() => playNotificationSound(), 100);
    } catch (error) {
      console.error("Notification error:", error);
    }
  } else if (notifyFunction) {
    notifyFunction({
      title: "Info",
      message:
          `📅 Calendar Event Updated \nPlease enable notifications in your browser settings. `,
    });
  }
};

const handleCalendarEventDeleted = (data) => {
  const currentUserId = getUserData();

  if (data.empID === currentUserId) {
    return;
  }

  if (Notification.permission === "granted") {
    try {
      const notification = new Notification(`📅 Calendar Event Deleted`, {
        body: `${data.title} has been removed`,
        icon: "/AkiraNotification.png",
        tag: `calendar-delete-${data.id || Date.now()}`,
        requireInteraction: false,
        silent: false,
        renotify: true,
      });

      notification.onerror = (e) => console.error("Error:", e);

      setTimeout(() => playNotificationSound(), 100);
    } catch (error) {
      console.error("Notification error:", error);
    }
  } else if (notifyFunction) {
    notifyFunction({
      title: "Info",
      message:
          `📅 Calendar Event Deleted \nPlease enable notifications in your browser settings. `,
    });
  }
};

const registerSocketHandlers = (socket) => {
  socket.off("system_notification");
  socket.off("calendar_event_created");
  socket.off("calendar_event_updated");
  socket.off("calendar_event_deleted");

  socket.on("system_notification", handleSystemNotification);
  socket.on("calendar_event_created", handleCalendarEventCreated);
  socket.on("calendar_event_updated", handleCalendarEventUpdated);
  socket.on("calendar_event_deleted", handleCalendarEventDeleted);
};

export const SystemNotification = () => {
  const { notify } = useNotification();

  useEffect(() => {
    if (SOCKET_INITIALIZED) {
      return;
    }

    SOCKET_INITIALIZED = true;

    notifyFunction = notify;

    const socket = getSocket();

    const notifySound = new Audio("/notificationAudio.wav");
    notifySound.load();

    socketManager.joinCalendarRoom();

    setTimeout(() => {
      registerSocketHandlers(socket);
    }, 500);

    if (Notification.permission === "default") {
      Notification.requestPermission().then((permission) => {

        if (permission === "denied") {
          notify({
            title: "Info",
            message:
              `Browser notification permission denied. \nPlease enable notifications in your browser settings to receive desktop alerts.`,
          });
        }
      });
    } else if (Notification.permission === "denied") {
      notify({
        title: "Info",
        message:
          `Need permission to push notifications \nPlease enable notifications in your browser settings.`,
      });
    }

    return () => {
    };
  }, [notify]);
};

export const cleanupSocket = () => {

  const socket = getSocket();

  socket.off("system_notification");
  socket.off("calendar_event_created");
  socket.off("calendar_event_updated");
  socket.off("calendar_event_deleted");

  notifyFunction = null;

  SOCKET_INITIALIZED = false;

  socketManager.disconnect();

};

