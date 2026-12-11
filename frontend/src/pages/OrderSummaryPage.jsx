import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { getUserAccessToken } from "../utils/userAuth";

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

const formatPrice = (price) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(price));

const OrderSummaryPage = () => {
  const { foodId } = useParams();
  const navigate = useNavigate();
  const [food, setFood] = useState(null);
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [isOrdering, setIsOrdering] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(null);
  const [isStartingChat, setIsStartingChat] = useState(false);

  useEffect(() => {
    let isCurrent = true;

    const fetchFood = async () => {
      try {
        const response = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL}/food/by-id/${foodId}`,
        );
        if (!response.data.food) {
          throw new Error("The server did not return this food item.");
        }

        if (isCurrent) {
          setFood(response.data.food);
          setStatus("loaded");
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
              : "Unable to load this food item.",
        );
        setStatus("error");
      }
    };

    fetchFood();

    return () => {
      isCurrent = false;
    };
  }, [foodId]);

  const verifyPayment = async (orderId, accessToken, paymentData) => {
    setIsOrdering(true);
    setErrorMessage("");

    try {
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/orders/${orderId}/verify-payment`,
        paymentData,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setPendingVerification(null);
      window.alert("Payment successful. Your order has been placed.");
      navigate("/orders", { replace: true });
    } catch (error) {
      setPendingVerification({ orderId, accessToken, paymentData });
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message ||
            "Payment was received, but confirmation failed. Please retry confirmation."
          : error instanceof Error
            ? error.message
            : "Payment was received, but confirmation failed.",
      );
    } finally {
      setIsOrdering(false);
    }
  };

  const handleOrder = async () => {
    if (!food || isOrdering) {
      return;
    }

    setIsOrdering(true);
    setErrorMessage("");

    try {
      const checkoutLoaded = await loadRazorpayCheckout();
      if (!checkoutLoaded) {
        throw new Error("Unable to load Razorpay checkout. Please try again.");
      }

      const accessToken = await getUserAccessToken();
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/orders`,
        { foodId: food._id },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      const order = response.data;

      if (!order.orderId || !order.razorpayOrderId || !order.keyId) {
        throw new Error("The server returned incomplete payment details.");
      }

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "BiteReel",
        description: food.name,
        order_id: order.razorpayOrderId,
        prefill: order.prefill,
        theme: { color: "#f97316" },
        handler: (paymentData) => {
          void verifyPayment(order.orderId, accessToken, paymentData);
        },
        modal: {
          ondismiss: () => setIsOrdering(false),
        },
      });

      checkout.on("payment.failed", (paymentFailure) => {
        setErrorMessage(
          paymentFailure.error?.description ||
            "Payment failed. Please try again.",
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

  const handleMessageRestaurant = async () => {
    if (!food || isStartingChat) {
      return;
    }

    setIsStartingChat(true);
    setErrorMessage("");
    try {
      const accessToken = await getUserAccessToken();
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/conversations`,
        { foodId: food._id },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!response.data.conversation?._id) {
        throw new Error("The server did not return a conversation.");
      }

      navigate(`/chat/${response.data.conversation._id}`);
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to contact the restaurant.",
      );
    } finally {
      setIsStartingChat(false);
    }
  };

  if (status === "loading") {
    return (
      <main
        className="flex min-h-dvh items-center justify-center bg-[#fffaf0]"
        role="status"
      >
        Loading order summary...
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#fffaf0] p-6 text-center">
        <p role="alert">{errorMessage}</p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="rounded-lg bg-[#f97316] px-4 py-2 text-sm font-semibold text-white"
        >
          Go back
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-[#fffaf0] px-4 pb-8 pt-4">
      <header className="mx-auto mb-4 flex w-full max-w-md items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm"
        >
          <i className="ri-arrow-left-line" aria-hidden="true"></i>
        </button>
        <h1 className="text-base font-bold text-gray-900">Order Summary</h1>
      </header>

      <section className="mx-auto w-full max-w-md rounded-2xl border border-[#f3eadc] bg-white p-3 shadow-sm">
        <video
          src={food.video}
          muted
          autoPlay
          loop
          playsInline
          preload="metadata"
          className="aspect-[16/10] w-full rounded-xl bg-black object-cover"
          aria-label={`${food.name} preview`}
        />
        <h2 className="mt-3 text-sm font-bold text-gray-900">{food.name}</h2>
        {food.description && (
          <p className="mt-1 line-clamp-2 text-xs text-gray-500">
            {food.description}
          </p>
        )}
        <p className="mt-1 text-xs text-gray-600">
          Price: {formatPrice(food.price)}
        </p>

        {errorMessage && (
          <p role="alert" className="mt-3 text-xs text-red-600">
            {errorMessage}
          </p>
        )}

        {pendingVerification ? (
          <button
            type="button"
            disabled={isOrdering}
            onClick={() =>
              verifyPayment(
                pendingVerification.orderId,
                pendingVerification.accessToken,
                pendingVerification.paymentData,
              )
            }
            className="mt-3 w-full rounded-xl bg-[#f97316] py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            Retry payment confirmation
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={isOrdering}
              onClick={handleOrder}
              className="mt-3 w-full rounded-xl bg-[#f97316] py-3 text-sm font-semibold text-gray-950 disabled:opacity-60"
            >
              {isOrdering ? "Opening secure checkout..." : "Order"}
            </button>
            <button
              type="button"
              disabled={isStartingChat}
              onClick={handleMessageRestaurant}
              className="mt-2 w-full rounded-xl border border-[#f97316] bg-white py-3 text-sm font-semibold text-[#c66b38] disabled:opacity-60"
            >
              {isStartingChat ? "Opening chat..." : "Message restaurant"}
            </button>
          </>
        )}
        <p className="mt-2 text-center text-[10px] text-gray-400">
          Secure payment powered by Razorpay
        </p>
      </section>
    </main>
  );
};

export default OrderSummaryPage;
