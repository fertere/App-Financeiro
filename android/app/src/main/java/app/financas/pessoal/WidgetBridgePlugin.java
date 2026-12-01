package app.financas.pessoal;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Recebe do app (JS) o texto do widget, salva e redesenha os widgets na tela inicial. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        getContext()
            .getSharedPreferences(FinancasWidget.PREFS, android.content.Context.MODE_PRIVATE)
            .edit()
            .putString("title", call.getString("title", "Sobra do mês"))
            .putString("value", call.getString("value", "—"))
            .putString("sub", call.getString("sub", ""))
            .putBoolean("negative", Boolean.TRUE.equals(call.getBoolean("negative", false)))
            .apply();
        FinancasWidget.updateAll(getContext());
        call.resolve();
    }
}
