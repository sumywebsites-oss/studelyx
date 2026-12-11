package ua.study8.app;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.webkit.CookieManager;
import android.webkit.URLUtil;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "StudyFlowDownloads")
public class StudyFlowDownloadsPlugin extends Plugin {
    private static final String PREFS = "studyflow-downloads";
    private static final String IDS = "download-ids";

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url", "").trim();
        if (!(url.startsWith("http://") || url.startsWith("https://"))) {
            call.reject("Укажите прямую http(s)-ссылку на файл");
            return;
        }
        try {
            long id = enqueue(getContext(), url, call.getString("userAgent", "StudyFlow"), "", call.getString("mimeType", ""));
            JSObject result = new JSObject();
            result.put("id", id);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Не удалось начать загрузку", error);
        }
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSArray result = new JSArray();
        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        for (long id : storedIds(getContext())) {
            Cursor cursor = null;
            try {
                cursor = manager.query(new DownloadManager.Query().setFilterById(id));
                if (cursor == null || !cursor.moveToFirst()) continue;
                long total = valueLong(cursor, DownloadManager.COLUMN_TOTAL_SIZE_BYTES);
                long received = valueLong(cursor, DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR);
                int status = valueInt(cursor, DownloadManager.COLUMN_STATUS);
                JSObject item = new JSObject();
                item.put("id", id);
                item.put("title", valueString(cursor, DownloadManager.COLUMN_TITLE));
                item.put("description", valueString(cursor, DownloadManager.COLUMN_DESCRIPTION));
                item.put("mimeType", valueString(cursor, DownloadManager.COLUMN_MEDIA_TYPE));
                item.put("localUri", valueString(cursor, DownloadManager.COLUMN_LOCAL_URI));
                item.put("totalBytes", total);
                item.put("receivedBytes", received);
                item.put("progress", total > 0 ? Math.max(0, Math.min(100, Math.round(received * 100f / total))) : 0);
                item.put("status", statusName(status));
                item.put("reason", valueInt(cursor, DownloadManager.COLUMN_REASON));
                result.put(item);
            } catch (Exception ignored) {
            } finally {
                if (cursor != null) cursor.close();
            }
        }
        JSObject response = new JSObject();
        response.put("downloads", result);
        call.resolve(response);
    }

    @PluginMethod
    public void open(PluginCall call) {
        long id = call.getLong("id", -1L);
        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        Uri uri = manager.getUriForDownloadedFile(id);
        if (uri == null) {
            call.reject("Файл ещё не загружен или был удалён");
            return;
        }
        String mime = manager.getMimeTypeForDownloadedFile(id);
        Intent intent = new Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, mime == null ? "*/*" : mime)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            Intent fallback = new Intent(Intent.ACTION_VIEW, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getContext().startActivity(fallback); call.resolve(); }
            catch (Exception second) { call.reject("На устройстве нет приложения для этого файла", second); }
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        long id = call.getLong("id", -1L);
        DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        manager.remove(id);
        List<Long> ids = storedIds(getContext());
        ids.remove(id);
        saveIds(getContext(), ids);
        call.resolve();
    }

    static long enqueue(Context context, String url, String userAgent, String contentDisposition, String mimeType) {
        String fileName = URLUtil.guessFileName(url, contentDisposition, mimeType);
        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
            .setTitle(fileName)
            .setDescription("StudyFlow")
            .setAllowedOverMetered(true)
            .setAllowedOverRoaming(true)
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
        if (mimeType != null && !mimeType.isEmpty()) request.setMimeType(mimeType);
        if (userAgent != null && !userAgent.isEmpty()) request.addRequestHeader("User-Agent", userAgent);
        String cookies = CookieManager.getInstance().getCookie(url);
        if (cookies != null && !cookies.isEmpty()) request.addRequestHeader("Cookie", cookies);
        request.addRequestHeader("Referer", origin(url));
        DownloadManager manager = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
        long id = manager.enqueue(request);
        List<Long> ids = storedIds(context);
        if (!ids.contains(id)) ids.add(0, id);
        saveIds(context, ids);
        return id;
    }

    private static String origin(String value) {
        try {
            Uri uri = Uri.parse(value);
            return uri.getScheme() + "://" + uri.getAuthority() + "/";
        } catch (Exception ignored) { return value; }
    }

    private static List<Long> storedIds(Context context) {
        List<Long> result = new ArrayList<>();
        try {
            JSONArray array = new JSONArray(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(IDS, "[]"));
            for (int index = 0; index < array.length(); index += 1) result.add(array.getLong(index));
        } catch (Exception ignored) { }
        return result;
    }

    private static void saveIds(Context context, List<Long> ids) {
        JSONArray array = new JSONArray();
        for (long id : ids) array.put(id);
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(IDS, array.toString()).apply();
    }

    private static String statusName(int value) {
        if (value == DownloadManager.STATUS_PENDING) return "pending";
        if (value == DownloadManager.STATUS_RUNNING) return "running";
        if (value == DownloadManager.STATUS_PAUSED) return "paused";
        if (value == DownloadManager.STATUS_SUCCESSFUL) return "successful";
        return "failed";
    }

    private static int valueInt(Cursor cursor, String column) {
        int index = cursor.getColumnIndex(column);
        return index < 0 ? 0 : cursor.getInt(index);
    }

    private static long valueLong(Cursor cursor, String column) {
        int index = cursor.getColumnIndex(column);
        return index < 0 ? 0 : cursor.getLong(index);
    }

    private static String valueString(Cursor cursor, String column) {
        int index = cursor.getColumnIndex(column);
        return index < 0 || cursor.isNull(index) ? "" : cursor.getString(index);
    }
}
