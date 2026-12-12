import mongoose from "mongoose";
import config from "../config/config.js";
import commentModel from "../models/comment.model.js";
import foodModel from "../models/food.model.js";
import orderModel from "../models/order.model.js";
import sellerModel from "../models/seller.model.js";
import userModel from "../models/user.model.js";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const CONFIRMED_ORDER_STATUSES = ["placed", "accepted", "delivered"];
const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 1800;
const CHAT_REQUESTS_PER_MINUTE = 12;
const chatRequestWindows = new Map();

function isWithinChatRateLimit(identity) {
    const now = Date.now();
    for (const [key, window] of chatRequestWindows) {
        if (window.expiresAt <= now) chatRequestWindows.delete(key);
    }

    const key = `${identity.role}:${identity.id}`;
    const currentWindow = chatRequestWindows.get(key);
    if (!currentWindow || currentWindow.expiresAt <= now) {
        chatRequestWindows.set(key, {
            count: 1,
            expiresAt: now + 60 * 1000,
        });
        return true;
    }
    if (currentWindow.count >= CHAT_REQUESTS_PER_MINUTE) return false;
    currentWindow.count += 1;
    return true;
}

function toRupees(paise) {
    return Math.round((Number(paise) || 0)) / 100;
}

function locationDistanceKm(start, end) {
    const radians = (degrees) => (degrees * Math.PI) / 180;
    const latitudeDelta = radians(end.lat - start.lat);
    const longitudeDelta = radians(end.lng - start.lng);
    const startLatitude = radians(start.lat);
    const endLatitude = radians(end.lat);
    const value =
        Math.sin(latitudeDelta / 2) ** 2 +
        Math.cos(startLatitude) *
            Math.cos(endLatitude) *
            Math.sin(longitudeDelta / 2) ** 2;

    return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

async function getSellerInsights(sellerId) {
    const sellerObjectId = new mongoose.Types.ObjectId(sellerId);
    const now = new Date();
    const lastWeekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const previousWeekStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const [seller, foods, menuItemCount, salesByFood] = await Promise.all([
        sellerModel.findById(sellerObjectId).select("name restaurantname").lean(),
        foodModel
            .find({ owner: sellerObjectId })
            .select("_id name price")
            .sort({ createdAt: -1 })
            .lean(),
        foodModel.countDocuments({ owner: sellerObjectId }),
        orderModel.aggregate([
            {
                $match: {
                    seller: sellerObjectId,
                    status: { $in: CONFIRMED_ORDER_STATUSES },
                },
            },
            {
                $group: {
                    _id: "$food",
                    foodName: { $last: "$foodName" },
                    orderCount: { $sum: 1 },
                    grossPaise: { $sum: "$amount" },
                    lastWeekOrders: {
                        $sum: {
                            $cond: [
                                {
                                    $gte: [
                                        { $ifNull: ["$placedAt", "$createdAt"] },
                                        lastWeekStart,
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                    lastWeekGrossPaise: {
                        $sum: {
                            $cond: [
                                {
                                    $gte: [
                                        { $ifNull: ["$placedAt", "$createdAt"] },
                                        lastWeekStart,
                                    ],
                                },
                                "$amount",
                                0,
                            ],
                        },
                    },
                    previousWeekOrders: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        {
                                            $gte: [
                                                { $ifNull: ["$placedAt", "$createdAt"] },
                                                previousWeekStart,
                                            ],
                                        },
                                        {
                                            $lt: [
                                                { $ifNull: ["$placedAt", "$createdAt"] },
                                                lastWeekStart,
                                            ],
                                        },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                    previousWeekGrossPaise: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        {
                                            $gte: [
                                                { $ifNull: ["$placedAt", "$createdAt"] },
                                                previousWeekStart,
                                            ],
                                        },
                                        {
                                            $lt: [
                                                { $ifNull: ["$placedAt", "$createdAt"] },
                                                lastWeekStart,
                                            ],
                                        },
                                    ],
                                },
                                "$amount",
                                0,
                            ],
                        },
                    },
                },
            },
        ]),
    ]);

    if (!seller) {
        return null;
    }

    const foodIds = foods.map((food) => food._id);
    const [commentCounts, likeCounts, saveCounts] = foodIds.length
        ? await Promise.all([
              commentModel.aggregate([
                  { $match: { food: { $in: foodIds } } },
                  { $group: { _id: "$food", count: { $sum: 1 } } },
              ]),
              userModel.aggregate([
                  { $match: { likedFoods: { $in: foodIds } } },
                  { $unwind: "$likedFoods" },
                  { $match: { likedFoods: { $in: foodIds } } },
                  { $group: { _id: "$likedFoods", count: { $sum: 1 } } },
              ]),
              userModel.aggregate([
                  { $match: { savedFoods: { $in: foodIds } } },
                  { $unwind: "$savedFoods" },
                  { $match: { savedFoods: { $in: foodIds } } },
                  { $group: { _id: "$savedFoods", count: { $sum: 1 } } },
              ]),
          ])
        : [[], [], []];
    const toCountMap = (entries) =>
        new Map(entries.map((entry) => [String(entry._id), entry.count]));
    const comments = toCountMap(commentCounts);
    const likes = toCountMap(likeCounts);
    const saves = toCountMap(saveCounts);
    const salesMap = new Map(
        salesByFood.map((entry) => [String(entry._id), entry]),
    );
    const menu = foods.map((food) => {
        const sales = salesMap.get(String(food._id));
        return {
            foodId: String(food._id),
            name: food.name,
            priceINR: Number(food.price) || 0,
            ordersAllTime: sales?.orderCount || 0,
            grossSalesINR: toRupees(sales?.grossPaise),
            ordersLast7Days: sales?.lastWeekOrders || 0,
            grossSalesLast7DaysINR: toRupees(sales?.lastWeekGrossPaise),
            likes: likes.get(String(food._id)) || 0,
            saves: saves.get(String(food._id)) || 0,
            comments: comments.get(String(food._id)) || 0,
        };
    });
    const currentFoodIds = new Set(foods.map((food) => String(food._id)));
    const previouslySoldDeletedItems = salesByFood
        .filter((sale) => !currentFoodIds.has(String(sale._id)))
        .map((sale) => ({
            name: sale.foodName,
            ordersAllTime: sale.orderCount,
            grossSalesINR: toRupees(sale.grossPaise),
        }))
        .sort((left, right) => right.ordersAllTime - left.ordersAllTime)
        .slice(0, 10);
    const menuForContext = menu
        .sort(
            (left, right) =>
                right.ordersAllTime - left.ordersAllTime ||
                right.likes - left.likes,
        )
        .slice(0, 30);

    const totalOrders = salesByFood.reduce(
        (total, entry) => total + entry.orderCount,
        0,
    );
    const grossSalesPaise = salesByFood.reduce(
        (total, entry) => total + entry.grossPaise,
        0,
    );
    const lastWeekOrders = salesByFood.reduce(
        (total, entry) => total + entry.lastWeekOrders,
        0,
    );
    const lastWeekGrossPaise = salesByFood.reduce(
        (total, entry) => total + entry.lastWeekGrossPaise,
        0,
    );
    const previousWeekOrders = salesByFood.reduce(
        (total, entry) => total + entry.previousWeekOrders,
        0,
    );
    const previousWeekGrossPaise = salesByFood.reduce(
        (total, entry) => total + entry.previousWeekGrossPaise,
        0,
    );
    const percentChange = (current, previous) =>
        previous
            ? Math.round(((current - previous) / previous) * 1000) / 10
            : null;

    return {
        restaurantName: seller.restaurantname || seller.name,
        currency: "INR",
        orderDefinition:
            "Each order document contains one food item; order counts are a proxy for sold items because quantity is not tracked.",
        incomeDefinition:
            "Gross paid order amount, excluding payment-pending, cancelling, and cancelled orders. This is not profit or payout.",
        totalOrders,
        grossSalesINR: toRupees(grossSalesPaise),
        averageOrderValueINR: totalOrders
            ? Math.round(grossSalesPaise / totalOrders) / 100
            : 0,
        last7Days: {
            orders: lastWeekOrders,
            grossSalesINR: toRupees(lastWeekGrossPaise),
        },
        previous7Days: {
            orders: previousWeekOrders,
            grossSalesINR: toRupees(previousWeekGrossPaise),
        },
        weekOverWeek: {
            ordersChangePercent: percentChange(lastWeekOrders, previousWeekOrders),
            grossSalesChangePercent: percentChange(
                lastWeekGrossPaise,
                previousWeekGrossPaise,
            ),
        },
        menuItemCount,
        menuItemsOmittedFromContext: Math.max(
            0,
            menuItemCount - menuForContext.length,
        ),
        menu: menuForContext,
        previouslySoldDeletedItems,
    };
}

async function getUserRecommendations(userId) {
    const user = await userModel.findById(userId).select("location").lean();
    if (!user) {
        return null;
    }

    const lastWeekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [sellers, topSales] = await Promise.all([
        sellerModel
            .find({ "location.lat": { $exists: true }, "location.lng": { $exists: true } })
            .select("name restaurantname address location")
            .lean(),
        orderModel.aggregate([
            {
                $match: {
                    status: { $in: CONFIRMED_ORDER_STATUSES },
                    food: { $exists: true },
                },
            },
            {
                $group: {
                    _id: "$food",
                    foodName: { $last: "$foodName" },
                    sellerId: { $last: "$seller" },
                    orderCount: { $sum: 1 },
                    grossPaise: { $sum: "$amount" },
                    ordersLast7Days: {
                        $sum: {
                            $cond: [
                                {
                                    $gte: [
                                        { $ifNull: ["$placedAt", "$createdAt"] },
                                        lastWeekStart,
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
            { $sort: { ordersLast7Days: -1, orderCount: -1, grossPaise: -1 } },
            { $limit: 10 },
        ]),
    ]);

    const nearestSellers = user.location
        ? sellers
              .map((seller) => ({
                  _id: String(seller._id),
                  name: seller.restaurantname || seller.name,
                  address: seller.address,
                  distanceKm: Number(
                      locationDistanceKm(user.location, seller.location).toFixed(1),
                  ),
              }))
              .sort((left, right) => left.distanceKm - right.distanceKm)
        : [];
    const foodIds = topSales.map((item) => item._id).filter(Boolean);
    const sellerIds = [
        ...new Set(
            topSales
                .map((item) => item.sellerId?.toString())
                .filter(Boolean),
        ),
    ];
    const [foods, foodSellers] = await Promise.all([
        foodIds.length
            ? foodModel.find({ _id: { $in: foodIds } }).select("name price owner").lean()
            : [],
        sellerIds.length
            ? sellerModel.find({ _id: { $in: sellerIds } }).select("name restaurantname").lean()
            : [],
    ]);
    const foodMap = new Map(foods.map((food) => [String(food._id), food]));
    const sellerMap = new Map(
        foodSellers.map((seller) => [String(seller._id), seller]),
    );
    const bestSellingFoods = topSales.map((sale) => {
        const food = foodMap.get(String(sale._id));
        const seller = sellerMap.get(String(sale.sellerId));
        return {
            foodId: String(sale._id),
            name: food?.name || sale.foodName,
            sellerId: sale.sellerId ? String(sale.sellerId) : "",
            restaurantName: seller?.restaurantname || seller?.name || "Restaurant",
            priceINR: Number(food?.price) || 0,
            confirmedOrders: sale.orderCount,
            ordersLast7Days: sale.ordersLast7Days,
        };
    });

    return {
        hasSavedLocation: Boolean(user.location),
        totalRestaurants: sellers.length,
        nearestSellers: nearestSellers.slice(0, 20),
        bestSellingFoods,
    };
}

function buildSystemPrompt(role, insights) {
    if (role === "seller") {
        return [
            "You are a practical AI business assistant for a restaurant seller.",
            "Answer using the seller analytics JSON below. Treat it as the source of truth.",
            "Never invent sales, customer behavior, views, ratings, profit, or payout figures.",
            "Amounts are INR gross sales, not profit. Each order has one food item; order counts are only a proxy for units because quantity is not tracked.",
            "When asked for income or sold foods, state the period and distinguish gross revenue from profit.",
            "Copy exact values from the data; do not invent, estimate, or recompute financial figures. Week-over-week percentages are already precomputed.",
            "For improvement suggestions, connect recommendations to observed sales/likes/saves/comments when possible. Clearly label general ideas as experiments, not guaranteed results.",
            "Mention when there is too little data. Keep suggestions actionable, prioritized, and concise.",
            `Seller analytics JSON: ${JSON.stringify(insights)}`,
        ].join(" ");
    }

    return [
        "You are a helpful food discovery assistant for a customer.",
        "Answer based only on the recommendation data JSON. Do not invent restaurant names, distances, orders, or prices.",
        "Restaurant distances are straight-line approximate distances from the user's saved account location, not driving distances.",
        "The best-selling list prioritizes confirmed orders from the last 7 days, then all-time orders. Explain this ranking and say when there is not enough order data.",
        "Recommend nearby sellers by distance and mention that the user can open a restaurant card in the app.",
        "If the saved location is missing, ask the user to add a delivery location to their profile.",
        `Recommendation data JSON: ${JSON.stringify(insights)}`,
    ].join(" ");
}

export async function chatWithAssistant(req, res) {
    if (!["user", "seller"].includes(req.user?.role)) {
        return res.status(403).json({
            success: false,
            message: "User or seller authentication required",
        });
    }

    const { messages } = req.body ?? {};
    if (
        !Array.isArray(messages) ||
        messages.length === 0 ||
        messages.length > MAX_MESSAGES ||
        messages.some(
            (message) =>
                !message ||
                !["user", "assistant"].includes(message.role) ||
                typeof message.content !== "string" ||
                !message.content.trim() ||
                message.content.length > MAX_MESSAGE_LENGTH,
        ) ||
        messages[messages.length - 1]?.role !== "user"
    ) {
        return res.status(400).json({
            success: false,
            message: "Send up to 12 user/assistant messages, ending with a question.",
        });
    }

    if (!isWithinChatRateLimit(req.user)) {
        return res.status(429).json({
            success: false,
            message: "You've sent several AI requests. Please wait a minute and try again.",
        });
    }

    if (!config.GROQ_API_KEY) {
        return res.status(503).json({
            success: false,
            message: "AI chat is not configured. Add GROQ_API_KEY to the backend environment.",
        });
    }

    try {
        const insights =
            req.user.role === "seller"
                ? await getSellerInsights(req.user.id)
                : await getUserRecommendations(req.user.id);

        if (!insights) {
            return res.status(404).json({
                success: false,
                message: `${req.user.role === "seller" ? "Seller" : "User"} account not found`,
            });
        }

        let groqResponse;
        try {
            groqResponse = await fetch(GROQ_CHAT_URL, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${config.GROQ_API_KEY}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    model: config.GROQ_MODEL,
                    temperature: 0.3,
                    max_completion_tokens: 700,
                    messages: [
                        { role: "system", content: buildSystemPrompt(req.user.role, insights) },
                        ...messages.map(({ role, content }) => ({
                            role,
                            content: content.trim(),
                        })),
                    ],
                }),
            });
        } catch (error) {
            console.error("Unable to reach Groq chat API:", error);
            return res.status(502).json({
                success: false,
                message: "The AI provider is unreachable right now. Please try again.",
            });
        }

        if (!groqResponse.ok) {
            const errorText = await groqResponse.text();
            console.error(
                `Groq chat request failed (${groqResponse.status}): ${errorText.slice(0, 500)}`,
            );
            return res.status(502).json({
                success: false,
                message: "The AI provider could not complete this request. Please try again.",
            });
        }

        let result;
        try {
            result = await groqResponse.json();
        } catch (error) {
            console.error("Unable to parse Groq chat response:", error);
            return res.status(502).json({
                success: false,
                message: "The AI provider returned an invalid response. Please try again.",
            });
        }
        const answer = result.choices?.[0]?.message?.content;
        if (typeof answer !== "string" || !answer.trim()) {
            console.error("Groq chat response did not contain an assistant message");
            return res.status(502).json({
                success: false,
                message: "The AI provider returned an empty response. Please try again.",
            });
        }

        return res.status(200).json({
            success: true,
            answer: answer.trim(),
            insights,
        });
    } catch (error) {
        console.error("Unable to process AI assistant request:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to prepare data for the AI assistant.",
        });
    }
}
