import axios from "axios";
import {
  RiAddLine,
  RiArrowRightSLine,
  RiChat3Line,
  RiDownloadLine,
  RiEditLine,
  RiExternalLinkLine,
  RiFileList3Line,
  RiLogoutBoxRLine,
  RiMapPinLine,
  RiMessage2Line,
  RiRefreshLine,
  RiSparkling2Line,
  RiStore2Line,
  RiVideoLine,
} from "@remixicon/react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import Navbar from "../../components/Navbar";
import MapLocationPicker from "../../components/MapLocationPicker";
import { createAuthenticatedSocket } from "../../utils/realtime";
import { getSellerAccessToken } from "../../utils/userAuth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const rupees = (paise) => currency.format((Number(paise) || 0) / 100);
const rupeePrice = (price) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(price) || 0);

function getOrderDate(order) {
  const date = new Date(order.placedAt || order.createdAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getPeriodStart(period) {
  if (period === "all") return null;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (Number(period) - 1));
  return start;
}

function isPaidOrder(order) {
  return !["payment_pending", "cancelling", "cancelled"].includes(order.status);
}

function buildSalesBuckets(orders, period) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (period === "all") {
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth() - 5 + index, 1);
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: date.toLocaleDateString("en-IN", { month: "short" }),
        start: date,
        amount: 0,
      };
    });
    const monthMap = new Map(months.map((month) => [month.key, month]));
    orders.filter(isPaidOrder).forEach((order) => {
      const date = getOrderDate(order);
      if (!date) return;
      const bucket = monthMap.get(`${date.getFullYear()}-${date.getMonth()}`);
      if (bucket) bucket.amount += Number(order.amount) || 0;
    });
    return months;
  }

  const days = Number(period);
  const buckets = Array.from({ length: days }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (days - index - 1));
    return {
      key: date.toDateString(),
      label:
        days === 7
          ? date.toLocaleDateString("en-IN", { weekday: "short" })
          : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      start: date,
      amount: 0,
    };
  });
  const dayMap = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  orders.filter(isPaidOrder).forEach((order) => {
    const date = getOrderDate(order);
    const bucket = date && dayMap.get(date.toDateString());
    if (bucket) bucket.amount += Number(order.amount) || 0;
  });
  return buckets;
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function getErrorMessage(error, fallback) {
  return axios.isAxiosError(error)
    ? error.response?.data?.message || error.message
    : error instanceof Error
      ? error.message
      : fallback;
}

const statCards = [
  {
    key: "waiting",
    label: "Needs attention",
    icon: RiFileList3Line,
    iconClass: "bg-orange-50 text-orange-600",
  },
  {
    key: "active",
    label: "In progress",
    icon: RiRefreshLine,
    iconClass: "bg-blue-50 text-blue-600",
  },
  {
    key: "delivered",
    label: "Delivered",
    icon: RiStore2Line,
    iconClass: "bg-emerald-50 text-emerald-600",
  },
  {
    key: "sales",
    label: "Gross sales",
    icon: RiDownloadLine,
    iconClass: "bg-violet-50 text-violet-600",
  },
];

