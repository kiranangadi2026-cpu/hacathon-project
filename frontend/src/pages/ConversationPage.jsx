import axios from "axios";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { createAuthenticatedSocket } from "../utils/realtime";
import {
  getSellerAccessToken,
  getUserAccessToken,
} from "../utils/userAuth";

const formatPrice = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) / 100);

const loadRazorpayCheckout = () =>
  new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => {
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });

const ConversationPage = ({ sellerView = false }) => {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const [accessToken, setAccessToken] = useState("");
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [order, setOrder] = useState(null);
  const [draft, setDraft] = useState("");
  const [additionalAmount, setAdditionalAmount] = useState("");
  const [quoteNote, setQuoteNote] = useState("");
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isOrdering, setIsOrdering] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let isCurrent = true;

    const loadConversation = async () => {
      try {
        const token = sellerView
          ? await getSellerAccessToken()
          : await getUserAccessToken();
        const response = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL}/conversations/${conversationId}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!response.data.conversation || !Array.isArray(response.data.messages)) {
          throw new Error("The server returned an invalid conversation.");
        }

        if (isCurrent) {
          setAccessToken(token);
          setConversation(response.data.conversation);
          setMessages(response.data.messages);
          setOrder(response.data.order || null);
          setStatus("loaded");
        }
      } catch (error) {
        if (!isCurrent) {
          return;
        }

        if (
          axios.isAxiosError(error) &&
          [401, 403].includes(error.response?.status)
        ) {
          navigate(sellerView ? "/seller/login" : "/user/login", {
            replace: true,
          });
          return;
        }

        setErrorMessage(
          axios.isAxiosError(error)
            ? error.response?.data?.message || error.message
            : error instanceof Error
              ? error.message
              : "Unable to load this conversation.",
        );
        setStatus("error");
      }
    };

    loadConversation();
    return () => {
      isCurrent = false;
    };
  }, [conversationId, navigate, sellerView]);

  useEffect(() => {
    if (!accessToken || !conversationId) {
      return undefined;
    }

    const socket = createAuthenticatedSocket(accessToken);
    socket.on("connect", () => {
      socket.emit("conversation:join", conversationId, (result) => {
        if (!result?.success) {
          setErrorMessage(result?.message || "Unable to join live chat.");
        }
      });
    });
    socket.on("connect_error", (error) => {
      setErrorMessage(error.message || "Live chat connection failed.");
    });
    socket.on("chat:message", (message) => {
      setMessages((existing) =>
        existing.some((item) => item._id === message._id)
          ? existing
          : [...existing, message],
      );
    });
    socket.on("conversation:updated", ({ conversation: updated }) => {
      if (updated?._id === conversationId) {
        setConversation((existing) => ({ ...existing, ...updated }));
      }
    });
    socket.on("order:updated", ({ order: updated }) => {
      if (updated) {
        setOrder((existing) =>
          existing?._id === updated._id ? { ...existing, ...updated } : updated,
        );
      }
    });

    return () => socket.disconnect();
  }, [accessToken, conversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const addMessage = (message) => {
    setMessages((existing) =>
      existing.some((item) => item._id === message._id)
        ? existing
        : [...existing, message],
    );
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || isSending) {
      return;
    }

    setIsSending(true);
    setErrorMessage("");
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/conversations/${conversationId}/messages`,
        { text },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      addMessage(response.data.message);
      setDraft("");
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to send your message.",
      );
    } finally {
      setIsSending(false);
    }
  };

  const sendQuote = async (event) => {
    event.preventDefault();
    const amount = Number(additionalAmount);
    if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(amount * 100)) {
      setErrorMessage("Enter a valid additional amount in rupees.");
      return;
    }

    setIsSending(true);
    setErrorMessage("");
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/conversations/${conversationId}/quote`,
        { additionalAmount: amount, note: quoteNote },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setConversation(response.data.conversation);
      addMessage(response.data.message);
      setQuoteNote("");
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to update the quote.",
      );
    } finally {
      setIsSending(false);
    }
  };

  const verifyPayment = async (orderId, paymentData) => {
    setIsOrdering(true);
    setErrorMessage("");
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/orders/${orderId}/verify-payment`,
        paymentData,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setOrder(response.data.order);
      setPendingVerification(null);
    } catch (error) {
      setPendingVerification({ orderId, paymentData });
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message ||
            "Payment was received, but confirmation failed. Retry confirmation."
          : error instanceof Error
            ? error.message
            : "Payment was received, but confirmation failed.",
      );
    } finally {
      setIsOrdering(false);
    }
  };

  const confirmQuote = async () => {
    if (isOrdering || !conversation) {
      return;
    }

    setIsOrdering(true);
    setErrorMessage("");
    try {
      if (!(await loadRazorpayCheckout())) {
        throw new Error("Unable to load Razorpay checkout. Please try again.");
      }

      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/orders/from-conversation`,
        { conversationId },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const checkoutOrder = response.data;
      if (
        !checkoutOrder.orderId ||
        !checkoutOrder.razorpayOrderId ||
        !checkoutOrder.keyId
      ) {
        throw new Error("The server returned incomplete payment details.");
      }

      const checkout = new window.Razorpay({
        key: checkoutOrder.keyId,
        amount: checkoutOrder.amount,
        currency: checkoutOrder.currency,
        name: "BiteReel",
        description: conversation.foodName,
        order_id: checkoutOrder.razorpayOrderId,
        prefill: checkoutOrder.prefill,
        theme: { color: "#f97316" },
        handler: (paymentData) => {
          void verifyPayment(checkoutOrder.orderId, paymentData);
        },
        modal: {
          ondismiss: () => setIsOrdering(false),
        },
      });
      checkout.on("payment.failed", (failure) => {
        setErrorMessage(
          failure.error?.description || "Payment failed. Please try again.",
        );
        setIsOrdering(false);
      });
      checkout.open();
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to start checkout.",
      );
      setIsOrdering(false);
    }
  };

  if (status === "loading") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#fffaf0]" role="status">
        Loading conversation...
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#fffaf0] p-6 text-center">
        <p role="alert">{errorMessage}</p>
        <button
          type="button"
          onClick={() => navigate(sellerView ? "/seller/orders" : "/orders")}
          className="rounded-lg bg-[#f97316] px-4 py-2 text-sm font-semibold text-white"
        >
          Go back
        </button>
      </main>
    );
  }

  const totalAmount =
    conversation.baseAmount + (conversation.quote?.additionalAmount || 0);

  return (
    <main className="mx-auto flex h-dvh max-w-xl flex-col bg-[#fffaf0]">
      <header className="flex items-center gap-3 border-b border-[#f3eadc] bg-white px-4 py-3">
        <button
          type="button"
          onClick={() => navigate(sellerView ? "/seller/orders" : "/orders")}
          aria-label="Go back"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#fffaf0]"
        >
          <i className="ri-arrow-left-line" aria-hidden="true"></i>
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold text-gray-900">
            {sellerView ? conversation.userName : conversation.sellerName}
          </h1>
          <p className="truncate text-xs text-gray-500">
            {conversation.foodName}
          </p>
        </div>
      </header>

      <section className="flex items-center gap-3 border-b border-[#f3eadc] bg-white/70 px-4 py-3">
        {conversation.foodVideo && (
          <video
            src={conversation.foodVideo}
            muted
            playsInline
            preload="metadata"
            className="h-14 w-14 rounded-lg bg-black object-cover"
            aria-label={`${conversation.foodName} reel`}
          />
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-gray-900">
            {conversation.foodName}
          </p>
          <p className="text-xs text-gray-500">
            Base price: {formatPrice(conversation.baseAmount)}
          </p>
        </div>
      </section>

      {errorMessage && (
        <p role="alert" className="mx-4 mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {errorMessage}
        </p>
      )}

      <section
        className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
        aria-label="Conversation messages"
      >
        {messages.length === 0 && (
          <p className="py-8 text-center text-xs text-gray-500">
            Ask the restaurant about changes to this dish.
          </p>
        )}
        {messages.map((message) => {
          const ownMessage = message.senderRole === (sellerView ? "seller" : "user");
          return (
            <article
              key={message._id}
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
                ownMessage
                  ? "ml-auto bg-[#f97316] text-white"
                  : "mr-auto bg-white text-gray-800"
              }`}
            >
              <p className="mb-1 text-[10px] font-semibold opacity-75">
                {message.senderName}
              </p>
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
              {message.type === "quote" && (
                <p className="mt-2 border-t border-current/20 pt-2 text-xs font-semibold">
                  Base {formatPrice(conversation.baseAmount)} + extra{" "}
                  {formatPrice(message.additionalAmount)} ={" "}
                  {formatPrice(message.totalAmount)}
                </p>
              )}
            </article>
          );
        })}
        <div ref={messagesEndRef} />
      </section>

      <section className="space-y-3 border-t border-[#f3eadc] bg-white p-3">
        {conversation.quote &&
          !sellerView &&
          (!order || order.status === "payment_pending") && (
          <div className="rounded-xl border border-orange-200 bg-[#fff7ed] p-3">
            <p className="text-xs font-semibold text-gray-800">
              Restaurant quote: {conversation.quote.note}
            </p>
            <p className="mt-1 text-xs text-gray-600">
              {formatPrice(conversation.baseAmount)} base +{" "}
              {formatPrice(conversation.quote.additionalAmount)} extra
            </p>
            <p className="mt-1 text-sm font-bold text-gray-900">
              Total: {formatPrice(totalAmount)}
            </p>
            {(conversation.status === "quoted" ||
              order?.status === "payment_pending") && (
              <button
                type="button"
                disabled={isOrdering}
                onClick={confirmQuote}
                className="mt-3 w-full rounded-lg bg-[#f97316] py-2.5 text-sm font-bold text-white disabled:opacity-60"
              >
                {isOrdering
                  ? "Opening secure checkout..."
                  : order?.status === "payment_pending"
                    ? `Continue checkout ${formatPrice(totalAmount)}`
                    : `Confirm & pay ${formatPrice(totalAmount)}`}
              </button>
            )}
          </div>
        )}

        {pendingVerification && (
          <button
            type="button"
            disabled={isOrdering}
            onClick={() =>
              verifyPayment(
                pendingVerification.orderId,
                pendingVerification.paymentData,
              )
            }
            className="w-full rounded-lg bg-[#f97316] py-2.5 text-sm font-bold text-white disabled:opacity-60"
          >
            Retry payment confirmation
          </button>
        )}

        {order && (
          <div className="rounded-xl bg-[#fff7ed] p-3 text-xs text-gray-700">
            <p className="font-bold">
              Order {order.status === "placed"
                ? "paid — waiting for restaurant acceptance"
                : order.status === "accepted"
                  ? "accepted — preparation started"
                  : order.status}
            </p>
            <p className="mt-1">Total: {formatPrice(order.amount)}</p>
            {order.status === "accepted" && order.deliveryDueAt && (
              <p className="mt-1">
                Estimated delivery: {new Date(order.deliveryDueAt).toLocaleTimeString()}
              </p>
            )}
          </div>
        )}

        {sellerView &&
          ["open", "quoted"].includes(conversation.status) &&
          !order && (
            <form onSubmit={sendQuote} className="space-y-2 rounded-xl bg-[#fff7ed] p-3">
              <label className="block text-xs font-semibold text-gray-700" htmlFor="additional-amount">
                Additional price (₹)
              </label>
              <input
                id="additional-amount"
                type="number"
                min="0"
                step="0.01"
                value={additionalAmount}
                onChange={(event) => setAdditionalAmount(event.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
              <input
                type="text"
                maxLength={1000}
                value={quoteNote}
                onChange={(event) => setQuoteNote(event.target.value)}
                placeholder="Explain the price change or decision"
                aria-label="Quote note"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={isSending}
                className="w-full rounded-lg bg-[#f97316] py-2 text-sm font-bold text-white disabled:opacity-60"
              >
                {isSending ? "Sending quote..." : "Send price quote"}
              </button>
            </form>
          )}

        {!sellerView && conversation.status !== "closed" && (
          <form onSubmit={sendMessage} className="flex gap-2">
            <input
              type="text"
              maxLength={1000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Message the restaurant..."
              aria-label="Message"
              className="min-w-0 flex-1 rounded-full border border-gray-200 px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={isSending || !draft.trim()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f97316] text-white disabled:opacity-50"
              aria-label="Send message"
            >
              <i className="ri-send-plane-fill" aria-hidden="true"></i>
            </button>
          </form>
        )}
        {sellerView && (
          <form onSubmit={sendMessage} className="flex gap-2">
            <input
              type="text"
              maxLength={1000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Reply to the customer..."
              aria-label="Reply"
              className="min-w-0 flex-1 rounded-full border border-gray-200 px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={isSending || !draft.trim()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f97316] text-white disabled:opacity-50"
              aria-label="Send reply"
            >
              <i className="ri-send-plane-fill" aria-hidden="true"></i>
            </button>
          </form>
        )}
      </section>
    </main>
  );
};

export default ConversationPage;
