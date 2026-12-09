BEBETTE’S

MASTER PRODUCT, BUSINESS & TECHNICAL DEVELOPMENT SPECIFICATION

Document purpose: Master build specification for an integrated food commerce, retail, ordering and experiential dining platform.

Intended development tool: Claude / Claude Code
Project name: Bebette’s Digital Commerce Platform
Platform approach: Mobile-first, responsive web application with an administrative backend.

---

PART 1: BUSINESS OVERVIEW

1.1 About the Business

Bebette’s is a food and culinary business offering a diverse range of prepared meals, baked goods, desserts, drinks, packaged food products, bulk meals and curated culinary experiences.

The objective is to develop a unified digital platform that allows customers to browse products, place orders, make payments, track orders, book experiences and interact with the business.

The platform must also provide an administrative backend through which Bebette’s can manage products, prices, images, stock, availability, orders, payments, promotions, reservations and customer engagement.

1.2 Project Objectives

The platform must:

1. Provide an attractive online menu and shopping experience.
2. Support multiple product categories and product variants.
3. Allow customers to customise selected meals.
4. Automate order processing and availability checks.
5. Integrate WhatsApp for enquiries, notifications and customer communication.
6. Support payment verification and order reference generation.
7. Provide order tracking.
8. Support delivery and collection.
9. Manage inventory and product availability.
10. Support loyalty, feedback and repeat purchases.
11. Provide a separate reservation and ticketing system for Taste Atlas powered by Bebette’s.

---

PART 2: PRODUCT CATEGORIES AND REQUIREMENTS

The platform must support the following ten categories.

2.1 Breakfast

A collection of set breakfast menus with product images.

Requirements:

- Each product can have multiple scrollable images.
- Products can have multiple variants/SKUs.
- Each SKU has its own price and image gallery.
- Where multiple SKUs exist, do not display a single price on the category card.
- Customers must select a variant before seeing its corresponding price.
- Include a Custom Breakfast button.

Custom Breakfast functionality:

- Opens a list of available breakfast components.
- Customers can select additional items.
- Each component has its own price where applicable.
- The system calculates the total dynamically.
- The completed selection is added to the cart as a customised order.

2.2 Salads & Sandwiches

Similar structure to Breakfast.

Requirements:

- Standard set menu items.
- Multiple images per product.
- Multiple SKUs and variants.
- Individual SKU pricing and images.
- Custom Salad builder.
- Custom Sandwich builder.

Custom builders must allow customers to select available ingredients and add-ons, with dynamic price calculation.

2.3 Bulk Meals

Designed for larger quantities of food, including soups, sauces, stews, rice dishes and proteins.

Available size options:

- 3 litres
- 5 litres
- 5,000 grams
- 10,000 grams

Mandatory business rule:
All bulk meals require a minimum 72-hour pre-order period.

The system must:

- Display the minimum lead time.
- Validate requested fulfilment dates.
- Prevent orders that do not meet the 72-hour requirement.
- Allow administrators to manage prices for individual sizes.
- Support scheduled production and fulfilment.

2.4 Bakery & Desserts

A combined category covering baked goods, desserts and celebration cakes.

Product groups:

- Bread and pastries.
- Doughnuts and muffins.
- Cupcakes.
- Brownies and cookies.
- Cheesecakes and other desserts.
- Cakes and celebration products.

Requirements:

- Multiple product images.
- SKU and variant support.
- Individual variant pricing.
- Individual variant images.
- Cake size and flavour options where applicable.
- Freshness-based stock management.
- Ability to mark items as sold out or unavailable.

2.5 Snacks & Bites

Focuses on snacks, finger foods and small chops.

Requirements:

- Individual snack products.
- Product variants and quantity options.
- Party trays and assorted combinations where applicable.
- Multiple images per product.
- Individual SKU pricing.
- Availability management.

2.6 Today's Lunch Menu

A dynamic daily lunch category.

Requirements:

- Separate menus for Monday through Sunday.
- Automatically display the menu corresponding to the current day.
- Administrators must be able to create and edit menus for each weekday.
- Administrators must be able to disable individual unavailable items.
- Unavailable items must immediately become unavailable for ordering.
- The system should support daily menu scheduling.

2.7 Drinks

A standalone drinks category.

Product types:

- Single drinks.
- Flavour variants.
- Size-based products.
- Multipacks and bundles.

Each SKU must have:

- Individual price.
- Product image.
- Stock status.
- Variant or size description.

2.8 Promos & Specials

A dedicated category for flash deals, limited items and promotional offers.

Promotion types:

- Flash deals.
- Limited-stock products.
- Discounted products.
- Discounted bundles.
- Seasonal specials.

