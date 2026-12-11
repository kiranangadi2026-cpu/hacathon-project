import axios from "axios";
import { RiLogoutBoxRLine, RiNotification3Line } from "@remixicon/react";
import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import Navbar from "../../components/Navbar.jsx";
import ReelCard from "../../components/ReelCard.jsx";

const UserProfilePage = () => {
  const navigate = useNavigate();
  const userData = useOutletContext();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const likedFoods = userData.likedFoods || [];
  const savedFoods = userData.savedFoods || [];
  const user = {
    totalOrders: 10,
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);

    try {
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/auth/user-logout`,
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
        <span
          role="img"
          aria-label="Notifications"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-gray-700 shadow-sm"
        >
          <RiNotification3Line size={20} aria-hidden="true" />
        </span>
      </header>

      {/* Profile Card */}
      <div className="bg-white rounded-2xl p-3 shadow-sm border border-[#f3eadc]">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-black text-xl font-bold uppercase text-white"
          >
            {userData.name?.trim().charAt(0) || "?"}
          </div>

          <div>
            <h2 className="font-bold text-gray-900 text-sm">{userData.name}</h2>

            <p className="text-xs text-gray-400">{"Mobile No. "+userData.mobilenumber}</p>
          </div>
        </div>

        {/* User Stats */}
        <div className="grid grid-cols-3 gap-2 mt-3">
          <div className="bg-[#fffaf0] rounded-xl py-2 text-center">
            <h3 className="font-bold text-gray-900">{likedFoods.length}</h3>
            <p className="text-[10px] text-gray-500">Liked Videos</p>
          </div>

          <div className="bg-[#fffaf0] rounded-xl py-2 text-center">
            <h3 className="font-bold text-gray-900">{savedFoods.length}</h3>
            <p className="text-[10px] text-gray-500">Saved Videos</p>
          </div>

          <div className="bg-[#fffaf0] rounded-xl py-2 text-center">
            <h3 className="font-bold text-gray-900">{user.totalOrders}</h3>
            <p className="text-[10px] text-gray-500">Total Orders</p>
          </div>
        </div>
      </div>

      {/* Saved Videos Heading */}
      <div className="flex items-center justify-between bg-white rounded-xl px-3 py-2 mt-3 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-800">Saved Videos</h2>

        <span className="text-[10px] font-semibold text-[#c66b38] bg-[#fff0e5] px-2 py-1 rounded-full">
          {savedFoods.length} {savedFoods.length === 1 ? "Reel" : "Reels"}
        </span>
      </div>

      {savedFoods.length === 0 ? (
        <div className="mt-4 min-h-[280px] flex flex-col items-center justify-center text-center px-6">
          <div className="w-16 h-16 rounded-2xl bg-[#fff0e5] flex items-center justify-center mb-4">
            <i className="ri-bookmark-line text-3xl text-[#d17a45]"></i>
          </div>

          <h3 className="text-sm font-bold text-gray-800">No saved reels</h3>

          <p className="text-xs text-gray-400 mt-2 max-w-[220px] leading-relaxed">
            Reels you save will appear here. Explore delicious food and save your
            favourites!
          </p>
        </div>
      ) : (
        <section className="mt-6 -mx-4" aria-label="Saved food reels">
          <div className="grid max-h-[75vh] grid-cols-2 gap-0 overflow-y-auto overscroll-contain">
            {savedFoods.map((food) => (
              <ReelCard
                key={food._id}
                food={food}
                className="w-full"
                to={`/reels/${food._id}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* Bottom Navigation */}
      <Navbar/>
    </div>
  );
};

export default UserProfilePage;
