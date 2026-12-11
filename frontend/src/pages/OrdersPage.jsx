import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import Navbar from "../components/Navbar";
import { getUserAccessToken } from "../utils/userAuth";
import { createAuthenticatedSocket } from "../utils/realtime";

const tabs = [
  { id: "ongoing", label: "Ongoing" },
  { id: "cancelled", label: "Cancelled" },
  { id: "delivered", label: "Delivered" },
];

const getRemainingTime = (deliveryDueAt, now) =>
  Math.max(0, new Date(deliveryDueAt).getTime() - now);

const formatCountdown = (milliseconds) => {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

const formatDate = (date) =>
  new Date(date).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

const OrdersPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const highlightedOrderId = searchParams.get("orderId");
  const [accessToken, setAccessToken] = useState("");
  const [orders, setOrders] = useState([]);
  const [selectedTab, setSelectedTab] = useState("ongoing");
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const [now, setNow] = useState(0);
  const [cancellingOrderId, setCancellingOrderId] = useState("");
  const targetedOrder = orders.find((order) => order._id === highlightedOrderId);
  const activeTab =
    highlightedOrderId && targetedOrder
      ? ["cancelled", "delivered"].includes(targetedOrder.status)
        ? targetedOrder.status
        : "ongoing"
      : selectedTab;

  useEffect(() => {
    let isCurrent = true;

    getUserAccessToken()
      .then((token) => {
        if (isCurrent) {
          setAccessToken(token);
        }
      })
      .catch((error) => {
        if (!isCurrent) {
          return;
        }

        if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status)) {
          navigate("/user/login", { replace: true });
          return;
        }

        setErrorMessage(
          axios.isAxiosError(error)
            ? error.response?.data?.message || error.message
            : error instanceof Error
              ? error.message
              : "Unable to authenticate your account.",
        );
        setStatus("error");
      });

    return () => {
      isCurrent = false;
    };
  }, [navigate]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    let isCurrent = true;

    const fetchOrders = async () => {
      try {
        const response = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL}/orders`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        if (!Array.isArray(response.data.orders)) {
          throw new Error("The server returned an invalid order list.");
        }

        if (isCurrent) {
          setOrders(response.data.orders);
          setStatus("loaded");
          setErrorMessage("");
        }
      } catch (error) {
        if (!isCurrent) {
          return;
        }

        setErrorMessage(
          axios.isAxiosError(error)
            ? error.response?.data?.message || error.message
            : error instanceof Error
              ? error.message
              : "Unable to load your orders.",
        );
        setStatus("error");
      }
    };

    fetchOrders();

    return () => {
      isCurrent = false;
    };
  }, [accessToken, refreshCount]);

  useEffect(() => {
    if (!accessToken) {
      return undefined;
    }

    const socket = createAuthenticatedSocket(accessToken);
    socket.on("order:updated", () => {
      setRefreshCount((count) => count + 1);
    });
    socket.on("connect_error", (error) => {
      setErrorMessage(error.message || "Live order updates are unavailable.");
    });
    return () => socket.disconnect();
  }, [accessToken]);

  useEffect(() => {
    const updateTime = () => setNow(Date.now());
    const initialTimer = setTimeout(updateTime, 0);
    const interval = setInterval(updateTime, 1000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const nextDueTime = orders
      .filter(
        (order) =>
          order.status === "accepted" ||
          (order.status === "placed" && order.deliveryDueAt),
      )
      .map((order) => new Date(order.deliveryDueAt).getTime())
      .filter((time) => time > Date.now())
      .sort((a, b) => a - b)[0];

    if (!nextDueTime) {
      return undefined;
    }

    const timer = setTimeout(
      () => setRefreshCount((count) => count + 1),
      Math.max(0, nextDueTime - Date.now() + 250),
    );
    return () => clearTimeout(timer);
  }, [orders]);

  useEffect(() => {
    if (status === "loaded" && highlightedOrderId) {
      document
        .getElementById(`order-${highlightedOrderId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeTab, highlightedOrderId, orders, status]);

  const visibleOrders = useMemo(
    () =>
      orders.filter((order) => {
        if (activeTab === "ongoing") {
          return (
            order.status === "placed" ||
            order.status === "accepted" ||
            order.status === "cancelling"
          );
        }
        return order.status === activeTab;
      }),
    [activeTab, orders],
  );

  const handleCancel = async (order) => {
    if (cancellingOrderId) {
      return;
    }

    setCancellingOrderId(order._id);
    setErrorMessage("");

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/orders/${order._id}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setOrders((existingOrders) =>
        existingOrders.map((existingOrder) =>
          existingOrder._id === order._id
            ? response.data.order
            : existingOrder,
        ),
      );
      window.alert(response.data.message);
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to cancel this order.",
      );
      setRefreshCount((count) => count + 1);
    } finally {
      setCancellingOrderId("");
    }
  };

  return (
    <main className="min-h-dvh bg-[#fffaf0] px-4 pb-24 pt-5">
      <header className="mx-auto mb-5 flex w-full max-w-xl items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm"
        >
          <i className="ri-arrow-left-line" aria-hidden="true"></i>
        </button>
        <div>
          <h1 className="text-lg font-bold text-gray-900">My Orders</h1>
          <p className="text-xs text-gray-500">Track your food orders</p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-xl">
        <nav
          aria-label="Order status"
          className="mb-4 grid grid-cols-3 rounded-xl bg-white p-1 shadow-sm"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSelectedTab(tab.id);
                if (highlightedOrderId) {
                  navigate("/orders", { replace: true });
                }
              }}
              aria-pressed={activeTab === tab.id}
              className={`rounded-lg py-2 text-xs font-semibold ${
                activeTab === tab.id
                  ? "bg-[#fff0e5] text-[#c66b38]"
                  : "text-gray-500"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {errorMessage && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-white p-3 text-sm text-red-600 shadow-sm">
            <p role="alert">{errorMessage}</p>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                setRefreshCount((count) => count + 1);
              }}
              className="shrink-0 font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {status === "loading" ? (
          <p className="py-12 text-center text-sm text-gray-500" role="status">
            Loading your orders...
          </p>
        ) : visibleOrders.length === 0 ? (
          <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl bg-white px-6 text-center shadow-sm">
            <i
              className="ri-shopping-bag-3-line text-4xl text-[#d17a45]"
              aria-hidden="true"
            ></i>
            <h2 className="mt-3 text-sm font-bold text-gray-900">
              No {activeTab} orders
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Your food orders will appear here.
            </p>
          </section>
        ) : (
          <div className="space-y-3">
            {visibleOrders.map((order) => {
              const timeLeft = now &&
                (order.status === "accepted" ||
                  (order.status === "placed" && order.deliveryDueAt)) &&
                order.deliveryDueAt
                ? getRemainingTime(order.deliveryDueAt, now)
                : null;
              const hasDelivered = order.status === "delivered" ||
                (["placed", "accepted"].includes(order.status) && timeLeft === 0);

              return (
                <article
                  key={order._id}
                  id={`order-${order._id}`}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${
                    highlightedOrderId === order._id
                      ? "border-[#f97316] ring-2 ring-orange-200"
                      : "border-[#f3eadc]"
                  }`}
                >
                  <div className="flex gap-3 p-3">
                    <video
                      src={order.foodVideo}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-24 w-24 shrink-0 rounded-xl bg-black object-cover"
                      aria-label={`${order.foodName} order`}
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-sm font-bold text-gray-900">
                        {order.foodName}
                      </h2>
                      <p className="mt-1 text-sm font-semibold text-gray-800">
                        {new Intl.NumberFormat("en-IN", {
                          style: "currency",
                          currency: order.currency,
                        }).format(order.amount / 100)}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-[#c66b38]">
                        <i
                          className={
                            order.status === "cancelled"
                              ? "ri-close-circle-line"
                              : hasDelivered
                                ? "ri-checkbox-circle-line"
                                : "ri-time-line"
                          }
                          aria-hidden="true"
                        ></i>
                        {order.status === "cancelled"
                          ? "Cancelled"
                          : hasDelivered
                            ? "Delivered"
                            : order.status === "cancelling"
                              ? "Processing cancellation..."
                              : order.status === "placed"
                                ? order.deliveryDueAt
                                  ? "On the way"
                                  : "Waiting for restaurant"
                                : "Preparing your order"}
                      </p>
                      {(order.status === "accepted" ||
                        (order.status === "placed" && order.deliveryDueAt)) &&
                        !hasDelivered && (
                        <p className="mt-1 text-xs text-gray-500">
                          {timeLeft === null
                            ? "Checking delivery time..."
                            : `Delivery in ${formatCountdown(timeLeft)}`}
                        </p>
                      )}
                    </div>
                  </div>
                  {order.deliveryAddress && (
                    <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-600">
                      Delivering to: {order.deliveryAddress}
                    </p>
                  )}
                  <div className="flex items-center justify-between border-t border-gray-100 px-3 py-2 text-[10px] text-gray-400">
                    <span>
                      {order.status === "cancelled" && order.cancelledAt
                        ? `Cancelled ${formatDate(order.cancelledAt)}`
                        : hasDelivered && order.deliveredAt
                          ? `Delivered ${formatDate(order.deliveredAt)}`
                        : order.placedAt
                          ? `Ordered ${formatDate(order.placedAt)}`
                          : ""}
                    </span>
                    {order.status === "cancelled" ? (
                      <button
                        type="button"
                        disabled
                        className="rounded-lg px-2 py-1 font-semibold text-gray-400"
                      >
                        Order cancelled
                      </button>
                    ) : ["placed", "accepted"].includes(order.status) && !hasDelivered ? (
                      <button
                        type="button"
                        disabled={Boolean(cancellingOrderId) || !now}
                        onClick={() => handleCancel(order)}
                        className="rounded-lg px-2 py-1 font-semibold text-red-600 disabled:opacity-50"
                      >
                        {cancellingOrderId === order._id
                          ? "Cancelling..."
                          : "Cancel order"}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      <Navbar />
    </main>
  );
};

export default OrdersPage;
