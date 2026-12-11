package ua.study8.app;

import android.content.Intent;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "StudyFlowBrowser")
public class StudyFlowBrowserPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url", "").trim();
        if (!(url.startsWith("http://") || url.startsWith("https://"))) {
            call.reject("Некорректная ссылка");
            return;
        }
        Intent intent = new Intent(getContext(), StudyFlowBrowserActivity.class)
            .putExtra("url", url)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }
}
