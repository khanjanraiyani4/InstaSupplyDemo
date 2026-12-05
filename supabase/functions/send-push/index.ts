// Sends one queued notification with Firebase Cloud Messaging (HTTP v1).
//
//   POST /functions/v1/send-push            (called by the database, pg_net)
//   Authorization: Bearer <PUSH_WEBHOOK_SECRET>
//   body: { "id": <notifications.id> }
//
// Flow: the notification row → every push token of its user → FCM. Tokens
// FCM reports as unregistered are deleted. The row is marked sent (or gets
// last_error), so a retry of the same id never sends twice.
//
// Message shape: a "notification" payload, so Android shows it by itself
// when the app is in the background or closed; the app displays it itself in
// the foreground. "data" carries kind / order_id / delivery_id so a tap opens
// the right screen.
//
// Secrets (Supabase function secrets, never in the app):
//   PUSH_WEBHOOK_SECRET   shared with the database (Vault: push_webhook_secret)
//   FCM_SERVICE_ACCOUNT   Firebase service-account JSON (Project settings →
//                         Service accounts → Generate new private key)
// verify_jwt is off for this function: callers authenticate with the secret.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { errorResponse, json } from '../_shared/http.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
});

const GOOGLE_TIMEOUT_MS = 8000;

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

// ── Auth ────────────────────────────────────────────────────────────────────
const sameSecret = (a: string, b: string) => {
    const x = new TextEncoder().encode(a);
    const y = new TextEncoder().encode(b);
    let diff = x.length ^ y.length;
    for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
    return diff === 0;
};

// ── Google OAuth token from the service account (cached ~1 h) ───────────────
const b64url = (data: ArrayBuffer | Uint8Array | string) => {
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

let cachedToken: { value: string; expiresAt: number } | null = null;

const getAccessToken = async (sa: ServiceAccount) => {
    if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

    const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
    const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey(
        'pkcs8',
        der,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['sign'],
    );
    const now = Math.floor(Date.now() / 1000);
    const unsigned =
        b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) +
        '.' +
        b64url(
            JSON.stringify({
                iss: sa.client_email,
                scope: 'https://www.googleapis.com/auth/firebase.messaging',
                aud: 'https://oauth2.googleapis.com/token',
                iat: now,
                exp: now + 3600,
            }),
        );
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));

    const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            assertion: `${unsigned}.${b64url(signature)}`,
        }),
    });
    const body = await res.json();
    if (!res.ok || !body.access_token) throw new Error(`Google token: ${res.status} ${body.error ?? ''}`);
    cachedToken = { value: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
    return cachedToken.value;
};

// ── FCM ─────────────────────────────────────────────────────────────────────
type Notification = {
    id: number;
    user_id: string;
    kind: string;
    title: string;
    body: string;
    data: Record<string, unknown>;
    sent_at: string | null;
    attempts: number;
};

// 'ok' | 'invalid_token' | 'error'
const sendToToken = async (sa: ServiceAccount, accessToken: string, token: string, n: Notification) => {
    // FCM data values must be strings.
    const data: Record<string, string> = { notification_id: String(n.id) };
    for (const [k, v] of Object.entries(n.data ?? {})) if (v != null) data[k] = String(v);
    const orderId = data.order_id;

    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
            message: {
                token,
                notification: { title: n.title, body: n.body },
                data,
                android: {
                    priority: 'HIGH',
                    notification: {
                        channel_id: 'orders',
                        sound: 'default',
                        icon: 'ic_notification',
                        color: '#1F8A5B',
                        // Newer status of the same order replaces the older one.
                        ...(orderId ? { tag: `order-${orderId}` } : {}),
                    },
                },
                apns: {
                    headers: { 'apns-priority': '10' },
                    payload: { aps: { sound: 'default', ...(orderId ? { 'thread-id': orderId } : {}) } },
                },
            },
        }),
    });
    if (res.ok) return 'ok';

    const body = await res.json().catch(() => ({}));
    const status = body?.error?.status;
    const fcmCode = (body?.error?.details ?? []).find((d: { errorCode?: string }) => d.errorCode)?.errorCode;
    console.warn('send-push: FCM error', res.status, status, fcmCode);
    if (res.status === 404 || fcmCode === 'UNREGISTERED' || (status === 'INVALID_ARGUMENT' && fcmCode === 'INVALID_ARGUMENT')) {
        return 'invalid_token';
    }
    return 'error';
};

Deno.serve(async (req) => {
    if (req.method !== 'POST') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST.');

    const secret = Deno.env.get('PUSH_WEBHOOK_SECRET') ?? '';
    const auth = req.headers.get('Authorization') ?? '';
    if (!secret || !sameSecret(auth, `Bearer ${secret}`)) {
        return errorResponse(401, 'UNAUTHORIZED', 'Not allowed.');
    }

    let id: unknown;
    try {
        ({ id } = await req.json());
    } catch {
        return errorResponse(400, 'INVALID_BODY', 'Send JSON: { "id": <notification id> }.');
    }
    if (!Number.isSafeInteger(id) || (id as number) <= 0) {
        return errorResponse(400, 'INVALID_BODY', 'id must be a notification id.');
    }

    const { data: n, error } = await admin
        .from('notifications')
        .select('id, user_id, kind, title, body, data, sent_at, attempts')
        .eq('id', id)
        .maybeSingle<Notification>();
    if (error) {
        console.error('send-push: load failed', error);
        return errorResponse(500, 'INTERNAL_ERROR', 'Could not load the notification.');
    }
    if (!n) return errorResponse(404, 'NOT_FOUND', 'No such notification.');
    if (n.sent_at) return json({ skipped: 'already sent' });

    const finish = (fields: { sent?: boolean; error?: string | null }) =>
        admin
            .from('notifications')
            .update({
                attempts: n.attempts + 1,
                last_error: fields.error ?? null,
                ...(fields.sent ? { sent_at: new Date().toISOString() } : {}),
            })
            .eq('id', n.id);

    const raw = Deno.env.get('FCM_SERVICE_ACCOUNT');
    let sa: ServiceAccount;
    try {
        sa = JSON.parse(raw ?? '');
        if (!sa.project_id || !sa.client_email || !sa.private_key) throw new Error('incomplete');
    } catch {
        await finish({ error: 'FCM not configured' });
        return json({ configured: false });
    }

    const { data: tokens } = await admin.from('push_tokens').select('token').eq('user_id', n.user_id);
    if (!tokens?.length) {
        await finish({ sent: true, error: 'no registered devices' });
        return json({ sent: 0 });
    }

    try {
        const accessToken = await getAccessToken(sa);
        const results = await Promise.all(tokens.map(t => sendToToken(sa, accessToken, t.token, n)));

        const invalid = tokens.filter((_, i) => results[i] === 'invalid_token').map(t => t.token);
        if (invalid.length) await admin.from('push_tokens').delete().in('token', invalid);

        const sent = results.filter(r => r === 'ok').length;
        const failed = results.filter(r => r === 'error').length;
        await finish({ sent: sent > 0 || failed === 0, error: failed ? `${failed} device(s) failed` : null });
        return json({ sent, invalid: invalid.length, failed });
    } catch (e) {
        console.error('send-push: failed', e instanceof Error ? e.message : e);
        await finish({ error: 'send failed' });
        return errorResponse(502, 'SEND_FAILED', 'Could not send the notification.');
    }
});
