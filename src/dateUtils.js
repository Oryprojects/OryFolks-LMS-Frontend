/**
 * Parses a notification timestamp into epoch milliseconds accurately.
 * Handles ISO strings with offset (e.g. +05:30), UTC (Z), or plain LocalDateTime strings.
 */
export const parseNotificationTimestamp = (dateInput) => {
    if (!dateInput) return 0;
    const date = new Date(dateInput);
    const ms = date.getTime();
    return Number.isNaN(ms) ? 0 : ms;
};

/**
 * Formats a notification timestamp accurately according to user's local timezone.
 * Handles ISO strings with offset (e.g. +05:30), UTC (Z), or plain LocalDateTime strings.
 */
export const formatNotificationTime = (dateInput) => {
    if (!dateInput) return '';
    try {
        const date = new Date(dateInput);
        if (Number.isNaN(date.getTime())) return String(dateInput);

        return date.toLocaleString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        });
    } catch (e) {
        return String(dateInput);
    }
};

export default formatNotificationTime;