Requirements:

- Configurable start and end dates/times.
- Limited-stock quantities.
- Automatic activation and expiry.
- Automatic removal or disabling when stock reaches zero.
- Promotional pricing.
- Display of original and promotional prices where applicable.
- Backend control to activate, pause or deactivate promotions.

2.9 Our Store

A retail category for packaged food products and other merchandise.

Examples:

- Shito sauces.
- Marinade mixes.
- Spice blends.
- Bottled sauces.
- Condiments.
- Other branded food products.

Requirements:

- Single products and multiple variants.
- Size-based SKUs.
- Individual SKU images and pricing.
- Retail stock management.
- Bundle and multipack support.
- Inventory deduction after confirmed sales.

2.10 Taste Atlas powered by Bebette's

A premium experiential dining concept.

Taste Atlas is a curated pop-up culinary adventure that explores the world through food, storytelling, cultural flavours, techniques and social interaction.

Experience characteristics:

- Intimate gatherings.
- Networking and socialising.
- Regional and cultural culinary exploration.
- Three-to-five-course storytelling menus.
- Curated dining journeys.
- Scheduled pop-up experiences.

Seating requirements:

- Minimum event attendance: 8 guests.
- Maximum event attendance: 12 guests.

Booking types:

1. Individual ticket purchases. Customers can reserve individual seats, with attendees grouped into an event.
2. Group reservations. A customer can reserve multiple seats.
3. Private group experiences. Groups can request a specially curated experience.

The system must distinguish between individual seat purchases and private group bookings.

Event management requirements:

- Administrators can create events.
- Each event has a theme, date, time, venue, price and capacity.
- Each event displays its storytelling menu.
- Each course includes a dish description and cultural narrative.
- Customers can view available seats.
- The system must prevent bookings beyond 12 seats.
- Individual bookings contribute to the event's minimum attendance requirement.
- Group reservations can submit special menu and experience requests.
- Booking confirmation and ticket/reference generation.
- Event reminders and post-event engagement.

---

PART 3: GLOBAL PRODUCT AND SKU RULES

These rules apply across all relevant categories.

1. Every product must support one or more SKUs.
2. Each SKU must have an independent price.
3. Each SKU must support its own image gallery.
4. A product with multiple SKUs must not display a misleading single price upfront.
5. Customers must select a SKU before adding the product to the cart.
6. Single-SKU products can display their prices immediately.
7. Custom products must calculate prices dynamically.
8. Product availability must be controlled from the backend.
9. Unavailable items must not accept new orders.
10. Administrators must be able to reactivate products.

Important inventory rule: If an item is marked unavailable, the system must automatically block further orders for that item until an administrator marks it available again.

The backend must retain the distinction between stock availability, temporary unavailability and scheduled availability.

---

PART 4: CUSTOMER JOURNEY AND ORDER PROCESS

4.1 Customer Entry

Customers can enter through:

- Website.
- WhatsApp.

4.2 WhatsApp Automated Entry

When a customer sends a WhatsApp message, the system should generate an automated greeting.

Suggested welcome message:

Welcome to Bebette's!

Thank you for reaching out. We're delighted to have you here.

How may we assist you today?

1. Make an enquiry.
2. Place an order.
3. Track my order.
4. Explore our culinary experiences.
5. Speak to our team.

Enquiry pathway

When a customer selects Enquiry:

- Send an automated enquiry form.
- Capture customer name and contact details.
- Capture enquiry type.
- Capture enquiry description.
- Allow relevant attachments.
- Forward the enquiry to the backend.
- Notify the appropriate administrator.
- Provide acknowledgement to the customer.

Ordering pathway

When a customer selects Place an Order:

- Send the website link.
- Redirect the customer to the ordering platform.
- Allow browsing and shopping.

Tracking pathway

When a customer selects Track My Order:

- Request their order reference.
- Retrieve the current order status.
- Return the latest available tracking information.

Experience pathway

Direct customers to Taste Atlas powered by Bebette's event listings and reservation pages.

---

PART 5: UNIFIED ORDER PROCESS

The following is the master ordering workflow.

Stage 1: Browse

- Customer visits the website.
- Selects a category.
- Selects a product.
- Selects SKU, variant or customisation where applicable.

Stage 2: Cart

- Customer adds items to the cart.
- Sticky cart displays item count and subtotal.
- Customer reviews order.

Stage 3: Fulfilment Selection
Customer selects:

- Delivery.
- Pickup.

For delivery, the system should support:

- Yango.
- Bolt.
- Uber.

Pickup must provide collection instructions and relevant collection status.

Stage 4: Order Submission

