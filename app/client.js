import {createClient} from '@supabase/supabase-js';
let c; // satu koneksi dipakai ulang
export const db=()=>c??=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
