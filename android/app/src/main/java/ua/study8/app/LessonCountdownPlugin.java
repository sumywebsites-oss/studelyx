package ua.study8.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

@CapacitorPlugin(name = "LessonCountdown")
public class LessonCountdownPlugin extends Plugin {
    static final String CHANNEL_ID = "studyflow-countdown";
    static final int NOTIFICATION_ID = 88081;
    private static final String PREFS = "studyflow-countdown";
    private static final String REQUESTS = "alarm-requests";

    @PluginMethod
    public void sync(PluginCall call) {
        try {
            JSArray values = call.getArray("entries", new JSArray());
            JSONArray entries = new JSONArray(values.toString());
            String channelName = call.getString("channelName", "Next lesson");
            String countdownLabel = call.getString("countdownLabel", "Starts in");
            cancelAll(getContext());
            createChannel(getContext(), channelName);
            if (entries.length() == 0) {
                call.resolve();
                return;
            }

            long now = System.currentTimeMillis();
            JSONObject first = entries.getJSONObject(0);
            showNotification(
                getContext(),
                first.optString("title", channelName),
                first.optString("body", ""),
                first.optLong("startAt"),
                countdownLabel
            );

            JSONArray requestCodes = new JSONArray();
            long previousStart = first.optLong("startAt");
            for (int index = 1; index < entries.length(); index += 1) {
                JSONObject entry = entries.getJSONObject(index);
                long startAt = entry.optLong("startAt");
                long triggerAt = sameDay(previousStart, startAt)
                    ? previousStart + 1_000L
                    : morningOf(startAt);
                previousStart = startAt;
                if (triggerAt <= now + 1_000L) continue;
                int requestCode = 88100 + index;
                Intent intent = new Intent(getContext(), LessonCountdownReceiver.class)
                    .putExtra("title", entry.optString("title", channelName))
                    .putExtra("body", entry.optString("body", ""))
                    .putExtra("startAt", startAt)
                    .putExtra("countdownLabel", countdownLabel);
                PendingIntent pendingIntent = PendingIntent.getBroadcast(
                    getContext(), requestCode, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                AlarmManager alarms = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent);
                requestCodes.put(requestCode);
            }
            getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putString(REQUESTS, requestCodes.toString()).apply();
            call.resolve();
        } catch (Exception error) {
            call.reject("Не удалось настроить отсчёт до урока", error);
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelAll(getContext());
        call.resolve();
    }

    static void createChannel(Context context, String name) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel channel = new NotificationChannel(
            CHANNEL_ID, name, NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("Закреплённый отсчёт до следующего урока");
        channel.setSound(null, null);
        channel.enableVibration(false);
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(channel);
    }

    static void showNotification(Context context, String title, String body, long startAt, String countdownLabel) {
        if (startAt <= System.currentTimeMillis()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        PendingIntent contentIntent = launch == null ? null : PendingIntent.getActivity(
            context, 88080, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        long remaining = Math.max(1_000L, startAt - System.currentTimeMillis());
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(ua.study8.app.R.drawable.studyflow_logo)
            .setContentTitle(title)
            .setContentText(body)
            .setSubText(countdownLabel)
            .setContentIntent(contentIntent)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setSilent(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setAutoCancel(false)
            .setShowWhen(true)
            .setWhen(startAt)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setTimeoutAfter(remaining);
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, builder.build());
    }

    static void cancelAll(Context context) {
        NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID);
        SharedPreferences preferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String stored = preferences.getString(REQUESTS, "[]");
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        try {
            JSONArray requests = new JSONArray(stored);
            for (int index = 0; index < requests.length(); index += 1) {
                Intent intent = new Intent(context, LessonCountdownReceiver.class);
                PendingIntent pendingIntent = PendingIntent.getBroadcast(
                    context, requests.getInt(index), intent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                );
                if (pendingIntent != null) {
                    alarms.cancel(pendingIntent);
                    pendingIntent.cancel();
                }
            }
        } catch (Exception ignored) { }
        preferences.edit().remove(REQUESTS).apply();
    }

    private static boolean sameDay(long first, long second) {
        Calendar left = Calendar.getInstance(); left.setTimeInMillis(first);
        Calendar right = Calendar.getInstance(); right.setTimeInMillis(second);
        return left.get(Calendar.ERA) == right.get(Calendar.ERA)
            && left.get(Calendar.YEAR) == right.get(Calendar.YEAR)
            && left.get(Calendar.DAY_OF_YEAR) == right.get(Calendar.DAY_OF_YEAR);
    }

    private static long morningOf(long value) {
        Calendar calendar = Calendar.getInstance();
        calendar.setTimeInMillis(value);
        calendar.set(Calendar.HOUR_OF_DAY, 6);
        calendar.set(Calendar.MINUTE, 0);
        calendar.set(Calendar.SECOND, 0);
        calendar.set(Calendar.MILLISECOND, 0);
        return calendar.getTimeInMillis();
    }
}
