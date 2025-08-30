// routes/webhook.routes.js
import express from "express";
import Stripe from "stripe";
import { Order } from "../models/order.model.js";

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

router.post(
  "/webhook",
  express.raw({ type: "application/json" }), // Important: raw body for Stripe
  async (req, res) => {
    const sig = req.headers["stripe-signature"];
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error("⚠️ Webhook signature verification failed:", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;

        // Update order status when payment is successful
        await Order.findOneAndUpdate(
          { _id: session.metadata.orderId },
          { paymentStatus: "paid", status: "confirmed" }
        );

        break;
      }
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object;

        await Order.findOneAndUpdate(
          { paymentIntentId: paymentIntent.id },
          { paymentStatus: "paid", status: "confirmed" }
        );
        break;
      }
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  }
);

export default router;
