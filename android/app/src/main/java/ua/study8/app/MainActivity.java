package ua.study8.app;

import android.os.Bundle;
import android.content.Intent;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GoogleAuthPlugin.class);
        registerPlugin(SchoolWidgetsPlugin.class);
        registerPlugin(LessonCountdownPlugin.class);
        registerPlugin(LessonCallPushPlugin.class);
        registerPlugin(StudyFlowBrowserPlugin.class);
        registerPlugin(StudyFlowDownloadsPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        setIntent(intent);
        super.onNewIntent(intent);
        if (SchoolWidgetsPlugin.OPEN_SCHEDULE.equals(intent.getAction()) && getBridge() != null) {
            getBridge().triggerWindowJSEvent("studelyx:widget-tap");
        }
    }
}
