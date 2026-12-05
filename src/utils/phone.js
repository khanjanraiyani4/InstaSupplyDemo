/** "+919876543210" → "+91 ••••• •3210" (shown on the sign-in code screen). */
export const maskPhone = (phone) => {
    const digits = String(phone ?? '').replace(/\D/g, '');
    if (digits.length < 6) return phone ?? '';
    const tail = digits.slice(-4);
    const country = digits.length > 10 ? digits.slice(0, digits.length - 10) : '';
    return `${country ? `+${country} ` : ''}••••• •${tail}`;
};
