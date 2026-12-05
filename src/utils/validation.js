const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// E.164: +, country code, up to 15 digits.
const PHONE_RE = /^\+[1-9]\d{7,14}$/;

export const MIN_PASSWORD_LENGTH = 8;

export const validateEmail = (email) => {
    if (!email.trim()) return 'Email is required.';
    if (!EMAIL_RE.test(email.trim())) return 'Enter a valid email address.';
    return null;
};

export const validatePassword = (password) => {
    if (!password) return 'Password is required.';
    if (password.length < MIN_PASSWORD_LENGTH) {
        return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    return null;
};

export const validateFullName = (name) => {
    if (!name.trim()) return 'Full name is required.';
    if (name.trim().length < 2) return 'Enter your full name.';
    return null;
};

// Phone is optional unless `required`; when given it must be in international format.
export const validatePhone = (phone, { required = false } = {}) => {
    if (!phone.trim()) return required ? 'Phone number is required. We text your sign-in code to it.' : null;
    if (!PHONE_RE.test(phone.replace(/[\s-]/g, ''))) {
        return 'Use international format, e.g. +919876543210.';
    }
    return null;
};