export default function SellerDashboardPage() {
  const navigate = useNavigate();
  const sessionSeller = useOutletContext();
  const [seller, setSeller] = useState(sessionSeller || {});
  const [foods, setFoods] = useState([]);
  const [orders, setOrders] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [accessToken, setAccessToken] = useState("");
  const [pageState, setPageState] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);
  const [period, setPeriod] = useState("7");
  const [orderStatus, setOrderStatus] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({});
  const [profileSaving, setProfileSaving] = useState(false);
  const [editingFood, setEditingFood] = useState(null);
  const [foodForm, setFoodForm] = useState({});
  const [foodSaving, setFoodSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    getSellerAccessToken()
      .then((token) => {
        if (isCurrent) setAccessToken(token);
      })
      .catch((error) => {
        if (!isCurrent) return;
        setErrorMessage(getErrorMessage(error, "Unable to authenticate seller."));
        setPageState("error");
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => {
    if (!accessToken) return undefined;
    let isCurrent = true;

    const fetchDashboard = async () => {
      const headers = { Authorization: `Bearer ${accessToken}` };
      try {
        const [sellerResponse, foodResponse, orderResponse, conversationResponse] =
          await Promise.all([
            axios.get(`${apiBaseUrl}/auth/seller-get`, { headers }),
            axios.get(`${apiBaseUrl}/food/my-food`, { headers }),
            axios.get(`${apiBaseUrl}/orders/seller`, { headers }),
            axios.get(`${apiBaseUrl}/conversations/mine`, { headers }),
          ]);
        if (
          !sellerResponse.data.seller ||
          !Array.isArray(foodResponse.data.foods) ||
          !Array.isArray(orderResponse.data.orders) ||
          !Array.isArray(conversationResponse.data.conversations)
        ) {
          throw new Error("The server returned incomplete dashboard data.");
        }
        if (!isCurrent) return;
        setSeller(sellerResponse.data.seller);
        setFoods(foodResponse.data.foods);
        setOrders(orderResponse.data.orders);
        setConversations(conversationResponse.data.conversations);
        setErrorMessage("");
        setPageState("loaded");
      } catch (error) {
        if (!isCurrent) return;
        setErrorMessage(getErrorMessage(error, "Unable to load seller dashboard."));
        setPageState("error");
      }
    };

    fetchDashboard();
    return () => {
      isCurrent = false;
    };
  }, [accessToken, refreshCount]);

  useEffect(() => {
    if (!accessToken) return undefined;
    const socket = createAuthenticatedSocket(accessToken);
    const refresh = () => setRefreshCount((count) => count + 1);
    socket.on("order:updated", refresh);
    socket.on("conversation:updated", refresh);
    return () => socket.disconnect();
  }, [accessToken]);

  const startDate = getPeriodStart(period);
  const periodOrders = useMemo(
    () =>
      orders.filter((order) => {
        const date = getOrderDate(order);
        return !startDate || (date && date >= startDate);
      }),
    [orders, startDate],
  );
  const paidOrders = periodOrders.filter(isPaidOrder);
  const salesTotal = paidOrders.reduce(
    (total, order) => total + (Number(order.amount) || 0),
    0,
  );
  const waitingOrders = orders.filter((order) => order.status === "placed");
  const activeOrders = orders.filter((order) => order.status === "accepted");
  const deliveredOrders = orders.filter((order) => order.status === "delivered");
  const salesBuckets = buildSalesBuckets(orders, period);
  const chartMax = Math.max(...salesBuckets.map((bucket) => bucket.amount), 1);
  const maxOrderCount = Math.max(1, ...foods.map((food) =>
    periodOrders.filter((order) => order.food === food._id).length,
  ));

  const topFoods = useMemo(
    () =>
      foods
        .map((food) => ({
          ...food,
          orderCount: periodOrders.filter(
            (order) => order.food === food._id && isPaidOrder(order),
          ).length,
        }))
        .sort((left, right) => right.orderCount - left.orderCount)
        .slice(0, 4),
    [foods, periodOrders],
  );

  const matchingOrders = useMemo(
    () => {
      const query = orderSearch.trim().toLowerCase();
      return periodOrders
        .filter((order) => orderStatus === "all" || order.status === orderStatus)
        .filter((order) =>
          !query ||
          [order._id, order.foodName, order.userName, order.deliveryAddress, order.status]
            .some((value) => String(value || "").toLowerCase().includes(query)),
        )
        .sort(
          (left, right) =>
            (getOrderDate(right)?.getTime() || 0) -
            (getOrderDate(left)?.getTime() || 0),
        );
    },
    [periodOrders, orderSearch, orderStatus],
  );
  const recentOrders = matchingOrders.slice(0, 6);

  const statValues = {
    waiting: waitingOrders.length,
    active: activeOrders.length,
    delivered: deliveredOrders.length,
    sales: rupees(salesTotal),
  };

  const exportOrders = () => {
    const rows = [
      ["Order ID", "Food", "Status", "Amount (INR)", "Placed at", "Delivery address"],
      ...matchingOrders.map((order) => [
        order._id,
        order.foodName,
        order.status,
        (Number(order.amount) || 0) / 100,
        getOrderDate(order)?.toLocaleString("en-IN") || "",
        order.deliveryAddress || "",
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const downloadUrl = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    );
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = "seller-orders.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
  };

  const openProfileEditor = () => {
    setProfileForm({
      name: seller.name || "",
      restaurantname: seller.restaurantname || "",
      mobilenumber: seller.mobilenumber || "",
      address: seller.address || "",
      location: seller.location || null,
    });
    setIsProfileEditorOpen(true);
    setNotice("");
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileSaving(true);
    setErrorMessage("");
    try {
      const response = await axios.patch(
        `${apiBaseUrl}/auth/seller-profile`,
        profileForm,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setSeller(response.data.seller);
      setIsProfileEditorOpen(false);
      setNotice("Restaurant profile updated.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to save profile changes."));
    } finally {
      setProfileSaving(false);
    }
  };

  const openFoodEditor = (food) => {
    setEditingFood(food);
    setFoodForm({
      name: food.name || "",
      description: food.description || "",
      price: food.price || "",
    });
    setErrorMessage("");
  };

  const saveFood = async (event) => {
    event.preventDefault();
    if (!editingFood) return;
    setFoodSaving(true);
    setErrorMessage("");
    try {
      const response = await axios.put(
        `${apiBaseUrl}/food/my-food/${editingFood._id}`,
        foodForm,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setFoods((existing) =>
        existing.map((food) =>
          food._id === editingFood._id
            ? { ...food, ...response.data.food }
            : food,
        ),
      );
      setEditingFood(null);
      setNotice("Menu item updated.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to update menu item."));
    } finally {
      setFoodSaving(false);
    }
  };

  const deleteFood = async (food) => {
    if (!window.confirm(`Remove "${food.name}" from your menu?`)) return;
    setErrorMessage("");
    try {
      await axios.delete(`${apiBaseUrl}/food/delete-food/${food._id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      setFoods((existing) => existing.filter((item) => item._id !== food._id));
      setNotice("Menu item removed.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to remove menu item."));
    }
  };

  const logout = async () => {
    setLoggingOut(true);
    try {
      await axios.post(
        `${apiBaseUrl}/auth/seller-logout`,
        {},
        { withCredentials: true },
      );
      navigate("/", { replace: true });
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Unable to log out."));
    } finally {
      setLoggingOut(false);
    }
  };

  if (pageState === "loading" && !orders.length && !foods.length) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#fffaf0] text-sm text-gray-500" role="status">
        Loading your seller dashboard...
      </main>
    );
  }

  if (pageState === "error" && !seller?._id) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#fffaf0] px-5 text-center">
        <p className="text-sm text-red-600" role="alert">{errorMessage}</p>
        <button
          type="button"
          onClick={() => setRefreshCount((count) => count + 1)}
          className="rounded-xl bg-[#f97316] px-4 py-2 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf0] px-3 pb-28 pt-4 sm:px-6 sm:pt-5 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-5 flex flex-col items-stretch gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f97316] text-xl font-bold text-white sm:h-12 sm:w-12">
              {(seller.restaurantname || seller.name || "S").trim().charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c66b38]">Seller workspace</p>
              <h1 className="truncate text-lg font-bold text-gray-900 sm:text-2xl">
                {seller.restaurantname || "Your restaurant"}
              </h1>
              <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-gray-500">
                <RiMapPinLine size={14} aria-hidden="true" />
                <span className="line-clamp-1">{seller.address || "Add your restaurant address"}</span>
              </p>
            </div>
          </div>
          <div className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.5rem] gap-2 sm:flex sm:w-auto">
            <button
              type="button"
              onClick={() => navigate("/seller/ai")}
              className="inline-flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#fff0e5] px-2 py-2.5 text-[11px] font-semibold text-[#a84d08] sm:gap-2 sm:px-3 sm:text-xs"
            >
              <RiSparkling2Line size={16} aria-hidden="true" />
              <span>AI coach</span>
            </button>
            <button
              type="button"
              onClick={openProfileEditor}
              className="inline-flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#f3eadc] bg-white px-2 py-2.5 text-[11px] font-semibold text-gray-700 shadow-sm sm:gap-2 sm:px-3 sm:text-xs"
            >
              <RiEditLine size={16} aria-hidden="true" />
              <span className="sm:hidden">Edit</span>
              <span className="hidden sm:inline">Edit profile</span>
            </button>
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              aria-label={loggingOut ? "Logging out" : "Log out"}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#f3eadc] bg-white text-gray-600 shadow-sm disabled:opacity-50"
            >
              <RiLogoutBoxRLine size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        {(errorMessage || notice) && (
          <div
            className={`mb-4 rounded-xl px-4 py-3 text-sm ${
              errorMessage ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
            }`}
            role={errorMessage ? "alert" : "status"}
          >
            {errorMessage || notice}
            {errorMessage && (
              <button
                type="button"
                onClick={() => setRefreshCount((count) => count + 1)}
                className="ml-3 font-semibold underline"
              >
                Reload
              </button>
            )}
          </div>
        )}

        <section className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Seller performance">
          {statCards.map(({ key, label, icon: Icon, iconClass }) => (
            <article key={key} className="rounded-2xl border border-[#f3eadc] bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${iconClass}`}>
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="text-[10px] font-medium text-gray-400">
                  {key === "sales" ? (period === "all" ? "All time" : `Last ${period} days`) : "All time"}
                </span>
              </div>
              <p className="mt-4 text-2xl font-bold text-gray-900">{statValues[key]}</p>
              <p className="mt-1 text-xs text-gray-500">{label}</p>
            </article>
          ))}
        </section>

        <div className="mb-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <section className="rounded-2xl border border-[#f3eadc] bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-gray-900">Sales overview</h2>
                <p className="mt-1 text-xs text-gray-500">
                  {period === "all" ? "Monthly gross sales · last six months" : "Gross value of non-cancelled orders"}
                </p>
              </div>
              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
                aria-label="Sales date range"
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700"
              >
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="all">All time</option>
              </select>
            </div>
            <div className="mb-5">
              <p className="text-2xl font-bold text-gray-900">{rupees(salesTotal)}</p>
              <p className="mt-1 text-xs text-gray-500">{paidOrders.length} paid/active orders in this period</p>
            </div>
            <div className="flex h-36 items-end gap-1.5 sm:gap-2" aria-label="Sales chart">
              {salesBuckets.map((bucket) => (
                <div key={bucket.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                  <div
                    className="w-full max-w-10 rounded-t-md bg-[#fb923c] transition-[height] hover:bg-[#ea580c]"
                    style={{ height: `${Math.max(bucket.amount ? 8 : 3, (bucket.amount / chartMax) * 100)}%` }}
                    title={`${bucket.label}: ${rupees(bucket.amount)}`}
                  />
                  <span className="truncate text-[9px] text-gray-400">{bucket.label}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#f3eadc] bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-gray-900">Best sellers</h2>
                <p className="mt-1 text-xs text-gray-500">By orders in the selected period</p>
              </div>
              <RiVideoLine className="text-[#c66b38]" size={20} aria-hidden="true" />
            </div>
            {topFoods.length === 0 ? (
              <p className="rounded-xl bg-[#fffaf0] p-4 text-center text-xs text-gray-500">
                Add a menu item to see it here.
              </p>
            ) : (
              <div className="space-y-4">
                {topFoods.map((food) => (
                  <div key={food._id}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-gray-800">{food.name}</span>
                      <span className="shrink-0 text-gray-500">{food.orderCount} orders</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-orange-50">
                      <div
                        className="h-full rounded-full bg-[#fb923c]"
                        style={{ width: `${Math.max(3, (food.orderCount / maxOrderCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => navigate("/seller/orders")}
              className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#c66b38]"
            >
              View all orders <RiArrowRightSLine size={16} aria-hidden="true" />
            </button>
          </section>
        </div>

        <section className="mb-5 overflow-hidden rounded-2xl border border-[#f3eadc] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-4 sm:px-5">
            <div>
              <h2 className="text-base font-bold text-gray-900">Recent orders</h2>
              <p className="mt-1 text-xs text-gray-500">Review order details and take action</p>
            </div>
            <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] gap-2 sm:flex sm:w-auto sm:items-center">
              <input
                type="search"
                value={orderSearch}
                onChange={(event) => setOrderSearch(event.target.value)}
                placeholder="Search orders"
                aria-label="Search orders"
                className="col-span-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs sm:col-span-1 sm:w-40"
              />
              <select
                value={orderStatus}
                onChange={(event) => setOrderStatus(event.target.value)}
                aria-label="Filter orders by status"
                className="min-w-0 rounded-lg border border-gray-200 bg-white px-2 py-2 text-xs sm:px-3"
              >
                <option value="all">All statuses</option>
                <option value="placed">Needs attention</option>
                <option value="accepted">In progress</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <button
                type="button"
                onClick={exportOrders}
                className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-gray-200 px-2 text-xs font-semibold text-gray-700 sm:px-3"
              >
                <RiDownloadLine size={15} aria-hidden="true" />
                <span className="hidden sm:inline">Export</span>
              </button>
            </div>
          </div>
          {recentOrders.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-gray-500">No orders match this period and filter.</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {recentOrders.map((order) => (
                <article key={order._id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                  {order.foodVideo ? (
                    <video
                      src={order.foodVideo}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-12 w-12 rounded-xl bg-black object-cover"
                      aria-label={`${order.foodName} video`}
                    />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
                      <RiVideoLine size={20} aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-[7rem] flex-1">
                    <p className="text-sm font-semibold text-gray-900">{order.foodName}</p>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      {order.userName ? `${order.userName} · ` : ""}
                      {getOrderDate(order)?.toLocaleString("en-IN") || "Time unavailable"}
                      {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-gray-900">{rupees(order.amount)}</p>
                    <span className={`mt-1 inline-block rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${
                      order.status === "placed"
                        ? "bg-orange-50 text-orange-700"
                        : order.status === "delivered"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-gray-100 text-gray-600"
                    }`}>
                      {order.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  {order.status === "placed" && (
                    <button
                      type="button"
                      onClick={() => navigate(`/seller/orders?orderId=${order._id}`)}
                      className="rounded-lg bg-[#f97316] px-3 py-2 text-xs font-semibold text-white"
                    >
                      Accept
                    </button>
                  )}
                  {order.conversation && (
                    <button
                      type="button"
                      onClick={() => navigate(`/seller/chat/${order.conversation}`)}
                      aria-label={`Chat about ${order.foodName} order`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-orange-100 text-[#c66b38]"
                    >
                      <RiChat3Line size={17} aria-hidden="true" />
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => navigate("/seller/orders")}
            className="flex w-full items-center justify-center gap-1 border-t border-gray-100 py-3 text-xs font-semibold text-[#c66b38]"
          >
            Open orders and messages <RiArrowRightSLine size={16} aria-hidden="true" />
          </button>
        </section>

        <div className="mb-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section className="rounded-2xl border border-[#f3eadc] bg-white shadow-sm">
            <div className="flex flex-col items-stretch gap-3 border-b border-gray-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <h2 className="text-base font-bold text-gray-900">Your menu</h2>
                <p className="mt-1 text-xs text-gray-500">{foods.length} listed items · likes, saves, and comments</p>
              </div>
              <button
                type="button"
                onClick={() => navigate("/seller/add-food")}
                className="inline-flex items-center gap-1 rounded-xl bg-[#f97316] px-3 py-2.5 text-xs font-semibold text-white"
              >
                <RiAddLine size={16} aria-hidden="true" /> Add item
              </button>
            </div>
            {foods.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <RiVideoLine className="mx-auto text-orange-400" size={30} aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-gray-800">Your menu is empty</p>
                <p className="mt-1 text-xs text-gray-500">Add a dish and upload its food reel to get started.</p>
              </div>
            ) : (
              <div className="grid gap-3 p-3 sm:grid-cols-2">
                {foods.map((food) => (
                  <article key={food._id} className="flex min-w-0 gap-3 rounded-xl border border-gray-100 p-3">
                    <video
                      src={food.video}
                      muted
                      playsInline
                      preload="metadata"
                      className="h-20 w-16 shrink-0 rounded-lg bg-black object-cover"
                      aria-label={`${food.name} food reel`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-gray-900">{food.name}</p>
                      <p className="mt-0.5 text-xs font-semibold text-[#c66b38]">{rupeePrice(food.price)}</p>
                      <p className="mt-2 truncate text-[10px] text-gray-500">
                        {food.likesCount || 0} likes · {food.savesCount || 0} saves · {food.commentsCount || 0} comments
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => openFoodEditor(food)}
                          className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-[10px] font-semibold text-gray-700"
                        >
                          <RiEditLine size={13} aria-hidden="true" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteFood(food)}
                          className="rounded-md border border-red-100 px-2 py-1 text-[10px] font-semibold text-red-600"
                        >
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/seller/reel/${food._id}`)}
                          aria-label={`View ${food.name} reel`}
                          className="ml-auto flex h-6 w-6 items-center justify-center rounded-md text-gray-500"
                        >
                          <RiExternalLinkLine size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#f3eadc] bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4 sm:px-5">
              <div>
                <h2 className="text-base font-bold text-gray-900">Customer messages</h2>
                <p className="mt-1 text-xs text-gray-500">{conversations.length} conversations</p>
              </div>
              <RiMessage2Line className="text-[#c66b38]" size={20} aria-hidden="true" />
            </div>
            {conversations.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-gray-500">New food inquiries will appear here.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {conversations.slice(0, 4).map((conversation, index) => (
                  <button
                    key={conversation._id}
                    type="button"
                    onClick={() => navigate(`/seller/chat/${conversation._id}`)}
                    className={`w-full items-center gap-3 px-4 py-3 text-left hover:bg-[#fffaf0] ${
                      index === 3 ? "hidden sm:flex" : "flex"
                    }`}
                  >
                    {conversation.foodVideo ? (
                      <video
                        src={conversation.foodVideo}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-11 w-11 rounded-lg bg-black object-cover"
                        aria-label={`${conversation.foodName} video`}
                      />
                    ) : (
                      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-orange-50 text-[#c66b38]">
                        <RiMessage2Line size={18} aria-hidden="true" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold text-gray-900">{conversation.userName}</span>
                      <span className="mt-0.5 block line-clamp-2 text-[11px] leading-4 text-gray-500 sm:truncate sm:leading-normal">
                        {conversation.lastMessage || conversation.foodName}
                      </span>
                    </span>
                    <span className="rounded-full bg-orange-50 px-2 py-1 text-[9px] font-semibold capitalize text-[#c66b38]">
                      {conversation.status.replaceAll("_", " ")}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => navigate("/seller/orders")}
              className="flex w-full items-center justify-center gap-1 border-t border-gray-100 py-3 text-xs font-semibold text-[#c66b38]"
            >
              Open inbox <RiArrowRightSLine size={16} aria-hidden="true" />
            </button>
          </section>
        </div>
      </div>
      <Navbar />

      {isProfileEditorOpen && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={saveProfile} className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Restaurant profile</h2>
                <p className="mt-1 text-xs text-gray-500">Keep your restaurant details up to date.</p>
              </div>
              <button type="button" onClick={() => setIsProfileEditorOpen(false)} aria-label="Close profile editor" className="text-xl text-gray-400">×</button>
            </div>
            {[
              ["restaurantname", "Restaurant name"],
              ["name", "Contact name"],
              ["mobilenumber", "Phone number"],
            ].map(([field, label]) => (
              <label key={field} className="mb-3 block text-xs font-semibold text-gray-700">
                {label}
                <input
                  required
                  value={profileForm[field] || ""}
                  onChange={(event) => setProfileForm((form) => ({ ...form, [field]: event.target.value }))}
                  className="mt-1 h-10 w-full rounded-xl border border-gray-200 px-3 text-sm font-normal outline-none focus:border-orange-400"
                />
              </label>
            ))}
            <div className="mb-4">
              <MapLocationPicker
                label="Restaurant address & map location"
                value={{
                  address: profileForm.address || "",
                  location: profileForm.location || seller.location,
                }}
                onChange={(value) => setProfileForm((form) => ({ ...form, ...value }))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setIsProfileEditorOpen(false)} className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700">
                Cancel
              </button>
              <button type="submit" disabled={profileSaving} className="rounded-xl bg-[#f97316] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
                {profileSaving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {editingFood && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={saveFood} className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Edit menu item</h2>
                <p className="mt-1 text-xs text-gray-500">Update its name, description, or price.</p>
              </div>
              <button type="button" onClick={() => setEditingFood(null)} aria-label="Close menu editor" className="text-xl text-gray-400">×</button>
            </div>
            <label className="mb-3 block text-xs font-semibold text-gray-700">
              Food name
              <input
                required
                minLength={2}
                maxLength={100}
                value={foodForm.name || ""}
                onChange={(event) => setFoodForm((form) => ({ ...form, name: event.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-gray-200 px-3 text-sm font-normal outline-none focus:border-orange-400"
              />
            </label>
            <label className="mb-3 block text-xs font-semibold text-gray-700">
              Description
              <textarea
                maxLength={500}
                rows={3}
                value={foodForm.description || ""}
                onChange={(event) => setFoodForm((form) => ({ ...form, description: event.target.value }))}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal outline-none focus:border-orange-400"
              />
            </label>
            <label className="mb-4 block text-xs font-semibold text-gray-700">
              Price (₹)
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={foodForm.price || ""}
                onChange={(event) => setFoodForm((form) => ({ ...form, price: event.target.value }))}
                className="mt-1 h-10 w-full rounded-xl border border-gray-200 px-3 text-sm font-normal outline-none focus:border-orange-400"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingFood(null)} className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700">
                Cancel
              </button>
              <button type="submit" disabled={foodSaving} className="rounded-xl bg-[#f97316] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
                {foodSaving ? "Saving..." : "Save item"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
