// Product list API
//
//   GET /functions/v1/products
//       ?category=Lumber      optional, exact category name
//       &search=drywall       optional, matches product name (case-insensitive)
//       &limit=50             optional, 1–100 (default 50)
//       &offset=0             optional, for paging
//
// Response 200:
//   {
//     "products":   [{ "id", "name", "price", "category", "unit" }],
//     "categories": ["Concrete", "Drywall", ...],
//     "pagination": { "limit", "offset", "total" }
//   }
//
// Errors use the shape { "error": { "code", "message" } }.
//
// The query runs with the CALLER's JWT and the anon key, so Row Level Security
// applies exactly as it does in the app: signed-in users see available
// products only. The service-role key is never used here.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const MAX_OFFSET = 10000;
const MAX_SEARCH_LENGTH = 100;
const MAX_CATEGORY_LENGTH = 60;

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

const errorResponse = (status: number, code: string, message: string) =>
    json({ error: { code, message } }, status);

/** Parses an integer query param, falling back to `fallback` and clamping to [min, max]. */
const intParam = (value: string | null, fallback: number, min: number, max: number) => {
    if (value === null || value.trim() === '') return fallback;
    const n = Number(value);
    if (!Number.isInteger(n)) return null;
    return Math.min(Math.max(n, min), max);
};

/** Escapes LIKE wildcards so user input is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }
    if (req.method !== 'GET') {
        return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use GET to list products.');
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
        return errorResponse(401, 'UNAUTHORIZED', 'Sign in to view products.');
    }

    // ── Validate query params ──
    const params = new URL(req.url).searchParams;
    const category = params.get('category')?.trim() || null;
    const search = params.get('search')?.trim() ?? '';
    const limit = intParam(params.get('limit'), DEFAULT_LIMIT, 1, MAX_LIMIT);
    const offset = intParam(params.get('offset'), 0, 0, MAX_OFFSET);

    if (limit === null || offset === null) {
        return errorResponse(400, 'INVALID_PARAMS', 'limit and offset must be whole numbers.');
    }
    if (search.length > MAX_SEARCH_LENGTH) {
        return errorResponse(400, 'INVALID_PARAMS', `search must be at most ${MAX_SEARCH_LENGTH} characters.`);
    }
    if (category && category.length > MAX_CATEGORY_LENGTH) {
        return errorResponse(400, 'INVALID_PARAMS', `category must be at most ${MAX_CATEGORY_LENGTH} characters.`);
    }

    // ── Query as the caller (RLS applies) ──
    const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        {
            global: { headers: { Authorization: authHeader } },
            auth: { persistSession: false, autoRefreshToken: false },
        },
    );

    let productsQuery = supabase
        .from('products')
        .select('id, name, price, category, unit', { count: 'exact' })
        .eq('is_available', true);

    if (category) productsQuery = productsQuery.eq('category', category);
    if (search) productsQuery = productsQuery.ilike('name', `%${escapeLike(search)}%`);

    productsQuery = productsQuery
        .order('category', { ascending: true, nullsFirst: false })
        .order('name', { ascending: true })
        .range(offset, offset + limit - 1);

    const categoriesQuery = supabase
        .from('products')
        .select('category')
        .eq('is_available', true)
        .not('category', 'is', null);

    const [productsRes, categoriesRes] = await Promise.all([productsQuery, categoriesQuery]);

    const failed = productsRes.error ?? categoriesRes.error;
    if (failed) {
        console.error('products: query failed', failed);
        if (failed.code === '42501') {
            return errorResponse(403, 'FORBIDDEN', 'You do not have access to products.');
        }
        return errorResponse(500, 'INTERNAL_ERROR', 'Could not load products. Please try again.');
    }

    const categories = [
        ...new Set((categoriesRes.data ?? []).map((row) => row.category as string)),
    ].sort((a, b) => a.localeCompare(b));

    return json({
        products: (productsRes.data ?? []).map((p) => ({ ...p, price: Number(p.price) })),
        categories,
        pagination: { limit, offset, total: productsRes.count ?? 0 },
    });
});
