// import { io } from "socket.io-client";
// import { getRecoil, setRecoil } from "recoil-nexus";
// import { socketUrl } from "../Utils/constant";
// import { chatMessagesState } from "../State/chatMessages";
// import {
//   notificationsState,
//   unreadNotificationsCountState,
// } from "../State/Notifications";
// import { userIdState } from "../State/User";

// let chatContext = {
//   page: null, // 'deal_chat' or 'project_chat'
//   projectId: null,
//   departmentId: null,
// };

// export const setSocketChatContext = (context) => {
//   chatContext = context;
// };

// export const initializeSocket = (setSocket, userDetails) => {
//   if (!userDetails?.user_id) return;

//   const socket = io(socketUrl, {
//     // path: "/ws/socket.io",
//     auth: {
//       user_id: userDetails.user_id,
//       token: localStorage.getItem("token"),
//     },
//     transports: ["websocket"],
//     withCredentials: true,
//   });

//   socket.on("connect", () => {
//     console.log("✅ Socket connected:", userDetails.user_id);
//   });

//   socket.on("disconnect", (reason) => {
//     console.log("❌ Socket disconnected:", reason);
//   });

//   socket.on("message", (data) => {
//     console.log(data);
//   });

//   socket.on("chat_message", ({ message: data }) => {
//     console.log("Message Event:", data);
//     const userId = getRecoil(userIdState);
//     if (userId === data?.sender_id) return;

//     if (data.project_id !== chatContext.projectId) {
//       return;
//     }

//     const messages = getRecoil(chatMessagesState);

//     if (chatContext.page === "deal_chat") {
//       if (data.is_partner_message) {
//         setRecoil(chatMessagesState, [...messages, data]);
//       }
//     } else if (chatContext.page === "project_chat") {
//       if (data.is_partner_message) {
//         setRecoil(chatMessagesState, [...messages, data]);
//       } else {
//         if (data.sender_dept_id === chatContext.departmentId) {
//           setRecoil(chatMessagesState, [...messages, data]);
//         }
//       }
//     }
//   });

//   socket.on("notification", (data) => {
//     const userId = getRecoil(userIdState);
//     const notifications = getRecoil(notificationsState);
//     const unreadCount = getRecoil(unreadNotificationsCountState);
//     const structure_data = convertToProperNotificationData(data, userId);
//     setRecoil(notificationsState, [structure_data, ...notifications]);
//     setRecoil(unreadNotificationsCountState, unreadCount + 1);
//   });

//   setSocket(socket);

//   // Cleanup function
//   return () => {
//     if (socket.connected) socket.disconnect();
//   };
// };

// // =======================================

// // helper function

// function convertToProperNotificationData(data, userId) {
//   return {
//     id: data.id,
//     title: data.title,
//     message: data.message,
//     type: data.type || "info",
//     status: "queued", // default
//     created_at: new Date().toISOString(), // current timestamp
//     user_id: userId || null, // optional if exists
//   };
// }

// src/Services/SocketService.js
import { io } from "socket.io-client";
import { getRecoil, setRecoil } from "recoil-nexus";
import { socketUrl } from "../Utils/constant";
import { chatMessagesState } from "../State/chatMessages";
import {
  notificationsState,
  unreadNotificationsCountState,
} from "../State/Notifications";
import { userIdState } from "../State/User";
import notificationSound from "../assets/sound/notification.dat.mp3";
import { processListLoadingState, PROCESS_STATUS_EVENT } from "./process";
import { MOCK_MODE } from "../Config/env";

const audio = new Audio(notificationSound);
let canPlaySound = true;

const playNotificationSound = () => {
  if (canPlaySound) {
    audio.play().catch((error) => {
      console.error("Error playing notification sound:", error);
    });
    canPlaySound = false;
    setTimeout(() => {
      canPlaySound = true;
    }, 1000); // 1-second cooldown
  }
};