- Customer submits order.
- Order is sent to the backend.
- Backend receives availability confirmation request.
- Customer receives an order-received notification.

Stage 5: Availability Confirmation

Backend checks product availability.

If all items are available:

- Mark availability as confirmed.
- Generate a unique reference code.
- Generate payment instructions.
- Send payment details to customer.
- Display a clear payment expiry time.

If an item is unavailable:

- Notify customer.
- Identify unavailable items.
- Allow customer to modify the order.
- Allow customer to replace or remove affected items.
- Recalculate the order total.
- Resubmit for availability confirmation.

Unavailable items must automatically be blocked from further orders until backend administrators restore availability.

Stage 6: Payment

- Customer receives reference number and payment details.
- Payment window: 30 minutes for applicable orders.
- Reference number must be quoted as the payment reference.
- System displays a clear expiry time.
- Send payment reminders where appropriate.
- Automatically cancel unpaid orders when the payment window expires.

Stage 7: Payment Verification

Customer makes payment and submits a screenshot of payment through the designated WhatsApp or website upload channel.

Backend:

- Receives payment notification.
- Receives payment screenshot.
- Links proof to order reference.
- Flags order for payment verification.
- Administrator cross-checks actual receipt.
- Administrator confirms or rejects payment.

A screenshot alone must never be treated as proof of successful receipt.

Stage 8: Order Processing

After payment verification:

- Update payment status.
- Confirm order.
- Notify customer.
- Send order to the relevant production or fulfilment queue.

Stage 9: Delivery or Pickup

For delivery:

- Assign or arrange delivery through Yango, Bolt or Uber.
- Record delivery partner and tracking details.
- Update order status.
- Provide customer with tracking information.

For pickup:

- Notify customer when order is ready.
- Provide collection instructions.
- Record successful collection.

Third-party delivery integration must be implemented only where supported APIs and commercial access are available. A manual dispatch fallback must always exist.

Stage 10: Completion and Retention

Once delivered or collected:

Send the standard message:

Thank you for choosing Bebette's!

We hope you enjoy your meal and had a wonderful experience with us.

We truly appreciate your business and look forward to serving you again.

We would also love to hear your feedback.

Then:

- Request feedback.
- Update loyalty points where applicable.
- Offer reorder functionality.
- Send relevant promotional messages with appropriate customer consent.

---

PART 6: ORDER TRACKING

Customers must have access to a Track My Order feature.

Tracking should support these statuses:

1. Order received.
2. Awaiting availability confirmation.
3. Availability confirmed.
4. Awaiting payment.
5. Payment verification pending.
6. Payment confirmed.
7. Order processing.
8. Preparing order.
9. Ready for pickup.
10. Dispatched.
11. Delivered.
12. Collected.
13. Cancelled.

Customers should be able to track orders using their reference number.

The tracking interface must display the latest status and relevant timestamps.

---

PART 7: LOYALTY AND CUSTOMER RETENTION

The platform should include a loyalty framework.

Requirements:

- Customer account or phone-based identification.
- Purchase history.
- Loyalty point accumulation.
- Reward thresholds.
- Reward redemption.
- Previous order history.
- One-click reorder where products remain available.
- Customer feedback.
- Promotional engagement.

The loyalty rules should be configurable from the backend.

---

PART 8: FAQ MODULE

Create an FAQ section accessible from the homepage and footer.

FAQ topics should include:

- General information.
- Ordering.
- Product variants.
- Custom meals.
- Bulk meal ordering.
- Bakery and desserts.
- Promotions.
- Drinks and store products.
- Daily lunch menus.
- Payments.
- Delivery and pickup.
- Order tracking.
- Taste Atlas reservations.
- Loyalty and rewards.

Administrators should be able to create, edit and remove FAQs without developer intervention.

---

PART 9: HOMEPAGE REQUIREMENTS

The homepage should be modern, visually attractive and mobile-first.

Recommended structure:

1. Header: Bebette's logo, navigation, search, WhatsApp and cart.
2. Hero banner: Featured Taste Atlas experience or current promotion.
3. Quick actions: Order Now, Track My Order, Explore Menu and WhatsApp.
4. Main category grid featuring all ten categories.
5. Today's Lunch section.
6. Promos & Specials section.
7. Featured Bakery & Desserts.
8. Taste Atlas promotional section.
9. Customer testimonials or feedback.
10. Loyalty and reorder section.
11. FAQ.
12. Footer with contact information and social links.

The homepage should dynamically display relevant products and promotions based on backend availability.

---

PART 10: ADMINISTRATIVE BACKEND

The platform must have a secure administrator dashboard.

Dashboard modules

1. Product Management

- Create, edit and delete products.
- Manage categories.
- Upload multiple images.
- Manage variants and SKUs.
- Set prices.

