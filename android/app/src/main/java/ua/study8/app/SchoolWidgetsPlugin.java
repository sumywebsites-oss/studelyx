package ua.study8.app;

import android.content.Context;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SchoolWidgets")
public class SchoolWidgetsPlugin extends Plugin {
    static final String OPEN_SCHEDULE = "ua.study8.app.WIDGET_SCHEDULE";

    @PluginMethod
    public void pin(PluginCall call) {
        String kind = call.getString("kind", "");
        if (!"countdown".equals(kind) && !"schedule".equals(kind)) { call.reject("Unknown widget"); return; }
        getActivity().runOnUiThread(() -> {
            AppWidgetManager manager = AppWidgetManager.getInstance(getContext());
            ComponentName provider = new ComponentName(getContext(), "schedule".equals(kind) ? ScheduleWidgetProvider.class : SchoolWidgetProvider.class);
            JSObject response = new JSObject();
            try { response.put("requested", manager.isRequestPinAppWidgetSupported() && manager.requestPinAppWidget(provider, null, null)); }
            catch (IllegalStateException error) { response.put("requested", false); }
            call.resolve(response);
        });
    }

    @PluginMethod
    public void sync(PluginCall call) {
        JSObject data = call.getObject("snapshot");
        getContext().getSharedPreferences("school-widgets", Context.MODE_PRIVATE)
            .edit().putString("snapshot", data == null ? null : data.toString()).apply();
        SchoolWidgetProvider.refresh(getContext());
        call.resolve();
    }

    @PluginMethod
    public void consumeScheduleTap(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            Intent intent = getActivity().getIntent();
            boolean open = intent != null && OPEN_SCHEDULE.equals(intent.getAction());
            if (open) intent.setAction(Intent.ACTION_MAIN);
            JSObject result = new JSObject();
            result.put("open", open);
            call.resolve(result);
        });
    }
}
