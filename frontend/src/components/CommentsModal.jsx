import axios from "axios";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { getCommentAccessToken } from "../utils/userAuth";

const CommentsModal = ({ food, onClose }) => {
  const [comments, setComments] = useState([]);
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [draft, setDraft] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isCurrent = true;

    const fetchComments = async () => {
      setStatus("loading");
      setErrorMessage("");

      try {
        const response = await axios.get(
          `${import.meta.env.VITE_API_BASE_URL}/food/${food._id}/comments`,
        );
        const commentItems = response.data.comments;

        if (!Array.isArray(commentItems)) {
          throw new Error("The server returned an invalid comment list.");
        }

        if (isCurrent) {
          setComments(commentItems);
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
              : "Unable to load comments.",
        );
        setStatus("error");
      }
    };

    fetchComments();

    return () => {
      isCurrent = false;
    };
  }, [food._id, retryCount]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const text = draft.trim();

    if (!text || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const accessToken = await getCommentAccessToken();
      const response = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/food/${food._id}/comments`,
        { text },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );

      if (!response.data.comment) {
        throw new Error("The server did not return the posted comment.");
      }

      setComments((existingComments) => [
        ...existingComments,
        response.data.comment,
      ]);
      setDraft("");
      setStatus("loaded");
    } catch (error) {
      setErrorMessage(
        axios.isAxiosError(error) && [401, 403].includes(error.response?.status)
          ? "Sign in as a user or seller to comment."
          : axios.isAxiosError(error)
            ? error.response?.data?.message || error.message
            : error instanceof Error
              ? error.message
              : "Unable to post your comment.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 md:items-center">
      <button
        type="button"
        aria-label="Close comments"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="comments-title"
        className="relative z-10 flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-2xl md:rounded-2xl"
      >
        <header className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
          <span className="w-8" aria-hidden="true"></span>
          <h2 id="comments-title" className="text-sm font-bold text-gray-900">
            Comments
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="flex h-8 w-8 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100"
          >
            <i className="ri-close-line text-xl" aria-hidden="true"></i>
          </button>
        </header>

        <div className="min-h-40 flex-1 space-y-4 overflow-y-auto p-4">
          {status === "loading" ? (
            <p role="status" className="py-8 text-center text-sm text-gray-500">
              Loading comments...
            </p>
          ) : status === "error" ? (
            <div className="py-8 text-center">
              <p role="alert" className="text-sm text-red-600">
                {errorMessage}
              </p>
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                className="mt-3 text-sm font-semibold text-[#c66b38]"
              >
                Try again
              </button>
            </div>
          ) : comments.length === 0 ? (
            <div className="py-8 text-center">
              <i
                className="ri-chat-3-line text-3xl text-gray-300"
                aria-hidden="true"
              ></i>
              <p className="mt-2 text-sm font-semibold text-gray-800">
                No comments yet
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Start the conversation.
              </p>
            </div>
          ) : (
            comments.map((comment) => (
              <article key={comment._id} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fff0e5] text-sm font-bold text-[#c66b38]">
                  {comment.authorName?.charAt(0).toUpperCase() || "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm text-gray-800">
                    <span className="mr-2 font-semibold text-gray-950">
                      {comment.authorName}
                    </span>
                    {comment.text}
                  </p>
                  <p className="mt-1 text-[11px] text-gray-400">
                    {comment.authorRole === "seller" ? "Seller" : "User"}
                    {" · "}
                    {new Date(comment.createdAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </article>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t border-gray-100 p-3"
        >
          {errorMessage && status !== "error" && (
            <p role="alert" className="mb-2 text-xs text-red-600">
              {errorMessage}
            </p>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-gray-200 bg-gray-50 p-2">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={1000}
              rows={1}
              aria-label="Write a comment"
              placeholder="Add a comment..."
              className="max-h-24 min-h-9 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSubmitting}
              className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f97316] text-white disabled:opacity-40"
              aria-label="Post comment"
            >
              <i
                className={
                  isSubmitting
                    ? "ri-loader-4-line animate-spin"
                    : "ri-send-plane-fill"
                }
                aria-hidden="true"
              ></i>
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
};

export default CommentsModal;
