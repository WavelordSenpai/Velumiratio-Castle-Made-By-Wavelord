package com.wavelord.velumiratio;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Outline;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.DisplayMetrics;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;

public class FloatingBuddy {
    public interface ServiceHost {
        void onExitOverlay();
    }

    private static final String PREFS = "velumiratio_overlay_prefs";
    private static final String KEY_X = "bubble_x";
    private static final String KEY_Y = "bubble_y";
    private static final String AI_CHAT_URL =
            "https://velumiratio-castle.netlify.app/.netlify/functions/gemini";

    private static final int DRAG_THRESHOLD_PX = 12;
    private static final long JUST_DRAGGED_COOLDOWN_MS = 250L;
    private static final int COLOR_CARD_BG = Color.parseColor("#1C1C22");
    private static final int COLOR_CARD_STROKE = Color.parseColor("#33333C");
    private static final int COLOR_INPUT_BG = Color.parseColor("#2A2A33");
    private static final int COLOR_HINT = Color.parseColor("#B5B5C2");
    private static final int COLOR_BUBBLE_ACCENT = Color.parseColor("#8A6818");

    private final Context ctx;
    private final ServiceHost host;
    private final WindowManager wm;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final SharedPreferences prefs;

    private ImageView bubbleView;
    private WindowManager.LayoutParams bubbleParams;
    private LinearLayout menuView;
    private LinearLayout chatView;
    private LinearLayout chatList;
    private ScrollView chatScroll;
    private EditText chatInput;

    private final ArrayList<JSONObject> history = new ArrayList<>();
    private String currentMode = "app";
    private SpeechRecognizer speechRecognizer;
    private long lastDragEndMs = 0L;

