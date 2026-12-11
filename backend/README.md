# Real-time food inquiries and orders

The customer starts a food-specific conversation from the food order summary. Messages are stored in MongoDB and delivered to connected participants with Socket.IO. The restaurant can reply and issue a quote containing an additional amount in rupees; the server combines it with the original food price and creates the Razorpay order after the customer confirms.

After payment, the order appears in the restaurant inbox with status `placed`. The restaurant accepts it to start the five-minute delivery timer (`accepted`). Customers can cancel while it is awaiting acceptance or before the accepted-order timer expires; successful cancellations trigger the existing Razorpay refund flow and update both order views.

Set `FRONTEND_ORIGIN` to the frontend origin allowed to connect to the API and Socket.IO server. For local development, use `http://localhost:5173`.

User and restaurant registration require a map-selected location. The frontend uses Leaflet with OpenStreetMap tiles and Nominatim reverse geocoding, so no API key is required. Keep visible OpenStreetMap attribution and use the public services only for light development/demo traffic; they have usage limits and no uptime guarantee. For production traffic, use a hosted tile/geocoding provider or host the services yourself. The selected display address and coordinates are saved to the account; each new order stores a snapshot of the user's delivery address and coordinates for the restaurant.

Authenticated API routes:

- `POST /api/conversations` with `{ "foodId": "..." }` starts or resumes a food conversation.
- `GET /api/conversations/mine` lists the authenticated user's or restaurant's conversations.
- `GET /api/conversations/:conversationId` loads conversation messages and its current order.
- `POST /api/conversations/:conversationId/messages` sends `{ "text": "..." }`.
- `POST /api/conversations/:conversationId/quote` (restaurant) sends `{ "additionalAmount": 20, "note": "..." }`.
- `POST /api/orders/from-conversation` (customer) starts checkout for `{ "conversationId": "..." }`.
- `GET /api/orders/seller` and `POST /api/orders/seller/:orderId/accept` (restaurant) manage confirmed orders.
- `GET /api/notifications` lists the authenticated account's latest notifications and unread count.
- `PATCH /api/notifications/:notificationId/read` and `PATCH /api/notifications/read-all` update read status.

Socket.IO authenticates with `{ auth: { token: "<access token>" } }`. Clients join an authorized thread with `conversation:join`; the server emits `chat:message`, `conversation:updated`, and `order:updated` events.

New messages, restaurant quotes, order acceptance/cancellation, and delivery create persistent notifications and emit `notification:new` for online recipients. The frontend shows a clickable five-second toast and keeps unread notifications in the bell menu for later.