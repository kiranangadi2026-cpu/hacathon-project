import axios from "axios";
import {
  RiArrowLeftLine,
  RiMapPinLine,
  RiSendPlane2Line,
  RiSparkling2Line,
  RiStore2Line,
} from "@remixicon/react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import Navbar from "../components/Navbar";
import { getSellerAccessToken, getUserAccessToken } from "../utils/userAuth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

function getErrorMessage(error) {
  return axios.isAxiosError(error)
    ? error.response?.data?.message || error.message
    : error instanceof Error
      ? error.message
      : "Unable to send your message.";
}

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

function parseTableCells(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableDivider(line) {
  const cells = parseTableCells(line);
  return cells.length > 1 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function renderInlineMarkdown(text, keyPrefix) {
  const tokenPattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  return text.split(tokenPattern).map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={key} className="rounded bg-black/5 px-1 py-0.5 text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function AssistantMarkdown({ content }) {
  const lines = content.split(/\r?\n/);
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) {
      index += 1;
      continue;
    }

    if (line.includes("|") && isTableDivider(lines[index + 1] || "")) {
      const headers = parseTableCells(line);
      index += 2;
      const rows = [];
      while (index < lines.length && lines[index].includes("|")) {
        rows.push(parseTableCells(lines[index]));
        index += 1;
      }

      blocks.push(
        <div
          key={`table-${index}`}
          className="my-2 max-w-full overflow-x-auto rounded-lg border border-orange-100"
        >
          <table className="w-full min-w-[34rem] border-collapse text-left text-xs leading-5">
            <thead className="bg-orange-50 text-gray-700">
              <tr>
                {headers.map((header, headerIndex) => (
                  <th
                    key={`header-${headerIndex}`}
                    scope="col"
                    className="whitespace-nowrap border-b border-orange-100 px-3 py-2 font-semibold"
                  >
                    {renderInlineMarkdown(header, `header-${headerIndex}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={`row-${rowIndex}`} className="border-b border-gray-100 last:border-0">
                  {headers.map((_, cellIndex) => (
                    <td key={`cell-${cellIndex}`} className="px-3 py-2 align-top text-gray-700">
                      {renderInlineMarkdown(row[cellIndex] || "", `cell-${rowIndex}-${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      blocks.push(
        <h3 key={`heading-${index}`} className="pt-1 font-bold text-gray-900">
          {renderInlineMarkdown(heading[2], `heading-${index}`)}
        </h3>,
      );
      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^[-*]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={`list-${index}`} className="list-disc space-y-1 pl-5">
          {items.map((item, itemIndex) => (
            <li key={`item-${itemIndex}`}>{renderInlineMarkdown(item, `list-${index}-${itemIndex}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+\.\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={`ordered-${index}`} className="list-decimal space-y-1 pl-5">
          {items.map((item, itemIndex) => (
            <li key={`item-${itemIndex}`}>{renderInlineMarkdown(item, `ordered-${index}-${itemIndex}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^(#{1,3})\s+/.test(lines[index].trim()) &&
      !/^[-*]\s+/.test(lines[index].trim()) &&
      !/^\d+\.\s+/.test(lines[index].trim()) &&
      !(lines[index].includes("|") && isTableDivider(lines[index + 1] || ""))
    ) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(
      <p key={`paragraph-${index}`}>
        {paragraph.map((part, partIndex) => (
          <span key={`line-${partIndex}`}>
            {partIndex > 0 && <br />}
            {renderInlineMarkdown(part, `paragraph-${index}-${partIndex}`)}
          </span>
        ))}
      </p>,
    );
  }

  return <div className="space-y-2 break-words">{blocks}</div>;
}

const AIChatPage = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const sellerView = pathname.startsWith("/seller/");
  const [accessToken, setAccessToken] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: sellerView
        ? "Hi! I can summarize your income and best-selling dishes, or help you find practical ways to improve sales using your restaurant data."
        : "Hi! Ask me for the best-selling foods or nearby restaurants. Nearby distances use the location saved in your profile.",
    },
  ]);
  const [insights, setInsights] = useState(null);
  const [question, setQuestion] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [mobileView, setMobileView] = useState("chat");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let isCurrent = true;
    const getToken = sellerView ? getSellerAccessToken : getUserAccessToken;
    getToken()
      .then((token) => {
        if (isCurrent) {
          setAccessToken(token);
          setAuthError("");
        }
      })
      .catch((error) => {
        if (isCurrent) setAuthError(getErrorMessage(error));
      });
    return () => {
      isCurrent = false;
    };
  }, [retryCount, sellerView]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  const promptSuggestions = sellerView
    ? [
        "How much gross income did I make?",
        "Which food items sold the most?",
        "How can I improve sales next week?",
      ]
    : [
        "What are the best-selling foods?",
        "Find restaurants closest to me",
        "Which food is most popular right now?",
      ];

  const sendMessage = async (event, suggestedQuestion) => {
    event?.preventDefault();
    const text = (suggestedQuestion || question).trim();
    if (!text || !accessToken || isSending) return;

    const nextMessages = [...messages, { role: "user", content: text }];
    setMessages(nextMessages);
    setQuestion("");
    setIsSending(true);
    setErrorMessage("");

    try {
      const response = await axios.post(
        `${apiBaseUrl}/ai/chat`,
        { messages: nextMessages.slice(-12) },
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (typeof response.data.answer !== "string") {
        throw new Error("The AI service returned an invalid answer.");
      }
      setMessages((existing) => [
        ...existing,
        { role: "assistant", content: response.data.answer },
      ]);
      setInsights(response.data.insights || null);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        role: "assistant",
        content: sellerView
          ? "What would you like to know about your restaurant sales?"
          : "What would you like to discover today?",
      },
    ]);
    setInsights(null);
    setErrorMessage("");
  };

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-[#fffaf0] px-3 pb-20 pt-3 sm:px-6 sm:pt-5 lg:min-h-dvh lg:h-auto lg:overflow-visible lg:pb-28">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col lg:flex-none">
        <header className="mb-3 flex shrink-0 items-center justify-between gap-2 pr-12 sm:mb-5 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => navigate(sellerView ? "/seller/profile" : "/")}
              aria-label="Go back"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-sm sm:h-10 sm:w-10"
            >
              <RiArrowLeftLine size={18} aria-hidden="true" />
            </button>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-[#c66b38] sm:h-11 sm:w-11 sm:rounded-2xl">
              <RiSparkling2Line size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-gray-900 sm:text-lg">
                {sellerView ? "AI sales assistant" : "Food discovery AI"}
              </h1>
              <p className="truncate text-[10px] text-gray-500 sm:text-xs">
                {sellerView ? "Advice grounded in your restaurant data" : "Food and restaurant recommendations"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearChat}
            className="shrink-0 rounded-lg border border-[#f3eadc] bg-white px-2.5 py-2 text-[10px] font-semibold text-gray-600 sm:px-3 sm:text-xs"
          >
            <span className="sm:hidden">New</span>
            <span className="hidden sm:inline">New chat</span>
          </button>
        </header>

        <nav
          aria-label="AI chat views"
          className="mb-3 grid shrink-0 grid-cols-2 rounded-xl border border-[#f3eadc] bg-white p-1 shadow-sm lg:hidden"
        >
          {[
            { id: "chat", label: "Chat" },
            { id: "insights", label: sellerView ? "Sales insights" : "Discover" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileView(tab.id)}
              aria-pressed={mobileView === tab.id}
              className={`rounded-lg py-2 text-xs font-semibold ${
                mobileView === tab.id
                  ? "bg-[#fff0e5] text-[#c66b38]"
                  : "text-gray-500"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="grid min-h-0 flex-1 items-stretch gap-3 lg:flex-none lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)] lg:items-start lg:gap-5">
          <section
            className={`${
              mobileView === "chat" ? "flex" : "hidden"
            } min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#f3eadc] bg-white shadow-sm lg:flex`}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3 sm:p-5 lg:min-h-[50vh] lg:max-h-[62vh] lg:flex-none" aria-live="polite">
              {messages.map((message, index) => (
                <article
                  key={`${message.role}-${index}`}
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                    message.role === "user"
                      ? "ml-auto rounded-br-sm bg-[#f97316] text-white"
                      : "mr-auto rounded-bl-sm bg-[#fff7ed] text-gray-800"
                  }`}
                >
                  {message.role === "assistant" && (
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#c66b38]">
                      Bite AI
                    </p>
                  )}
                  {message.role === "assistant" ? (
                    <AssistantMarkdown content={message.content} />
                  ) : (
                    <p className="whitespace-pre-wrap">{message.content}</p>
                  )}
                </article>
              ))}
              {isSending && (
                <p className="mr-auto rounded-2xl bg-gray-100 px-4 py-3 text-xs text-gray-500" role="status">
                  Checking your data and thinking...
                </p>
              )}
              <div ref={messagesEndRef} />
            </div>

            {!accessToken ? (
              <div className="border-t border-gray-100 p-4">
                {authError ? (
                  <div className="flex items-center justify-between gap-3 text-xs text-red-600" role="alert">
                    <span>{authError}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError("");
                        setRetryCount((count) => count + 1);
                      }}
                      className="font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-gray-500" role="status">Connecting to your account...</p>
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2 border-t border-gray-100 px-3 pt-3 sm:px-5">
                  {promptSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={isSending}
                      onClick={(event) => sendMessage(event, suggestion)}
                      className="max-w-full rounded-full border border-orange-100 bg-[#fffaf0] px-3 py-1.5 text-left text-[10px] font-semibold text-[#a84d08] disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
                {errorMessage && (
                  <p className="px-3 pt-2 text-xs text-red-600 sm:px-5" role="alert">{errorMessage}</p>
                )}
                <form onSubmit={sendMessage} className="flex shrink-0 items-end gap-2 p-3 sm:p-5">
                  <label htmlFor="ai-question" className="sr-only">Ask the AI assistant</label>
                  <textarea
                    id="ai-question"
                    rows={2}
                    maxLength={1800}
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        sendMessage(event);
                      }
                    }}
                    placeholder={sellerView ? "Ask about sales, dishes, or growth ideas..." : "Ask about food or nearby restaurants..."}
                    className="max-h-28 min-h-11 flex-1 resize-y rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !question.trim()}
                    aria-label="Send message"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f97316] text-white disabled:opacity-50"
                  >
                    <RiSendPlane2Line size={19} aria-hidden="true" />
                  </button>
                </form>
              </>
            )}
          </section>

          <aside
            className={`${
              mobileView === "insights" ? "flex" : "hidden"
            } min-h-0 flex-1 flex-col space-y-4 overflow-y-auto pb-2 lg:block lg:min-h-0 lg:flex-none lg:overflow-visible`}
          >
            {!insights ? (
              <section className="rounded-2xl border border-[#f3eadc] bg-white p-5 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#c66b38]">
                  {sellerView ? <RiStore2Line size={20} /> : <RiMapPinLine size={20} />}
                </span>
                <h2 className="mt-3 text-sm font-bold text-gray-900">
                  {sellerView ? "Your restaurant data" : "Personalized discovery"}
                </h2>
                <p className="mt-1 text-xs leading-5 text-gray-500">
                  {sellerView
                    ? "Ask for gross income, sold dishes, engagement, or practical sales experiments. Answers use confirmed orders and your menu."
                    : "Ask for popular dishes or nearby restaurants. Distances are calculated from the location saved to your account."}
                </p>
              </section>
            ) : sellerView ? (
              <SellerInsightCards insights={insights} />
            ) : (
              <UserRecommendationCards
                insights={insights}
                onOpenSeller={(sellerId) => navigate(`/store/${sellerId}`)}
              />
            )}
            <p className="px-1 text-[10px] leading-4 text-gray-400">
              Your question and relevant recommendation or sales data are processed by the configured Groq model. AI can be imperfect; verify business decisions and don’t enter sensitive personal information.
            </p>
          </aside>
        </div>
      </div>
      <Navbar />
    </main>
  );
};

function SellerInsightCards({ insights }) {
  return (
    <>
      <section className="rounded-2xl border border-[#f3eadc] bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Sales snapshot</h2>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#fffaf0] p-3">
            <p className="text-[10px] text-gray-500">Gross income</p>
            <p className="mt-1 text-sm font-bold text-gray-900">{formatINR(insights.grossSalesINR)}</p>
          </div>
          <div className="rounded-xl bg-[#fffaf0] p-3">
            <p className="text-[10px] text-gray-500">Confirmed orders</p>
            <p className="mt-1 text-sm font-bold text-gray-900">{insights.totalOrders}</p>
          </div>
          <div className="rounded-xl bg-[#fffaf0] p-3">
            <p className="text-[10px] text-gray-500">Last 7 days</p>
            <p className="mt-1 text-sm font-bold text-gray-900">{formatINR(insights.last7Days?.grossSalesINR)}</p>
          </div>
          <div className="rounded-xl bg-[#fffaf0] p-3">
            <p className="text-[10px] text-gray-500">Menu items</p>
            <p className="mt-1 text-sm font-bold text-gray-900">{insights.menuItemCount}</p>
          </div>
        </div>
        <p className="mt-3 text-[10px] leading-4 text-gray-400">
          Gross orders only; fees and costs are not tracked.
        </p>
      </section>
      <section className="rounded-2xl border border-[#f3eadc] bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Sold dishes</h2>
        {!insights.menu?.length ? (
          <p className="mt-3 text-xs text-gray-500">No menu items or confirmed sales yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {insights.menu.slice(0, 8).map((food) => (
              <li key={food.foodId} className="flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-gray-800">{food.name}</span>
                  <span className="mt-0.5 block text-[10px] text-gray-500">
                    {food.ordersAllTime} orders · {food.likes} likes
                  </span>
                </span>
                <span className="shrink-0 text-xs font-bold text-[#c66b38]">{formatINR(food.grossSalesINR)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function UserRecommendationCards({ insights, onOpenSeller }) {
  return (
    <>
      <section className="rounded-2xl border border-[#f3eadc] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Closest restaurants</h2>
            <p className="mt-1 text-[10px] text-gray-500">
              {insights.hasSavedLocation
                ? `Nearest ${insights.nearestSellers?.length || 0} of ${insights.totalRestaurants} · straight-line distance`
                : "Add a saved location to see distances"}
            </p>
          </div>
          <RiMapPinLine size={18} className="text-[#c66b38]" aria-hidden="true" />
        </div>
        {!insights.hasSavedLocation ? (
          <p className="mt-4 text-xs leading-5 text-gray-600">
            Add your address and map pin in your profile, then ask again for nearby restaurants.
          </p>
        ) : !insights.nearestSellers?.length ? (
          <p className="mt-4 text-xs text-gray-500">No restaurants with map locations were found.</p>
        ) : (
          <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">
            {insights.nearestSellers.map((seller) => (
              <li key={seller._id}>
                <button
                  type="button"
                  onClick={() => onOpenSeller(seller._id)}
                  className="flex w-full items-center gap-3 rounded-xl bg-[#fffaf0] p-3 text-left hover:bg-orange-50"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#c66b38]">
                    <RiStore2Line size={17} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-gray-900">{seller.name}</span>
                    <span className="block truncate text-[10px] text-gray-500">{seller.address}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-semibold text-[#c66b38]">{seller.distanceKm} km</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-2xl border border-[#f3eadc] bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold text-gray-900">Popular foods this week</h2>
        <p className="mt-1 text-[10px] text-gray-500">Ranked by last-7-day orders, then all time</p>
        {!insights.bestSellingFoods?.length ? (
          <p className="mt-3 text-xs text-gray-500">No confirmed food orders have been recorded yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {insights.bestSellingFoods.slice(0, 6).map((food) => (
              <li key={food.foodId} className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={!food.sellerId}
                  onClick={() => onOpenSeller(food.sellerId)}
                  className="min-w-0 text-left disabled:cursor-default"
                >
                  <span className="block truncate text-xs font-semibold text-gray-800">{food.name}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-gray-500">{food.restaurantName}</span>
                </button>
                <span className="shrink-0 text-right text-[10px] font-semibold text-[#c66b38]">
                  {food.ordersLast7Days} this week
                  <span className="block font-normal text-gray-500">{food.confirmedOrders} all-time</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default AIChatPage;
