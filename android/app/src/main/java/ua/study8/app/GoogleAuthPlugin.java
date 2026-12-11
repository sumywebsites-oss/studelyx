package ua.study8.app;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.CancellationSignal;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import androidx.credentials.*;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.Locale;

@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {
    @PluginMethod
    public void signIn(PluginCall call) {
        int id = getContext().getResources().getIdentifier("default_web_client_id", "string", getContext().getPackageName());
        String client = id == 0 ? call.getString("serverClientId", "") : getContext().getString(id);
        String nonce = call.getString("nonce", "");
        if (client.isEmpty() || nonce.isEmpty()) { call.reject("Google client configuration is missing", "GOOGLE_CONFIG"); return; }
        getActivity().runOnUiThread(() -> request(call, client, nonce, false));
    }

    private void request(PluginCall call, String client, String nonce, boolean chooseAgain) {
        GetCredentialRequest.Builder request = new GetCredentialRequest.Builder();
        if (chooseAgain) {
            request.addCredentialOption(new GetGoogleIdOption.Builder().setServerClientId(client)
                .setFilterByAuthorizedAccounts(false).setAutoSelectEnabled(false).setNonce(nonce).build());
        } else {
            request.addCredentialOption(new GetSignInWithGoogleOption.Builder(client).setNonce(nonce).build());
        }
        CredentialManager.create(getActivity()).getCredentialAsync(getActivity(), request.build(), new CancellationSignal(),
            ContextCompat.getMainExecutor(getActivity()), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override public void onResult(GetCredentialResponse result) {
                    Credential credential = result.getCredential();
                    if (!(credential instanceof CustomCredential) || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                        call.reject("Unexpected Google credential", "GOOGLE_CREDENTIAL"); return;
                    }
                    try {
                        GoogleIdTokenCredential google = GoogleIdTokenCredential.createFrom(((CustomCredential) credential).getData());
                        JSObject response = new JSObject();
                        response.put("idToken", google.getIdToken());
                        call.resolve(response);
                    } catch (Exception error) { call.reject("Invalid Google credential", "GOOGLE_CREDENTIAL"); }
                }
                @Override public void onError(GetCredentialException error) {
                    String detail = String.valueOf(error.getMessage()).toLowerCase(Locale.ROOT);
                    if (detail.contains("reauth") || error instanceof NoCredentialException) {
                        recover(call, client, nonce, chooseAgain);
                    } else if (error instanceof GetCredentialCancellationException) {
                        call.reject("Google sign-in cancelled", "GOOGLE_CANCELLED");
                    } else if (detail.contains("developer") || detail.contains("configuration") || detail.contains("28444")) {
                        call.reject("Google OAuth configuration", "GOOGLE_CONFIG");
                    } else { call.reject("Google sign-in unavailable", "GOOGLE_UNAVAILABLE"); }
                }
            });
    }

    private void recover(PluginCall call, String client, String nonce, boolean triedChooser) {
        if (getActivity() == null || getActivity().isFinishing() || getActivity().isDestroyed()) {
            call.reject("Google account needs attention", "GOOGLE_REAUTH"); return;
        }
        AlertDialog.Builder dialog = new AlertDialog.Builder(getActivity())
            .setTitle(R.string.google_reauth_title).setMessage(R.string.google_reauth_hint)
            .setNegativeButton(android.R.string.cancel, (d, w) -> call.reject("Google sign-in cancelled", "GOOGLE_CANCELLED"))
            .setOnCancelListener(d -> call.reject("Google sign-in cancelled", "GOOGLE_CANCELLED"))
            .setPositiveButton(R.string.google_accounts, (d, w) -> {
                try { getActivity().startActivity(new Intent(Settings.ACTION_SYNC_SETTINGS)); }
                catch (ActivityNotFoundException ignored) { }
                call.reject("Retry after verifying your account", "GOOGLE_REAUTH");
            });
        if (!triedChooser) dialog.setNeutralButton(R.string.google_choose_account, (d, w) -> request(call, client, nonce, true));
        dialog.show();
    }
}
