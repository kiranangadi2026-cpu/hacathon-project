import axios from "axios";
import {
  RiEditLine,
  RiLogoutBoxRLine,
  RiMapPinLine,
  RiNotification3Line,
} from "@remixicon/react";
import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import Navbar from "../../components/Navbar.jsx";
import MapLocationPicker from "../../components/MapLocationPicker.jsx";
import ReelCard from "../../components/ReelCard.jsx";
import { getUserAccessToken } from "../../utils/userAuth.js";

const UserProfilePage = () => {
  const navigate = useNavigate();
  const userData = useOutletContext();
  const [profile, setProfile] = useState(userData || {});
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isProfileEditorOpen, setIsProfileEditorOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({});
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const likedFoods = profile.likedFoods || [];
  const savedFoods = profile.savedFoods || [];

  const openProfileEditor = () => {
    setProfileForm({
      name: profile.name || "",
      mobilenumber: profile.mobilenumber || "",
      address: profile.address || "",
      location: profile.location || null,
    });
    setProfileError("");
    setProfileNotice("");
    setIsProfileEditorOpen(true);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setIsSavingProfile(true);
    setProfileError("");
    try {
      const accessToken = await getUserAccessToken();
      const response = await axios.patch(
        `${import.meta.env.VITE_API_BASE_URL}/auth/user-profile`,
        profileForm,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setProfile((current) => ({ ...current, ...response.data.user }));
      setIsProfileEditorOpen(false);
      setProfileNotice("Your profile has been updated.");
    } catch (error) {
      setProfileError(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to update your profile.",
      );
    } finally {
      setIsSavingProfile(false);
    }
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openProfileEditor}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-gray-800 shadow-sm"
          >
            <RiEditLine size={17} aria-hidden="true" />
            Edit profile
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-gray-800 shadow-sm disabled:opacity-60"
          >
            <RiLogoutBoxRLine size={18} aria-hidden="true" />
            {isLoggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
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
            {profile.name?.trim().charAt(0) || "?"}
          </div>

          <div className="min-w-0">
            <h2 className="font-bold text-gray-900 text-sm">{profile.name}</h2>

            <p className="text-xs text-gray-400">Mobile No. {profile.mobilenumber}</p>
            <p className="mt-1 flex items-start gap-1 text-[10px] text-gray-500">
              <RiMapPinLine className="mt-0.5 shrink-0" size={12} aria-hidden="true" />
              <span>{profile.address || "Add a delivery address"}</span>
            </p>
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
            <h3 className="font-bold text-gray-900">{profile.totalOrders ?? 0}</h3>
            <p className="text-[10px] text-gray-500">Confirmed Orders</p>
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

      {profileNotice && (
        <p className="mt-3 text-center text-xs text-emerald-700" role="status">
          {profileNotice}
        </p>
      )}

      {isProfileEditorOpen && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={saveProfile}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Edit profile</h2>
                <p className="mt-1 text-xs text-gray-500">
                  Update your contact and delivery details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileEditorOpen(false)}
                aria-label="Close profile editor"
                className="text-xl text-gray-400"
              >
                ×
              </button>
            </div>
            <label className="mb-3 block text-xs font-semibold text-gray-700">
              Name
              <input
                required
                minLength={3}
                maxLength={30}
                value={profileForm.name || ""}
                onChange={(event) =>
                  setProfileForm((form) => ({ ...form, name: event.target.value }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-gray-200 px-3 text-sm font-normal outline-none focus:border-orange-400"
              />
            </label>
            <label className="mb-4 block text-xs font-semibold text-gray-700">
              Phone number
              <input
                required
                value={profileForm.mobilenumber || ""}
                onChange={(event) =>
                  setProfileForm((form) => ({
                    ...form,
                    mobilenumber: event.target.value,
                  }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-gray-200 px-3 text-sm font-normal outline-none focus:border-orange-400"
              />
            </label>
            <div className="mb-4">
              <MapLocationPicker
                label="Delivery address & map location"
                value={{
                  address: profileForm.address || "",
                  location: profileForm.location || profile.location,
                }}
                onChange={(value) =>
                  setProfileForm((form) => ({ ...form, ...value }))
                }
              />
            </div>
            {profileError && (
              <p className="mb-3 text-xs text-red-600" role="alert">
                {profileError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsProfileEditorOpen(false)}
                className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingProfile}
                className="rounded-xl bg-[#f97316] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {isSavingProfile ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bottom Navigation */}
      <Navbar/>
    </div>
  );
};

export default UserProfilePage;
