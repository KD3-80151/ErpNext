-- Row Level Security + "first signed-up user becomes owner of a new shop".

-- ---------- Helper functions (SECURITY DEFINER so they can read profiles without RLS recursion)
CREATE OR REPLACE FUNCTION public.current_shop_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT shop_id FROM public.profiles WHERE id = auth.uid()
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'owner')
$$;
--> statement-breakpoint
-- Lets the signup page know whether a shop already exists (callable without login).
CREATE OR REPLACE FUNCTION public.signup_open()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.shops)
$$;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.current_shop_id() TO authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.signup_open() TO anon, authenticated;
--> statement-breakpoint

-- ---------- RLS: shops
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "shops: members can read their shop" ON public.shops
  FOR SELECT TO authenticated
  USING (id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "shops: owner can update their shop" ON public.shops
  FOR UPDATE TO authenticated
  USING (id = public.current_shop_id() AND public.is_owner())
  WITH CHECK (id = public.current_shop_id() AND public.is_owner());
--> statement-breakpoint
-- No INSERT/DELETE policies: shops are created only by the signup trigger below.

-- ---------- RLS: profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "profiles: members can read profiles in their shop" ON public.profiles
  FOR SELECT TO authenticated
  USING (shop_id = public.current_shop_id());
--> statement-breakpoint
CREATE POLICY "profiles: owner can update profiles in their shop" ON public.profiles
  FOR UPDATE TO authenticated
  USING (shop_id = public.current_shop_id() AND public.is_owner())
  WITH CHECK (shop_id = public.current_shop_id() AND public.is_owner());
--> statement-breakpoint
-- No INSERT/DELETE policies: profiles are created by the trigger (staff invites come in Step 16).

-- ---------- First signed-up user becomes owner of a new shop
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  new_shop_id uuid;
BEGIN
  -- Serialize concurrent signups so only one user can become the first owner.
  PERFORM pg_advisory_xact_lock(hashtext('jewellery_erp_first_owner'));

  IF NOT EXISTS (SELECT 1 FROM public.shops) THEN
    INSERT INTO public.shops (name)
    VALUES (COALESCE(NULLIF(NEW.raw_user_meta_data->>'shop_name', ''), 'My Jewellery Shop'))
    RETURNING id INTO new_shop_id;

    INSERT INTO public.profiles (id, shop_id, full_name, role)
    VALUES (NEW.id, new_shop_id, NULLIF(NEW.raw_user_meta_data->>'full_name', ''), 'owner');
  END IF;
  -- Later signups get no profile; the owner will invite staff in Step 16.

  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
--> statement-breakpoint
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
