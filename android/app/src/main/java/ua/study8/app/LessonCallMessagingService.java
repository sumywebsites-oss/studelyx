package ua.study8.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Collections;
import java.util.Map;
import java.util.Set;

public class LessonCallMessagingService extends FirebaseMessagingService {
    @Override public void onMessageReceived(RemoteMessage message) {
        Map<String,String> data=message.getData();
        SharedPreferences prefs=getSharedPreferences("lesson-call-push",Context.MODE_PRIVATE);
        String uid=prefs.getString("uid",""), binding=prefs.getString("binding","");
        String id=data.get("id");
        Set<String> next = LessonCallSignal.accept(data, uid, binding,
            prefs.getStringSet("recent", Collections.emptySet()), System.currentTimeMillis());
        if (next == null || id.equals(prefs.getString("last",""))) return;
        if (Build.VERSION.SDK_INT>=33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager=getSystemService(NotificationManager.class);
        String lang=prefs.getString("language","uk");
        String body="ru".equals(lang)?"Кажется, тебя вызывают на уроке.":"en".equals(lang)?"You may have been called on in class.":"Схоже, тебе викликають на уроці.";
        String channel="studelyx-lesson-calls";
        manager.createNotificationChannel(new NotificationChannel(channel,"Studelyx · Teams",NotificationManager.IMPORTANCE_HIGH));
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        manager.notify(id,1,new Notification.Builder(this,channel).setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("Studelyx · Teams").setContentText(body).setContentIntent(open)
            .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).setOnlyAlertOnce(true).build());
        prefs.edit().putStringSet("recent",next).remove("last").apply();
    }
}
