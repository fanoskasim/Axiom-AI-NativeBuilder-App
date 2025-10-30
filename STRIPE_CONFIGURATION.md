# Axiom Studio - Stripe Payment Configuration

## Stripe Account Owner (Platform Account)

**This is the Axiom Studio founder's account where all customer payments are collected:**

- **Account Owner**: Nejat Hassen
- **Email**: nejatyassin780@gmail.com
- **Card on File**: 4537 8003 1290 5372
- **Country**: Canada
- **Postal Code**: K1E2C6

## Important Notes

⚠️ **This is NOT a test account** - This is the production Axiom Studio Stripe account.

All customer subscription payments, one-time payments, and invoices will be processed through this account and funds will be deposited to the bank account linked to this Stripe account.

## Setup Instructions

### Step 1: Create/Access Stripe Account

1. Go to https://stripe.com
2. Sign in or create account with: **nejatyassin780@gmail.com**
3. Complete business verification:
   - Business Name: **Axiom Studio**
   - Business Type: SaaS Platform
   - Country: Canada
   - Industry: Software Development Tools

### Step 2: Get API Keys

1. Navigate to: Dashboard → Developers → API keys
2. Copy your keys:
   - **Publishable Key** (starts with `pk_`): Used in frontend
   - **Secret Key** (starts with `sk_`): Used in backend (NEVER expose publicly)

**For Testing:**
- Use **Test Mode** keys initially (toggle in dashboard)
- Test keys start with `pk_test_` and `sk_test_`

**For Production:**
- Switch to **Live Mode** after testing
- Live keys start with `pk_live_` and `sk_live_`

### Step 3: Configure Webhooks

1. Navigate to: Dashboard → Developers → Webhooks
2. Click "Add endpoint"
3. Enter your endpoint URL: `https://your-domain.com/api/billing/webhook`
4. Select events to listen to:
   - ✅ `payment_intent.succeeded`
   - ✅ `payment_intent.payment_failed`
   - ✅ `customer.subscription.created`
   - ✅ `customer.subscription.updated`
   - ✅ `customer.subscription.deleted`
   - ✅ `invoice.paid`
   - ✅ `invoice.payment_failed`
5. Copy the **Signing Secret** (starts with `whsec_`)

### Step 4: Set Environment Variables

**Backend (.env):**
```bash
# Stripe Configuration
STRIPE_SECRET_KEY=sk_test_... # or sk_live_... for production
STRIPE_WEBHOOK_SECRET=whsec_...

# Optional: Publishable key for server-side rendering
STRIPE_PUBLISHABLE_KEY=pk_test_... # or pk_live_... for production
```

**Frontend (.env):**
```bash
# Stripe Publishable Key (safe to expose)
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_... # or pk_live_... for production
```

### Step 5: Enable Payment Methods

1. Navigate to: Dashboard → Settings → Payment methods
2. Enable:
   - ✅ Cards (Visa, Mastercard, Amex)
   - ✅ Bank transfers (optional)
   - ✅ Apple Pay (optional)
   - ✅ Google Pay (optional)

### Step 6: Configure Business Settings

1. **Business Information**
   - Dashboard → Settings → Business settings
   - Company Name: Axiom Studio
   - Support Email: support@axiomstudio.ai
   - Business Address: [Your business address]

2. **Branding**
   - Dashboard → Settings → Branding
   - Upload Axiom Studio logo
   - Set brand colors: #6366f1 (primary)

3. **Customer Emails**
   - Dashboard → Settings → Emails
   - Enable receipt emails
   - Enable invoice emails
   - Customize email templates

### Step 7: Bank Account Setup

⚠️ **Critical for receiving payouts:**

