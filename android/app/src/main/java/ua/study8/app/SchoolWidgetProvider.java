package ua.study8.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.Locale;

public class SchoolWidgetProvider extends AppWidgetProvider {
    private static final String REFRESH = "ua.study8.app.WIDGET_REFRESH";

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) { refresh(context); }
    @Override public void onDisabled(Context context) { refresh(context); }
    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) { refresh(context); }
    @Override public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (REFRESH.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action) ||
            Intent.ACTION_TIMEZONE_CHANGED.equals(action) || Intent.ACTION_DATE_CHANGED.equals(action) ||
            Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) refresh(context);
        else super.onReceive(context, intent);
    }

    private static long instant(LocalDate day, String time, ZoneId zone) {
        return day.atTime(LocalTime.parse(time)).atZone(zone).toInstant().toEpochMilli();
    }

    static synchronized void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] clocks = manager.getAppWidgetIds(new ComponentName(context, SchoolWidgetProvider.class));
        int[] schedules = manager.getAppWidgetIds(new ComponentName(context, ScheduleWidgetProvider.class));
        PendingIntent wake = PendingIntent.getBroadcast(context, 9102,
            new Intent(context, SchoolWidgetProvider.class).setAction(REFRESH), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        AlarmManager alarms = (AlarmManager)context.getSystemService(Context.ALARM_SERVICE);
        if (clocks.length + schedules.length == 0) { alarms.cancel(wake); return; }
        JSONObject snapshot = null;
        try {
            String saved = context.getSharedPreferences("school-widgets", Context.MODE_PRIVATE).getString("snapshot", null);
            if (saved != null) snapshot = new JSONObject(saved);
        } catch (JSONException ignored) { }
        ZoneId zone = ZoneId.systemDefault();
        LocalDate today = LocalDate.now(zone);
        long now = System.currentTimeMillis();
        Locale locale = snapshot == null ? Locale.getDefault() : Locale.forLanguageTag(snapshot.optString("language", Locale.getDefault().getLanguage()));
        Configuration config = new Configuration(context.getResources().getConfiguration());
        config.setLocale(locale);
        Context labels = context.createConfigurationContext(config);
        JSONObject days = snapshot == null ? null : snapshot.optJSONObject("days");
        boolean valid = days != null && today.toString().compareTo(snapshot.optString("through")) <= 0;
        JSONObject next = null;
        JSONArray displayRows = null;
        LocalDate displayDate = today;
        int first = 0;
        long target = 0;
        boolean current = false;
        String caption = labels.getString(valid ? R.string.widget_empty : R.string.widget_open);
        if (valid) {
            for (LocalDate date = today; next == null && date.toString().compareTo(snapshot.optString("through")) <= 0; date = date.plusDays(1)) {
                JSONArray rows = days.optJSONArray(date.toString());
                if (rows == null) continue;
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject row = rows.optJSONObject(i);
                    if (row == null) continue;
                    long start = instant(date, row.optString("start"), zone);
                    long end = instant(date, row.optString("end"), zone);
                    if (end <= now) continue;
                    current = start <= now;
                    next = row; target = current ? end : start;
                    displayRows = rows; displayDate = date; first = i;
                    caption = labels.getString(current ? R.string.widget_lesson_ends : date.equals(today) && i > 0 ? R.string.widget_break_ends : R.string.widget_lesson_starts);
                    break;
                }
            }
        }
        Intent launch = new Intent(context, MainActivity.class).setAction(SchoolWidgetsPlugin.OPEN_SCHEDULE)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 9101, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (clocks.length > 0) {
            RemoteViews clock = new RemoteViews(context.getPackageName(), R.layout.widget_countdown);
            clock.setOnClickPendingIntent(R.id.widget_root, tap);
            clock.setTextViewText(R.id.widget_caption, caption);
            clock.setTextViewText(R.id.widget_subject, next == null ? "" : next.optString("title"));
            clock.setViewVisibility(R.id.widget_timer, next == null ? View.GONE : View.VISIBLE);
            clock.setChronometerCountDown(R.id.widget_timer, true);
            clock.setChronometer(R.id.widget_timer, SystemClock.elapsedRealtime() + Math.max(0, target - now), null, next != null);
            manager.updateAppWidget(clocks, clock);
        }
        for (int id : schedules) {
            RemoteViews table = new RemoteViews(context.getPackageName(), R.layout.widget_schedule);
            table.setOnClickPendingIntent(R.id.widget_root, tap);
            table.setTextViewText(R.id.widget_caption, labels.getString(R.string.widget_schedule_name));
            table.setTextViewText(R.id.widget_date, displayDate.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(locale)));
            table.removeAllViews(R.id.widget_rows);
            int capacity = Math.min(8, Math.max(2, (manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 160) - 60) / 25));
            int count = displayRows == null ? 0 : Math.min(displayRows.length() - first, capacity);
            for (int i = 0; i < count; i++) {
                JSONObject row = displayRows.optJSONObject(first+i);
                RemoteViews item = new RemoteViews(context.getPackageName(), R.layout.widget_lesson_row);
                item.setTextViewText(R.id.widget_time, row.optString("start"));
                String room = row.optString("room");
                item.setTextViewText(R.id.widget_subject, row.optString("title") + (room.isEmpty() ? "" : " · " + room));
                if (i == 0 && current) item.setTextColor(R.id.widget_subject, 0xffa8c7ff);
                table.addView(R.id.widget_rows, item);
            }
            int remaining = displayRows == null ? 0 : displayRows.length() - first - count;
            table.setTextViewText(R.id.widget_more, count == 0 ? caption : remaining > 0 ? "+" + remaining : "");
            table.setViewVisibility(R.id.widget_more, count == 0 || remaining > 0 ? View.VISIBLE : View.GONE);
            manager.updateAppWidget(id, table);
        }
        long midnight = today.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli();
        long boundary = target > now ? Math.min(target, midnight) : midnight;
        if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
            try { alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, boundary, wake); return; }
            catch (SecurityException ignored) { }
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, boundary, wake);
    }
}
