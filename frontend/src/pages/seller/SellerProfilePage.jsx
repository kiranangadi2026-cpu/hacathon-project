import axios from "axios";
import { RiLogoutBoxRLine } from "@remixicon/react";
import { useEffect } from "react";
import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import Navbar from "../../components/Navbar";
import ReelCard from "../../components/ReelCard";
import { getSellerAccessToken } from "../../utils/userAuth";

const SellerProfilePage = () => {
  const navigate = useNavigate();
  const sellerData = useOutletContext();
  const [foods, setFoods] = useState([]);
  const [isLoadingFoods, setIsLoadingFoods] = useState(true);
  const [foodsError, setFoodsError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const seller = {
    delivered: 10,
  };

  useEffect(() => {
    let isCurrent = true;

    const fetchSellerFoods = async () => {
      setIsLoadingFoods(true);
      setFoodsError("");

      try {
        const accessToken = await getSellerAccessToken();
        const response = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL}/food/my-food`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        const sellerFoods = response.data.foods;

        if (!Array.isArray(sellerFoods)) {
          throw new Error("The server returned an invalid food list.");
        }

        if (isCurrent) {
          setFoods(sellerFoods);
        }
      } catch (error) {
        if (isCurrent) {
          setFoodsError(
            axios.isAxiosError(error)
              ? error.response?.data?.message || error.message
              : error instanceof Error
                ? error.message
                : "Unable to load food reels.",
          );
        }
      } finally {
        if (isCurrent) {
          setIsLoadingFoods(false);
        }
      }
    };

    fetchSellerFoods();

    return () => {
      isCurrent = false;
    };
  }, [retryCount]);

  const handleLogout = async () => {
    setIsLoggingOut(true);

    try {
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/auth/seller-logout`,
        {},
        { withCredentials: true },
      );
      navigate("/", { replace: true });
    } catch (error) {
      const message = axios.isAxiosError(error)
        ? error.response?.data?.message || error.message
        : error instanceof Error
          ? error.message
          : "Unable to log out. Please try again.";
      alert(message);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fffaf0] px-4 pt-4 pb-24">
      <header className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-gray-800 shadow-sm disabled:opacity-60"
        >
          <RiLogoutBoxRLine size={18} aria-hidden="true" />
          {isLoggingOut ? "Logging out..." : "Logout"}
        </button>
      </header>

      {/* Seller Profile Card */}
      <div className="bg-white rounded-2xl p-3 border border-[#f3eadc] shadow-sm">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black text-sm font-bold uppercase text-white"
          >
            {sellerData.name?.trim().charAt(0) || "?"}
          </div>

          <div>
            <h2 className="text-sm font-bold text-gray-900">{sellerData.name}</h2>

            <p className="text-[10px] text-gray-400">
              <i className="ri-map-pin-line mr-1"></i>
              {sellerData.address}
            </p>
          </div>
        </div>

        {/* Seller Statistics */}
        <div className="grid grid-cols-3 gap-2 mt-3">
          <div className="bg-[#fffaf0] rounded-xl py-2 text-center">
            <h3 className="text-sm font-bold text-gray-900">
              {foods.length}
            </h3>
            <p className="text-[10px] text-gray-500">Food Items</p>
          </div>

          <div className="bg-[#fffaf0] rounded-xl py-2 text-center">
            <h3 className="text-sm font-bold text-gray-900">
              {foods.length}
            </h3>
            <p className="text-[10px] text-gray-500">Total Videos</p>
          </div>

          <div className="bg-[#fffaf0] rounded-xl py-2 text-center">
            <h3 className="text-sm font-bold text-gray-900">
              {seller.delivered}
            </h3>
            <p className="text-[10px] text-gray-500">Delivered</p>
          </div>
        </div>
      </div>

      {/* Add Food Item Button */}
      <button
        onClick={() => navigate("/seller/add-food")}
        className="w-full mt-3 bg-[#f97316] hover:bg-[#ea580c] active:scale-[0.98] transition-all duration-200 text-white rounded-xl py-2.5 flex items-center justify-center gap-2 text-xs font-semibold shadow-sm"
      >
        <i className="ri-add-circle-line text-base"></i>
        Add Food Item
      </button>
      <button
        type="button"
        onClick={() => navigate("/seller/orders")}
        className="mt-2 w-full rounded-xl border border-[#f97316] bg-white py-2.5 text-xs font-semibold text-[#c66b38]"
      >
        <i className="ri-chat-3-line mr-2" aria-hidden="true"></i>
        Restaurant messages &amp; orders
      </button>

      {isLoadingFoods ? (
        <p className="mt-6 text-center text-sm text-gray-500" role="status">
          Loading your food reels...
        </p>
      ) : foodsError ? (
        <div className="mt-6 text-center">
          <p className="text-sm text-red-600" role="alert">{foodsError}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-3 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      ) : foods.length === 0 ? (
        <div className="mt-6 min-h-[250px] flex flex-col items-center justify-center text-center px-6">
          <div className="w-16 h-16 rounded-2xl bg-[#fff0e5] flex items-center justify-center mb-4">
            <i className="ri-video-line text-3xl text-[#f97316]"></i>
          </div>

          <h3 className="text-sm font-bold text-gray-800">No reels added</h3>

          <p className="text-xs text-gray-400 mt-2 max-w-[220px] leading-relaxed">
            Your food reels will appear here once you start uploading videos.
          </p>
        </div>
      ) : (
        <section className="mt-6 -mx-4" aria-label="Your food reels">
          <h2 className="mb-3 px-4 text-sm font-semibold text-gray-800">
            Your Food Reels
          </h2>
          <div className="grid max-h-[75vh] grid-cols-2 gap-0 overflow-y-auto overscroll-contain">
            {foods.map((food) => (
              <ReelCard
                key={food._id}
                food={food}
                className="w-full"
              />
            ))}
          </div>
        </section>
      )}
      <Navbar/>
    </div>
  );
};

export default SellerProfilePage;
