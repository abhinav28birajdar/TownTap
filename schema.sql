-- Enable necessary extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm"; -- For text search (optional but good)

-- Drop existing tables if rebuilding (Cascading drops to clean up)
-- enable this if you want to wipe the db: 
-- drop schema public cascade;
-- create schema public;

-- -----------------------------------------------------------------------------
-- 1. PROFILES (Public profile for users and business owners)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  email text unique not null,
  full_name text,
  phone text,
  avatar_url text,
  bio text,
  address text,
  user_type text check (user_type in ('customer', 'business_owner', 'admin')) default 'customer',
  push_token text, -- For push notifications
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.profiles enable row level security;
create policy "Public profiles are viewable by everyone" on public.profiles for select using (true);
create policy "Users can insert their own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

-- -----------------------------------------------------------------------------
-- 2. CATEGORIES (Service Categories)
-- -----------------------------------------------------------------------------
create table public.categories (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  slug text unique not null,
  icon text, -- Icon name (e.g. Feather/Ionicons)
  image_url text,
  description text,
  color text, -- For UI styling
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.categories enable row level security;
create policy "Categories are viewable by everyone" on public.categories for select using (true);
create policy "Only admins can insert/update categories" on public.categories for all using (
  exists (select 1 from public.profiles where id = auth.uid() and user_type = 'admin')
);

-- -----------------------------------------------------------------------------
-- 3. BUSINESSES (Business Profiles)
-- -----------------------------------------------------------------------------
create table public.businesses (
  id uuid default uuid_generate_v4() primary key,
  owner_id uuid references public.profiles(id) on delete cascade not null,
  category_id uuid references public.categories(id),
  name text not null,
  slug text, -- friendly url slug
  description text,
  address text,
  city text,
  state text,
  zip_code text,
  latitude double precision,
  longitude double precision,
  cover_image_url text,
  logo_url text,
  gallery_urls text[], -- Array of image URLs
  
  rating double precision default 0,
  review_count integer default 0,
  
  is_verified boolean default false,
  is_active boolean default true,
  is_featured boolean default false,
  
  contact_phone text,
  contact_email text,
  contact_website text,
  
  opening_hours jsonb, -- e.g. { "monday": { "open": "09:00", "close": "17:00" }, ... }
  
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.businesses enable row level security;
create policy "Businesses are viewable by everyone" on public.businesses for select using (true);
create policy "Owners can manage their own business" on public.businesses for all using (auth.uid() = owner_id);

-- -----------------------------------------------------------------------------
-- 4. SERVICES (Services offered by businesses)
-- -----------------------------------------------------------------------------
create table public.services (
  id uuid default uuid_generate_v4() primary key,
  business_id uuid references public.businesses(id) on delete cascade not null,
  name text not null,
  description text,
  price numeric(10, 2) not null,
  discount_price numeric(10, 2), -- Optional discounted price
  duration_minutes integer, -- Estimated duration
  image_url text,
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.services enable row level security;
create policy "Services are viewable by everyone" on public.services for select using (true);
create policy "Business owners can manage their services" on public.services for all using (
  exists (select 1 from public.businesses where id = services.business_id and owner_id = auth.uid())
);

-- -----------------------------------------------------------------------------
-- 5. BOOKINGS (Appointments/Orders)
-- -----------------------------------------------------------------------------
create table public.bookings (
  id uuid default uuid_generate_v4() primary key,
  customer_id uuid references public.profiles(id) on delete set null not null,
  business_id uuid references public.businesses(id) on delete cascade not null,
  service_id uuid references public.services(id) on delete set null not null,
  
  scheduled_at timestamp with time zone not null,
  end_time timestamp with time zone, -- Computed from duration if needed
  
  status text check (status in ('pending', 'confirmed', 'completed', 'cancelled', 'rejected', 'no_show')) default 'pending',
  payment_status text check (payment_status in ('pending', 'paid', 'refunded', 'failed')) default 'pending',
  
  total_price numeric(10, 2) not null,
  notes text,
  address text, -- Service location if mobile service
  
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.bookings enable row level security;
create policy "Customers can view their own bookings" on public.bookings for select using (auth.uid() = customer_id);
create policy "Business owners can view bookings for their business" on public.bookings for select using (
  exists (select 1 from public.businesses where id = bookings.business_id and owner_id = auth.uid())
);
create policy "Customers can create bookings" on public.bookings for insert with check (auth.uid() = customer_id);
create policy "Business owners can update booking status" on public.bookings for update using (
  exists (select 1 from public.businesses where id = bookings.business_id and owner_id = auth.uid())
);
create policy "Customers can update their own bookings (e.g. cancel)" on public.bookings for update using (auth.uid() = customer_id);


-- -----------------------------------------------------------------------------
-- 6. REVIEWS
-- -----------------------------------------------------------------------------
create table public.reviews (
  id uuid default uuid_generate_v4() primary key,
  booking_id uuid references public.bookings(id) on delete cascade unique,
  business_id uuid references public.businesses(id) on delete cascade not null,
  customer_id uuid references public.profiles(id) on delete cascade not null,
  rating integer check (rating >= 1 and rating <= 5) not null,
  comment text,
  reply text, -- Business owner reply
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.reviews enable row level security;
create policy "Reviews are viewable by everyone" on public.reviews for select using (true);
create policy "Customers can create reviews for completed bookings" on public.reviews for insert with check (
  auth.uid() = customer_id and
  exists (select 1 from public.bookings where id = booking_id and status = 'completed')
);
create policy "Owners can reply to reviews" on public.reviews for update using (
  exists (select 1 from public.businesses where id = reviews.business_id and owner_id = auth.uid())
);

-- -----------------------------------------------------------------------------
-- 7. FAVORITES
-- -----------------------------------------------------------------------------
create table public.favorites (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  business_id uuid references public.businesses(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, business_id)
);

-- RLS
alter table public.favorites enable row level security;
create policy "Users can view their own favorites" on public.favorites for select using (auth.uid() = user_id);
create policy "Users can manage their own favorites" on public.favorites for all using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 8. CONVERSATIONS & MESSAGES (Chat)
-- -----------------------------------------------------------------------------
create table public.conversations (
  id uuid default uuid_generate_v4() primary key,
  participant1_id uuid references public.profiles(id) not null, -- usually customer
  participant2_id uuid references public.profiles(id) not null, -- usually business owner
  last_message_text text,
  last_message_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table public.messages (
  id uuid default uuid_generate_v4() primary key,
  conversation_id uuid references public.conversations(id) on delete cascade not null,
  sender_id uuid references public.profiles(id) not null,
  content text not null,
  is_read boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS for Chat
alter table public.conversations enable row level security;
create policy "Users can view their conversations" on public.conversations for select using (
  auth.uid() = participant1_id or auth.uid() = participant2_id
);
create policy "Users can create conversations" on public.conversations for insert with check (
  auth.uid() = participant1_id or auth.uid() = participant2_id
);

alter table public.messages enable row level security;
create policy "Users can view messages in their conversations" on public.messages for select using (
  exists (
    select 1 from public.conversations 
    where id = messages.conversation_id 
    and (participant1_id = auth.uid() or participant2_id = auth.uid())
  )
);
create policy "Users can insert messages in their conversations" on public.messages for insert with check (
  auth.uid() = sender_id and
  exists (
    select 1 from public.conversations 
    where id = conversation_id 
    and (participant1_id = auth.uid() or participant2_id = auth.uid())
  )
);

-- -----------------------------------------------------------------------------
-- 9. NOTIFICATIONS
-- -----------------------------------------------------------------------------
create table public.notifications (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  body text not null,
  data jsonb, -- e.g. { "booking_id": "..." }
  is_read boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.notifications enable row level security;
create policy "Users can view their notifications" on public.notifications for select using (auth.uid() = user_id);
create policy "Users can update (mark read) their notifications" on public.notifications for update using (auth.uid() = user_id);
-- System inserts notifications, or maybe business owners trigger them. 
-- For simplicity, let anyone insert a notification if they know the user_id (e.g. sending a message), 
-- but ideally this is done via Database Functions to prevent spam.
create policy "Users can insert notifications" on public.notifications for insert with check (true); 


-- -----------------------------------------------------------------------------
-- TRIGGERS & FUNCTIONS
-- -----------------------------------------------------------------------------

-- 1. Handle New User (Create Profile)
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, phone, user_type)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'phone',
    coalesce(new.raw_user_meta_data->>'role', 'customer')
  );
  return new;
end;
$$ language plpgsql security definer;

-- Trigger execution
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Update Business Rating
create or replace function update_business_rating()
returns trigger as $$
begin
  update public.businesses
  set 
    rating = (select coalesce(avg(rating), 0) from public.reviews where business_id = new.business_id),
    review_count = (select count(*) from public.reviews where business_id = new.business_id)
  where id = new.business_id;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_review_created on public.reviews;
create trigger on_review_created
  after insert on public.reviews
  for each row execute procedure update_business_rating();
  
-- 3. Update 'updated_at' timestamp automatically
create or replace function update_updated_at_column()
returns trigger as $$
begin
    new.updated_at = now();
    return new;
end;
$$ language plpgsql;

create trigger update_profiles_updated_at before update on public.profiles for each row execute procedure update_updated_at_column();
create trigger update_businesses_updated_at before update on public.businesses for each row execute procedure update_updated_at_column();
create trigger update_services_updated_at before update on public.services for each row execute procedure update_updated_at_column();
create trigger update_bookings_updated_at before update on public.bookings for each row execute procedure update_updated_at_column();

-- -----------------------------------------------------------------------------
-- AUTO-CONFIRM EMAIL (DEV ONLY)
-- -----------------------------------------------------------------------------
-- If you are having issues with email sending in Supabase (e.g. Rate limits, or "Not serving mail"),
-- You can Uncomment the following function and trigger to AUTO-CONFIRM every new user.
-- WARNING: Use this only for development!

/*
create or replace function public.auto_confirm_user()
returns trigger as $$
begin
  update auth.users
  set email_confirmed_at = now()
  where id = new.id;
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created_confirm
  after insert on auth.users
  for each row execute procedure public.auto_confirm_user();
*/

-- If you have existing users stuck in unconfirmed state, run this once:
-- update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
