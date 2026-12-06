import { backendUrl } from "../Utils/constant";
import { toast } from "react-toastify";

export const sendMessage = async (messageData, token, file = null) => {
  try {
    let body;
    const headers = {
      Authorization: `Bearer ${token}`,
    };

    if (file) {
      body = new FormData();
      Object.keys(messageData).forEach((key) => {
        if (messageData[key] !== null && messageData[key] !== undefined) {
          body.append(key, messageData[key]);
        }
      });
      body.append("file", file);
    } else {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(messageData);
    }

    const res = await fetch(`${backendUrl}/project/send-message`, {
      method: "POST",
      headers,
      body,
    });

    if (!res.ok) {
      const errorData = await res
        .json()
        .catch(() => ({ message: "Server error" }));
      throw new Error(errorData.message || "Failed to send message");
    }

    const responseData = await res.json();
    return responseData.data;
  } catch (error) {
    console.error("Error sending message:", error);
    toast.error(error.message || "An unexpected error occurred.");
    throw error;
  }
};

export const sendMessageToBot = async (messageData, token) => {
  try {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    const body = JSON.stringify(messageData);

    const res = await fetch(`${backendUrl}/send-message-to-bot`, {
      method: "POST",
      headers,
      body,
    });

    if (!res.ok) {
      const errorData = await res
        .json()
        .catch(() => ({ message: "Server error" }));
      throw new Error(errorData.message || "Failed to send message to bot");
    }

    const responseData = await res.json();
    return responseData.data;
  } catch (error) {
    console.error("Error sending message to bot:", error);
    toast.error(error.message || "An unexpected error occurred.");
    throw error;
  }
};

export const getConversations = async (
  token,
  {
    page = 1,
    limit = 10,
    role = "",
    account_type = "",
    username = "",
    conversation_id = "",
    session_id = "",
    dateFrom = "",
    dateTo = "",
  }
) => {
  try {
    // Build dynamic query params
    const params = new URLSearchParams();

    if (role) params.append("role", role);
    if (account_type) params.append("account_type", account_type);
    if (username) params.append("search", username);
    if (conversation_id) params.append("conversation_id", conversation_id);
    if (session_id) params.append("session_id", session_id);
    // "http://localhost:8000/api/v1/get-conversations?start_date=2023-01-01&end_date=2023-01-31"
    if (dateFrom) params.append("start_date", dateFrom);
    if (dateTo) params.append("end_date", dateTo);
    if (page) params.append("page", page);
    if (limit) params.append("limit", limit);

    const queryString = params.toString();

    const res = await fetch(
      `${backendUrl}/get-conversations${queryString ? `?${queryString}` : ""}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorData = await res
        .json()
        .catch(() => ({ message: "Server error" }));
      throw new Error(errorData.message || "Failed to fetch conversations");
    }

    const responseData = await res.json();
    return responseData;
  } catch (error) {
    console.error("Error fetching conversations:", error);
    toast.error(error.message || "An unexpected error occurred.");
    throw error;
  }
};

export const getMessages = async (conversationId, token) => {
  try {
    const res = await fetch(`${backendUrl}/get-message/${conversationId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      const errorData = await res
        .json()
        .catch(() => ({ message: "Server error" }));
      throw new Error(errorData.message || "Failed to fetch messages");
    }

    const responseData = await res.json();
    return responseData;
  } catch (error) {
    console.error("Error fetching messages:", error);
    toast.error(error.message || "An unexpected error occurred.");
    throw error;
  }
};

export const getDepartmentChats = async (
  projectId,
  deptId,
  token,
  page = 1
) => {
  try {
    const res = await fetch(
      `${backendUrl}/project/get-chats-department?project_id=${projectId}&dept_id=${deptId}&page=${page}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorData = await res
        .json()
        .catch(() => ({ message: "Server error" }));
      throw new Error(errorData.message || "Failed to fetch department chats");
    }

    const responseData = await res.json();
    return responseData.data;
  } catch (error) {
    console.error("Error fetching department chats:", error);
    toast.error(error.message || "An unexpected error occurred.");
    throw error;
  }
};

export const getPartnerChats = async (projectId, company_id, token) => {
  try {
    const res = await fetch(
      `${backendUrl}/project/get-chats-partner?project_id=${projectId}&company_id=${company_id}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      const errorData = await res
        .json()
        .catch(() => ({ message: "Server error" }));
      throw new Error(errorData.message || "Failed to fetch partner chats");
    }

    const responseData = await res.json();
    return responseData.data;
  } catch (error) {
    console.error("Error fetching partner chats:", error);
    toast.error(error.message || "An unexpected error occurred.");
    throw error;
  }
};
