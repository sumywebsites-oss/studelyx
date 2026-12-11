package ua.study8.app;

import org.junit.Test;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import static org.junit.Assert.*;

public class LessonCallSignalTest {
    private static final long NOW = 1_800_000_000_000L;
    private static final String UID = "student", BINDING = "phone";
    private static final Set<String> EMPTY = Collections.emptySet();

    private Map<String, String> event(char id, long at) {
        Map<String, String> data = new HashMap<>();
        data.put("uid", UID);
        data.put("binding", BINDING);
        data.put("kind", "called-on");
        data.put("at", Long.toString(at));
        data.put("id", new String(new char[64]).replace('\0', id));
        return data;
    }

    @Test public void onlyCurrentAccountAndPhoneReceiveCalls() {
        Map<String,String> data = event('a', NOW);
        assertNotNull(LessonCallSignal.accept(data, UID, BINDING, EMPTY, NOW));
        assertNull(LessonCallSignal.accept(data, "another", BINDING, EMPTY, NOW));
        assertNull(LessonCallSignal.accept(data, UID, "other phone", EMPTY, NOW));
        assertNull(LessonCallSignal.accept(data, "", "", EMPTY, NOW));
        data.put("kind", "other");
        assertNull(LessonCallSignal.accept(data, UID, BINDING, EMPTY, NOW));
    }

    @Test public void rejectsExpiredFutureAndMalformedEvents() {
        for (long at : new long[]{NOW - 90_000, NOW + 3_001, Long.MIN_VALUE, Long.MAX_VALUE}) {
            assertNull(LessonCallSignal.accept(event('a', at), UID, BINDING, EMPTY, NOW));
        }
        Map<String,String> data = event('a', NOW);
        data.remove("at");
        assertNull(LessonCallSignal.accept(data, UID, BINDING, EMPTY, NOW));
        data = event('z', NOW);
        assertNull(LessonCallSignal.accept(data, UID, BINDING, EMPTY, NOW));
    }

    @Test public void distinctSignalsMayArriveOutOfOrderButRetriesAreIgnored() {
        Map<String,String> first = event('a', NOW), second = event('b', NOW - 1_000);
        Set<String> seen = LessonCallSignal.accept(first, UID, BINDING, EMPTY, NOW);
        seen = LessonCallSignal.accept(second, UID, BINDING, seen, NOW);
        assertEquals(2, seen.size());
        assertNull(LessonCallSignal.accept(first, UID, BINDING, seen, NOW));
        assertEquals(1, LessonCallSignal.accept(event('c', NOW + 95_000),
            UID, BINDING, seen, NOW + 95_000).size());
    }
}
