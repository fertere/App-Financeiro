package app.financas.pessoal;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;

/**
 * Widget da tela inicial: sobra prevista do mês + botão de lançar gasto.
 * Os textos chegam prontos do app (WidgetBridgePlugin); aqui só desenha.
 */
public class FinancasWidget extends AppWidgetProvider {
    static final String PREFS = "financas_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, build(context));
    }

    static void updateAll(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, FinancasWidget.class));
        for (int id : ids) m.updateAppWidget(id, build(context));
    }

    private static RemoteViews build(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_financas);
        v.setTextViewText(R.id.widget_title, p.getString("title", "Sobra do mês"));
        v.setTextViewText(R.id.widget_value, p.getString("value", "Abra o app"));
        v.setTextViewText(R.id.widget_sub, p.getString("sub", ""));
        v.setTextColor(R.id.widget_value, p.getBoolean("negative", false) ? 0xFFFCA5A5 : 0xFFFFFFFF);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent open = new Intent(context, MainActivity.class);
        v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0, open, flags));

        Intent add = new Intent(Intent.ACTION_VIEW, Uri.parse("financas://lancar"), context, MainActivity.class);
        v.setOnClickPendingIntent(R.id.widget_add, PendingIntent.getActivity(context, 1, add, flags));
        return v;
    }
}