    public FloatingBuddy(Context ctx, ServiceHost host) {
        this.ctx = ctx;
        this.host = host;
        this.wm = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE);
        this.prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                v,
                ctx.getResources().getDisplayMetrics()
        ));
    }

    private DisplayMetrics getMetrics() {
        DisplayMetrics dm = new DisplayMetrics();
        if (wm != null && wm.getDefaultDisplay() != null) {
            wm.getDefaultDisplay().getRealMetrics(dm);
        } else {
            dm = ctx.getResources().getDisplayMetrics();
        }
        return dm;
    }

    private int overlayType() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
    }

    @SuppressLint("ClickableViewAccessibility")
    public void show() {
        if (bubbleView != null || wm == null) return;

        int size = dp(60);
        bubbleView = new ImageView(ctx);
        bubbleView.setImageResource(R.mipmap.ic_launcher);
        bubbleView.setScaleType(ImageView.ScaleType.CENTER_CROP);
        bubbleView.setClipToOutline(true);
        bubbleView.setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                outline.setOval(0, 0, view.getWidth(), view.getHeight());
            }
        });
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            bubbleView.setElevation(dp(8));
        }

        bubbleParams = new WindowManager.LayoutParams(
                size,
                size,
                overlayType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT
        );
        bubbleParams.gravity = Gravity.TOP | Gravity.START;
        bubbleParams.x = prefs.getInt(KEY_X, dp(16));
        bubbleParams.y = prefs.getInt(KEY_Y, dp(220));
        clampPosition();

        bubbleView.setOnTouchListener(new View.OnTouchListener() {
            float startRawX;
            float startRawY;
            int startX;
            int startY;
            boolean moved;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        startRawX = event.getRawX();
                        startRawY = event.getRawY();
                        startX = bubbleParams.x;
                        startY = bubbleParams.y;
                        moved = false;
                        return true;

                    case MotionEvent.ACTION_MOVE:
                        float dx = event.getRawX() - startRawX;
                        float dy = event.getRawY() - startRawY;
                        if (Math.abs(dx) > DRAG_THRESHOLD_PX || Math.abs(dy) > DRAG_THRESHOLD_PX) {
                            moved = true;
                        }
                        bubbleParams.x = startX + Math.round(dx);
                        bubbleParams.y = startY + Math.round(dy);
                        clampPosition();
                        try {
                            wm.updateViewLayout(bubbleView, bubbleParams);
                        } catch (Exception ignored) {
                        }
                        return true;

                    case MotionEvent.ACTION_UP:
                        if (!moved) {
                            if (System.currentTimeMillis() - lastDragEndMs >= JUST_DRAGGED_COOLDOWN_MS) {
                                toggleMenu();
                            }
                        } else {
                            lastDragEndMs = System.currentTimeMillis();
                            DisplayMetrics dm = getMetrics();
                            int maxX = Math.max(0, dm.widthPixels - bubbleParams.width);
                            int center = bubbleParams.x + bubbleParams.width / 2;
                            bubbleParams.x = center < dm.widthPixels / 2 ? dp(8) : Math.max(dp(8), maxX - dp(8));
                            clampPosition();
                            savePosition();
                            try {
                                wm.updateViewLayout(bubbleView, bubbleParams);
                            } catch (Exception ignored) {
                            }
                        }
                        return true;

                    default:
                        return false;
                }
            }
        });

        try {
            wm.addView(bubbleView, bubbleParams);
        } catch (Exception e) {
            bubbleView = null;
        }
    }

    private void clampPosition() {
        if (bubbleParams == null) return;
        DisplayMetrics dm = getMetrics();
        int maxX = Math.max(0, dm.widthPixels - bubbleParams.width);
        int maxY = Math.max(0, dm.heightPixels - bubbleParams.height);
        bubbleParams.x = Math.max(0, Math.min(maxX, bubbleParams.x));
        bubbleParams.y = Math.max(dp(24), Math.min(maxY, bubbleParams.y));
    }

    private void savePosition() {
        if (bubbleParams == null) return;
        prefs.edit().putInt(KEY_X, bubbleParams.x).putInt(KEY_Y, bubbleParams.y).apply();
    }

    private void toggleMenu() {
        if (chatView != null) {
            hideChat();
            return;
        }
        if (menuView != null) {
            hideMenu();
        } else {
            showMenu();
        }
    }

    private GradientDrawable cardBg(int fill, int radiusDp, int strokeColor, int strokeDp) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(radiusDp));
        if (strokeDp > 0) {
            d.setStroke(dp(strokeDp), strokeColor);
        }
        return d;
    }

    private void showMenu() {
        if (menuView != null || wm == null) return;
        DisplayMetrics dm = getMetrics();
        int width = Math.min(Math.max(dp(260), dm.widthPixels - dp(24)), dp(560));

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                width,
                WindowManager.LayoutParams.WRAP_CONTENT,
                overlayType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
                PixelFormat.TRANSLUCENT
        );
        lp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        lp.y = dp(84);

        menuView = new LinearLayout(ctx);
        menuView.setOrientation(LinearLayout.VERTICAL);
        menuView.setPadding(28, 28, 28, 28);
        menuView.setBackground(cardBg(COLOR_CARD_BG, 18, COLOR_CARD_STROKE, 1));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            menuView.setElevation(dp(14));
        }
        menuView.setOnTouchListener((v, event) -> {
            if (event.getAction() == MotionEvent.ACTION_OUTSIDE) {
                hideMenu();
                return true;
            }
            return false;
        });

        LinearLayout header = new LinearLayout(ctx);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        TextView title = new TextView(ctx);
        title.setText("Velumiratio's Castle Buddy");
        title.setTextColor(Color.WHITE);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        title.setTypeface(null, Typeface.BOLD);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                1f
        );
        header.addView(title, titleLp);

        TextView closeBtn = new TextView(ctx);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.WHITE);
        closeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        closeBtn.setPadding(dp(8), dp(4), dp(4), dp(4));
        closeBtn.setOnClickListener(v -> hideMenu());
        header.addView(closeBtn);
        menuView.addView(header);

        menuView.addView(buildMenuButton("Return to App", v -> returnToApp()));
        menuView.addView(buildMenuButton("Talk to AI", v -> {
            hideMenu();
            showChat();
        }));
        menuView.addView(buildMenuButton("Exit App", v -> exitApp()));

        try {
            wm.addView(menuView, lp);
        } catch (Exception e) {
            menuView = null;
        }
    }

    private TextView buildMenuButton(String label, View.OnClickListener listener) {
        TextView btn = new TextView(ctx);
        btn.setText(label);
        btn.setTextColor(Color.WHITE);
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        btn.setTypeface(null, Typeface.BOLD);
        btn.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        btn.setBackgroundColor(Color.TRANSPARENT);
        btn.setPadding(dp(8), 28, dp(8), 28);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        lp.topMargin = dp(8);
        btn.setLayoutParams(lp);
        btn.setOnClickListener(listener);
        return btn;
    }

    private void showChat() {
        if (chatView != null || wm == null) return;
        DisplayMetrics dm = getMetrics();
        int width = Math.min(Math.max(dp(280), dm.widthPixels - dp(24)), dp(560));

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                width,
                WindowManager.LayoutParams.WRAP_CONTENT,
                overlayType(),
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                        | WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
                PixelFormat.TRANSLUCENT
        );
        lp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        lp.y = dp(84);
        lp.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                | WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE;

        chatView = new LinearLayout(ctx);
        chatView.setOrientation(LinearLayout.VERTICAL);
        chatView.setPadding(24, 24, 24, 24);
        chatView.setBackground(cardBg(COLOR_CARD_BG, 18, COLOR_CARD_STROKE, 1));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            chatView.setElevation(dp(14));
        }
        chatView.setOnTouchListener((v, event) -> {
            if (event.getAction() == MotionEvent.ACTION_OUTSIDE) {
                hideChat();
                return true;
            }
            return false;
        });

        LinearLayout header = new LinearLayout(ctx);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        TextView back = new TextView(ctx);
        back.setText("← ");
        back.setTextColor(Color.WHITE);
        back.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        back.setPadding(dp(4), dp(4), dp(6), dp(4));
        back.setOnClickListener(v -> {
            hideChat();
            showMenu();
        });
        header.addView(back);

        TextView title = new TextView(ctx);
        title.setText("Velumiratio's Castle Buddy - Talk to AI");
        title.setTextColor(Color.WHITE);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        title.setTypeface(null, Typeface.BOLD);
        LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                1f
        );
        header.addView(title, titleLp);

        TextView close = new TextView(ctx);
        close.setText("✕");
        close.setTextColor(Color.WHITE);
        close.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        close.setPadding(dp(8), dp(4), dp(4), dp(4));
        close.setOnClickListener(v -> hideChat());
        header.addView(close);
        chatView.addView(header);

        // 2-Mode Toggle: [App Guide | Free Talk] (switching keeps history)
        LinearLayout modeRow = new LinearLayout(ctx);
        modeRow.setOrientation(LinearLayout.HORIZONTAL);
        modeRow.setPadding(dp(2), dp(2), dp(2), dp(2));
        modeRow.setBackground(cardBg(Color.parseColor("#141418"), 10, COLOR_CARD_STROKE, 1));
        LinearLayout.LayoutParams modeRowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        modeRowLp.topMargin = dp(8);

        TextView appModeBtn = new TextView(ctx);
        TextView freeModeBtn = new TextView(ctx);
        Runnable refreshModeStyles = () -> {
            boolean isApp = "app".equals(currentMode);
            appModeBtn.setBackground(cardBg(isApp ? COLOR_BUBBLE_ACCENT : Color.TRANSPARENT, 8, 0, 0));
            appModeBtn.setTextColor(isApp ? Color.WHITE : COLOR_HINT);
            freeModeBtn.setBackground(cardBg(!isApp ? COLOR_BUBBLE_ACCENT : Color.TRANSPARENT, 8, 0, 0));
            freeModeBtn.setTextColor(!isApp ? Color.WHITE : COLOR_HINT);
            if (chatInput != null) {
                chatInput.setHint(isApp ? "Ask about this app..." : "Ask anything...");
            }
        };

        appModeBtn.setText("App Guide");
        appModeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        appModeBtn.setTypeface(null, Typeface.BOLD);
        appModeBtn.setGravity(Gravity.CENTER);
        appModeBtn.setPadding(dp(8), dp(6), dp(8), dp(6));
        appModeBtn.setOnClickListener(v -> {
            currentMode = "app";
            refreshModeStyles.run();
        });

        freeModeBtn.setText("Free Talk");
        freeModeBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        freeModeBtn.setTypeface(null, Typeface.BOLD);
        freeModeBtn.setGravity(Gravity.CENTER);
        freeModeBtn.setPadding(dp(8), dp(6), dp(8), dp(6));
        freeModeBtn.setOnClickListener(v -> {
            currentMode = "general";
            refreshModeStyles.run();
        });

        LinearLayout.LayoutParams halfLp = new LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                1f
        );
        modeRow.addView(appModeBtn, halfLp);
        modeRow.addView(freeModeBtn, new LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                1f
        ));
        refreshModeStyles.run();
        chatView.addView(modeRow, modeRowLp);

        chatScroll = new ScrollView(ctx);
        int maxScrollH = Math.max(dp(140), Math.min(dp(340), Math.round(dm.heightPixels * 0.40f)));
        LinearLayout.LayoutParams scrollLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                maxScrollH
        );
        scrollLp.topMargin = dp(10);
        chatList = new LinearLayout(ctx);
        chatList.setOrientation(LinearLayout.VERTICAL);
        chatScroll.addView(chatList);
        chatView.addView(chatScroll, scrollLp);

        if (history.isEmpty()) {
            addChatBubble("Yo! I'm Velumiratio's Castle Buddy. Ask me anything right here while your app stays collapsed!", false);
        } else {
            for (JSONObject item : history) {
                boolean isMe = "user".equals(item.optString("role"));
                addChatBubble(item.optString("content"), isMe);
            }
        }

        LinearLayout inputRow = new LinearLayout(ctx);
        inputRow.setOrientation(LinearLayout.HORIZONTAL);
        inputRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        rowLp.topMargin = dp(10);

        chatInput = new EditText(ctx);
        chatInput.setHint("Ask Buddy anything...");
        chatInput.setHintTextColor(COLOR_HINT);
        chatInput.setTextColor(Color.WHITE);
        chatInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        chatInput.setSingleLine(true);
        chatInput.setImeOptions(EditorInfo.IME_ACTION_SEND);
        chatInput.setPadding(dp(12), dp(10), dp(12), dp(10));
        chatInput.setBackground(cardBg(COLOR_INPUT_BG, 12, 0, 0));
        chatInput.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_SEND
                    || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER)) {
                doSend();
                return true;
            }
            return false;
        });
        LinearLayout.LayoutParams inputLp = new LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                1f
        );
        inputRow.addView(chatInput, inputLp);

        TextView micBtn = new TextView(ctx);
        micBtn.setText("Mic");
        micBtn.setTextColor(Color.WHITE);
        micBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        micBtn.setTypeface(null, Typeface.BOLD);
        micBtn.setPadding(dp(12), dp(10), dp(12), dp(10));
        micBtn.setBackground(cardBg(COLOR_INPUT_BG, 12, 0, 0));
        LinearLayout.LayoutParams micLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        micLp.leftMargin = dp(6);
        micBtn.setOnClickListener(v -> startOverlayVoice());
        inputRow.addView(micBtn, micLp);

        TextView sendBtn = new TextView(ctx);
        sendBtn.setText("Send");
        sendBtn.setTextColor(Color.WHITE);
        sendBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        sendBtn.setTypeface(null, Typeface.BOLD);
        sendBtn.setPadding(dp(16), dp(10), dp(16), dp(10));
        sendBtn.setBackground(cardBg(COLOR_BUBBLE_ACCENT, 12, 0, 0));
        LinearLayout.LayoutParams sendLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        sendLp.leftMargin = dp(6);
        sendBtn.setOnClickListener(v -> doSend());
        inputRow.addView(sendBtn, sendLp);

        chatView.addView(inputRow, rowLp);

        try {
            wm.addView(chatView, lp);
            chatInput.requestFocus();
            chatInput.postDelayed(() -> {
                try {
                    InputMethodManager imm =
                            (InputMethodManager) ctx.getSystemService(Context.INPUT_METHOD_SERVICE);
                    if (imm != null && chatInput != null) {
                        imm.showSoftInput(chatInput, InputMethodManager.SHOW_IMPLICIT);
                    }
                } catch (Exception ignored) {
                }
            }, 120);
        } catch (Exception e) {
            chatView = null;
        }
    }

    private void doSend() {
        if (chatInput == null) return;
        String q = chatInput.getText().toString().trim();
        if (q.isEmpty()) return;
        chatInput.setText("");
        sendChatQuery(q);
    }

    private TextView addChatBubble(String text, boolean isMe) {
        TextView tv = new TextView(ctx);
        tv.setText(text);
        tv.setTextColor(Color.WHITE);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        tv.setPadding(dp(12), dp(10), dp(12), dp(10));
        tv.setBackground(cardBg(isMe ? COLOR_BUBBLE_ACCENT : COLOR_INPUT_BG, 14, 0, 0));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        lp.gravity = isMe ? Gravity.END : Gravity.START;
        lp.topMargin = dp(6);
        if (chatList != null) {
            chatList.addView(tv, lp);
        }
        if (chatScroll != null) {
            chatScroll.post(() -> chatScroll.fullScroll(View.FOCUS_DOWN));
        }
        return tv;
    }

    private void appendHistory(String role, String content) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("role", role);
            obj.put("content", content);
            history.add(obj);
            while (history.size() > 12) {
                history.remove(0);
            }
        } catch (Exception ignored) {
        }
    }

    private boolean isAdminSecretQuery(String q) {
        String lower = q.toLowerCase(Locale.ROOT);
        return lower.contains("admin pin")
                || lower.contains("admin passcode")
                || lower.contains("admin password")
                || lower.contains("admin_only")
                || lower.contains("api key")
                || lower.contains("gemini_api_key")
                || lower.contains("secret key")
                || lower.contains(".env")
                || (lower.contains("passcode") && lower.contains("what"))
                || (lower.contains("password") && lower.contains("what"))
                || (lower.contains("pin") && lower.contains("admin"));
    }

    private void sendChatQuery(String query) {
        addChatBubble(query, true);
        appendHistory("user", query);

        if (isAdminSecretQuery(query)) {
            String refusal = "That's admin-only.";
            addChatBubble(refusal, false);
            appendHistory("assistant", refusal);
            return;
        }

        TextView thinkingView = addChatBubble("Thinking...", false);
        final boolean[] responded = {false};
        final String modeSnapshot = currentMode;

        Runnable slowNotice = () -> {
            if (!responded[0]) {
                thinkingView.setText("Still thinking...");
            }
        };
        mainHandler.postDelayed(slowNotice, 8000L);

        new Thread(() -> {
            String finalReply = "Could not reach AI right now - check internet and try again.";
            HttpURLConnection conn = null;
            try {
                URL url = new URL(AI_CHAT_URL);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json");

                JSONObject payload = new JSONObject();
                payload.put("message", query);
                payload.put("mode", modeSnapshot);
                JSONArray msgs = new JSONArray();
                for (JSONObject h : history) {
                    msgs.put(h);
                }
                payload.put("messages", msgs);

                byte[] body = payload.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(body);
                }

                int code = conn.getResponseCode();
                InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
                StringBuilder sb = new StringBuilder();
                if (is != null) {
                    try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) {
                            sb.append(line);
                        }
                    }
                }

                if (code >= 200 && code < 300) {
                    JSONObject json = new JSONObject(sb.toString());
                    String reply = json.optString("reply", "");
                    if (reply.isEmpty()) reply = json.optString("answer", "");
                    if (reply.isEmpty()) reply = json.optString("text", "");
                    finalReply = !reply.trim().isEmpty()
                            ? reply.trim()
                            : "No reply right now - try again!";
                } else {
                    finalReply = "AI error: HTTP " + code;
                }
            } catch (Exception ignored) {
                finalReply = "Could not reach AI right now - check internet and try again.";
            } finally {
                if (conn != null) conn.disconnect();
            }

            String replyToShow = finalReply;
            mainHandler.post(() -> {
                responded[0] = true;
                mainHandler.removeCallbacks(slowNotice);
                thinkingView.setText(replyToShow);
                appendHistory("assistant", replyToShow);
                if (chatScroll != null) {
                    chatScroll.post(() -> chatScroll.fullScroll(View.FOCUS_DOWN));
                }
            });
        }).start();
    }

    private void startOverlayVoice() {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(
                    ctx,
                    "Voice permission off - type instead or open App to allow mic",
                    Toast.LENGTH_SHORT
            ).show();
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(ctx)) {
            Toast.makeText(ctx, "Voice not supported - type instead", Toast.LENGTH_SHORT).show();
            return;
        }
        stopVoice();
        try {
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(ctx);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {}

                @Override
                public void onBeginningOfSpeech() {}

                @Override
                public void onRmsChanged(float rmsdB) {}

                @Override
                public void onBufferReceived(byte[] buffer) {}

                @Override
                public void onEndOfSpeech() {}

                @Override
                public void onError(int error) {
                    Toast.makeText(ctx, "Voice not supported - type instead", Toast.LENGTH_SHORT).show();
                }

                @Override
                public void onResults(Bundle results) {
                    ArrayList<String> list =
                            results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (list != null && !list.isEmpty()) {
                        String spoken = list.get(0);
                        if (spoken != null && !spoken.trim().isEmpty()) {
                            sendChatQuery(spoken.trim());
                        }
                    }
                }

                @Override
                public void onPartialResults(Bundle partialResults) {}

                @Override
                public void onEvent(int eventType, Bundle params) {}
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault());
            speechRecognizer.startListening(intent);
        } catch (Exception e) {
            Toast.makeText(ctx, "Voice not supported - type instead", Toast.LENGTH_SHORT).show();
        }
    }

    private void stopVoice() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
    }

    private void returnToApp() {
        hide();
        if (host != null) host.onExitOverlay();
        Intent i = new Intent(ctx, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        ctx.startActivity(i);
    }

    private void exitApp() {
        hide();
        if (host != null) host.onExitOverlay();
        MainActivity.finishIfRunning();
        Process.killProcess(Process.myPid());
    }

    private void hideMenu() {
        if (menuView != null && wm != null) {
            try {
                wm.removeView(menuView);
            } catch (Exception ignored) {
            }
            menuView = null;
        }
    }

    private void hideChat() {
        stopVoice();
        if (chatView != null && wm != null) {
            try {
                wm.removeView(chatView);
            } catch (Exception ignored) {
            }
            chatView = null;
            chatList = null;
            chatScroll = null;
            chatInput = null;
        }
    }

    public void hide() {
        hideChat();
        hideMenu();
        if (bubbleView != null && wm != null) {
            try {
                wm.removeView(bubbleView);
            } catch (Exception ignored) {
            }
            bubbleView = null;
        }
    }
}
