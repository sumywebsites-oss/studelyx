package ua.study8.app;

import java.util.HashSet;
import java.util.Map;
import java.util.Set;

final class LessonCallSignal {
    private static final long LIFETIME_MS = 90_000;
    private static final long CLOCK_SKEW_MS = 3_000;

    // Returns the updated set to store after displaying the notification.
    // Distinct signals can arrive out of order and Firebase can redeliver them.
    static Set<String> accept(Map<String, String> data, String uid, String binding,
                              Set<String> recent, long now) {
        if (uid.isEmpty() || binding.isEmpty() || !uid.equals(data.get("uid"))
                || !binding.equals(data.get("binding")) || !"called-on".equals(data.get("kind"))) return null;

        String id = data.get("id");
        if (id == null || !id.matches("[a-f0-9]{64}")) return null;
        long at;
        try {
            at = Long.parseLong(data.get("at"));
        } catch (NumberFormatException ex) {
            return null;
        }
        if (at <= now - LIFETIME_MS || at > now + CLOCK_SKEW_MS) return null;

        Set<String> next = new HashSet<>();
        for (String entry : recent) {
            int separator = entry.indexOf(':');
            if (separator < 1) continue;
            try {
                long previous = Long.parseLong(entry.substring(0, separator));
                if (previous <= now - LIFETIME_MS || previous > now + CLOCK_SKEW_MS) continue;
            } catch (NumberFormatException ex) {
                continue;
            }
            if (entry.substring(separator + 1).equals(id)) return null;
            next.add(entry);
        }
        next.add(at + ":" + id);
        return next;
    }
}
