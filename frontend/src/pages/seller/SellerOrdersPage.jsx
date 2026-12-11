import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { getSellerAccessToken } from "../../utils/userAuth";
import { createAuthenticatedSocket } from "../../utils/realtime";

const formatPrice = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) / 100);

const SellerOrdersPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const highlightedOrderId = searchParams.get("orderId");
  const [accessToken, setAccessToken] = useState("");
  const [orders, setOrders] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [selectedTab, setSelectedTab] = useState(() =>
    highlightedOrderId ? "orders" : "messages",
  );
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const [acceptingOrderId, setAcceptingOrderId] = useState("");
  const activeTab = highlightedOrderId ? "orders" : selectedTab;

  useEffect(() => {
    let isCurrent = true;
    getSellerAccessToken()
      .then((token) => {
        if (isCurrent) setAccessToken(token);
      })
      .catch((error) => {
        if (!isCurrent) return;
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
  }, []);

  useEffect(() => {
    if (!accessToken) return undefined;
    let isCurrent = true;

    const fetchData = async () => {
      setStatus("loading");
      setErrorMessage("");
      try {
        const headers = { Authorization: `Bearer ${accessToken}` };
        const [orderResponse, conversationResponse] = await Promise.all([
          axios.get(`${import.meta.env.VITE_API_BASE_URL}/orders/seller`, {
            headers,
          }),
          axios.get(
            `${import.meta.env.VITE_API_BASE_URL}/conversations/mine`,
            { headers },
          ),
        ]);
        if (
          !Array.isArray(orderResponse.data.orders) ||
          !Array.isArray(conversationResponse.data.conversations)
        ) {
          throw new Error("The server returned invalid seller order data.");
        }
        if (isCurrent) {
          setOrders(orderResponse.data.orders);
          setConversations(conversationResponse.data.conversations);
          setStatus("loaded");
        }
      } catch (error) {
        if (!isCurrent) return;
        setErrorMessage(
          axios.isAxiosError(error)
            ? error.response?.data?.message || error.message
            : error instanceof Error
              ? error.message
              : "Unable to load seller orders.",
        );
        setStatus("error");
      }
    };

    fetchData();
    return () => {
      isCurrent = false;
    };
  }, [accessToken, refreshCount]);

  useEffect(() => {
    if (!accessToken) return undefined;
    const socket = createAuthenticatedSocket(accessToken);
    const refresh = () => setRefreshCount((count) => count + 1);
    socket.on("conversation:updated", refresh);
    socket.on("order:updated", refresh);
    socket.on("connect_error", (error) => {
      setErrorMessage(error.message || "Live order updates are unavailable.");
    });
    return () => socket.disconnect();
  }, [accessToken]);

  useEffect(() => {
    if (
      status === "loaded" &&
      activeTab === "orders" &&
      highlightedOrderId &&
      orders.some((order) => order._id === highlightedOrderId)
    ) {
      document
        .getElementById(`order-${highlightedOrderId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeTab, highlightedOrderId, orders, status]);

  const acceptOrder = async (orderId) => {
    if (acceptingOrderId) return;
    setAcceptingOrderId(orderId);
    setErrorMessage("");
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/orders/seller/${orderId}/accept`,
        {},
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setOrders((existing) =>
        existing.map((order) =>
          order._id === orderId ? response.data.order : order,
        ),
      );
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to accept this order.",
      );
      setRefreshCount((count) => count + 1);
    } finally {
      setAcceptingOrderId("");
    }
  };

  return (
    <main className="min-h-dvh bg-[#fffaf0] px-4 pb-8 pt-5">
      <header className="mx-auto mb-5 flex w-full max-w-2xl items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/seller/profile")}
          aria-label="Go back"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm"
        >
          <i className="ri-arrow-left-line" aria-hidden="true"></i>
        </button>
        <div>
          <h1 className="text-lg font-bold text-gray-900">Restaurant inbox</h1>
          <p className="text-xs text-gray-500">Messages, quotes, and orders</p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-2xl">
        <nav className="mb-4 grid grid-cols-2 rounded-xl bg-white p-1 shadow-sm" aria-label="Restaurant inbox sections">
          {[
            { id: "messages", label: `Messages (${conversations.length})` },
            { id: "orders", label: `Orders (${orders.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSelectedTab(tab.id);
                if (highlightedOrderId) {
                  navigate("/seller/orders", { replace: true });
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
              onClick={() => setRefreshCount((count) => count + 1)}
              className="shrink-0 font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {status === "loading" ? (
          <p className="py-12 text-center text-sm text-gray-500" role="status">
            Loading restaurant inbox...
          </p>
        ) : status === "error" ? null : activeTab === "messages" ? (
          conversations.length === 0 ? (
            <p className="rounded-2xl bg-white p-8 text-center text-sm text-gray-500">
              Customer food inquiries will appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {conversations.map((conversation) => (
                <button
                  key={conversation._id}
                  type="button"
                  onClick={() => navigate(`/seller/chat/${conversation._id}`)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-[#f3eadc] bg-white p-3 text-left shadow-sm"
                >
                  <video
                    src={conversation.foodVideo}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-16 w-16 shrink-0 rounded-xl bg-black object-cover"
                    aria-label={`${conversation.foodName} reel`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-gray-900">
                      {conversation.userName}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-gray-500">
                      {conversation.foodName}
                    </span>
                    <span className="mt-1 block truncate text-xs text-gray-600">
                      {conversation.lastMessage || "New food inquiry"}
                    </span>
                  </span>
                  <span className="rounded-full bg-[#fff0e5] px-2 py-1 text-[10px] font-semibold capitalize text-[#c66b38]">
                    {conversation.status.replaceAll("_", " ")}
                  </span>
                </button>
              ))}
            </div>
          )
        ) : orders.length === 0 ? (
          <p className="rounded-2xl bg-white p-8 text-center text-sm text-gray-500">
            Confirmed customer orders will appear here.
          </p>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <article
                key={order._id}
                id={`order-${order._id}`}
                className={`flex items-center gap-3 rounded-2xl border bg-white p-3 shadow-sm ${
                  highlightedOrderId === order._id
                    ? "border-[#f97316] ring-2 ring-orange-200"
                    : "border-[#f3eadc]"
                }`}
              >
                <video
                  src={order.foodVideo}
                  muted
                  playsInline
                  preload="metadata"
                  className="h-20 w-20 shrink-0 rounded-xl bg-black object-cover"
                  aria-label={`${order.foodName} order`}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-bold text-gray-900">
                    {order.foodName}
                  </h2>
                  <p className="mt-1 text-sm font-semibold text-gray-800">
                    {formatPrice(order.amount)}
                  </p>
                  <p className="mt-1 text-xs capitalize text-gray-500">
                    {order.status.replaceAll("_", " ")}
                  </p>
                  {order.deliveryAddress && (
                    <div className="mt-2 text-xs text-gray-600">
                      <p>Deliver to: {order.deliveryAddress}</p>
                      {order.deliveryLocation && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${order.deliveryLocation.lat},${order.deliveryLocation.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-block font-semibold text-[#c66b38]"
                        >
                          Open directions
                        </a>
                      )}
                    </div>
                  )}
                  {["placed", "accepted"].includes(order.status) &&
                    order.deliveryDueAt && (
                    <p className="mt-1 text-xs text-gray-500">
                      Accepted {new Date(order.acceptedAt).toLocaleTimeString()}
                    </p>
                  )}
                  {order.status === "placed" && !order.deliveryDueAt && (
                    <button
                      type="button"
                      disabled={Boolean(acceptingOrderId)}
                      onClick={() => acceptOrder(order._id)}
                      className="mt-2 rounded-lg bg-[#f97316] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {acceptingOrderId === order._id
                        ? "Accepting..."
                        : "Accept order"}
                    </button>
                  )}
                </div>
                {order.conversation && (
                  <button
                    type="button"
                    onClick={() => navigate(`/seller/chat/${order.conversation}`)}
                    className="rounded-lg border border-[#f97316] px-2 py-1.5 text-xs font-semibold text-[#c66b38]"
                  >
                    Chat
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};

export default SellerOrdersPage;
