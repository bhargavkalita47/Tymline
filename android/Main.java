package app.tymline.planner;
import android.app.Activity;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
public class Main extends Activity {
 WebView page;
 public void onCreate(Bundle b){
  super.onCreate(b);
  FrameLayout frame=new FrameLayout(this);
  frame.setBackgroundColor(0xff0d0e12);
  if(Build.VERSION.SDK_INT>=30){
   getWindow().setDecorFitsSystemWindows(false);
   frame.setOnApplyWindowInsetsListener((v,i)->{
    android.graphics.Insets s=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
    v.setPadding(s.left,s.top,s.right,s.bottom);return WindowInsets.CONSUMED;
   });
  }
  page=new WebView(this);
  frame.addView(page);setContentView(frame);
  page.setBackgroundColor(0xff0d0e12);
  WebSettings prefs=page.getSettings();
  prefs.setJavaScriptEnabled(true);prefs.setDomStorageEnabled(true);
  prefs.setAllowFileAccess(false);prefs.setAllowContentAccess(false);prefs.setBlockNetworkLoads(true);
  // The only native capability exposed to the bundled, offline page is tactile feedback.
  page.addJavascriptInterface(new Object(){
   @JavascriptInterface public void pulse(int kind){
    page.post(()->page.performHapticFeedback(kind==1 && Build.VERSION.SDK_INT>=30
     ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY));
   }
  },"TymlineFeedback");
  page.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r){return true;}
  });
  try(InputStream in=getAssets().open("index.html")){
   ByteArrayOutputStream out=new ByteArrayOutputStream();
   byte[] buf=new byte[8192];int n;
   while((n=in.read(buf))!=-1)out.write(buf,0,n);
   page.loadDataWithBaseURL("https://tymline.invalid/",out.toString("UTF-8"),"text/html","UTF-8",null);
  }catch(IOException e){throw new RuntimeException(e);}
  if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,()->back());
 }
 void back(){page.evaluateJavascript("window.goBack && goBack()",r->{if(!"true".equals(r))moveTaskToBack(true);});}
 public void onBackPressed(){back();}
}
