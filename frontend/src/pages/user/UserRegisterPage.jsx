import { Link, useNavigate } from "react-router";
import { RiArrowLeftLine, RiPhoneLine } from "@remixicon/react";
import { useState } from "react";
import axios from "axios";
import MapLocationPicker from "../../components/MapLocationPicker.jsx";

const UserRegisterPage = () => {
  const navigate = useNavigate();

  const handleGoBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }

    navigate("/");
  };

  const [userData, setUserData] = useState({
    name: "",
    email: "",
    mobilenumber: "",
    password: "",
    address: "",
    location: null,
  });

  const handleChange = (e) => {
    const { name, value } = e.target;

    setUserData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/auth/user-register`,
        userData,
        { withCredentials: true },
      );

      setUserData({
        name: "",
        email: "",
        mobilenumber: "",
        password: "",
        address: "",
        location: null,
      });
      navigate("/user/profile");
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        alert("User already registered");
        return;
      }

      const message = axios.isAxiosError(error)
        ? error.response?.data?.message ||
          error.response?.data?.errors?.map((item) => item.message).join(", ")
        : undefined;
      alert(message || "Unable to register. Please try again.");
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#fff9ed] flex items-center justify-center px-4 py-6">
      <div className="w-full max-w-[360px] flex flex-col items-center">
        <button
          type="button"
          onClick={handleGoBack}
          className="self-start inline-flex items-center gap-2 mb-4 text-[13px] font-semibold text-[#a84d08] hover:text-orange-600 transition-colors"
        >
          <RiArrowLeftLine size={16} aria-hidden="true" />
          Go back
        </button>

        {/* BiteReel Logo */}
        <div className="mb-5 flex items-center justify-center">
          <img
            src="https://placehold.co/150x55/fff9ed/f97316?text=BiteReel"
            alt="BiteReel Logo"
            className="w-[100px] h-auto object-contain"
          />
        </div>

        {/* Heading */}
        <h1 className="text-[21px] font-bold text-[#171717] mb-5">Register</h1>

        {/* Register Card */}
        <div className="w-full bg-white rounded-[16px] border border-[#f0ece6] shadow-[0_5px_15px_rgba(0,0,0,0.04)] p-5">
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[#292929]">
                Name
              </label>

              <div className="flex items-center border border-[#e8e8e8] rounded-[11px] px-3 h-[40px] focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#777"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                </svg>

                <input
                  name="name"
                  type="text"
                  value={userData.name}
                  onChange={handleChange}
                  minLength={3}
                  maxLength={30}
                  required
                  placeholder="Enter Name"
                  className="w-full h-full px-3 text-[13px] outline-none bg-transparent text-gray-800 placeholder:text-gray-400"
                />
              </div>
            </div>

            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[#292929]">
                Email
              </label>

              <div className="flex items-center border border-[#e8e8e8] rounded-[11px] px-3 h-[40px] focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#777"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>

                <input
                  name="email"
                  type="email"
                  placeholder="Enter Email"
                  value={userData.email}
                  onChange={handleChange}
                  required
                  className="w-full h-full px-3 text-[13px] outline-none bg-transparent text-gray-800 placeholder:text-gray-400"
                />
              </div>
            </div>

            {/* Mobile Number */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="mobilenumber"
                className="text-[12px] font-semibold text-[#292929]"
              >
                Mobile Number
              </label>

              <div className="flex items-center border border-[#e8e8e8] rounded-[11px] px-3 h-[40px] focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <RiPhoneLine
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-[#777]"
                />

                <input
                  name="mobilenumber"
                  type="tel"
                  placeholder="Enter Mobile Number"
                  value={userData.mobilenumber}
                  onChange={handleChange}
                  required
                  className="w-full h-full px-3 text-[13px] outline-none bg-transparent text-gray-800 placeholder:text-gray-400"
                />
              </div>
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-[#292929]">
                Password
              </label>

              <div className="flex items-center border border-[#e8e8e8] rounded-[11px] px-3 h-[40px] focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#777"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="5" y="10" width="14" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  <path d="M12 14v3" />
                </svg>

                <input
                  name="password"
                  type="password"
                  placeholder="Enter Password"
                  value={userData.password}
                  onChange={handleChange}
                  minLength={6}
                  required
                  className="w-full h-full px-3 text-[13px] outline-none bg-transparent text-gray-800 placeholder:text-gray-400"
                />
              </div>
            </div>

            <MapLocationPicker
              label="Delivery address"
              value={{
                address: userData.address,
                location: userData.location,
              }}
              onChange={({ address, location }) =>
                setUserData((prev) => ({ ...prev, address, location }))
              }
            />

            {/* Register Button */}
            <button
              type="submit"
              disabled={!userData.location || !userData.address.trim()}
              className="w-full h-[39px] mt-0.5 bg-[#ff7517] hover:bg-[#ed650b] text-[#21170f] font-semibold text-[13px] rounded-[11px] transition-all duration-300 hover:shadow-lg hover:shadow-orange-200 hover:-translate-y-[1px] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Register
            </button>
          </form>

          {/* Login Link */}
          <p className="text-center text-[11px] text-gray-500 mt-4">
            Have an account?{" "}
            <Link
              to="/user/login"
              className="font-semibold text-[#a84d08] hover:text-orange-600 transition-colors"
            >
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default UserRegisterPage;
