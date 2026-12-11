package ua.study8.app;

import android.annotation.SuppressLint;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.DownloadListener;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;

public class StudyFlowBrowserActivity extends AppCompatActivity {
    private WebView webView;
    private EditText address;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(20, 29, 45));
        getWindow().setNavigationBarColor(Color.rgb(20, 29, 45));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(16, 23, 35));

        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(6), dp(5), dp(6), dp(5));
        toolbar.setBackgroundColor(Color.rgb(29, 39, 55));

        Button back = toolButton("‹");
        Button forward = toolButton("›");
        Button reload = toolButton("↻");
        Button close = toolButton("×");
        address = new EditText(this);
        address.setSingleLine(true);
        address.setTextColor(Color.WHITE);
        address.setHintTextColor(Color.rgb(150, 163, 183));
        address.setTextSize(13);
        address.setBackgroundColor(Color.rgb(20, 29, 45));
        address.setPadding(dp(12), 0, dp(12), 0);
        address.setLayoutParams(new LinearLayout.LayoutParams(0, dp(42), 1));
        toolbar.addView(back); toolbar.addView(forward); toolbar.addView(reload); toolbar.addView(address); toolbar.addView(close);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.WHITE);
        webView.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setSupportZoom(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setUserAgentString(settings.getUserAgentString() + " StudyFlow/1.4");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) { address.setText(url); }
            @Override public void onPageFinished(WebView view, String url) { address.setText(url); }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (isDownload(url)) {
                    startDownload(url, settings.getUserAgentString(), "", mimeFor(url));
                    return true;
                }
                String scheme = request.getUrl().getScheme();
                if ("http".equals(scheme) || "https".equals(scheme)) return false;
                try { startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, request.getUrl())); }
                catch (Exception ignored) { }
                return true;
            }
        });
        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) ->
            startDownload(url, userAgent, contentDisposition, mimeType));

        back.setOnClickListener(view -> { if (webView.canGoBack()) webView.goBack(); else finish(); });
        forward.setOnClickListener(view -> { if (webView.canGoForward()) webView.goForward(); });
        reload.setOnClickListener(view -> webView.reload());
        close.setOnClickListener(view -> finish());
        address.setOnEditorActionListener((view, actionId, event) -> {
            String value = address.getText().toString().trim();
            if (!value.startsWith("http://") && !value.startsWith("https://")) value = "https://" + value;
            webView.loadUrl(value);
            address.clearFocus();
            return true;
        });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() { if (webView.canGoBack()) webView.goBack(); else finish(); }
        });

        root.addView(toolbar);
        root.addView(webView);
        setContentView(root);
        String url = getIntent().getStringExtra("url");
        webView.loadUrl(url == null ? "https://pidruchnyk.com.ua/" : url);
    }

    private void startDownload(String url, String userAgent, String contentDisposition, String mimeType) {
        try {
            StudyFlowDownloadsPlugin.enqueue(this, url, userAgent, contentDisposition, mimeType);
            Toast.makeText(this, "Загрузка добавлена в StudyFlow", Toast.LENGTH_LONG).show();
        } catch (Exception error) {
            Toast.makeText(this, "Не удалось скачать файл", Toast.LENGTH_LONG).show();
        }
    }

    private boolean isDownload(String value) {
        String path = Uri.parse(value).getPath();
        if (path == null) return false;
        String lower = path.toLowerCase();
        return lower.endsWith(".pdf") || lower.endsWith(".zip") || lower.endsWith(".rar") || lower.endsWith(".epub") || lower.endsWith(".doc") || lower.endsWith(".docx");
    }

    private String mimeFor(String value) {
        String lower = value.toLowerCase();
        if (lower.contains(".pdf")) return "application/pdf";
        if (lower.contains(".zip")) return "application/zip";
        if (lower.contains(".rar")) return "application/vnd.rar";
        if (lower.contains(".epub")) return "application/epub+zip";
        return "application/octet-stream";
    }

    private Button toolButton(String text) {
        Button button = new Button(this);
        button.setText(text);
        button.setTextColor(Color.WHITE);
        button.setTextSize(23);
        button.setGravity(Gravity.CENTER);
        button.setBackgroundColor(Color.TRANSPARENT);
        button.setMinWidth(0); button.setMinimumWidth(0); button.setPadding(0, 0, 0, 0);
        button.setLayoutParams(new LinearLayout.LayoutParams(dp(40), dp(42)));
        return button;
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
        }
        super.onDestroy();
    }
}