1. Navigate to: Dashboard → Settings → Bank accounts and scheduling
2. Add bank account (Canadian bank):
   - Account holder: Nejat Hassen
   - Institution number: [Your bank's number]
   - Transit number: [Your branch number]
   - Account number: [Your account number]
3. Verify account (Stripe will make 2 small deposits)
4. Set payout schedule:
   - Recommended: Daily automatic payouts
   - Alternative: Weekly or monthly

## Testing Before Go-Live

### Test Cards (Stripe Provided)

Always test with these cards before using real payment methods:

**Successful Payments:**
- `4242 4242 4242 4242` - Visa (no authentication)
- `5555 5555 5555 4444` - Mastercard
- `3782 822463 10005` - American Express

**Failed Payments:**
- `4000 0000 0000 0002` - Card declined
- `4000 0000 0000 9995` - Insufficient funds

**3D Secure (SCA):**
- `4000 0027 6000 3184` - Requires authentication

**Test Details for All Cards:**
- Expiry: Any future date (e.g., 12/25)
- CVC: Any 3 digits (e.g., 123)
- Postal: Any valid postal code

### Test Workflow

1. **Create Test Customer**
   ```bash
   curl -X POST http://localhost:3000/api/billing/customer \
     -H "Content-Type: application/json" \
     -H "X-User-Id: test-user-1" \
     -d '{
       "email": "test@example.com",
       "name": "Test User"
     }'
   ```

2. **Add Test Payment Method**
   - Use Stripe.js in frontend with test card
   - Backend will attach to customer

3. **Create Test Subscription**
   ```bash
   curl -X POST http://localhost:3000/api/billing/subscription \
     -H "Content-Type: application/json" \
     -H "X-User-Id: test-user-1" \
     -d '{
       "planType": "pro",
       "paymentMethodId": "pm_test_..."
     }'
   ```

4. **Verify in Stripe Dashboard**
   - Check Payments → All payments
   - Check Customers → Customer list
   - Check Subscriptions

## Production Checklist

Before going live with real customer payments:

- [ ] Verify business information is complete
- [ ] Bank account verified and payouts configured
- [ ] Webhook endpoint deployed and tested
- [ ] SSL/TLS certificate installed (HTTPS)
- [ ] Test all payment flows with test cards
- [ ] Test subscription creation/cancellation
- [ ] Test invoice generation
- [ ] Test webhook delivery
- [ ] Enable live mode API keys
- [ ] Update environment variables to use live keys
- [ ] Set up fraud prevention rules
- [ ] Configure tax settings (if applicable)
- [ ] Enable 3D Secure for extra security
- [ ] Set up email notifications
- [ ] Test failed payment scenarios
- [ ] Document refund policy

## Payment Flow

### How Customer Payments Work

1. **Customer Signs Up**
   - User creates account on Axiom Studio
   - Backend creates Stripe Customer: `customer.id`

2. **Customer Adds Payment Method**
   - Frontend: User enters card with Stripe Elements
   - Stripe.js creates Payment Method: `pm_...`
   - Backend: Attaches payment method to customer

3. **Customer Subscribes**
   - User selects plan (Starter, Pro, Enterprise)
   - Backend creates Stripe Subscription
   - Stripe automatically charges customer monthly
   - Funds go to Nejat's account

4. **Automatic Billing**
   - Stripe charges customer on billing date
   - Webhook notifies backend: `invoice.paid`
   - Backend updates user's subscription status
   - Invoice PDF generated and emailed

5. **Payout to Bank**
   - Stripe automatically transfers to bank account
   - Schedule: Daily/Weekly/Monthly
   - Funds available in 2-7 business days

## API Keys Reference

### Development (Test Mode)
```bash
# Backend
STRIPE_SECRET_KEY=sk_test_51...
STRIPE_WEBHOOK_SECRET=whsec_test_...

# Frontend
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_51...
```

### Production (Live Mode)
```bash
# Backend
STRIPE_SECRET_KEY=sk_live_51...
STRIPE_WEBHOOK_SECRET=whsec_...

# Frontend
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_51...
```

## Security Best Practices

1. **Never Expose Secret Key**
   - Only use in backend/server
   - Never commit to Git
   - Use environment variables
   - Rotate if exposed

2. **Always Verify Webhooks**
   - Use webhook signature verification
   - Implemented in `paymentManager.verifyWebhookSignature()`
   - Protects against fake webhook calls

3. **Use HTTPS Only**
   - All payment pages must use HTTPS
   - Stripe Elements won't work on HTTP
   - Required for PCI compliance

4. **Store Minimal Data**
   - Never store full card numbers
   - Only store Stripe IDs (pm_..., cus_...)
   - Let Stripe handle sensitive data

5. **Enable 3D Secure**
   - Required in Europe (SCA regulation)
   - Recommended globally for fraud prevention
   - Automatically handled by Stripe

## Support & Documentation

- **Stripe Dashboard**: https://dashboard.stripe.com
- **Stripe Docs**: https://stripe.com/docs
- **Stripe Support**: https://support.stripe.com
- **API Reference**: https://stripe.com/docs/api

## Monitoring

**Daily Checks:**
- Dashboard → Home: Check for failed payments
- Dashboard → Disputes: Monitor chargebacks
- Dashboard → Radar: Check fraud alerts

**Weekly Checks:**
- Review revenue reports
- Check subscription churn
- Analyze payment success rate

**Monthly Checks:**
- Reconcile with accounting
- Review payout amounts
- Update pricing if needed

## Common Issues & Solutions

**Problem**: Webhook not receiving events
- **Solution**: Check endpoint URL, verify HTTPS, check signing secret

**Problem**: Payment declined
- **Solution**: Customer needs to update card or check with bank

**Problem**: Subscription not created
- **Solution**: Check payment method is valid and attached to customer

**Problem**: Invoice not generated
- **Solution**: Check webhook handler, verify billing cycle end event

## Contact for Issues

**Stripe Account Owner**: Nejat Hassen
**Email**: nejatyassin780@gmail.com
**Support**: support@axiomstudio.ai

---

**Remember**: This is your production payment account. All customer payments flow through this Stripe account to your connected bank account. Test thoroughly before going live!
