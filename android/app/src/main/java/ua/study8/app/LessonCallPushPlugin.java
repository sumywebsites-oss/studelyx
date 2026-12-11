package ua.study8.app;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.messaging.FirebaseMessaging;

@CapacitorPlugin(name="LessonCallPush")
public class LessonCallPushPlugin extends Plugin {
    @PluginMethod public void token(PluginCall call) {
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (!task.isSuccessful()) { call.reject("push-token-unavailable"); return; }
            JSObject data = new JSObject();
            data.put("token", task.getResult());
            call.resolve(data);
        });
    }

    @PluginMethod public void configure(PluginCall call) {
        String uid = call.getString("uid", "");
        String id = call.getString("binding", "");
        String language = call.getString("language", "uk");
        if (!uid.isEmpty() && (!uid.matches("[-\\w]{1,128}") || !id.matches("[a-fA-F0-9-]{36}"))) {
            call.reject("invalid-binding"); return;
        }
        getContext().getSharedPreferences("lesson-call-push", Context.MODE_PRIVATE)
          .edit().putString("uid", uid).putString("binding", id).putString("language", language).apply();
        call.resolve();
    }
}
