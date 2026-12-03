import { StyleSheet } from 'react-native';

export default StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: '#F9FAFB',
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#111827',
    },
    subtitle: {
        marginTop: 4,
        marginBottom: 24,
        fontSize: 15,
        color: '#6B7280',
    },
    button: {
        width: '100%',
        paddingVertical: 14,
        borderRadius: 10,
        alignItems: 'center',
        backgroundColor: '#059669',
        marginTop: 12,
    },
    secondary: {
        backgroundColor: '#111827',
    },
    logout: {
        backgroundColor: '#DC2626',
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    notice: {
        marginTop: -12,
        marginBottom: 20,
        paddingVertical: 6,
        paddingHorizontal: 14,
        borderRadius: 999,
        overflow: 'hidden',
        backgroundColor: '#F4F4F2',
        color: '#5E5E5E',
        fontSize: 13,
    },
    status: {
        marginTop: 12,
        color: '#374151',
    },
});
