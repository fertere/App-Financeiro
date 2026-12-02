package app.financas.pessoal;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin local: o app envia a sobra do mês para o widget da tela inicial.
        registerPlugin(WidgetBridgePlugin.class);
        setIntent(fromShare(getIntent()));
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(fromShare(intent));
    }

    /**
     * "Compartilhar → Finanças" (ACTION_SEND de texto) vira o deep link financas://lancar?texto=...,
     * que o app web já trata (appUrlOpen / getLaunchUrl do @capacitor/app).
     */
    private static Intent fromShare(Intent in) {
        if (in == null || !Intent.ACTION_SEND.equals(in.getAction())) return in;
        CharSequence text = in.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (text == null) return in;
        Uri uri = new Uri.Builder().scheme("financas").authority("lancar").appendQueryParameter("texto", text.toString()).build();
        Intent out = new Intent(Intent.ACTION_VIEW, uri);
        out.setPackage(in.getPackage());
        return out;
    }
}
