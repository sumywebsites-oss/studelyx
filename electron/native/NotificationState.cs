using System;
using System.Runtime.InteropServices;
// Read-only: no hooks, input injection, process names, screenshots or game access.
class NotificationState {
 [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT rect);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
 [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
 [DllImport("user32.dll", CharSet=CharSet.Auto)] static extern bool GetMonitorInfo(IntPtr h, ref MONITORINFO info);
 [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
 [DllImport("user32.dll")] static extern IntPtr GetDesktopWindow();
 [StructLayout(LayoutKind.Sequential)] struct RECT {public int left,top,right,bottom;}
 [StructLayout(LayoutKind.Sequential)] struct MONITORINFO {public int size;public RECT monitor,work;public uint flags;}
 static int Main(){try{
  int state;int hr=SHQueryUserNotificationState(out state);uint pid=0;bool full=false;
  IntPtr foreground=GetForegroundWindow();RECT rect;var info=new MONITORINFO();info.size=Marshal.SizeOf(info);
  if(foreground!=IntPtr.Zero&&foreground!=GetShellWindow()&&foreground!=GetDesktopWindow()){
   GetWindowThreadProcessId(foreground,out pid);
   if(GetWindowRect(foreground,out rect)&&GetMonitorInfo(MonitorFromWindow(foreground,2),ref info))full=rect.left<=info.monitor.left&&rect.top<=info.monitor.top&&rect.right>=info.monitor.right&&rect.bottom>=info.monitor.bottom;
  }
  Console.WriteLine("{\"state\":"+(hr==0?state:0)+",\"fullscreen\":"+(full?"true":"false")+",\"pid\":"+pid+"}");return 0;
 }catch{Console.WriteLine("{\"state\":0}");return 1;}}
}
