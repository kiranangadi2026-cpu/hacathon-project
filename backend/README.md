# Backend reference

This folder contains the Express API, MongoDB models, authentication, food listings, orders and payments, customer/seller conversations, notifications, realtime events, and the Groq-backed AI assistant.

## Contents

- [Requirements and setup](#requirements-and-setup)
- [How requests and responses work](#how-requests-and-responses-work)
- [Authentication and tokens](#authentication-and-tokens)
- [API reference](#api-reference)
- [Order and payment lifecycle](#order-and-payment-lifecycle)
- [Conversations and realtime events](#conversations-and-realtime-events)
- [AI assistant](#ai-assistant)
- [Data models and units](#data-models-and-units)
- [Backend source map](#backend-source-map)
- [Operational notes and limitations](#operational-notes-and-limitations)

## Requirements and setup

The backend is an ES-module Node.js application using Express, Mongoose, and MongoDB. Configure external services in `backend/.env`; `.env.example` lists the variable names.

1. Install a supported Node.js version and make MongoDB available.
2. From the repository root, install the backend dependencies:

   ```powershell
   Set-Location .\backend
   npm install
   Copy-Item .env.example .env
   ```

3. Edit `.env` and supply the actual values:

   ```dotenv
   PORT=3000
   FRONTEND_ORIGIN=http://localhost:5173
   MONGO_URI=mongodb://127.0.0.1:27017/food-app
   ACCESS_TOKEN_SECRET=replace_with_a_long_random_secret
   REFRESH_TOKEN_SECRET=replace_with_a_different_long_random_secret

   IMAGEKIT_PUBLIC_KEY=...
   IMAGEKIT_PRIVATE_KEY=...
   IMAGEKIT_URL_ENDPOINT=...

   RAZORPAY_KEY_ID=...
   RAZORPAY_KEY_SECRET=...

   GROQ_API_KEY=...
   GROQ_MODEL=openai/gpt-oss-120b
   ```

   ImageKit is needed to upload food videos, Razorpay is needed for checkout and refunds, and Groq is needed for AI chat. Keep private keys and secrets in the backend environment; do not put them in frontend code or commit `.env`.

4. Start the server from `backend`:

   ```powershell
   node .\src\server.js
   ```

   The server connects to MongoDB, starts the delivery-status scheduler, initializes Socket.IO, and listens on `PORT`. The package does not currently define a start/dev script; its `npm test` command is a placeholder that exits with an error.

The API and Socket.IO CORS origins use `FRONTEND_ORIGIN` (default `http://localhost:5173`) and allow credentials.

## How requests and responses work

The API base URL is `http://localhost:3000` when `PORT=3000`. JSON endpoints expect `Content-Type: application/json`. Food video upload is the exception: it uses `multipart/form-data`.

Protected endpoints require an access token in the HTTP header:

```http
Authorization: Bearer <access-token>
```

For browser clients, send cookies as well as the bearer header on refresh calls (for example, `fetch(..., { credentials: "include" })`). CORS credentials are enabled by the API.

Most endpoints respond with JSON. A typical successful response is:

```json
{
  "success": true,
  "food": {
    "_id": "665000000000000000000001",
    "name": "Masala Dosa",
    "price": "120"
  }
}
```

Most errors use `{ "success": false, "message": "..." }`. Registration/login validation errors instead use:

```json
{
  "success": false,
  "errors": [
    { "field": "email", "message": "Invalid email" }
  ]
}
```

Some authentication success/error responses only include `message` and do not include a `success` boolean. Clients should use the HTTP status code and endpoint-specific response shape.

## Authentication and tokens

User and seller accounts use separate endpoints, roles, refresh-token cookies, and MongoDB collections. Passwords are hashed with bcrypt before storage. Access-token JWT claims are `{ "id": "<account id>", "role": "user" | "seller" }`.

### Token lifecycle as currently implemented

- Access tokens are signed using `ACCESS_TOKEN_SECRET` and expire after **7 days**.
- Refresh tokens are signed using `REFRESH_TOKEN_SECRET` and expire after **15 minutes**.
- Registration and login return an access token in the JSON body and set an HttpOnly refresh-token cookie: `userRefreshToken` or `sellerRefreshToken`.
- The refresh token is also stored on the matching account document. Refresh verifies the JWT, role, account, and exact stored token; it then rotates the refresh token and returns a new access token.
- Logout removes the stored refresh token when the cookie matches and clears the refresh cookie.
- Protected API requests use the access token, not the refresh cookie.

**Important:** the current access-token lifetime is longer than the refresh-token lifetime. Also, the cookie options explicitly set `httpOnly` and `path: "/"`, but do not explicitly set `Secure`, `SameSite`, or `maxAge`. Review token lifetimes, cookie settings, and HTTPS behavior before production use. Logging out invalidates refresh, but already-issued access tokens remain usable until they expire because API authentication verifies the JWT without checking a revocation list.

### Registration and login

User registration:

```http
POST /api/auth/user-register
Content-Type: application/json
```

```json
{
  "name": "Asha Rao",
  "email": "asha@example.com",
  "password": "example-password",
  "mobilenumber": "9876543210",
  "address": "12 Market Road, Bengaluru",
  "location": { "lat": 12.9716, "lng": 77.5946 }
}
```

Seller registration uses `POST /api/auth/seller-register` and adds a required `restaurantname`:

```json
{
  "name": "Ravi Kumar",
  "email": "ravi@example.com",
  "password": "example-password",
  "mobilenumber": "9876543211",
  "restaurantname": "Ravi's Kitchen",
  "address": "8 Lake View Road, Bengaluru",
  "location": { "lat": 12.975, "lng": 77.6 }
}
```

On success, registration returns HTTP 201, the non-secret profile fields, and an access token; the refresh token is in the response cookie, not JSON. Login uses `POST /api/auth/user-login` or `POST /api/auth/seller-login`, with `{ "email": "...", "password": "..." }`. Incorrect credentials return HTTP 401.

Representative user registration response:

```json
{
  "message": "User registered successfully",
  "user": {
    "name": "Asha Rao",
    "email": "asha@example.com",
    "mobilenumber": "9876543210",
    "address": "12 Market Road, Bengaluru",
    "location": { "lat": 12.9716, "lng": 77.5946 }
  },
  "accessToken": "<jwt>"
}
```

The response also sets `userRefreshToken` as an HttpOnly cookie. Seller registration uses the same response pattern with a `seller` object and `sellerRefreshToken`. Login returns a smaller profile object (name/email) plus `accessToken`. Refresh returns `{ "message": "Token refreshed successfully", "accessToken": "<jwt>" }` and sets the rotated refresh cookie.

## API reference

`User` and `Seller` below mean a valid bearer access token with that role. “Either role” endpoints accept either authenticated account, subject to ownership checks.

### Authentication and profiles

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/user-register` | Public | Create a user and issue tokens |
| `POST` | `/api/auth/user-login` | Public | Sign in as a user |
| `POST` | `/api/auth/user-refresh` | User refresh cookie | Rotate user refresh/access tokens |
| `POST` | `/api/auth/user-logout` | User refresh cookie | Revoke refresh token and clear cookie |
| `GET` | `/api/auth/user-get` | User | Get profile, liked/saved foods, and confirmed order count |
| `PATCH` | `/api/auth/user-profile` | User | Update `name`, `mobilenumber`, `address`, and/or `location` |
| `POST` | `/api/auth/seller-register` | Public | Create a seller and issue tokens |
| `POST` | `/api/auth/seller-login` | Public | Sign in as a seller |
| `POST` | `/api/auth/seller-refresh` | Seller refresh cookie | Rotate seller refresh/access tokens |
| `POST` | `/api/auth/seller-logout` | Seller refresh cookie | Revoke refresh token and clear cookie |
| `GET` | `/api/auth/seller-get` | Seller | Get the authenticated seller profile |
| `PATCH` | `/api/auth/seller-profile` | Seller | Update seller profile and restaurant location |
| `GET` | `/api/auth/seller-public/:sellerId` | Public | Get public restaurant contact/location details |

Profile updates accept only the listed fields; send at least one field. `location` must be `{ "lat": number, "lng": number }` with valid latitude/longitude ranges. Email and password are not editable through these profile endpoints.

Example user profile response:

```json
{
  "success": true,
  "user": {
    "_id": "665000000000000000000010",
    "name": "Asha Rao",
    "email": "asha@example.com",
    "mobilenumber": "9876543210",
    "address": "12 Market Road, Bengaluru",
    "location": { "lat": 12.9716, "lng": 77.5946 },
    "likedFoods": [],
    "savedFoods": [],
    "totalOrders": 2
  }
}
```

### Food listings and engagement

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/food/create-food` | Seller | Upload a video and create a menu item |
| `GET` | `/api/food/get-allFood` | Public | List all foods, newest first |
| `GET` | `/api/food/by-id/:foodId` | Public | Get one food |
| `GET` | `/api/food/by-seller/:sellerId` | Public | List a restaurant's foods |
| `GET` | `/api/food/my-food` | Seller | List own menu with likes/saves/comments counts |
| `GET` | `/api/food/my-food/:foodId` | Seller | Get one owned food |
| `PUT` | `/api/food/my-food/:foodId` | Seller | Edit owned food name, description, and price |
| `DELETE` | `/api/food/delete-food/:foodId` | Seller | Delete owned food and its comments |
| `PUT` | `/api/food/:foodId/like` | User | Set like state |
| `PUT` | `/api/food/:foodId/save` | User | Set saved state |
| `GET` | `/api/food/:foodId/comments` | Public | List comments |
| `POST` | `/api/food/:foodId/comments` | Either role | Add a comment |

Food creation uses multipart fields `name`, `description` (optional), `price`, and `video` (one file). For example, with `curl`:

```bash
curl -X POST http://localhost:3000/api/food/create-food \
  -H "Authorization: Bearer <seller-access-token>" \
  -F "name=Masala Dosa" \
  -F "description=Crispy dosa with potato masala" \
  -F "price=120" \
  -F "video=@masala-dosa.mp4"
```

The server uploads the file to ImageKit and stores the returned URL. The route uses Multer memory storage and currently does not configure an explicit `fileSize` limit; do not assume the helper's 25 MB error message is an enforced upload cap.

Food prices are accepted and stored as **rupee values represented as strings**, for example `"120"`. Updating a food item expects JSON:

```json
{ "name": "Masala Dosa", "description": "Crispy and filling", "price": 125 }
```

Like and save endpoints take `{ "active": true }` or `{ "active": false }`; this sets the state rather than toggling it. Comments take `{ "text": "Looks delicious!" }` and must contain 1–1000 characters.

Example creation response:

```json
{
  "success": true,
  "message": "Food created successfully",
  "food": {
    "_id": "665000000000000000000020",
    "name": "Masala Dosa",
    "video": "https://ik.imagekit.io/example/masala-dosa.mp4",
    "description": "Crispy dosa with potato masala",
    "price": "120",
    "owner": "665000000000000000000002"
  }
}
```

### Orders

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/orders` | User | Create a Razorpay checkout order for a food |
| `POST` | `/api/orders/from-conversation` | User | Create checkout for the current conversation quote |
| `POST` | `/api/orders/:orderId/verify-payment` | User who owns order | Verify/capture Razorpay payment |
| `GET` | `/api/orders` | User | List own paid/active/cancelled orders |
| `GET` | `/api/orders/seller` | Seller | List orders for the seller |
| `POST` | `/api/orders/seller/:orderId/accept` | Seller who owns order | Accept a placed order |
| `POST` | `/api/orders/:orderId/cancel` | User who owns order | Cancel and initiate refund |

Create a regular order with `{ "foodId": "<food-id>" }`. The user must have a delivery address and location in their profile. A successful response contains the local `orderId`, Razorpay `razorpayOrderId`, `amount` in paise, `currency`, public `keyId`, and checkout `prefill` values:

```json
{
  "success": true,
  "orderId": "665000000000000000000030",
  "razorpayOrderId": "order_example",
  "amount": 12000,
  "currency": "INR",
  "keyId": "rzp_test_example",
  "prefill": {
    "name": "Asha Rao",
    "email": "asha@example.com",
    "contact": "9876543210"
  }
}
```

After Razorpay checkout succeeds, send its callback fields to `POST /api/orders/:orderId/verify-payment`:

```json
{
  "razorpay_order_id": "order_example",
  "razorpay_payment_id": "pay_example",
  "razorpay_signature": "razorpay_signature_from_checkout"
}
```

The backend checks the signature, fetches the payment from Razorpay, verifies amount/currency/order, captures an authorized payment if needed, and only then marks the order `placed`.

Example paid-order response (money values in paise):

```json
{
  "success": true,
  "order": {
    "_id": "665000000000000000000030",
    "food": "665000000000000000000020",
    "foodName": "Masala Dosa",
    "deliveryAddress": "12 Market Road, Bengaluru",
    "deliveryLocation": { "lat": 12.9716, "lng": 77.5946 },
    "amount": 12000,
    "baseAmount": 12000,
    "additionalAmount": 0,
    "currency": "INR",
    "status": "placed",
    "placedAt": "2025-01-15T10:00:00.000Z"
  }
}
```

The example omits some optional order fields. `GET /api/orders/seller` also adds `userName`; the public order object does not expose Razorpay IDs.

### Conversations and quotes

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/conversations` | User | Start or resume a conversation for `{ "foodId": "..." }` |
| `GET` | `/api/conversations/mine` | Either role | List the account's latest conversations (up to 100) |
| `GET` | `/api/conversations/:conversationId` | Conversation member | Get conversation, messages, and current order |
| `POST` | `/api/conversations/:conversationId/messages` | Conversation member | Send `{ "text": "..." }` |
| `POST` | `/api/conversations/:conversationId/quote` | Seller in conversation | Create/update a quote |

Quote request:

```json
{
  "additionalAmount": 20.5,
  "note": "Includes the requested customization."
}
```

`additionalAmount` is supplied in rupees and converted to integer paise for storage. The note is optional and limited to 1000 characters. A conversation starts with its food's base price and moves through `open`, `quoted`, `checkout_pending`, `ordered`, and potentially `closed`. Users can check out only from a current quote; the payment total is base amount plus quoted additional amount.

The quote endpoint returns the updated conversation and a `type: "quote"` message. For example, a `₹20.50` additional amount is returned as `2050` paise, and the message's `totalAmount` is the base plus additional amount in paise:

```json
{
  "success": true,
  "conversation": {
    "_id": "665000000000000000000050",
    "baseAmount": 12000,
    "quote": {
      "additionalAmount": 2050,
      "note": "Includes the requested customization."
    },
    "status": "quoted"
  },
  "message": {
    "type": "quote",
    "text": "Includes the requested customization.",
    "additionalAmount": 2050,
    "totalAmount": 14050
  }
}
```

### Notifications

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/notifications` | Either role | Get up to 50 newest notifications and unread count |
| `PATCH` | `/api/notifications/:notificationId/read` | Notification recipient | Mark one notification read |
| `PATCH` | `/api/notifications/read-all` | Either role | Mark all account notifications read |

Notifications are scoped by both account ID and role. A notification includes its `type`, title/body, target type/ID, optional conversation ID, creation time, and `readAt` when read.

Example response:

```json
{
  "success": true,
  "unreadCount": 1,
  "notifications": [
    {
      "_id": "665000000000000000000040",
      "eventKey": "order:665000000000000000000030:placed:seller",
      "recipientRole": "seller",
      "type": "order",
      "title": "New confirmed order",
      "body": "Masala Dosa • ₹120.00",
      "targetType": "order",
      "targetId": "665000000000000000000030",
      "createdAt": "2025-01-15T10:00:00.000Z"
    }
  ]
}
```

### AI chat

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/ai/chat` | User or Seller | Ask a database-grounded AI question |

Send up to 12 prior/current messages, each with a `user` or `assistant` role and non-empty `content` (maximum 1800 characters per message). The array must end with a user message:

```json
{
  "messages": [
    { "role": "user", "content": "Which of my dishes sold best this week?" }
  ]
}
```

On success the response is `{ "success": true, "answer": "...", "insights": { ... } }`. `insights` is computed for the authenticated role and is described in [AI assistant](#ai-assistant). Requests are limited to 12 per account per minute in the running Node process. Missing Groq configuration returns HTTP 503; provider failures return HTTP 502.

Representative response:

```json
{
  "success": true,
  "answer": "Masala Dosa is your best-selling dish this week, with 3 confirmed orders.",
  "insights": {
    "restaurantName": "Ravi's Kitchen",
    "currency": "INR",
    "totalOrders": 18,
    "grossSalesINR": 4260,
    "last7Days": { "orders": 5, "grossSalesINR": 1180 },
    "menu": [
      {
        "foodId": "665000000000000000000020",
        "name": "Masala Dosa",
        "ordersAllTime": 10,
        "ordersLast7Days": 3,
        "grossSalesINR": 1200
      }
    ]
  }
}
```

## Order and payment lifecycle

1. A user starts checkout for a menu item or a quoted conversation. The backend creates a local order in `payment_pending` and a matching Razorpay order.
2. The client completes Razorpay checkout and posts its callback fields to the verify endpoint.
3. The backend independently validates the signature and fetches/captures the Razorpay payment. A successful payment changes the order to `placed`; pending or failed payments do not count as sales.
4. The seller accepts a `placed` order. Its status becomes `accepted`, and a five-minute `deliveryDueAt` timer starts.
5. A scheduler checks every five seconds and marks due `placed`/`accepted` orders `delivered`. Fetching order lists also runs the due-order check.
6. A user may cancel a `placed` order before seller acceptance, or an `accepted` order before its five-minute delivery deadline. The backend marks it `cancelling`, calls Razorpay's refund API, then either changes it to `cancelled` or restores the previous status if the refund fails.

Order statuses are `payment_pending`, `placed`, `accepted`, `cancelling`, `cancelled`, and `delivered`. `placed`, `accepted`, and `delivered` represent confirmed paid orders; cancelled/cancelling/pending orders are excluded from AI sales analytics. Refund processing is initiated through Razorpay; the API does not wait for a separate refund-settlement confirmation.

## Conversations and realtime events

Conversation messages, quotes, and order state are persisted in MongoDB. The Socket.IO server shares the HTTP server's port and uses the same configured frontend origin.

Connect with the access token in the Socket.IO auth payload:

```js
const socket = io(API_ORIGIN, {
  auth: { token: accessToken },
  withCredentials: true
});
```

The server joins the authenticated socket to its private `user:<id>` or `seller:<id>` room. To receive a conversation's events, ask to join it; the server verifies that the account is a member:

```js
socket.emit("conversation:join", conversationId, (result) => {
  if (!result.success) console.error(result.message);
});
```

Events emitted by the backend include:

| Event | Payload / use |
|---|---|
| `chat:message` | A new text, quote, or order message for a joined conversation |
| `conversation:updated` | `{ "conversation": { ...preview } }` for both members |
| `order:updated` | `{ "order": { ...public order } }` for the user, seller, and conversation |
| `notification:new` | Newly persisted notification for its recipient |
| `notification:read` | `{ "notificationId": "..." }` |
| `notification:read-all` | `{ "readAt": "..." }` |

The server emits notification and order events after relevant operations; clients should still fetch the REST resource after reconnecting because Socket.IO events are not a durable delivery queue. Notification persistence is idempotent by `eventKey`; duplicate events do not create duplicate notification documents.

## AI assistant

The assistant uses Groq's OpenAI-compatible chat-completions API. `GROQ_API_KEY` is required and must remain server-side. `GROQ_MODEL` is optional and defaults to `openai/gpt-oss-120b`. The backend sends a system prompt, the role-specific MongoDB context, and the supplied conversation messages to Groq. The response is limited to 700 completion tokens and uses temperature `0.3`.

### Seller context

Seller questions use that seller's confirmed orders and menu data. The context includes gross sales, order counts, average order value, last-seven-days and previous-seven-days comparisons, menu performance, and available likes/saves/comments. It includes up to 30 current menu items and up to 10 previously sold items that have since been deleted.

Analytics are calculated from orders with status `placed`, `accepted`, or `delivered`. Values are gross order totals, **not profit, payout, or take-home income**. Each order document represents one food item; there is no quantity field, so order count is only a proxy for items sold.

Example seller `insights` shape:

```json
{
  "restaurantName": "Ravi's Kitchen",
  "currency": "INR",
  "totalOrders": 18,
  "grossSalesINR": 4260,
  "averageOrderValueINR": 236.67,
  "last7Days": { "orders": 5, "grossSalesINR": 1180 },
  "previous7Days": { "orders": 3, "grossSalesINR": 720 },
  "weekOverWeek": {
    "ordersChangePercent": 66.7,
    "grossSalesChangePercent": 63.9
  },
  "menuItemCount": 4,
  "menu": [
    {
      "foodId": "665000000000000000000020",
      "name": "Masala Dosa",
      "priceINR": 120,
      "ordersAllTime": 10,
      "grossSalesINR": 1200,
      "ordersLast7Days": 3,
      "grossSalesLast7DaysINR": 360,
      "likes": 7,
      "saves": 2,
      "comments": 1
    }
  ],
  "previouslySoldDeletedItems": []
}
```

This is a representative shape, not live data. The assistant is instructed not to invent metrics; improvement recommendations are suggestions, not sales guarantees.

### User context

User questions use the account's saved location to rank restaurants by straight-line Haversine distance, and aggregate confirmed food orders to identify best sellers. The context contains up to 20 nearest restaurants and up to 10 foods; food ranking prioritizes confirmed orders in the last seven days, then all-time orders and gross sales. Distances are approximate straight-line distances, not driving routes or travel times. Without a saved user location, no nearby sellers can be ranked.

### Privacy and limits

Each request sends the user's messages and role-specific context to Groq. Seller context contains aggregate business metrics and menu engagement; user context includes restaurant names, addresses, approximate distances, and food rankings. User coordinates and customer identity details are not included in the AI context. Disclose this processing in the product privacy notice before production deployment.

The 12-requests-per-minute limiter is held in an in-memory map. It resets on server restart and is not shared across multiple backend instances. It is an application-level safeguard, not a distributed quota.

## Data models and units

| Model | Stored information |
|---|---|
| `User` | Name, email, bcrypt password hash, phone, address/location, liked/saved food references, refresh token |
| `Seller` | Name, email, bcrypt password hash, phone, restaurant name, address/location, refresh token |
| `Food` | Name, ImageKit video URL, description, seller owner, rupee price string |
| `Order` | User/seller/food references, food and delivery snapshots, amount breakdown, Razorpay references, lifecycle status/timestamps |
| `Conversation` | User/seller/food references and display snapshots, base price, quote, status, active order, latest-message preview |
| `ChatMessage` | Conversation, sender ID/role/name, message type/text, optional quote amounts |
| `Comment` | Food, author ID/role/name, text |
| `Notification` | Recipient ID/role, event key, type, content, target, read timestamp |

Account, food, order, conversation, message, comment, and notification documents use MongoDB ObjectIds. Most timestamped schemas include `createdAt`/`updatedAt`.

**Money units matter:**

- Food `price` and quote request `additionalAmount` are expressed in rupees. Food prices are stored as strings.
- Order `amount`, `baseAmount`, and `additionalAmount`, plus conversation `baseAmount` and saved quote amounts, are integer paise. `₹120.00` is `12000` paise.
- API order amounts and AI monetary analytics use rupees only where their field names explicitly say `INR`; raw order responses use paise.

Orders snapshot the food name/video and delivery address/location at order creation. There is no quantity, stock, tax, platform fee, profit, payout, restaurant-hours, ratings, or reel-view/watch-time tracking in the current models.

## Backend source map

```text
backend/
  .env.example
  package.json
  README.md
  src/
    app/app.js                 Express middleware and API mount points
    server.js                  Database connection, scheduler, Socket.IO, HTTP listener
    config/
      config.js                Environment variable access and defaults
      db.js                    Mongoose connection
    controllers/               Request handling and business workflows
    errors/food.errors.js      Food-upload error response helper
    middlewares/auth.middleware.js
                               Bearer-token verification and role guards
    models/                    Mongoose schemas and indexes
    routes/                    HTTP method/path to middleware/controller wiring
    services/
      notification.service.js  Persistent, idempotent notifications and event emission
      orderDelivery.service.js Automatic delivery-status scheduler
      realtime.service.js      Socket.IO setup, authentication, rooms, emit helpers
      storage.services.js      ImageKit video uploads
    utils/auth.utils.js        Access/refresh JWT creation and verification
    validators/
      auth.validator.js        Registration and login request validation
      food.validator.js        Food upload fields and validation
```

API route prefixes are mounted in `src/app/app.js`: `/api/auth`, `/api/food`, `/api/orders`, `/api/conversations`, `/api/notifications`, and `/api/ai`. Express JSON parsing and cookie parsing are enabled there. Authentication middleware assigns the verified JWT claims to `req.user`; role-specific middleware rejects the other role.

## Operational notes and limitations

- Configure production secrets, HTTPS, CORS origins, and cookie attributes deliberately; the defaults are intended for local development.
- ImageKit uploads use in-memory file buffers. Configure a request/file-size limit and operational monitoring before accepting untrusted large uploads.
- Public food and seller listing endpoints currently return unpaginated results. Conversations and notifications are capped at 100 and 50 records respectively.
- The delivery scheduler is an in-process interval, not a durable job queue. It runs every five seconds and can be missed while the server is down; multiple backend instances can also run their own scheduler.
- `npm test` currently reports that no test is specified. Run and maintain tests separately before relying on this API in production.
