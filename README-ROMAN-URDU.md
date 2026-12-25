# AL HABIB Online Rashan App — Setup

## App mein kya hai?
- Customer mobile/laptop browser par products aur quantity select karta hai.
- Customer ko rate ya total nahi milta.
- Order WhatsApp par Muhammad Kamal ya Muhammad Faizan ko bhej sakta hai.
- Order Supabase mein save hota hai.
- Admin login ke baad rates edit aur orders dekh sakta hai.

## Zaroori setup
Is project ko public link banane ke liye Supabase (database/login) aur Vercel (hosting) account chahiye. Ye accounts user ke naam par honge.

### Step 1 — Supabase
1. https://supabase.com par account banayein / login karein.
2. New project banayein: `al-habib-rashan`.
3. Project ke SQL Editor mein `supabase.sql` ka poora code paste karke Run karein.
4. Authentication > Users mein admin user create karein.
5. SQL Editor mein admin role set karein (USER_UUID ko apne user UUID se replace karein):
   `update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'::jsonb where id = 'USER_UUID';`
6. Project Settings > API se Project URL aur anon/public key copy karein.

### Step 2 — Local project settings
1. `.env.example` ki copy bana kar file ka naam `.env` rakhein.
2. `.env` mein Supabase Project URL aur anon/public key paste karein.
3. Terminal mein:
   `npm install`
   `npm run dev`
4. Build check:
   `npm run build`

### Step 3 — Permanent customer link
1. https://vercel.com par GitHub se sign in karein.
2. Is folder ko GitHub repository mein upload/push karein.
3. Vercel mein New Project > repository import karein.
4. Environment Variables mein `VITE_SUPABASE_URL` aur `VITE_SUPABASE_ANON_KEY` add karein.
5. Deploy press karein. Vercel aapko public link dega, jo customers ko WhatsApp par bhej sakte hain.

## Important
- Supabase anon key browser mein public hoti hai; ye normal hai. Service-role key kabhi frontend ya GitHub par na daalein.
- Product rates public view mein include nahi hain; rates sirf admin-authenticated table se milte hain.
- WhatsApp order submit karne par customer apne WhatsApp se message send karega. Database save tabhi hoga jab Supabase setup complete ho.
- Admin app ka Admin Login button footer mein hai.
- Rates/total ko customer UI mein intentionally show nahi kiya gaya.
