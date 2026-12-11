package ua.study8.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class LessonCountdownReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        LessonCountdownPlugin.createChannel(context, "До следующего урока");
        LessonCountdownPlugin.showNotification(
            context,
            intent.getStringExtra("title"),
            intent.getStringExtra("body"),
            intent.getLongExtra("startAt", 0),
            intent.getStringExtra("countdownLabel")
        );
    }
}