2. Inventory Management

- Update stock.
- Mark products unavailable.
- Reactivate products.
- Manage freshness and production availability.

3. Order Management

- View incoming orders.
- Confirm availability.
- Edit or flag orders.
- Monitor payment status.
- Update fulfilment status.
- Cancel orders.

4. Payment Management

- View reference numbers.
- Access payment screenshots.
- Verify payment receipt.
- Record payment confirmation or rejection.

5. Delivery Management

- Assign delivery partner.
- Enter tracking details.
- Manage pickup orders.
- Update delivery status.

6. Lunch Management

- Create weekday menus.
- Schedule menus.
- Disable unavailable items.

7. Promotions Management

- Create promotions.
- Set discounts.
- Set stock limits.
- Schedule start and expiry times.

8. Taste Atlas Management

- Create events.
- Manage themes and menus.
- Set dates and seating.
- Manage reservations.
- Monitor capacity and ticket sales.

9. Customer Management

- Customer profiles.
- Order history.
- Loyalty points.
- Feedback.

10. Enquiry Management

- View enquiries.
- Assign enquiries.
- Update enquiry status.
- Respond to customers.

11. FAQ Management

- Create and edit questions and answers.

12. Reporting

- Sales reports.
- Order reports.
- Product performance.
- Stock reports.
- Promotion performance.
- Customer retention.

---

PART 11: TECHNICAL ARCHITECTURE

Claude should assess the existing development environment before choosing or implementing a stack.

Suggested architecture:

Frontend

- Next.js / React.
- Responsive design.
- Mobile-first user experience.

Backend

- Secure API.
- Business logic layer.
- Role-based administration.

Database

- PostgreSQL or another suitable relational database.

Storage

- Cloud image storage for product galleries and payment evidence.

Integrations

- WhatsApp Business Platform.
- Payment gateway supporting Ghanaian payment methods.
- Yango, Bolt and Uber, subject to API availability.
- Email and SMS notifications where appropriate.

Security

- Secure administrator authentication.
- Role-based permissions.
- Protected payment evidence.
- Input validation.
- Database backups.
- Audit logs.
- Secure handling of customer information.

---

PART 12: CORE DATABASE ENTITIES

The database should be designed to support the following entities:

- Customers
- Customer addresses
- Categories
- Products
- Product variants / SKUs
- Product images
- Customisation options
- Customisation pricing
- Inventory
- Stock movements
- Orders
- Order items
- Order references
- Payments
- Payment evidence
- Delivery assignments
- Tracking events
- Lunch schedules
- Bulk orders
- Promotions
- Taste Atlas events
- Event courses
- Reservations
- Tickets
- Loyalty accounts
- Loyalty transactions
- Customer feedback
- Enquiries
- FAQs
- Notifications
- Administrator accounts
- Audit logs

All financial and order information must retain appropriate historical snapshots so that subsequent product price changes do not alter previous orders.

---

PART 13: MASTER PROCESS FLOW

CUSTOMER
   |
   +------------------+
   |                  |
 WHATSAPP           WEBSITE
   |                  |
 AUTO RESPONSE       HOMEPAGE
   |                  |
   +--------+---------+
            |
       SELECT INTENT
            |
    +-------+-------+
    |       |       |
 ENQUIRY  ORDER   TRACKING
    |       |       |
   FORM   MENU    REFERENCE
    |       |       |
 BACKEND  SELECT  ORDER STATUS
    |      ITEMS
    |       |
    |    VARIANTS /
    |    CUSTOMISE
    |       |
    |    STICKY CART
    |       |
    |   DELIVERY /
    |     PICKUP
    |       |
    |   SUBMIT ORDER
    |       |
    |  AVAILABILITY CHECK
    |       |
    |   +---+---+
    |   |       |
    | AVAILABLE UNAVAILABLE
    |   |       |
    |   |    NOTIFY CUSTOMER
    |   |       |
    |   |    MODIFY ORDER
    |   |       |
    |   |    RECHECK
    |   |
    | GENERATE REFERENCE
    |   |
    | PAYMENT DETAILS
    |   |
    | 30-MINUTE TIMER
    |   |
    | CUSTOMER PAYS
    |   |
    | PAYMENT SCREENSHOT
    |   |
    | BACKEND VERIFICATION
    |   |
    | +---+---+
    | |       |
    |VALID  INVALID
    | |       |
    | |    REQUEST REVIEW
    | |    / CORRECTION
    | |
    | ORDER CONFIRMED
    | |
    | PREPARATION
    | |
    | DELIVERY / PICKUP
    | |
    | TRACKING
    | |
    | 