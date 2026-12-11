import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { createAuthenticatedSocket } from "../utils/realtime";
import {
  getSellerAccessToken,
  getUserAccessToken,
} from "../utils/userAuth";

const NotificationBell = ({ role = "user", showLabel = false }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [tokenState, setTokenState] = useState({ role: "", token: "" });
  const accessToken = tokenState.role === role ? tokenState.token : "";
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const toastTimerRef = useRef(null);
  const seenNotificationIdsRef = useRef(new Set());
  const liveNotificationsRef = useRef(new Map());
  const unreadNotificationIdsRef = useRef(new Set());

  useEffect(() => {
    if (accessToken) {
      return undefined;
    }

    let isCurrent = true;
    const getToken =
      role === "seller" ? getSellerAccessToken : getUserAccessToken;

    getToken()
      .then((token) => {
        if (isCurrent) {
          setTokenState({ role, token });
          setErrorMessage("");
        }
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (
          !axios.isAxiosError(error) ||
          ![401, 403].includes(error.response?.status)
        ) {
          setErrorMessage(
            axios.isAxiosError(error)
              ? error.response?.data?.message || error.message
              : error instanceof Error
                ? error.message
                : "Unable to load notifications.",
          );
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [accessToken, pathname, role]);

  useEffect(() => {
    if (!accessToken) return undefined;
    let isCurrent = true;
    const socket = createAuthenticatedSocket(accessToken);

    const showNotification = (notification) => {
      if (!notification?._id) return;
      const alreadySeen = seenNotificationIdsRef.current.has(notification._id);
      seenNotificationIdsRef.current.add(notification._id);
      liveNotificationsRef.current.set(notification._id, notification);
      if (!alreadySeen) {
        setNotifications((existing) =>
          [notification, ...existing.filter((item) => item._id !== notification._id)]
            .slice(0, 50),
        );
        if (!notification.readAt) {
          unreadNotificationIdsRef.current.add(notification._id);
          setUnreadCount((count) => count + 1);
        }
        setToast(notification);
        setErrorMessage("");
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToast(null), 5000);
      }
    };

    socket.on("notification:new", showNotification);
    socket.on("notification:read", ({ notificationId }) => {
      const readAt = new Date().toISOString();
      if (unreadNotificationIdsRef.current.delete(notificationId)) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
      setNotifications((existing) =>
        existing.map((item) =>
          item._id === notificationId ? { ...item, readAt } : item,
        ),
      );
    });
    socket.on("notification:read-all", ({ readAt }) => {
      unreadNotificationIdsRef.current.clear();
      setNotifications((existing) =>
        existing.map((item) => ({ ...item, readAt })),
      );
      setUnreadCount(0);
    });
    socket.on("connect_error", (error) => {
      setErrorMessage(error.message || "Live notifications are unavailable.");
    });

    axios
      .get(`${import.meta.env.VITE_API_BASE_URL}/notifications`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      .then((response) => {
        if (!isCurrent || !Array.isArray(response.data.notifications)) return;
        const fetched = response.data.notifications;
        const merged = new Map(
          fetched.map((notification) => [notification._id, notification]),
        );
        for (const [id, notification] of liveNotificationsRef.current) {
          if (!merged.has(id)) merged.set(id, notification);
        }
        const sortedNotifications = [...merged.values()]
          .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
          .slice(0, 50);
        sortedNotifications.forEach((notification) =>
          seenNotificationIdsRef.current.add(notification._id),
        );
        unreadNotificationIdsRef.current = new Set(
          sortedNotifications
            .filter((notification) => !notification.readAt)
            .map((notification) => notification._id),
        );
        setNotifications(sortedNotifications);
        setUnreadCount((current) =>
          Math.max(
            Number(response.data.unreadCount) || 0,
            current,
            sortedNotifications.filter((item) => !item.readAt).length,
          ),
        );
      })
      .catch((error) => {
        if (!isCurrent) return;
        setErrorMessage(
          axios.isAxiosError(error)
            ? error.response?.data?.message || error.message
            : error instanceof Error
              ? error.message
              : "Unable to load notifications.",
        );
      });

    return () => {
      isCurrent = false;
      socket.disconnect();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [accessToken]);

  const markRead = async (notification) => {
    if (notification.readAt) return;
    try {
      await axios.patch(
        `${import.meta.env.VITE_API_BASE_URL}/notifications/${notification._id}/read`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setNotifications((existing) =>
        existing.map((item) =>
          item._id === notification._id
            ? { ...item, readAt: new Date().toISOString() }
            : item,
        ),
      );
      if (unreadNotificationIdsRef.current.delete(notification._id)) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to update this notification.",
      );
    }
  };

  const openNotification = async (notification) => {
    await markRead(notification);
    setToast(null);
    setIsOpen(false);

    if (notification.targetType === "conversation") {
      navigate(
        role === "seller"
          ? `/seller/chat/${notification.conversationId || notification.targetId}`
          : `/chat/${notification.conversationId || notification.targetId}`,
      );
      return;
    }

    if (role === "seller") {
      navigate(`/seller/orders?orderId=${notification.targetId}`);
    } else if (notification.conversationId) {
      navigate(`/chat/${notification.conversationId}`);
    } else {
      navigate(`/orders?orderId=${notification.targetId}`);
    }
  };

  const markAllRead = async () => {
    try {
      await axios.patch(
        `${import.meta.env.VITE_API_BASE_URL}/notifications/read-all`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const readAt = new Date().toISOString();
      unreadNotificationIdsRef.current.clear();
      setNotifications((existing) =>
        existing.map((item) => ({ ...item, readAt })),
      );
      setUnreadCount(0);
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to update notifications.",
      );
    }
  };

  if (!accessToken) return null;

  return (
    <>
      <div className="fixed right-4 top-4 z-[100]">
        <button
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
          aria-expanded={isOpen}
          className={`relative flex items-center justify-center rounded-full bg-white text-gray-700 shadow-sm ${
            showLabel
              ? "h-12 min-w-14 flex-col px-3 py-1"
              : "h-10 w-10"
          }`}
        >
          <i className="ri-notification-3-line text-xl" aria-hidden="true"></i>
          {showLabel && <span className="text-[10px]">Alerts</span>}
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </div>

      {isOpen && (
        <section
          className="fixed right-4 top-16 z-[110] max-h-[70dvh] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#f3eadc] bg-white shadow-xl"
          aria-label="Notifications"
        >
          <header className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <h2 className="text-sm font-bold text-gray-900">Notifications</h2>
            <button
              type="button"
              onClick={markAllRead}
              disabled={!unreadCount}
              className="text-xs font-semibold text-[#c66b38] disabled:text-gray-400"
            >
              Mark all read
            </button>
          </header>
          {errorMessage && (
            <p role="alert" className="px-4 py-2 text-xs text-red-600">
              {errorMessage}
            </p>
          )}
          <div className="max-h-[calc(70dvh-3.5rem)] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-gray-500">
                You’re all caught up.
              </p>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification._id}
                  type="button"
                  onClick={() => openNotification(notification)}
                  className={`block w-full border-b border-gray-100 px-4 py-3 text-left hover:bg-[#fffaf0] ${
                    notification.readAt ? "bg-white" : "bg-[#fff7ed]"
                  }`}
                >
                  <span className="flex items-start gap-2">
                    {!notification.readAt && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#f97316]" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-gray-900">
                        {notification.title}
                      </span>
                      <span className="mt-1 block text-xs text-gray-600">
                        {notification.body}
                      </span>
                      <span className="mt-1 block text-[10px] text-gray-400">
                        {new Date(notification.createdAt).toLocaleString()}
                      </span>
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </section>
      )}

      {toast && (
        <button
          type="button"
          onClick={() => openNotification(toast)}
          className="fixed left-1/2 top-3 z-[120] w-[min(34rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-2xl border border-[#f3eadc] bg-white p-4 text-left shadow-xl"
          aria-label={`${toast.title}. ${toast.body}. Open notification`}
        >
          <span className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fff0e5] text-[#c66b38]">
              <i className="ri-notification-3-line" aria-hidden="true"></i>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-gray-900">
                {toast.title}
              </span>
              <span className="mt-1 block truncate text-xs text-gray-600">
                {toast.body}
              </span>
              <span className="mt-2 block text-[10px] font-semibold text-[#c66b38]">
                Tap to open
              </span>
            </span>
            <span className="text-[10px] text-gray-400">5s</span>
          </span>
        </button>
      )}
    </>
  );
};

export default NotificationBell;