let chatContext = {
  page: null, // 'deal_chat' or 'project_chat'
  projectId: null,
  departmentId: null,
};

export const setSocketChatContext = (context) => {
  chatContext = context;
};

// ==========================================
// 🔹 All notification handlers in one file
// ==========================================
const pushNotification = (data) => {
  playNotificationSound();
  const notifications = getRecoil(notificationsState);
  const unreadCount = getRecoil(unreadNotificationsCountState);

  // const formatted = {
  //   id: data.id || crypto.randomUUID(),
  //   title: data.title || "Notification",
  //   message: data.message || "",
  //   type: data.type || "info",
  //   status: "queued",
  //   created_at: data.created_at || new Date().toISOString(),
  //   user_id: userId,
  // };

  // console.log(data);
  setRecoil(notificationsState, [data?.data, ...notifications]);
  setRecoil(unreadNotificationsCountState, unreadCount + 1);
};

// List all notification event names here
const notificationEvents = [
  "notification",
  "welcome_user",
  "verify_account",
  "welcome_partner",
  "reset_password",
  "new_partner_signup",
  "user_approved",
  "partner_approved",
  "new_deal",
  "new_project",
  "new_partner_existing_project",
  "file_uploaded",
  "chat_mention",
  "qrf_status_change",
  "boq_status_change",
  "deal_status_change",
  "deal_stage_change",
  "department_status_change",
  "stage_status_change",
  "project_assigned",
  "department_assigned",
  "deal_assigned",
];

// ==========================================
// 🔹 Socket initialization
// ==========================================
export const initializeSocket = (setSocket, userDetails) => {
  if (MOCK_MODE || !socketUrl || !userDetails?.user_id) return;

  const socket = io(socketUrl, {
    auth: {
      user_id: userDetails.user_id,
      token: localStorage.getItem("token"),
    },
    transports: ["websocket"],
    withCredentials: true,
  });

  socket.on("connect", () => {
    console.log("✅ Socket connected:", userDetails.user_id);
  });

  socket.on("disconnect", (reason) => {
    console.log("❌ Socket disconnected:", reason);
  });

  socket.on("chat_bot_message", (data) => {
    console.log("Message:", data);
  });

  socket.on("chat_message", ({ message: data }) => {
    const userId = getRecoil(userIdState);
    if (userId === data?.sender_id) return;

    if (data.project_id !== chatContext.projectId) return;

    const messages = getRecoil(chatMessagesState);

    if (chatContext.page === "deal_chat") {
      if (data.is_partner_message)
        setRecoil(chatMessagesState, [data, ...messages]);
    } else if (chatContext.page === "project_chat") {
      if (data.is_partner_message)
        setRecoil(chatMessagesState, [...messages, data]);
      else if (data.sender_dept_id === chatContext.departmentId)
        setRecoil(chatMessagesState, [...messages, data]);
    }
  });

  // 🔹 Register all notification events dynamically
  notificationEvents.forEach((eventName) => {
    socket.on(eventName, (data) => {
      pushNotification(data);
      console.log(data);
      // Tell every open screen that a document's extraction status changed, so
      // Extraction and QRF screens refresh without a page reload.
      if (
        data?.data?.key === "qrf_status_change" ||
        data?.data?.key === "boq_status_change"
      ) {
        window.dispatchEvent(
          new CustomEvent(PROCESS_STATUS_EVENT, {
            detail: { projectId: data?.data?.project_id, processId: data?.data?.process_id },
          })
        );
      }
      if (data?.data?.key === "qrf_status_change") {
        const currentUrl = window.location.href;
        const projectId = data?.data?.project_id;
        if (
          currentUrl.includes(`/projects/${projectId}`) &&
          currentUrl.includes("tab=process")
        ) {
          setRecoil(processListLoadingState, true);
        }
      }
    });
  });

  setSocket(socket);

  // Cleanup
  return () => {
    if (socket.connected) socket.disconnect();
  };
};