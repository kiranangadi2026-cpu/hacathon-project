import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import Reel from "../components/Reel";
import Navbar from "../components/Navbar";
import { getUserAccessToken } from "../utils/userAuth";

const ReelsPage = ({ sellerView = false }) => {
  const { foodId } = useParams();
  const navigate = useNavigate();
  const [foods, setFoods] = useState([]);
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [likedFoodIds, setLikedFoodIds] = useState([]);
  const [savedFoodIds, setSavedFoodIds] = useState([]);
  const [reactionsStatus, setReactionsStatus] = useState("loading");
  const [reactionsError, setReactionsError] = useState("");
  const [reactionsRetryCount, setReactionsRetryCount] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    const fetchFoods = async () => {
      try {
        const response = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL}/food/get-allFood`,
        );
        const foodItems = response.data.foods;

        if (!Array.isArray(foodItems)) {
          throw new Error("The server returned an invalid reel list.");
        }

        if (isCurrent) {
          setFoods(foodItems);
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
              : "Unable to load reels.",
        );
        setStatus("error");
      }
    };

    fetchFoods();

    return () => {
      isCurrent = false;
    };
  }, [retryCount]);

  useEffect(() => {
    if (status !== "loaded" || !foodId) {
      return;
    }

    document.getElementById(`reel-${foodId}`)?.scrollIntoView({
      block: "start",
      behavior: "auto",
    });
  }, [foodId, foods, status]);

  useEffect(() => {
    let isCurrent = true;

    const fetchReactions = async () => {
      setReactionsStatus("loading");
      setReactionsError("");

      try {
        const accessToken = await getUserAccessToken();
        const response = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL}/auth/user-get`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        const user = response.data.user;

        if (!Array.isArray(user?.likedFoods) || !Array.isArray(user?.savedFoods)) {
          throw new Error("The server returned invalid reel reactions.");
        }

        if (isCurrent) {
          setLikedFoodIds(user.likedFoods.map((food) => String(food._id)));
          setSavedFoodIds(user.savedFoods.map((food) => String(food._id)));
          setReactionsStatus("loaded");
        }
      } catch (error) {
        if (!isCurrent) {
          return;
        }

        if (
          axios.isAxiosError(error) &&
          [401, 403].includes(error.response?.status)
        ) {
          setLikedFoodIds([]);
          setSavedFoodIds([]);
          setReactionsStatus("loaded");
          return;
        }

        setReactionsError(
          axios.isAxiosError(error)
            ? error.response?.data?.message || error.message
            : error instanceof Error
              ? error.message
              : "Unable to load reel likes and saves.",
        );
        setReactionsStatus("error");
      }
    };

    fetchReactions();

    return () => {
      isCurrent = false;
    };
  }, [reactionsRetryCount]);

  if (status === "loading") {
    return (
      <main className="flex h-dvh items-center justify-center bg-black text-white" role="status">
        Loading reels...
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
        <p role="alert">{errorMessage}</p>
        <button
          type="button"
          onClick={() => {
            setStatus("loading");
            setRetryCount((count) => count + 1);
          }}
          className="bg-white px-4 py-2 text-sm font-semibold text-black"
        >
          Try again
        </button>
      </main>
    );
  }

  if (foods.length === 0) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
        <i className="ri-video-line text-4xl text-orange-400" aria-hidden="true"></i>
        <h1 className="text-xl font-bold">No reels yet</h1>
        <p className="max-w-xs text-sm text-white/70">
          Food videos will appear here once they have been added.
        </p>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="bg-white px-4 py-2 text-sm font-semibold text-black"
        >
          Go home
        </button>
      </main>
    );
  }

  return (
    <div className="h-dvh overflow-hidden bg-[#fffaf0]">
      <main
        className="h-[calc(100dvh-60px)] snap-y snap-mandatory overflow-y-auto overscroll-contain px-2 pt-2"
        aria-label="Food reels"
      >
        {reactionsStatus === "error" && (
          <div className="fixed left-1/2 top-3 z-50 flex -translate-x-1/2 items-center gap-3 bg-white px-3 py-2 text-xs text-gray-800 shadow">
            <span role="alert">{reactionsError}</span>
            <button
              type="button"
              onClick={() => setReactionsRetryCount((count) => count + 1)}
              className="font-semibold text-[#c66b38]"
            >
              Retry
            </button>
          </div>
        )}
        {foods.map((food) => (
          <Reel
            key={`${food._id}-${reactionsStatus}`}
            food={food}
            sellerView={sellerView}
            initialIsLiked={likedFoodIds.includes(String(food._id))}
            initialIsSaved={savedFoodIds.includes(String(food._id))}
            reactionsReady={reactionsStatus === "loaded"}
          />
        ))}
      </main>
      <Navbar />
    </div>
  );
};

export default ReelsPage;