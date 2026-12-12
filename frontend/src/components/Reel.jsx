import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import CommentsModal from "./CommentsModal";
import { getSellerAccessToken, getUserAccessToken } from "../utils/userAuth";

const Reel = ({
  food: feedFood,
  initialIsLiked = false,
  initialIsSaved = false,
  reactionsReady = true,
  sellerView = false,
}) => {
  const { foodId } = useParams();
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const [loadedFood, setLoadedFood] = useState(null);
  const [status, setStatus] = useState(feedFood ? "loaded" : "loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [playbackError, setPlaybackError] = useState("");
  const [isLiked, setIsLiked] = useState(initialIsLiked);
  const [isSaved, setIsSaved] = useState(initialIsSaved);
  const [isUpdatingReaction, setIsUpdatingReaction] = useState(false);
  const [reactionError, setReactionError] = useState("");
  const [orderNotice, setOrderNotice] = useState("");
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const currentFood = feedFood || loadedFood;
  const currentFoodVideo = currentFood?.video;
  const closeComments = useCallback(() => setIsCommentsOpen(false), []);

  const handlePlaceOrder = () => {
    if (sellerView) {
      setOrderNotice(
        "You are using a seller account. Please use a user account to place an order.",
      );
      return;
    }

    navigate(`/order/${currentFood._id}`);
  };

  useEffect(() => {
    if (feedFood) {
      return;
    }

    let isCurrent = true;

    const fetchFood = async () => {
      try {
        const accessToken = await getSellerAccessToken();
        const response = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL}/food/my-food/${foodId}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );
        const selectedFood = response.data.food;

        if (!selectedFood?.video) {
          throw new Error("The server returned an invalid reel.");
        }

        if (isCurrent) {
          setLoadedFood(selectedFood);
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
              : "Unable to load this reel.",
        );
        setStatus("error");
      }
    };

    fetchFood();

    return () => {
      isCurrent = false;
    };
  }, [feedFood, foodId]);

  useEffect(() => {
    const video = videoRef.current;

    if (!currentFoodVideo || !video || !("IntersectionObserver" in window)) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
          video.play().then(
            () => setPlaybackError(""),
            () => setPlaybackError("Tap play to start this reel."),
          );
        } else {
          video.pause();
        }
      },
      { threshold: [0, 0.65, 1] },
    );

    observer.observe(video);

    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [currentFoodVideo]);

  const togglePlayback = () => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    if (video.paused) {
      video.play().then(
        () => setPlaybackError(""),
        () => setPlaybackError("Unable to play this reel."),
      );
      return;
    }

    video.pause();
  };

  const updateReaction = async (reaction, currentValue, setValue) => {
    if (!currentFood || isUpdatingReaction || !reactionsReady) {
      return;
    }

    setIsUpdatingReaction(true);
    setReactionError("");

    try {
      const accessToken = await getUserAccessToken();
      const active = !currentValue;
      await axios.put(
        `${import.meta.env.VITE_API_BASE_URL}/food/${currentFood._id}/${reaction}`,
        { active },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      setValue(active);
    } catch (error) {
      if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status)) {
        setReactionError("Sign in with a user account to like or save reels.");
        return;
      }

      setReactionError(
        axios.isAxiosError(error)
          ? error.response?.data?.message || error.message
          : error instanceof Error
            ? error.message
            : "Unable to update this reel.",
      );
    } finally {
      setIsUpdatingReaction(false);
    }
  };

  if (!currentFood && status === "loading") {
    return (
      <div className="flex h-dvh items-center justify-center bg-black text-white" role="status">
        Loading reel...
      </div>
    );
  }

  if (!currentFood && status === "error") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
        <p role="alert">{errorMessage}</p>
        <button
          type="button"
          onClick={() => navigate("/seller/profile")}
          className="bg-white px-4 py-2 text-sm font-semibold text-black"
        >
          Back to profile
        </button>
      </main>
    );
  }

  return (
    <article
      id={currentFood?._id ? `reel-${currentFood._id}` : undefined}
      className={`relative mx-auto ${
        feedFood ? "h-full" : "h-dvh"
      } w-full max-w-[430px] snap-start snap-always overflow-hidden rounded-2xl bg-black text-white shadow-lg`}
    >
      <video
        ref={videoRef}
        src={currentFood.video}
        muted={isMuted}
        loop
        playsInline
        preload="metadata"
        onClick={togglePlayback}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => setPlaybackError("This video could not be loaded.")}
        className="absolute inset-0 h-full w-full object-cover"
        aria-label={`${currentFood.name} reel`}
      />

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/90" />

      <header className="absolute left-3 right-3 top-3 flex items-center justify-between">
        <div className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-bold text-gray-900">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f97316] text-white">
            <i className="ri-play-fill" aria-hidden="true"></i>
          </span>
          BiteReel
        </div>
        <button
          type="button"
          onClick={() => setIsMuted((muted) => !muted)}
          aria-label={isMuted ? "Turn sound on" : "Turn sound off"}
          className="rounded-full bg-black/40 px-3 py-2 text-xs font-semibold"
        >
          {isMuted ? "Sound off" : "Sound on"}
        </button>
      </header>

      <aside className="absolute bottom-36 right-3 flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={() => updateReaction("like", isLiked, setIsLiked)}
          disabled={isUpdatingReaction || !reactionsReady}
          aria-label={isLiked ? "Unlike reel" : "Like reel"}
          className="flex flex-col items-center gap-1 text-white disabled:opacity-60"
        >
          <span className={`flex h-10 w-10 items-center justify-center rounded-full ${isLiked ? "bg-[#f97316]" : "bg-black/40"}`}>
            <i className={`${isLiked ? "ri-heart-fill text-white" : "ri-heart-line"} text-xl`} aria-hidden="true"></i>
          </span>
          <span className="text-[10px] font-semibold">
            {isLiked ? "Liked" : "Like"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsCommentsOpen(true)}
          aria-label="Open comments"
          className="flex flex-col items-center gap-1 text-white"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/40">
            <i className="ri-chat-3-line text-xl" aria-hidden="true"></i>
          </span>
          <span className="text-[10px] font-semibold">Comment</span>
        </button>

        <button
          type="button"
          onClick={() => updateReaction("save", isSaved, setIsSaved)}
          disabled={isUpdatingReaction || !reactionsReady}
          aria-label={isSaved ? "Unsave reel" : "Save reel"}
          className="flex flex-col items-center gap-1 text-white disabled:opacity-60"
        >
          <span className={`flex h-10 w-10 items-center justify-center rounded-full ${isSaved ? "bg-black/60 text-[#f97316]" : "bg-black/40"}`}>
            <i className={`${isSaved ? "ri-bookmark-fill" : "ri-bookmark-line"} text-xl`} aria-hidden="true"></i>
          </span>
          <span className="text-[10px] font-semibold">
            {isSaved ? "Saved" : "Save"}
          </span>
        </button>
      </aside>

      {!isPlaying && (
        <button
          type="button"
          onClick={togglePlayback}
          aria-label="Play reel"
          className="absolute left-1/2 top-1/2 z-10 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-2xl"
        >
          <i className="ri-play-fill" aria-hidden="true"></i>
        </button>
      )}

      {playbackError && (
        <p className="absolute left-1/2 top-[58%] z-10 -translate-x-1/2 bg-black/70 px-3 py-2 text-center text-xs">
          {playbackError}
        </p>
      )}

      {reactionError && (
        <p role="alert" className="absolute left-3 right-16 top-16 z-10 bg-black/70 px-3 py-2 text-xs">
          {reactionError}
        </p>
      )}

      <div className="absolute bottom-3 left-3 right-16 text-white">
        <h1 className="text-base font-bold tracking-tight">
          {currentFood.name}
        </h1>
        {currentFood.description && (
          <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/90">
            {currentFood.description}
          </p>
        )}
        <p className="mt-1 text-xs font-semibold">₹{currentFood.price}</p>
        {orderNotice && (
          <p
            role="alert"
            className="mt-2 rounded-lg bg-black/75 px-3 py-2 text-[10px] leading-relaxed"
          >
            {orderNotice}
          </p>
        )}
        <div className="mt-2 grid gap-2">
          <button
            type="button"
            disabled={!currentFood.owner}
            onClick={() =>
              navigate(`/store/${encodeURIComponent(currentFood.owner)}`)
            }
            className="flex items-center justify-center gap-2 rounded-lg bg-white py-2 text-[11px] font-bold text-gray-900 disabled:opacity-60"
          >
            <i className="ri-store-2-line" aria-hidden="true"></i>
            View Store
          </button>
          <button
            type="button"
            onClick={handlePlaceOrder}
            className="flex items-center justify-center gap-2 rounded-lg bg-[#f97316] py-2 text-[11px] font-bold text-white"
          >
            <i className="ri-shopping-bag-3-line" aria-hidden="true"></i>
            Place Order
          </button>
        </div>
      </div>
      {isCommentsOpen && currentFood && (
        <CommentsModal food={currentFood} onClose={closeComments} />
      )}
    </article>
  );
};

export default Reel;
