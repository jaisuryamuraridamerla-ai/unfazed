const Razorpay = require('razorpay');

// When keys are missing we run in "mock" mode so the app can be demoed
// without a Razorpay account. The payment service handles both modes.
let instance = null;

function getRazorpay() {
  if (instance) return instance;
  const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = process.env;
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) return null;
  instance = new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET });
  return instance;
}

const isMockMode = () => !process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET;

module.exports = { getRazorpay, isMockMode };
